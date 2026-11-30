# controls-cand10-20261130
Route B candidate 10 of the HELM controls series (built on cand9).
- Base: pinned live bundle index-repair-candidate.js (sha256 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3)
- Script: flip-controls10.mjs = flip-controls9 + 4 anchors, each matched exactly once:
  1. copy-menu: 建立副本（尚未接入） -> 建立副本 (disabled flip)
  2. project-create-menu: 新增專案尚未接入 -> enabled (Connect Jira stays disabled)
  3. readme-tab: 專案檔案尚未接入 -> enabled
  4. labels-panel-picker: third Pm property-control disabled:!0 -> disabled:!1
- Output cand10.js sha256 2b8b7a97e1820e183659aa71459a05b35866d9cd238ec10d5721224c3f0c9a3f
- cand9->cand10 delta verified = exactly those 4 hunks.
Mock verification (harness archive2.mjs, c10 root):
- SC=A11 project create: PASS. Menu item enabled, dialog, one helm_project_op_v1 {op:project_create,title:'合成新專案'}, project appears in sidebar.
- SC=A12 project readme: PASS. Tab enabled, readme_get fired, content rendered, edit->blur->readme_save {version:3,new content}, mock stored v4, refetch OK.
- SC=A13 labels picker: PASS. Detail picker enabled, popover lists 合成標籤 (from selected project catalog), click -> exactly one update RPC p_patch {label:{id:b0000000-...-b1,detach:false}}; refetch shows label on TQ-2.
Pending/untested:
- Copy-menu A14 scenario not yet run (flip verified by exact delta only; create shim allows clean copies, throws on labels/agent/recurrence).
- Property-control panel picker (the flipped 3rd Pm) does not render in the tested full-detail page state; same Pm component + same PATCH path verified via detail picker. Render location untested.
- Stray alert '附件結果待確認，請先查回' seen at end of some A13 runs: mock-side artifact, under characterization; not confirmed product regression.
No real-backend writes beyond the approved TQ-143 scope. Formal site untouched.
