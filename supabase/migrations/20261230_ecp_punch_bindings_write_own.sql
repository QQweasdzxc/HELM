-- ECP 本機中繼（2026-12-30）：瀏覽器以本人身分寫回打卡小錨與同步綁定。
-- 原只有 SELECT policy，insert/update 被 RLS 擋；補本人 insert/update（不放寬讀取、不給刪除）。
drop policy if exists helm_ecp_punch_days_insert_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_insert_own on public.helm_ecp_punch_days
  for insert with check (auth.uid() = user_uuid);
drop policy if exists helm_ecp_punch_days_update_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_update_own on public.helm_ecp_punch_days
  for update using (auth.uid() = user_uuid) with check (auth.uid() = user_uuid);
drop policy if exists helm_ecp_sync_bindings_insert_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_insert_own on public.helm_ecp_sync_bindings
  for insert with check (auth.uid() = user_uuid);
drop policy if exists helm_ecp_sync_bindings_update_own on public.helm_ecp_sync_bindings;
create policy helm_ecp_sync_bindings_update_own on public.helm_ecp_sync_bindings
  for update using (auth.uid() = user_uuid) with check (auth.uid() = user_uuid);
