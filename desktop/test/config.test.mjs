import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const config = JSON.parse(await readFile(new URL("../tauri.conf.json", import.meta.url), "utf8"));
const workflow = await readFile(new URL("../../.github/workflows/desktop-build.yml", import.meta.url), "utf8");

test("loads the hosted HELM site in the native window", () => {
  assert.equal(config.build.frontendDist, "https://qqweasdzxc.github.io/HELM/");
  assert.equal(config.app.windows.length, 1);
  assert.equal(config.app.windows[0].url, "https://qqweasdzxc.github.io/HELM/");
});

test("does not configure updater or signing", () => {
  assert.equal(config.bundle.createUpdaterArtifacts, false);
  assert.equal(Object.hasOwn(config.bundle, "macOS"), false);
  assert.equal(Object.hasOwn(config, "plugins"), false);
  assert.doesNotMatch(JSON.stringify(config), /signingIdentity|notarization/i);
  assert.doesNotMatch(workflow, /TAURI_SIGNING|APPLE_CERTIFICATE|APPLE_ID|secrets\./i);
});

test("only builds packages from a manual workflow dispatch", () => {
  assert.match(workflow, /^on:\n  workflow_dispatch:\s*$/m);
  assert.doesNotMatch(workflow, /^  (push|pull_request|schedule):/m);
  assert.match(workflow, /actions\/upload-artifact@v4/);
  assert.match(workflow, /if-no-files-found: error/);
  assert.match(workflow, /@tauri-apps\/cli@2\.13\.0/);
});

