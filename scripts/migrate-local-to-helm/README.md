# Local Taskboard to HELM migration

This one-time importer reads a schema version 2 export created by the original `chuspeeism/dashi-taskboard` project. It imports tasks, comments, project labels, and task relations into HELM. Project names are matched case-insensitively; an unmatched source project is created so its tasks and labels keep their grouping.

## Create an input export

In the original Taskboard checkout, export its local SQLite database and attachment directory with the original migration command:

```sh
npm run cloud:data -- export \
  --database .data/taskboard.sqlite \
  --attachments .data/attachments \
  --output /absolute/path/to/taskboard-export
```

The importer reads `manifest.json` and the `data/projects.json`, `data/tasks.json`, `data/comments.json`, and `data/task_relations.json` files. Keep the export private; it contains personal task content. The attachment payloads are not uploaded by this tool.

## Dry run and apply

From this directory, the default command reads only the export files and prints counts. It does not contact HELM and does not require credentials:

```sh
node migrate-local-to-helm.mjs --input /absolute/path/to/taskboard-export
```

To apply, supply these environment variables in the shell that runs the command:

- `HELM_SUPABASE_URL`
- `HELM_SUPABASE_ANON_KEY`
- `HELM_ACCESS_TOKEN`

Then run:

```sh
node migrate-local-to-helm.mjs --input /absolute/path/to/taskboard-export --apply
```

The importer requires a verified HELM user session. It skips tasks whose trimmed titles already exist in HELM, along with source tasks already archived or deleted. Unsupported source statuses become `todo`; unsupported priorities become `none`. It creates missing destination projects and labels, and attributes imported comments to the authenticated HELM user. It never deletes data. If an apply stops partway through, inspect HELM before rerunning; already created titles will be skipped.

## Not covered

Attachments, project readmes, archived tasks, original authors and assignees, worktree/thread bindings, recurrence, source task identifiers, and other device-specific metadata are not migrated. Relations are imported only when both endpoint tasks are new in the current run. The first dry-run count is based on the export alone; apply additionally checks current HELM titles and skips matches.

## Tests

Run the offline tests with:

```sh
npm test
```

The tests use a temporary schema-version-2 export and mocked `fetch`; they do not contact Supabase.
