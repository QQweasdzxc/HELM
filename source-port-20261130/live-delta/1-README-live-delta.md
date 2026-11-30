# live delta (reconstructed, 2026-11-30 10:24)
apply-delta.mjs: takes a pinned live bundle (index-repair-candidate.js, the file the live site loads; base index-DAxkR1PA.js sha256 per recovery PROVENANCE) and adds the ops routes (archive/restore/delete, relations, comment edit/delete, project create/delete/readme/labels) by compiling ops-routes.ts+task-ops.ts and inserting 3 anchored hooks: module-level hook before `var Qt=!0;`, read hook in Vt (archived list, readme), write fall-through in Zt. Each anchor must match exactly once or the script fails.
Replay: npm i esbuild; node apply-delta.mjs <candidate.js> <out.js>
Keeps the 11/27 auth/media code and 11/29 repairs untouched (only 3 insertions).
Verified: anchors match once; ESM parse OK; loaded locally -> login screen, 0 page errors.
NOT verified: logged-in behaviour, RPC round trips against live (mock tests only), assign-by-current-user, relations decoration in list/detail GETs, live rpc errors lack status (pending-op replay stays on for non-network errors).
Not deployed. Not a substitute for the TS reconstruction of the 11/27 layer (route B).
