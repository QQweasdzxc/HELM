// HELM 海門望潮發票 bridge:艦長個人發票試算表唯讀。
// 仿 helm-vendor-bridge:Google service account 讀 Sheets + 登艦核准 + 艦長檢查。
// 只讀「發票資料」A:R 與「中獎號碼」A:J,不寫入、不回傳 Gmail ID/連結等欄位。
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

const SPREADSHEET_ID = "1Ro23mXOh06fxGdEkcoXqpY6HHv_zbZXG0PmO4zINNac";
const INVOICE_SHEET = "發票資料";
const INVOICE_RANGE = "A:R";
const WINNING_SHEET = "中獎號碼";
const WINNING_RANGE = "A:J";
const GOOGLE_SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const GOOGLE_REQUEST_TIMEOUT_MS = 20000;
const MAX_ROWS = 2000;
const DEFAULT_ORIGIN = "https://qqweasdzxc.github.io";
const SERVICE_ACCOUNT_EMAIL_SECRET = "GOOGLE_SERVICE_ACCOUNT_EMAIL";
const SERVICE_ACCOUNT_PRIVATE_KEY_SECRET = "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY";

class HttpError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;
  constructor(message: string, status: number, code: string, details: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const asText = (value: unknown, fallback = ""): string =>
  (value == null ? fallback : String(value)).trim();
const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};

function safeProviderDetails(value: unknown) {
  const detail = asObject(value);
  const providerCode = asText(detail.error || detail.code).slice(0, 120);
  const providerMessage = asText(detail.error_description || detail.message || detail.error).slice(0, 500);
  return {
    ...(providerCode ? { provider_code: providerCode } : {}),
    ...(providerMessage ? { provider_message: providerMessage } : {}),
  };
}

function allowedOrigin(request: Request): string {
  const origin = asText(request.headers.get("origin"));
  if (origin && origin !== DEFAULT_ORIGIN) {
    throw new HttpError("Origin is not allowed.", 403, "ORIGIN_NOT_ALLOWED");
  }
  return origin;
}

function responseHeaders(origin = ""): Headers {
  const headers = new Headers({
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
  });
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-headers", "authorization, apikey, content-type");
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("vary", "Origin");
  }
  return headers;
}

function json(body: unknown, status = 200, origin = ""): Response {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) });
}

function pemToArrayBuffer(value: string): ArrayBuffer {
  const normalized = value.replace(/\r/g, "").replace(/\\n/g, "\n").trim();
  const body = normalized
    .replace("-----BEGIN PRIVATE KEY-----", "")
    .replace("-----END PRIVATE KEY-----", "")
    .replace(/\s+/g, "");
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
    throw new HttpError("Google service account private key is invalid.", 503, "GOOGLE_SERVICE_ACCOUNT_KEY_INVALID");
  }
  const binary = atob(body);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer;
}

function base64Url(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function createGoogleAssertion(email: string, privateKey: string): Promise<string> {
  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey(
      "pkcs8",
      pemToArrayBuffer(privateKey),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
  } catch {
    throw new HttpError("Google service account private key could not be loaded.", 503, "GOOGLE_SERVICE_ACCOUNT_KEY_INVALID");
  }
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({
    iss: email,
    scope: GOOGLE_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + 3600,
  }));
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    { name: "RSASSA-PKCS1-v1_5" },
    key,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64Url(new Uint8Array(signature))}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, label: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOOGLE_REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new HttpError(`${label} timed out.`, 504, "GOOGLE_REQUEST_TIMEOUT", {
        timeout_ms: GOOGLE_REQUEST_TIMEOUT_MS,
      });
    }
    throw new HttpError(`${label} network request failed.`, 502, "GOOGLE_NETWORK_ERROR");
  } finally {
    clearTimeout(timer);
  }
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return asObject(JSON.parse(text));
  } catch {
    return { raw_message: text.slice(0, 500) };
  }
}

async function googleAccessToken(email: string, privateKey: string): Promise<string> {
  const assertion = await createGoogleAssertion(email, privateKey);
  const response = await fetchWithTimeout(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  }, "Google authentication");
  const body = await responseBody(response);
  if (!response.ok || !asText(body.access_token)) {
    throw new HttpError("Google authentication failed.", 502, "GOOGLE_AUTH_FAILED", {
      provider_status: response.status,
      ...safeProviderDetails(body),
    });
  }
  return asText(body.access_token);
}

function quoteSheetName(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function readSheetValues(
  accessToken: string,
  sheetName: string,
  range: string,
): Promise<unknown[][]> {
  const encodedRange = encodeURIComponent(`${quoteSheetName(sheetName)}!${range}`);
  const url = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}/values/${encodedRange}` +
    `?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: { authorization: `Bearer ${accessToken}` },
  }, "Google Sheet read");
  const body = await responseBody(response);
  if (!response.ok) {
    throw new HttpError("Google Sheet read failed.", 502, "GOOGLE_SHEETS_READ_FAILED", {
      provider_status: response.status,
      sheet: sheetName,
      ...safeProviderDetails(body),
    });
  }
  return Array.isArray(body.values) ? body.values as unknown[][] : [];
}

// 表頭名稱優先,找不到才用已知欄位位置(2026-12-22 實表表頭核對)。
function columnIndex(headers: unknown[], names: string[], fallback: number): number {
  const normalized = headers.map((header) => asText(header));
  for (const name of names) {
    const index = normalized.indexOf(name);
    if (index >= 0) return index;
  }
  return fallback;
}

function parseAmount(value: unknown): number | null {
  const text = asText(value).replace(/,/g, "").replace(/^(NT\$|\$)/i, "").trim();
  if (!text) return null;
  const amount = Number(text);
  return Number.isFinite(amount) ? amount : null;
}

function rowsToInvoices(values: unknown[][]) {
  if (!values.length) return [];
  const headers = Array.isArray(values[0]) ? values[0] : [];
  const col = {
    receivedDate: columnIndex(headers, ["收件日期"], 1),
    invoiceDate: columnIndex(headers, ["發票日期"], 2),
    period: columnIndex(headers, ["期別"], 3),
    number: columnIndex(headers, ["發票號碼"], 4),
    merchant: columnIndex(headers, ["商家"], 5),
    amount: columnIndex(headers, ["金額"], 6),
    category: columnIndex(headers, ["AI分類", "分類"], 7),
    status: columnIndex(headers, ["狀態"], 11),
    win: columnIndex(headers, ["中獎"], 12),
    prize: columnIndex(headers, ["獎別"], 13),
    prizeAmount: columnIndex(headers, ["獎金"], 14),
    claimed: columnIndex(headers, ["已領獎"], 15),
  };
  return values.slice(1, MAX_ROWS + 1)
    .map((row) => {
      const cells = Array.isArray(row) ? row : [];
      return {
        date: asText(cells[col.invoiceDate]) || asText(cells[col.receivedDate]),
        period: asText(cells[col.period]),
        number: asText(cells[col.number]),
        merchant: asText(cells[col.merchant]),
        amount: parseAmount(cells[col.amount]),
        category: asText(cells[col.category]),
        status: asText(cells[col.status]),
        win: asText(cells[col.win]),
        prize: asText(cells[col.prize]),
        prizeAmount: parseAmount(cells[col.prizeAmount]),
        claimed: asText(cells[col.claimed]),
      };
    })
    .filter((invoice) => Boolean(invoice.number || invoice.merchant || invoice.period));
}

function rowsToWinning(values: unknown[][]) {
  if (!values.length) return [];
  const headers = Array.isArray(values[0]) ? values[0] : [];
  const col = {
    period: columnIndex(headers, ["期別"], 0),
    specialPrize: columnIndex(headers, ["特別獎"], 1),
    grandPrize: columnIndex(headers, ["特獎"], 2),
    firstPrize1: columnIndex(headers, ["頭獎1"], 3),
    firstPrize2: columnIndex(headers, ["頭獎2"], 4),
    firstPrize3: columnIndex(headers, ["頭獎3"], 5),
    extraSixth: columnIndex(headers, ["增開六獎"], 6),
    note: columnIndex(headers, ["備註"], 7),
  };
  return values.slice(1, MAX_ROWS + 1)
    .map((row) => {
      const cells = Array.isArray(row) ? row : [];
      return {
        period: asText(cells[col.period]),
        specialPrize: asText(cells[col.specialPrize]),
        grandPrize: asText(cells[col.grandPrize]),
        firstPrizes: [col.firstPrize1, col.firstPrize2, col.firstPrize3]
          .map((index) => asText(cells[index]))
          .filter(Boolean),
        extraSixth: asText(cells[col.extraSixth]),
        note: asText(cells[col.note]),
      };
    })
    .filter((winning) => Boolean(winning.period));
}

function callerClient(request: Request, supabaseUrl: string, anonKey: string) {
  return createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: asText(request.headers.get("authorization")) } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function requireUser(request: Request, supabaseUrl: string, anonKey: string) {
  const authorization = asText(request.headers.get("authorization"));
  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    throw new HttpError("Authenticated HELM session is required.", 401, "AUTH_REQUIRED");
  }
  const caller = callerClient(request, supabaseUrl, anonKey);
  const { data: { user }, error } = await caller.auth.getUser();
  if (error || !user) {
    throw new HttpError("Authenticated HELM session is required.", 401, "AUTH_REQUIRED");
  }
  return user;
}

async function requireAppAccess(request: Request, supabaseUrl: string, anonKey: string) {
  const caller = callerClient(request, supabaseUrl, anonKey);
  const { data, error } = await caller.rpc("is_app_access_approved");
  if (error) throw new HttpError("登艦核准狀態無法確認，請稍後再試。", 403, "APP_ACCESS_CHECK_FAILED");
  if (data !== true) throw new HttpError("尚未通過登艦核准，無法查看發票。", 403, "APP_ACCESS_REQUIRED");
}

async function requireCaptain(request: Request, supabaseUrl: string, anonKey: string) {
  const caller = callerClient(request, supabaseUrl, anonKey);
  const { data, error } = await caller.rpc("resolve_creator_capability");
  if (error) throw new HttpError("艦長身分無法確認，請稍後再試。", 502, "CAPTAIN_CHECK_FAILED");
  if (!data || data.is_creator !== true) {
    throw new HttpError("發票是艦長個人資料，只有艦長能看。", 403, "CAPTAIN_REQUIRED");
  }
}

Deno.serve(async (request: Request) => {
  let origin = "";
  try {
    origin = allowedOrigin(request);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: responseHeaders(origin) });
    }
    if (request.method !== "POST") {
      throw new HttpError("POST is required.", 405, "METHOD_NOT_ALLOWED");
    }
    const supabaseUrl = asText(Deno.env.get("SUPABASE_URL"));
    const anonKey = asText(Deno.env.get("SUPABASE_ANON_KEY"));
    if (!supabaseUrl || !anonKey) {
      throw new HttpError("Supabase server configuration is missing.", 500, "SERVER_CONFIG_MISSING");
    }
    await requireUser(request, supabaseUrl, anonKey);
    await requireAppAccess(request, supabaseUrl, anonKey);
    await requireCaptain(request, supabaseUrl, anonKey);

    // 同 helm-vendor-bridge 的無資料驗證:只驗身分,不碰試算表。
    if (new URL(request.url).searchParams.get("mode") === "access-check") {
      return new Response(null, { status: 204, headers: responseHeaders(origin) });
    }

    const email = asText(Deno.env.get(SERVICE_ACCOUNT_EMAIL_SECRET));
    const privateKey = asText(Deno.env.get(SERVICE_ACCOUNT_PRIVATE_KEY_SECRET));
    const missing = [
      ...(email ? [] : [SERVICE_ACCOUNT_EMAIL_SECRET]),
      ...(privateKey ? [] : [SERVICE_ACCOUNT_PRIVATE_KEY_SECRET]),
    ];
    if (missing.length) {
      throw new HttpError(
        `Google service account credential is not configured: ${missing.join(", ")}.`,
        503,
        "GOOGLE_SERVICE_ACCOUNT_CONFIG_MISSING",
        { missing_secrets: missing },
      );
    }

    const accessToken = await googleAccessToken(email, privateKey);
    const [invoiceValues, winningValues] = await Promise.all([
      readSheetValues(accessToken, INVOICE_SHEET, INVOICE_RANGE),
      readSheetValues(accessToken, WINNING_SHEET, WINNING_RANGE),
    ]);
    const invoices = rowsToInvoices(invoiceValues);
    const winning = rowsToWinning(winningValues);
    return json({
      ok: true,
      invoices,
      winning,
      invoiceCount: invoices.length,
      winningCount: winning.length,
    }, 200, origin);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.code.startsWith("APP_ACCESS")) {
        return json({ ok: false, code: "APP_ACCESS_REQUIRED", message: "App access denied or unavailable" }, error.status, origin);
      }
      return json({ ok: false, code: error.code, message: error.message, ...error.details }, error.status, origin);
    }
    console.error(
      "helm-invoice-bridge unhandled",
      error instanceof Error ? error.name + ": " + error.message : String(error),
    );
    return json({
      ok: false,
      code: "HELM_INVOICE_BRIDGE_FAILED",
      message: "發票讀取失敗（伺服器錯誤），請稍後再試。",
    }, 500, origin);
  }
});
