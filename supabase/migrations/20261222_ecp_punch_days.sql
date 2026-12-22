-- ECP 出勤打卡唯讀查詢結果（每天一列，上班卡時間；航行日誌日曆小符號用）
create table if not exists public.helm_ecp_punch_days (
  user_uuid uuid not null,
  work_date date not null,
  morning_at text,
  punches jsonb not null default '[]'::jsonb,
  checked_at timestamptz not null default now(),
  primary key (user_uuid, work_date)
);
alter table public.helm_ecp_punch_days enable row level security;
drop policy if exists helm_ecp_punch_days_select_own on public.helm_ecp_punch_days;
create policy helm_ecp_punch_days_select_own on public.helm_ecp_punch_days
  for select using (auth.uid() = user_uuid);

create or replace function public.helm_ecp_punch_days_v1()
returns table (work_date date, morning_at text)
language sql security definer set search_path = public as $$
  select work_date, morning_at from public.helm_ecp_punch_days
  where user_uuid = auth.uid() and morning_at is not null
    and work_date >= date '2026-12-01'
  order by work_date;
$$;
revoke all on function public.helm_ecp_punch_days_v1() from public;
grant execute on function public.helm_ecp_punch_days_v1() to authenticated;
