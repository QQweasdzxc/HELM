-- 小水手體溫分左耳右耳(2026-12-25 v4):新增 temp_left_c/temp_right_c,舊 temp_c 保留相容不改資料。
alter table public.helm_sailor_records
  add column if not exists temp_left_c numeric(4,1) check (temp_left_c is null or (temp_left_c >= 30 and temp_left_c <= 45)),
  add column if not exists temp_right_c numeric(4,1) check (temp_right_c is null or (temp_right_c >= 30 and temp_right_c <= 45));
do $$
declare c record;
begin
  for c in select conname from pg_constraint
    where conrelid='public.helm_sailor_records'::regclass and contype='c'
      and pg_get_constraintdef(oid) like '%weight_kg IS NOT NULL%'
  loop execute format('alter table public.helm_sailor_records drop constraint %I', c.conname); end loop;
end $$;
alter table public.helm_sailor_records add constraint helm_sailor_records_any_value
  check (weight_kg is not null or height_cm is not null or muscle_kg is not null or body_fat_pct is not null or temp_c is not null or temp_left_c is not null or temp_right_c is not null or antipyretic);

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
        'weight_kg', r.weight_kg, 'height_cm', r.height_cm, 'muscle_kg', r.muscle_kg, 'body_fat_pct', r.body_fat_pct, 'temp_c', r.temp_c, 'temp_left_c', r.temp_left_c, 'temp_right_c', r.temp_right_c,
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
      (child, recorded_at, weight_kg, height_cm, muscle_kg, body_fat_pct, temp_c, temp_left_c, temp_right_c, antipyretic, med_name, med_dose, note, created_by)
    values (
      p_record->>'child',
      coalesce((p_record->>'recorded_at')::timestamptz, now()),
      nullif(p_record->>'weight_kg','')::numeric,
      nullif(p_record->>'height_cm','')::numeric,
      nullif(p_record->>'muscle_kg','')::numeric,
      nullif(p_record->>'body_fat_pct','')::numeric,
      nullif(p_record->>'temp_c','')::numeric,
      nullif(p_record->>'temp_left_c','')::numeric,
      nullif(p_record->>'temp_right_c','')::numeric,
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
      muscle_kg = nullif(p_record->>'muscle_kg','')::numeric,
      body_fat_pct = nullif(p_record->>'body_fat_pct','')::numeric,
      temp_c = nullif(p_record->>'temp_c','')::numeric,
      temp_left_c = nullif(p_record->>'temp_left_c','')::numeric,
      temp_right_c = nullif(p_record->>'temp_right_c','')::numeric,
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
