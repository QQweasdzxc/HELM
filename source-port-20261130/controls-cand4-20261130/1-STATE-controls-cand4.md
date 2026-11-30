# Controls candidate 4 (archive flow), 2026-11-30. NOT deployed.
Chain: base index-repair-candidate.js 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3
 -> apply-delta.mjs (live-delta-2) with ops-routes.ts from this dir (adds recovery of pending ops) = delta3.js 510b60c5d21b80aa9af6f5e8667f2ecd3cb256cc31dd84f051e1da9e28a8e14b
 -> flip-controls.mjs (10 anchors, once each) = cand4.js cf227a59512d725ab08cd406303370e191819fdb1c0408959b870156cc4ffc18 (ESM parse ok).
Flips: archive menu item, archived tab, tab count (no "?"), hides static "Archive is not connected" note, empty-state texts, and loads archived list at board load (was hardcoded []; failure shows an error banner, never silent zero).
ops-routes.ts change: when a prior archive/other op is pending (5xx/network), the next write replays the SAME request id once, re-reads state, clears pending, and does NOT send the new request (asks user to re-check).
Stateful synthetic replay (archive2.mjs, mock backend with state; mocks only): conflict(409) -> state unchanged, error shown, pending cleared; archive success -> card leaves board, Archived 1 + item, toast+Undo; reload -> still archived (loaded from archived read); Restore -> back on board, Archived 0; 500 -> state unchanged, "pending" kept; next click replays same request id once, TQ-1 archived, pending empty. 0 page errors.
Known gaps: version-conflict message is the backend text, not the original "該議題已在其他位置更新" mapping; Undo and delete-archived untested; real backend untested; relations/sub-issue/comment/assignee/project/copy controls still disabled; preservation checks only by string counts so far.
Rollback: restore base bytes (sha above).
