-- 批A: cron_sync/runBatch 逐人查開關 + worklog 艦長 UUID 豁免移除
-- 基準: HELM main 4eb5457;雲端唯讀查證 2026-12-26
-- 套用順序: 本 migration 先套,兩支 Edge Function 後部署(函式 fail-closed,
--           RPC 不存在時背景同步會全跳過、艦長判定降為成員路徑,不放大權限但會停同步)
-- 全部函式僅 service_role 可執行:anon/authenticated 拿不到「查別人開關/查誰是艦長」的能力

-- 1) 逐人查功能開關(service role 背景用)
--    語意 = private.helm_feature_allowed(登艦核准 + catalog 存在 + 開關,
--    預設開,month_close/sailor 預設關),與前台 helm_feature_allowed_v1 同一份邏輯,不另寫一套
create or replace function public.helm_feature_allowed_for_user_v1(p_user_id uuid, p_feature text)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
  select private.helm_feature_allowed(p_user_id, p_feature);
$function$;

revoke all on function public.helm_feature_allowed_for_user_v1(uuid, text) from public, anon, authenticated;
grant execute on function public.helm_feature_allowed_for_user_v1(uuid, text) to service_role;

-- 2) 逐人查登艦核准(cron_punch 例外只豁免功能開關,不豁免登艦核准,見 README 例外登記)
create or replace function public.helm_access_allowed_for_user_v1(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
  select private.app_access_effective_allowed(p_user_id) is true;
$function$;

revoke all on function public.helm_access_allowed_for_user_v1(uuid) from public, anon, authenticated;
grant execute on function public.helm_access_allowed_for_user_v1(uuid) to service_role;

-- 3) 艦長判定改以角色為準(取代 worklog-google-sync 寫死的帳號 UUID)
--    語意與既有 public.resolve_creator_capability() 完全相同:
--    app_users.role in ('creator','owner');差別只在可查指定使用者(service role 背景用),
--    resolve_creator_capability 只能查 auth.uid() 本人
create or replace function public.helm_is_captain_v1(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog', 'public'
as $function$
  select p_user_id is not null and exists (
    select 1
    from public.app_users
    where auth_user_id = p_user_id
      and lower(trim(coalesce(role, ''))) in ('creator', 'owner')
  );
$function$;

revoke all on function public.helm_is_captain_v1(uuid) from public, anon, authenticated;
grant execute on function public.helm_is_captain_v1(uuid) to service_role;
