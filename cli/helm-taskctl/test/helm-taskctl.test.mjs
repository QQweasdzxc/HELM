import assert from "node:assert/strict";
import test from "node:test";
import { parseArgs, runCli } from "../helm-taskctl.mjs";

const task = {
  id: "00000000-0000-4000-8000-000000000001",
  number: 12,
  title: "Review onboarding",
  description: "Check the setup steps.",
  status: "todo",
  priority: "medium",
  project_id: null,
  start_date: null,
  due_date: null,
  revision: 4,
  position: 0,
  created_at: "2026-11-30T00:00:00Z",
  labels: [],
};

const environment = {
  HELM_SUPABASE_URL: "https://example.supabase.co",
  HELM_SUPABASE_ANON_KEY: "test-anon-key",
  HELM_ACCESS_TOKEN: "test-access-token",
};

function response(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function harness({ issues = [task], getIssues, onRpc } = {}) {
  const calls = [];
  const fetchImpl = async (input, init) => {
    const url = new URL(input);
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
    if (url.pathname.endsWith("/auth/v1/user")) return response({ id: "user-1", is_anonymous: false });
    const name = url.pathname.split("/").at(-1);
    if (onRpc) {
      const result = await onRpc(name, calls.at(-1).body, calls);
      if (result !== undefined) return response(result);
    }
    if (name === "helm_owner_media_read_20261127_v1" && (init.body ? JSON.parse(init.body).p_issue_id : undefined) === null) return response({ prefix: "TQ", issues: getIssues ? getIssues() : issues });
    if (name === "ownboard_owner_display_config_20261126_v1") return response({
      projects: [],
      statuses: ["todo", "in_progress", "done"].map((key) => ({ key })),
    });
    if (name === "helm_owner_media_read_20261127_v1") return response({
      issue: (getIssues ? getIssues() : issues)[0],
      comments: [],
      labels: [],
      label_catalog: [],
      attachments: [],
    });
    if (name === "helm_task_reads_v1") return response({ archived_issues: [], dependencies: [] });
    return response({ message: `Unexpected RPC ${name}` }, 404);
  };
  return { calls, fetchImpl };
}

function streams() {
  let out = "";
  let err = "";
  return {
    stdout: { write(value) { out += value; } },
    stderr: { write(value) { err += value; } },
    output: () => ({ out, err }),
  };
}

test("parses options with separated and equals values", () => {
  assert.deepEqual(parseArgs(["issue", "list", "--status", "todo", "--json"]), {
    positionals: ["issue", "list"],
    options: { status: "todo", json: true },
  });
  assert.deepEqual(parseArgs(["issue", "show", "TQ-12", "--project=local"]), {
    positionals: ["issue", "show", "TQ-12"],
    options: { project: "local" },
  });
});

test("lists the authenticated user's tasks without making live requests", async () => {
  const { calls, fetchImpl } = harness();
  const io = streams();
  const code = await runCli(["issue", "list"], { env: environment, fetchImpl, ...io });
  assert.equal(code, 0);
  assert.match(io.output().out, /TQ-12\ttodo\tmedium\tReview onboarding/);
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.init.credentials === "omit"));
});

test("maps a task priority update to the versioned HELM RPC and verifies readback", async () => {
  let current = { ...task };
  let mutation;
  const { calls, fetchImpl } = harness({
    getIssues: () => [current],
    onRpc(name, body) {
      if (name === "ownboard_owner_issue_basic_update_20261126_v1") {
        mutation = body;
        current = { ...current, priority: body.p_patch.priority, revision: 5 };
        return { request_id: body.p_request_id, state: "committed", issue_id: current.id, revision: 5 };
      }
      return undefined;
    },
  });
  const io = streams();
  const code = await runCli(["issue", "priority", "TQ-12", "--value", "high"], { env: environment, fetchImpl, ...io });
  assert.equal(code, 0, io.output().err);
  assert.equal(mutation.p_expected_revision, 4);
  assert.deepEqual(mutation.p_patch, { priority: "high" });
  assert.match(io.output().out, /high/);
  assert.ok(calls.some((call) => call.url.pathname.endsWith("/rest/v1/rpc/ownboard_owner_issue_basic_update_20261126_v1")));
});

test("does not retry a write after a network error", async () => {
  let operationCalls = 0;
  const { fetchImpl } = harness({
    onRpc(name) {
      if (name === "helm_task_op_v1") {
        operationCalls += 1;
        throw new TypeError("offline");
      }
      return undefined;
    },
  });
  const io = streams();
  const code = await runCli(["issue", "archive", "TQ-12"], { env: environment, fetchImpl, ...io });
  assert.equal(code, 1);
  assert.equal(operationCalls, 1);
  assert.match(io.output().err, /Request ID/);
  assert.match(io.output().err, /Check HELM before repeating/);
});

test("rejects invalid dates before issuing an update", async () => {
  const { calls, fetchImpl } = harness();
  const io = streams();
  const code = await runCli(["issue", "due-date", "TQ-12", "--date", "2026-02-30"], { env: environment, fetchImpl, ...io });
  assert.equal(code, 2);
  assert.match(io.output().err, /valid YYYY-MM-DD/);
  assert.equal(calls.filter((call) => call.init.method === "POST" && call.url.pathname.endsWith("ownboard_owner_issue_basic_update_20261126_v1")).length, 0);
});

test("prints help without requiring credentials", async () => {
  const io = streams();
  const code = await runCli(["--help"], { env: {}, ...io });
  assert.equal(code, 0);
  assert.match(io.output().out, /helm-taskctl/);
});

test('label add uses supported owner update contract',async()=>{
 let labels=[],seen=[];const {fetchImpl}=harness({onRpc(name,body){seen.push({name,body});if(name==='helm_owner_media_read_20261127_v1'&&body.p_issue_id!==null)return{issue:task,labels,label_catalog:[{id:'22222222-2222-4222-8222-222222222222',name:'feature'}]};if(name==='ownboard_owner_issue_basic_update_20261126_v1'){labels=[{id:body.p_patch.label.id,name:'feature'}];return{state:'committed',request_id:body.p_request_id,issue_id:task.id,revision:5}}}});const io=streams();assert.equal(await runCli(['issue','label','add','TQ-12','--label','feature'],{env:environment,fetchImpl,...io}),0,io.output().err);assert.equal(seen.some(x=>x.name==='helm_task_op_v1'&&x.body.p_op==='update'),false);assert.equal(seen.find(x=>x.name==='ownboard_owner_issue_basic_update_20261126_v1').body.p_patch.label.detach,false);
});
test('project name and README options reach their handlers',async()=>{
 const {fetchImpl}=harness({onRpc(name,body){if(name==='helm_project_op_v1'&&body.p_op==='project_create')return{id:'p'};if(name==='ownboard_owner_display_config_20261126_v1')return{projects:[{id:'p',title:'HELM-TEST'}],statuses:[]};if(name==='helm_project_op_v1'&&body.p_op==='readme_save')return{project_id:'p',content:body.p_body.content,version:1}}});let io=streams();assert.equal(await runCli(['project','create','--name','HELM-TEST'],{env:environment,fetchImpl,...io}),0,io.output().err);io=streams();assert.equal(await runCli(['project','readme','set','p','--content','test','--if-version','0'],{env:environment,fetchImpl,...io}),0,io.output().err);
});
