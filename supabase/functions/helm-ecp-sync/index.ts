// HELM ECP 同步：航行日誌工時 -> ECP 活動日曆。
// ECP 帳密以 AES-GCM 加密存 helm_ecp_connections（RLS 無 policy，前端讀不到密碼），
// 只有本函式（service role）能解密登入 ECP。登入失敗回白話錯誤，請使用者更新帳密。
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

export function buildActivityPayload(e: {
  title: string; start: string; end: string; hours: number;
  userId: string; userName: string; deptId: string; deptName: string;
  taskId: string | null; taskName: string;
}) {
  const rel = (k: string) => ({ [k]: null, [k + "$"]: "" });
  return {
    data: [{
      FName: e.title, FSerailNumber: null, FType: null,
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
    let j: any = null; try { j = JSON.parse(t); } catch { /* html = session invalid */ }
    if (!j) throw new EcpError("session", "ECP 登入狀態失效，請更新帳密後再試");
    if (j.success === false || j.errorMessage) throw new EcpError("ecp", /[\u4e00-\u9fff]/.test(String(j.errorMessage||"")) ? String(j.errorMessage) : "ECP 回應失敗，請稍後再試");
    return j.json ?? j;
  }
  async login(loginName: string, password: string) {
    const page = await fetch(ECP + "Qs.OnlineUser.Login.page", { redirect: "manual" });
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
  async formDefaults() {
    const tasks = await this.call("Ecp.Task.getTimeReportTasks", {}, "Ecp.Activity.Form").catch(() => null);
    return tasks;
  }
  async page(path: string) {
    const r = await fetch(ECP + path, {
      headers: { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
      redirect: "manual",
    });
    this.takeCookies(r);
    return await r.text();
  }
  // 登入後從日曆/主框架頁面解析本人 FUserId 與部門（clientData 內含）
  async discoverIdentity() {
    const guid = "[0-9a-fA-F-]{36}";
    for (const p of [
      'Ecp.Calendar.page?args=' + encodeURIComponent('{"type":"activity","value":"Ecp.Activity"}'),
      "Qs.MainFrame.page",
    ]) {
      const html = await this.page(p).catch(() => "");
      const uid = html.match(new RegExp(`"FUserId"\\s*:\\s*"(${guid})"`))?.[1]
        || html.match(new RegExp(`userId"\\s*:\\s*"(${guid})"`, "i"))?.[1];
      const dept = html.match(new RegExp(`"FDepartmentId"\\s*:\\s*"(${guid})"`))?.[1];
      const uname = html.match(/"FUserId\$"\s*:\s*"([^"]+)"/)?.[1];
      const dname = html.match(/"FDepartmentId\$"\s*:\s*"([^"]+)"/)?.[1];
      if (uid) return { userId: uid, userName: uname || "", deptId: dept || "", deptName: dname || "" };
    }
    return null;
  }
}

function fmtTpe(d: Date) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}`;
}

async function syncEntries(userId: string, conn: any, entryIds?: string[]) {
  const pw = await decryptPw(conn.password_cipher, conn.password_iv);
  const ecp = new Ecp();
  await ecp.login(conn.login_name, pw);
  // 本人資訊：優先用已存的；沒有就從任務/表單推（第一次測試連線時補）
  const bound = await db(`helm_ecp_sync_bindings?user_uuid=eq.${userId}&select=entry_id`);
  const done = new Set((bound || []).map((b: any) => b.entry_id));
  // 單向寫入 HELM->ECP；只同步起始月份（含）之後，歷史工時不同步
  const fromMonth = /^\d{4}-\d{2}$/.test(conn.sync_from_month || "") ? conn.sync_from_month : "2026-12";
  const fromIso = new Date(`${fromMonth}-01T00:00:00+08:00`).toISOString();
  let q = `worklog_entries?user_id=eq.${userId}&select=id,title,work_datetime,estimated_hours,status&order=work_datetime.asc&work_datetime=gte.${fromIso}`;
  if (entryIds?.length) q += `&id=in.(${entryIds.join(",")})`;
  const entries = (await db(q) || []).filter((e: any) => !done.has(e.id) && e.status !== "deleted");
  const tasks = await ecp.formDefaults();
  const taskList: any[] = Array.isArray(tasks) ? tasks : (tasks?.data || tasks?.items || []);
  // 沿用既有 ECP 設定：預設任務（user_work_profiles.default_task）優先對應
  const prof = (await db(`user_work_profiles?user_uuid=eq.${userId}&select=default_task,ecp_responsible_person,ecp_department`))?.[0];
  const prefTask = prof?.default_task || "";
  let ok = 0; const fails: string[] = [];
  for (const e of entries) {
    const start = new Date(e.work_datetime);
    const hours = Math.max(0.5, Number(e.estimated_hours) || 1);
    const end = new Date(start.getTime() + hours * 36e5);
    const ym = fmtTpe(start).slice(0, 7).replace("-", "");
    const tname = (t: any) => String(t.FName || t.name || "");
    const prefYm = prefTask.replace(/^\d{6}/, ym);
    const task = taskList.find((t: any) => tname(t) === prefYm)
      || taskList.find((t: any) => tname(t) === prefTask)
      || taskList.find((t: any) => tname(t).startsWith(ym)) || taskList[0];
    try {
      const payload = buildActivityPayload({
        title: e.title || "工時", start: fmtTpe(start), end: fmtTpe(end), hours,
        userId: conn.ecp_user_id, userName: conn.ecp_user_name || prof?.ecp_responsible_person || "",
        deptId: conn.ecp_department_id, deptName: conn.ecp_department_name || prof?.ecp_department || "",
        taskId: task?.FId || task?.id || null, taskName: task?.FName || task?.name || "",
      });
      const ret = await ecp.call("Ecp.Activity.save", payload, "Ecp.Activity.Form");
      const entityId = ret?.entityId || ret?.data?.[0]?.FId || ret?.id || null;
      await db("helm_ecp_sync_bindings", "POST",
        { entry_id: e.id, user_uuid: userId, ecp_entity_id: entityId, status: "synced" },
        "resolution=merge-duplicates,return=minimal");
      ok++;
    } catch (err) {
      fails.push(`${e.title || e.id}：${err instanceof Error ? err.message : err}`);
    }
  }
  await db(`helm_ecp_connections?user_uuid=eq.${userId}`, "PATCH",
    { last_status: fails.length ? "partial" : "ok", last_error: fails.join("；") || null, last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() }, "return=minimal");
  return { synced: ok, failed: fails.length, errors: fails, pending: entries.length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const ur = await fetch(`${SUPA}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } });
    if (!ur.ok) return json({ error: "登入已過期，請重新登入 HELM" }, 401);
    const user = await ur.json();
    // 功能開關（艦長大小事 ecp_sync）：伺服器端擋
    const fr = await fetch(`${SUPA}/rest/v1/rpc/helm_feature_allowed_v1`, {
      method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_feature: "ecp_sync" }),
    });
    if ((await fr.json()) !== true) return json({ error: "ECP 同步功能未開啟，請找艦長在艦長大小事開啟" }, 403);

    const body = await req.json().catch(() => ({}));
    const rows = await db(`helm_ecp_connections?user_uuid=eq.${user.id}&select=*`);
    const conn = rows?.[0] || null;

    if (body.action === "status") {
      return json(conn ? {
        connected: true, loginName: conn.login_name, enabled: conn.enabled,
        ecpUserName: conn.ecp_user_name, lastStatus: conn.last_status,
        lastError: conn.last_error, lastSyncedAt: conn.last_synced_at, syncFromMonth: conn.sync_from_month || '2026-12',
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
    if (body.action === "disconnect") {
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "DELETE", undefined, "return=minimal");
      return json({ ok: true });
    }
    if (!conn) return json({ error: "尚未設定 ECP 帳密，請先在航行設定填寫" }, 400);
    if (body.action === "test") {
      const pw = await decryptPw(conn.password_cipher, conn.password_iv);
      const ecp = new Ecp();
      await ecp.login(conn.login_name, pw);
      const tasks = await ecp.formDefaults();
      const ident = await ecp.discoverIdentity().catch(() => null);
      await db(`helm_ecp_connections?user_uuid=eq.${user.id}`, "PATCH", {
        last_status: "login_ok", last_error: null, updated_at: new Date().toISOString(),
        ...(ident ? { ecp_user_id: ident.userId, ecp_user_name: ident.userName, ecp_department_id: ident.deptId, ecp_department_name: ident.deptName } : {}),
      }, "return=minimal");
      return json({ ok: true, message: "ECP 登入成功" + (ident ? `（${ident.userName || "已取得本人資訊"}）` : "，但未取得本人資訊，同步前請再試一次"), taskCount: Array.isArray(tasks) ? tasks.length : undefined });
    }
    if (body.action === "sync") {
      if (!conn.enabled) return json({ error: "ECP 同步已關閉" }, 400);
      if (!conn.ecp_user_id) return json({ error: "尚未取得 ECP 本人資訊，請先按測試連線" }, 400);
      return json(await syncEntries(user.id, conn, body.entryIds));
    }
    return json({ error: "不支援的操作" }, 400);
  } catch (e) {
    console.error(e);
    const msg = e instanceof EcpError ? e.message : "ECP 同步發生問題，請稍後再試；若持續失敗，請在航行設定更新 ECP 帳密";
    return json({ error: msg, code: e instanceof EcpError ? e.code : undefined }, e instanceof EcpError ? 400 : 500);
  }
});
