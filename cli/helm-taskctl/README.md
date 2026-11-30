# helm-taskctl

`helm-taskctl` is a dependency-free Node.js command line client for the task and project operations exposed by HELM. It calls the same authenticated Supabase RPC endpoints used by the HELM frontend. Task writes include the current revision, use a unique request ID, and read back committed changes.

## Requirements

- Node.js 20 or later
- A verified HELM user session
- `HELM_SUPABASE_URL`
- `HELM_SUPABASE_ANON_KEY`
- `HELM_ACCESS_TOKEN`

Provide the values through the process environment or a secure secret manager. The CLI does not save credentials. Access tokens can expire, in which case provide a current token before running another command.

## Run

From the repository root, run a command with Node:

```sh
node cli/helm-taskctl/helm-taskctl.mjs issue list
node cli/helm-taskctl/helm-taskctl.mjs issue show TQ-123 --json
node cli/helm-taskctl/helm-taskctl.mjs issue create --title "Prepare release" --status todo --priority high
node cli/helm-taskctl/helm-taskctl.mjs issue update TQ-123 --title "Review release"
node cli/helm-taskctl/helm-taskctl.mjs issue move TQ-123 --status in_progress
node cli/helm-taskctl/helm-taskctl.mjs issue priority TQ-123 --value urgent
node cli/helm-taskctl/helm-taskctl.mjs issue due-date TQ-123 --date 2026-12-15
node cli/helm-taskctl/helm-taskctl.mjs comment add TQ-123 --body "The checklist is ready."
node cli/helm-taskctl/helm-taskctl.mjs issue archive TQ-123
node cli/helm-taskctl/helm-taskctl.mjs issue restore TQ-123
node cli/helm-taskctl/helm-taskctl.mjs issue relation add TQ-123 --type blocks --issue TQ-124
node cli/helm-taskctl/helm-taskctl.mjs issue label add TQ-123 --label release
node cli/helm-taskctl/helm-taskctl.mjs project list
```

Issue references use the configured HELM prefix and task number, such as `TQ-123`, or the task UUID. Supported status values are read from the workspace with the built-in statuses as a fallback. Priority values are `none`, `urgent`, `high`, `medium`, and `low`. Use `--json` for structured output.

`issue show` includes comments. The `comment list`, `comment update`, `comment delete`, and `attachment list` commands are also available. Comment edits require both an issue reference and a comment ID. Label changes require an existing label in the task's project catalog. `issue tree` accepts `--direction ancestors|descendants` and `--depth N`. Project README commands are `project readme get PROJECT_ID` and `project readme set PROJECT_ID --content TEXT` or `--file PATH`.

## Original taskctl command coverage

The reference contains 24 commands from `cli/taskctl.mjs` at commit `9d1446df`.

| Original command | HELM CLI coverage | Reason |
| --- | --- | --- |
| `project list` | Implemented as `project list` | Reads projects from the HELM workspace RPC. |
| `project create` | Implemented as `project create --name NAME` | Uses the project operation RPC. |
| `project map` | Not available | Device checkout paths belong to the local companion, which the static HELM site does not provide. |
| `project readme` | Implemented as `project readme get/set` | Uses the HELM project operation RPC. |
| `cloud login` | Not available | Sign-in uses the browser's Google PKCE flow. The CLI accepts an existing access token. |
| `cloud status` | Not available | This command reports a local companion session. HELM's browser session is not a companion session. |
| `cloud logout` | Not available | The command clears a local companion session. It does not apply to the CLI's supplied token. |
| `issue list` | Implemented as `issue list` | Reads current tasks and the archive list. |
| `issue get` | Implemented as `issue get` or `issue show` | Reads task details and comments. |
| `issue create` | Implemented as `issue create` | Supports title, description, status, priority, project, start date, and due date. |
| `issue update` | Implemented as `issue update` | Supports title, description, priority, start date, and due date. |
| `issue move` | Implemented as `issue move` or `issue status` | Uses HELM's versioned status move operation. |
| `issue archive` | Implemented as `issue archive` | Uses HELM's archive operation and confirms the archived task on readback. |
| `issue restore` | Implemented as `issue restore` | Uses HELM's restore operation and confirms the active task on readback. |
| `issue tree` | Implemented as `issue tree` | Traverses parent and child task IDs from HELM's task read responses. |
| `issue relation` | Implemented as `issue relation add/remove` | Supports parent, blocks, blocked-by, and related links. |
| `comment list` | Implemented as `comment list` | Reads comments for a task. |
| `comment add` | Implemented as `comment add` | Creates a comment and checks that it was returned on readback. |
| `comment update` | Implemented as `comment update` | Requires an issue ID and comment ID so the target version can be read first. |
| `comment delete` | Implemented as `comment delete` | Requires an issue ID and comment ID so the target version can be read first. |
| `attachment list` | Implemented as `attachment list` | Lists attachments on a task. |
| `attachment download` | Not available | The app's private attachment flow requires a signed media transfer lifecycle that this CLI does not implement. |
| `attachment upload` | Not available | Upload and record reconciliation are handled by the app's private media flow. |
| `context current` | Not available | Current project and checkout context are local companion features. |

The CLI supports listing, showing, creating, updating, moving, changing priority and due dates, adding comments, archiving, restoring, editing relations and labels, and listing projects. It does not manage worktrees, thread bindings, attachments, local companion state, or Google sign-in.

## Tests

Run the offline tests from this directory:

```sh
npm test
```

The tests replace `fetch` with an in-memory mock. They do not contact Supabase or change any HELM data.
