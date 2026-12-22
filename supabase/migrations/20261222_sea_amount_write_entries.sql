-- 2026-12-22 海門應收 bug:讀取已改 issue_amount_entries(20261221),
-- 但任務卡儲存 helm_issue_set_amount_v1 / helm_issue_set_receipt_v1 仍寫舊表 issue_amounts,
-- 造成「已儲存但變空白、海門搜尋不到」(TQ-114 金額 1455 只進舊表)。
-- 修法:寫入改到 entries(卡片顯示的是最新一筆,故更新最新一筆;沒有就新增),
-- 舊表同步鏡像最新一筆保留退路;並把舊表有、entries 沒有的補回 entries。
insert into public.issue_amount_entries(issue_id,amount,amount_kind,received_amount,received_at,created_by,updated_by)
select a.issue_id,a.amount,a.amount_kind,a.received_amount,a.received_at,a.updated_by,a.updated_by
from public.issue_amounts a
where not exists(select 1 from public.issue_amount_entries e where e.issue_id=a.issue_id);

create or replace function public.helm_issue_set_amount_v1(p_issue_id uuid, p_amount numeric default null, p_amount_kind text default null)
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare
  w uuid;
  kind_value text := nullif(btrim(coalesce(p_amount_kind, '')), '');
  v_uid uuid := auth.uid();
  entry_id uuid;
begin
  perform tf_owner_issue_create_20261126_v1.gate();
  w := taskflow_gate.current_workspace();
  if p_issue_id is null then raise exception 'issue id is required' using errcode='22023'; end if;
  if kind_value is not null and kind_value not in ('應收','應付','代墊') then
    raise exception 'amount_kind must be 應收, 應付 or 代墊' using errcode='22023';
  end if;
  if p_amount is not null and abs(p_amount) > 999999999999 then
    raise exception 'amount out of range' using errcode='22023';
  end if;
  if (p_amount is null) <> (kind_value is null) then
    raise exception 'amount and amount_kind must be set together or cleared together' using errcode='22023';
  end if;
  if not exists (select 1 from taskflow.issue i where i.id = p_issue_id and i.workspace_id = w and i.triage_state is null) then
    raise exception 'issue not found' using errcode='P0002';
  end if;
  if p_amount is null then
    delete from public.issue_amount_entries where issue_id = p_issue_id;
    delete from public.issue_amounts where issue_id = p_issue_id;
    return jsonb_build_object('id', p_issue_id, 'amount', null, 'amount_kind', null, 'state', 'cleared');
  end if;
  select e.id into entry_id from public.issue_amount_entries e
   where e.issue_id = p_issue_id order by e.created_at desc, e.id desc limit 1;
  if entry_id is null then
    insert into public.issue_amount_entries(issue_id, amount, amount_kind, created_by, updated_by)
    values (p_issue_id, p_amount, kind_value, v_uid, v_uid) returning id into entry_id;
  else
    update public.issue_amount_entries
       set amount = p_amount, amount_kind = kind_value,
           received_amount = case when kind_value = '應收' then received_amount else null end,
           received_at = case when kind_value = '應收' then received_at else null end,
           updated_at = now(), updated_by = v_uid
     where id = entry_id;
  end if;
  insert into public.issue_amounts (issue_id, amount, amount_kind, updated_at, updated_by)
  values (p_issue_id, p_amount, kind_value, now(), v_uid)
  on conflict (issue_id) do update
  set amount = excluded.amount, amount_kind = excluded.amount_kind, updated_at = now(), updated_by = v_uid;
  return jsonb_build_object('id', p_issue_id, 'entry_id', entry_id, 'amount', p_amount, 'amount_kind', kind_value, 'state', 'applied');
end $$;

create or replace function public.helm_issue_set_receipt_v1(p_issue_id uuid, p_received_amount numeric default null, p_received_at date default null)
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare
  w uuid;
  v_uid uuid := auth.uid();
  entry_id uuid;
  cur_amount numeric;
  recv_date date;
begin
  perform tf_owner_issue_create_20261126_v1.gate();
  w := taskflow_gate.current_workspace();
  if p_issue_id is null then raise exception 'issue id is required' using errcode='22023'; end if;
  if not exists (select 1 from taskflow.issue i where i.id = p_issue_id and i.workspace_id = w and i.triage_state is null) then
    raise exception 'issue not found' using errcode='P0002';
  end if;
  select e.id, e.amount into entry_id, cur_amount from public.issue_amount_entries e
   where e.issue_id = p_issue_id order by e.created_at desc, e.id desc limit 1;
  if p_received_amount is null then
    if entry_id is not null then
      update public.issue_amount_entries
         set received_amount = null, received_at = null, updated_at = now(), updated_by = v_uid
       where id = entry_id;
    end if;
    update public.issue_amounts
       set received_amount = null, received_at = null, updated_at = now(), updated_by = v_uid
     where issue_id = p_issue_id;
    return jsonb_build_object('id', p_issue_id, 'entry_id', entry_id, 'received_amount', null, 'received_at', null, 'state', 'cleared');
  end if;
  if cur_amount is null then raise exception 'amount must be set before receipt' using errcode='22023'; end if;
  if p_received_amount <> cur_amount then
    raise exception 'received amount must equal the amount' using errcode='22023';
  end if;
  recv_date := coalesce(p_received_at, current_date);
  update public.issue_amount_entries
     set received_amount = p_received_amount, received_at = recv_date, updated_at = now(), updated_by = v_uid
   where id = entry_id;
  update public.issue_amounts
     set received_amount = p_received_amount, received_at = recv_date, updated_at = now(), updated_by = v_uid
   where issue_id = p_issue_id;
  return jsonb_build_object('id', p_issue_id, 'entry_id', entry_id, 'received_amount', p_received_amount, 'received_at', recv_date, 'state', 'applied');
end $$;
