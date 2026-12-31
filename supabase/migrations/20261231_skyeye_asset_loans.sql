-- 天眼鑑庫借還(TQ-372,2026-12-31):手機掃碼借出/歸還、借用人與日期、預計歸還日、逾期在天眼內提醒。
-- 資產帳本仍是既有橋接試算表(資產編號/名稱/序號),借還表只記編號與名稱快照,不複製資產主檔。
-- 權限比照天眼照片(skyeye_photos):開關 skyeye 開著的船員可看全部借還(歸還常由別人經手、逾期大家看得到),
-- 新增只能記自己經手(created_by=本人),更新限歸還/改預計歸還日/備註(trigger 擋改資產與借用人),不給刪除。

create table if not exists public.helm_asset_loans (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null check (length(trim(asset_code)) between 1 and 120),
  asset_name text check (asset_name is null or length(asset_name) <= 200),
  asset_serial text check (asset_serial is null or length(asset_serial) <= 200),
  borrower_name text not null check (length(trim(borrower_name)) between 1 and 80),
  borrowed_at timestamptz not null default now(),
  due_date date,
  returned_at timestamptz,
  returned_by uuid,
  note text check (note is null or length(note) <= 500),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (returned_at is null or returned_at >= borrowed_at),
  check (due_date is null or due_date >= (borrowed_at at time zone 'Asia/Taipei')::date - 1)
);
-- 同一台設備同時只能有一筆未歸還,擋重複借出(前端先擋、資料庫再擋一次)。
create unique index if not exists helm_asset_loans_one_active_idx
  on public.helm_asset_loans (asset_code) where returned_at is null;
create index if not exists helm_asset_loans_open_due_idx
  on public.helm_asset_loans (due_date) where returned_at is null;
create index if not exists helm_asset_loans_borrowed_idx
  on public.helm_asset_loans (borrowed_at desc);

alter table public.helm_asset_loans enable row level security;
revoke all on public.helm_asset_loans from anon, authenticated;
grant select, insert, update on public.helm_asset_loans to authenticated;

drop policy if exists helm_asset_loans_select on public.helm_asset_loans;
drop policy if exists helm_asset_loans_insert on public.helm_asset_loans;
drop policy if exists helm_asset_loans_update on public.helm_asset_loans;
create policy helm_asset_loans_select on public.helm_asset_loans
  for select to authenticated
  using (private.helm_feature_allowed(auth.uid(), 'skyeye'));
create policy helm_asset_loans_insert on public.helm_asset_loans
  for insert to authenticated
  with check (private.helm_feature_allowed(auth.uid(), 'skyeye')
              and created_by = auth.uid()
              and returned_at is null and returned_by is null);
create policy helm_asset_loans_update on public.helm_asset_loans
  for update to authenticated
  using (private.helm_feature_allowed(auth.uid(), 'skyeye'))
  with check (private.helm_feature_allowed(auth.uid(), 'skyeye'));
-- 不建 delete policy:借還紀錄不刪,寫錯用歸還+重借更正。

-- 更新只准動歸還/預計歸還日/備註;資產、借用人、借出時間、經手人不可改,已歸還不可改回未歸還。
create or replace function private.helm_asset_loans_guard()
 returns trigger
 language plpgsql
 set search_path to 'pg_catalog','public'
as $function$
begin
  if new.asset_code <> old.asset_code
     or new.borrower_name <> old.borrower_name
     or new.borrowed_at <> old.borrowed_at
     or new.created_by <> old.created_by
     or new.created_at <> old.created_at then
    raise exception 'LOAN_IMMUTABLE: 借還紀錄的設備、借用人與借出時間不可修改' using errcode='42501';
  end if;
  if old.returned_at is not null and new.returned_at is null then
    raise exception 'LOAN_ALREADY_RETURNED: 已歸還不可改回未歸還' using errcode='42501';
  end if;
  if new.returned_at is not null and old.returned_at is null and new.returned_by is null then
    new.returned_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end $function$;
drop trigger if exists helm_asset_loans_guard on public.helm_asset_loans;
create trigger helm_asset_loans_guard
  before update on public.helm_asset_loans
  for each row execute function private.helm_asset_loans_guard();
