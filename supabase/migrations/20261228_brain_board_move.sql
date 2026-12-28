-- HELM 共同大腦派工看板（2026-12-28 備齊，未套用）：派工改專案看板樣五欄
-- （待接/進行/卡住/待拍板/已完成），拖卡移動同一張原生 taskflow.issue。
-- 前置：20261228_dispatch_unify.sql 已套（唯一卡、helm_brain_issue_json/workspace）。
-- 狀態對照：todo=原生 todo、doing=in_progress、blocked=in_progress+properties.status、
-- pending_decision=in_review、done=done。AI 仍不能直接 done（閘道未改）；
-- 只有艦長能拖卡移動，待拍板拖到已完成＝同意、拖回進行＝退回。

create or replace function public.helm_brain_move_v1(
  p_id uuid, p_status text, p_note text default '', p_revision integer default null)
 returns jsonb language plpgsql security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare w uuid; v_issue taskflow.issue; v_from text; v_decision text;
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if p_status not in ('todo','doing','blocked','pending_decision','done')
     or char_length(coalesce(p_note,'')) > 2000 then
    raise exception '移動內容不正確。' using errcode = '22023';
  end if;
  w := private.helm_brain_workspace(auth.uid());
  select private.helm_brain_issue_json(i)->>'status' into v_from
    from taskflow.issue i
   where i.id = p_id and i.workspace_id = w and i.properties ? 'helm_brain';
  if v_from is null or v_from = 'archived' then
    raise exception '找不到這張派工卡，請重新整理再試。' using errcode = 'P0002';
  end if;
  if v_from = p_status then
    select i.* into v_issue from taskflow.issue i where i.id = p_id;
    return private.helm_brain_issue_json(v_issue);
  end if;
  v_decision := case
    when v_from = 'pending_decision' and p_status = 'done' then '艦長同意'
    when v_from = 'pending_decision' and p_status = 'doing' then '艦長退回'
    when p_status = 'done' then '艦長直接完成'
    when v_from = 'done' then '艦長重新開啟'
    else null end;
  update taskflow.issue i
     set status = case p_status
           when 'todo' then 'todo'
           when 'pending_decision' then 'in_review'
           when 'done' then 'done'
           else 'in_progress' end,
         properties = jsonb_set(coalesce(i.properties,'{}'::jsonb), '{helm_brain}',
           coalesce(i.properties->'helm_brain','{}'::jsonb) || jsonb_build_object(
             'status', p_status,
             'decision', case when v_decision is null
                              then coalesce(i.properties->'helm_brain'->>'decision','')
                              else v_decision
                                   || case when coalesce(p_note,'') <> '' then '：' || p_note else '' end end,
             'updated_by', 'captain')),
         revision = i.revision + 1, updated_at = clock_timestamp()
   where i.id = p_id and i.workspace_id = w and i.properties ? 'helm_brain'
     and i.status <> 'cancelled'
     and (p_revision is null or i.revision = p_revision)
  returning i.* into v_issue;
  if v_issue.id is null then
    raise exception '這張卡已被更新，請重新整理再試。' using errcode = '40001';
  end if;
  insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
  values (auth.uid(), 'captain',
          case when v_from = 'pending_decision' and p_status = 'done' then 'decide_accept'
               when v_from = 'pending_decision' and p_status = 'doing' then 'decide_reject'
               else 'move' end,
          v_issue.properties->'helm_brain'->>'zone', v_issue.id,
          jsonb_build_object('number', v_issue.number, 'from', v_from, 'to', p_status,
                             'revision', v_issue.revision));
  return private.helm_brain_issue_json(v_issue);
end; $function$;

revoke all on function public.helm_brain_move_v1(uuid, text, text, integer) from anon;
grant execute on function public.helm_brain_move_v1(uuid, text, text, integer) to authenticated;

-- 清單改版：派工看板要「已完成」欄，dispatch 含 done（最近 30 張，避免無限長）；
-- 其餘與派卡統一版相同（entries 非任務、agents 照舊）。
create or replace function public.helm_brain_list_v1(p_zone text default 'common')
 returns jsonb language plpgsql stable security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare w uuid;
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if coalesce(p_zone,'common') not in ('common','work','life','creative','code','family') then
    raise exception '分區不正確。' using errcode = '22023';
  end if;
  w := private.helm_brain_workspace(auth.uid());
  return jsonb_build_object(
    'entries', coalesce((select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = auth.uid() and e.zone = coalesce(p_zone,'common')
        and e.kind <> 'task' and e.status <> 'archived'), '[]'::jsonb),
    'dispatch', coalesce((select jsonb_agg(private.helm_brain_issue_json(x) order by
        case private.helm_brain_issue_json(x)->>'status'
          when 'pending_decision' then 0 when 'blocked' then 1 when 'doing' then 2
          when 'todo' then 3 else 4 end,
        x.updated_at desc)
      from (
        select i.* from taskflow.issue i
         where i.workspace_id = w and i.properties ? 'helm_brain'
           and private.helm_brain_issue_json(i)->>'status'
               in ('todo','doing','blocked','pending_decision')
        union all
        select d.* from (
          select i.* from taskflow.issue i
           where i.workspace_id = w and i.properties ? 'helm_brain'
             and i.status = 'done'
           order by i.updated_at desc limit 30) d
      ) x), '[]'::jsonb),
    'agents', coalesce((select jsonb_agg(jsonb_build_object(
        'agent', a.agent, 'zones', a.zones, 'enabled', a.enabled, 'last_seen_at', a.last_seen_at)
        order by a.created_at desc)
      from private.helm_brain_agent_v1 a where a.owner_id = auth.uid()), '[]'::jsonb));
end; $function$;
