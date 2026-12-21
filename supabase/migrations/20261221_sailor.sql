-- 小水手(2026-12-21):安安/卡卡成長體重身高、體溫、退燒藥紀錄,家人 Google 帳號一起記。
-- 登入人員簡單:登艦核准 + 功能開關 sailor 控管,同一套沒有例外。
-- 健康紀錄敏感:sailor 預設關(同 month_close),只先開給艦長,家人由艦長在艦長大小事開啟。

create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql
 immutable
 set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11),('sailor','小水手','sailor',12)) as c(feature_id,label,icon,sort); $function$;

create or replace function private.helm_feature_allowed(p_user_id uuid, p_feature_id text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'pg_catalog'
as $function$ SELECT p_user_id IS NOT NULL AND private.app_access_effective_allowed(p_user_id) IS TRUE AND EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) AND COALESCE((SELECT s.enabled FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id), p_feature_id NOT IN ('month_close','sailor')); $function$;

-- 只先開給艦長(creator/owner),家人之後在艦長大小事逐一開啟。
insert into private.helm_feature_switch (user_id, feature_id, enabled, revision, changed_by, changed_at)
select auth_user_id, 'sailor', true, 1, auth_user_id, now()
from public.app_users
where auth_user_id is not null and lower(trim(coalesce(role,''))) in ('creator','owner')
on conflict (user_id, feature_id) do nothing;

create table if not exists public.helm_sailor_records (
  id uuid primary key default gen_random_uuid(),
  child text not null check (child in ('anan','kaka')),
  recorded_at timestamptz not null default now(),
  weight_kg numeric(5,2) check (weight_kg is null or (weight_kg > 0 and weight_kg < 300)),
  height_cm numeric(5,1) check (height_cm is null or (height_cm > 0 and height_cm < 250)),
  temp_c numeric(4,1) check (temp_c is null or (temp_c >= 30 and temp_c <= 45)),
  antipyretic boolean not null default false,
  med_name text,
  med_dose text,
  note text,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (weight_kg is not null or height_cm is not null or temp_c is not null or antipyretic)
);
create index if not exists helm_sailor_records_child_time_idx
  on public.helm_sailor_records (child, recorded_at desc);
alter table public.helm_sailor_records enable row level security;
revoke all on public.helm_sailor_records from anon, authenticated;

create or replace function public.helm_sailor_v1(p_action text, p_record jsonb default '{}'::jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'pg_catalog','public','private'
as $function$
declare
  actor uuid := auth.uid();
  rec public.helm_sailor_records%rowtype;
  is_captain boolean;
begin
  if actor is null or public.helm_feature_allowed_v1('sailor') is not true then
    raise exception 'FEATURE_DISABLED: sailor' using errcode='42501';
  end if;
  is_captain := exists (select 1 from public.app_users
    where auth_user_id = actor and lower(trim(coalesce(role,''))) in ('creator','owner'));

  if p_action = 'read' then
    return jsonb_build_object('ok', true, 'records', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'child', r.child, 'recorded_at', r.recorded_at,
        'weight_kg', r.weight_kg, 'height_cm', r.height_cm, 'temp_c', r.temp_c,
        'antipyretic', r.antipyretic, 'med_name', r.med_name, 'med_dose', r.med_dose,
        'note', r.note, 'created_by', r.created_by,
        'recorder', coalesce(n.nickname, m.display_name, '家人'),
        'mine', r.created_by = actor, 'can_edit', r.created_by = actor or is_captain
      ) order by r.recorded_at desc, r.created_at desc)
      from public.helm_sailor_records r
      left join private.app_access_members m on m.user_id = r.created_by
      left join private.app_user_nicknames n on n.subject_user_id = r.created_by
    ), '[]'::jsonb));
  end if;

  if p_action = 'create' then
    insert into public.helm_sailor_records
      (child, recorded_at, weight_kg, height_cm, temp_c, antipyretic, med_name, med_dose, note, created_by)
    values (
      p_record->>'child',
      coalesce((p_record->>'recorded_at')::timestamptz, now()),
      nullif(p_record->>'weight_kg','')::numeric,
      nullif(p_record->>'height_cm','')::numeric,
      nullif(p_record->>'temp_c','')::numeric,
      coalesce((p_record->>'antipyretic')::boolean, false),
      nullif(trim(coalesce(p_record->>'med_name','')),''),
      nullif(trim(coalesce(p_record->>'med_dose','')),''),
      nullif(trim(coalesce(p_record->>'note','')),''),
      actor)
    returning * into rec;
    return jsonb_build_object('ok', true, 'id', rec.id);
  end if;

  if p_action in ('update','delete') then
    select * into rec from public.helm_sailor_records where id = (p_record->>'id')::uuid;
    if not found then raise exception 'SAILOR_NOT_FOUND' using errcode='P0002'; end if;
    if rec.created_by <> actor and not is_captain then
      raise exception 'SAILOR_NOT_OWNER' using errcode='42501';
    end if;
    if p_action = 'delete' then
      delete from public.helm_sailor_records where id = rec.id;
      return jsonb_build_object('ok', true, 'id', rec.id);
    end if;
    update public.helm_sailor_records set
      child = coalesce(p_record->>'child', child),
      recorded_at = coalesce((p_record->>'recorded_at')::timestamptz, recorded_at),
      weight_kg = nullif(p_record->>'weight_kg','')::numeric,
      height_cm = nullif(p_record->>'height_cm','')::numeric,
      temp_c = nullif(p_record->>'temp_c','')::numeric,
      antipyretic = coalesce((p_record->>'antipyretic')::boolean, false),
      med_name = nullif(trim(coalesce(p_record->>'med_name','')),''),
      med_dose = nullif(trim(coalesce(p_record->>'med_dose','')),''),
      note = nullif(trim(coalesce(p_record->>'note','')),''),
      updated_at = now()
    where id = rec.id returning * into rec;
    return jsonb_build_object('ok', true, 'id', rec.id);
  end if;

  raise exception 'SAILOR_BAD_ACTION' using errcode='22023';
end $function$;

revoke execute on function public.helm_sailor_v1(text, jsonb) from anon;
grant execute on function public.helm_sailor_v1(text, jsonb) to authenticated;
