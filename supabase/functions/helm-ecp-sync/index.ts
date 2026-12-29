// HELM ECP 同步：航行日誌工時 -> ECP 活動日曆。
// ECP 帳密以 AES-GCM 加密存 helm_ecp_connections（RLS 無 policy，前端讀不到密碼），
// 只有本函式（service role）能解密登入 ECP。登入失敗回白話錯誤，請使用者更新帳密。
import { cronAuthorized, featureAllowed, requireUser } from "../_shared/helm-auth.ts";
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const ECP = "https://econtact.chainsea.com.tw/ecp/";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

// ---------- crypto (AES-GCM) ----------
async function aesKey() {
  const raw = Uint8Array.from(atob(Deno.env.get("ECP_CRED_KEY")!), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function encryptPw(pw: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), new TextEncoder().encode(pw));
  return { cipher: b64(new Uint8Array(ct)), iv: b64(iv) };
}
async function decryptPw(cipher: string, iv: string) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await aesKey(), unb64(cipher));
  return new TextDecoder().decode(pt);
}

// ---------- supabase REST (service role) ----------
async function db(path: string, method = "GET", body?: unknown, prefer?: string) {
  const r = await fetch(`${SUPA}/rest/v1/${path}`, {
    method,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}`);
  return t ? JSON.parse(t) : null;
}

// ---------- 背景逐人功能開關(批A 2026-12-26)----------
// service role 逐人查:走 public.helm_feature_allowed_for_user_v1(僅 service_role 可執行),
// 語意與前台 helm_feature_allowed_v1 相同(登艦核准 + 目錄 + 開關,預設開,
// month_close/sailor 預設關)。查不到/錯誤一律 fail-closed 跳過該人並記錄,
// 不讓背景同步在開關關閉(或核准失效)時繼續跑。
async function featureAllowedFor(userId: string, feature: string): Promise<boolean> {
  try {
    return (await db("rpc/helm_feature_allowed_for_user_v1", "POST",
      { p_user_id: userId, p_feature: feature })) === true;
  } catch { return false; }
}
async function accessAllowedFor(userId: string): Promise<boolean> {
  try {
    return (await db("rpc/helm_access_allowed_for_user_v1", "POST",
      { p_user_id: userId })) === true;
  } catch { return false; }
}


// ---------- RSA PKCS#1 v1.5（ECP Rsa.js/JSEncrypt 相容；Deno WebCrypto 不支援此演算法，手寫） ----------
function derRead(buf: Uint8Array, off: number): [number, number, number] {
  const tag = buf[off]; let len = buf[off + 1]; let hdr = 2;
  if (len & 0x80) { const n = len & 0x7f; len = 0; for (let i = 0; i < n; i++) len = (len << 8) | buf[off + 2 + i]; hdr = 2 + n; }
  return [tag, off + hdr, len];
}
export function parseRsaPublicKey(der: Uint8Array): { n: bigint; e: bigint } {
  // SPKI: SEQ { SEQ { OID, NULL }, BITSTRING { SEQ { INT n, INT e } } }
  // 或 PKCS#1: SEQ { INT n, INT e }
  let [, body] = derRead(der, 0);
  let [tag, b2, l2] = derRead(der, body);
  if (tag === 0x30) { // SPKI algorithm seq -> skip to bitstring
    const [, bb, bl] = derRead(der, body + l2 + (b2 - body));
    body = bb + 1; // skip unused-bits byte
    [, body] = derRead(der, body);
  }
  const readInt = (off: number): [bigint, number] => {
    const [, b, l] = derRead(der, off);
    let v = 0n; for (let i = 0; i < l; i++) v = (v << 8n) | BigInt(der[b + i]);
    return [v, b + l];
  };
  const [n, next] = readInt(body);
  const [e] = readInt(next);
  return { n, e };
}
export function rsaPkcs1EncryptB64(publicKeyB64OrPem: string, plain: string): string {
  const der = unb64(publicKeyB64OrPem.replace(/-----[^-]+-----/g, "").replace(/\s/g, ""));
  const { n, e } = parseRsaPublicKey(der);
  const k = Math.ceil(n.toString(16).length / 2);
  const msg = new TextEncoder().encode(plain);
  if (msg.length > k - 11) throw new EcpError("login_failed", "ECP 登入失敗，帳號或密碼可能已變更，請在航行設定更新 ECP 帳密");
  const ps = new Uint8Array(k - msg.length - 3);
  for (let i = 0; i < ps.length;) { const r = crypto.getRandomValues(new Uint8Array(ps.length - i)); for (const b of r) if (b !== 0 && i < ps.length) ps[i++] = b; }
  const em = new Uint8Array(k); em[1] = 2; em.set(ps, 2); em.set(msg, k - msg.length);
  let m = 0n; for (const b of em) m = (m << 8n) | BigInt(b);
  let c = 1n, base = m % n, exp = e;
  while (exp > 0n) { if (exp & 1n) c = (c * base) % n; base = (base * base) % n; exp >>= 1n; }
  const out = new Uint8Array(k);
  for (let i = k - 1; i >= 0; i--) { out[i] = Number(c & 0xffn); c >>= 8n; }
  return b64(out);
}

// ---------- ECP client ----------
class EcpError extends Error { code: string; constructor(code: string, msg: string) { super(msg); this.code = code; } }

// ---------- 離線佇列：失敗分類＋退避（2026-12-29 VPN 備案）----------
// blocked=連不上/被擋（VPN、閘道、逾時）：資料排隊，慢速重試，絕不一直登入。
// credential=帳密/TOTP：熔斷，更新帳密前不再嘗試登入（防鎖帳）。
// fault=ECP 故障/未知：指數退避，上限 1 小時。
export function classifyEcpError(e: unknown): "blocked" | "credential" | "fault" {
  const code = (e as any)?.code || "";
  const msg = String((e as any)?.message || e || "");
  if (code === "login_failed" || code === "totp") return "credential";
  if (code === "blocked") return "blocked";
  if (/fetch failed|network|timed? ?out|abort|ECONN|ENOTFOUND|EAI_AGAIN|socket|TLS|certificate/i.test(msg)) return "blocked";
  if (/VPN|請先登入.*VPN|來源.*不允許|access denied|forbidden/i.test(msg)) return "blocked";
  return "fault";
}
export function retryDelayMs(cls: string, consecutive: number): number | null {
  if (cls === "credential") return null; // 熔斷：不自動重試
  const n = Math.max(1, consecutive);
  if (cls === "blocked") return Math.min(30 * 60_000 * 2 ** (n - 1), 2 * 3600_000); // 30分→1時→2時封頂
  return Math.min(5 * 60_000 * 2 ** (n - 1), 3600_000); // fault 5分起、1時封頂
}
export function queueKey(userId: string, entryId: string, version: string): string {
  return `ecp:${userId}:${entryId}:${version}`;
}
export function entryVersion(e: any): string {
  // 內容版本：任一欄位改了就換鍵，舊佇列作廢，避免送舊快照
  return [e.title || "", e.work_date || "", e.started_at || "", e.ended_at || "",
    e.hours || "", e.event_type || "", e.ecp_task_name_snapshot || ""].join("|");
}
export function exportCsv(rows: any[]): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["冪等鍵(勿改)", "日期", "開始", "結束", "小時", "名稱", "ECP任務", "類型", "操作"];
  const lines = rows.map((r) => {
    const q = r.payload || {};
    return [r.idempotency_key, q.work_date, q.start, q.end, q.hours,
      String(q.title || "").slice(0, 50), q.task || "", q.event_type || "", r.op === "delete" ? "刪除" : "新增/更新"]
      .map(esc).join(",");
  });
  return "\ufeff" + [head.map(esc).join(","), ...lines].join("\r\n") + "\r\n";
}
const HEALTH_MSG: Record<string, string> = {
  blocked: "目前連不到 ECP（可能被 VPN／網路管控擋下），工時已排隊保存，連通後自動補送；也可匯出清單在公司電腦手動補登。",
  credential: "ECP 帳密需要更新，已停止自動登入避免鎖帳；請在航行設定更新帳密後再同步，工時都還在佇列裡。",
  fault: "ECP 目前回應異常，工時已排隊，系統會自動慢速重試。",
};

export function buildActivityPayload(e: {
  title: string; start: string; end: string; hours: number;
  userId: string; userName: string; deptId: string; deptName: string;
  taskId: string | null; taskName: string; entityId?: string | null;
}) {
  const rel = (k: string) => ({ [k]: null, [k + "$"]: "" });
  return {
    data: [{
      ...(e.entityId ? { FId: e.entityId } : {}),
      FName: String(e.title||'').slice(0,50), FSerailNumber: null, FType: null,
      FStatus: "New", "FStatus$": "新增",
      FStartTime: e.start, FEndTime: e.end, FHours: e.hours.toFixed(1),
      FUserId: e.userId, "FUserId$": e.userName,
      FDepartmentId: e.deptId, "FDepartmentId$": e.deptName,
      FTaskId: e.taskId, "FTaskId$": e.taskName || "",
      ...rel("FCustomerId"), ...rel("FLeadId"), ...rel("FOpportunityId"),
      ...rel("FProcessKnowledgeId"), ...rel("FProjectId"), ...rel("FServiceRequestId"),
      FAttachmentCount: 0,
      FCreateDepartmentId: null, "FCreateDepartmentId$": "", FCreateTime: null,
      FCreateUserId: null, "FCreateUserId$": "",
      FUpdateDepartmentId: null, "FUpdateDepartmentId$": "", FUpdateTime: null,
      FUpdateUserId: null, "FUpdateUserId$": "",
    }],
  };
}


export function extractTasks(raw: unknown): { id: string; name: string }[] {
  const guidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  const out: { id: string; name: string }[] = []; const seen = new Set<string>();
  const walk = (o: unknown, d = 0) => {
    if (!o || typeof o !== "object" || d > 7) return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, d + 1)); return; }
    const rec = o as Record<string, unknown>;
    const name = [rec.FName, rec.name, rec.FTaskName, rec.taskName, rec.FSubject, rec.text, rec.label]
      .find((v) => typeof v === "string" && v.trim()) as string | undefined;
    const id = [rec.FId, rec.id, rec.FTaskId, rec.taskId, rec.FGuid, rec.guid, rec.value]
      .find((v) => typeof v === "string" && guidRe.test(v)) as string | undefined;
    if (name && id && !seen.has(id)) { seen.add(id); out.push({ id, name: name.trim() }); }
    Object.values(rec).forEach((v) => walk(v, d + 1));
  };
  walk(raw); return out;
}
export function extractActivities(raw: unknown): { id: string; name: string; start: string; end: string; hours: number; taskId: string; taskName: string; serial: string }[] {
  const guidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  const out: { id: string; name: string; start: string; end: string; hours: number; taskId: string; taskName: string }[] = []; const seen = new Set<string>();
  const walk = (o: unknown, d = 0) => {
    if (!o || typeof o !== "object" || d > 8) return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, d + 1)); return; }
    const r = o as Record<string, unknown>;
    const str = (...ks: string[]) => ks.map((k) => r[k]).find((v) => typeof v === "string" && v.trim()) as string | undefined;
    const id = [r.FId, r.id, r.entityId, r.FGuid, r.FActivityId, r.activityId, r.value, r.key].find((v) => typeof v === "string" && guidRe.test(v)) as string | undefined;
    const name = str("FName", "name", "title", "text", "subject", "FSubject", "FTitle", "label", "FActivityName");
    let start = str("FStartTime", "start", "startTime", "start_time", "date", "FStart", "startDate", "FDate", "FBeginTime", "begin", "FTime");
    if (!start) { const num = [r.start, r.FStartTime, r.startTime].find((v) => typeof v === "number" && v > 1e11); if (num) start = new Date(Number(num)).toISOString(); }
    if (start) { const dm = start.match(/\/Date\((\d+)\)\//); if (dm) start = new Date(Number(dm[1])).toISOString(); }
    if (id && name && start && (/\d{4}-\d{2}-\d{2}/.test(start) || /\d{1,2}\/\d{1,2}\/\d{4}/.test(start)) && !seen.has(id)) {
      seen.add(id);
      const endRaw = str("FEndTime", "end", "endTime", "end_time", "FEnd", "endDate") || "";
      const hrs = Number(r.FHours ?? r.hours ?? r.FHour ?? 0) || 0;
      out.push({ id, name: name.trim(), start, end: endRaw, hours: hrs, taskId: typeof r.FTaskId === "string" ? r.FTaskId : "", taskName: str("FTaskId$", "taskName", "FTaskName") || "", serial: str("FSerailNumber","FSerialNumber") || "" });
    }
    Object.values(r).forEach((v) => walk(v, d + 1));
  };
  walk(raw); return out;
}
export function shapeOf(o: unknown, d = 0): string {
  if (o === null) return "null";
  if (Array.isArray(o)) return `array:${o.length}[${o.length ? shapeOf(o[0], d + 1) : ""}]`;
  if (typeof o === "object") {
    if (d > 3) return "obj";
    return "{" + Object.entries(o as object).slice(0, 12).map(([k, v]) =>
      `${k}:${typeof v === "string" ? "s" + Math.min(v.length, 40) : shapeOf(v, d + 1)}`).join(",") + "}";
  }
  return typeof o;
}

class Ecp {
  cookies = new Map<string, string>();
  takeCookies(r: Response) {
    for (const c of r.headers.getSetCookie?.() || []) {
      const [pair] = c.split(";"); const i = pair.indexOf("=");
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  async call(name: string, args: unknown, pagecode: string) {
    const r = await fetch(ECP + name + ".data", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=UTF-8", "Qs-Pagecode": pagecode,
        Referer: ECP + pagecode + ".page",
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body: JSON.stringify(args ?? {}), redirect: "manual",
    });
    this.takeCookies(r);
    const t = await r.text();
    if ([403, 407, 502, 503, 504].includes(r.status))
      throw new EcpError("blocked", HEALTH_MSG.blocked);
    let j: any = null; try { j = JSON.parse(t); } catch { /* html = session invalid / gateway page */ }
    if (!j) {
      if (/vpn|forbidden|access denied/i.test(t.slice(0, 2000)))
        throw new EcpError("blocked", HEALTH_MSG.blocked);
      throw new EcpError("session", "ECP 登入狀態失效，請更新帳密後再試");
    }
    if (j._failed === true || j.success === false || j.errorMessage) {
      const code = String(j.code || "");
      const raw = String(j.errorMessage || j.message || "");
      if (code.includes("PasswordInputLeaveTimes") || /password entry error/i.test(raw)) {
        const left = raw.match(/(\d+)\s*entry opportunities/i)?.[1];
        throw new EcpError("login_failed", `ECP 登入失敗，帳號或密碼可能已變更，請在航行設定更新 ECP 帳密${left ? `（ECP 還剩 ${left} 次輸入機會，請確認密碼正確再試，避免鎖帳）` : ""}`);
      }
      if (code.includes("SessionInvalid")) throw new EcpError("session", "ECP 登入狀態失效，請更新帳密後再試");
      throw new EcpError("ecp", /[\u4e00-\u9fff]/.test(raw) ? raw : "ECP 回應失敗，請稍後再試");
    }
    return j.json ?? j;
  }
  async login(loginName: string, password: string) {
    let page: Response;
    try { page = await fetch(ECP + "Qs.OnlineUser.Login.page", { redirect: "manual" }); }
    catch { throw new EcpError("blocked", HEALTH_MSG.blocked); }
    if ([403, 407, 502, 503, 504].includes(page.status))
      throw new EcpError("blocked", HEALTH_MSG.blocked);
    this.takeCookies(page); await page.text();
    const { publicKey } = await this.call("Qs.Misc.getLoginPublicKey", null, "Qs.OnlineUser.Login");
    const encB64 = rsaPkcs1EncryptB64(String(publicKey), password);
    let ret: any;
    try {
      ret = await this.call("Qs.OnlineUser.login", {
        loginName, password: encB64, language: "zh-tw",
        totpCode: "", extraArgs: null, checkRelogin: true,
      }, "Qs.OnlineUser.Login");
    } catch (e) {
      if (e instanceof EcpError && (e.code === "login_failed" || e.code === "blocked" || e.code === "totp")) throw e;
      if (e instanceof EcpError) throw new EcpError("login_failed", "ECP 登入失敗，帳號或密碼可能已變更，請在航行設定更新 ECP 帳密");
      throw e;
    }
    if (ret?.relogin) { // 已在別處登入：確認接管
      ret = await this.call("Qs.OnlineUser.login", {
        loginName, password: encB64, language: "zh-tw", totpCode: "", extraArgs: null,
      }, "Qs.OnlineUser.Login");
    }
    if (ret?.requireTotp || ret?.requireTotpSetup)
      throw new EcpError("totp", "ECP 帳號需要兩步驟驗證，目前無法自動同步，請聯絡艦長");
    return ret;
  }
  // 開新增表單取得本人 FUserId/部門/當月任務（表單開啟時自動帶入）
  taskDiag = "";
  actDiag = "";
  async formDefaults(userId = "") {
    const now = fmtTpe(new Date());
    const variants: unknown[] = [{}, { FUserId: userId }, { date: now.slice(0, 10) },
      { FStartTime: now.slice(0, 7) + "-01", FEndTime: now.slice(0, 10) },
      { month: now.slice(0, 7) }, { yearMonth: now.slice(0, 7).replace("-", "") }];
    const diags: string[] = [];
    for (const args of variants) {
      try {
        const raw = await this.call("Ecp.Task.getTimeReportTasks", args, "Ecp.Activity.Form");
        const list = extractTasks(raw);
        diags.push(`${JSON.stringify(args)}=>${shapeOf(raw)} tasks:${list.length}${list[0] ? " first:" + list[0].name : ""}`);
        if (list.length) { this.taskDiag = diags.join(" | "); return list; }
      } catch (e) { diags.push(`${JSON.stringify(args)}=>ERR ${e instanceof Error ? e.message.slice(0, 40) : ""}`); }
    }
    this.taskDiag = diags.join(" | ");
    return [];
  }
  async fetchActivities(fromMonth: string) {
    const start = `${fromMonth}-01`, end = fmtTpe(new Date()).slice(0, 10);
    const tries: [string, unknown, string][] = [
      ["Ecp.CalendarSetup.getCalendarJson", { type: "activity", value: "Ecp.Activity", startDate: start, endDate: end }, "Ecp.Calendar"],
      ["Ecp.CalendarSetup.getCalendarJson", { startDate: start, endDate: end }, "Ecp.Calendar"],
      ["Ecp.CalendarSetup.getCalendarJson", { FStartTime: start, FEndTime: end }, "Ecp.Calendar"],
      ["Ecp.CalendarSetup.getCalendarJson", {}, "Ecp.Calendar"],
      ["Ecp.Activity.getList", {}, "Ecp.Activity.List"],
      ["Ecp.Activity.query", {}, "Ecp.Activity.List"],
      ["Ecp.Activity.getData", {}, "Ecp.Activity.List"],
      ["Ecp.CalendarSetup.getCalendarJson", { type: "activity", value: "Ecp.Activity", view: "month", date: start }, "Ecp.Calendar"],
      ["Ecp.CalendarSetup.getCalendarJson", { type: "activity", value: "Ecp.Activity", FStartTime: start + " 00:00", FEndTime: end + " 23:59" }, "Ecp.Calendar"],
      ["Ecp.Activity.getListData", {}, "Ecp.Activity.List"],
      ["Ecp.Activity.queryList", {}, "Ecp.Activity.List"],
    ];
    let best: ReturnType<typeof extractActivities> = [];
    const diags: string[] = [];
    for (const [name, args, pc] of tries) {
      try {
        const raw = await this.call(name, args, pc);
        const list = extractActivities(raw);
        diags.push(`${name} ${JSON.stringify(args).slice(0,60)}=>${shapeOf(raw).slice(0,220)} acts:${list.length}${list[0] ? " first:" + list[0].name.slice(0,30) + "@" + list[0].start.slice(0,25) : ""}`);
        if (list.length > best.length) best = list;
        if (best.length >= 15) break;
      } catch (e) { diags.push(`${name}=>ERR ${e instanceof Error ? e.message.slice(0,40) : ""}`); }
    }
    this.actDiag = diags.join(" | ").slice(0, 1800);
    return best;
  }
  async page(path: string) {
    const r = await fetch(ECP + path, {
      headers: { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
      redirect: "manual",
    });
    this.takeCookies(r);
    return await r.text();
  }
  // 本人資訊解析：登入回應 -> 主框架/日曆/表單/列表頁 -> OnlineUser/日曆 .data 端點
  // 只認欄位名對應的 GUID，不寫死任何使用者 GUID。
  identityFromObject(obj: unknown, found: any, depth = 0) {
    if (!obj || typeof obj !== "object" || depth > 6) return;
    const guidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const userKeys = ["FUserId", "userId", "UserId", "currentUserId", "onlineUserId", "loginUserId", "FCreateUserId"];
    const deptKeys = ["FDepartmentId", "departmentId", "DepartmentId", "deptId", "FDeptId", "FCreateDepartmentId"];
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (typeof v === "string" && guidRe.test(v)) {
        if (!found.userId && userKeys.includes(k)) found.userId = v;
        if (!found.deptId && deptKeys.includes(k)) found.deptId = v;
      } else if (typeof v === "string" && v) {
        if (!found.userName && ["FUserId$", "userName", "UserName", "FCreateUserId$"].includes(k)) found.userName = v;
        if (!found.deptName && ["FDepartmentId$", "departmentName", "DepartmentName", "FCreateDepartmentId$"].includes(k)) found.deptName = v;
      } else if (v && typeof v === "object") this.identityFromObject(v, found, depth + 1);
    }
  }
  identityFromText(html: string, found: any) {
    const t = html.replace(/\\"/g, '"').replace(/\\u0022/g, '"');
    const guid = "([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})";
    const pick = (keys: string[]) => {
      for (const k of keys) {
        const m = t.match(new RegExp(`["']${k.replace("$", "\\$")}["']\\s*[:=]\\s*["']${guid}["']`));
        if (m) return m[1];
      }
    };
    const pickName = (keys: string[]) => {
      for (const k of keys) {
        const m = t.match(new RegExp(`["']${k.replace("$", "\\$")}["']\\s*[:=]\\s*["']([^"']{1,40})["']`));
        if (m) return m[1];
      }
    };
    found.userId ||= pick(["FUserId", "userId", "UserId", "currentUserId", "onlineUserId", "loginUserId"]);
    found.deptId ||= pick(["FDepartmentId", "departmentId", "DepartmentId", "deptId", "FDeptId"]);
    found.userName ||= pickName(["FUserId$", "userName", "UserName"]);
    found.deptName ||= pickName(["FDepartmentId$", "departmentName", "DepartmentName"]);
  }
  async discoverIdentity(loginRet?: unknown, diag?: any[]) {
    const found: any = { userId: "", userName: "", deptId: "", deptName: "" };
    const note = (src: string, extra: any = {}) => diag?.push({
      src, ...extra,
      userId: found.userId ? found.userId.slice(0, 8) + "…" : "",
      deptId: found.deptId ? found.deptId.slice(0, 8) + "…" : "",
      userName: found.userName || "", deptName: found.deptName || "",
    });
    if (loginRet) { this.identityFromObject(loginRet, found); note("loginRet", { code: (loginRet as any)?.code, failed: (loginRet as any)?._failed, message: String((loginRet as any)?.message||"").slice(0,120), keys: loginRet && typeof loginRet === "object" ? Object.keys(loginRet as object).slice(0, 30) : typeof loginRet }); }
    const pages: [string, string][] = [
      ["Qs.MainFrame.page", "Qs.MainFrame.page"],
      ["Ecp.Calendar.page", "Ecp.Calendar.page?args=" + encodeURIComponent('{"type":"activity","value":"Ecp.Activity"}')],
      ["Ecp.Activity.Form.page", "Ecp.Activity.Form.page?args=" + encodeURIComponent('{"unitCode":"Ecp.Activity","addToLastOpen":false}')],
      ["Ecp.Activity.List.page", "Ecp.Activity.List.page"],
    ];
    for (const [name, path] of pages) {
      if (found.userId && found.deptId) break;
      const html = await this.page(path).catch(() => "");
      const guids = new Set(html.match(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g) || []);
      this.identityFromText(html, found);
      note(name, { len: html.length, guidCount: guids.size, title: html.match(/<title>([^<]*)</)?.[1] || "", snippet: html.replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,160) });
    }
    const endpoints: [string, unknown, string][] = [
      ["Qs.OnlineUser.getCurrentUser", {}, "Qs.MainFrame"],
      ["Qs.OnlineUser.getOnlineUser", {}, "Qs.MainFrame"],
      ["Qs.OnlineUser.getUserInfo", {}, "Qs.MainFrame"],
      ["Qs.OnlineUser.getLoginInfo", {}, "Qs.MainFrame"],
      ["Qs.Misc.getCurrentUser", {}, "Qs.MainFrame"],
      ["Qs.Misc.getClientData", {}, "Qs.MainFrame"],
      ["Ecp.CalendarSetup.getCalendarJson", {}, "Ecp.Calendar"],
      ["Ecp.Task.getTimeReportTasks", {}, "Ecp.Activity.Form"],
    ];
    for (const [name, args, pc] of endpoints) {
      if (found.userId && found.deptId) break;
      try {
        const ret = await this.call(name, args, pc);
        this.identityFromObject(ret, found);
        note(name, { ok: true, code: (ret as any)?.code, failed: (ret as any)?._failed, message: String((ret as any)?.message||"").slice(0,120), keys: ret && typeof ret === "object" ? (Array.isArray(ret) ? `array:${ret.length}` : Object.keys(ret).slice(0, 30)) : typeof ret });
      } catch (e) { note(name, { ok: false, err: e instanceof Error ? e.message.slice(0, 60) : "" }); }
    }
    return found.userId ? found : null;
  }
}

function fmtTpe(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}`;
}

// 從 ECP 撈取負責人/部門/任務清單，自動帶入 HELM 設定（手動填寫只當備援；匯入檔用撈取值）
async function refreshEcpProfile(userId: string, conn: any, tasks: { id: string; name: string }[]) {
  const now = new Date().toISOString();
  const ym = fmtTpe(new Date()).slice(0, 7).replace("-", "");
  const monthly = tasks.find((t) => t.name.startsWith(ym)) || tasks[0] || null;
  await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH", {
    ecp_tasks: tasks, ecp_fetched_at: now, updated_at: now,
    ...(conn.ecp_user_name ? { ecp_user_name: conn.ecp_user_name } : {}),
    ...(conn.ecp_department_name ? { ecp_department_name: conn.ecp_department_name } : {}),
  }, "return=minimal").catch(() => {});
  // 負責人/部門欄位空白時自動填入撈回值；已填不覆蓋（顯示以 ECP 撈取為來源）
  const curProf = (await db(`user_work_profiles?user_uuid=eq.${userId}&select=ecp_responsible_person,ecp_department,default_task`).catch(() => []))?.[0] || {};
  const profPatch: any = { updated_at: now };
  if (conn.ecp_user_name && !String(curProf.ecp_responsible_person || "").trim()) profPatch.ecp_responsible_person = conn.ecp_user_name;
  if (conn.ecp_department_name && !String(curProf.ecp_department || "").trim()) profPatch.ecp_department = conn.ecp_department_name;
  if (monthly) { profPatch.default_task = monthly.name; profPatch.task_effective_month = ym.slice(0, 4) + "-" + ym.slice(4); }
  await db(`user_work_profiles?user_uuid=eq.${userId}`, "PATCH", profPatch, "return=minimal").catch(() => {});
  const curExp = (await db(`user_export_settings?user_uuid=eq.${userId}&export_profile=eq.ecp&select=ecp_owner,ecp_department`).catch(() => []))?.[0] || {};
  const expPatch: any = { updated_at: now };
  if (conn.ecp_user_name && !String(curExp.ecp_owner || "").trim()) expPatch.ecp_owner = conn.ecp_user_name;
  if (conn.ecp_department_name && !String(curExp.ecp_department || "").trim()) expPatch.ecp_department = conn.ecp_department_name;
  if (Object.keys(expPatch).length > 1)
    await db(`user_export_settings?user_uuid=eq.${userId}&export_profile=eq.ecp`, "PATCH", expPatch, "return=minimal").catch(() => {});
  // 任務清單自動帶入（每月任務從 ECP 清單對應，不用手動新增）
  if (tasks.length) {
    const existing = await db(`user_ecp_tasks?user_uuid=eq.${userId}&select=id,name,is_active`).catch(() => []);
    let ti = 0;
    for (const t of tasks) { ti++;
      const ex = (existing || []).find((x: any) => x.name === t.name);
      if (!ex) await db("user_ecp_tasks", "POST", { user_uuid: userId, name: t.name, is_active: true, sort_order: ti }, "return=minimal").catch(() => {});
      else if (!ex.is_active) await db(`user_ecp_tasks?id=eq.${ex.id}`, "PATCH", { is_active: true, updated_at: now }, "return=minimal").catch(() => {});
    }
  }
  return monthly;
}

async function syncEntries(userId: string, conn: any, entryIds?: string[]) {
  // 先把待同步工時入佇列再登入：被 VPN 擋下時資料已排隊，不靠記憶體
  try {
    const fromMonth0 = /^\d{4}-\d{2}$/.test(conn.sync_from_month || "") ? conn.sync_from_month : "2026-12";
    const bound0 = await db(`helm_ecp_sync_bindings?user_uuid=eq.${userId}&select=entry_id`);
    const boundIds = new Set((bound0 || []).map((b: any) => b.entry_id));
    let q0 = `work_entries?user_uuid=eq.${userId}&select=id,title,work_date,started_at,ended_at,hours,status,event_type,ecp_task_name_snapshot&work_date=gte.${fromMonth0}-01&deleted_at=is.null`;
    if (entryIds?.length) q0 += `&id=in.(${entryIds.join(",")})`;
    const all0 = (await db(q0) || []).filter((e: any) => e.status !== "deleted");
    await enqueuePending(userId, all0, boundIds);
  } catch { /* 佇列降級不擋同步 */ }
  const pw = await decryptPw(conn.password_cipher, conn.password_iv);
  const ecp = new Ecp();
  const loginRet = await ecp.login(conn.login_name, pw);
  if (!conn.ecp_user_id || !conn.ecp_department_id) {
    const ident = await ecp.discoverIdentity(loginRet).catch(() => null);
    if (ident) {
      conn.ecp_user_id ||= ident.userId; conn.ecp_user_name ||= ident.userName;
      conn.ecp_department_id ||= ident.deptId; conn.ecp_department_name ||= ident.deptName;
      await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH", {
        ecp_user_id: conn.ecp_user_id, ecp_user_name: conn.ecp_user_name,
        ecp_department_id: conn.ecp_department_id, ecp_department_name: conn.ecp_department_name,
        updated_at: new Date().toISOString(),
      }, "return=minimal");
    }
    if (!conn.ecp_user_id) throw new EcpError("identity", "ECP 登入成功，但未取得本人資訊，請稍後再按一次測試連線");
  }
  // 本人資訊：優先用已存的；沒有就從任務/表單推（第一次測試連線時補）
  const bound = await db(`helm_ecp_sync_bindings?user_uuid=eq.${userId}&select=entry_id,ecp_entity_id,task_state`);
  const done = new Set((bound || []).map((b: any) => b.entry_id));
  const bindByEntry = new Map((bound || []).map((b: any) => [b.entry_id, b]));
  // 單向寫入 HELM->ECP；只同步起始月份（含）之後，歷史工時不同步
  // 航行日誌工時在 work_entries（user_uuid/work_date/started_at/hours），不是 worklog_entries（空表）
  const fromMonth = /^\d{4}-\d{2}$/.test(conn.sync_from_month || "") ? conn.sync_from_month : "2026-12";
  const mirror = conn.sync_direction === "mirror";
  let q = `work_entries?user_uuid=eq.${userId}&select=id,title,work_date,started_at,ended_at,hours,status,event_type,ecp_task_name_snapshot&order=work_date.asc,started_at.asc&work_date=gte.${fromMonth}-01&deleted_at=is.null`;
  if (entryIds?.length) q += `&id=in.(${entryIds.join(",")})`;
  const all = (await db(q) || []).filter((e: any) => e.status !== "deleted");
  const entries = all.filter((e: any) => !done.has(e.id));
  const skipped = all.length - entries.length;
  const taskList = await ecp.formDefaults(conn.ecp_user_id);
  await refreshEcpProfile(userId, conn, taskList);
  // 沿用既有 ECP 設定：預設任務（user_work_profiles.default_task）優先對應
  const prof = (await db(`user_work_profiles?user_uuid=eq.${userId}&select=default_task,ecp_responsible_person,ecp_department`))?.[0];
  const prefTask = prof?.default_task || "";
  const pickTask = (e: any, start: Date) => {
    const ym = fmtTpe(start).slice(0, 7).replace("-", "");
    const prefYm = prefTask.replace(/^\d{6}/, ym);
    const snap = String(e.ecp_task_name_snapshot || "").trim();
    // 照航行日誌每筆設定：請假或沒設 ECP 任務就不套任務，不全塞預設任務
    if (e.event_type === "LEAVE" || !snap) return { ym, prefYm, snap, task: null, taskKey: "none" };
    return { ym, prefYm, snap, taskKey: "applied:" + snap, task: taskList.find((t: any) => t.name === snap)
      || taskList.find((t: any) => t.name === prefYm)
      || taskList.find((t: any) => t.name === prefTask)
      || taskList.find((t: any) => t.name.startsWith(ym)) || taskList[0] };
  };
  let ok = 0; const fails: string[] = [];
  for (const e of entries) {
    const start = e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`);
    const hours = Math.max(0.5, Number(e.hours) || 1);
    const end = e.ended_at && new Date(e.ended_at) > start ? new Date(e.ended_at) : new Date(start.getTime() + hours * 36e5);
    const { prefYm, snap, task, taskKey } = pickTask(e, start);
    try {
      const payload = buildActivityPayload({
        title: e.title || "工時", start: fmtTpe(start), end: fmtTpe(end), hours,
        userId: conn.ecp_user_id, userName: conn.ecp_user_name || prof?.ecp_responsible_person || "",
        deptId: conn.ecp_department_id, deptName: conn.ecp_department_name || prof?.ecp_department || "",
        taskId: task?.id || null, taskName: task?.name || "",
      });
      const ret = await ecp.call("Ecp.Activity.save", payload, "Ecp.Activity.Form");
      const guidM = JSON.stringify(ret ?? {}).match(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/);
      const entityId = ret?.entityId || ret?.data?.[0]?.FId || ret?.id || guidM?.[0] || null;
      await db("helm_ecp_sync_bindings", "POST",
        { entry_id: e.id, user_uuid: userId, ecp_entity_id: entityId, status: "synced", task_state: taskKey },
        "resolution=merge-duplicates,return=minimal");
      ok++;
    } catch (err) {
      fails.push(`${e.title || e.id}：${err instanceof Error ? err.message : err}`);
    }
  }
  // 補正已同步但任務空白的舊活動（bindings 無 entityId 時由活動列表比對名稱+開始時間）
  let repaired = 0, taskRemoved = 0;
  const boundEntries = all.filter((e: any) => done.has(e.id));
  const needRepair = boundEntries.filter((e: any) => {
    const { taskKey } = pickTask(e, e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`));
    return (bindByEntry.get(e.id)?.task_state || null) !== taskKey;
  });
  if (needRepair.length) {
    const acts = await ecp.fetchActivities(fromMonth).catch(() => []);
    for (const e of needRepair) {
      const start = e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`);
      const hours = Math.max(0.5, Number(e.hours) || 1);
      const end = e.ended_at && new Date(e.ended_at) > start ? new Date(e.ended_at) : new Date(start.getTime() + hours * 36e5);
      const { prefYm, snap, task, taskKey } = pickTask(e, start);
      if (taskKey !== "none" && !task?.id) continue;
      const wantStart = fmtTpe(start);
      const norm = (x: string) => x.replace(/\s+/g, "").toLowerCase();
      const wantName = norm(String(e.title || ""));
      const sameDay = (a: any) => a.start.slice(0, 10) === wantStart.slice(0, 10);
      const boundId = bindByEntry.get(e.id)?.ecp_entity_id;
      const act = (boundId ? acts.find((a) => a.id === boundId) || { id: boundId, name: e.title || "", start: wantStart, taskId: "__unknown__" } : undefined)
        || acts.find((a) => norm(a.name) === wantName && a.start.replace("T", " ").slice(0, 16) === wantStart)
        || acts.find((a) => norm(a.name) === wantName && sameDay(a))
        || (acts.filter((a) => norm(a.name) === wantName).length === 1 ? acts.find((a) => norm(a.name) === wantName) : undefined);
      if (!act) continue;
      await db(`helm_ecp_sync_bindings?entry_id=eq.${e.id}`, "PATCH",
        { ecp_entity_id: act.id, status: "repairing" }, "return=minimal").catch(() => {});
      try {
        await ecp.call("Ecp.Activity.save", buildActivityPayload({
          title: e.title || "工時", start: wantStart, end: fmtTpe(end), hours,
          userId: conn.ecp_user_id, userName: conn.ecp_user_name || prof?.ecp_responsible_person || "",
          deptId: conn.ecp_department_id, deptName: conn.ecp_department_name || prof?.ecp_department || "",
          taskId: task?.id || null, taskName: task?.name || "", entityId: act.id,
        }), "Ecp.Activity.Form");
        await db(`helm_ecp_sync_bindings?entry_id=eq.${e.id}`, "PATCH", { status: "synced", task_state: taskKey }, "return=minimal").catch(() => {});
        if (taskKey === "none") taskRemoved++; else repaired++;
      } catch (err) { fails.push(`補任務 ${e.title || e.id}：${err instanceof Error ? err.message : err}`); }
    }
  }
  // 雙向同步：把 ECP 活動拉回航行日誌（起始月份後、binding/entityId 去重、衝突以 HELM 為準不覆蓋）
  let pulled = 0, pullSkipped = 0;
  const direction = conn.sync_direction === "two_way" ? "two_way" : "one_way";
  if (direction === "two_way") {
    const acts = await ecp.fetchActivities(fromMonth).catch(() => []);
    const boundEntity = new Set((bound || []).map((b: any) => b.ecp_entity_id).filter(Boolean));
    const norm2 = (x: string) => x.replace(/\s+/g, "").toLowerCase();
    const existKey = new Set(all.map((e: any) => norm2(String(e.title || "")) + "|" + fmtTpe(e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`))));
    const existDayName = new Set(all.map((e: any) => norm2(String(e.title || "")) + "|" + String(e.work_date)));
    for (const a of acts) {
      const startStr = a.start.replace("T", " ").slice(0, 16);
      if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(startStr) || startStr.slice(0, 7) < fromMonth) { pullSkipped++; continue; }
      if (boundEntity.has(a.id) || existKey.has(norm2(a.name) + "|" + startStr)) { pullSkipped++; continue; }
      if (existDayName.has(norm2(a.name) + "|" + startStr.slice(0, 10))) { pullSkipped++; continue; } // 衝突以 HELM 為準
      const endStr = (a.end || "").replace("T", " ").slice(0, 16);
      const startD = new Date(startStr.replace(" ", "T") + ":00+08:00");
      const endD = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(endStr) && endStr > startStr ? new Date(endStr.replace(" ", "T") + ":00+08:00") : null;
      const hours = a.hours > 0 ? a.hours : endD ? Math.max(0.5, (endD.getTime() - startD.getTime()) / 36e5) : 1;
      const taskName = a.taskName || taskList.find((t: any) => t.id === a.taskId)?.name || "";
      try {
        const ins = await db("work_entries", "POST", {
          user_uuid: userId, work_date: startStr.slice(0, 10), started_at: startD.toISOString(),
          ended_at: (endD || new Date(startD.getTime() + hours * 36e5)).toISOString(),
          hours, title: a.name, event_type: "WORK", status: "completed", source: "ecp",
          ecp_task_name_snapshot: taskName || null,
        }, "return=representation");
        const newId = ins?.[0]?.id;
        if (newId) await db("helm_ecp_sync_bindings", "POST",
          { entry_id: newId, user_uuid: userId, ecp_entity_id: a.id, status: "synced", task_state: taskName ? "applied:" + taskName : "none" },
          "resolution=merge-duplicates,return=minimal").catch(() => {});
        pulled++;
      } catch (err) { fails.push(`拉回 ${a.name}：${err instanceof Error ? err.message : err}`); }
    }
  }
  // 鏡像同步（HELM 為主，2026-12-24 使用者授權）：ECP 多的刪、不同的改回 HELM、缺的補
  let mirrorDeleted = 0, mirrorUpdated = 0, adopted = 0;
  if (mirror && !entryIds?.length) {
    try {
      const acts = await ecp.fetchActivities(fromMonth);
      const curBound = await db(`helm_ecp_sync_bindings?user_uuid=eq.${userId}&select=entry_id,ecp_entity_id,task_state`) || [];
      const byEntry = new Map(curBound.map((b: any) => [b.entry_id, b]));
      const claimed = new Set(all.map((e: any) => byEntry.get(e.id)?.ecp_entity_id).filter(Boolean));
      const normM = (x: string) => x.replace(/\s+/g, "").toLowerCase();
      // 認領：未綁定工時與 ECP 既有活動名稱(截50)+開始時間相同 -> 綁定保留編號，不重建
      for (const e of all) {
        if (byEntry.get(e.id)?.ecp_entity_id) continue;
        const start = e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`);
        const wantStart = fmtTpe(start);
        const wantName = normM(String(e.title || "").slice(0, 50));
        const act = acts.find((a: any) => !claimed.has(a.id) && normM(a.name) === wantName && a.start.replace("T", " ").slice(0, 16) === wantStart);
        if (!act) continue;
        const { taskKey } = pickTask(e, start);
        await db("helm_ecp_sync_bindings", "POST", { entry_id: e.id, user_uuid: userId, ecp_entity_id: act.id, status: "synced", task_state: taskKey }, "resolution=merge-duplicates,return=minimal");
        byEntry.set(e.id, { entry_id: e.id, ecp_entity_id: act.id, task_state: taskKey });
        claimed.add(act.id); adopted++;
      }
      // 改回：已綁定活動名稱/時間/任務與 HELM 不同 -> 以 HELM 覆寫；活動不見 -> 重建
      for (const e of all) {
        const b = byEntry.get(e.id); if (!b?.ecp_entity_id) continue;
        const start = e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`);
        const hours = Math.max(0.5, Number(e.hours) || 1);
        const end = e.ended_at && new Date(e.ended_at) > start ? new Date(e.ended_at) : new Date(start.getTime() + hours * 36e5);
        const { task, taskKey } = pickTask(e, start);
        const act = acts.find((a: any) => a.id === b.ecp_entity_id);
        const drift = (!act && e.work_date <= fmtTpe(new Date()).slice(0,10)) || (act && ( normM(act.name) !== normM(String(e.title || "").slice(0, 50))
          || act.start.replace("T", " ").slice(0, 16) !== fmtTpe(start)
          || (act.end ? act.end.replace("T", " ").slice(0, 16) !== fmtTpe(end) : false)
          || (task?.id || "") !== (act.taskId || "")));
        if (!drift) continue;
        try {
          const ret = await ecp.call("Ecp.Activity.save", buildActivityPayload({
            title: e.title || "工時", start: fmtTpe(start), end: fmtTpe(end), hours,
            userId: conn.ecp_user_id, userName: conn.ecp_user_name || prof?.ecp_responsible_person || "",
            deptId: conn.ecp_department_id, deptName: conn.ecp_department_name || prof?.ecp_department || "",
            taskId: task?.id || null, taskName: task?.name || "", entityId: act ? act.id : null,
          }), "Ecp.Activity.Form");
          if (!act) {
            const guidM = JSON.stringify(ret ?? {}).match(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/);
            const nid = ret?.entityId || ret?.data?.[0]?.FId || ret?.id || guidM?.[0] || null;
            if (nid) { await db(`helm_ecp_sync_bindings?entry_id=eq.${e.id}`, "PATCH", { ecp_entity_id: nid, status: "synced", task_state: taskKey }, "return=minimal").catch(() => {}); claimed.add(nid); }
          }
          mirrorUpdated++;
        } catch (err) { fails.push(`鏡像更新 ${e.title || e.id}：${err instanceof Error ? err.message : err}`); }
      }
      // 刪多餘：起始月份後、未被 HELM 工時綁定的 ECP 活動刪除（HELM 沒有的就不留）
      for (const a of acts) {
        const d = a.start.replace("T", " ").slice(0, 10);
        if (d < `${fromMonth}-01` || claimed.has(a.id)) continue;
        try {
          await ecp.call("Ecp.Activity.delete", { entityIds: [a.id] }, "Ecp.Activity.List");
          mirrorDeleted++;
          await db(`helm_ecp_sync_bindings?user_uuid=eq.${userId}&ecp_entity_id=eq.${a.id}`, "DELETE", undefined, "return=minimal").catch(() => {});
        } catch (err) { const m = err instanceof Error ? err.message : String(err); if (/不存在/.test(m)) mirrorDeleted++; else fails.push(`鏡像刪除 ${a.name}：${m}`); }
      }
    } catch (err) { fails.push(`鏡像 ${err instanceof Error ? err.message : err}`); }
  }
  const message = ok || fails.length || repaired || taskRemoved || pulled || mirrorDeleted || mirrorUpdated || adopted
    ? `同步完成（${mirror ? "鏡像" : direction === "two_way" ? "雙向" : "單向"}）：成功 ${ok} 筆${adopted ? `、認領既有 ${adopted} 筆` : ""}${mirrorUpdated ? `、鏡像更新 ${mirrorUpdated} 筆` : ""}${mirrorDeleted ? `、鏡像刪除多餘 ${mirrorDeleted} 筆` : ""}${repaired ? `、補上任務 ${repaired} 筆` : ""}${taskRemoved ? `、移除請假任務 ${taskRemoved} 筆` : ""}${direction === "two_way" ? `、從 ECP 拉回 ${pulled} 筆` : ""}、跳過已同步 ${skipped} 筆${fails.length ? `、失敗 ${fails.length} 筆：${fails.join("；")}` : ""}`
    : all.length
      ? `沒有新增：${fromMonth} 之後 ${all.length} 筆工時都已同步過（跳過 ${skipped} 筆）`
      : `沒有同步到任何工時：航行日誌在 ${fromMonth} 之後沒有工時紀錄，請確認起始月份與工時是否已填`;
  await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH",
    { last_status: fails.length ? "partial" : ok || repaired || taskRemoved || pulled ? "ok" : "empty", last_error: fails.join("；") || null, last_result: message, last_result_at: new Date().toISOString(), ...(ok || repaired || taskRemoved || pulled ? { last_synced_at: new Date().toISOString() } : {}), updated_at: new Date().toISOString() }, "return=minimal");
  return { synced: ok, repaired, taskRemoved, pulled, pullSkipped, direction: mirror ? "mirror" : direction, adopted, mirrorUpdated, mirrorDeleted, skipped, failed: fails.length, errors: fails, total: all.length, pending: entries.length, message };
}

// ---------- ECP 出勤打卡唯讀查詢 ----------
// 只讀不寫：登入後找「出勤打卡」單元，讀列表資料，取當日上班卡。
export function extractPunches(raw: unknown): { time: string; type: string; status: string }[] {
  const out: { time: string; type: string; status: string }[] = [];
  const seen = new Set<string>();
  const walk = (o: unknown, d = 0) => {
    if (!o || typeof o !== "object" || d > 8) return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, d + 1)); return; }
    const r = o as Record<string, unknown>;
    const str = (...ks: string[]) => ks.map((k) => r[k]).find((v) => typeof v === "string" && v.trim()) as string | undefined;
    let time = str("FCreateTime", "FPunchTime", "FClockTime", "FTime", "createTime", "punchTime", "FDateTime", "FCheckTime", "FSignTime");
    if (time) { const dm = time.match(/\/Date\((\d+)\)\//); if (dm) time = fmtTpe(new Date(Number(dm[1]))); }
    const type = str("FCheckinType$", "FPunchType$", "FType$", "FCheckinType", "FPunchType", "FType", "punchType", "FClockType$", "FCheckType$") || "";
    const status = str("FStatus$", "FStatus", "status") || "";
    if (time && /\d{4}-\d{2}-\d{2}/.test(time) && (type || status)) {
      const norm = time.replace("T", " ").slice(0, 16);
      const key = norm + "|" + type;
      if (!seen.has(key)) { seen.add(key); out.push({ time: norm, type, status }); }
    }
    Object.values(r).forEach((v) => walk(v, d + 1));
  };
  walk(raw);
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

async function fetchPunches(ecp: Ecp, diag: string[]) {
  // 已知單元 Ecp.CheckIn（出勤打卡）直查；失敗才走選單探索備援
  try {
    const raw = await ecp.call("Ecp.CheckIn.getListData", {}, "Ecp.CheckIn.List");
    const list = extractPunches(raw);
    diag.push(`Ecp.CheckIn.getListData punches:${list.length}`);
    if (list.length) return { punches: list, unit: "Ecp.CheckIn" };
  } catch (e) { diag.push("Ecp.CheckIn.getListData ERR " + (e instanceof Error ? e.message.slice(0, 60) : "")); }
  // 1) 主框架選單找「出勤打卡」單元代碼
  const units = new Set<string>();
  try {
    const html = await ecp.page("Qs.MainFrame.page");
    diag.push(`mainframe len=${html.length}`);
    for (const kw of ["出勤打卡", "打卡", "出勤"]) {
      let i = html.indexOf(kw);
      let n = 0;
      while (i >= 0 && n < 3) {
        const seg = html.slice(Math.max(0, i - 300), i + 300);
        diag.push(`menu[${kw}] ${seg.replace(/\s+/g, " ").slice(0, 420)}`);
        for (const m of seg.matchAll(/[A-Za-z][A-Za-z0-9]*\.[A-Za-z][A-Za-z0-9]*/g)) units.add(m[0]);
        i = html.indexOf(kw, i + kw.length); n++;
      }
    }
  } catch (e) { diag.push("mainframe ERR " + (e instanceof Error ? e.message.slice(0, 60) : "")); }
  for (const u of ["Ecp.Attendance", "Ecp.Punch", "Ecp.CheckIn", "Ecp.AttendancePunch", "Ecp.PunchCard", "Ecp.ClockIn", "Ecp.SignIn", "Ecp.AttendanceRecord", "Hr.Attendance", "Ecp.WorkAttendance", "Ecp.TimeCard", "Ecp.Duty", "Ecp.OnDuty"])
    units.add(u);
  diag.push("units=" + [...units].join(","));
  // 2) 逐單元試列表頁與列表資料端點（唯讀）
  let best: ReturnType<typeof extractPunches> = [];
  for (const unit of units) {
    if (!/^[A-Za-z][A-Za-z0-9]*\.[A-Za-z][A-Za-z0-9]*$/.test(unit)) continue;
    if (/^(Qs\.|Ecp\.Activity|Ecp\.Task|Ecp\.Calendar)/.test(unit)) continue;
    const pc = unit + ".List";
    for (const m of ["getListData", "getList", "queryList", "getData", "query", "getPageData", "loadList"]) {
      try {
        const raw = await ecp.call(`${unit}.${m}`, {}, pc);
        const list = extractPunches(raw);
        diag.push(`${unit}.${m} => ${shapeOf(raw).slice(0, 200)} punches:${list.length}${list.length ? " last:" + JSON.stringify(list[list.length - 1]) : ""}`);
        if (list.length > best.length) best = list;
        if (best.length >= 5) return { punches: best, unit };
      } catch (e) { diag.push(`${unit}.${m} ERR ${e instanceof Error ? e.message.slice(0, 50) : ""}`); }
    }
  }
  return { punches: best, unit: "" };
}

async function checkPunch(userId: string, conn: any, diag: string[] = []) {
  const pw = await decryptPw(conn.password_cipher, conn.password_iv);
  const ecp = new Ecp();
  await ecp.login(conn.login_name, pw);
  const { punches, unit } = await fetchPunches(ecp, diag);
  const today = fmtTpe(new Date()).slice(0, 10);
  const todays = punches.filter((x) => x.time.startsWith(today));
  const morning = todays.find((x) => x.type.includes("上班")) || todays.find((x) => x.time.slice(11) < "12:00") || null;
  if (punches.length) {
    // 回填 2026-12 起每一天的上班卡（航行日誌日曆 ⚓ 小符號）
    const byDay = new Map<string, typeof punches>();
    for (const x of punches) {
      const d = x.time.slice(0, 10);
      if (d < "2026-12-01") continue;
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d)!.push(x);
    }
    const rows = [...byDay].map(([d, list]) => {
      const m = list.find((x) => x.type.includes("上班") || x.type === "1") || list.find((x) => x.time.slice(11) < "12:00") || null;
      return {
        user_uuid: userId, work_date: d,
        morning_at: m ? m.time.slice(11) : null,
        punches: list, checked_at: new Date().toISOString(),
      };
    });
    if (rows.length) await db("helm_ecp_punch_days", "POST", rows,
      "resolution=merge-duplicates,return=minimal").catch((e) => diag.push("store ERR " + String(e).slice(0, 80)));
  }
  return {
    ok: punches.length > 0, unit, date: today,
    morningAt: morning ? morning.time.slice(11) : null,
    punched: !!morning, todays,
    total: punches.length, latest: punches[punches.length - 1] || null,
    message: morning ? `今天已打上班卡 ${morning.time.slice(11)}` : "今天還沒查到上班卡",
  };
}


// ---------- 工時建議卡：每人用自己的 ECP 過往活動學習 ----------
export function classifyCard(name: string): string {
  if (/出差|外勤|拜訪|駐點/.test(name)) return "trip";
  if (/請假|休假|特休|病假|事假|年假|補休/.test(name)) return "leave";
  if (/會議|開會|週會|月會/.test(name)) return "meeting";
  return "work";
}
export function aggregateCards(acts: {name:string;start:string;end?:string;hours:number;taskName?:string}[]) {
  const map = new Map<string, any>();
  for (const a of acts) {
    const name = String(a.name||"").trim(); if (!name) continue;
    const key = name.replace(/\s+/g,"").toLowerCase()+"|"+String(a.taskName||"");
    let hrs = Number(a.hours)||0;
    if (!hrs && a.end) { const d=(new Date(a.end.replace(" ","T")).getTime()-new Date(a.start.replace(" ","T")).getTime())/36e5; if(d>0&&d<=24) hrs=d; }
    const cur = map.get(key) || {key,name,taskName:a.taskName||"",kind:classifyCard(name),count:0,hoursSum:0,hoursN:0,starts:{},lastDate:""};
    cur.count++; if(hrs>0){cur.hoursSum+=hrs;cur.hoursN++;}
    const st=String(a.start||"").replace("T"," ").slice(11,16); if(/^\d{2}:\d{2}$/.test(st)) cur.starts[st]=(cur.starts[st]||0)+1;
    const dt=String(a.start||"").slice(0,10); if(dt>cur.lastDate)cur.lastDate=dt;
    map.set(key,cur);
  }
  return [...map.values()].map(c=>({
    key:c.key,name:c.name,taskName:c.taskName,kind:c.kind,count:c.count,lastDate:c.lastDate,
    defaultHours: c.hoursN? Math.min(12,Math.max(0.5,Math.round((c.hoursSum/c.hoursN)*2)/2)) : (c.kind==="trip"||c.kind==="leave"?8:1),
    usualStart: Object.entries(c.starts).sort((a:any,b:any)=>b[1]-a[1])[0]?.[0]||"09:00",
  })).sort((a,b)=>b.count-a.count||b.lastDate.localeCompare(a.lastDate)).slice(0,12);
}
async function suggestionCards(userId:string, conn:any){
  const now=new Date(); const from=new Date(now.getFullYear(),now.getMonth()-3,1);
  const fromMonth=`${from.getFullYear()}-${String(from.getMonth()+1).padStart(2,"0")}`;
  let cards:any[]=[]; let source="ecp";
  if(conn){
    const pw=await decryptPw(conn.password_cipher,conn.password_iv);
    const ecp=new Ecp(); await ecp.login(conn.login_name,pw);
    const acts=await ecp.fetchActivities(fromMonth).catch(()=>[]);
    cards=aggregateCards(acts);
  }
  if(!cards.length){
    source="helm-history";
    const rows=await db(`work_entries?user_uuid=eq.${userId}&select=title,work_date,started_at,ended_at,hours,event_type,ecp_task_name_snapshot&deleted_at=is.null&order=work_date.desc&limit=300`).catch(()=>[])||[];
    cards=aggregateCards(rows.map((r:any)=>({name:r.title,start:r.started_at?fmtTpe(new Date(r.started_at)):`${r.work_date} 09:00`,end:r.ended_at?fmtTpe(new Date(r.ended_at)):"",hours:Number(r.hours)||0,taskName:r.ecp_task_name_snapshot||""})));
  }
  // 出差、請假永遠有卡，預設 8 小時（使用者可調）
  for(const [kind,name] of [["trip","出差"],["leave","請假"]] as const){
    if(!cards.some(c=>c.kind===kind)) cards.push({key:kind+"-default",name,taskName:"",kind,count:0,lastDate:"",defaultHours:8,usualStart:"09:00"});
  }
  return {cards,source,fromMonth};
}

// ---------- 佇列與健康狀態（service role；表不存在時降級不擋同步）----------
async function recordHealth(userId: string, cls: "ok" | "blocked" | "credential" | "fault", err?: unknown) {
  try {
    const cur = (await db(`helm_ecp_connections?user_uuid=eq.${userId}&select=health_class,consecutive_failures`))?.[0] || {};
    const now = new Date();
    if (cls === "ok") {
      await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH",
        { health_class: "ok", health_since: now.toISOString(), consecutive_failures: 0,
          next_attempt_at: null, credential_blocked_at: null }, "return=minimal");
      return;
    }
    const n = (cur.health_class === cls ? Number(cur.consecutive_failures) || 0 : 0) + 1;
    const delay = retryDelayMs(cls, n);
    await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH", {
      health_class: cls, health_since: now.toISOString(), consecutive_failures: n,
      next_attempt_at: delay ? new Date(now.getTime() + delay).toISOString() : null,
      credential_blocked_at: cls === "credential" ? now.toISOString() : null,
      last_status: cls, last_error: HEALTH_MSG[cls], last_result: HEALTH_MSG[cls],
      last_result_at: now.toISOString(), updated_at: now.toISOString(),
    }, "return=minimal");
  } catch { /* migration 未套時不擋原同步 */ }
}
function gateByHealth(conn: any, force = false): string | null {
  if (conn.credential_blocked_at) return "credential_blocked";
  if (!force && conn.next_attempt_at && new Date(conn.next_attempt_at) > new Date()) return "backoff";
  return null;
}
async function enqueuePending(userId: string, entries: any[], boundIds: Set<string>) {
  // 未綁定（未進 ECP）工時入佇列；冪等鍵含內容版本，重跑不重複排
  const rows = entries.filter((e) => !boundIds.has(e.id)).map((e) => {
    const start = e.started_at ? new Date(e.started_at) : new Date(`${e.work_date}T09:00:00+08:00`);
    const hours = Math.max(0.5, Number(e.hours) || 1);
    const end = e.ended_at && new Date(e.ended_at) > start ? new Date(e.ended_at) : new Date(start.getTime() + hours * 36e5);
    return {
      user_uuid: userId, entry_id: e.id, op: "upsert",
      idempotency_key: queueKey(userId, e.id, entryVersion(e)),
      payload: { title: e.title || "工時", work_date: e.work_date, start: fmtTpe(start),
        end: fmtTpe(end), hours, task: e.ecp_task_name_snapshot || "", event_type: e.event_type || "" },
      status: "pending", updated_at: new Date().toISOString(),
    };
  });
  if (!rows.length) return 0;
  try {
    await db("helm_ecp_sync_queue?on_conflict=idempotency_key", "POST", rows,
      "resolution=ignore-duplicates,return=minimal");
    // 同 entry 舊版本作廢（只留最新鍵）
    for (const r of rows)
      await db(`helm_ecp_sync_queue?user_uuid=eq.${userId}&entry_id=eq.${r.entry_id}&status=in.(pending,blocked,failed,exported)&idempotency_key=neq.${encodeURIComponent(r.idempotency_key)}`,
        "PATCH", { status: "superseded", updated_at: new Date().toISOString() }, "return=minimal").catch(() => {});
    return rows.length;
  } catch { return 0; }
}
async function queueMark(userId: string, cls: "done" | "blocked" | "credential" | "failed", err?: unknown) {
  try {
    const now = new Date().toISOString();
    if (cls === "done") {
      await db(`helm_ecp_sync_queue?user_uuid=eq.${userId}&status=in.(pending,blocked,failed,exported)`,
        "PATCH", { status: "done", done_at: now, updated_at: now }, "return=minimal");
    } else {
      await db(`helm_ecp_sync_queue?user_uuid=eq.${userId}&status=in.(pending,blocked,failed)`,
        "PATCH", { status: cls === "failed" ? "failed" : cls, last_error_class: cls === "failed" ? "fault" : cls,
          last_error: HEALTH_MSG[cls === "failed" ? "fault" : cls], updated_at: now }, "return=minimal");
    }
  } catch { /* 降級 */ }
}
async function queueSummary(userId: string) {
  try {
    const rows = await db(`helm_ecp_sync_queue?user_uuid=eq.${userId}&status=in.(pending,blocked,credential,failed,exported)&select=status,exported_at,created_at&order=created_at.asc`) || [];
    const by = (st: string) => rows.filter((r: any) => r.status === st).length;
    return { pending: by("pending") + by("blocked") + by("failed") + by("credential"),
      exported: by("exported"), oldestAt: rows[0]?.created_at || null };
  } catch { return { pending: 0, exported: 0, oldestAt: null }; }
}

async function acquireSyncLock(userId: string) {
  const until = new Date(Date.now() + 10 * 60_000).toISOString();
  const rows = await db(`helm_ecp_connections?user_uuid=eq.${userId}&or=(sync_lock_until.is.null,sync_lock_until.lt.${new Date().toISOString()})`, "PATCH", { sync_lock_until: until }, "return=representation").catch(() => null);
  return Array.isArray(rows) && rows.length > 0;
}
async function releaseSyncLock(userId: string) {
  await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH", { sync_lock_until: null }, "return=minimal").catch(() => {});
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    // 背景自動同步（pg_cron 呼叫，service role 驗證）：工時儲存後停手約1分鐘合併同步；
    // 每天早上 force 補漏一次。背景執行，不打斷前台。Google 日曆另有每分鐘 kick 自動同步。
    const cronBody = await req.clone().json().catch(() => ({}));

    if (cronBody.action === "cron_punch") {
      if (!cronAuthorized(req, SERVICE, Deno.env.get("ECP_CRON_SECRET"))) return json({ error: "unauthorized" }, 401);
      // FEATURE_GATE_EXCEPTION 登記:cron_punch 豁免 ecp_sync 功能開關(2026-12-24 定案)。
      // 理由:打卡提醒與工時同步是兩件事,使用者停同步後 08:28 打卡提醒仍要查;
      // 對 ECP 只讀(登入查卡),不寫 ECP 活動;HELM 內只回填 helm_ecp_punch_days 的 ⚓ 顯示。
      // 邊界:只豁免功能開關,不豁免登艦核准——核准失效(access_disabled)一樣跳過,不再代登入 ECP。
      // 複查觸發:打卡改成會寫 ECP、或提醒改綁同步開關時,本例外失效,須重新登記。
      const conns = await db("helm_ecp_connections?password_cipher=not.is.null&select=*") || [];
      const results: any[] = [];
      for (const conn of conns) {
        if (!(await accessAllowedFor(conn.user_uuid))) {
          results.push({ user: conn.user_uuid.slice(0, 8), skipped: "access_disabled" });
          continue;
        }
        const diag: string[] = [];
        const gate = gateByHealth(conn);
        if (gate) { results.push({ user: conn.user_uuid.slice(0, 8), skipped: gate }); continue; }
        try {
          const r = await checkPunch(conn.user_uuid, conn, diag);
          await recordHealth(conn.user_uuid, "ok");
          results.push({ user: conn.user_uuid.slice(0, 8), ...r, ...(cronBody.diag ? { diag } : {}) });
        } catch (e) {
          const cls = classifyEcpError(e);
          await recordHealth(conn.user_uuid, cls, e);
          results.push({ user: conn.user_uuid.slice(0, 8), errorClass: cls, error: HEALTH_MSG[cls], ...(cronBody.diag ? { diag } : {}) });
        }
      }
      return json({ ok: true, results });
    }
    if (cronBody.action === "cron_list") {
      if (!cronAuthorized(req, SERVICE, Deno.env.get("ECP_CRON_SECRET"))) return json({ error: "unauthorized" }, 401);
      const conns = await db("helm_ecp_connections?password_cipher=not.is.null&select=*") || [];
      const out: any[] = [];
      for (const conn of conns) {
        const pw = await decryptPw(conn.password_cipher, conn.password_iv);
        const ecp = new Ecp(); await ecp.login(conn.login_name, pw);
        const acts = await ecp.fetchActivities(conn.sync_from_month || "2026-12");
        out.push({ user: conn.user_uuid.slice(0, 8), enabled: conn.enabled, direction: conn.sync_direction, count: acts.length,
          sample: acts.slice(0, 3).map((a: any) => ({ name: a.name, start: a.start, serial: a.serial, task: a.taskName })),
          withSerial: acts.filter((a: any) => a.serial).length, withTask: acts.filter((a: any) => a.taskId).length,
          byMonth: acts.reduce((m: any, a: any) => { const k = a.start.slice(0,7); m[k]=(m[k]||0)+1; return m; }, {}) });
      }
      return json({ ok: true, results: out });
    }
    if (cronBody.action === "cron_sync") {
      if (!cronAuthorized(req, SERVICE, Deno.env.get("ECP_CRON_SECRET"))) return json({ error: "unauthorized" }, 401);
      const conns = await db("helm_ecp_connections?enabled=eq.true&select=*") || [];
      const results: any[] = [];
      for (const conn of conns) {
        if (!(await featureAllowedFor(conn.user_uuid, "ecp_sync"))) {
          results.push({ user: conn.user_uuid.slice(0, 8), skipped: "feature_disabled" });
          continue;
        }
        const gate = gateByHealth(conn, !!cronBody.force && conn.health_class === "blocked");
        if (gate) { results.push({ user: conn.user_uuid.slice(0, 8), skipped: gate }); continue; }
        try {
          if (!cronBody.force) {
            const recent = await db(`work_entries?user_uuid=eq.${conn.user_uuid}&select=updated_at&order=updated_at.desc&limit=1&deleted_at=is.null`) || [];
            const last = recent[0]?.updated_at ? new Date(recent[0].updated_at).getTime() : 0;
            const age = Date.now() - last;
            if (!last || age < 60_000 || age > 15 * 60_000) { results.push({ user: conn.user_uuid.slice(0, 8), skipped: "debounce" }); continue; }
          }
          if (!await acquireSyncLock(conn.user_uuid)) { results.push({ user: conn.user_uuid.slice(0, 8), skipped: "syncing" }); continue; }
          let r: any;
          try { r = await syncEntries(conn.user_uuid, conn, Array.isArray(cronBody.entryIds) ? cronBody.entryIds : undefined); }
          finally { await releaseSyncLock(conn.user_uuid); }
          await recordHealth(conn.user_uuid, r.failed ? "fault" : "ok");
          if (!r.failed) await queueMark(conn.user_uuid, "done");
          results.push({ user: conn.user_uuid.slice(0, 8), synced: r.synced, pulled: r.pulled, adopted: r.adopted, mirrorUpdated: r.mirrorUpdated, mirrorDeleted: r.mirrorDeleted, total: r.total, skipped: r.skipped, failed: r.failed, errors: r.errors?.slice(0,5), message: r.message });
        } catch (e) {
          const cls = classifyEcpError(e);
          await recordHealth(conn.user_uuid, cls, e);
          await queueMark(conn.user_uuid, cls === "fault" ? "failed" : cls, e);
          results.push({ user: conn.user_uuid.slice(0, 8), errorClass: cls, error: HEALTH_MSG[cls] });
        }
      }
      return json({ ok: true, force: !!cronBody.force, results });
    }
    const body = await req.clone().json().catch(() => ({}));
    let user;
    try { user = await requireUser(req, SUPA, ANON); }
    catch { return json({ error: "登入已過期，請重新登入 HELM" }, 401); }
    // 功能開關（艦長大小事 ecp_sync）：伺服器端擋；查不到一律擋（與原版相同）
    let ecpAllowed = false;
    try { ecpAllowed = await featureAllowed(req, SUPA, ANON, "ecp_sync", "ECP 同步功能未開啟，請找艦長在艦長大小事開啟"); }
    catch { ecpAllowed = false; }
    if (!ecpAllowed) return json({ error: "ECP 同步功能未開啟，請找艦長在艦長大小事開啟" }, 403);

    const rows = await db(`helm_ecp_connections?user_uuid=eq.${user.id}&select=*`);
    const conn = rows?.[0] || null;

    if (body.action === "status") {
      return json(conn ? {
        connected: true, loginName: conn.login_name, enabled: conn.enabled,
        ecpUserName: conn.ecp_user_name, ecpDepartmentName: conn.ecp_department_name, ecpTasks: conn.ecp_tasks || [], ecpFetchedAt: conn.ecp_fetched_at || null, lastStatus: conn.last_status,
        lastError: String(conn.last_error || "").startsWith("DIAG") ? null : conn.last_error, lastSyncedAt: conn.last_synced_at, lastResult: conn.last_result || null, lastResultAt: conn.last_result_at || null, syncFromMonth: conn.sync_from_month || '2026-12', syncDirection: ['two_way','mirror'].includes(conn.sync_direction) ? conn.sync_direction : 'one_way',
        healthClass: conn.health_class || null, healthMessage: conn.health_class && conn.health_class !== "ok" ? HEALTH_MSG[conn.health_class] : null,
        nextAttemptAt: conn.next_attempt_at || null, queue: await queueSummary(user.id),
      } : { connected: false });
    }
    if (body.action === "save_credentials") {
      const loginName = String(body.loginName || "").trim();
      const password = String(body.password || "");
      if (!loginName || !password) return json({ error: "請填 ECP 帳號和密碼" }, 400);
      const { cipher, iv } = await encryptPw(password);
      await db("helm_ecp_connections", "POST", {
        user_uuid: user.id, login_name: loginName, password_cipher: cipher, password_iv: iv,
        enabled: true, last_status: null, last_error: null, updated_at: new Date().toISOString(),
        health_class: null, consecutive_failures: 0, next_attempt_at: null, credential_blocked_at: null,
      }, "resolution=merge-duplicates,return=minimal");
      return json({ ok: true });
    }
    if (body.action === "set_sync_from") {
      const m = String(body.month || "");
      if (!/^\d{4}-\d{2}$/.test(m)) return json({ error: "起始月份格式要像 2026-12" }, 400);
      if (!conn) return json({ error: "請先儲存 ECP 帳密" }, 400);
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "PATCH",
        { sync_from_month: m, updated_at: new Date().toISOString() }, "return=minimal");
      return json({ ok: true, syncFromMonth: m });
    }
    if (body.action === "set_direction") {
      const dir = ["two_way","one_way","mirror"].includes(body.direction) ? body.direction : "";
      if (!dir) return json({ error: "同步方向要選單向或雙向" }, 400);
      if (!conn) return json({ error: "請先儲存 ECP 帳密" }, 400);
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "PATCH",
        { sync_direction: dir, updated_at: new Date().toISOString() }, "return=minimal");
      return json({ ok: true, syncDirection: dir });
    }
    if (body.action === "disconnect") {
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "DELETE", undefined, "return=minimal");
      return json({ ok: true });
    }
    if (!conn && body.action === "suggestion_cards") return json(await suggestionCards(user.id, null));
    if (!conn) return json({ error: "尚未設定 ECP 帳密，請先在航行設定填寫" }, 400);
    if (body.action === "test") {
      const pw = await decryptPw(conn.password_cipher, conn.password_iv);
      const ecp = new Ecp();
      const loginRet = await ecp.login(conn.login_name, pw);
      const tasks = await ecp.formDefaults(conn.ecp_user_id || "");
      const ident = await ecp.discoverIdentity(loginRet).catch(() => null);
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "PATCH", {
        last_status: "login_ok", last_error: null, updated_at: new Date().toISOString(),
        ...(ident ? { ecp_user_id: ident.userId, ecp_user_name: ident.userName, ecp_department_id: ident.deptId, ecp_department_name: ident.deptName } : {}),
      }, "return=minimal");
      if (ident) { conn.ecp_user_name = ident.userName; conn.ecp_department_name = ident.deptName; }
      const monthly = await refreshEcpProfile(user.id, conn, tasks);
      return json({ ok: true, message: "ECP 登入成功" + (ident ? `（${ident.userName || "已取得本人資訊"}${ident.deptName ? "・" + ident.deptName : ""}），負責人/部門/任務已自動帶入${monthly ? "，本月任務：" + monthly.name : ""}` : "，但未取得本人資訊，同步前請再試一次"), taskCount: tasks.length });
    }
    if (body.action === "suggestion_cards") {
      return json(await suggestionCards(user.id, conn));
    }
    if (body.action === "punch") {
      const diag: string[] = [];
      const r = await checkPunch(user.id, conn, diag);
      return json({ ...r, ...(body.diag ? { diag } : {}) });
    }
    if (body.action === "export_pending") {
      // 匯出保底：先入佇列再匯出，CSV 帶冪等鍵；匯出不刪佇列，補登後按確認才結案
      const fromMonth = /^\d{4}-\d{2}$/.test(conn.sync_from_month || "") ? conn.sync_from_month : "2026-12";
      const bound = await db(`helm_ecp_sync_bindings?user_uuid=eq.${user.id}&select=entry_id`);
      const boundIds = new Set((bound || []).map((b: any) => b.entry_id));
      const all = (await db(`work_entries?user_uuid=eq.${user.id}&select=id,title,work_date,started_at,ended_at,hours,status,event_type,ecp_task_name_snapshot&work_date=gte.${fromMonth}-01&deleted_at=is.null&order=work_date.asc,started_at.asc`) || [])
        .filter((e: any) => e.status !== "deleted");
      await enqueuePending(user.id, all, boundIds);
      const rows = await db(`helm_ecp_sync_queue?user_uuid=eq.${user.id}&status=in.(pending,blocked,credential,failed,exported)&select=*&order=created_at.asc`) || [];
      const now = new Date().toISOString();
      if (rows.length)
        await db(`helm_ecp_sync_queue?user_uuid=eq.${user.id}&status=in.(pending,blocked,credential,failed)`,
          "PATCH", { status: "exported", exported_at: now, updated_at: now }, "return=minimal").catch(() => {});
      return json({ ok: true, count: rows.length, csv: exportCsv(rows),
        filename: `ecp-待補登-${now.slice(0, 10)}.csv`,
        message: rows.length ? `共 ${rows.length} 筆待補登。請在公司電腦依清單補進 ECP，補完回來按「已手動補登」結案，避免之後自動同步重複。` : "沒有待補登的工時。" });
    }
    if (body.action === "confirm_exported") {
      // 手動補登結案：寫 binding（status=manual）擋自動重送；冪等鍵核對防誤按
      const keys: string[] = Array.isArray(body.keys) ? body.keys.map(String) : [];
      const rows = await db(`helm_ecp_sync_queue?user_uuid=eq.${user.id}&status=eq.exported&select=*`) || [];
      const target = keys.length ? rows.filter((r: any) => keys.includes(r.idempotency_key)) : rows;
      let done = 0;
      for (const r of target) {
        if (r.entry_id && r.op === "upsert")
          await db("helm_ecp_sync_bindings", "POST",
            { entry_id: r.entry_id, user_uuid: user.id, ecp_entity_id: null, status: "manual", task_state: r.payload?.task ? "applied:" + r.payload.task : "none" },
            "resolution=merge-duplicates,return=minimal").catch(() => {});
        await db(`helm_ecp_sync_queue?id=eq.${r.id}`, "PATCH",
          { status: "done", done_at: new Date().toISOString(), updated_at: new Date().toISOString() }, "return=minimal").catch(() => {});
        done++;
      }
      return json({ ok: true, done, message: `已結案 ${done} 筆，之後自動同步不會重複送這幾筆。` });
    }
    if (body.action === "sync") {
      if (!conn.enabled) return json({ error: "ECP 同步已關閉" }, 400);
      if (conn.credential_blocked_at) return json({ error: HEALTH_MSG.credential, code: "credential" }, 400);
      if (!await acquireSyncLock(user.id)) return json({ error: "同步進行中，請稍後再試" }, 409);
      try {
        const r = await syncEntries(user.id, conn, body.entryIds);
        await recordHealth(user.id, r.failed ? "fault" : "ok");
        if (!r.failed) await queueMark(user.id, "done");
        return json(r);
      } catch (e) {
        const cls = classifyEcpError(e);
        await recordHealth(user.id, cls, e);
        await queueMark(user.id, cls === "fault" ? "failed" : cls, e);
        throw new EcpError(cls, HEALTH_MSG[cls]);
      } finally { await releaseSyncLock(user.id); }
    }
    return json({ error: "不支援的操作" }, 400);
  } catch (e) {
    console.error(e);
    const msg = e instanceof EcpError ? e.message : "ECP 同步發生問題，請稍後再試；若持續失敗，請在航行設定更新 ECP 帳密";
    return json({ error: msg, code: e instanceof EcpError ? e.code : undefined }, e instanceof EcpError ? 400 : 500);
  }
});
