// HELM 共同大腦 AI 閘道（2026-12-28 地基＋派工層）。
// 每個 AI 一把專屬鑰匙（x-helm-agent-key），本函式只算 SHA-256 雜湊後交 RPC 比對，
// 不記錄鑰匙原文；分區權限、brain 開關、家人區禁入全在 RPC 伺服器端擋。
// verify_jwt=false 是刻意的：呼叫者是 AI 服務而非登入使用者，身分靠專屬鑰匙；
// 無鑰匙／錯鑰匙一律 401。不要改成公開資料端點。
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "只接受 POST。" }, 405);
  const key = (request.headers.get("x-helm-agent-key") || "").trim();
  if (!/^helm_brain_(gpt|codex|gemini)_[0-9a-f]{64}$/.test(key)) {
    return json({ error: "鑰匙不正確或已停用。" }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !serviceKey) return json({ error: "伺服器設定未完成，請稍後再試。" }, 500);

  let body: { action?: string; payload?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return json({ error: "內容格式不正確。" }, 400);
  }
  const action = String(body.action || "");
  if (!["heartbeat", "read", "upsert", "inbox", "claim", "report", "deliver", "ask"].includes(action)) {
    return json({ error: "操作不正確。" }, 400);
  }

  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc("helm_brain_agent_call_v1", {
    p_key_hash: await sha256Hex(key),
    p_action: action,
    p_payload: body.payload || {},
  });
  if (error) {
    const denied = /鑰匙|不能進|尚未開啟|不是派給你的|不能直接標完成|不能改派/.test(error.message || "");
    return json({ error: error.message || "操作未完成。" }, denied ? 403 : 400);
  }
  return json(data);
});
