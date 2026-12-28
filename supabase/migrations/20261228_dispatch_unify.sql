-- HELM 派卡統一（2026-12-28 備齊，未套用）：原生小杜 taskflow.issue 是唯一任務卡。
-- 共同大腦不再建 kind='task' 條目；只保留分區/權限、AI 鑰匙、事件紀錄與非任務條目
-- （目標/決策/想法/筆記/進度）。派工資訊掛在同一張原生卡 properties.helm_brain，
-- 原生看板與共同大腦派工看板看的是同一張卡，不另存一份。
-- 查證（2026-12-28 唯讀）：brain entry 0 筆，無舊派工卡要搬；原生 issue 有
-- assignee_type/assignee_id 派卡欄位，每位使用者一個私人 workspace（member 1 人），
-- 家人/生活區卡不會被其他艦員看到。brain 開關關閉全擋（原則第 5 條）；
-- 原生看板本身照 board 開關，關 brain 不刪卡、不擋原生派卡給人。

-- 原生卡 -> 派工看板正規化 JSON。狀態以原生卡為準（艦長在原生看板拖卡即生效），
-- blocked/pending_decision 原生無對應欄時由 properties.helm_brain.status 補。
create or replace function private.helm_brain_issue_json(i taskflow.issue)
 returns jsonb language sql stable set search_path to 'pg_catalog','private','public'
as $function$
  select jsonb_build_object(
    'id', i.id, 'number', i.number, 'project_id', i.project_id,
    'kind', 'task', 'title', i.title, 'body', coalesce(i.description,''),
    'zone', i.properties->'helm_brain'->>'zone',
    'assignee', i.properties->'helm_brain'->>'agent',
    'status', case
      when i.status = 'done' then 'done'
      when i.status = 'cancelled' then 'archived'
      when i.status = 'in_review' then 'pending_decision'
      when i.status = 'blocked' then 'blocked'
      when i.status in ('todo','backlog') then 'todo'
      when i.status = 'in_progress'
        then case when i.properties->'helm_brain'->>'status' = 'blocked' then 'blocked' else 'doing' end
      else coalesce(i.properties->'helm_brain'->>'status','doing') end,
    'progress', coalesce(i.properties->'helm_brain'->>'progress',''),
    'result', coalesce(i.properties->'helm_brain'->>'result',''),
    'decision', coalesce(i.properties->'helm_brain'->>'decision',''),
    'claimed_at', i.properties->'helm_brain'->'claimed_at',
    'revision', i.revision, 'updated_at', i.updated_at,
    'updated_by', coalesce(i.properties->'helm_brain'->>'updated_by','captain'));
$function$;

-- 艦長 workspace（原生派卡的私人空間）：member 恰 1 人且 owner，與 helm_task_assign_v1 同門檻。
create or replace function private.helm_brain_workspace(p_owner uuid)
 returns uuid language plpgsql stable security definer
 set search_path to 'pg_catalog','private','public','taskflow'
as $function$
declare w uuid; n int;
begin
  select count(*), (array_agg(m.workspace_id))[1] into n, w
    from taskflow.member m where m.user_id = p_owner and m.role = 'owner';
  if n is distinct from 1 then
    raise exception '找不到你的原生看板空間，請先確認專案看板可正常開啟。' using errcode = '42501';
  end if;
  return w;
end; $function$;

-- 開卡派工（統一版）：有 issue_number 就派到現有原生卡（不新建），沒有才在舵台輿圖
-- 專案建一張原生卡。分區照分工擋、家人區只給諸葛亮，與派工層定案相同。
-- 原生 assignee 對照（2026-12-28 艦長裁決）：gpt->GPT、gemini->GEM-01、
-- codex->CO-01、zhuge->諸葛亮（本 migration 建原生 agent，見檔尾）。
create or replace function public.helm_brain_dispatch_v1(p_entry jsonb)
 returns jsonb language plpgsql security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare
  v_assignee text := p_entry->>'assignee'; v_zone text := p_entry->>'zone';
  v_allowed text[]; w uuid; v_issue taskflow.issue; v_num int; v_proj uuid; v_agent uuid;
  v_brain jsonb;
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if v_assignee not in ('zhuge','gpt','codex','gemini')
     or char_length(coalesce(p_entry->>'body','')) > 8000
     or (nullif(p_entry->>'issue_number','') is null
         and char_length(coalesce(p_entry->>'title','')) not between 1 and 120) then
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
  w := private.helm_brain_workspace(auth.uid());
  select id into v_agent from taskflow.agent
   where workspace_id = w and archived_at is null
     and name = case v_assignee when 'gpt' then 'GPT' when 'gemini' then 'GEM-01' when 'codex' then 'CO-01' when 'zhuge' then '諸葛亮' end
   limit 1;
  v_brain := jsonb_build_object('zone', v_zone, 'agent', v_assignee, 'status', 'todo',
    'progress', '', 'result', '', 'decision', '', 'updated_by', 'captain');
  if nullif(p_entry->>'issue_number','') is not null then
    update taskflow.issue i
       set properties = coalesce(i.properties,'{}'::jsonb) || jsonb_build_object('helm_brain', v_brain),
           assignee_type = case when v_agent is null then i.assignee_type else 'agent' end,
           assignee_id = coalesce(v_agent, i.assignee_id),
           description = case when coalesce(p_entry->>'body','') <> ''
                              then coalesce(i.description,'') ||
                                   case when coalesce(i.description,'') = '' then '' else E'\n' end ||
                                   '派工說明：' || (p_entry->>'body')
                              else i.description end,
           revision = i.revision + 1, updated_at = clock_timestamp()
     where i.workspace_id = w and i.number = (p_entry->>'issue_number')::int
       and i.status not in ('done','cancelled')
    returning i.* into v_issue;
    if v_issue.id is null then
      raise exception '找不到這張現有卡，或它已完成/取消，請檢查 TQ 編號。' using errcode = 'P0002';
    end if;
  else
    select id into v_proj from taskflow.project
     where workspace_id = w and title = '舵台輿圖' limit 1;
    if v_proj is null then
      select id into v_proj from taskflow.project where workspace_id = w order by created_at limit 1;
    end if;
    update taskflow.workspace set issue_counter = issue_counter + 1
     where id = w returning issue_counter into v_num;
    insert into taskflow.issue
      (workspace_id, project_id, title, description, status, priority,
       creator_type, creator_id, assignee_type, assignee_id, number, position, properties)
    values (w, v_proj, p_entry->>'title', coalesce(p_entry->>'body',''), 'todo', 'none',
       'member', auth.uid(),
       case when v_agent is null then null else 'agent' end, v_agent,
       v_num, v_num, jsonb_build_object('helm_brain', v_brain))
    returning * into v_issue;
  end if;
  insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
  values (auth.uid(), 'captain', 'dispatch', v_zone, v_issue.id,
          jsonb_build_object('number', v_issue.number, 'assignee', v_assignee));
  return private.helm_brain_issue_json(v_issue);
end; $function$;

-- 艦長拍板（統一版）：待拍板 = 原生 in_review；同意 -> done，退回 -> in_progress。
create or replace function public.helm_brain_decide_v1(p_id uuid, p_decision text, p_note text, p_revision integer)
 returns jsonb language plpgsql security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare w uuid; v_issue taskflow.issue;
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if p_decision not in ('accept','reject') or char_length(coalesce(p_note,'')) > 2000 then
    raise exception '拍板內容不正確。' using errcode = '22023';
  end if;
  w := private.helm_brain_workspace(auth.uid());
  update taskflow.issue i
     set status = case when p_decision = 'accept' then 'done' else 'in_progress' end,
         properties = jsonb_set(coalesce(i.properties,'{}'::jsonb), '{helm_brain}',
           coalesce(i.properties->'helm_brain','{}'::jsonb) || jsonb_build_object(
             'status', case when p_decision = 'accept' then 'done' else 'doing' end,
             'decision', (case when p_decision = 'accept' then '艦長同意' else '艦長退回' end)
                         || case when coalesce(p_note,'') <> '' then '：' || p_note else '' end,
             'updated_by', 'captain')),
         revision = i.revision + 1, updated_at = clock_timestamp()
   where i.id = p_id and i.workspace_id = w and i.properties ? 'helm_brain'
     and i.status = 'in_review'
     and (p_revision is null or i.revision = p_revision)
  returning i.* into v_issue;
  if v_issue.id is null then
    raise exception '這張卡不是待拍板，或已被更新，請重新整理再試。' using errcode = '40001';
  end if;
  insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
  values (auth.uid(), 'captain', 'decide_' || p_decision,
          v_issue.properties->'helm_brain'->>'zone', v_issue.id,
          jsonb_build_object('number', v_issue.number, 'revision', v_issue.revision));
  return private.helm_brain_issue_json(v_issue);
end; $function$;

-- 清單（統一版）：entries 只回非任務條目；dispatch 讀原生卡 properties.helm_brain。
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
    'dispatch', coalesce((select jsonb_agg(private.helm_brain_issue_json(i) order by
        case private.helm_brain_issue_json(i)->>'status'
          when 'pending_decision' then 0 when 'blocked' then 1 when 'doing' then 2 else 3 end,
        i.updated_at desc)
      from taskflow.issue i
      where i.workspace_id = w and i.properties ? 'helm_brain'
        and private.helm_brain_issue_json(i)->>'status'
            in ('todo','doing','blocked','pending_decision')), '[]'::jsonb),
    'agents', coalesce((select jsonb_agg(jsonb_build_object(
        'agent', a.agent, 'zones', a.zones, 'enabled', a.enabled, 'last_seen_at', a.last_seen_at)
        order by a.created_at desc)
      from private.helm_brain_agent_v1 a where a.owner_id = auth.uid()), '[]'::jsonb));
end; $function$;

-- AI 閘道（統一版）：inbox/claim/report/deliver/ask 操作原生卡；
-- read/upsert 只處理非任務條目，kind='task' 一律擋並指回派工（防第二套卡再生）。
-- 硬擋不變：家人區、越區、別人的卡、AI 改派、AI 直接 done、brain 關閉。
create or replace function public.helm_brain_agent_call_v1(p_key_hash text, p_action text, p_payload jsonb)
 returns jsonb language plpgsql security definer
 set search_path to 'taskflow','pg_catalog','private','public'
as $function$
declare a private.helm_brain_agent_v1; v_zone text := coalesce(p_payload->>'zone','common');
        v_issue taskflow.issue; v_id uuid := nullif(p_payload->>'id','')::uuid;
        v_rev int := nullif(p_payload->>'revision','')::int; w uuid; v_status text;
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
  w := private.helm_brain_workspace(a.owner_id);
  if p_action = 'inbox' then
    insert into private.helm_brain_event_v1(owner_id, actor, action)
    values (a.owner_id, a.agent, 'inbox');
    return jsonb_build_object('agent', a.agent, 'tasks', coalesce((
      select jsonb_agg(private.helm_brain_issue_json(i) order by i.updated_at desc)
      from taskflow.issue i
      where i.workspace_id = w
        and i.properties->'helm_brain'->>'agent' = a.agent
        and i.properties->'helm_brain'->>'zone' = any(a.zones)
        and i.properties->'helm_brain'->>'zone' <> 'family'
        and private.helm_brain_issue_json(i)->>'status'
            in ('todo','doing','blocked','pending_decision')), '[]'::jsonb));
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
    v_status := case p_action
      when 'claim' then 'doing'
      when 'report' then case when p_payload->>'blocked' = 'true' then 'blocked' else 'doing' end
      else 'pending_decision' end;
    update taskflow.issue i
       set status = case v_status when 'pending_decision' then 'in_review' else 'in_progress' end,
           properties = jsonb_set(coalesce(i.properties,'{}'::jsonb), '{helm_brain}',
             coalesce(i.properties->'helm_brain','{}'::jsonb) || jsonb_build_object(
               'status', v_status,
               'progress', case when coalesce(p_payload->>'progress','') <> ''
                                then p_payload->>'progress'
                                else coalesce(i.properties->'helm_brain'->>'progress','') end,
               'result', case when p_action = 'deliver' then coalesce(p_payload->>'result','')
                              else coalesce(i.properties->'helm_brain'->>'result','') end,
               'claimed_at', case when p_action = 'claim' then to_jsonb(clock_timestamp())
                                  else i.properties->'helm_brain'->'claimed_at' end,
               'updated_by', a.agent)),
           revision = i.revision + 1, updated_at = clock_timestamp()
     where i.id = v_id and i.workspace_id = w
       and i.properties->'helm_brain'->>'agent' = a.agent
       and i.properties->'helm_brain'->>'zone' = v_zone
       and (v_rev is null or i.revision = v_rev)
       and case p_action
             when 'claim' then private.helm_brain_issue_json(i)->>'status' = 'todo'
             when 'report' then private.helm_brain_issue_json(i)->>'status' in ('doing','blocked')
             when 'deliver' then private.helm_brain_issue_json(i)->>'status' in ('doing','blocked')
             else private.helm_brain_issue_json(i)->>'status' in ('todo','doing','blocked') end
    returning i.* into v_issue;
    if v_issue.id is null then
      raise exception '這張卡不是派給你的、狀態不對，或已被更新，請重新讀取再試。' using errcode = '40001';
    end if;
    insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
    values (a.owner_id, a.agent, p_action, v_zone, v_issue.id,
            jsonb_build_object('number', v_issue.number, 'status', v_status, 'revision', v_issue.revision));
    return private.helm_brain_issue_json(v_issue);
  end if;
  if p_action = 'read' then
    insert into private.helm_brain_event_v1(owner_id, actor, action, zone)
    values (a.owner_id, a.agent, 'read', v_zone);
    return jsonb_build_object('agent', a.agent, 'zone', v_zone, 'entries', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = a.owner_id and e.zone = v_zone
        and e.kind <> 'task' and e.status <> 'archived'), '[]'::jsonb));
  elsif p_action = 'upsert' then
    if coalesce(p_payload->>'kind','note') = 'task' then
      raise exception '任務卡只有原生看板一張，請用 inbox/claim/report/deliver 操作派給你的卡。'
        using errcode = '42501';
    end if;
    if coalesce(p_payload->>'status','todo') = 'done' then
      raise exception 'AI 不能直接標完成，請用 deliver 交成果等艦長拍板。' using errcode = '42501';
    end if;
    if coalesce(p_payload->>'assignee', a.agent) <> a.agent then
      raise exception 'AI 不能改派給別人。' using errcode = '42501';
    end if;
    if v_id is not null and exists (select 1 from private.helm_brain_entry_v1 e
        where e.id = v_id and e.owner_id = a.owner_id
          and (e.zone = 'family' or not (e.zone = any(a.zones)))) then
      raise exception '這個 AI 不能進這一區。' using errcode = '42501';
    end if;
    return private.helm_brain_upsert(a.owner_id, a.agent,
      p_payload || jsonb_build_object('assignee', a.agent));
  end if;
  raise exception '操作不正確。' using errcode = '22023';
end; $function$;

-- 艦長記一筆也擋 kind='task'：任務只有原生卡一張，不在大腦另建。
create or replace function public.helm_brain_upsert_v1(p_entry jsonb)
 returns jsonb language plpgsql security definer
 set search_path to 'pg_catalog','private','public'
as $function$
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if coalesce(p_entry->>'kind','note') = 'task' then
    raise exception '任務卡只有原生看板一張，請用開卡派工。' using errcode = '42501';
  end if;
  return private.helm_brain_upsert(auth.uid(), 'captain', p_entry);
end; $function$;

revoke all on function public.helm_brain_dispatch_v1(jsonb) from anon;
revoke all on function public.helm_brain_decide_v1(uuid, text, text, integer) from anon;
revoke all on function public.helm_brain_list_v1(text) from anon;
grant execute on function public.helm_brain_dispatch_v1(jsonb) to authenticated;
grant execute on function public.helm_brain_decide_v1(uuid, text, text, integer) to authenticated;
grant execute on function public.helm_brain_list_v1(text) to authenticated;

-- 諸葛亮原生 agent：2026-12-28 艦長裁決要建，但 taskflow.agent 對 postgres
-- 無 insert 權限（實測 42501，grant 亦無效），migration 無法代建；
-- 對照已寫 zhuge->諸葛亮，agent 由原生介面建立後自動對上，建之前負責人欄空白。
