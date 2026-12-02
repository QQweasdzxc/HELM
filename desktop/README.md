# TRQN HELM desktop shell

This minimal Tauri 2 application opens the hosted HELM web app, `https://qqweasdzxc.github.io/HELM/`, in a native window. The app loads the deployed site at runtime and contains no local copy of the web frontend.

## Local build

Requirements are Rust 1.88 or later, the Tauri 2 CLI, and Tauri's platform build prerequisites. From this directory:

```sh
npm install --global @tauri-apps/cli@2.13.0
tauri icon icon-source.png
tauri build --bundles deb
```

Use `dmg` on macOS and `msi` on Windows. The icon command generates the platform icons referenced by the Tauri config.

## Manual CI build

Run `.github/workflows/desktop-build.yml` with GitHub Actions' `workflow_dispatch` trigger. It builds a macOS DMG, Windows MSI, and Linux DEB, then uploads each as a workflow artifact. It does not publish a GitHub release.

The project does not sign or notarize packages and has no auto-updater. The desktop shell depends on an internet connection to load the hosted website. Google sign-in and the site's Supabase flows have not been tested end to end inside the embedded webview.

