// HELM 千帆名錄 bridge:艦長 Google Sheet 唯一帳本。2026-12-21 整盒:原始碼納入 repo,
// 補艦長檢查(成員直接呼叫擋下,成員走 helm_member_vendor_v1 自己那份)+ delete 整列刪除讀回核對。
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";
const SPREADSHEET_ID = "1RO6idAURJi40wnzH7LBeTzkJpSGQ2yZbfSJ7hMde1jY";
const SHEET_NAME = "廠商名冊-CS集團(CS、CK、UU)";
const RANGE = "A:U";
const GOOGLE_SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const GOOGLE_REQUEST_TIMEOUT_MS = 20000;
const MAX_ROWS = 1000;
const DEFAULT_ORIGIN = "https://qqweasdzxc.github.io";
const SERVICE_ACCOUNT_EMAIL_SECRET = "GOOGLE_SERVICE_ACCOUNT_EMAIL";
const SERVICE_ACCOUNT_PRIVATE_KEY_SECRET = "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY";
const VENDOR_KEYS = [
  "orderDate",
  "company",
  "purchaseNo",
  "vendorName",
  "taxId",
  "contactMailLegacy",
  "paymentTerms",
  "products",
  "integritySignedAt",
  "integrityOriginal",
  "csrSelfAssessment",
  "csrOriginal",
  "phone",
  "contactName",
  "mobile",
  "email",
  "project",
  "contracted",
  "insured",
  "vendorId",
  "businessCategory"
];
const VENDOR_ID_INDEX = VENDOR_KEYS.indexOf("vendorId");
const VENDOR_KEY_INDEX = new Map(VENDOR_KEYS.map((key, index)=>[
    key,
    index
  ]));
const MUTABLE_VENDOR_KEYS = VENDOR_KEYS.filter((key)=>key !== "vendorId");
const BUSINESS_CATEGORIES = [
  "採購",
  "總務"
];
class HttpError extends Error {
  status;
  code;
  details;
  constructor(message, status, code, details = {}){
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
const asText = (value, fallback = "")=>{
  const text = value == null ? fallback : String(value);
  return text.trim();
};
const asObject = (value)=>value && typeof value === "object" && !Array.isArray(value) ? value : {};
const safeProviderDetails = (value)=>{
  const detail = asObject(value);
  const providerCode = asText(detail.error || detail.code).slice(0, 120);
  const providerMessage = asText(detail.error_description || detail.message || detail.error).slice(0, 500);
  return {
    ...providerCode ? {
      provider_code: providerCode
    } : {},
    ...providerMessage ? {
      provider_message: providerMessage
    } : {}
  };
};
function allowedOrigin(request) {
  const origin = asText(request.headers.get("origin"));
  if (origin && origin !== DEFAULT_ORIGIN) {
    throw new HttpError("Origin is not allowed.", 403, "ORIGIN_NOT_ALLOWED");
  }
  return origin;
}
function responseHeaders(origin = "") {
  const headers = new Headers({
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff"
  });
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-headers", "authorization, apikey, content-type");
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("vary", "Origin");
  }
  return headers;
}
function json(body, status = 200, origin = "") {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(origin)
  });
}
function pemToArrayBuffer(value) {
  const normalized = value.replace(/\r/g, "").replace(/\\n/g, "\n").trim();
  const body = normalized.replace("-----BEGIN PRIVATE KEY-----", "").replace("-----END PRIVATE KEY-----", "").replace(/\s+/g, "");
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) {
    throw new HttpError("Google service account private key is invalid.", 503, "GOOGLE_SERVICE_ACCOUNT_KEY_INVALID");
  }
  const binary = atob(body);
  return Uint8Array.from(binary, (character)=>character.charCodeAt(0)).buffer;
}
function base64Url(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (const byte of bytes)binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function createGoogleAssertion(email, privateKey) {
  let key;
  try {
    key = await crypto.subtle.importKey("pkcs8", pemToArrayBuffer(privateKey), {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    }, false, [
      "sign"
    ]);
  } catch  {
    throw new HttpError("Google service account private key could not be loaded.", 503, "GOOGLE_SERVICE_ACCOUNT_KEY_INVALID");
  }
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({
    alg: "RS256",
    typ: "JWT"
  }));
  const payload = base64Url(JSON.stringify({
    iss: email,
    scope: GOOGLE_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + 3600
  }));
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign({
    name: "RSASSA-PKCS1-v1_5"
  }, key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64Url(new Uint8Array(signature))}`;
}
async function fetchWithTimeout(url, init, label) {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), GOOGLE_REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new HttpError(`${label} timed out.`, 504, "GOOGLE_REQUEST_TIMEOUT", {
        timeout_ms: GOOGLE_REQUEST_TIMEOUT_MS
      });
    }
    throw new HttpError(`${label} network request failed.`, 502, "GOOGLE_NETWORK_ERROR");
  } finally{
    clearTimeout(timer);
  }
}
async function responseBody(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return asObject(JSON.parse(text));
  } catch  {
    return {
      raw_message: text.slice(0, 500)
    };
  }
}
async function googleAccessToken(email, privateKey) {
  const assertion = await createGoogleAssertion(email, privateKey);
  const response = await fetchWithTimeout(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  }, "Google authentication");
  const body = await responseBody(response);
  if (!response.ok || !asText(body.access_token)) {
    throw new HttpError("Google authentication failed.", 502, "GOOGLE_AUTH_FAILED", {
      provider_status: response.status,
      ...safeProviderDetails(body)
    });
  }
  return asText(body.access_token);
}
function quoteSheetName(value) {
  return `'${value.replace(/'/g, "''")}'`;
}
function rowToVendor(row, rowNumber) {
  const cells = Array.isArray(row) ? row : [];
  const vendor = {
    rowNumber
  };
  VENDOR_KEYS.forEach((key, index)=>{
    vendor[key] = asText(cells[index]);
  });
  return vendor;
}
function normalizeBusinessCategory(value, required = false) {
  const values = (Array.isArray(value) ? value : [
    value
  ]).flatMap((item)=>asText(item).split(/[、,，/／|;；\s]+/)).map((item)=>item.trim()).filter(Boolean);
  const unique = [
    ...new Set(values)
  ];
  if (!unique.length) {
    if (required) throw new HttpError("Business category is required.", 400, "VENDOR_CATEGORY_REQUIRED", {
      allowed_categories: [
        ...BUSINESS_CATEGORIES
      ]
    });
    return "";
  }
  const invalid = unique.filter((item)=>!BUSINESS_CATEGORIES.includes(item));
  if (invalid.length) {
    throw new HttpError("Business category must be 採購 or 總務.", 400, "VENDOR_CATEGORY_INVALID", {
      allowed_categories: [
        ...BUSINESS_CATEGORIES
      ],
      invalid_categories: invalid
    });
  }
  return BUSINESS_CATEGORIES.filter((item)=>unique.includes(item)).join("、");
}
function normalizeVendorValue(key, value) {
  return key === "businessCategory" ? normalizeBusinessCategory(value) : asText(value);
}
function vendorValuesMatch(key, actual, expected) {
  const a = asText(actual), e = normalizeVendorValue(key, expected);
  if (a === e) return true;
  const canon = (v)=>v.replace(/[\s\-().]/g, "").replace(/\//g, "-");
  if (canon(a) === canon(e)) return true;
  // Sheet may strip leading zeros from numeric-looking text (phone/tax id) under legacy USER_ENTERED writes.
  const digits = (v)=>v.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
  return digits(a) !== "" && digits(a) === digits(e) && /^[+0-9][0-9\s\-().]*$/.test(a) && /^[+0-9][0-9\s\-().]*$/.test(e);
}
async function readSheetValues(accessToken, requestedRange = RANGE) {
  const range = encodeURIComponent(`${quoteSheetName(SHEET_NAME)}!${requestedRange}`);
  const url = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}/values/${range}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`;
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${accessToken}`
    }
  }, "Google Sheet read");
  const body = await responseBody(response);
  if (!response.ok) {
    throw new HttpError("Google Sheet read failed.", 502, "GOOGLE_SHEETS_READ_FAILED", {
      provider_status: response.status,
      ...safeProviderDetails(body)
    });
  }
  return Array.isArray(body.values) ? body.values : [];
}
function rowsFromValues(values) {
  return values.slice(1, MAX_ROWS + 1).map((row, index)=>rowToVendor(row, index + 2)).filter((row)=>Boolean(row.vendorName || row.vendorId || row.purchaseNo));
}
async function readVendors(accessToken) {
  return rowsFromValues(await readSheetValues(accessToken, RANGE));
}
function columnName(index) {
  let value = index + 1;
  let name = "";
  while(value > 0){
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}
async function writeVendorFields(accessToken, rowNumber, patch, updateKeys) {
  const url = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}/values:batchUpdate`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: updateKeys.map((key)=>{
        const index = VENDOR_KEY_INDEX.get(key);
        return {
          range: `${quoteSheetName(SHEET_NAME)}!${columnName(index ?? 0)}${rowNumber}:${columnName(index ?? 0)}${rowNumber}`,
          majorDimension: "ROWS",
          values: [
            [
              normalizeVendorValue(key, patch[key])
            ]
          ]
        };
      })
    })
  }, "Google Sheet write");
  const body = await responseBody(response);
  if (!response.ok) {
    throw new HttpError("Google Sheet write failed.", 502, "GOOGLE_SHEETS_WRITE_FAILED", {
      provider_status: response.status,
      ...safeProviderDetails(body)
    });
  }
  return {
    status: response.status
  };
}
async function appendVendorRow(accessToken, row) {
  const range = encodeURIComponent(`${quoteSheetName(SHEET_NAME)}!${RANGE}`);
  const url = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS&includeValuesInResponse=false`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      majorDimension: "ROWS",
      values: [
        row
      ]
    })
  }, "Google Sheet append");
  const body = await responseBody(response);
  if (!response.ok) {
    throw new HttpError("Google Sheet append failed.", 502, "GOOGLE_SHEETS_APPEND_FAILED", {
      provider_status: response.status,
      ...safeProviderDetails(body)
    });
  }
  return {
    status: response.status
  };
}
function nextVendorId(values) {
  const usedIds = new Set();
  let max = 0;
  values.slice(1, MAX_ROWS + 1).forEach((row)=>{
    if (!Array.isArray(row)) return;
    const currentId = asText(row[VENDOR_ID_INDEX]);
    if (currentId) usedIds.add(currentId);
    const match = /^GAS-V(\d+)$/.exec(currentId);
    if (match) max = Math.max(max, Number(match[1]));
  });
  let next = max + 1;
  let vendorId = `GAS-V${String(next).padStart(4, "0")}`;
  while(usedIds.has(vendorId)){
    next += 1;
    vendorId = `GAS-V${String(next).padStart(4, "0")}`;
  }
  return vendorId;
}
async function ensureVendorId(accessToken, rowNumberValue) {
  const rowNumber = Number(rowNumberValue);
  if (!Number.isInteger(rowNumber) || rowNumber < 2 || rowNumber > MAX_ROWS + 1) {
    throw new HttpError("Vendor Sheet row is invalid.", 400, "VENDOR_ROW_INVALID");
  }
  const beforeValues = await readSheetValues(accessToken, RANGE);
  const dataRows = beforeValues.slice(1, MAX_ROWS + 1);
  const targetRow = dataRows[rowNumber - 2];
  const target = rowToVendor(targetRow, rowNumber);
  if (!target.vendorName && !target.purchaseNo) {
    throw new HttpError("Vendor Sheet row was not found.", 404, "VENDOR_ROW_NOT_FOUND", {
      row_number: rowNumber
    });
  }
  const existingId = asText(target.vendorId);
  if (existingId) {
    const existingRows = rowsFromValues(beforeValues);
    return {
      vendorId: existingId,
      rowNumber,
      backfilled: false,
      writeStatus: null,
      vendor: target,
      vendorCount: existingRows.length,
      firstVendorId: asText(existingRows[0]?.vendorId) || null,
      lastVendorId: asText(existingRows.at(-1)?.vendorId) || null
    };
  }
  const vendorId = nextVendorId(beforeValues);
  const write = await writeVendorFields(accessToken, rowNumber, {
    vendorId
  }, [
    "vendorId"
  ]);
  const afterValues = await readSheetValues(accessToken, RANGE);
  const afterDataRows = afterValues.slice(1, MAX_ROWS + 1);
  const assignedRows = afterDataRows.filter((row)=>Array.isArray(row) && asText(row[VENDOR_ID_INDEX]) === vendorId);
  const readBack = rowToVendor(afterDataRows[rowNumber - 2], rowNumber);
  if (assignedRows.length !== 1 || asText(readBack.vendorId) !== vendorId) {
    if (asText(readBack.vendorId) === vendorId && assignedRows.length > 1) {
      await writeVendorFields(accessToken, rowNumber, {
        vendorId: ""
      }, [
        "vendorId"
      ]).catch(()=>{});
    }
    throw new HttpError("Vendor ID backfill read-back detected a conflict.", 502, "VENDOR_ID_BACKFILL_CONFLICT", {
      vendor_id: vendorId,
      row_number: rowNumber,
      matching_rows: assignedRows.length
    });
  }
  const afterRows = rowsFromValues(afterValues);
  return {
    vendorId,
    rowNumber,
    backfilled: true,
    writeStatus: write.status,
    vendor: readBack,
    vendorCount: afterRows.length,
    firstVendorId: asText(afterRows[0]?.vendorId) || null,
    lastVendorId: asText(afterRows.at(-1)?.vendorId) || null
  };
}
async function updateVendor(accessToken, vendorId, patch) {
  if (Object.prototype.hasOwnProperty.call(patch, "vendorId")) {
    throw new HttpError("Vendor ID cannot be modified.", 400, "VENDOR_ID_IMMUTABLE");
  }
  const invalidKeys = Object.keys(patch).filter((key)=>!VENDOR_KEY_INDEX.has(key));
  if (invalidKeys.length) {
    throw new HttpError("Vendor update contains unsupported fields.", 400, "VENDOR_UPDATE_FIELDS_INVALID", {
      fields: invalidKeys.slice(0, 20)
    });
  }
  const normalizedPatch = {
    ...patch
  };
  if (Object.prototype.hasOwnProperty.call(normalizedPatch, "businessCategory")) {
    normalizedPatch.businessCategory = normalizeBusinessCategory(normalizedPatch.businessCategory, true);
  }
  const updateKeys = Object.keys(normalizedPatch).filter((key)=>MUTABLE_VENDOR_KEYS.includes(key));
  if (!updateKeys.length) {
    throw new HttpError("Vendor update requires at least one mutable field.", 400, "VENDOR_UPDATE_EMPTY");
  }
  const beforeValues = await readSheetValues(accessToken, RANGE);
  const dataRows = beforeValues.slice(1, MAX_ROWS + 1);
  const matchIndex = dataRows.findIndex((row)=>Array.isArray(row) && asText(row[VENDOR_ID_INDEX]) === vendorId);
  if (matchIndex < 0) {
    throw new HttpError("Vendor ID was not found in Google Sheet.", 404, "VENDOR_NOT_FOUND", {
      vendor_id: vendorId
    });
  }
  const rowNumber = matchIndex + 2;
  const write = await writeVendorFields(accessToken, rowNumber, normalizedPatch, updateKeys);
  const afterValues = await readSheetValues(accessToken, RANGE);
  const afterRows = rowsFromValues(afterValues);
  const afterDataRows = afterValues.slice(1, MAX_ROWS + 1);
  const afterMatchIndex = afterDataRows.findIndex((row)=>Array.isArray(row) && asText(row[VENDOR_ID_INDEX]) === vendorId);
  if (afterMatchIndex < 0) {
    throw new HttpError("Vendor write read-back could not find the original Vendor ID.", 502, "VENDOR_WRITE_READBACK_MISSING", {
      vendor_id: vendorId,
      row_number: rowNumber
    });
  }
  const readBackRowNumber = afterMatchIndex + 2;
  const readBack = rowToVendor(afterDataRows[afterMatchIndex], readBackRowNumber);
  const mismatchedFields = updateKeys.filter((key)=>!vendorValuesMatch(key, readBack[key], normalizedPatch[key]));
  if (asText(readBack.vendorId) !== vendorId || mismatchedFields.length) {
    throw new HttpError("已寫入 Google Sheet，但讀回核對不一致，請重新整理確認內容，不要重複儲存。", 502, "VENDOR_WRITE_READBACK_MISMATCH", {
      vendor_id: vendorId,
      row_number: readBackRowNumber,
      mismatched_fields: mismatchedFields
    });
  }
  return {
    vendorId,
    rowNumber: readBackRowNumber,
    writeStatus: write.status,
    vendor: readBack,
    vendorCount: afterRows.length,
    firstVendorId: asText(afterRows[0]?.vendorId) || null,
    lastVendorId: asText(afterRows[afterRows.length - 1]?.vendorId) || null
  };
}
async function createVendor(accessToken, input) {
  if (Object.prototype.hasOwnProperty.call(input, "vendorId")) {
    throw new HttpError("Vendor ID is assigned by the Google Sheet bridge.", 400, "VENDOR_ID_SERVER_ASSIGNED");
  }
  const invalidKeys = Object.keys(input).filter((key)=>!VENDOR_KEY_INDEX.has(key));
  if (invalidKeys.length) {
    throw new HttpError("Vendor create contains unsupported fields.", 400, "VENDOR_CREATE_FIELDS_INVALID", {
      fields: invalidKeys.slice(0, 20)
    });
  }
  const vendorName = asText(input.vendorName);
  if (!vendorName) throw new HttpError("Vendor name is required.", 400, "VENDOR_NAME_REQUIRED");
  const businessCategory = normalizeBusinessCategory(input.businessCategory, true);
  const beforeValues = await readSheetValues(accessToken, RANGE);
  const beforeRows = rowsFromValues(beforeValues);
  const vendorId = nextVendorId(beforeValues);
  const row = VENDOR_KEYS.map((key)=>key === "vendorId" ? vendorId : key === "businessCategory" ? businessCategory : asText(input[key]));
  const append = await appendVendorRow(accessToken, row);
  const afterValues = await readSheetValues(accessToken, RANGE);
  const afterRows = rowsFromValues(afterValues);
  const afterDataRows = afterValues.slice(1, MAX_ROWS + 1);
  const matchIndex = afterDataRows.findIndex((current)=>Array.isArray(current) && asText(current[VENDOR_ID_INDEX]) === vendorId);
  if (matchIndex < 0) {
    throw new HttpError("Vendor create read-back could not find the assigned Vendor ID.", 502, "VENDOR_CREATE_READBACK_MISSING", {
      vendor_id: vendorId
    });
  }
  if (afterRows.length !== beforeRows.length + 1) {
    throw new HttpError("Vendor create read-back count does not match the append.", 502, "VENDOR_CREATE_READBACK_COUNT_MISMATCH", {
      before_count: beforeRows.length,
      after_count: afterRows.length,
      vendor_id: vendorId
    });
  }
  const readBack = rowToVendor(afterDataRows[matchIndex], matchIndex + 2);
  const mismatchedFields = VENDOR_KEYS.filter((key, index)=>asText(readBack[key]) !== asText(row[index]));
  if (mismatchedFields.length) {
    throw new HttpError("Vendor create read-back does not match the appended row.", 502, "VENDOR_CREATE_READBACK_MISMATCH", {
      vendor_id: vendorId,
      row_number: matchIndex + 2,
      mismatched_fields: mismatchedFields
    });
  }
  return {
    vendorId,
    rowNumber: matchIndex + 2,
    writeStatus: append.status,
    vendor: readBack,
    vendorCount: afterRows.length,
    firstVendorId: asText(afterRows[0]?.vendorId) || null,
    lastVendorId: asText(afterRows[afterRows.length - 1]?.vendorId) || null
  };
}
async function requireUser(request, supabaseUrl, anonKey) {
  const authorization = asText(request.headers.get("authorization"));
  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    throw new HttpError("Authenticated TRQN OS session is required.", 401, "AUTH_REQUIRED");
  }
  const caller = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: authorization
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  const { data: { user }, error } = await caller.auth.getUser();
  if (error || !user) throw new HttpError("Authenticated TRQN OS session is required.", 401, "AUTH_REQUIRED");
  return user;
}
async function requireAppAccess(request) {
  const supabaseUrl = asText(Deno.env.get("SUPABASE_URL"));
  const anonKey = asText(Deno.env.get("SUPABASE_ANON_KEY"));
  const caller = createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: asText(request.headers.get("authorization"))
      }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  const { data, error } = await caller.rpc("is_app_access_approved");
  if (error) throw new HttpError("登艦核准狀態無法確認，請稍後再試。", 403, "APP_ACCESS_CHECK_FAILED");
  if (data !== true) throw new HttpError("尚未通過登艦核准，無法使用千帆名錄。", 403, "APP_ACCESS_REQUIRED");
}
async function vendorFeatureAllowed(caller) {
  const { data, error } = await caller.rpc("helm_feature_allowed_v1", {
    p_feature: "vendors"
  });
  if (error) throw new HttpError("千帆名錄功能開關無法確認，請稍後再試。", 502, "FEATURE_CHECK_FAILED");
  return data === true;
}
async function requireCaptain(caller) {
  const { data, error } = await caller.rpc("resolve_creator_capability");
  if (error) throw new HttpError("艦長身分無法確認，請稍後再試。", 502, "CAPTAIN_CHECK_FAILED");
  if (!data || data.is_creator !== true) throw new HttpError("艦長名冊只有艦長能看。", 403, "CAPTAIN_REQUIRED");
}
async function deleteVendor(accessToken, vendorId) {
  const beforeValues = await readSheetValues(accessToken, RANGE);
  const beforeRows = rowsFromValues(beforeValues);
  const dataRows = beforeValues.slice(1, MAX_ROWS + 1);
  const matchIndex = dataRows.findIndex((row)=>Array.isArray(row) && asText(row[VENDOR_ID_INDEX]) === vendorId);
  if (matchIndex < 0) throw new HttpError("Vendor ID was not found in Google Sheet.", 404, "VENDOR_NOT_FOUND", { vendor_id: vendorId });
  const rowNumber = matchIndex + 2;
  const metaUrl = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}?fields=sheets.properties(sheetId,title)`;
  const metaRes = await fetchWithTimeout(metaUrl, { method: "GET", headers: { authorization: `Bearer ${accessToken}` } }, "Google Sheet metadata");
  const meta = await responseBody(metaRes);
  const sheet = (Array.isArray(meta.sheets) ? meta.sheets : []).find((sh)=>sh?.properties?.title === SHEET_NAME);
  if (!metaRes.ok || !sheet) throw new HttpError("Google Sheet metadata read failed.", 502, "GOOGLE_SHEETS_READ_FAILED", { provider_status: metaRes.status });
  const delUrl = `${GOOGLE_SHEETS_API}/${SPREADSHEET_ID}:batchUpdate`;
  const delRes = await fetchWithTimeout(delUrl, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ requests: [{ deleteDimension: { range: { sheetId: sheet.properties.sheetId, dimension: "ROWS", startIndex: rowNumber - 1, endIndex: rowNumber } } }] })
  }, "Google Sheet delete");
  const delBody = await responseBody(delRes);
  if (!delRes.ok) throw new HttpError("Google Sheet delete failed.", 502, "GOOGLE_SHEETS_WRITE_FAILED", { provider_status: delRes.status, ...safeProviderDetails(delBody) });
  const afterRows = rowsFromValues(await readSheetValues(accessToken, RANGE));
  if (afterRows.some((r)=>asText(r.vendorId) === vendorId) || afterRows.length !== beforeRows.length - 1) {
    throw new HttpError("Vendor delete read-back mismatch.", 502, "VENDOR_DELETE_READBACK_FAILED", { vendor_id: vendorId, before: beforeRows.length, after: afterRows.length });
  }
  return { deleted: true, vendorId, rowNumber, vendorCount: afterRows.length };
}
Deno.serve(async (request)=>{
  let origin = "";
  try {
    origin = allowedOrigin(request);
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: responseHeaders(origin)
    });
    if (request.method !== "POST") throw new HttpError("POST is required.", 405, "METHOD_NOT_ALLOWED");
    const supabaseUrl = asText(Deno.env.get("SUPABASE_URL"));
    const anonKey = asText(Deno.env.get("SUPABASE_ANON_KEY"));
    if (!supabaseUrl || !anonKey) throw new HttpError("Supabase server configuration is missing.", 500, "SERVER_CONFIG_MISSING");
    await requireUser(request, supabaseUrl, anonKey);
    await requireAppAccess(request);
    const caller = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: asText(request.headers.get("authorization"))
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
    if (!await vendorFeatureAllowed(caller)) {
      throw new HttpError("Feature is disabled or unavailable.", 403, "FEATURE_DISABLED");
    }
    await requireCaptain(caller);
    // Dedicated HELM no-data verification: same auth path, no service account or workbook operation.
    if (new URL(request.url).searchParams.get("mode") === "access-check") {
      return new Response(null, {
        status: 204,
        headers: {
          ...responseHeaders(origin),
          "cache-control": "no-store"
        }
      });
    }
    const email = asText(Deno.env.get(SERVICE_ACCOUNT_EMAIL_SECRET));
    const privateKey = asText(Deno.env.get(SERVICE_ACCOUNT_PRIVATE_KEY_SECRET));
    const missing = [
      ...email ? [] : [
        SERVICE_ACCOUNT_EMAIL_SECRET
      ],
      ...privateKey ? [] : [
        SERVICE_ACCOUNT_PRIVATE_KEY_SECRET
      ]
    ];
    if (missing.length) {
      throw new HttpError(`Google service account credential is not configured: ${missing.join(", ")}.`, 503, "GOOGLE_SERVICE_ACCOUNT_CONFIG_MISSING", {
        missing_secrets: missing
      });
    }
    const accessToken = await googleAccessToken(email, privateKey);
    const requestBody = asObject(await request.json().catch(()=>({})));
    const action = asText(requestBody.action, "read").toLowerCase();
    if (action !== "read" && action !== "update" && action !== "create" && action !== "ensure_vendor_id" && action !== "delete") {
      throw new HttpError("Unsupported bridge action.", 400, "ACTION_NOT_SUPPORTED");
    }
    if (action === "ensure_vendor_id") {
      const result = await ensureVendorId(accessToken, requestBody.rowNumber);
      return json({
        ok: true,
        action,
        source: "google-sheets",
        spreadsheetId: SPREADSHEET_ID,
        sheetName: SHEET_NAME,
        range: RANGE,
        ...result
      }, 200, origin);
    }
    if (action === "delete") {
      const vendorId = asText(requestBody.vendorId);
      if (!vendorId) throw new HttpError("Vendor ID is required.", 400, "VENDOR_ID_REQUIRED");
      const result = await deleteVendor(accessToken, vendorId);
      return json({ ok: true, action, source: "google-sheets", spreadsheetId: SPREADSHEET_ID, sheetName: SHEET_NAME, range: RANGE, ...result }, 200, origin);
    }
    if (action === "update") {
      const vendorId = asText(requestBody.vendorId);
      if (!vendorId) throw new HttpError("Vendor ID is required.", 400, "VENDOR_ID_REQUIRED");
      const result = await updateVendor(accessToken, vendorId, asObject(requestBody.patch));
      return json({
        ok: true,
        action,
        source: "google-sheets",
        spreadsheetId: SPREADSHEET_ID,
        sheetName: SHEET_NAME,
        range: RANGE,
        ...result
      }, 200, origin);
    }
    if (action === "create") {
      const result = await createVendor(accessToken, asObject(requestBody.vendor));
      return json({
        ok: true,
        action,
        source: "google-sheets",
        spreadsheetId: SPREADSHEET_ID,
        sheetName: SHEET_NAME,
        range: RANGE,
        ...result
      }, 200, origin);
    }
    const rows = await readVendors(accessToken);
    return json({
      ok: true,
      action,
      source: "google-sheets",
      spreadsheetId: SPREADSHEET_ID,
      sheetName: SHEET_NAME,
      range: RANGE,
      vendorCount: rows.length,
      firstVendorId: asText(rows[0]?.vendorId) || null,
      lastVendorId: asText(rows[rows.length - 1]?.vendorId) || null,
      rows
    }, 200, origin);
  } catch (error) {
    if (error?.code?.startsWith("APP_ACCESS") || error?.code === "ACCESS_CONFIG_MISSING") return json({
      code: "APP_ACCESS_REQUIRED",
      message: "App access denied or unavailable"
    }, Number(error.status) || 403, origin);
    if (error instanceof HttpError) {
      return json({
        code: error.code,
        message: error.message,
        ...error.details
      }, error.status, origin);
    }
    console.error("helm-vendor-bridge unhandled", error instanceof Error ? error.name + ": " + error.message : String(error));
    return json({
      code: "GAS_VENDOR_BRIDGE_FAILED",
      message: "千帆名錄寫回失敗（伺服器錯誤），請重新整理確認是否已寫入，不要重複儲存。"
    }, 500, origin);
  }
});
