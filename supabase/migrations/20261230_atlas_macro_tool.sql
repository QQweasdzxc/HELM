-- HELM 山海圖閣・調任單Plus 軌道一（2026-12-30）：空白巨集範本私有雲端存放。
-- 使用者 v8 巨集工具清個人資料後的空白範本（.xlsm，含真 vbaProject 與 Logo），
-- 只存 private 私有表 private.helm_atlas_template_v1（id='macro_tool_v8'，
-- payload = {version, filename, base64}）；repo 為公開，範本內容不進 repo、
-- 不放公開靜態路徑，seed 只走雲端（不在本 migration 內）。
-- RPC 同時驗兩層開關 atlas＋atlas_transfer 才給（原則第 5 條，伺服器端擋），
-- 未開／未登入回 42501。薪資個資不進雲端：範本已清個人資料列。

create table if not exists private.helm_atlas_template_v1 (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);
revoke all on private.helm_atlas_template_v1 from public, anon, authenticated;

create or replace function public.helm_atlas_macro_tool()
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
  select payload into v_payload from private.helm_atlas_template_v1 where id = 'macro_tool_v8';
  if v_payload is null then
    raise exception '巨集範本尚未備齊' using errcode = 'P0002';
  end if;
  return v_payload;
end;
$function$;
revoke all on function public.helm_atlas_macro_tool() from public, anon;
grant execute on function public.helm_atlas_macro_tool() to authenticated;
