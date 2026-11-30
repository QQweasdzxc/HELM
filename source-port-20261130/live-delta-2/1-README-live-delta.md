# live delta (reconstructed, 2026-11-30 10:24)
apply-delta.mjs: takes a pinned live bundle (index-repair-candidate.js, the file the live site loads; base index-DAxkR1PA.js sha256 per recovery PROVENANCE) and adds the ops routes (archive/restore/delete, relations, comment edit/delete, project create/delete/readme/labels) by compiling ops-routes.ts+task-ops.ts and inserting 3 anchored hooks: module-level hook before `var Qt=!0;`, read hook in Vt (archived list, readme), write fall-through in Zt. Each anchor must match exactly once or the script fails.
Replay: npm i esbuild; node apply-delta.mjs <candidate.js> <out.js>
Keeps the 11/27 auth/media code and 11/29 repairs untouched (only 3 insertions).
Verified: anchors match once; ESM parse OK; loaded locally -> login screen, 0 page errors.
NOT verified: logged-in behaviour, RPC round trips against live (mock tests only), assign-by-current-user, relations decoration in list/detail GETs, live rpc errors lack status (pending-op replay stays on for non-network errors).
Not deployed. Not a substitute for the TS reconstruction of the 11/27 layer (route B).

## Update 10:27
- Delta now also: uses createRpc (rpc-http.ts) so HTTP status/pgcode survive (4xx business rejection clears pending, 5xx/network/unparseable keeps pending and replays same request id); PATCH assigneeTarget -> ops.assign; list/detail GET decorated with relations. Mock tests: rpc.test.ts 7 PASS (mock only).
- FINDING: the live compiled UI hard-codes disabled controls (disabled:!0 + "尚未接入" titles): archive menu item, archived tab, relation add/remove (3+1), sub-issue create, comment edit/delete menu, assignee picker, recurrence (2), new project, project files, copy issue. The adapter hooks alone do NOT enable any of them. A delta must also flip these in the minified UI, or the UI must come from the TS tree (where they are gated by taskWrites). 
- Route B status: STILL the target. Meaning: build UI from TS tree with taskWrites on, and port the 11/27 auth/media connection layer into the tree, then compare against the pinned live bundle. Not yet done (the 11/27 layer is not in any recovered source). The anchor delta is an interim, reviewable bridge, not the final maintenance route.
