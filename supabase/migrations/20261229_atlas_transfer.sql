-- HELM 山海圖閣・調任單Plus（2026-12-29 使用者定案正式進 HELM，正式站驗證）。
-- 一級專區「山海圖閣」可展開、子項「調任單Plus」；不新增第 10 箱（extra）。
-- 兩層開關：atlas（父）＋atlas_transfer（子），預設關；艦長（creator/owner）種子開啟，
-- 貝蒂由艦長在艦長大小事逐人開啟。父關整區消失、子關只藏調任單Plus。
-- 正式範本（公司全名/條款/Logo）只存 private 私有表：repo 為公開，範本內容不進 repo、
-- 不放公開靜態路徑；RPC 同時驗兩開關才給（原則第 5 條，伺服器端擋）。
-- 薪資個資不進雲端：本 migration 不建任何個資表，前端本機處理。

-- 1) 功能清單加 atlas（sort 16）＋atlas_transfer（sort 17），整份重建慣例
create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql immutable set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11),('sailor','小水手','sailor',12),('skyeyes','光明之眼','skyeyes',13),('brain','共同大腦','brain',14),('today','今日甲板','today',15),('atlas','山海圖閣','atlas',16),('atlas_transfer','調任單Plus','atlas',17)) as c(feature_id,label,icon,sort); $function$;

-- 2) 預設關清單三處同步加 atlas、atlas_transfer（判定/艦長顯示/開啟捷徑）
create or replace function private.helm_feature_allowed(p_user_id uuid, p_feature_id text)
 returns boolean
 language sql stable security definer set search_path to 'pg_catalog'
as $function$ SELECT p_user_id IS NOT NULL AND private.app_access_effective_allowed(p_user_id) IS TRUE AND EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) AND COALESCE((SELECT s.enabled FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id), p_feature_id NOT IN ('month_close','sailor','brain','atlas','atlas_transfer')); $function$;

create or replace function public.helm_feature_admin_read_v1()
 returns jsonb
 language plpgsql stable security definer
as $function$ DECLARE v_cap jsonb; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; RETURN jsonb_build_object( 'catalog', (SELECT jsonb_agg(jsonb_build_object('feature_id', f.feature_id, 'label', f.label, 'icon', f.icon) || CASE WHEN f.feature_id IN ('month_close','sailor','brain','atlas','atlas_transfer') THEN jsonb_build_object('default_enabled', false) ELSE '{}'::jsonb END ORDER BY f.sort) FROM private.helm_feature_catalog_v1() f), 'members', (SELECT jsonb_agg(jsonb_build_object('user_id', s.user_id, 'feature_id', s.feature_id, 'enabled', s.enabled, 'revision', s.revision)) FROM private.helm_feature_switch s), 'approved_default_enabled', true ); END; $function$;

create or replace function public.helm_feature_admin_set_v1(p_user_id uuid, p_feature_id text, p_enabled boolean, p_revision integer)
 returns jsonb
 language plpgsql security definer
as $function$ DECLARE v_cap jsonb; rv int; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; IF p_user_id IS NULL OR p_enabled IS NULL OR p_revision IS NULL OR p_revision < 0 OR NOT EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) THEN RAISE EXCEPTION 'invalid switch' USING ERRCODE = '22023'; END IF; IF private.app_access_effective_allowed(p_user_id) IS DISTINCT FROM true THEN RAISE EXCEPTION 'member not admitted' USING ERRCODE = '42501'; END IF; IF p_revision = 0 THEN IF p_enabled AND p_feature_id NOT IN ('month_close','sailor','brain','atlas','atlas_transfer') THEN IF EXISTS (SELECT 1 FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id) THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', true, 'revision', 0); END IF; INSERT INTO private.helm_feature_switch(user_id, feature_id, enabled, revision, changed_by, changed_at) VALUES (p_user_id, p_feature_id, p_enabled, 1, auth.uid(), clock_timestamp()) ON CONFLICT (user_id, feature_id) DO NOTHING RETURNING revision INTO rv; ELSE UPDATE private.helm_feature_switch s SET enabled = p_enabled, revision = s.revision + 1, changed_by = auth.uid(), changed_at = clock_timestamp() WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id AND s.revision = p_revision RETURNING s.revision INTO rv; END IF; IF rv IS NULL THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', p_enabled, 'revision', rv); END; $function$;

-- 3) 範本私有表（內容雲端種子，不進 repo）＋雙開關 RPC
create table if not exists private.helm_atlas_template_v1 (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);
revoke all on private.helm_atlas_template_v1 from public, anon, authenticated;

create or replace function public.helm_atlas_template_v1()
 returns jsonb
 language plpgsql stable security definer
 set search_path to 'pg_catalog','private','public'
as $function$
declare v_uid uuid := auth.uid(); v_payload jsonb;
begin
  if v_uid is null
     or not private.helm_feature_allowed(v_uid, 'atlas')
     or not private.helm_feature_allowed(v_uid, 'atlas_transfer') then
    raise exception '山海圖閣尚未開啟' using errcode = '42501';
  end if;
  select payload into v_payload from private.helm_atlas_template_v1 where id = 'transfer';
  if v_payload is null then
    raise exception '正式範本尚未備齊' using errcode = 'P0002';
  end if;
  return jsonb_build_object('payload', v_payload);
end;
$function$;
revoke all on function public.helm_atlas_template_v1() from public, anon;
grant execute on function public.helm_atlas_template_v1() to authenticated;

-- 4) 艦長種子開啟兩層（不寫死 UUID，照 creator/owner 角色）
insert into private.helm_feature_switch (user_id, feature_id, enabled, revision, changed_by, changed_at)
select u.auth_user_id, f.feature_id, true, 1, u.auth_user_id, clock_timestamp()
from public.app_users u
cross join (values ('atlas'), ('atlas_transfer')) as f(feature_id)
where lower(trim(coalesce(u.role, ''))) in ('creator', 'owner')
  and u.auth_user_id is not null
on conflict (user_id, feature_id) do nothing;
