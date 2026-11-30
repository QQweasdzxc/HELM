# controls-cand9 state (2026-11-30 ~13:25 CST)

cand9 = cand8 + assignee picker enablement (2 anchors, each matched exactly once).

## Build
- Input: delta6.js chain already applied in cand8.js (sha256 714875ac7e9c75af74eee9214ab70f8244b27434d841c296c4dcf64529b4de15)
- Script: flip-controls9.mjs (superset of flip-controls8.mjs; adds anchors `assignee-detail`, `assignee-select`)
- Output: cand9.js sha256 784fb56368a0c68c37e21cd1e1b98c7ecccdf0ff9c5013afdb0507688e4bcfbf
- Verified delta cand8→cand9 is EXACTLY two hunks, both removals of `disabled` gating:
  1. `disabled:!0,` on the issue-list inline assignee select
  2. `disabled:!0,title:`現有指派可讀，變更尚未接入`,` on the detail-property assignee picker trigger

## Write path (unchanged from cand8 lineage)
- PATCH /api/tasks/{id} {version, assigneeTarget} requires the patch to contain ONLY version+assigneeTarget ("指派需獨立變更，未送出").
- __opsR().assign maps 'current-user'→'self', null/'none'→'none', anything else throws 代理指派尚未接入，未送出 (agent assignment deliberately held; AI scope excluded).
- assignOp → helm_task_assign_v1 {p_request_id, p_issue_id, p_version, p_assignee} through the same pending-request ledger (trqn_helm_ops_pending_20261130_v1); replay uses the SAME request id.

## Mock tests (harness archive2.mjs, ROOT=/downloads/work/c9)
- SC=A9 (detail picker on TQ-2): PASS. Trigger enabled (disabled:false, title cleared). Options: 未指派 / 合成使用者 (me) / Codex Agent. Selecting 合成使用者 sent exactly one ASSIGN op {p_issue_id:...002, p_version:1, p_assignee:'self'}; TQ-2 became member, TQ-1 untouched; no page errors.
- SC=A10 (list inline select on TQ-1, current-user): PASS. Both row selects enabled. One ASSIGN op {p_issue_id:...001, p_version:1, p_assignee:'self'}; TQ-1 became member; no alerts/errors.
- SC=A10 CHGVAL=codex-agent (negative): PASS. No op sent; alert "代理指派尚未接入，未送出"; state unchanged; select reverted.

## Status
- mock-tested only. Real assign writes on real tasks are NOT authorized.
- helm_task_assign_v1 server-side signature verified READ-ONLY 2026-11-30 13:26 CST via Supabase dashboard function list (project lenpbbhwxyyfwgvjcozf): helm_task_assign_v1(p_request_id uuid, p_issue_id uuid, p_version bigint, p_assignee text) returns jsonb, SECURITY DEFINER. Matches the client call exactly. The WRITE itself remains mock-tested only; real assign writes are not authorized.
- Deploying to the formal site is a separate decision; not requested.
