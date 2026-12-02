# HELM plugin for DeepSeek Harness

This plugin adds a HELM entry to the DeepSeek Harness sidebar. The entry opens HELM in an embedded panel through the Harness web server.

## Install

Install and run DeepSeek Harness with its Web profile first. From a DeepSeek Harness source checkout, install this folder:

```sh
pnpm dsh plugin --profile web add /absolute/path/to/HELM/integrations/deepseek-harness
```

Restart the Harness Web profile after installing the plugin. HELM defaults to `https://qqweasdzxc.github.io/HELM/`. To use another hosted HELM URL, set `HELM_BASE_URL` in the environment where DeepSeek Harness is launched. It must be an HTTPS URL; plain HTTP is accepted only for localhost development. Do not put credentials in the URL.

## Test

From this directory, run:

```sh
npm test
```

## Limits

DeepSeek Harness and its `@deepseek-ai/dsh-client-ui-sidebar` web client must be installed in the external product. This repository does not install or configure DeepSeek Harness. The plugin redirects the panel to the configured HELM site and does not proxy HELM data or credentials. The integration has not been run end to end in DeepSeek Harness; sign-in, Google OAuth, and Supabase flows inside its embedded webview remain unverified.
