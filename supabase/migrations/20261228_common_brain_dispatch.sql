-- HELM 共同大腦派工層（2026-12-28）：開卡派 GPT/Codex/Gemini、接卡、回報、交成果、待拍板。
-- 沿用 helm_brain_entry_v1 同一張卡（kind='task'），不另存一份。
-- 權限三層不變：家人區任何 AI 硬擋；AI 只能動派給自己的卡；交成果先進待拍板，
-- 艦長同意才 done、退回回 doing；帳密金鑰不進大腦。brain 開關關閉全擋（原則第 5 條）。

alter table private.helm_brain_entry_v1
  add column if not exists progress text not null default '' check (char_length(progress) <= 8000),
  add column if not exists result text not null default '' check (char_length(result) <= 8000),
  add column if not exists decision text not null default '' check (char_length(decision) <= 2000),
  add column if not exists claimed_at timestamptz;

-- 艦長派工：只能派給 zhuge/gpt/codex/gemini；派給 AI 的卡不可放家人區，
-- 且分區必須在該 AI 允許範圍（GPT 生活/創意、Codex/Gemini 編程，共同/工作皆可）。
create or replace function public.helm_brain_dispatch_v1(p_entry jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare v_assignee text := p_entry->>'assignee'; v_zone text := p_entry->>'zone'; v_allowed text[];
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if v_assignee not in ('zhuge','gpt','codex','gemini')
     or char_length(coalesce(p_entry->>'title','')) not between 1 and 120
     or char_length(coalesce(p_entry->>'body','')) > 8000 then
    raise exception '派工內容不正確，請檢查標題與負責 AI。' using errcode = '22023';
  end if;
  v_allowed := case v_assignee
    when 'gpt' then array['common','work','life','creative']
    when 'codex' then array['common','work','code']
    when 'gemini' then array['common','work','code']
    else array['common','work','life','creative','code','family'] end;
  if v_zone is null or not (v_zone = any(v_allowed)) then
    raise exception '這個 AI 不能進這一區，家人區只給諸葛亮。' using errcode = '42501';
  end if;
  return private.helm_brain_upsert(auth.uid(), 'captain',
    jsonb_build_object('zone', v_zone, 'kind', 'task', 'title', p_entry->>'title',
      'body', coalesce(p_entry->>'body',''), 'status', 'todo', 'assignee', v_assignee));
end; $function$;

-- 艦長拍板：只處理待拍板卡；accept→done、reject→doing（退回重做），決定與備註留在卡上。
create or replace function public.helm_brain_decide_v1(p_id uuid, p_decision text, p_note text, p_revision integer)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare v_row private.helm_brain_entry_v1;
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if p_decision not in ('accept','reject') or char_length(coalesce(p_note,'')) > 2000 then
    raise exception '拍板內容不正確。' using errcode = '22023';
  end if;
  update private.helm_brain_entry_v1 e
     set status = case when p_decision = 'accept' then 'done' else 'doing' end,
         decision = (case when p_decision = 'accept' then '艦長同意' else '艦長退回' end)
                    || case when coalesce(p_note,'') <> '' then '：' || p_note else '' end,
         revision = e.revision + 1, updated_by = 'captain', updated_at = clock_timestamp()
   where e.id = p_id and e.owner_id = auth.uid() and e.kind = 'task'
     and e.status = 'pending_decision' and (p_revision is null or e.revision = p_revision)
  returning * into v_row;
  if v_row.id is null then
    raise exception '這張卡不是待拍板，或已被更新，請重新整理再試。' using errcode = '40001';
  end if;
  insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
  values (auth.uid(), 'captain', 'decide_' || p_decision, v_row.zone, v_row.id,
          jsonb_build_object('status', v_row.status, 'revision', v_row.revision));
  return to_jsonb(v_row);
end; $function$;

-- 清單加派工總覽：跨區任務卡（待接/進行/卡住/待拍板），艦長一眼看誰在做什麼。
create or replace function public.helm_brain_list_v1(p_zone text default 'common')
 returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','private','public'
as $function$
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if coalesce(p_zone,'common') not in ('common','work','life','creative','code','family') then
    raise exception '分區不正確。' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'entries', coalesce((select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = auth.uid() and e.zone = coalesce(p_zone,'common') and e.status <> 'archived'), '[]'::jsonb),
    'dispatch', coalesce((select jsonb_agg(to_jsonb(e) order by
        case e.status when 'pending_decision' then 0 when 'blocked' then 1 when 'doing' then 2 else 3 end,
        e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = auth.uid() and e.kind = 'task'
        and e.status in ('todo','doing','blocked','pending_decision')), '[]'::jsonb),
    'agents', coalesce((select jsonb_agg(jsonb_build_object(
        'agent', a.agent, 'zones', a.zones, 'enabled', a.enabled, 'last_seen_at', a.last_seen_at)
        order by a.created_at desc)
      from private.helm_brain_agent_v1 a where a.owner_id = auth.uid()), '[]'::jsonb));
end; $function$;

-- AI 閘道加派工動作：inbox（我的卡）/claim（接卡）/report（回報）/deliver（交成果→待拍板）/ask（請拍板）。
-- 硬擋：家人區、越區、不是派給自己的卡、直接標 done；upsert 不可改派、不可動別人的任務卡。
create or replace function public.helm_brain_agent_call_v1(p_key_hash text, p_action text, p_payload jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare a private.helm_brain_agent_v1; v_zone text := coalesce(p_payload->>'zone','common');
        v_row private.helm_brain_entry_v1; v_id uuid := nullif(p_payload->>'id','')::uuid;
        v_rev int := nullif(p_payload->>'revision','')::int;
begin
  select * into a from private.helm_brain_agent_v1
   where key_hash = p_key_hash and enabled and revoked_at is null;
  if a.id is null then raise exception '鑰匙不正確或已停用。' using errcode = '42501'; end if;
  if not private.helm_feature_allowed(a.owner_id, 'brain') then
    raise exception '共同大腦尚未開啟。' using errcode = '42501';
  end if;
  update private.helm_brain_agent_v1 set last_seen_at = clock_timestamp() where id = a.id;
  if p_action = 'heartbeat' then
    return jsonb_build_object('ok', true, 'agent', a.agent, 'zones', a.zones);
  end if;
  if p_action = 'inbox' then
    insert into private.helm_brain_event_v1(owner_id, actor, action)
    values (a.owner_id, a.agent, 'inbox');
    return jsonb_build_object('agent', a.agent, 'tasks', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = a.owner_id and e.kind = 'task' and e.assignee = a.agent
        and e.zone = any(a.zones) and e.zone <> 'family'
        and e.status in ('todo','doing','blocked','pending_decision')), '[]'::jsonb));
  end if;
  if v_zone = 'family' or not (v_zone = any(a.zones)) then
    raise exception '這個 AI 不能進這一區。' using errcode = '42501';
  end if;
  if p_action in ('claim','report','deliver','ask') then
    if v_id is null then raise exception '缺少任務卡編號。' using errcode = '22023'; end if;
    if char_length(coalesce(p_payload->>'progress','')) > 8000
       or char_length(coalesce(p_payload->>'result','')) > 8000 then
      raise exception '回報內容太長，請精簡後再送。' using errcode = '22023';
    end if;
    update private.helm_brain_entry_v1 e
       set status = case p_action
             when 'claim' then 'doing'
             when 'report' then case when p_payload->>'blocked' = 'true' then 'blocked' else 'doing' end
             else 'pending_decision' end,
           progress = case when coalesce(p_payload->>'progress','') <> '' then p_payload->>'progress' else e.progress end,
           result = case when p_action = 'deliver' then coalesce(p_payload->>'result','') else e.result end,
           claimed_at = case when p_action = 'claim' then clock_timestamp() else e.claimed_at end,
           revision = e.revision + 1, updated_by = a.agent, updated_at = clock_timestamp()
     where e.id = v_id and e.owner_id = a.owner_id and e.kind = 'task'
       and e.assignee = a.agent and e.zone = v_zone and e.zone <> 'family'
       and (v_rev is null or e.revision = v_rev)
       and case p_action
             when 'claim' then e.status = 'todo'
             when 'report' then e.status in ('doing','blocked')
             when 'deliver' then e.status in ('doing','blocked')
             else e.status in ('todo','doing','blocked') end
    returning * into v_row;
    if v_row.id is null then
      raise exception '這張卡不是派給你的、狀態不對，或已被更新，請重新讀取再試。' using errcode = '40001';
    end if;
    insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
    values (a.owner_id, a.agent, p_action, v_row.zone, v_row.id,
            jsonb_build_object('status', v_row.status, 'revision', v_row.revision));
    return to_jsonb(v_row);
  end if;
  if p_action = 'read' then
    insert into private.helm_brain_event_v1(owner_id, actor, action, zone)
    values (a.owner_id, a.agent, 'read', v_zone);
    return jsonb_build_object('agent', a.agent, 'zone', v_zone, 'entries', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = a.owner_id and e.zone = v_zone and e.status <> 'archived'), '[]'::jsonb));
  elsif p_action = 'upsert' then
    if coalesce(p_payload->>'status','todo') = 'done' then
      raise exception 'AI 不能直接標完成，請用 deliver 交成果等艦長拍板。' using errcode = '42501';
    end if;
    if v_id is not null and exists (
      select 1 from private.helm_brain_entry_v1 e
       where e.id = v_id and e.owner_id = a.owner_id
         and (e.zone = 'family' or (e.kind = 'task' and e.assignee is distinct from a.agent))) then
      raise exception '這張卡不是派給你的，不能修改。' using errcode = '42501';
    end if;
    if coalesce(p_payload->>'assignee', a.agent) <> a.agent then
      raise exception 'AI 不能改派給別人。' using errcode = '42501';
    end if;
    return private.helm_brain_upsert(a.owner_id, a.agent,
      p_payload || jsonb_build_object('assignee', a.agent));
  end if;
  raise exception '操作不正確。' using errcode = '22023';
end; $function$;

revoke all on function public.helm_brain_dispatch_v1(jsonb) from anon;
revoke all on function public.helm_brain_decide_v1(uuid, text, text, integer) from anon;
grant execute on function public.helm_brain_dispatch_v1(jsonb) to authenticated;
grant execute on function public.helm_brain_decide_v1(uuid, text, text, integer) to authenticated;
