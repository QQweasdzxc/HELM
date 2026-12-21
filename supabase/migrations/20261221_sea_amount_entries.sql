create table if not exists public.issue_amount_entries(
 id uuid primary key default gen_random_uuid(),
 issue_id uuid not null,
 amount numeric not null,
 amount_kind text not null check (amount_kind in ('應收','應付','代墊')),
 received_amount numeric,
 received_at date,
 created_by uuid,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 updated_by uuid
);
alter table public.issue_amount_entries enable row level security;
insert into public.issue_amount_entries(issue_id,amount,amount_kind,received_amount,received_at,created_by,updated_by)
select a.issue_id,a.amount,a.amount_kind,a.received_amount,a.received_at,a.updated_by,a.updated_by from public.issue_amounts a
where not exists(select 1 from public.issue_amount_entries e where e.issue_id=a.issue_id);
create or replace function public.helm_issue_amount_add_entry_v1(p_issue_id uuid,p_amount numeric,p_amount_kind text default '代墊')
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare w uuid; v_uid uuid:=auth.uid(); new_id uuid;
begin
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 if p_amount is null or p_amount<=0 then raise exception '金額要大於 0' using errcode='22023'; end if;
 if p_amount_kind not in ('應收','應付','代墊') then raise exception '類型不對' using errcode='22023'; end if;
 if not exists(select 1 from taskflow.issue i where i.id=p_issue_id and i.workspace_id=w and i.triage_state is null) then raise exception '找不到任務卡' using errcode='P0002'; end if;
 insert into public.issue_amount_entries(issue_id,amount,amount_kind,created_by,updated_by) values(p_issue_id,p_amount,p_amount_kind,v_uid,v_uid) returning id into new_id;
 return jsonb_build_object('entry_id',new_id,'id',p_issue_id,'amount',p_amount,'amount_kind',p_amount_kind,'state','applied');
end $$;
create or replace function public.helm_issue_entry_set_receipt_v1(p_entry_id uuid,p_received_at date default null)
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare w uuid; v_uid uuid:=auth.uid(); amt numeric;
begin
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 select e.amount into amt from public.issue_amount_entries e join taskflow.issue i on i.id=e.issue_id
  where e.id=p_entry_id and i.workspace_id=w and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null);
 if amt is null then raise exception '找不到這筆代墊' using errcode='P0002'; end if;
 update public.issue_amount_entries set received_amount=amt,received_at=coalesce(p_received_at,current_date),updated_at=now(),updated_by=v_uid where id=p_entry_id;
 return jsonb_build_object('entry_id',p_entry_id,'received_amount',amt,'received_at',coalesce(p_received_at,current_date),'state','applied');
end $$;
drop function if exists public.helm_issue_amounts_v1();
create function public.helm_issue_amounts_v1()
returns table(id uuid,number integer,title text,status text,project_title text,amount numeric,amount_kind text,received_amount numeric,received_at date,entry_id uuid)
language plpgsql stable security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare w uuid; v_uid uuid:=auth.uid();
begin
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 return query
  select i.id,i.number,i.title,i.status,p.title,e.amount,e.amount_kind,e.received_amount,e.received_at,e.id
  from taskflow.issue i
  left join taskflow.project p on p.id=i.project_id
  left join public.issue_amount_entries e on e.issue_id=i.id
    and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null)
  where i.workspace_id=w and i.triage_state is null
  order by i.number desc, e.created_at asc
  limit 1000;
end $$;
drop function if exists public.helm_issue_amounts_v1();
create function public.helm_issue_amounts_v1()
returns table(id uuid,number integer,title text,status text,project_title text,amount numeric,amount_kind text,received_amount numeric,received_at date,entry_id uuid,created_at timestamptz)
language plpgsql stable security definer set search_path to 'pg_catalog','public','taskflow' as $$
declare w uuid; v_uid uuid:=auth.uid();
begin
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 return query select i.id,i.number,i.title,i.status,p.title,e.amount,e.amount_kind,e.received_amount,e.received_at,e.id,e.created_at
  from taskflow.issue i left join taskflow.project p on p.id=i.project_id
  left join public.issue_amount_entries e on e.issue_id=i.id and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null)
  where i.workspace_id=w and i.triage_state is null order by i.number desc,e.created_at asc limit 1000;
end $$;
