# 光明之眼 skyeyes

現行正式站：https://skyeye-nearby.qq1025.workers.dev/（Cloudflare Worker `skyeye-nearby`，`SKYEYES_AUTH_MODE=on`）

本資料夾是正式站程式的 repo 副本（2026-12-27 批C 對齊，方向只能線上→repo，絕不可用舊版覆蓋線上）：

- `index.html`：頁面（HELM 內嵌 SSO 收 token、獨立站 Google 登入）
- `worker/index.js`：Worker 程式（auth gate：無 token 401、功能開關關閉 403、TDX 代理、cctv ticket）
- `worker/html.js`：Worker 頁面模組（由 index.html 產生，勿手改）

重新部署時 metadata 必須帶 `SKYEYES_AUTH_MODE=on` 並保留既有 secrets（`TDX_CLIENT_ID`、`TDX_CLIENT_SECRET`、`SKYEYES_TICKET_SECRET`），不可清掉。

舊結構（`worker/src/*`、`worker/deploy.py`、`server.py`）已於批C 停用為過時存根，勿再使用。
