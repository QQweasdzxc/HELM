# TS read-model edits (2026-11-30), base: B12 tgz tree web/src/supabase
- read-model.ts: adds leadType, actors, actorOf/actorsOf/relLite, taskProjection(i,prefix,snap) with relations and connection_known, displayStatusLabel (port of live label fn xt: defaults for 7 statuses, preference status_labels, "未命名狀態 N").
- connection.ts: statusLabel calls displayStatusLabel; project: call passes snapshot.
- tsc clean. Not deployed. Files carry upload numeric prefixes.
- Live-bundle parity target: index-repair-candidate.js sha256 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3.
