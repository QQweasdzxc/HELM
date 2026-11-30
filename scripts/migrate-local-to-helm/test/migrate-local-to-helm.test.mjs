import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildMigrationPlan,
  readSourceBundle,
  runCli,
} from "../migrate-local-to-helm.mjs";

async function makeExport({ tasks, comments = [], relations = [], projects = [{ id: "p-local", name: "Local", labels: '["feature"]' }] }) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "helm-local-export-"));
  await mkdir(path.join(directory, "data"));
  const tables = { projects, tasks, comments, task_relations: relations };
  const manifestTables = {};
  for (const [table, rows] of Object.entries(tables)) {
    const file = `data/${table}.json`;
    await writeFile(path.join(directory, file), JSON.stringify(rows));
    manifestTables[table] = { file, rows: rows.length };
  }
  await writeFile(path.join(directory, "manifest.json"), JSON.stringify({ schemaVersion: 2, tables: manifestTables }));
  return directory;
}

function fixtureRows() {
  return {
    tasks: [
      { id: "src-1", project_id: "p-local", title: "Plan migration", description: "first", status: "todo", priority: "high", labels: '["feature"]' },
      { id: "src-2", project_id: "p-local", title: "Review migration", description: "second", status: "done", priority: "none", labels: '[]' },
    ],
    comments: [{ id: "comment-1", task_id: "src-1", body: "A local note" }],
    relations: [{ source_task_id: "src-1", target_task_id: "src-2", relation_type: "blocks" }],
  };
}

test("dry run prints counts only and makes no network request", async (t) => {
  const rows = fixtureRows();
  const directory = await makeExport(rows);
  t.after(() => rm(directory, { recursive: true, force: true }));
  let calls = 0;
  let output = "";
  const code = await runCli(["--input", directory], {
    fetchImpl: async () => { calls += 1; throw new Error("network must stay unused"); },
    stdout: { write: (text) => { output += text; } },
  });
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(output), { tasks: 2, comments: 1, labels: 1, relations: 1, skippedTasks: 0 });
  assert.equal(calls, 0);
});

test("plan skips existing titles and excludes their comments and relations", async (t) => {
  const rows = fixtureRows();
  const directory = await makeExport(rows);
  t.after(() => rm(directory, { recursive: true, force: true }));
  const bundle = await readSourceBundle(directory);
  const plan = buildMigrationPlan(bundle, [{ id: "helm-1", title: "  PLAN MIGRATION  " }]);
  assert.deepEqual(plan.counts, { tasks: 1, comments: 0, labels: 1, relations: 0, skippedTasks: 1 });
});

test("plan skips archived tasks and their dependent records", async (t) => {
  const directory = await makeExport({
    tasks: [{ id: "src-archived", project_id: "p-local", title: "Finished", archived_at: "2025-01-01T00:00:00Z", labels: '["feature"]' }],
    comments: [{ id: "comment-archived", task_id: "src-archived", body: "old note" }],
    relations: [],
  });
  t.after(() => rm(directory, { recursive: true, force: true }));
  const plan = buildMigrationPlan(await readSourceBundle(directory));
  assert.deepEqual(plan.counts, { tasks: 0, comments: 0, labels: 0, relations: 0, skippedTasks: 1 });
});

test("apply refuses missing credentials before making a request", async (t) => {
  const directory = await makeExport(fixtureRows());
  t.after(() => rm(directory, { recursive: true, force: true }));
  let calls = 0;
  let output = "";
  const code = await runCli(["--input", directory, "--apply"], {
    env: {},
    fetchImpl: async () => { calls += 1; throw new Error("must not call fetch"); },
    stdout: { write: (text) => { output += text; } },
  });
  assert.equal(code, 2);
  assert.match(output, /HELM_SUPABASE_URL, HELM_SUPABASE_ANON_KEY, and HELM_ACCESS_TOKEN/);
  assert.equal(calls, 0);
});

test("apply creates projects, labels, tasks, comments, and relations through mocked fetch", async (t) => {
  const rows = fixtureRows();
  const directory = await makeExport(rows);
  t.after(() => rm(directory, { recursive: true, force: true }));
  const createdTasks = [];
  const labels = new Map();
  const attachedLabels = new Map();
  const comments = [];
  const relations = [];
  const events = [];
  let nextTask = 1;
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input);
    const route = url.pathname.split("/").pop();
    const body = init.body ? JSON.parse(init.body) : null;
    const response = (value) => new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.pathname.endsWith("/auth/v1/user")) return response({ id: "user-1", is_anonymous: false });
    if (!url.pathname.includes("/rest/v1/rpc/")) return new Response("not found", { status: 404 });
    events.push({ route, body });
    if (route === "helm_owner_media_read_20261127_v1" && body.p_issue_id === null) {
      return response({ prefix: "TQ", issues: createdTasks.map((item) => ({ ...item, revision: 1 })) });
    }
    if (route === "ownboard_owner_display_config_20261126_v1") {
      return response({ projects: [], statuses: [{ key: "todo" }, { key: "done" }] });
    }
    if (route === "helm_task_reads_v1") return response({ archived_issues: [], dependencies: relations.map((r) => ({ issue_id:r.issue_id, depends_on_issue_id:r.related_id, type:r.type })) });
    if (route === "helm_project_op_v1") {
      if (body.p_op === "project_create") return response({ id: "target-project" });
      if (body.p_op === "label_list") return response({ labels: [...(labels.get(body.p_body.project_id) ?? [])].map((name) => ({ id: `label-${name}`, name })) });
      if (body.p_op === "label_create") {
        const projectLabels = labels.get(body.p_body.project_id) ?? new Set();
        projectLabels.add(body.p_body.label);
        labels.set(body.p_body.project_id, projectLabels);
        return response({});
      }
      return new Response("unexpected project operation", { status: 400 });
    }
    if (route === "helm_project_label_catalog_v1") return response({ project_id: body.p_project_id, labels: [{ id: "22222222-2222-4222-8222-222222222222", name: "feature" }] });
    if (route === "ownboard_owner_issue_create_20261126_v1") {
      const id = `helm-${nextTask++}`;
      const task = { id, title: body.p_body.title, revision: 1, project_id: body.p_body.project_id };
      createdTasks.push(task);
      attachedLabels.set(id, new Set((body.p_body.label_ids ?? []).map(() => "feature")));
      return response({ request_id: body.p_request_id, state: "committed", issue_id: id, revision: 1 });
    }
    if (route === "helm_owner_media_read_20261127_v1") {
      const taskId = body.p_issue_id;
      const taskLabels = attachedLabels.get(taskId) ?? new Set();
      return response({
        issue: { id: taskId, revision: 1 },
        label_catalog: [{ id: "label-feature", name: "feature" }],
        labels: [...taskLabels].map((name) => ({ id: `label-${name}`, name })),
        comments: comments.filter((comment) => comment.task_id === taskId),
      });
    }
    if (route === "helm_task_op_v1") {
      if (body.p_op === "relation_add") {
        relations.push(body.p_body);
        return response({ request_id: body.p_request_id });
      }
    }
    if (route === "ownboard_owner_comment_create_20261126_v1") {
      const comment = { id: "comment-dest", task_id: body.p_issue_id, content: body.p_body.content };
      comments.push(comment);
      return response({ request_id: body.p_request_id, state: "committed", issue_id: body.p_issue_id, comment_id: comment.id });
    }
    return new Response(`unexpected RPC ${route}`, { status: 400 });
  };

  let output = "";
  const code = await runCli(["--input", directory, "--apply"], {
    env: { HELM_SUPABASE_URL: "https://helm.example.test", HELM_SUPABASE_ANON_KEY: "test-anon", HELM_ACCESS_TOKEN: "test-session" },
    fetchImpl,
    stdout: { write: (text) => { output += text; } },
  });
  assert.equal(code, 0, output);
  assert.deepEqual(JSON.parse(output), { tasks: 2, comments: 1, labels: 1, relations: 1, skippedTasks: 0 });
  assert.deepEqual(createdTasks.map((task) => task.title), ["Plan migration", "Review migration"]);
  assert.deepEqual(events.filter((e) => e.route === "ownboard_owner_issue_create_20261126_v1").map((e) => e.body.p_body.label_ids), [["22222222-2222-4222-8222-222222222222"], []]);
  assert.equal(events.some((e) => e.route === "helm_task_op_v1" && e.body.p_op === "update"), false);
  assert.equal(comments.length, 1);
  assert.equal(relations.length, 1);
  assert.equal(relations[0].type, "blocks");
  assert.equal(events.filter((event) => event.body?.p_op === "project_create").length, 1);
  assert.equal(events.filter((event) => event.body?.p_op === "label_create").length, 1);
  assert.match((await readFile(path.join(directory, "manifest.json"), "utf8")), /schemaVersion/);
});

test("manifest table paths cannot escape the export directory", async (t) => {
  const directory = await makeExport(fixtureRows());
  t.after(() => rm(directory, { recursive: true, force: true }));
  const manifestPath = path.join(directory, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.tables.tasks.file = "../../outside.json";
  await writeFile(manifestPath, JSON.stringify(manifest));
  await assert.rejects(readSourceBundle(directory), /outside its directory/);
});

test('missing selected label stops before task create', async (t) => {
  const directory = await makeExport(fixtureRows());t.after(()=>rm(directory,{recursive:true,force:true}));
  const {applyMigration}=await import('../migrate-local-to-helm.mjs');let creates=0;
  await assert.rejects(applyMigration(await readSourceBundle(directory),{
    verifyUser:async()=>({id:'a'}),rpc:async(name,args)=>{
      if(name==='helm_owner_media_read_20261127_v1')return{prefix:'TQ',issues:[]};
      if(name==='ownboard_owner_display_config_20261126_v1')return{projects:[{id:'target-project',title:'Local'}],statuses:[{key:'todo'}]};
      if(name==='helm_task_reads_v1')return{archived_issues:[]};
      if(name==='helm_project_op_v1')return args.p_op==='label_list'?{labels:['feature']}:{};
      if(name==='helm_project_label_catalog_v1')return{project_id:args.p_project_id,labels:[]};
      if(name==='ownboard_owner_issue_create_20261126_v1'){creates++;throw Error('must not create')};
      throw Error(name);
    }
  }),/missing or ambiguous/);assert.equal(creates,0);
});
