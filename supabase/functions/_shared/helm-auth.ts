// HELM shared Edge Function auth (batch B). One implementation for:
// session user, 登艦核准, 艦長, feature gate, cron secret.
// Behavior/messages preserved from helm-vendor-bridge + helm-invoice-bridge
// (cloud versions 2026-12-26); callers pass their own user-facing text.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

export class HttpError extends Error {
  status: number; code: string; details: Record<string, unknown>;
  constructor(message: string, status: number, code: string, details: Record<string, unknown> = {}) {
    super(message); this.status = status; this.code = code; this.details = details;
  }
}
export const asText = (v: unknown, fb = ""): string => (v == null ? fb : String(v)).trim();

export function callerClient(request: Request, supabaseUrl: string, anonKey: string) {
  return createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: asText(request.headers.get("authorization")) } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export function supabaseEnv() {
  const supabaseUrl = asText(Deno.env.get("SUPABASE_URL"));
  const anonKey = asText(Deno.env.get("SUPABASE_ANON_KEY"));
  if (!supabaseUrl || !anonKey) throw new HttpError("Supabase server configuration is missing.", 500, "SERVER_CONFIG_MISSING");
  return { supabaseUrl, anonKey };
}
export async function requireUser(request: Request, supabaseUrl: string, anonKey: string, label = "HELM") {
  const authorization = asText(request.headers.get("authorization"));
  if (!/^Bearer\s+\S+$/i.test(authorization))
    throw new HttpError(`Authenticated ${label} session is required.`, 401, "AUTH_REQUIRED");
  const { data: { user }, error } = await callerClient(request, supabaseUrl, anonKey).auth.getUser();
  if (error || !user) throw new HttpError(`Authenticated ${label} session is required.`, 401, "AUTH_REQUIRED");
  return user;
}
export async function requireAppAccess(request: Request, supabaseUrl: string, anonKey: string, deniedMessage: string) {
  const { data, error } = await callerClient(request, supabaseUrl, anonKey).rpc("is_app_access_approved");
  if (error) throw new HttpError("登艦核准狀態無法確認，請稍後再試。", 403, "APP_ACCESS_CHECK_FAILED");
  if (data !== true) throw new HttpError(deniedMessage, 403, "APP_ACCESS_REQUIRED");
}
export async function requireCaptain(request: Request, supabaseUrl: string, anonKey: string, deniedMessage: string) {
  const { data, error } = await callerClient(request, supabaseUrl, anonKey).rpc("resolve_creator_capability");
  if (error) throw new HttpError("艦長身分無法確認，請稍後再試。", 502, "CAPTAIN_CHECK_FAILED");
  if (!data || data.is_creator !== true) throw new HttpError(deniedMessage, 403, "CAPTAIN_REQUIRED");
}
export async function featureAllowed(request: Request, supabaseUrl: string, anonKey: string, feature: string, failMessage: string) {
  const { data, error } = await callerClient(request, supabaseUrl, anonKey)
    .rpc("helm_feature_allowed_v1", { p_feature: feature });
  if (error) throw new HttpError(failMessage, 502, "FEATURE_CHECK_FAILED");
  return data === true;
}
// Cron/service callers (helm-ecp-sync): service role key or shared cron
// secret, via Authorization bearer or x-cron-secret header.
export function cronAuthorized(request: Request, serviceKey: string, cronSecret: string | undefined) {
  const auth = (request.headers.get("Authorization") || "").replace("Bearer ", "");
  const headerSecret = request.headers.get("x-cron-secret") || "";
  // Empty/unset secret or service key never authorizes (fail-closed).
  return (!!serviceKey && auth === serviceKey) || (!!cronSecret && (auth === cronSecret || headerSecret === cronSecret));
}
