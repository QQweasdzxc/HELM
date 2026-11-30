#!/usr/bin/env node

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const RPC = {
  workspace: "helm_owner_media_read_20261127_v1",
  display: "ownboard_owner_display_config_20261126_v1",
  detail: "helm_owner_media_read_20261127_v1",
  taskReads: "helm_task_reads_v1",
  taskOperation: "helm_task_op_v1",
  projectOperation: "helm_project_op_v1",
};

const OWNER_OPERATION = {
  create: "issue_create",
  comment: "comment_create",
};

const TABLES = ["projects", "tasks", "comments", "task_relations"];
const STATUSES = new Set(["backlog", "todo", "in_progress", "in_review", "blocked", "done", "canceled"]);
const PRIORITIES = new Set(["none", "urgent", "high", "medium", "low"]);

export class MigrationError extends Error {
  constructor(message, { exitCode = 2 } = {}) {
    super(message);
    this.name = "MigrationError";
    this.exitCode = exitCode;
  }
}

function parseList(value, label) {
  if (value == null || value === "") return [];
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    throw new MigrationError(`${label} must be an array of strings.`);
  }
  return [...new Set(parsed.map((item) => item.trim()).filter(Boolean))];
}

function safeBundlePath(root, relative) {
  if (typeof relative !== "string" || !relative || path.isAbsolute(relative)) {
    throw new MigrationError("The local export contains an invalid table path.");
  }
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relative);
  if (!resolved.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new MigrationError("The local export contains a table path outside its directory.");
  }
  return resolved;
}

async function readJson(filename, label) {
  try {
    return JSON.parse(await readFile(filename, "utf8"));
  } catch (error) {
    throw new MigrationError(`Cannot read ${label}: ${error.message}`);
  }
}

export async function readSourceBundle(directory) {
  const manifest = await readJson(path.join(directory, "manifest.json"), "local export manifest");
  if (manifest?.schemaVersion !== 2 || !manifest.tables) {
    throw new MigrationError("Expected a Dashi Taskboard migration export with schemaVersion 2.");
  }
  const tables = {};
  for (const table of TABLES) {
    const entry = manifest.tables[table];
    if (!entry?.file || !Number.isSafeInteger(entry.rows)) {
      throw new MigrationError(`The local export manifest is missing the '${table}' table.`);
    }
    const rows = await readJson(safeBundlePath(directory, entry.file), `table '${table}'`);
    if (!Array.isArray(rows) || rows.length !== entry.rows) {
      throw new MigrationError(`Local export row count mismatch for '${table}'.`);
    }
    tables[table] = rows;
  }
  return { manifest, tables };
}

function titleKey(title) {
  return typeof title === "string" ? title.trim().toLocaleLowerCase("en-US") : "";
}

function sourceProjectName(projects, id) {
  if (id == null) return null;
  return projects.find((project) => project.id === id)?.name ?? null;
}

function relationKey(relation) {
  return `${relation.relation_type}\0${relation.source_task_id}\0${relation.target_task_id}`;
}

export function buildMigrationPlan(bundle, existingIssues = []) {
  const { projects, tasks, comments, task_relations: relations } = bundle.tables;
  const projectIds = new Set(projects.map((project) => project.id));
  const seenTitles = new Set(existingIssues.map((issue) => titleKey(issue.title)).filter(Boolean));
  const importTasks = [];
  const sourceToTask = new Map();
  const skippedTasks = [];

  for (const task of tasks) {
    if (typeof task.id !== "string" || !task.id || typeof task.title !== "string" || !task.title.trim()) {
      throw new MigrationError("Every source task must have an id and a non-empty title.");
    }
    if (task.project_id != null && !projectIds.has(task.project_id)) {
      throw new MigrationError(`Task '${task.id}' refers to a project missing from the local export.`);
    }
    if (task.archived_at != null || task.deleted_at != null) {
      skippedTasks.push(task.id);
      continue;
    }
    const key = titleKey(task.title);
    if (seenTitles.has(key)) {
      skippedTasks.push(task.id);
      continue;
    }
    seenTitles.add(key);
    importTasks.push(task);
    sourceToTask.set(task.id, task);
  }

  const importedProjectIds = new Set(importTasks.map((task) => task.project_id).filter(Boolean));
  const projectLabels = new Map();
  for (const project of projects) {
    if (importedProjectIds.has(project.id)) {
      projectLabels.set(project.id, new Set(parseList(project.labels, `Labels for project '${project.name}'`)));
    }
  }
  for (const task of importTasks) {
    if (task.project_id == null) continue;
    const labels = projectLabels.get(task.project_id);
    for (const label of parseList(task.labels, `Labels for task '${task.title}'`)) labels.add(label);
  }

  const importComments = comments.filter((comment) => comment.deleted_at == null && sourceToTask.has(comment.task_id) &&
    typeof comment.body === "string" && comment.body.trim());
  const validRelations = new Set(["parent", "blocks", "related"]);
  const importRelations = [];
  const seenRelations = new Set();
  for (const relation of relations) {
    if (!sourceToTask.has(relation.source_task_id) || !sourceToTask.has(relation.target_task_id)) continue;
    if (!validRelations.has(relation.relation_type)) continue;
    const key = relationKey(relation);
    if (seenRelations.has(key)) continue;
    seenRelations.add(key);
    importRelations.push(relation);
  }

  let labelCount = 0;
  for (const labels of projectLabels.values()) labelCount += labels.size;
  return {
    projects,
    tasks: importTasks,
    comments: importComments,
    relations: importRelations,
    labelsBySourceProject: projectLabels,
    skippedTasks,
    counts: {
      tasks: importTasks.length,
      comments: importComments.length,
      labels: labelCount,
      relations: importRelations.length,
      skippedTasks: skippedTasks.length,
    },
  };
}

export function createClient({ url, anonKey, accessToken, fetchImpl = globalThis.fetch }) {
  if (!url || !anonKey || !accessToken) {
    throw new MigrationError("--apply requires HELM_SUPABASE_URL, HELM_SUPABASE_ANON_KEY, and HELM_ACCESS_TOKEN.");
  }
  let base;
  try {
    base = new URL(url);
  } catch {
    throw new MigrationError("HELM_SUPABASE_URL must be a valid URL.");
  }
  const localHttp = base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if ((base.protocol !== "https:" && !localHttp) || base.username || base.password || base.search || base.hash) {
    throw new MigrationError("HELM_SUPABASE_URL must use HTTPS and must not include credentials or query parameters.");
  }
  if (typeof fetchImpl !== "function") throw new MigrationError("This Node.js runtime does not provide fetch.");
  base.pathname = `${base.pathname.replace(/\/$/, "")}/`;

  async function request(resource, body) {
    let response;
    try {
      response = await fetchImpl(new URL(resource, base), {
        method: body === undefined ? "GET" : "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
    } catch {
      throw new MigrationError("Network request failed. Check HELM before repeating this migration.", { exitCode: 1 });
    }
    const text = await response.text();
    if (!response.ok) {
      let detail;
      try { detail = JSON.parse(text); } catch { detail = null; }
      throw new MigrationError(`HELM request failed (${response.status}): ${detail?.message || detail?.msg || "request rejected"}`, { exitCode: 1 });
    }
    if (!text) return null;
    try { return JSON.parse(text); } catch {
      throw new MigrationError("HELM returned an unreadable response. Check the migration result before repeating.", { exitCode: 1 });
    }
  }

  return {
    async verifyUser() {
      const user = await request("auth/v1/user");
      if (!user?.id || user.is_anonymous) throw new MigrationError("HELM_ACCESS_TOKEN is not a verified user session.");
      return user;
    },
    rpc(name, body) { return request(`rest/v1/rpc/${name}`, body); },
  };
}

function requireArray(value, name) {
  if (!Array.isArray(value?.[name])) throw new MigrationError(`HELM response is missing '${name}'; no data was treated as empty.`, { exitCode: 1 });
  return value[name];
}

async function loadWorkspace(client) {
  const [data, display] = await Promise.all([
    client.rpc(RPC.workspace, { p_issue_id: null }),
    client.rpc(RPC.display, {}),
  ]);
  const issues = requireArray(data, "issues");
  const projects = requireArray(display, "projects");
  const statuses = requireArray(display, "statuses");
  if (typeof data.prefix !== "string") throw new MigrationError("HELM workspace response does not match the supported shape.", { exitCode: 1 });
  return { issues, projects, statuses };
}

async function ownerWrite(client, operation, args, expectedIssueId = null) {
  const requestId = randomUUID();
  const receipt = await client.rpc(`ownboard_owner_${OWNER_OPERATION[operation]}_20261126_v1`, {
    ...args,
    p_request_id: requestId,
  });
  if (receipt?.request_id !== requestId || receipt.state !== "committed") {
    throw new MigrationError("HELM did not confirm the write. Inspect the board before resuming.", { exitCode: 1 });
  }
  if (expectedIssueId && receipt.issue_id !== expectedIssueId) {
    throw new MigrationError("HELM write receipt refers to a different task.", { exitCode: 1 });
  }
  return receipt;
}

async function taskWrite(client, operation, body) {
  const requestId = randomUUID();
  const result = await client.rpc(RPC.taskOperation, { p_request_id: requestId, p_op: operation, p_body: body });
  if (!result || (result.request_id && result.request_id !== requestId)) {
    throw new MigrationError("HELM did not confirm the task update. Inspect the board before resuming.", { exitCode: 1 });
  }
  return result;
}

async function projectWrite(client, operation, body) {
  const requestId = randomUUID();
  return client.rpc(RPC.projectOperation, { p_request_id: requestId, p_op: operation, p_body: body });
}

function mapStatus(status, supported) {
  if (typeof status === "string" && (STATUSES.has(status) || supported.has(status))) return status;
  return "todo";
}

function mapPriority(priority) {
  const normalized = String(priority ?? "none").toLowerCase();
  return PRIORITIES.has(normalized) ? normalized : "none";
}

function getLabelNames(value) {
  if (Array.isArray(value?.labels)) return value.labels.map((item) => typeof item === "string" ? item : item.name).filter(Boolean);
  if (Array.isArray(value)) return value.map((item) => typeof item === "string" ? item : item.name).filter(Boolean);
  return [];
}

export async function applyMigration(bundle, client) {
  await client.verifyUser();
  let workspace = await loadWorkspace(client);
  let archived = [];
  const taskReads = await client.rpc(RPC.taskReads, {});
  archived = requireArray(taskReads, "archived_issues");
  const plan = buildMigrationPlan(bundle, [...workspace.issues, ...archived]);

  const sourceProjectIds = new Set(plan.tasks.map((task) => task.project_id).filter(Boolean));
  const projectIdMap = new Map();
  const targetProjectsByName = new Map(workspace.projects.map((project) => [
    String(project.title ?? project.name ?? "").trim().toLocaleLowerCase("en-US"), project.id,
  ]));
  for (const sourceProjectId of sourceProjectIds) {
    const sourceProject = plan.projects.find((project) => project.id === sourceProjectId);
    if (!sourceProject || typeof sourceProject.name !== "string" || !sourceProject.name.trim()) {
      throw new MigrationError(`Cannot map local project '${sourceProjectId}' because it has no name.`);
    }
    const key = sourceProject.name.trim().toLocaleLowerCase("en-US");
    let targetId = targetProjectsByName.get(key);
    if (!targetId) {
      const created = await projectWrite(client, "project_create", { title: sourceProject.name.trim() });
      targetId = created?.id ?? created?.project?.id;
      if (!targetId) {
        workspace = await loadWorkspace(client);
        targetId = workspace.projects.find((project) => String(project.title ?? project.name ?? "").trim().toLocaleLowerCase("en-US") === key)?.id;
      }
      if (!targetId) throw new MigrationError(`Project '${sourceProject.name}' was not confirmed after creation.`, { exitCode: 1 });
      targetProjectsByName.set(key, targetId);
    }
    projectIdMap.set(sourceProjectId, targetId);
  }

  const labelsByTargetProject = new Map();
  for (const [sourceId, labels] of plan.labelsBySourceProject) {
    const targetProjectId = projectIdMap.get(sourceId);
    if (targetProjectId) {
      if (!labelsByTargetProject.has(targetProjectId)) labelsByTargetProject.set(targetProjectId, new Set());
      for (const label of labels) labelsByTargetProject.get(targetProjectId).add(label);
    }
  }
  for (const [projectId, labels] of labelsByTargetProject) {
    const listed = await projectWrite(client, "label_list", { project_id: projectId });
    const existingLabels = new Set(getLabelNames(listed));
    for (const label of labels) {
      if (existingLabels.has(label)) continue;
      await projectWrite(client, "label_create", { project_id: projectId, label });
      existingLabels.add(label);
    }
  }

  const sourceToHelm = new Map();
  const migratedTasks = [];
  const supportedStatuses = new Set(workspace.statuses.map((status) => status.key));
  for (const task of plan.tasks) {
    const targetProjectId = task.project_id == null ? null : projectIdMap.get(task.project_id) ?? null;
    const sourceLabels = parseList(task.labels, `Labels for task '${task.title}'`);
    if (sourceLabels.length && !targetProjectId) throw new MigrationError("Selected labels require a target project; task was not created.", { exitCode: 1 });
    const selectedLabelIds = [];
    if (sourceLabels.length) {
      const catalog = await client.rpc("helm_project_label_catalog_v1", { p_project_id: targetProjectId });
      if (catalog?.project_id !== targetProjectId || !Array.isArray(catalog.labels)) throw new MigrationError("Project label catalog was not confirmed; task was not created.", { exitCode: 1 });
      for (const name of sourceLabels) {
        const matches = catalog.labels.filter((label) => label.name === name && typeof label.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(label.id));
        if (matches.length !== 1) throw new MigrationError(`Label '${name}' is missing or ambiguous; task was not created.`, { exitCode: 1 });
        selectedLabelIds.push(matches[0].id);
      }
    }
    const receipt = await ownerWrite(client, "create", {
      p_body: {
        title: task.title.trim(),
        description: task.description ?? null,
        status: mapStatus(task.status, supportedStatuses),
        priority: mapPriority(task.priority),
        project_id: targetProjectId,
        start_date: task.start_date ?? null,
        due_date: task.due_date ?? null,
        label_ids: [...new Set(selectedLabelIds)],
      },
    });
    if (!receipt.issue_id) throw new MigrationError("Created task receipt is missing its task id.", { exitCode: 1 });
    sourceToHelm.set(task.id, receipt.issue_id);
    migratedTasks.push({ source: task, id: receipt.issue_id, projectId: targetProjectId });
  }

  for (const { source, id } of migratedTasks) {
    const detail = await client.rpc(RPC.detail, { p_issue_id: id });
    const expected = parseList(source.labels, `Labels for task '${source.title}'`);
    if (detail?.issue?.id !== id || !Array.isArray(detail.labels) || expected.some((name) => !detail.labels.some((label) => label.name === name))) {
      throw new MigrationError("Created task or selected labels were not confirmed. Inspect HELM before resuming.", { exitCode: 1 });
    }
  }

  let importedComments = 0;
  for (const comment of plan.comments) {
    const issueId = sourceToHelm.get(comment.task_id);
    if (!issueId) continue;
    const receipt = await ownerWrite(client, "comment", {
      p_issue_id: issueId,
      p_body: { content: comment.body },
    }, issueId);
    const detail = await client.rpc(RPC.detail, { p_issue_id: issueId });
    if (!detail.comments?.some((item) => item.id === receipt.comment_id && !item.deleted_at)) {
      throw new MigrationError("Comment write was not confirmed after readback.", { exitCode: 1 });
    }
    importedComments += 1;
  }

  let importedRelations = 0;
  for (const relation of plan.relations) {
    const sourceId = sourceToHelm.get(relation.source_task_id);
    const targetId = sourceToHelm.get(relation.target_task_id);
    if (!sourceId || !targetId) continue;
    const childId = relation.relation_type === "parent" ? targetId : sourceId;
    const parentId = relation.relation_type === "parent" ? sourceId : targetId;
    const type = relation.relation_type;
    const latest = await loadWorkspace(client);
    const issue = latest.issues.find((item) => item.id === childId);
    if (!issue || !Number.isSafeInteger(issue.revision)) throw new MigrationError("A migrated task is missing its current revision.", { exitCode: 1 });
    await taskWrite(client, "relation_add", {
      issue_id: childId,
      version: issue.revision,
      type: type === "parent" ? "parent" : type,
      related_id: parentId,
    });
    const relationState = await client.rpc(RPC.taskReads, {});
    const afterRelation = await loadWorkspace(client);
    const present = type === "parent"
      ? afterRelation.issues.some((item) => item.id === childId && item.parent_issue_id === parentId)
      : requireArray(relationState, "dependencies").some((item) => item.type === type &&
        (type === "related"
          ? (item.issue_id === childId && item.depends_on_issue_id === parentId) || (item.issue_id === parentId && item.depends_on_issue_id === childId)
          : item.issue_id === childId && item.depends_on_issue_id === parentId));
    if (!present) throw new MigrationError("Relation write returned but was not confirmed. Inspect HELM before resuming.", { exitCode: 1 });
    importedRelations += 1;
  }

  const actualCounts = {
    tasks: migratedTasks.length,
    comments: importedComments,
    labels: [...labelsByTargetProject.values()].reduce((total, labels) => total + labels.size, 0),
    relations: importedRelations,
    skippedTasks: plan.skippedTasks.length,
  };
  return actualCounts;
}

function parseArguments(argv) {
  const options = { apply: false, input: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply") {
      if (options.apply) throw new MigrationError("Do not repeat --apply.");
      options.apply = true;
      continue;
    }
    if (arg === "--input") {
      if (options.input || !argv[index + 1] || argv[index + 1].startsWith("--")) {
        throw new MigrationError("Usage: node migrate-local-to-helm.mjs --input EXPORT_DIR [--apply]");
      }
      options.input = argv[++index];
      continue;
    }
    if (arg === "--help" || arg === "-h") return { help: true };
    throw new MigrationError(`Unknown option '${arg}'.`);
  }
  if (!options.input) throw new MigrationError("Usage: node migrate-local-to-helm.mjs --input EXPORT_DIR [--apply]");
  return options;
}

export async function runCli(argv, {
  env = process.env,
  fetchImpl = globalThis.fetch,
  stdout = process.stdout,
} = {}) {
  try {
    const options = parseArguments(argv);
    if (options.help) {
      stdout.write("Usage: node migrate-local-to-helm.mjs --input EXPORT_DIR [--apply]\nDefault: offline dry run that prints counts only.\n");
      return 0;
    }
    const bundle = await readSourceBundle(options.input);
    if (!options.apply) {
      const plan = buildMigrationPlan(bundle);
      stdout.write(`${JSON.stringify(plan.counts)}\n`);
      return 0;
    }
    const client = createClient({
      url: env.HELM_SUPABASE_URL,
      anonKey: env.HELM_SUPABASE_ANON_KEY,
      accessToken: env.HELM_ACCESS_TOKEN,
      fetchImpl,
    });
    const counts = await applyMigration(bundle, client);
    stdout.write(`${JSON.stringify(counts)}\n`);
    return 0;
  } catch (error) {
    stdout.write(`Error: ${error.message}\n`);
    return error.exitCode ?? 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
