# HELM ops adapter port (reconstructed, 2026-11-30)

Base: `8-HELM-SOURCE-20261126-1552.zip` (11/26 TS tree, from the persistent source recovery package).
This is NOT the live compiled bundle's source: live `index-DAxkR1PA.js` is a later 11/27 build
(media read, shared session) plus a 1.2KB repair patch (`index-repair-candidate.js`). Do not deploy a build of this tree over live.

Contents
- `helm-ts-tree-ops-port-20261130.tgz`: full TS tree with the change (no node_modules, no dist). `tsc --noEmit` clean, `vite build` OK.
- `web-src-vs-20261126-1552.diff`: the change as a diff against the base.
- `ops-routes.ts`, `task-ops.ts`: the new modules (dependency-injected so the same code can be hooked into the live bundle).
- `ops-adapter.mock-test.ts`: 16 mock-RPC checks (front end logic only; not a live or DB test). Build and run:
  `esbuild ops-adapter.mock-test.ts --bundle --platform=node --format=esm --outfile=t.mjs --define:import.meta.env.VITE_HELM_TASK_WRITES='"review-candidate"' --loader:.json=json && node t.mjs`

Targets (existing live RPCs, public schema, authenticated only): helm_task_op_v1, helm_task_assign_v1, helm_task_reads_v1, helm_project_op_v1.
Label: reconstructed. Not written by the original author.
