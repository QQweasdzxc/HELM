import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const skill = await readFile(new URL("SKILL.md", root), "utf8");
const cliReference = await readFile(new URL("references/cli.md", root), "utf8");
const readme = await readFile(new URL("README.md", root), "utf8");

test("limits the skill to HELM task workflows", () => {
  assert.match(skill, /when the request names HELM, TRQN HELM, or helm-taskctl/);
  assert.match(skill, /Not for GitHub, Phabricator/);
});

test("documents authentication and the sibling CLI prerequisite", () => {
  for (const name of ["HELM_SUPABASE_URL", "HELM_SUPABASE_ANON_KEY", "HELM_ACCESS_TOKEN"]) {
    assert.ok(skill.includes(name));
    assert.ok(cliReference.includes(name));
  }
  assert.match(skill, /sibling issue for row 47/);
});

test("calls out the original local-only conversation and worktree features", () => {
  assert.match(skill, /does not provide the original Taskboard's local companion/);
  assert.match(skill, /cannot bind an issue to the current Codex conversation/);
  assert.match(skill, /cannot create or manage a task worktree/);
  assert.match(readme, /conversation binding, and worktree operations/);
});

test("documents HELM task identifiers and version conflict behavior", () => {
  assert.match(skill, /TQ-123/);
  assert.match(skill, /reports a conflict/);
  assert.match(cliReference, /issue move ID --status STATUS/);
});
