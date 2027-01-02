// HELM 共同大腦 MCP 轉接層 v1（2027-01-02 備齊，未部署、未接通）。
//
// 定位：只是翻譯層。把 MCP（Streamable HTTP，stateless JSON-RPC 2.0）的
// tools/call 翻成既有 helm-brain-gateway 的 8 個動作，不新增任何權限：
// - 身分仍是每位 AI 的專屬鑰匙（x-helm-agent-key header），本函式不存、
//   不記錄鑰匙，只在同一個 Supabase 專案內轉交給閘道驗證。
// - 分區三層、家人區禁入、不能直接 done、不能改派、brain 開關，
//   全部沿用 helm_brain_agent_call_v1 RPC 伺服器端硬擋。
// - 本函式不持有 service_role 或任何密鑰；被打穿也拿不到資料庫鑰匙。
// verify_jwt=false 是刻意的（同閘道）：呼叫者是 AI 服務，身分靠專屬鑰匙；
// 無鑰匙／格式錯一律 401，鑰匙真偽由閘道雜湊比對（initialize 先 heartbeat 驗）。
export const MCP_VERSION = "helm-brain-mcp v1";
const SERVER_VERSION = "1.0.0";
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const KEY_RE = /^helm_brain_(gpt|codex|gemini)_[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ZONES = ["common", "work", "life", "creative", "code", "family"];
const MAX_BODY = 65536; // 請求上限 64KB（內文欄位上限 8000 字，綽綽有餘）
const MAX_RESULT = 60000; // 回應文字上限，避免一次塞爆 AI 上下文
const RATE_LIMIT = 120; // 每把鑰匙每分鐘上限（isolate 內 best-effort，硬擋仍在 RPC）
const GATEWAY_TIMEOUT_MS = 15000;

const zoneProp = {
  type: "string",
  enum: ZONES,
  description:
    "分區：common 共同、work 工作、life 生活、creative 創意、code 編程、family 家人（家人區只給諸葛亮，其他 AI 一律被擋）。只能進你鑰匙允許的區，越區會被伺服器擋下。",
};
const idProp = {
  type: "string",
  description: "任務卡 id（UUID），從 brain_inbox 回傳的 tasks[].id 取得，不要自己編。",
};
const revisionProp = {
  type: "integer",
  minimum: 0,
  description: "卡片 revision（選填），從 brain_inbox 取得；填了可防覆寫到已被更新的卡。",
};

export const TOOLS = [
  {
    name: "brain_heartbeat",
    title: "確認身分與可進分區",
    description:
      "確認你的專屬鑰匙有效，並回傳你是誰（agent）與能進的分區（zones）。開工前先呼叫一次；鑰匙被停用會回錯誤，請艦長在 HELM 共同大腦重新產生，不要重試。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "brain_read",
    title: "讀一個分區的共同記憶",
    description:
      "唯讀。讀指定分區的目標／決策／進度／待拍板條目（不含任務卡，任務卡用 brain_inbox）。開工前先讀 common，再讀你的工作區。家人區與越區會被擋。",
    inputSchema: {
      type: "object",
      properties: { zone: zoneProp },
      required: ["zone"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "brain_inbox",
    title: "看派給你的任務卡",
    description:
      "唯讀。列出派給你的任務卡（待接／進行／卡住／待拍板），含 id、TQ 編號、標題、分區、進度與 revision。接卡前先看這裡，zone 與 id 之後每一步都要照填。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "brain_claim",
    title: "接一張派給你的卡",
    description:
      "接卡（待接→進行中）。只能接派給你的卡；zone 必須照 brain_inbox 回傳的分區填。接了就代表你負責推進，卡住用 brain_report 標 blocked，需要艦長決定用 brain_ask。",
    inputSchema: {
      type: "object",
      properties: { id: idProp, zone: zoneProp, revision: revisionProp },
      required: ["id", "zone"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "brain_report",
    title: "回報卡片進度",
    description:
      "回報進行中卡片的進度（progress 必填，寫做了什麼、證據在哪）。卡住時 blocked=true 並在 progress 寫明卡在哪、需要什麼。狀態會留在進行／卡住，不會完成。",
    inputSchema: {
      type: "object",
      properties: {
        id: idProp,
        zone: zoneProp,
        revision: revisionProp,
        progress: { type: "string", minLength: 1, maxLength: 8000, description: "進度說明與證據（連結／檔案路徑），不要放帳密金鑰。" },
        blocked: { type: "boolean", description: "true＝卡住（看板顯示卡住），false 或不填＝進行中。" },
      },
      required: ["id", "zone", "progress"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "brain_deliver",
    title: "交成果（進待拍板）",
    description:
      "交出成果（result 必填：做了什麼、證據連結、怎麼驗證）。成果一律進「待拍板」等艦長同意，你不能自己標完成；艦長退回後卡會回到進行中，照備註重做再交。",
    inputSchema: {
      type: "object",
      properties: {
        id: idProp,
        zone: zoneProp,
        revision: revisionProp,
        result: { type: "string", minLength: 1, maxLength: 8000, description: "成果說明與證據，不要放帳密金鑰或個資。" },
        progress: { type: "string", maxLength: 8000, description: "選填：交件時的補充進度。" },
      },
      required: ["id", "zone", "result"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "brain_ask",
    title: "請艦長拍板",
    description:
      "需要艦長做決定時用：progress 寫清楚問題、選項與你的建議，卡會進「待拍板」。不要自行改方向；等艦長在看板同意或退回後再繼續。",
    inputSchema: {
      type: "object",
      properties: {
        id: idProp,
        zone: zoneProp,
        revision: revisionProp,
        progress: { type: "string", minLength: 1, maxLength: 8000, description: "要拍板的問題、選項與建議，不要放帳密金鑰。" },
      },
      required: ["id", "zone", "progress"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "brain_upsert",
    title: "寫一筆共同記憶",
    description:
      "在你能進的分區寫／更新一筆非任務條目（目標／決策／進度／想法／筆記／待拍板）。任務卡不在這裡建（只有看板一張卡）。不能寫家人區、不能標 done、不能改派給別人；更新既有條目要帶 id 與 revision。不要寫帳密金鑰、家人健康或薪資個資。",
    inputSchema: {
      type: "object",
      properties: {
        zone: zoneProp,
        kind: {
          type: "string",
          enum: ["goal", "decision", "progress", "idea", "note", "pending"],
          description: "類型：goal 目標、decision 決策、progress 進度、idea 想法、note 筆記、pending 待拍板。",
        },
        title: { type: "string", minLength: 1, maxLength: 120, description: "標題（120 字內）。" },
        body: { type: "string", maxLength: 8000, description: "內容（選填，8000 字內）。" },
        status: {
          type: "string",
          enum: ["todo", "doing", "blocked", "pending_decision", "archived"],
          description: "狀態（選填，預設 todo）。沒有 done：完成要經艦長拍板。",
        },
        id: { type: "string", description: "選填：更新既有條目時填它的 id（UUID），並同時填 revision。" },
        revision: revisionProp,
      },
      required: ["zone", "kind", "title"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

const TOOL_ACTION = {
  brain_heartbeat: "heartbeat",
  brain_read: "read",
  brain_inbox: "inbox",
  brain_claim: "claim",
  brain_report: "report",
  brain_deliver: "deliver",
  brain_ask: "ask",
  brain_upsert: "upsert",
};

function rpcError(id, code, message, status = 200) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }),
    { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
  );
}
function rpcResult(id, result) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function toolError(text) {
  return { content: [{ type: "text", text }], isError: true };
}

// 嚴格驗證工具參數 → 閘道 payload。未知欄位一律拒（防塞 assignee 等越權欄位）。
export function buildPayload(toolName, args) {
  const tool = TOOLS.find((t) => t.name === toolName);
  if (!tool) return { error: `沒有這個工具：${toolName}。可用工具：${TOOLS.map((t) => t.name).join("、")}。` };
  const a = args && typeof args === "object" && !Array.isArray(args) ? args : null;
  if (!a) return { error: "參數必須是物件。請照工具說明填欄位再試。" };
  const props = tool.inputSchema.properties;
  for (const k of Object.keys(a)) {
    if (!(k in props)) return { error: `不接受欄位「${k}」。請只填工具說明列出的欄位。` };
  }
  for (const k of tool.inputSchema.required || []) {
    if (a[k] === undefined || a[k] === null || a[k] === "") {
      return { error: `缺少必填欄位「${k}」。${k === "zone" ? "zone 照 brain_inbox 回傳的分區填。" : "請照工具說明補齊再試。"}` };
    }
  }
  const payload = {};
  for (const [k, spec] of Object.entries(props)) {
    if (a[k] === undefined) continue;
    const v = a[k];
    if (spec.type === "string") {
      if (typeof v !== "string") return { error: `欄位「${k}」必須是文字。` };
      if (spec.enum && !spec.enum.includes(v)) {
        return { error: `欄位「${k}」只能是：${spec.enum.join("、")}。` };
      }
      if (spec.minLength && v.trim().length < spec.minLength) return { error: `欄位「${k}」不能空白。` };
      if (spec.maxLength && v.length > spec.maxLength) {
        return { error: `欄位「${k}」太長（上限 ${spec.maxLength} 字），請精簡後再送。` };
      }
      if (k === "id" && !UUID_RE.test(v)) {
        return { error: "欄位「id」必須是 brain_inbox 回傳的卡片 UUID，不要自己編。" };
      }
      payload[k] = v;
    } else if (spec.type === "integer") {
      if (!Number.isInteger(v) || v < 0) return { error: `欄位「${k}」必須是非負整數。` };
      payload[k] = v;
    } else if (spec.type === "boolean") {
      if (typeof v !== "boolean") return { error: `欄位「${k}」必須是 true 或 false。` };
      payload[k] = v;
    }
  }
  if (toolName === "brain_upsert" && payload.id && payload.revision === undefined) {
    return { error: "更新既有條目要同時填 id 與 revision（先 brain_read 取得最新 revision），避免覆寫別人的更新。" };
  }
  return { payload };
}

// 回應大小上限：entries/tasks 太多時截到放得下並明說截斷，不切壞 JSON。
export function capResult(data) {
  let text = JSON.stringify(data);
  if (text.length <= MAX_RESULT) return { data, text };
  const copy = JSON.parse(text);
  for (const key of ["entries", "tasks"]) {
    if (Array.isArray(copy[key])) {
      const total = copy[key].length;
      while (copy[key].length > 0 && JSON.stringify(copy).length > MAX_RESULT) copy[key].pop();
      copy._truncated = `結果太多，只回前 ${copy[key].length}／${total} 筆；請縮小範圍或分區再讀。`;
      text = JSON.stringify(copy);
      return { data: copy, text };
    }
  }
  const note = { _truncated: "結果太大已省略，請縮小範圍再讀。" };
  return { data: note, text: JSON.stringify(note) };
}

const buckets = new Map();
async function rateLimited(key) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const id = Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, "0")).join("");
  const now = Date.now();
  const hits = (buckets.get(id) || []).filter((t) => now - t < 60000);
  hits.push(now);
  buckets.set(id, hits);
  if (buckets.size > 1000) buckets.clear(); // 防記憶體膨脹；清掉只是重置計數
  return hits.length > RATE_LIMIT;
}

function envGet(deps, name) {
  if (deps.env && deps.env[name]) return deps.env[name];
  // deno-lint-ignore no-explicit-any
  const g = globalThis;
  if (g.Deno && g.Deno.env) return g.Deno.env.get(name) || "";
  if (g.process && g.process.env) return g.process.env[name] || "";
  return "";
}

async function callGateway(deps, key, action, payload) {
  const override = envGet(deps, "HELM_BRAIN_GATEWAY_URL");
  const base = envGet(deps, "SUPABASE_URL");
  const url = override || (base ? `${base.replace(/\/$/, "")}/functions/v1/helm-brain-gateway` : "");
  if (!url) return { status: 500, data: { error: "伺服器設定未完成，請稍後再試。" } };
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { status: 500, data: { error: "伺服器設定未完成，請稍後再試。" } };
  }
  // 鑰匙只走 HTTPS（本機測試的 localhost 例外），不進 URL、不寫 log。
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
    return { status: 500, data: { error: "伺服器設定未完成，請稍後再試。" } };
  }
  const fetchFn = deps.fetchFn || fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GATEWAY_TIMEOUT_MS);
  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-helm-agent-key": key },
      body: JSON.stringify({ action, payload }),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } catch {
    return { status: 502, data: { error: "連不上共同大腦閘道，請稍後再試；不要重複送出寫入，避免重複。" } };
  } finally {
    clearTimeout(timer);
  }
}

const NEXT_STEP = {
  401: "鑰匙不正確或已停用。請艦長在 HELM 共同大腦重新產生鑰匙並更新你的設定，不要重試舊鑰匙。",
  403: "這是權限邊界（越區／家人區／別人的卡／共同大腦未開啟）。不要繞路；需要時用 brain_ask 請艦長拍板，或請艦長確認開關與分區。",
  400: "內容或狀態不對。先 brain_inbox／brain_read 讀最新狀態，照回傳的 id、zone、revision 再試一次。",
};

export async function handleMcp(request, deps = {}) {
  if (request.method !== "POST") {
    return rpcError(null, -32000, "只接受 POST（stateless，不提供 GET 串流）。", 405);
  }
  // DNS rebinding 防護：瀏覽器來源預設全擋（Codex 等本機用戶端不帶 Origin）；
  // 未來接網頁版 GPT 時，把其 Origin 加進 HELM_MCP_ALLOWED_ORIGINS 再開。
  const origin = request.headers.get("origin");
  if (origin) {
    const allowed = envGet(deps, "HELM_MCP_ALLOWED_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return rpcError(null, -32000, "來源不允許。", 403);
  }
  const key = (request.headers.get("x-helm-agent-key") || "").trim();
  if (!KEY_RE.test(key)) {
    return rpcError(null, -32001, "缺少或不正確的專屬鑰匙（x-helm-agent-key header）。", 401);
  }
  if (await rateLimited(key)) {
    return rpcError(null, -32000, "呼叫太頻繁，請等一分鐘再試。", 429);
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return rpcError(null, -32600, "請求太大。", 413);
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return rpcError(null, -32700, "JSON 格式不正確。", 400);
  }
  if (Array.isArray(msg) || !msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(null, -32600, "不是有效的 JSON-RPC 2.0 請求（不支援 batch）。", 400);
  }
  const id = msg.id;
  const isNotification = id === undefined || id === null;
  if (msg.method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: { "Cache-Control": "no-store" } });
  }
  if (isNotification) return new Response(null, { status: 202, headers: { "Cache-Control": "no-store" } });

  if (msg.method === "initialize") {
    // 先向閘道驗鑰匙真偽，錯鑰匙在連線階段就明確失敗，不等到第一次工具呼叫。
    const { status, data } = await callGateway(deps, key, "heartbeat", {});
    if (status !== 200) {
      return rpcError(id, -32001, `${data.error || "鑰匙驗證失敗。"}（HTTP ${status}）${NEXT_STEP[status] || ""}`, status === 401 || status === 403 ? status : 502);
    }
    const wanted = msg.params && msg.params.protocolVersion;
    return rpcResult(id, {
      protocolVersion: PROTOCOLS.includes(wanted) ? wanted : PROTOCOLS[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "helm-brain", title: "HELM 共同大腦", version: SERVER_VERSION },
      instructions:
        `你是 HELM 共同大腦的一員（${data.agent}），能進的分區：${(data.zones || []).join("、")}。` +
        "開工前 brain_inbox 看派給你的卡、brain_read 讀 common 與你的工作區；接卡 brain_claim、進度 brain_report、" +
        "交成果 brain_deliver（進待拍板，不能自己標完成）、需要艦長決定 brain_ask、寫共同記憶 brain_upsert。" +
        "家人區與帳密金鑰永遠不碰；不要寫家人健康、薪資個資或公司帳密進大腦。",
    });
  }
  if (msg.method === "ping") return rpcResult(id, {});
  if (msg.method === "tools/list") return rpcResult(id, { tools: TOOLS });
  if (msg.method === "tools/call") {
    const name = msg.params && msg.params.name;
    const action = TOOL_ACTION[name];
    if (!action) {
      return rpcResult(id, toolError(`沒有這個工具：${name}。可用工具：${TOOLS.map((t) => t.name).join("、")}。`));
    }
    const built = buildPayload(name, (msg.params && msg.params.arguments) || {});
    if (built.error) return rpcResult(id, toolError(built.error));
    const { status, data } = await callGateway(deps, key, action, built.payload);
    if (status !== 200) {
      const hint = NEXT_STEP[status] || "請稍後再試；寫入不要重複送出，先讀回確認狀態。";
      return rpcResult(id, toolError(`${data.error || "操作未完成。"}（HTTP ${status}）${hint}`));
    }
    const capped = capResult(data);
    return rpcResult(id, {
      content: [{ type: "text", text: capped.text }],
      structuredContent: capped.data,
      isError: false,
    });
  }
  return rpcError(id, -32601, `不支援的方法：${msg.method}。`);
}

// deno-lint-ignore no-explicit-any
const g = globalThis;
if (g.Deno && typeof g.Deno.serve === "function") {
  g.Deno.serve((request) => handleMcp(request));
}
