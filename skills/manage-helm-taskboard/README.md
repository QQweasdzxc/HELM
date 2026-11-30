# Manage HELM Taskboard skill

This skill guides agents through HELM task triage, task updates, comments, relations, labels, and project reads using the sibling `helm-taskctl` CLI. It preserves the original manage-taskboard skill's trigger structure and adapts task IDs to HELM.

The original local companion, five-field conversation binding, and worktree operations are marked as unavailable in HELM. The CLI dependency is delivered by issue #5 and must be integrated before use.

Run the static documentation checks from the repository root:

```sh
node --test skills/manage-helm-taskboard/test/*.test.mjs
```

No credentials are included. The skill requires `HELM_SUPABASE_URL`, `HELM_SUPABASE_ANON_KEY`, and `HELM_ACCESS_TOKEN` to be supplied securely at runtime.
