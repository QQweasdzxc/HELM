-- HELM 舵台輿圖百分比修復（2026-12-29 備齊，未套用、勿假登記）：
-- 百分比改讀資料來源，不讀看板 DOM。舊版 helm-sitemap v18 只讀 DOM，
-- 已完成欄被顯示設定隱藏（建卡前空欄藏、12/28 塞入 done 卡未取消隱藏）時
-- DOM 沒有 done 卡，算出 0/2、千帆無卡，與 DB 真值不符。
-- 本 RPC 只回統計數字（不回卡片標題）：各箱 helm_box × status 筆數 +
-- 舵台輿圖專案各 status 總筆數（供前端自動恢復有卡的隱藏欄）。
-- Gate：登入 + 登艦核准 + board + projects（同一套、沒有例外）；
-- 只讀自己 workspace（taskflow_gate.current_workspace，艦長/成員皆然）
-- 的舵台輿圖專案，其他專案/別人的 workspace 一律擋。

create or replace function public.helm_sitemap_stats_v1(p_project_id uuid default null)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'pg_catalog', 'public', 'taskflow'
as $function$
declare
  w uuid;
  v_proj uuid;
  v_title text;
  v_boxes jsonb;
  v_counts jsonb;
begin
  if auth.uid() is null or public.is_app_access_approved() is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode = '42501';
  end if;
  if public.helm_feature_allowed_v1('board') is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode = '42501';
  end if;
  if public.helm_feature_allowed_v1('projects') is not true then
    raise exception 'FEATURE_DISABLED: projects' using errcode = '42501';
  end if;
  perform tf_owner_issue_create_20261126_v1.gate();
  w := taskflow_gate.current_workspace();
  if w is null then
    raise exception '找不到你的原生看板空間，請先確認專案看板可正常開啟。' using errcode = '42501';
  end if;

  if p_project_id is not null then
    select p.id, p.title into v_proj, v_title
      from taskflow.project p
     where p.id = p_project_id and p.workspace_id = w
       and p.title in ('舵台輿圖', 'Ai Board');
  else
    select p.id, p.title into v_proj, v_title
      from taskflow.project p
     where p.workspace_id = w and p.title in ('舵台輿圖', 'Ai Board')
     order by p.created_at
     limit 1;
  end if;
  if v_proj is null then
    raise exception '找不到舵台輿圖專案，完成度先不顯示。' using errcode = '42501';
  end if;

  select coalesce(jsonb_object_agg(box, jsonb_build_object('by_status', by_status)), '{}'::jsonb) into v_boxes
    from (
      select box, jsonb_object_agg(status, n) as by_status
        from (
          select properties->>'helm_box' as box, status, count(*) as n
            from taskflow.issue
           where workspace_id = w and project_id = v_proj and triage_state is null
             and properties->>'helm_box' in
               ('專案','同舟名錄','航行日誌','千帆名錄','海門望潮','天眼鑑庫','司庫總賬','空橋','靠港與船員')
           group by properties->>'helm_box', status
        ) i
       group by box
    ) b;

  select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) into v_counts
    from (
      select status, count(*) as n
        from taskflow.issue
       where workspace_id = w and project_id = v_proj and triage_state is null
       group by status
    ) c;

  return jsonb_build_object(
    'project_id', v_proj,
    'project_title', v_title,
    'boxes', v_boxes,
    'status_counts', v_counts);
end;
$function$;

revoke all on function public.helm_sitemap_stats_v1(uuid) from public, anon;
grant execute on function public.helm_sitemap_stats_v1(uuid) to authenticated;

-- 驗證（套用後唯讀查，艦長登入身分）：
-- select public.helm_sitemap_stats_v1(null);
--   應回 9 箱 boxes 與 status_counts；2026-12-29 DB 真值對照：
--   專案 22/24、同舟 13/14、航行 28/30、千帆 11/11、海門 11/13、
--   天眼 9/13、司庫 8/10、空橋 9/10、靠港 19/20（done 130、in_review 13、todo 2）。
-- 無登入直呼應 42501；關 board 或 projects 後登入呼叫應 42501；
-- 傳其他專案 id 應 42501（只讀自己 workspace 的舵台輿圖專案）。
