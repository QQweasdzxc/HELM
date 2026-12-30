-- ECP 同步綁定／打卡表功能開關閘門（2026-12-30 資安修復，使用者核准）。
-- 原 policy 只驗本人（auth.uid() = user_uuid），ecp_sync 開關關閉時伺服器端仍可讀寫，
-- 違反 HELM 原則「功能開關關閉須伺服器端擋資料」。
-- 改為本人 + helm_feature_allowed_v1('ecp_sync') 兩者皆成立才放行（SELECT/INSERT/UPDATE）。
-- 不給 DELETE（維持原狀）；service_role 不受 RLS 影響，後端流程不變。
drop policy if exists helm_ecp_punch_days_select_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_select_own on public.helm_ecp_punch_days
  for select to authenticated
  using (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);
drop policy if exists helm_ecp_punch_days_insert_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_insert_own on public.helm_ecp_punch_days
  for insert to authenticated
  with check (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);
drop policy if exists helm_ecp_punch_days_update_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_update_own on public.helm_ecp_punch_days
  for update to authenticated
  using (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true)
  with check (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);

drop policy if exists helm_ecp_sync_bindings_select_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_select_own on public.helm_ecp_sync_bindings
  for select to authenticated
  using (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);
drop policy if exists helm_ecp_sync_bindings_insert_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_insert_own on public.helm_ecp_sync_bindings
  for insert to authenticated
  with check (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);
drop policy if exists helm_ecp_sync_bindings_update_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_update_own on public.helm_ecp_sync_bindings
  for update to authenticated
  using (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true)
  with check (auth.uid() = user_uuid
    and (select public.helm_feature_allowed_v1('ecp_sync')) is true);
