-- HELM 共同大腦地基（2026-12-28）：一份大腦＋門禁。
-- 分區 common/work/life/creative/code/family；family 只給艦長本人，任何 AI 鑰匙都進不了。
-- 帳密金鑰不進大腦（內容欄位由前端與文件明示，後端不保存任何明文鑰匙，只存 SHA-256 雜湊）。
-- 功能開關 brain 預設關（比照 month_close/sailor）：艦長在艦長大小事逐人開啟，
-- 關閉＝入口隱藏＋本檔所有 RPC 在伺服器端擋（原則第 5 條）。

-- 1) 功能清單加 brain（sort 14，整份重建慣例）
create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql immutable set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11),('sailor','小水手','sailor',12),('skyeyes','光明之眼','skyeyes',13),('brain','共同大腦','brain',14)) as c(feature_id,label,icon,sort); $function$;

-- 2) brain 預設關：判定點排除清單補 brain
create or replace function private.helm_feature_allowed(p_user_id uuid, p_feature_id text)
 returns boolean language sql stable security definer set search_path to 'pg_catalog'
as $function$ SELECT p_user_id IS NOT NULL AND private.app_access_effective_allowed(p_user_id) IS TRUE AND EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) AND COALESCE((SELECT s.enabled FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id), p_feature_id NOT IN ('month_close','sailor','brain')); $function$;

-- 3) 艦長大小事顯示預設與一次切換捷徑同步補 brain（與批 C sailor 修法同型）
create or replace function public.helm_feature_admin_read_v1()
 returns jsonb language plpgsql stable security definer
as $function$ DECLARE v_cap jsonb; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; RETURN jsonb_build_object( 'catalog', (SELECT jsonb_agg(jsonb_build_object('feature_id', f.feature_id, 'label', f.label, 'icon', f.icon) || CASE WHEN f.feature_id IN ('month_close','sailor','brain') THEN jsonb_build_object('default_enabled', false) ELSE '{}'::jsonb END ORDER BY f.sort) FROM private.helm_feature_catalog_v1() f), 'members', (SELECT jsonb_agg(jsonb_build_object('user_id', s.user_id, 'feature_id', s.feature_id, 'enabled', s.enabled, 'revision', s.revision)) FROM private.helm_feature_switch s), 'approved_default_enabled', true ); END; $function$;

create or replace function public.helm_feature_admin_set_v1(p_user_id uuid, p_feature_id text, p_enabled boolean, p_revision integer)
 returns jsonb language plpgsql security definer
as $function$ DECLARE v_cap jsonb; rv int; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; IF p_user_id IS NULL OR p_enabled IS NULL OR p_revision IS NULL OR p_revision < 0 OR NOT EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) THEN RAISE EXCEPTION 'invalid switch' USING ERRCODE = '22023'; END IF; IF private.app_access_effective_allowed(p_user_id) IS DISTINCT FROM true THEN RAISE EXCEPTION 'member not admitted' USING ERRCODE = '42501'; END IF; IF p_revision = 0 THEN IF p_enabled AND p_feature_id NOT IN ('month_close','sailor','brain') THEN IF EXISTS (SELECT 1 FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id) THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', true, 'revision', 0); END IF; INSERT INTO private.helm_feature_switch(user_id, feature_id, enabled, revision, changed_by, changed_at) VALUES (p_user_id, p_feature_id, p_enabled, 1, auth.uid(), clock_timestamp()) ON CONFLICT (user_id, feature_id) DO NOTHING RETURNING revision INTO rv; ELSE UPDATE private.helm_feature_switch s SET enabled = p_enabled, revision = s.revision + 1, changed_by = auth.uid(), changed_at = clock_timestamp() WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id AND s.revision = p_revision RETURNING s.revision INTO rv; END IF; IF rv IS NULL THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', p_enabled, 'revision', rv); END; $function$;

-- 4) 大腦資料表（private schema、RLS 開、anon/authenticated 無表權限，只走下方 RPC）
create table if not exists private.helm_brain_entry_v1 (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  zone text not null check (zone in ('common','work','life','creative','code','family')),
  kind text not null check (kind in ('goal','decision','task','progress','idea','note','pending')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 8000),
  status text not null default 'todo' check (status in ('todo','doing','blocked','pending_decision','done','archived')),
  assignee text check (assignee is null or assignee in ('captain','zhuge','gpt','codex','gemini')),
  revision integer not null default 1,
  created_by text not null,
  updated_by text not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists helm_brain_entry_owner_zone_idx
  on private.helm_brain_entry_v1(owner_id, zone, updated_at desc);

create table if not exists private.helm_brain_agent_v1 (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  agent text not null check (agent in ('gpt','codex','gemini')),
  zones text[] not null check (zones <@ array['common','work','life','creative','code']::text[]),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  enabled boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  revoked_at timestamptz
);
create index if not exists helm_brain_agent_owner_idx
  on private.helm_brain_agent_v1(owner_id, agent, enabled);

create table if not exists private.helm_brain_event_v1 (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  actor text not null,
  action text not null,
  zone text,
  entry_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists helm_brain_event_owner_idx
  on private.helm_brain_event_v1(owner_id, created_at desc);

alter table private.helm_brain_entry_v1 enable row level security;
alter table private.helm_brain_agent_v1 enable row level security;
alter table private.helm_brain_event_v1 enable row level security;
revoke all on private.helm_brain_entry_v1, private.helm_brain_agent_v1, private.helm_brain_event_v1 from anon, authenticated;

-- 5) 共用寫入（艦長本人與 AI 閘道共用同一套驗證，避免兩套邏輯漂移）
create or replace function private.helm_brain_upsert(p_owner uuid, p_actor text, p_entry jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare v_id uuid; v_rev int; v_row private.helm_brain_entry_v1;
begin
  if p_entry is null
     or coalesce(p_entry->>'zone','') not in ('common','work','life','creative','code','family')
     or coalesce(p_entry->>'kind','') not in ('goal','decision','task','progress','idea','note','pending')
     or coalesce(p_entry->>'status','todo') not in ('todo','doing','blocked','pending_decision','done','archived')
     or char_length(coalesce(p_entry->>'title','')) not between 1 and 120
     or char_length(coalesce(p_entry->>'body','')) > 8000
     or (p_entry->>'assignee' is not null and p_entry->>'assignee' not in ('captain','zhuge','gpt','codex','gemini'))
  then raise exception '大腦內容格式不正確，請檢查標題、分區與狀態。' using errcode = '22023'; end if;
  v_id := nullif(p_entry->>'id','')::uuid;
  if v_id is null then
    insert into private.helm_brain_entry_v1(owner_id, zone, kind, title, body, status, assignee, created_by, updated_by)
    values (p_owner, p_entry->>'zone', p_entry->>'kind', p_entry->>'title', coalesce(p_entry->>'body',''),
            coalesce(p_entry->>'status','todo'), nullif(p_entry->>'assignee',''), p_actor, p_actor)
    returning * into v_row;
  else
    v_rev := nullif(p_entry->>'revision','')::int;
    update private.helm_brain_entry_v1 e
       set zone = p_entry->>'zone', kind = p_entry->>'kind', title = p_entry->>'title',
           body = coalesce(p_entry->>'body',''), status = coalesce(p_entry->>'status','todo'),
           assignee = nullif(p_entry->>'assignee',''), revision = e.revision + 1,
           updated_by = p_actor, updated_at = clock_timestamp()
     where e.id = v_id and e.owner_id = p_owner and (v_rev is null or e.revision = v_rev)
    returning * into v_row;
    if v_row.id is null then raise exception '這筆已被更新或不存在，請重新整理再試。' using errcode = '40001'; end if;
  end if;
  insert into private.helm_brain_event_v1(owner_id, actor, action, zone, entry_id, detail)
  values (p_owner, p_actor, 'upsert', v_row.zone, v_row.id,
          jsonb_build_object('kind', v_row.kind, 'status', v_row.status, 'revision', v_row.revision));
  return to_jsonb(v_row);
end; $function$;
revoke all on function private.helm_brain_upsert(uuid, text, jsonb) from anon, authenticated;

-- 6) 艦長本人 RPC（登入＋登艦核准＋brain 開關，三者缺一擋）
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
    'agents', coalesce((select jsonb_agg(jsonb_build_object(
        'agent', a.agent, 'zones', a.zones, 'enabled', a.enabled, 'last_seen_at', a.last_seen_at)
        order by a.created_at desc)
      from private.helm_brain_agent_v1 a where a.owner_id = auth.uid()), '[]'::jsonb));
end; $function$;

create or replace function public.helm_brain_upsert_v1(p_entry jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  return private.helm_brain_upsert(auth.uid(), 'captain', p_entry);
end; $function$;

-- AI 鑰匙管理：只存雜湊；產生新鑰匙自動停用同 AI 舊鑰匙；family 永遠不在 zones 允許清單。
create or replace function public.helm_brain_agent_admin_v1(p_action text, p_agent jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare v_agent text := p_agent->>'agent'; v_zones text[];
begin
  if auth.uid() is null or not private.helm_feature_allowed(auth.uid(), 'brain') then
    raise exception '共同大腦尚未開啟，請艦長在艦長大小事開啟後再試。' using errcode = '42501';
  end if;
  if v_agent not in ('gpt','codex','gemini') then
    raise exception 'AI 角色不正確。' using errcode = '22023';
  end if;
  if p_action = 'create' then
    select array_agg(x) into v_zones from jsonb_array_elements_text(coalesce(p_agent->'zones','[]'::jsonb)) x;
    if v_zones is null or not (v_zones <@ array['common','work','life','creative','code']::text[])
       or coalesce(p_agent->>'key_hash','') !~ '^[0-9a-f]{64}$' then
      raise exception '鑰匙或分區不正確，家人區不開放給 AI。' using errcode = '22023';
    end if;
    update private.helm_brain_agent_v1 set enabled = false, revoked_at = clock_timestamp()
     where owner_id = auth.uid() and agent = v_agent and enabled;
    insert into private.helm_brain_agent_v1(owner_id, agent, zones, key_hash)
    values (auth.uid(), v_agent, v_zones, p_agent->>'key_hash');
    insert into private.helm_brain_event_v1(owner_id, actor, action, detail)
    values (auth.uid(), 'captain', 'agent_key_create', jsonb_build_object('agent', v_agent, 'zones', v_zones));
    return jsonb_build_object('ok', true, 'agent', v_agent, 'zones', v_zones);
  elsif p_action = 'revoke' then
    update private.helm_brain_agent_v1 set enabled = false, revoked_at = clock_timestamp()
     where owner_id = auth.uid() and agent = v_agent and enabled;
    insert into private.helm_brain_event_v1(owner_id, actor, action, detail)
    values (auth.uid(), 'captain', 'agent_key_revoke', jsonb_build_object('agent', v_agent));
    return jsonb_build_object('ok', true, 'agent', v_agent);
  end if;
  raise exception '操作不正確。' using errcode = '22023';
end; $function$;

-- 7) AI 閘道 RPC（只有 Edge Function 以 service_role 呼叫；鑰匙雜湊比對＋分區＋開關全查）
create or replace function public.helm_brain_agent_call_v1(p_key_hash text, p_action text, p_payload jsonb)
 returns jsonb language plpgsql security definer set search_path to 'pg_catalog','private','public'
as $function$
declare a private.helm_brain_agent_v1; v_zone text := coalesce(p_payload->>'zone','common');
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
  if v_zone = 'family' or not (v_zone = any(a.zones)) then
    raise exception '這個 AI 不能進這一區。' using errcode = '42501';
  end if;
  if p_action = 'read' then
    insert into private.helm_brain_event_v1(owner_id, actor, action, zone)
    values (a.owner_id, a.agent, 'read', v_zone);
    return jsonb_build_object('agent', a.agent, 'zone', v_zone, 'entries', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.updated_at desc)
      from private.helm_brain_entry_v1 e
      where e.owner_id = a.owner_id and e.zone = v_zone and e.status <> 'archived'), '[]'::jsonb));
  elsif p_action = 'upsert' then
    return private.helm_brain_upsert(a.owner_id, a.agent, p_payload);
  end if;
  raise exception '操作不正確。' using errcode = '22023';
end; $function$;

revoke all on function public.helm_brain_list_v1(text) from anon;
revoke all on function public.helm_brain_upsert_v1(jsonb) from anon;
revoke all on function public.helm_brain_agent_admin_v1(text, jsonb) from anon;
revoke all on function public.helm_brain_agent_call_v1(text, text, jsonb) from anon, authenticated;
grant execute on function public.helm_brain_list_v1(text) to authenticated;
grant execute on function public.helm_brain_upsert_v1(jsonb) to authenticated;
grant execute on function public.helm_brain_agent_admin_v1(text, jsonb) to authenticated;
grant execute on function public.helm_brain_agent_call_v1(text, text, jsonb) to service_role;

-- 套用後驗證（唯讀）：
-- select * from private.helm_feature_catalog_v1() order by sort;  -- 應 14 列含 brain
-- select private.helm_feature_allowed('<艦長uuid>'::uuid,'brain'); -- 未開啟前應 false
