#!/bin/sh
# usage: build-candH.sh <base index-repair-candidate.js sha256 1abe8e45...> ; run in a dir holding apply-delta.mjs, ops-routes.ts, task-ops-gated.ts (as task-ops.ts), flip-norel.mjs, shim.js
node apply-delta.mjs base.js deltaG.js && node flip-norel.mjs deltaG.js candG0.js
sed 's/helm\.worklog\.merge\.recorded\.v1:/cand7.helm.worklog.merge.recorded.v1:/;s/helm\.worklog\.metrics\.v1:/cand7.helm.worklog.metrics.v1:/;s/helm\.worklog\.pending\.v1:/cand7.helm.worklog.pending.v1:/;s/helm\.worklog\.words\.v1:/cand7.helm.worklog.words.v1:/;s/trqn\.helm\.personal-board-view\.v1\./cand7.trqn.helm.personal-board-view.v1./;s/trqn\.helm\.personal-navigation\.v1\./cand7.trqn.helm.personal-navigation.v1./;s/trqn_helm_task_pending_20261126_v1/cand7.trqn_helm_task_pending_v1/;s/zhuge_work_memory_ai_suggestion_decisions_v1:/cand7.zhuge_work_memory_ai_suggestion_decisions_v1:/;s/`zhuge_work_memory_merge_decisions_v1:/`cand7.zhuge_work_memory_merge_decisions_v1:/;s/`zhuge_work_memory_merge_stats_v1:/`cand7.zhuge_work_memory_merge_stats_v1:/' candG0.js > candG.js
cat shim.js candG.js > candH.js
sha256sum candG.js candH.js
