---
name: manage-helm-taskboard
description: Manage HELM tasks and helm-taskctl setup when the request names HELM, TRQN HELM, or helm-taskctl, or the conversation already establishes HELM as the target. Not for GitHub, Phabricator, other external trackers, or unrelated product docs.
---

# Manage HELM Taskboard

This skill serves the HELM task and project workflow.

Apply the workflow below only to work explicitly targeting HELM or already established as belonging to it in the conversation. A task identifier, repository, or generic request to manage tasks, sync status, or add comments does not establish that scope. For GitHub, Phabricator, or another external tracker, use that system's tools and workflow. Do not copy external issues into HELM unless the user asks for that operation. When the target is unclear, clarify it before running `helm-taskctl`.

Within that scope, use `helm-taskctl` for every HELM project, issue, relation, label, and comment operation. Use JSON output when reading or changing task state. Use the exact issue identifier returned by HELM or supplied in the prompt. HELM identifiers look like `TQ-123`, but do not assume a prefix or derive an identifier from a title.

Open only the relevant section of [references/cli.md](references/cli.md) when command syntax is needed.

## Select the CLI and authenticate

- The CLI is delivered by the sibling issue for row 47 at `cli/helm-taskctl/helm-taskctl.mjs`. That PR must be integrated before using this skill in a checkout.
- Run the exact CLI from the HELM repository root with Node.js 20 or later. The CLI requires `HELM_SUPABASE_URL`, `HELM_SUPABASE_ANON_KEY`, and `HELM_ACCESS_TOKEN` in the process environment.
- Use the user's existing secure environment bindings. Never request or print token values in chat, command output, or repository files.
- A session token may expire. Stop on an authentication error and ask the user to refresh it through secure environment settings.
- Do not guess a different Supabase URL or use another account when the configured values fail.

## HELM task limitations

HELM's hosted task workflow does not provide the original Taskboard's local companion or its local-only conversation binding and worktree integration.

- The CLI cannot bind an issue to the current Codex conversation. An `in_progress` status alone does not prove that this conversation owns the task. If ownership is unclear or another person may be working on it, stop and clarify before changing it.
- The CLI cannot inspect or select a checkout from task context and cannot create or manage a task worktree. Use only the checkout and branch the user specified. Ask before starting a separate Git branch when the user has not specified a branch workflow.
- Do not pass thread IDs, worktree paths, attachment writes, or companion options. HELM does not expose them through this CLI.

## Core workflow

1. For an existing issue, first run `issue show` and `comment list`. Read the description and comments before deciding whether to start. Treat the latest comment as current requirements, including returned work. If a comment says to wait, not execute, or not start, stop and report without changing task state.
2. Treat `backlog` as not approved for execution. Do not claim or move it unless the user explicitly authorized that task. If work may start, move a claimable `todo` to `in_progress` before changing task files. Since HELM has no conversation binding, continue only when task ownership is clear from the user's request or an explicit assignment.
3. If a move fails because the task changed, read the task and comments again. Reconcile changed requirements and ownership before any new attempt. Stop if another person claimed it, the task is archived, the service is unavailable, or the conflict remains.
4. For a new durable requirement, use `project list` to find the exact project named by the user. Stop if the result is ambiguous. Search that project's issues before creating one. Update a matching issue instead of creating a duplicate. Do not track trivial requests.
5. Execute only the requested work in the user's specified checkout and branch. HELM cannot supply a worktree or conversation binding.
6. Verify the requested operation path. Add a comment with the changes, verification result, outcome, and remaining risks. Read the issue again, then move it to `in_review`.
7. Move an issue to `done` only after the user explicitly accepts it or asks to complete it. Use `blocked` when work cannot continue and `canceled` when it will not continue.

## Other operations

- Run `project readme get PROJECT_ID` to inspect project architecture, constraints, and conventions before planning complex tasks.
- Keep the project README focused on root overview and conventions. Store detailed multi-page documentation in the local repository's `docs/` folder.
- Preserve existing issue scope when adding requirements or acceptance details.
- Add only relations needed by the work. Use parent for contained work, `blocks` or `blocked_by` for dependencies, and `related` for close association.
- Read an issue again before writing a comment or relation. The CLI sends the current task revision and stops when HELM reports a conflict.
- The CLI lists attachments, but it does not upload or download them. Use the HELM web app for an attachment only when the user requests that operation.
