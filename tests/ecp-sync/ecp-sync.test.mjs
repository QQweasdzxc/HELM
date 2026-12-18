// Mock tests: payload assembly + login failure message. No real credentials.
import assert from "node:assert";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../supabase/functions/helm-ecp-sync/index.ts", import.meta.url), "utf8");
// Extract buildActivityPayload and evaluate it standalone.
const m = src.match(/export function buildActivityPayload[\s\S]*?\n}\n/);
assert(m, "buildActivityPayload found");
const js = m[0].replace("export function", "function").replace(/\(e: \{[\s\S]*?\}\)/, "(e)").replace("(k: string)", "(k)");
const build = eval("(" + js + ")");

const p = build({
  title: "採購", start: "2026-12-19 09:00", end: "2026-12-19 10:00", hours: 1,
  userId: "u1", userName: "陳彥達-UU", deptId: "d1", deptName: "UU管理部",
  taskId: "t1", taskName: "202612管理部月工作-採購及管理(含臨時交辦)",
});
const d = p.data[0];
assert.equal(d.FName, "採購");
assert.equal(d.FStatus, "New");
assert.equal(d.FHours, "1.0");
assert.equal(d.FStartTime, "2026-12-19 09:00");
assert.equal(d.FTaskId, "t1");
assert.equal(d.FCustomerId, null);
assert.equal(d["FCustomerId$"], "");
assert.equal(d.FSerailNumber, null);

// Login failure must surface plain-language update-credentials message.
assert(src.includes("ECP 登入失敗，帳號或密碼可能已變更，請在航行設定更新 ECP 帳密"));
// Password never returned by status action.
const statusBlock = src.match(/action === "status"[\s\S]*?\n    }/)[0];
assert(!statusBlock.includes("password_cipher") && !statusBlock.includes("password_iv"));
// Feature gate server-side.
assert(src.includes('p_feature: "ecp_sync"'));
console.log("ecp-sync mock tests OK");
