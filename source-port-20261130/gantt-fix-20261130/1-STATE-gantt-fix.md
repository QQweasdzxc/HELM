# Gantt chunk import repair, 2026-11-30 (deployed to main, commit message "Fix Gantt chunk import...")
- Cause: GanttView-Bdkq0oNH.js imported ./index-DAxkR1PA.js while index.html loads ./index-repair-candidate.js -> two module copies (two React) -> React error 321, white screen.
- Change: that one import specifier only. Export lists of both index files are identical.
- sha256 original (rollback): c52ca2f8f3b29e1db61d04689863de0fd864ed6efedb53fab784c6a5659f8d16
- sha256 fixed (script output): 4024113c971e1c74a1472a2b3cad0b189bd2ae0da3e97af4ac2bf5fc0752c792
- sha256 deployed (GitHub editor adds one trailing newline): bef8b39262987e4b20f55bfe00486a229c516c4f910a09a19d3483e430c0585d
- Verified: local synthetic harness (puppeteer-core, mocked RPC) repro React 321 before, 2 bars/0 errors after; formal site with owner session renders Gantt grid, today marker, 16 rows, console empty. Real-data bars: 0 (not established whether any task has start/due dates). No drag/resize writes tested.
- Not changed: other stale imports (AiChat, mermaid.core, mermaid-parser.core, chunk-2E4U76K2/DU6HZSFF/TLUHSLCS still import ./index-DAxkR1PA.js).
- Rollback: re-commit GanttView-Bdkq0oNH.js.ORIGINAL-rollback to assets/GanttView-Bdkq0oNH.js.
- Uploads by the GitHub web UI prepend numeric prefixes to filenames; strip the "N-" prefix when replaying.
