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

// RSA PKCS1 v1.5 manual encrypt (Deno WebCrypto lacks RSAES-PKCS1-v1_5).
import { generateKeyPairSync, privateDecrypt, constants } from "node:crypto";
const rm = src.match(/function derRead[\s\S]*?\n}\n(?=\n\/\/ ---------- ECP client)/)[0]
  .replace(/export function/g, "function").replace(/: Uint8Array/g, "").replace(/: number/g, "")
  .replace(/: string/g, "").replace(/: \[number, number, number\]/g, "")
  .replace(/: \{ n: bigint; e: bigint \}/g, "").replace(/: \[bigint, number\]/g, "");
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64 = (b) => btoa(String.fromCharCode(...b));
class EcpError extends Error { constructor(c, msg) { super(msg); this.code = c; } }
eval(rm + ";globalThis.__rsa = rsaPkcs1EncryptB64");
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pubPem = publicKey.export({ type: "spki", format: "pem" });
const enc = globalThis.__rsa(pubPem, "test-password-123");
assert.equal(privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_PADDING }, Buffer.from(enc, "base64")).toString(), "test-password-123");
assert(!src.includes("RSAES-PKCS1-v1_5\" }, key"), "no WebCrypto PKCS1");
assert(src.includes("ECP 同步發生問題，請稍後再試"), "zh generic error");
console.log("rsa pkcs1 tests OK");

// _failed 錯誤判定：登入失敗不可誤判成功（2026-12-19 實測真因）
assert(src.includes("j._failed === true"), "_failed treated as error");
assert(src.includes("PasswordInputLeaveTimes"), "password attempts warning");
assert(src.includes("避免鎖帳"), "lock warning zh");
assert(!src.includes("diag_identity") && !src.includes("ECP_DIAG_SECRET"), "no diag backdoor");
// 本人資訊多路徑解析
for (const k of ["Qs.MainFrame.page", "Ecp.Calendar.page", "Ecp.Activity.Form.page", "Ecp.CalendarSetup.getCalendarJson", "FDepartmentId"])
  assert(src.includes(k), "identity source " + k);
console.log("identity + _failed tests OK");

// 任務 {text,value} 解析 + 活動比對 + 不顯示診斷訊息（2026-12-19）
assert(!src.includes("taskdiag"), "no taskdiag shown to user");
const tm = src.match(/export function extractTasks[\s\S]*?\n}\n/)[0]
  .replace("export function", "function").replace(/\(raw: unknown\): \{[^}]*\}\[\]/, "(raw)")
  .replace(/: \{ id: string; name: string \}\[\]/g, "").replace(/\(o: unknown, d = 0\)/, "(o, d = 0)")
  .replace(/as Record<string, unknown>/, "").replace(/as string \| undefined/g, "").replace(/Set<string>/g, "Set");
eval(tm + ";globalThis.__tasks = extractTasks");
const tl = globalThis.__tasks({ data: [{ text: "202612管理部月工作-採購及管理(含臨時交辦)", value: "123e4567-e89b-12d3-a456-426614174000" }] });
assert.equal(tl.length, 1); assert.equal(tl[0].id, "123e4567-e89b-12d3-a456-426614174000");
const am = src.match(/export function extractActivities[\s\S]*?\n}\n/)[0]
  .replace("export function", "function").replace(/\(raw: unknown\): \{[^}]*\}\[\]/, "(raw)")
  .replace(/: \{ id: string; name: string; start: string; end: string; hours: number; taskId: string; taskName: string \}\[\]/g, "")
  .replace(/\(o: unknown, d = 0\)/, "(o, d = 0)").replace(/as Record<string, unknown>/, "")
  .replace(/\(\.\.\.ks: string\[\]\)/, "(...ks)").replace(/as string \| undefined/g, "").replace(/Set<string>/g, "Set");
eval(am + ";globalThis.__acts = extractActivities");
const al = globalThis.__acts({ data: [{ FId: "123e4567-e89b-12d3-a456-426614174001", FName: "蘆竹送件", FStartTime: "2026-12-04 09:00", FTaskId: null }] });
assert.equal(al.length, 1); assert.equal(al[0].taskId, "");
console.log("task/activity extract tests OK");

// 請假/空快照不套任務 + 同步結果常駐（2026-12-19 收尾）
assert(src.includes('e.event_type === "LEAVE" || !snap'), "leave/empty snapshot no task");
assert(src.includes("last_result: message"), "sync result persisted");
assert(src.includes("lastResult: conn.last_result"), "status returns last result");
assert(src.includes("移除請假任務"), "leave task removal reported");
const voyage = readFileSync(new URL("../../assets/helm-voyage-gcal-drive1.js", import.meta.url), "utf8");
assert(voyage.includes("上次同步結果"), "frontend shows persistent result");
console.log("leave + persistent result tests OK");

// 自動撈取負責人/部門/任務（2026-12-19）
assert(src.includes("refreshEcpProfile"), "auto fetch profile");
assert(src.includes("ecp_tasks: tasks"), "tasks stored");
assert(src.includes("user_ecp_tasks"), "task list auto imported");
assert(voyage.includes("已從 ECP 自動帶入"), "frontend readonly fetched");
assert(voyage.includes("手動備援"), "manual fallback");
console.log("auto-fetch tests OK");

// 同步方向開關（單向預設/雙向拉回、伺服器端檢查）
assert(src.includes('body.action === "set_direction"'), "set_direction action");
assert(src.includes('conn.sync_direction === "two_way"'), "direction server check");
assert(src.includes("從 ECP 拉回"), "pull count in result");
assert(src.includes("衝突以 HELM 為準"), "conflict helm wins");
assert(src.includes('source: "ecp"'), "pulled entries marked");
// 多任務全撈 + 負責人/部門空白自動填入不覆蓋
assert(src.includes("sort_order: ti"), "all tasks with order");
assert(src.includes("!String(curProf.ecp_responsible_person"), "blank-only owner fill");
assert(src.includes("!String(curExp.ecp_department"), "blank-only dept fill");
console.log("direction/all-tasks/autofill tests OK");
assert(src.includes('cronBody.action === "cron_sync"'), "cron auto sync");
assert(src.includes("age < 60_000"), "1min debounce");
console.log("cron debounce tests OK");
