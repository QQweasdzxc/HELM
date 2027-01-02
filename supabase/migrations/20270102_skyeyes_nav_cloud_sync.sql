-- 光明之眼導航設定上雲(2027-01-02 使用者要求:設定不要只有本機)。
-- 家/公司/最近目的地跟帳號走:一人一列,RLS 只本人可讀寫,
-- 且 skyeyes 功能開關關閉時伺服器端擋下(原則:開關統一艦長大小事)。
-- 地址屬敏感資料:不進聊天/記憶/日志;本表不建公開讀、不給 anon。
-- 衝突以 updated_at 最新為準(前端比較後提示「已同步雲端最新設定」),
-- 本機快取離線可用,連線恢復再推。

create table if not exists public.helm_skyeyes_nav_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  home text not null default '' check (length(home) <= 120),
  work text not null default '' check (length(work) <= 120),
  recent jsonb not null default '[]'::jsonb
    check (jsonb_typeof(recent) = 'array' and jsonb_array_length(recent) <= 8),
  updated_at timestamptz not null default now()
);

alter table public.helm_skyeyes_nav_settings enable row level security;
revoke all on public.helm_skyeyes_nav_settings from anon, authenticated;
grant select, insert, update, delete on public.helm_skyeyes_nav_settings to authenticated;

drop policy if exists helm_skyeyes_nav_select on public.helm_skyeyes_nav_settings;
drop policy if exists helm_skyeyes_nav_insert on public.helm_skyeyes_nav_settings;
drop policy if exists helm_skyeyes_nav_update on public.helm_skyeyes_nav_settings;
drop policy if exists helm_skyeyes_nav_delete on public.helm_skyeyes_nav_settings;
create policy helm_skyeyes_nav_select on public.helm_skyeyes_nav_settings
  for select to authenticated
  using (user_id = auth.uid()
         and private.helm_feature_allowed(auth.uid(), 'skyeyes'));
create policy helm_skyeyes_nav_insert on public.helm_skyeyes_nav_settings
  for insert to authenticated
  with check (user_id = auth.uid()
              and private.helm_feature_allowed(auth.uid(), 'skyeyes'));
create policy helm_skyeyes_nav_update on public.helm_skyeyes_nav_settings
  for update to authenticated
  using (user_id = auth.uid()
         and private.helm_feature_allowed(auth.uid(), 'skyeyes'))
  with check (user_id = auth.uid()
              and private.helm_feature_allowed(auth.uid(), 'skyeyes'));
create policy helm_skyeyes_nav_delete on public.helm_skyeyes_nav_settings
  for delete to authenticated
  using (user_id = auth.uid()
         and private.helm_feature_allowed(auth.uid(), 'skyeyes'));

-- recent 每筆須為字串且 <=120 字;updated_at 不准寫到未來(防衝突比較被灌水)。
create or replace function private.helm_skyeyes_nav_guard()
 returns trigger
 language plpgsql
 set search_path to 'pg_catalog','public'
as $function$
declare item jsonb;
begin
  for item in select value from jsonb_array_elements(new.recent) loop
    if jsonb_typeof(item) <> 'string' or length(item #>> '{}') > 120 then
      raise exception 'NAV_RECENT_INVALID: 最近目的地格式不正確' using errcode='22023';
    end if;
  end loop;
  if new.updated_at > now() + interval '5 minutes' then
    new.updated_at := now();
  end if;
  return new;
end $function$;
drop trigger if exists helm_skyeyes_nav_guard on public.helm_skyeyes_nav_settings;
create trigger helm_skyeyes_nav_guard
  before insert or update on public.helm_skyeyes_nav_settings
  for each row execute function private.helm_skyeyes_nav_guard();

-- 套用後驗證(唯讀):RLS 開、policy 4 條皆含 auth.uid() 與 skyeyes 開關、anon 無 grant。
