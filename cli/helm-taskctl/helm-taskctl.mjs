#!/usr/bin/env node

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const RPC = {
  workspace: "helm_owner_media_read_20261127_v1",
  display: "ownboard_owner_display_config_20261126_v1",
  detail: "helm_owner_media_read_20261127_v1",
  taskReads: "helm_task_reads_v1",
  taskOperation: "helm_task_op_v1",
};

const OWNER_OPERATIONS = {
  create: "issue_create",
  update: "issue_basic_update",
  move: "issue_move",
  comment: "comment_create",
};

const STATUSES = new Set([
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "blocked",
  "done",
  "canceled",
]);

const PRIORITIES = new Set(["none", "urgent", "high", "medium", "low"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TaskctlError extends Error {
  constructor(message, { exitCode = 2 } = {}) {
    super(message);
    this.name = "TaskctlError";
    this.exitCode = exitCode;
  }
}

export function parseArgs(argv) {
  const positionals = [];
  const options = {};
  const booleanOptions = new Set(["archived", "json", "help"]);

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--") {
      positionals.push(...argv.slice(index + 1));
      break;
    }
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }

    const equals = token.indexOf("=");
    const name = token.slice(2, equals === -1 ? undefined : equals);
    if (!name || Object.hasOwn(options, name)) {
      throw new TaskctlError(`Invalid or repeated option '${token}'`);
    }
    if (booleanOptions.has(name)) {
      if (equals !== -1) throw new TaskctlError(`Option --${name} does not take a value`);
      options[name] = true;
      continue;
    }

    const value = equals === -1 ? argv[++index] : token.slice(equals + 1);
    if (value === undefined || value.startsWith("--")) {
      throw new TaskctlError(`Option --${name} requires a value`);
    }
    options[name] = value;
  }

  return { positionals, options };
}

export function createClient({ url, anonKey, accessToken, fetchImpl = globalThis.fetch }) {
  if (!url || !anonKey || !accessToken) {
    throw new TaskctlError(
      "Set HELM_SUPABASE_URL, HELM_SUPABASE_ANON_KEY, and HELM_ACCESS_TOKEN.",
    );
  }
  if (typeof fetchImpl !== "function") throw new TaskctlError("This Node.js runtime does not provide fetch.");

  let base;
  try {
    base = new URL(url);
  } catch {
    throw new TaskctlError("HELM_SUPABASE_URL must be a valid URL.");
  }
  const localHttp = base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if ((base.protocol !== "https:" && !localHttp) || base.username || base.password || base.search || base.hash) {
    throw new TaskctlError("HELM_SUPABASE_URL must use HTTPS and must not include credentials or query parameters.");
  }
  base.pathname = `${base.pathname.replace(/\/$/, "")}/`;

  async function request(path, body) {
    let response;
    try {
      response = await fetchImpl(new URL(path.replace(/^\//, ""), base), {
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
      throw new TaskctlError("Network request failed. A write result may be uncertain. Check HELM before repeating the command.", { exitCode: 1 });
    }

    const text = await response.text();
    if (!response.ok) {
      let error;
      try {
        error = JSON.parse(text);
      } catch {
        error = null;
      }
      const message = error?.message || error?.msg || `HTTP ${response.status}`;
      throw new TaskctlError(`HELM request failed (${response.status}): ${message}`, { exitCode: 1 });
    }
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      throw new TaskctlError("HELM returned an unreadable response. Check the result before repeating a write.", { exitCode: 1 });
    }
  }

  return {
    async verifyUser() {
      const user = await request("auth/v1/user");
      if (!user?.id || user.is_anonymous) throw new TaskctlError("HELM_ACCESS_TOKEN is not a verified user session.");
      return user;
    },
    rpc(name, args) {
      return request(`rest/v1/rpc/${name}`, args);
    },
  };
}

export function formatIdentifier(issue, prefix) {
  return `${prefix}-${issue.number}`;
}

function requireOption(options, name) {
  const value = options[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new TaskctlError(`Missing required option --${name}.`);
  }
  return value;
}

function validateDate(value, name) {
  if (value === "" || value === "null") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00Z`)) || new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) !== value) {
    throw new TaskctlError(`--${name} must be a valid YYYY-MM-DD date (or 'null' to clear it).`);
  }
  return value;
}

function requireShape(value, field, label) {
  if (!Array.isArray(value?.[field])) throw new TaskctlError(`HELM response is missing ${label}; no data was treated as empty.`);
  return value[field];
}

function canonicalStatus(status, workspace) {
  const d = workspace.display;
  const enabled = d?.workspace_id === '01a1247f-520e-78eb-aa58-0a0e458185f6' && Number.isFinite(Date.parse(d.start_rollout_at)) && workspace.statuses.some(x=>x.key==='backlog' && x.name==='未開始');
  return enabled && (status === 'todo' || status === '未開始') ? 'backlog' : status;
}

function isSupportedStatus(status, workspace) {
  return STATUSES.has(status) || workspace.statuses.some((item) => item.key === status);
}

async function loadWorkspace(client) {
  const [data, display] = await Promise.all([
    client.rpc(RPC.workspace, { p_issue_id: null }),
    client.rpc(RPC.display, {}),
  ]);
  const issues = requireShape(data, "issues", "issues");
  const sourceProjects = requireShape(display, "projects", "projects");
  if (!Array.isArray(display.statuses) || typeof data.prefix !== "string") {
    throw new TaskctlError("HELM workspace response does not match the supported shape.");
  }
  const projects = sourceProjects.map((project) => ({
    id: project.id,
    name: project.title,
    issueCount: issues.filter((issue) => issue.project_id === project.id).length,
  }));
  return { issues, projects, statuses: display.statuses, prefix: data.prefix, display };
}

function resolveIssue(reference, workspace, archived = []) {
  const candidates = [...workspace.issues, ...archived];
  const byId = candidates.find((issue) => issue.id === reference);
  if (byId) return byId;
  const match = reference.match(/^([A-Za-z][A-Za-z0-9]*)-(\d+)$/);
  if (match && match[1].toUpperCase() === workspace.prefix.toUpperCase()) {
    const number = Number(match[2]);
    const issue = candidates.find((candidate) => candidate.number === number);
    if (issue) return issue;
  }
  throw new TaskctlError(`Task '${reference}' was not found in HELM.`);
}

function issueView(issue, prefix) {
  return {
    id: issue.id,
    identifier: formatIdentifier(issue, prefix),
    title: issue.title,
    description: issue.description ?? "",
    status: issue.status,
    priority: issue.priority,
    projectId: issue.project_id ?? "local",
    startDate: issue.start_date ?? null,
    dueDate: issue.due_date ?? null,
    labels: (issue.labels ?? []).map((label) => typeof label === "string" ? label : label.name),
    version: issue.revision,
    archivedAt: issue.archived_at ?? null,
  };
}

function printResult(value, { json, stdout }) {
  if (json) {
    stdout.write(`${JSON.stringify(value, null, 2)}\n`);
    return;
  }
  const rows = Array.isArray(value) ? value : [value];
  for (const row of rows) {
    if (row.identifier && row.title) {
      stdout.write(`${row.identifier}\t${row.status ?? ""}\t${row.priority ?? ""}\t${row.title}\n`);
    } else if (row.id && row.name) {
      stdout.write(`${row.id}\t${row.name}\n`);
    } else {
      stdout.write(`${JSON.stringify(row)}\n`);
    }
  }
}

async function ownerWrite(client, operation, issueId, args) {
  const requestId = randomUUID();
  let receipt;
  try {
    receipt = await client.rpc(`ownboard_owner_${OWNER_OPERATIONS[operation]}_20261126_v1`, {
      ...args,
      p_request_id: requestId,
    });
  } catch (error) {
    if (error instanceof TaskctlError && error.exitCode === 1) {
      throw new TaskctlError(`${error.message} Request ID ${requestId}. Check HELM before repeating this write.`, { exitCode: 1 });
    }
    throw error;
  }
  if (receipt?.request_id !== requestId || !["committed", "terminal_rejected", "finalized_absent"].includes(receipt.state)) {
    throw new TaskctlError(`Write receipt is unconfirmed. Request ID ${requestId}. Check HELM before repeating this write.`, { exitCode: 1 });
  }
  if (receipt.state !== "committed") {
    throw new TaskctlError(receipt.reason_code === "40001" ? "The task changed. Read it again before retrying." : "HELM rejected the write. No changes were confirmed.");
  }
  if (issueId && receipt.issue_id !== issueId) throw new TaskctlError("Write receipt points to a different task.", { exitCode: 1 });
  return receipt;
}

async function taskWrite(client, operation, body) {
  const requestId = randomUUID();
  let receipt;
  try {
    receipt = await client.rpc(RPC.taskOperation, {
      p_request_id: requestId,
      p_op: operation,
      p_body: body,
    });
  } catch (error) {
    if (error instanceof TaskctlError && error.exitCode === 1) {
      throw new TaskctlError(`${error.message} Request ID ${requestId}. Check HELM before repeating this write.`, { exitCode: 1 });
    }
    throw error;
  }
  if (!receipt || (receipt.request_id && receipt.request_id !== requestId)) {
    throw new TaskctlError(`Write receipt is unconfirmed. Request ID ${requestId}. Check HELM before repeating this write.`, { exitCode: 1 });
  }
  return receipt;
}

async function projectWrite(client, operation, body) {
  const requestId = randomUUID();
  try {
    return await client.rpc("helm_project_op_v1", {
      p_request_id: requestId,
      p_op: operation,
      p_body: body,
    });
  } catch (error) {
    if (error instanceof TaskctlError && error.exitCode === 1) {
      throw new TaskctlError(`${error.message} Request ID ${requestId}. Check HELM before repeating this write.`, { exitCode: 1 });
    }
    throw error;
  }
}

function expectPositionals(actual, expected, usage) {
  if (actual.length !== expected) throw new TaskctlError(`Usage: ${usage}`);
}

function validateOptions(options, allowed) {
  const unknown = Object.keys(options).find((name) => !allowed.includes(name));
  if (unknown) throw new TaskctlError(`Unknown option --${unknown}.`);
}

async function runCommand(parsed, client, stdout) {
  const { positionals, options } = parsed;
  if (options.help) {
    stdout.write("Usage: helm-taskctl issue <list|get|create|update|move|status|priority|due-date|archive|restore|relation|label> or helm-taskctl comment <list|add> or helm-taskctl projects list\n");
    return 0;
  }
  const [resource, action, ...operands] = positionals;
  const json = options.json === true;
  validateOptions(options, ["archived", "json", "help", "project", "status", "title", "description", "priority", "due-date", "start-date", "value", "date", "type", "issue", "label", "body", "name", "content", "file", "if-version"]);
  await client.verifyUser();

  if (resource === "project" && action === "list") {
    expectPositionals(operands, 0, "helm-taskctl project list [--json]");
    validateOptions(options, ["json", "help"]);
    const workspace = await loadWorkspace(client);
    printResult(workspace.projects, { json, stdout });
    return 0;
  }

  if (resource === "project" && action === "create") {
    expectPositionals(operands, 0, "helm-taskctl project create --name NAME");
    validateOptions(options, ["name", "json", "help"]);
    const name = requireOption(options, "name").trim();
    if (!name) throw new TaskctlError("--name cannot be empty.");
    const receipt = await projectWrite(client, "project_create", { title: name });
    const workspace = await loadWorkspace(client);
    const project = workspace.projects.find((item) => item.id === receipt?.id);
    if (!project) throw new TaskctlError("Project creation returned, but the project was not confirmed on readback.", { exitCode: 1 });
    printResult(project, { json, stdout });
    return 0;
  }

  if (resource === "project" && action === "readme") {
    const [readmeAction, projectId] = operands;
    if (!["get", "set"].includes(readmeAction) || !projectId || operands.length !== 2) {
      throw new TaskctlError("Usage: helm-taskctl project readme get PROJECT_ID or project readme set PROJECT_ID (--content TEXT | --file PATH) [--if-version N]");
    }
    if (readmeAction === "get") {
      validateOptions(options, ["json", "help"]);
      const readme = await client.rpc("helm_project_op_v1", {
        p_request_id: randomUUID(),
        p_op: "readme_get",
        p_body: { project_id: projectId },
      });
      if (readme?.project_id !== projectId || typeof readme.content !== "string" || !Number.isSafeInteger(readme.version)) {
        throw new TaskctlError("Project README response is incomplete.");
      }
      printResult({ projectId, content: readme.content, version: readme.version }, { json: true, stdout });
      return 0;
    }

    validateOptions(options, ["content", "file", "if-version", "json", "help"]);
    if (options.content !== undefined && options.file !== undefined) throw new TaskctlError("Use either --content or --file.");
    const content = options.file === undefined ? requireOption(options, "content") : await readFile(options.file, "utf8");
    const body = { project_id: projectId, content };
    if (options["if-version"] !== undefined) {
      const version = Number(options["if-version"]);
      if (!Number.isSafeInteger(version) || version < 0) throw new TaskctlError("--if-version must be a non-negative integer.");
      body.version = version;
    }
    const saved = await projectWrite(client, "readme_save", body);
    if (saved?.project_id !== projectId || saved.content !== content || !Number.isSafeInteger(saved.version)) {
      throw new TaskctlError("Project README write returned an unconfirmed result.", { exitCode: 1 });
    }
    printResult({ projectId, content: saved.content, version: saved.version }, { json: true, stdout });
    return 0;
  }

  if (resource === "issue" && action === "list") {
    expectPositionals(operands, 0, "helm-taskctl issue list [--project ID] [--status STATUS] [--archived] [--json]");
    validateOptions(options, ["project", "status", "archived", "json", "help"]);
    const workspace = await loadWorkspace(client);
    let issues = workspace.issues;
    if (options.archived) {
      const archive = await client.rpc(RPC.taskReads, {});
      issues = requireShape(archive, "archived_issues", "archived issues");
    }
    if (options.project) issues = issues.filter((issue) => (issue.project_id ?? "local") === options.project);
    if (options.status) issues = issues.filter((issue) => issue.status === (options.archived ? options.status : canonicalStatus(options.status, workspace)));
    printResult(issues.map((issue) => issueView(issue, workspace.prefix)), { json, stdout });
    return 0;
  }

  if (resource === "issue" && action === "create") {
    expectPositionals(operands, 0, "helm-taskctl issue create --title TITLE [--description TEXT] [--status STATUS] [--priority PRIORITY] [--project ID] [--start-date DATE] [--due-date DATE]");
    validateOptions(options, ["title", "description", "status", "priority", "project", "start-date", "due-date", "json", "help"]);
    const title = requireOption(options, "title").trim();
    if (!title) throw new TaskctlError("--title cannot be empty.");
    const priority = options.priority ?? "none";
    const workspace = await loadWorkspace(client);
    const status = canonicalStatus(options.status ?? "todo", workspace);
    if (!isSupportedStatus(status, workspace)) throw new TaskctlError(`Unsupported status '${status}'.`);
    if (!PRIORITIES.has(priority)) throw new TaskctlError(`Unsupported priority '${priority}'.`);
    const projectId = options.project === "local" ? null : options.project ?? null;
    if (projectId && !workspace.projects.some((project) => project.id === projectId)) throw new TaskctlError(`Project '${projectId}' was not found.`);
    const receipt = await ownerWrite(client, "create", null, {
      p_body: {
        title,
        description: options.description ?? null,
        status,
        priority,
        project_id: projectId,
        start_date: options["start-date"] ? validateDate(options["start-date"], "start-date") : null,
        due_date: options["due-date"] ? validateDate(options["due-date"], "due-date") : null,
      },
    });
    const latest = await loadWorkspace(client);
    const created = latest.issues.find((issue) => issue.id === receipt.issue_id);
    if (!created || created.number !== receipt.number) throw new TaskctlError(`Create committed, but the task was not confirmed on readback. Request ID ${receipt.request_id}.`, { exitCode: 1 });
    printResult(issueView(created, latest.prefix), { json, stdout });
    return 0;
  }

  if (resource === "issue" && action === "tree") {
    expectPositionals(operands, 1, "helm-taskctl issue tree ID --direction ancestors|descendants --depth N [--json]");
    validateOptions(options, ["direction", "depth", "json", "help"]);
    const direction = requireOption(options, "direction");
    if (!["ancestors", "descendants"].includes(direction)) throw new TaskctlError("--direction must be ancestors or descendants.");
    const depth = Number(requireOption(options, "depth"));
    if (!Number.isSafeInteger(depth) || depth < 1 || depth > 50) throw new TaskctlError("--depth must be an integer from 1 to 50.");
    const workspace = await loadWorkspace(client);
    const archived = requireShape(await client.rpc(RPC.taskReads, {}), "archived_issues", "archived issues");
    const allIssues = [...workspace.issues, ...archived];
    const root = resolveIssue(operands[0], workspace, archived);
    const byId = new Map(allIssues.map((issue) => [issue.id, issue]));
    const rows = [];
    if (direction === "ancestors") {
      let current = root;
      const seen = new Set([root.id]);
      for (let level = 1; level <= depth && current.parent_issue_id; level += 1) {
        const parent = byId.get(current.parent_issue_id);
        if (!parent || seen.has(parent.id)) break;
        rows.push({ depth: level, task: issueView(parent, workspace.prefix) });
        seen.add(parent.id);
        current = parent;
      }
    } else {
      let frontier = [root];
      const seen = new Set([root.id]);
      for (let level = 1; level <= depth && frontier.length; level += 1) {
        const children = allIssues.filter((candidate) => frontier.some((parent) => candidate.parent_issue_id === parent.id) && !seen.has(candidate.id));
        for (const child of children) {
          rows.push({ depth: level, task: issueView(child, workspace.prefix) });
          seen.add(child.id);
        }
        frontier = children;
      }
    }
    printResult(rows, { json, stdout });
    return 0;
  }

  if (resource === "issue" && ["get", "show"].includes(action)) {
    validateOptions(options, ["json", "help"]);
    expectPositionals(operands, 1, "helm-taskctl issue show ID [--json]");
    const workspace = await loadWorkspace(client);
    const issue = resolveIssue(operands[0], workspace);
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    if (details?.issue?.id !== issue.id || !Array.isArray(details.comments)) throw new TaskctlError("Task details were incomplete; no missing fields were treated as empty.");
    const result = {
      ...issueView(details.issue, workspace.prefix),
      comments: details.comments.filter((comment) => !comment.deleted_at).map((comment) => ({
        id: comment.id,
        body: comment.content,
        createdAt: comment.created_at,
      })),
    };
    printResult(result, { json, stdout });
    return 0;
  }

  if (resource === "comment" && action === "list") {
    validateOptions(options, ["json", "help"]);
    expectPositionals(operands, 1, "helm-taskctl comment list ID [--json]");
    const workspace = await loadWorkspace(client);
    const issue = resolveIssue(operands[0], workspace);
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    if (!Array.isArray(details?.comments)) throw new TaskctlError("HELM response is missing comments; no data was treated as empty.");
    printResult(details.comments.filter((comment) => !comment.deleted_at).map((comment) => ({
      id: comment.id,
      body: comment.content,
      createdAt: comment.created_at,
    })), { json, stdout });
    return 0;
  }

  if (resource === "comment" && action === "add") {
    validateOptions(options, ["body", "json", "help"]);
    expectPositionals(operands, 1, "helm-taskctl comment add ID --body TEXT");
    const body = requireOption(options, "body");
    const workspace = await loadWorkspace(client);
    const issue = resolveIssue(operands[0], workspace);
    const receipt = await ownerWrite(client, "comment", issue.id, {
      p_issue_id: issue.id,
      p_body: { content: body },
    });
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    const comment = details.comments?.find((item) => item.id === receipt.comment_id);
    if (!comment) throw new TaskctlError(`Comment committed, but it was not confirmed on readback. Request ID ${receipt.request_id}.`, { exitCode: 1 });
    printResult({ id: comment.id, task: formatIdentifier(issue, workspace.prefix), body: comment.content }, { json, stdout });
    return 0;
  }

  if (resource === "comment" && ["update", "delete"].includes(action)) {
    const [issueReference, commentId] = operands;
    if (!issueReference || !commentId || operands.length !== 2) {
      throw new TaskctlError(`Usage: helm-taskctl comment ${action} ISSUE_ID COMMENT_ID${action === "update" ? " --body TEXT" : ""}`);
    }
    validateOptions(options, action === "update" ? ["body", "json", "help"] : ["json", "help"]);
    const workspace = await loadWorkspace(client);
    const issue = resolveIssue(issueReference, workspace);
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    const comment = details?.comments?.find((item) => item.id === commentId && !item.deleted_at);
    if (!comment || !Number.isSafeInteger(comment.version)) throw new TaskctlError("Comment was not found on this task or has no editable version.");
    const body = action === "update" ? requireOption(options, "body") : undefined;
    await taskWrite(client, action === "update" ? "comment_update" : "comment_delete", action === "update"
      ? { comment_id: comment.id, version: comment.version, content: body }
      : { comment_id: comment.id, version: comment.version });
    const latest = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    const updated = latest.comments?.find((item) => item.id === comment.id);
    if (action === "update" && (!updated || updated.content !== body)) throw new TaskctlError("Comment update returned, but the body was not confirmed on readback.", { exitCode: 1 });
    if (action === "delete" && updated && !updated.deleted_at) throw new TaskctlError("Comment deletion returned, but it was not confirmed on readback.", { exitCode: 1 });
    printResult(action === "delete" ? { id: comment.id, deleted: true } : { id: comment.id, body }, { json, stdout });
    return 0;
  }

  if (resource === "attachment" && action === "list") {
    const [issueReference] = operands;
    if (!issueReference || operands.length !== 1) throw new TaskctlError("Usage: helm-taskctl attachment list ISSUE_ID [--json]");
    validateOptions(options, ["json", "help"]);
    const workspace = await loadWorkspace(client);
    const issue = resolveIssue(issueReference, workspace);
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    if (!Array.isArray(details?.attachments)) throw new TaskctlError("HELM response is missing attachments; no data was treated as empty.");
    printResult(details.attachments.filter((item) => !item.comment_id), { json, stdout });
    return 0;
  }

  if (resource !== "issue") throw new TaskctlError("Unknown command. Run helm-taskctl --help.");
  const relationAction = action === "relation" ? operands.shift() : null;
  const labelAction = action === "label" ? operands.shift() : null;
  const expectsId = ["update", "move", "status", "priority", "due-date", "archive", "restore", "relation", "label"].includes(action);
  if (!expectsId) throw new TaskctlError("Unknown issue command. Run helm-taskctl --help.");
  expectPositionals(operands, action === "relation" || action === "label" ? 1 : 1, `helm-taskctl issue ${action} ID ...`);

  const workspace = await loadWorkspace(client);
  const archivedBeforeRestore = action === "restore"
    ? requireShape(await client.rpc(RPC.taskReads, {}), "archived_issues", "archived issues")
    : [];
  const issue = resolveIssue(operands[0], workspace, archivedBeforeRestore);
  const version = issue.revision;
  if (!Number.isSafeInteger(version)) throw new TaskctlError("Task version is missing. Readback is required before editing.");

  if (["update", "status", "move", "priority", "due-date"].includes(action)) {
    const allowed = action === "update"
      ? ["title", "description", "priority", "start-date", "due-date", "json", "help"]
      : action === "priority"
        ? ["priority", "value", "json", "help"]
        : action === "due-date"
          ? ["date", "due-date", "json", "help"]
          : ["status", "value", "json", "help"];
    validateOptions(options, allowed);
    let patch = {};
    if (action === "status" || action === "move") {
      const status = canonicalStatus(options.status ?? options.value, workspace);
      if (!status || !isSupportedStatus(status, workspace)) throw new TaskctlError("Supply a supported --status value.");
      const expected = workspace.issues
        .filter((item) => (item.project_id ?? null) === (issue.project_id ?? null) && (item.id === issue.id || item.status === status))
        .map(({ id, status: currentStatus, position, revision, created_at }) => ({ id, status: currentStatus, position, revision, created_at }));
      const receipt = await ownerWrite(client, "move", issue.id, {
        p_issue_id: issue.id,
        p_project_id: issue.project_id ?? null,
        p_status: status,
        p_before_id: null,
        p_expected: expected,
        p_view_scope: "project",
      });
      const latest = await loadWorkspace(client);
      const moved = latest.issues.find((item) => item.id === issue.id);
      if (!moved || moved.status !== status || moved.revision < receipt.revision) throw new TaskctlError(`Move committed, but status was not confirmed on readback. Request ID ${receipt.request_id}.`, { exitCode: 1 });
      printResult(issueView(moved, latest.prefix), { json, stdout });
      return 0;
    }

    if (action === "priority") {
      const priority = options.priority ?? options.value;
      if (!priority || !PRIORITIES.has(priority)) throw new TaskctlError("Supply a supported --priority value.");
      patch.priority = priority;
    } else if (action === "due-date") {
      const date = options.date ?? options["due-date"];
      if (date === undefined) throw new TaskctlError("Supply --date or --due-date.");
      patch.due_date = validateDate(date, "date");
    } else {
      if (options.title !== undefined) patch.title = options.title;
      if (options.description !== undefined) {
        patch.description = options.description;
        patch.description_base = issue.description ?? null;
      }
      if (options.priority !== undefined) {
        if (!PRIORITIES.has(options.priority)) throw new TaskctlError(`Unsupported priority '${options.priority}'.`);
        patch.priority = options.priority;
      }
      if (options["start-date"] !== undefined) patch.start_date = validateDate(options["start-date"], "start-date");
      if (options["due-date"] !== undefined) patch.due_date = validateDate(options["due-date"], "due-date");
      if (!Object.keys(patch).length) throw new TaskctlError("Supply at least one of --title, --description, --priority, --start-date, or --due-date.");
    }
    const receipt = await ownerWrite(client, "update", issue.id, {
      p_issue_id: issue.id,
      p_expected_revision: version,
      p_patch: patch,
    });
    const latest = await loadWorkspace(client);
    const updated = latest.issues.find((item) => item.id === issue.id);
    if (!updated || updated.revision < receipt.revision) throw new TaskctlError(`Update committed, but it was not confirmed on readback. Request ID ${receipt.request_id}.`, { exitCode: 1 });
    printResult(issueView(updated, latest.prefix), { json, stdout });
    return 0;
  }

  if (["archive", "restore"].includes(action)) {
    validateOptions(options, ["json", "help"]);
    await taskWrite(client, action, { issue_id: issue.id, version });
    const archive = await client.rpc(RPC.taskReads, {});
    const archivedIssues = requireShape(archive, "archived_issues", "archived issues");
    const confirmed = action === "archive"
      ? archivedIssues.some((item) => item.id === issue.id)
      : !archivedIssues.some((item) => item.id === issue.id);
    if (!confirmed) throw new TaskctlError(`${action} request returned, but the result was not confirmed on readback.`, { exitCode: 1 });
    printResult({ id: formatIdentifier(issue, workspace.prefix), archived: action === "archive" }, { json, stdout });
    return 0;
  }

  if (action === "relation") {
    validateOptions(options, ["type", "issue", "json", "help"]);
    if (!["add", "remove"].includes(relationAction)) throw new TaskctlError("Use issue relation add|remove.");
    const type = requireOption(options, "type");
    if (!["parent", "blocks", "blocked_by", "related"].includes(type)) throw new TaskctlError(`Unsupported relation type '${type}'.`);
    const related = resolveIssue(requireOption(options, "issue"), workspace);
    await taskWrite(client, relationAction === "add" ? "relation_add" : "relation_remove", {
      issue_id: issue.id,
      version,
      type,
      related_id: related.id,
    });
    const [relationData, latest] = await Promise.all([
      client.rpc(RPC.taskReads, {}),
      loadWorkspace(client),
    ]);
    const dependencies = requireShape(relationData, "dependencies", "task relations");
    const present = type === "parent"
      ? latest.issues.some((item) => item.id === issue.id && item.parent_issue_id === related.id)
      : dependencies.some((item) => item.type === (type === "blocked_by" ? "blocks" : type) &&
        (type === "blocked_by"
          ? item.issue_id === related.id && item.depends_on_issue_id === issue.id
          : type === "related"
            ? (item.issue_id === issue.id && item.depends_on_issue_id === related.id) ||
              (item.issue_id === related.id && item.depends_on_issue_id === issue.id)
            : item.issue_id === issue.id && item.depends_on_issue_id === related.id));
    if ((relationAction === "add") !== present) throw new TaskctlError("Relation write returned, but it was not confirmed on readback.", { exitCode: 1 });
    printResult({ issue: formatIdentifier(issue, workspace.prefix), relation: type, related: formatIdentifier(related, workspace.prefix), action: relationAction }, { json, stdout });
    return 0;
  }

  if (action === "label") {
    validateOptions(options, ["label", "json", "help"]);
    if (!["add", "remove", "list"].includes(labelAction)) throw new TaskctlError("Use issue label list|add|remove.");
    const details = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    if (!Array.isArray(details?.label_catalog) || !Array.isArray(details?.labels)) throw new TaskctlError("Task label data is incomplete.");
    if (labelAction === "list") {
      const names = details.labels.map((label) => typeof label === "string" ? label : label.name);
      printResult(names.map((name) => ({ name })), { json, stdout });
      return 0;
    }
    const label = requireOption(options, "label");
    const matches = details.label_catalog.filter((item) => item.name === label);
    if (matches.length !== 1) throw new TaskctlError(`Label '${label}' must exist exactly once in this task's label catalog.`);
    const attached = details.labels.some((item) => (typeof item === "string" ? item : item.name) === label);
    if (attached === (labelAction === "add")) throw new TaskctlError(`Label '${label}' is already ${attached ? "attached" : "absent"}.`);
    await ownerWrite(client, "update", issue.id, {
      p_issue_id: issue.id,
      p_expected_revision: version,
      p_patch: { label: { id: matches[0].id, detach: labelAction === "remove" } },
    });
    const latest = await client.rpc(RPC.detail, { p_issue_id: issue.id });
    if (!Array.isArray(latest?.labels)) throw new TaskctlError("Label write returned, but label data is unavailable on readback.", { exitCode: 1 });
    const currentLabels = latest.labels.map((item) => typeof item === "string" ? item : item.name);
    if (currentLabels.includes(label) !== (labelAction === "add")) throw new TaskctlError("Label write returned, but it was not confirmed on readback.", { exitCode: 1 });
    printResult({ issue: formatIdentifier(issue, workspace.prefix), label, action: labelAction }, { json, stdout });
    return 0;
  }

  throw new TaskctlError("Unsupported issue command.");
}

export async function runCli(argv, {
  env = process.env,
  fetchImpl = globalThis.fetch,
  stdout = process.stdout,
  stderr = process.stderr,
} = {}) {
  try {
    const parsed = parseArgs(argv);
    if (parsed.options.help) {
      stdout.write("Usage: helm-taskctl <project|issue|comment|attachment> <action> [options]\nUse 'helm-taskctl issue --help' for task commands.\n");
      return 0;
    }
    const client = createClient({
      url: env.HELM_SUPABASE_URL,
      anonKey: env.HELM_SUPABASE_ANON_KEY,
      accessToken: env.HELM_ACCESS_TOKEN,
      fetchImpl,
    });
    return await runCommand(parsed, client, stdout);
  } catch (error) {
    const normalized = error instanceof TaskctlError ? error : new TaskctlError(error instanceof Error ? error.message : String(error));
    stderr.write(`${normalized.message}\n`);
    return normalized.exitCode;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
