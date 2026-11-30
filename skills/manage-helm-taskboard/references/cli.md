# helm-taskctl CLI

`helm-taskctl` is a dependency-free Node.js 20+ command line client. It reads the URL, anonymous key, and verified access token from `HELM_SUPABASE_URL`, `HELM_SUPABASE_ANON_KEY`, and `HELM_ACCESS_TOKEN`. It does not save credentials. Tests use mocked `fetch` and do not contact Supabase.

Run commands from the HELM repository root:

```sh
node cli/helm-taskctl/helm-taskctl.mjs --help
node cli/helm-taskctl/helm-taskctl.mjs issue list --json
```

## Projects

```sh
node cli/helm-taskctl/helm-taskctl.mjs project list --json
node cli/helm-taskctl/helm-taskctl.mjs project create --name NAME --json
node cli/helm-taskctl/helm-taskctl.mjs project readme get PROJECT_ID
node cli/helm-taskctl/helm-taskctl.mjs project readme set PROJECT_ID --content TEXT
node cli/helm-taskctl/helm-taskctl.mjs project readme set PROJECT_ID --file PATH --if-version N
```

Project path mapping requires a local companion and is not available through HELM.

## Issues

```sh
node cli/helm-taskctl/helm-taskctl.mjs issue list [--project ID] [--status STATUS] [--archived] [--json]
node cli/helm-taskctl/helm-taskctl.mjs issue show ID [--json]
node cli/helm-taskctl/helm-taskctl.mjs issue create --title TITLE [--description TEXT] [--status STATUS] [--priority PRIORITY] [--project ID] [--due-date YYYY-MM-DD] [--json]
node cli/helm-taskctl/helm-taskctl.mjs issue update ID [--title TITLE] [--description TEXT] [--priority PRIORITY] [--due-date YYYY-MM-DD]
node cli/helm-taskctl/helm-taskctl.mjs issue move ID --status STATUS
node cli/helm-taskctl/helm-taskctl.mjs issue priority ID --value PRIORITY
node cli/helm-taskctl/helm-taskctl.mjs issue due-date ID --date YYYY-MM-DD
node cli/helm-taskctl/helm-taskctl.mjs issue archive ID
node cli/helm-taskctl/helm-taskctl.mjs issue restore ID
node cli/helm-taskctl/helm-taskctl.mjs issue tree ID --direction ancestors|descendants --depth N
```

Identifiers use the configured HELM prefix and task number, such as `TQ-123`, or a task UUID. Supported statuses come from the workspace, with the built-in values `backlog`, `todo`, `in_progress`, `in_review`, `blocked`, `done`, and `canceled` as fallback. Priority values are `none`, `urgent`, `high`, `medium`, and `low`. Use `--json` for structured output.

## Comments, relations, and labels

```sh
node cli/helm-taskctl/helm-taskctl.mjs comment list ID [--json]
node cli/helm-taskctl/helm-taskctl.mjs comment add ID --body TEXT
node cli/helm-taskctl/helm-taskctl.mjs comment update ID COMMENT_ID --body TEXT
node cli/helm-taskctl/helm-taskctl.mjs comment delete ID COMMENT_ID
node cli/helm-taskctl/helm-taskctl.mjs issue relation add ID --type parent|blocks|blocked_by|related --issue RELATED_ID
node cli/helm-taskctl/helm-taskctl.mjs issue relation remove ID --type parent|blocks|blocked_by|related --issue RELATED_ID
node cli/helm-taskctl/helm-taskctl.mjs issue label list ID
node cli/helm-taskctl/helm-taskctl.mjs issue label add ID --label NAME
node cli/helm-taskctl/helm-taskctl.mjs issue label remove ID --label NAME
node cli/helm-taskctl/helm-taskctl.mjs attachment list ID
```

Comment update and delete require the issue ID and comment ID so the current comment version can be read. Label changes can attach or detach an existing label from the task's project catalog. Attachments can be listed, but transfer is not available in this CLI.

## Original Taskboard-only operations

The following original `taskctl` operations depend on local companion behavior that HELM's hosted app does not expose:

- `context current` and `project map` need the device's current working directory and local repository mapping.
- `cloud login`, `cloud status`, and `cloud logout` configure a local companion session. HELM instead uses its browser Google PKCE sign-in and a verified access token supplied to the CLI.
- Native five-field `threadBinding`, external session traceability, and worktree branch/path operations are not available in HELM.
- Attachment upload and download use the web app's private media flow and are not implemented here.

The CLI reports an uncertain write with its request ID and asks the operator to read HELM before repeating. Do not resend an operation whose result is not confirmed.
