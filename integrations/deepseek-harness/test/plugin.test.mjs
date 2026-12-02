import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  apply,
  DEFAULT_HELM_BASE_URL,
  resolveHelmUrl,
  ROUTE,
} from "../index.js";

function createHarness(baseUrl) {
  let route;
  let effect;
  const ctx = {
    effect(callback) { effect = callback; },
    webServer: {
      register(config) { route = config; return () => {}; },
    },
  };
  apply(ctx, { baseUrl });
  effect();
  return route;
}

function responseRecorder() {
  return {
    status: null,
    headers: null,
    body: "",
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body = "") { this.body = body; },
  };
}

test("default URL is the hosted HELM app with the DeepSeek host marker", () => {
  assert.equal(DEFAULT_HELM_BASE_URL, "https://qqweasdzxc.github.io/HELM/");
  assert.equal(resolveHelmUrl(DEFAULT_HELM_BASE_URL), "https://qqweasdzxc.github.io/HELM/?host=deepseek-harness");
  assert.equal(resolveHelmUrl("https://preview.example.test/helm"), "https://preview.example.test/helm?host=deepseek-harness");
});

test("rejects insecure remote URLs, credentials, and query strings", () => {
  assert.throws(() => resolveHelmUrl("http://example.test/helm"), /must use HTTPS/);
  assert.throws(() => resolveHelmUrl("https://user:pass@example.test/helm"), /must use HTTPS/);
  assert.throws(() => resolveHelmUrl("https://example.test/helm?token=secret"), /must use HTTPS/);
  assert.equal(resolveHelmUrl("http://localhost:4173/"), "http://localhost:4173/?host=deepseek-harness");
});

test("redirects the Harness route without making a network request", async () => {
  const route = createHarness("https://preview.example.test/HELM/");
  const response = responseRecorder();
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => { fetchCalls += 1; throw new Error("network is disabled in this test"); };
  try {
    await route.handler({}, response);
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(route.kind, "exact");
  assert.equal(route.path, ROUTE);
  assert.equal(response.status, 307);
  assert.equal(response.headers.location, "https://preview.example.test/HELM/?host=deepseek-harness");
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(fetchCalls, 0);
});

test("invalid configuration returns a safe unavailable response", async () => {
  const route = createHarness("https://example.test/helm?token=not-a-secret");
  const response = responseRecorder();
  await route.handler({}, response);
  assert.equal(response.status, 503);
  assert.match(response.body, /Check HELM_BASE_URL/);
  assert.doesNotMatch(response.body, /token/);
});

test("client bundle only references the HELM integration route", async () => {
  const client = await readFile(new URL("../client.js", import.meta.url), "utf8");
  assert.match(client, /\/integrations\/helm/);
  assert.match(client, /dsh-helm/);
  assert.doesNotMatch(client, /taskboard/i);
  assert.doesNotMatch(client, /codex-taskboard/i);
});
