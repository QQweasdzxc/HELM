-- 空橋+大副整盒(2026-12-21):大副接功能開關 mate(歸靠港與船員管理,預設開,
-- 司庫 month_close 維持唯一預設關);空橋目錄標籤 捷徑->空橋(照畫面叫法)。
-- 大副讀任務改專用 RPC 查 helm_feature_allowed_v1('mate'),同一套沒有例外。

create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql
 immutable
 set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11)) as c(feature_id,label,icon,sort); $function$;

-- security invoker:board_tasks 既有 RLS 照常套用(只讀得到自己可見的),不擴大範圍;
-- 進門先查 mate 開關,關閉直接拒絕。
create or replace function public.helm_mate_tasks_v1()
 returns jsonb
 language plpgsql
 security invoker
 set search_path to 'pg_catalog', 'public'
as $function$
begin
  if auth.uid() is null or public.helm_feature_allowed_v1('mate') is not true then
    raise exception 'FEATURE_DISABLED: mate' using errcode='42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'title', t.title, 'status', t.status, 'priority', t.priority,
      'due_date', t.due_date, 'updated_at', t.updated_at) order by t.updated_at desc)
    from (
      select title, status, priority, due_date, updated_at
      from public.board_tasks
      where archived_at is null
      order by updated_at desc
      limit 250
    ) t
  ), '[]'::jsonb);
end $function$;

revoke execute on function public.helm_mate_tasks_v1() from anon;
grant execute on function public.helm_mate_tasks_v1() to authenticated;
