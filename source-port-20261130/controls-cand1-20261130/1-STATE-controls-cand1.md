# Controls candidate 1 (archive menu + archived tab), 2026-11-30. NOT deployed.
Replay: base index-repair-candidate.js sha256 1abe8e45868f7723c5493fc5be7d43314e30f55ef5cb0c2a912c001c9f3874e3
 -> node apply-delta.mjs (live-delta-2, 8 anchors each exactly once) = delta.js sha256 181b34c3313fce38862ad5cbbf4da75c24e1d55a49264e2d0a530dd15fe1c62d
 -> node flip-controls.mjs delta.js cand1.js (2 anchors once) = cand1.js sha256 a311e5a60be58cf97946cc1505ab153bbf1f6e0612fccd534293711b48525fb4. ESM parse ok.
Only index-repair-candidate.js would change; auth/media/worklog/calendar code untouched except the 8+2 anchored insertions. Rollback: restore base bytes (sha above).
Synthetic replay (archive.mjs, mocks only): archive menu item enabled; archived tab enabled; click archive sends helm_task_op_v1 op=archive {issue_id,version:1}; 0 page errors.
PARTIAL/FAIL: archived tab still shows "Archive data is not connected, not zero." and the board banner "Archive is not connected" remains (an archive-known flag in the UI is still false); card did not leave the board in the mock (mock does not change state). Real backend untested. Archive op against real data NOT run.
