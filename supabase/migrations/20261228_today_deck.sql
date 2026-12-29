-- HELM 今日甲板（2026-12-28 備齊，未套用）：不新增第 10 箱，左欄最上 extra 入口。
-- 一眼看今天：打卡／工時／逾期／待驗收／公司還欠多少／待拍板，全部讀原 9 箱與共同大腦，
-- 不另存一份。功能開關 today 預設開（艦長可在艦長大小事逐人關閉）；
-- 聚合 RPC 逐區查來源開關，關掉的區回 null 不回資料（原則第 5 條，伺服器端擋）。
-- 搜尋找任務／同舟／大腦條目（千帆廠商在試算表，仍在千帆名錄搜尋，不在此複製一份）。
-- 快速新增只開原生任務卡一張（不加 helm_box，不污染舵台輿圖百分比）。

-- 1) 功能清單加 today（sort 15，整份重建慣例；預設開，不進預設關排除清單）
create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql immutable set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11),('sailor','小水手','sailor',12),('skyeyes','光明之眼','skyeyes',13),('brain','共同大腦','brain',14),('today','今日甲板','today',15)) as c(feature_id,label,icon,sort); $function$;

-- 2) 今日聚合：每區先查來源開關，關閉回 null；資料只讀本人（workspace 私人空間）。
create or replace function public.helm_today_v1(p_date date default null)
 returns jsonb language plpgsql stable security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_date date := coalesce(p_date, (clock_timestamp() at time zone 'Asia/Taipei')::date);
  w uuid;
  v_punch jsonb; v_hours jsonb; v_overdue jsonb; v_review jsonb; v_owed jsonb; v_pending jsonb;
begin
  if v_uid is null or not private.helm_feature_allowed(v_uid, 'today') then
    raise exception '今日甲板尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  select m.workspace_id into w from taskflow.member m
   where m.user_id = v_uid and m.role = 'owner' limit 1;

  if private.helm_feature_allowed(v_uid, 'worklog') then
    select jsonb_build_object('morning_at', p.morning_at) into v_punch
      from public.helm_ecp_punch_days p
     where p.user_uuid = v_uid and p.work_date = v_date;
    v_punch := coalesce(v_punch, jsonb_build_object('morning_at', null));
    select jsonb_build_object(
             'total', coalesce(sum(e.hours), 0),
             'entries', count(*))
      into v_hours
      from public.work_entries e
     where e.user_uuid = v_uid and e.work_date = v_date and e.deleted_at is null;
  end if;

  if w is not null and private.helm_feature_allowed(v_uid, 'projects')
     and private.helm_feature_allowed(v_uid, 'board') then
    select jsonb_build_object(
             'count', count(*),
             'items', coalesce((select jsonb_agg(x order by x.due_date, x.number) from (
                        select i.id, i.number, i.title, i.due_date, i.status
                          from taskflow.issue i
                         where i.workspace_id = w and i.triage_state is null
                           and i.due_date is not null and i.due_date < v_date
                           and i.status not in ('done','cancelled')
                         order by i.due_date, i.number limit 20) x), '[]'::jsonb))
      into v_overdue
      from taskflow.issue i
     where i.workspace_id = w and i.triage_state is null
       and i.due_date is not null and i.due_date < v_date
       and i.status not in ('done','cancelled');
    select jsonb_build_object(
             'count', count(*),
             'items', coalesce((select jsonb_agg(x order by x.number) from (
                        select i.id, i.number, i.title, i.due_date, i.status
                          from taskflow.issue i
                         where i.workspace_id = w and i.triage_state is null
                           and i.status = 'in_review'
                           and not (i.properties ? 'helm_brain')
                         order by i.number limit 20) x), '[]'::jsonb))
      into v_review
      from taskflow.issue i
     where i.workspace_id = w and i.triage_state is null and i.status = 'in_review'
       and not (i.properties ? 'helm_brain');
  end if;

  if w is not null and private.helm_feature_allowed(v_uid, 'investment') then
    select jsonb_build_object(
             'total', coalesce(sum(greatest(e.amount - coalesce(e.received_amount,0), 0)), 0),
             'count', count(*) filter (where e.amount - coalesce(e.received_amount,0) > 0),
             'items', coalesce((select jsonb_agg(x order by x.number desc) from (
                        select i.id, i.number, i.title,
                               sum(greatest(e2.amount - coalesce(e2.received_amount,0), 0)) as owed
                          from taskflow.issue i
                          join public.issue_amount_entries e2 on e2.issue_id = i.id
                           and (e2.created_by = v_uid or i.creator_id = v_uid
                                or i.assignee_id = v_uid or e2.created_by is null)
                           and e2.amount_kind in ('應收','代墊')
                         where i.workspace_id = w and i.triage_state is null
                         group by i.id, i.number, i.title
                        having sum(greatest(e2.amount - coalesce(e2.received_amount,0), 0)) > 0
                         order by i.number desc limit 20) x), '[]'::jsonb))
      into v_owed
      from taskflow.issue i
      join public.issue_amount_entries e on e.issue_id = i.id
       and (e.created_by = v_uid or i.creator_id = v_uid
            or i.assignee_id = v_uid or e.created_by is null)
       and e.amount_kind in ('應收','代墊')
     where i.workspace_id = w and i.triage_state is null;
  end if;

  if private.helm_feature_allowed(v_uid, 'brain') then
    select jsonb_build_object(
             'count', (select count(*) from taskflow.issue i
                        where i.workspace_id = w and i.triage_state is null
                          and i.status = 'in_review'
                          and i.properties ? 'helm_brain')
                    + (select count(*) from private.helm_brain_entry_v1 e
                        where e.owner_id = v_uid and e.status = 'pending_decision'),
             'items', coalesce((select jsonb_agg(x order by x.number) from (
                        select i.id, i.number, i.title,
                               i.properties->'helm_brain'->>'agent' as assignee
                          from taskflow.issue i
                         where i.workspace_id = w and i.triage_state is null
                           and i.status = 'in_review' and i.properties ? 'helm_brain'
                         order by i.number limit 20) x), '[]'::jsonb))
      into v_pending;
  end if;

  return jsonb_build_object(
    'date', v_date, 'punch', v_punch, 'hours', v_hours,
    'overdue', v_overdue, 'review', v_review, 'owed', v_owed, 'pending', v_pending);
end; $function$;

-- 3) 全站搜尋：任務（專案開關）／同舟（同舟開關）／大腦條目（大腦開關，只讀本人）。
create or replace function public.helm_today_search_v1(p_q text)
 returns jsonb language plpgsql stable security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_q text := btrim(coalesce(p_q, ''));
  w uuid; v_tasks jsonb := '[]'::jsonb; v_people jsonb := '[]'::jsonb; v_brain jsonb := '[]'::jsonb;
begin
  if v_uid is null or not private.helm_feature_allowed(v_uid, 'today') then
    raise exception '今日甲板尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if char_length(v_q) < 1 or char_length(v_q) > 60 then
    return jsonb_build_object('tasks', v_tasks, 'people', v_people, 'brain', v_brain);
  end if;
  select m.workspace_id into w from taskflow.member m
   where m.user_id = v_uid and m.role = 'owner' limit 1;
  if w is not null and private.helm_feature_allowed(v_uid, 'projects')
     and private.helm_feature_allowed(v_uid, 'board') then
    select coalesce(jsonb_agg(x order by x.number desc), '[]'::jsonb) into v_tasks from (
      select i.id, i.number, i.title, i.status,
             case i.status when 'backlog' then '待辦' when 'todo' then '未開始'
                  when 'in_progress' then '進行中' when 'blocked' then '阻礙'
                  when 'in_review' then '驗收中' when 'done' then '已完成'
                  when 'cancelled' then '已取消' else i.status end as status_label
        from taskflow.issue i
       where i.workspace_id = w and i.triage_state is null
         and (i.title ilike '%' || v_q || '%' or i.number::text = v_q)
       order by i.number desc limit 8) x;
  end if;
  if private.helm_feature_allowed(v_uid, 'directory') then
    select coalesce(jsonb_agg(x order by x.name), '[]'::jsonb) into v_people from (
      select d.name, d.department, d.phone, d.title
        from public.helm_directory_entries d
       where d.active is not false
         and (d.name ilike '%' || v_q || '%' or d.department ilike '%' || v_q || '%'
              or d.phone ilike '%' || v_q || '%')
       order by d.name limit 8) x;
  end if;
  if private.helm_feature_allowed(v_uid, 'brain') then
    select coalesce(jsonb_agg(x order by x.updated_at desc), '[]'::jsonb) into v_brain from (
      select e.id, e.title, e.zone, e.kind, e.status, e.updated_at,
             case e.zone when 'common' then '共同' when 'work' then '工作'
                  when 'life' then '生活' when 'creative' then '創意'
                  when 'code' then '編程' when 'family' then '家人' else e.zone end as zone_label
        from private.helm_brain_entry_v1 e
       where e.owner_id = v_uid and e.status <> 'archived'
         and (e.title ilike '%' || v_q || '%' or e.body ilike '%' || v_q || '%')
       order by e.updated_at desc limit 8) x;
  end if;
  return jsonb_build_object('tasks', v_tasks, 'people', v_people, 'brain', v_brain);
end; $function$;

-- 4) 快速新增：開原生任務卡一張（舵台輿圖專案、未開始；不加 helm_box 不計百分比）。
create or replace function public.helm_today_quick_task_v1(p_title text)
 returns jsonb language plpgsql security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  w uuid; v_proj uuid; v_num int; v_issue taskflow.issue;
begin
  if v_uid is null or not private.helm_feature_allowed(v_uid, 'today')
     or not private.helm_feature_allowed(v_uid, 'projects')
     or not private.helm_feature_allowed(v_uid, 'board') then
    raise exception '快速新增尚未開啟，請確認今日甲板與專案功能已開啟。' using errcode = '42501';
  end if;
  if char_length(v_title) not between 1 and 120 then
    raise exception '任務標題請填 1 到 120 字。' using errcode = '22023';
  end if;
  select m.workspace_id into w from taskflow.member m
   where m.user_id = v_uid and m.role = 'owner' limit 1;
  if w is null then
    raise exception '找不到你的原生看板空間，請先確認專案看板可正常開啟。' using errcode = '42501';
  end if;
  select id into v_proj from taskflow.project
   where workspace_id = w and title = '舵台輿圖' limit 1;
  if v_proj is null then
    select id into v_proj from taskflow.project where workspace_id = w order by created_at limit 1;
  end if;
  update taskflow.workspace set issue_counter = issue_counter + 1
   where id = w returning issue_counter into v_num;
  insert into taskflow.issue
    (workspace_id, project_id, title, description, status, priority,
     creator_type, creator_id, number, position, properties)
  values (w, v_proj, v_title, '', 'todo', 'none',
     'member', v_uid, v_num, v_num, jsonb_build_object('helm_today', jsonb_build_object('quick', true)))
  returning * into v_issue;
  return jsonb_build_object('id', v_issue.id, 'number', v_issue.number, 'title', v_issue.title);
end; $function$;

revoke all on function public.helm_today_v1(date) from public, anon;
revoke all on function public.helm_today_search_v1(text) from public, anon;
revoke all on function public.helm_today_quick_task_v1(text) from public, anon;
grant execute on function public.helm_today_v1(date) to authenticated;
grant execute on function public.helm_today_search_v1(text) to authenticated;
grant execute on function public.helm_today_quick_task_v1(text) to authenticated;

-- 驗證（套用後唯讀查）：
-- select * from private.helm_feature_catalog_v1() order by sort;  -- 應 15 列含 today
-- 無登入直呼 helm_today_v1 應 42501；關 today 後登入呼叫應 42501。
