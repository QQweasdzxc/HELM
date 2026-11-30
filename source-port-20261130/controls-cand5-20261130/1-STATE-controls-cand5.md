# Controls candidate 5 (complete archive flow), 2026-11-30. NOT deployed. Supersedes cand4.
Chain: base index-repair-candidate.js 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3
 -> live-delta-2 apply-delta.mjs run with ops-routes.ts + task-ops.ts from this dir = delta5.js f413d2d472c6c9e35ffe42687a5084427ba49d09465ce90dccdf5c60a9b805cd
 -> flip-controls.mjs (11 anchors, each once) = cand5.js cb024cb03cb31f9231e57d165497241bf943dc4bedac3fbbe8fc1e41ec8f5ca8. ESM parse ok. Rollback: base bytes.
Pending-op protocol (ops-routes.ts write wrapper): after an ambiguous failure (5xx/network) the pending record is kept. The next write first reads back state: archive/restore already visible -> pending cleared, NOT resent; not visible -> replay same request id once, re-read; replay failure keeps pending. delete_archived is never auto-replayed: read back only, pending cleared, user told whether it took effect. In all cases the user's new action is NOT sent and the message says so.
409/"version conflict" errors map to the original VERSION_CONFLICT text via the original error class.
Synthetic stateful replay results (archive2.mjs; SC unset=A, B, C, D), all mocks, 0 page errors:
A: 409 -> original wording, state unchanged; archive -> leaves board, Archived 1; reload persists; Restore -> back, Archived 0.
B: 500 not applied -> pending kept; next click replays same request id once, state archived, pending empty, new action not sent.
C: 500 after applied -> readback confirms, only 1 archive POST for that task, pending cleared; Undo restores via restore op.
D: delete 500 -> readback says not applied, no auto-resend; delete success -> removed from archived.
Gantt on cand5+fixed chunk 4024113c...c792: renders, 2 synthetic bars, 0 errors.
UNPROVEN: server-side idempotency of p_request_id on helm_task_op_v1 (no evidence in recoverable sources; needs a disposable-task test), real backend behavior, version numbers after replay in real data, functional auth refresh/media/worklog/calendar on the candidate (only Gantt + board/list rendering checked).
Remaining controls untouched.
