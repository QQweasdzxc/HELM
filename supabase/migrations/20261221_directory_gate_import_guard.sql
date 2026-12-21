-- 同舟名錄整盒(2026-12-21):開關後端擋補齊 + 匯入防呆。
-- 讀取原本已查 helm_feature_allowed_v1('directory');匯入/管理只查艦長,補上同一套開關。
-- 匯入整批取代前先驗:空清單、無姓名列、筆數不到現有一半(多半選錯檔)一律拒絕,不動現有名錄。

create or replace function public.helm_directory_read_v1()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
DECLARE actor uuid:=auth.uid();
BEGIN
  IF actor IS NULL OR public.is_app_access_approved() IS NOT TRUE OR public.helm_feature_allowed_v1('directory') IS NOT TRUE THEN
    RAISE EXCEPTION 'FEATURE_DISABLED: directory' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'entries', coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'title',e.title,'department',e.department,'phone',e.phone,'email',e.email,'note',e.note) ORDER BY e.sort_order, e.name) FROM public.helm_directory_entries e WHERE e.active),'[]'::jsonb),
    'source_date', (SELECT value FROM public.helm_directory_meta WHERE key='source_date')
  );
END $function$;

create or replace function public.helm_directory_import_v1(p_rows jsonb, p_source_date text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
DECLARE v_cap jsonb; n int:=0; v_named int:=0; v_existing int:=0;
BEGIN
  v_cap := public.resolve_creator_capability();
  IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
  IF public.helm_feature_allowed_v1('directory') IS NOT TRUE THEN RAISE EXCEPTION 'FEATURE_DISABLED: directory' USING ERRCODE='42501'; END IF;
  IF p_rows IS NULL OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'rows required' USING ERRCODE='22023'; END IF;
  SELECT count(*) INTO v_named FROM jsonb_array_elements(p_rows) r WHERE btrim(COALESCE(r->>'name',''))<>'';
  IF v_named = 0 THEN RAISE EXCEPTION 'DIRECTORY_IMPORT_EMPTY: no named rows, existing directory kept' USING ERRCODE='22023'; END IF;
  SELECT count(*) INTO v_existing FROM public.helm_directory_entries;
  IF v_existing > 0 AND v_named * 2 < v_existing THEN
    RAISE EXCEPTION 'DIRECTORY_IMPORT_TOO_FEW: % rows vs existing %, existing directory kept', v_named, v_existing USING ERRCODE='22023';
  END IF;
  DELETE FROM public.helm_directory_entries;
  INSERT INTO public.helm_directory_entries(sort_order,name,title,department,phone,email,note)
    SELECT (row_number() OVER ())::int, btrim(r->>'name'), r->>'title', r->>'department', r->>'phone', r->>'email', r->>'note'
    FROM jsonb_array_elements(p_rows) r WHERE btrim(COALESCE(r->>'name',''))<>'';
  GET DIAGNOSTICS n := ROW_COUNT;
  IF p_source_date IS NOT NULL AND p_source_date <> '' THEN
    INSERT INTO public.helm_directory_meta(key,value) VALUES ('source_date', p_source_date)
      ON CONFLICT (key) DO UPDATE SET value=excluded.value;
  END IF;
  RETURN jsonb_build_object('imported',n,'previous',v_existing);
END $function$;

-- 舊一參數版同樣防呆,行為一致,不留後門。
create or replace function public.helm_directory_import_v1(p_rows jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
BEGIN
  RETURN public.helm_directory_import_v1(p_rows, NULL::text);
END $function$;

create or replace function public.helm_directory_manage_v1(p_action text, p_id uuid default null, p_entry jsonb default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'public'
as $function$
DECLARE v_cap jsonb;
BEGIN
  v_cap := public.resolve_creator_capability();
  IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
  IF public.helm_feature_allowed_v1('directory') IS NOT TRUE THEN RAISE EXCEPTION 'FEATURE_DISABLED: directory' USING ERRCODE='42501'; END IF;
  IF p_action='create' THEN
    IF btrim(COALESCE(p_entry->>'name',''))='' THEN RAISE EXCEPTION 'name required' USING ERRCODE='22023'; END IF;
    INSERT INTO public.helm_directory_entries(sort_order,name,title,department,phone,email,note)
      VALUES (COALESCE((SELECT max(e.sort_order) FROM public.helm_directory_entries e),0)+1, p_entry->>'name', p_entry->>'title', p_entry->>'department', p_entry->>'phone', p_entry->>'email', p_entry->>'note');
    RETURN jsonb_build_object('ok',true);
  ELSIF p_action='update' THEN
    UPDATE public.helm_directory_entries e SET name=COALESCE(p_entry->>'name',e.name), title=COALESCE(p_entry->>'title',e.title), department=COALESCE(p_entry->>'department',e.department), phone=COALESCE(p_entry->>'phone',e.phone), email=COALESCE(p_entry->>'email',e.email), note=COALESCE(p_entry->>'note',e.note), updated_at=now() WHERE e.id=p_id;
    RETURN jsonb_build_object('ok',true);
  ELSIF p_action='delete' THEN
    DELETE FROM public.helm_directory_entries WHERE id=p_id;
    RETURN jsonb_build_object('ok',true);
  END IF;
  RAISE EXCEPTION 'unknown action' USING ERRCODE='22023';
END $function$;

-- 直接讀寫表本來就被 RLS(無政策)擋住;再收回多餘授權,defense in depth。
revoke all on table public.helm_directory_entries, public.helm_directory_meta from anon, authenticated;
revoke execute on function public.helm_directory_read_v1() from anon;
revoke execute on function public.helm_directory_import_v1(jsonb) from anon;
revoke execute on function public.helm_directory_import_v1(jsonb, text) from anon;
grant execute on function public.helm_directory_read_v1() to authenticated;
grant execute on function public.helm_directory_import_v1(jsonb) to authenticated;
grant execute on function public.helm_directory_import_v1(jsonb, text) to authenticated;
