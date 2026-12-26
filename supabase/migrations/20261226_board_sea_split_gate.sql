-- 批A(拆分版,取代 board-sea/01):board_tasks gate + 海門 3 RPC investment gate
--   + 任務卡 3 RPC board+projects gate(2026-12-26 備檔,未套用)
-- 基準:HELM main 4eb5457;雲端現行定義 2026-12-26 唯讀實查(見 README.md)。
-- 原則:功能關閉須伺服器端擋資料。範例對照:worklog RESTRICTIVE policy、
--       vendors RPC(approved + helm_feature_allowed_v1)、mate RPC(FEATURE_DISABLED/42501)。
-- 不刪任何使用者資料;只加 policy、改函式本體(僅插入 gate)、收回 anon/public EXECUTE。

begin;

-- ── 1) board_tasks:RESTRICTIVE feature gate ─────────────────────────────
-- 為何 board AND projects 兩者都要開:
--   * 專案箱 UI 開關 switchId='projects'(assets/helm-core.js),艦長關「專案」要擋得住;
--   * taskflow 後端 gate(tf_owner_*_v1.gate)查的是 'board',艦長關「任務看板」也要擋得住;
--   * helm_feature_allowed 內含登艦核准(app_access_effective_allowed),未核准一併擋。
-- 預設:無 switch 列 = 開(board/projects 非預設關),正常帳號/艦長本人路徑不受影響;
--       2026-12-26 實查 board/projects 無任何 enabled=false 列,套用當下零回歸。
-- 既有 permissive policy(own/ai_board/generic instance)與 approved RESTRICTIVE 全保留,
-- 本 policy 只再收緊,不擴大任何可見範圍。
drop policy if exists board_feature_gate on public.board_tasks;
create policy board_feature_gate on public.board_tasks
  as restrictive for all to authenticated
  using ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true)
  with check ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true);

-- 同批補:任務內容子表直連 REST 同樣會漏(清單/附件),一併擋;只擋 authenticated,
-- postgres/service_role 後台排程(module-c 封存等)不受影響。
drop policy if exists board_feature_gate on public.board_task_checklist_items;
create policy board_feature_gate on public.board_task_checklist_items
  as restrictive for all to authenticated
  using ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true)
  with check ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true);

drop policy if exists board_feature_gate on public.board_task_attachments;
create policy board_feature_gate on public.board_task_attachments
  as restrictive for all to authenticated
  using ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true)
  with check ((select public.helm_feature_allowed_v1('board')) is true
         and (select public.helm_feature_allowed_v1('projects')) is true);

-- ── 2) 金額 RPC 拆分:海門 3 支 investment gate / 任務卡 3 支 board+projects gate ──
-- 現況:5 支皆 SECURITY DEFINER,開頭 perform tf gate(已查 board+核准+session),
--       但未查海門開關 'investment'(helm-core sea switchId='investment');
--       且 ACL 含 PUBLIC(=X)與 anon=X,anon 可直呼(靠 tf gate 擋下,非靠權限)。
-- 拆分(艦長 2026-12-26 拍板「先拆開再觸發」):
--   海門專用:helm_issue_amounts_v1(應收列表/總覽)、add_entry、entry_set_receipt
--             → approved + investment gate。關海門(investment=false,實查 2 人)只擋這 3 支。
--   任務卡專用:set_amount、set_receipt(看板任務卡填代墊/勾已收)
--             → approved + board + projects gate,不查 investment,關海門照常填金額。
--   新增 helm_task_amounts_v1:看板金額標章/任務卡讀取專用(原與海門共用 amounts,
--             不拆讀取的話關海門看板標章會一起被擋),本體與 amounts 逐字相同、gate 換任務卡式。
--   前端 assets/helm-sea-app.js 同步分流(看板 task / 海門 sea,請求分開),sea v20→v21。
-- 本體與雲端現行定義逐字相同,僅插入 gate;tf gate 保留不動。
CREATE OR REPLACE FUNCTION public.helm_issue_amounts_v1()
 RETURNS TABLE(id uuid, number integer, title text, status text, project_title text, amount numeric, amount_kind text, received_amount numeric, received_at date, entry_id uuid, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare w uuid; v_uid uuid:=auth.uid();
begin
  if auth.uid() is null or public.is_app_access_approved() is not true
     or public.helm_feature_allowed_v1('investment') is not true then
    raise exception 'FEATURE_DISABLED: investment' using errcode='42501';
  end if;
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 return query select i.id,i.number,i.title,i.status,p.title,e.amount,e.amount_kind,e.received_amount,e.received_at,e.id,e.created_at
  from taskflow.issue i left join taskflow.project p on p.id=i.project_id
  left join public.issue_amount_entries e on e.issue_id=i.id and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null)
  where i.workspace_id=w and i.triage_state is null order by i.number desc,e.created_at asc limit 1000;
end $function$;


-- 新增:任務卡金額讀取(看板標章/任務卡),gate=board+projects,不查 investment。
-- 本體與 helm_issue_amounts_v1 逐字相同,僅 gate 不同。
CREATE OR REPLACE FUNCTION public.helm_task_amounts_v1()
 RETURNS TABLE(id uuid, number integer, title text, status text, project_title text, amount numeric, amount_kind text, received_amount numeric, received_at date, entry_id uuid, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare w uuid; v_uid uuid:=auth.uid();
begin
  if auth.uid() is null or public.is_app_access_approved() is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('board') is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('projects') is not true then
    raise exception 'FEATURE_DISABLED: projects' using errcode='42501';
  end if;
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 return query select i.id,i.number,i.title,i.status,p.title,e.amount,e.amount_kind,e.received_amount,e.received_at,e.id,e.created_at
  from taskflow.issue i left join taskflow.project p on p.id=i.project_id
  left join public.issue_amount_entries e on e.issue_id=i.id and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null)
  where i.workspace_id=w and i.triage_state is null order by i.number desc,e.created_at asc limit 1000;
end $function$;

CREATE OR REPLACE FUNCTION public.helm_issue_amount_add_entry_v1(p_issue_id uuid, p_amount numeric, p_amount_kind text DEFAULT '代墊'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare w uuid; v_uid uuid:=auth.uid(); new_id uuid;
begin
  if auth.uid() is null or public.is_app_access_approved() is not true
     or public.helm_feature_allowed_v1('investment') is not true then
    raise exception 'FEATURE_DISABLED: investment' using errcode='42501';
  end if;
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 if p_amount is null or p_amount<=0 then raise exception '金額要大於 0' using errcode='22023'; end if;
 if p_amount_kind not in ('應收','應付','代墊') then raise exception '類型不對' using errcode='22023'; end if;
 if not exists(select 1 from taskflow.issue i where i.id=p_issue_id and i.workspace_id=w and i.triage_state is null) then raise exception '找不到任務卡' using errcode='P0002'; end if;
 insert into public.issue_amount_entries(issue_id,amount,amount_kind,created_by,updated_by) values(p_issue_id,p_amount,p_amount_kind,v_uid,v_uid) returning id into new_id;
 return jsonb_build_object('entry_id',new_id,'id',p_issue_id,'amount',p_amount,'amount_kind',p_amount_kind,'state','applied');
end $function$;

CREATE OR REPLACE FUNCTION public.helm_issue_entry_set_receipt_v1(p_entry_id uuid, p_received_at date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare w uuid; v_uid uuid:=auth.uid(); amt numeric;
begin
  if auth.uid() is null or public.is_app_access_approved() is not true
     or public.helm_feature_allowed_v1('investment') is not true then
    raise exception 'FEATURE_DISABLED: investment' using errcode='42501';
  end if;
 perform tf_owner_issue_create_20261126_v1.gate(); w:=taskflow_gate.current_workspace();
 select e.amount into amt from public.issue_amount_entries e join taskflow.issue i on i.id=e.issue_id
  where e.id=p_entry_id and i.workspace_id=w and (e.created_by=v_uid or i.creator_id=v_uid or i.assignee_id=v_uid or e.created_by is null);
 if amt is null then raise exception '找不到這筆代墊' using errcode='P0002'; end if;
 update public.issue_amount_entries set received_amount=amt,received_at=coalesce(p_received_at,current_date),updated_at=now(),updated_by=v_uid where id=p_entry_id;
 return jsonb_build_object('entry_id',p_entry_id,'received_amount',amt,'received_at',coalesce(p_received_at,current_date),'state','applied');
end $function$;

CREATE OR REPLACE FUNCTION public.helm_issue_set_amount_v1(p_issue_id uuid, p_amount numeric DEFAULT NULL::numeric, p_amount_kind text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare
  w uuid;
  kind_value text := nullif(btrim(coalesce(p_amount_kind, '')), '');
  v_uid uuid := auth.uid();
  entry_id uuid;
begin
  if auth.uid() is null or public.is_app_access_approved() is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('board') is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('projects') is not true then
    raise exception 'FEATURE_DISABLED: projects' using errcode='42501';
  end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.helm_issue_set_receipt_v1(p_issue_id uuid, p_received_amount numeric DEFAULT NULL::numeric, p_received_at date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'taskflow'
AS $function$
declare
  w uuid;
  v_uid uuid := auth.uid();
  entry_id uuid;
  cur_amount numeric;
  recv_date date;
begin
  if auth.uid() is null or public.is_app_access_approved() is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('board') is not true then
    raise exception 'FEATURE_DISABLED: board' using errcode='42501';
  end if;
  if public.helm_feature_allowed_v1('projects') is not true then
    raise exception 'FEATURE_DISABLED: projects' using errcode='42501';
  end if;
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
end $function$;

-- ── 3) 收回 anon EXECUTE(必須連 PUBLIC 一起收,否則 anon 經 PUBLIC 仍可呼叫)──
revoke execute on function public.helm_issue_amounts_v1() from public, anon;
revoke execute on function public.helm_task_amounts_v1() from public, anon;
revoke execute on function public.helm_issue_amount_add_entry_v1(uuid, numeric, text) from public, anon;
revoke execute on function public.helm_issue_entry_set_receipt_v1(uuid, date) from public, anon;
revoke execute on function public.helm_issue_set_amount_v1(uuid, numeric, text) from public, anon;
revoke execute on function public.helm_issue_set_receipt_v1(uuid, numeric, date) from public, anon;
grant execute on function public.helm_issue_amounts_v1() to authenticated;
grant execute on function public.helm_task_amounts_v1() to authenticated;
grant execute on function public.helm_issue_amount_add_entry_v1(uuid, numeric, text) to authenticated;
grant execute on function public.helm_issue_entry_set_receipt_v1(uuid, date) to authenticated;
grant execute on function public.helm_issue_set_amount_v1(uuid, numeric, text) to authenticated;
grant execute on function public.helm_issue_set_receipt_v1(uuid, numeric, date) to authenticated;

-- ── 4) 金額表 anon grant 衛生 ────────────────────────────────────────────
-- issue_amounts/issue_amount_entries:RLS 開、0 policy,直連本就全擋;
-- 前端只走上面 6 支 RPC(實查 assets 無直連)。收回 anon 表權限,不動 authenticated。
revoke all on table public.issue_amounts from anon;
revoke all on table public.issue_amount_entries from anon;

commit;
