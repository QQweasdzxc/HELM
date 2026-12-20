-- 靠港與船員整盒:天眼後端統一接功能開關(與其他功能同一套,無例外)
CREATE OR REPLACE FUNCTION public.erp_attempt_begin(p_operation uuid, p_attempt uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 perform 1 from public.erp_write_operations where operation_id=p_operation and phase='WRITING' and not dispatch_closed for update;
 if not found then raise exception 'OPERATION_NOT_WRITING'; end if;
 insert into public.erp_write_attempts(attempt_id,operation_id,outcome) values(p_attempt,p_operation,'STARTED');
end $function$;
CREATE OR REPLACE FUNCTION public.erp_attempt_result(p_operation uuid, p_attempt uuid, p_status integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 if p_status is not null and (p_status<100 or p_status>599) then raise exception 'INVALID_STATUS'; end if;
 update public.erp_write_attempts set outcome=case when p_status is null then 'UNKNOWN' else 'DONE' end,http_status=p_status,completed_at=case when p_status is null then null else now() end
 where operation_id=p_operation and attempt_id=p_attempt and outcome='STARTED';
 if not found then raise exception 'ATTEMPT_NOT_STARTED'; end if;
 if p_status is null then
  update public.erp_write_operations set phase='UNCERTAIN' where operation_id=p_operation;
  update public.erp_edit_custody set phase='UNCERTAIN',updated_at=now() where operation_id=p_operation;
 end if;
end $function$;
CREATE OR REPLACE FUNCTION public.erp_begin_write(p_keys text[], p_owner uuid, p_token uuid, p_operation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; r public.erp_edit_custody;
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 if cardinality(p_keys)<1 then raise exception 'invalid keys'; end if;
 -- Time-bound UUIDv7 operation IDs make completed tombstone cleanup replay-safe.
 if substring(p_operation::text,15,1)<>'7' or
    (('x'||replace(left(p_operation::text,13),'-',''))::bit(48)::bigint) < extract(epoch from clock_timestamp())*1000-900000 or
    (('x'||replace(left(p_operation::text,13),'-',''))::bit(48)::bigint) > extract(epoch from clock_timestamp())*1000+60000 then raise exception 'OPERATION_EXPIRED'; end if;
 -- Opportunistic bounded cleanup only COMPLETE; unknown/writing custody is untouched.
 with old as (select operation_id from public.erp_write_operations where phase='COMPLETE' and created_at<now()-interval '1 day' order by created_at limit 50 for update skip locked)
 delete from public.erp_write_attempts where operation_id in(select operation_id from old);
 delete from public.erp_write_operations where operation_id in(select operation_id from public.erp_write_operations where phase='COMPLETE' and created_at<now()-interval '1 day' and not exists(select 1 from public.erp_write_attempts a where a.operation_id=erp_write_operations.operation_id) order by created_at limit 50);
 -- Reusing an operation ID never dispatches a second write.
 insert into public.erp_write_operations(operation_id,owner_uuid,reservation_token,resource_keys,phase) values(p_operation,p_owner,p_token,p_keys,'WRITING');
 for k in select distinct unnest(p_keys) order by 1 loop
  select * into strict r from public.erp_edit_custody where resource_key=k for update;
  if r.owner_uuid<>p_owner or r.reservation_token<>p_token or r.phase<>'EDITING' or r.expires_at<=now() then raise exception 'EDIT_PERMISSION_EXPIRED'; end if;
  update public.erp_edit_custody set phase='WRITING',operation_id=p_operation,updated_at=now() where resource_key=k;
 end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.erp_finish_write(p_operation uuid, p_retain_keys text[] DEFAULT '{}'::text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 perform 1 from public.erp_write_operations where operation_id=p_operation and phase in ('WRITING','UNCERTAIN') for update;
 if not found then raise exception 'OPERATION_NOT_OPEN'; end if;
 update public.erp_write_operations set dispatch_closed=true where operation_id=p_operation;
 if exists(select 1 from public.erp_write_operations where operation_id=p_operation and phase='UNCERTAIN') or exists(select 1 from public.erp_write_attempts where operation_id=p_operation and outcome not in ('DONE','NOT_SENT')) then
  update public.erp_write_operations set phase='UNCERTAIN' where operation_id=p_operation;
  update public.erp_edit_custody set phase='UNCERTAIN',updated_at=now() where operation_id=p_operation;
  return;
 end if;
 -- Keep tombstones for one day, beyond the enforced 15-minute operation window.
 -- zero attempts means bridge failed validation BEFORE any dispatch. No implicit retry.
 update public.erp_edit_custody set phase='EDITING',operation_id=null,expires_at=now()+interval '5 minutes',updated_at=now() where operation_id=p_operation and resource_key=any(p_retain_keys);
 delete from public.erp_edit_custody where operation_id=p_operation;
 update public.erp_write_operations set phase='COMPLETE' where operation_id=p_operation;
end $function$;
CREATE OR REPLACE FUNCTION public.erp_quarantine(p_operation uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 perform 1 from public.erp_write_operations where operation_id=p_operation for update;
 if exists(select 1 from public.erp_write_attempts where operation_id=p_operation) then
 update public.erp_write_operations set phase='UNCERTAIN' where operation_id=p_operation;
 update public.erp_edit_custody set phase='UNCERTAIN',updated_at=now() where operation_id=p_operation;
 end if;
end $function$;
CREATE OR REPLACE FUNCTION public.erp_release(p_keys text[], p_owner uuid, p_token uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 -- No API or elapsed time can release writing/uncertain custody.
 delete from public.erp_edit_custody where resource_key=any(p_keys) and owner_uuid=p_owner and reservation_token=p_token and phase='EDITING';
end $function$;
CREATE OR REPLACE FUNCTION public.erp_renew(p_keys text[], p_owner uuid, p_token uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; r public.erp_edit_custody;
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 for k in select distinct unnest(p_keys) order by 1 loop
  select * into strict r from public.erp_edit_custody where resource_key=k for update;
  if r.owner_uuid<>p_owner or r.reservation_token<>p_token or r.phase<>'EDITING' or r.expires_at<=now() then raise exception 'EDIT_PERMISSION_EXPIRED'; end if;
  update public.erp_edit_custody set expires_at=now()+interval '5 minutes',updated_at=now() where resource_key=k;
 end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.erp_reserve(p_keys text[], p_owner uuid, p_token uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; r public.erp_edit_custody;
begin
 if not public.helm_feature_allowed_v1('skyeye') then raise exception 'FEATURE_DISABLED: skyeye' using errcode='42501'; end if;

 if cardinality(p_keys)<1 or cardinality(p_keys)>1000 then raise exception 'invalid keys'; end if;
 for k in select distinct unnest(p_keys) order by 1 loop
  insert into public.erp_edit_custody(resource_key,owner_uuid,reservation_token,phase,expires_at)
   values(k,p_owner,p_token,'EDITING',now()+interval '5 minutes') on conflict do nothing;
  select * into strict r from public.erp_edit_custody where resource_key=k for update;
  if r.phase<>'EDITING' or (r.expires_at>now() and (r.owner_uuid<>p_owner or r.reservation_token<>p_token)) then raise exception 'RECORD_BUSY'; end if;
  update public.erp_edit_custody set owner_uuid=p_owner,reservation_token=p_token,expires_at=now()+interval '5 minutes',updated_at=now() where resource_key=k;
 end loop;
end $function$;

-- 空橋同標準:關閉 shortcuts 後,shortcuts-v1 後端拒讀寫(其他偏好不動)
drop policy helm_ui_prefs_select_own on public.helm_ui_prefs;
create policy helm_ui_prefs_select_own on public.helm_ui_prefs for select
 using (auth.uid()=user_id and (pref_key<>'shortcuts-v1' or public.helm_feature_allowed_v1('shortcuts')));
drop policy helm_ui_prefs_insert_own on public.helm_ui_prefs;
create policy helm_ui_prefs_insert_own on public.helm_ui_prefs for insert
 with check (auth.uid()=user_id and (pref_key<>'shortcuts-v1' or public.helm_feature_allowed_v1('shortcuts')));
drop policy helm_ui_prefs_update_own on public.helm_ui_prefs;
create policy helm_ui_prefs_update_own on public.helm_ui_prefs for update
 using (auth.uid()=user_id and (pref_key<>'shortcuts-v1' or public.helm_feature_allowed_v1('shortcuts')))
 with check (auth.uid()=user_id and (pref_key<>'shortcuts-v1' or public.helm_feature_allowed_v1('shortcuts')));
