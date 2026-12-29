-- ECP 離線佇列＋失敗分類（2026-12-29 備齊，未套用）
-- 目的：2027-01-18 VPN 封外部後，雲端直連被擋不丟資料、不無限重試登入、
-- 可匯出清單在公司電腦手動補登，解封後自動補送且不重複。
-- 安全：兩表 RLS 開、無 policy，前端直連讀不到；只由 helm-ecp-sync（service role）存取。
-- 既有 helm_ecp_sync_bindings 不動，仍是「已進 ECP」唯一真相；佇列只是待辦與健康狀態。

create table if not exists public.helm_ecp_sync_queue (
  id uuid primary key default gen_random_uuid(),
  user_uuid uuid not null,
  entry_id uuid,                       -- work_entries.id；delete op 時為原 entry（可能已刪，僅供追蹤）
  op text not null default 'upsert' check (op in ('upsert','delete')),
  -- 冪等鍵：同一筆工時同一版本只排一次；內容改版產生新鍵，舊鍵作廢（status=superseded）
  idempotency_key text not null unique,
  payload jsonb not null default '{}'::jsonb,  -- 快照：title/work_date/start/end/hours/task/event_type/ecp_entity_id
  status text not null default 'pending'
    check (status in ('pending','blocked','credential','failed','exported','done','superseded')),
  attempts int not null default 0,
  next_retry_at timestamptz,
  last_error_class text check (last_error_class in ('blocked','credential','fault')),
  last_error text,
  exported_at timestamptz,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists helm_ecp_sync_queue_user_status_idx
  on public.helm_ecp_sync_queue (user_uuid, status, next_retry_at);
create index if not exists helm_ecp_sync_queue_entry_idx
  on public.helm_ecp_sync_queue (entry_id);
alter table public.helm_ecp_sync_queue enable row level security;
revoke all on public.helm_ecp_sync_queue from anon, authenticated;

-- 連線健康狀態：分類＋退避＋帳密熔斷（更新帳密才解除）
alter table public.helm_ecp_connections
  add column if not exists health_class text
    check (health_class in ('ok','blocked','credential','fault')),
  add column if not exists health_since timestamptz,
  add column if not exists consecutive_failures int not null default 0,
  add column if not exists next_attempt_at timestamptz,
  add column if not exists credential_blocked_at timestamptz;
