-- 航行日誌同步狀態唯讀（2026-12-24）：前端顯示 Google/ECP 已同步百分比與綠/橘狀態。
-- 根因：兩表 RLS 開啟但無政策，前端永遠讀到空清單，資料庫已 synced 仍全顯示待同步橘色；
-- worklog_google_bindings 連 authenticated SELECT grant 都沒有。
-- 只給本人唯讀（auth.uid() = user_uuid），寫入仍只有後端 service_role（helm-ecp-sync / worklog-google-sync）。
grant select on public.worklog_google_bindings to authenticated;

drop policy if exists helm_ecp_sync_bindings_select_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_select_own on public.helm_ecp_sync_bindings
  for select to authenticated using (auth.uid() = user_uuid);

drop policy if exists worklog_google_bindings_select_own on public.worklog_google_bindings;
create policy worklog_google_bindings_select_own on public.worklog_google_bindings
  for select to authenticated using (auth.uid() = user_uuid);
