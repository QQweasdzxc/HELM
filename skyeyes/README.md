# 光明之眼 skyeyes

現行正式站：https://skyeye-nearby.qq1025.workers.dev/（Cloudflare Worker `skyeye-nearby`，`SKYEYES_AUTH_MODE=on`）

本資料夾是正式站程式的 repo 副本（2026-12-27 批C 對齊，方向只能線上→repo，絕不可用舊版覆蓋線上）：

- `index.html`：頁面（HELM 內嵌 SSO 收 token、獨立站 Google 登入）
- `worker/index.js`：Worker 程式（auth gate：無 token 401、功能開關關閉 403、TDX 代理、cctv ticket）
- `worker/html.js`：Worker 頁面模組（由 index.html 產生，勿手改）

重新部署時 metadata 必須帶 `SKYEYES_AUTH_MODE=on` 並保留既有 secrets（`TDX_CLIENT_ID`、`TDX_CLIENT_SECRET`、`SKYEYES_TICKET_SECRET`、`CWA_API_KEY`、`MOENV_API_KEY`），不可清掉。`/api/cwa` 用 `CWA_API_KEY` 串中央氣象署（F-C0032-001 預報、W-C0033-001 警特報、O-A0002-001 雨量站、E-A0015-001/E-A0016-001 地震）；`/api/aqi` 用 `MOENV_API_KEY` 串環境部環境資料開放平臺 AQX_P_432「空氣品質指標(AQI)」（每小時更新，依定位選最近測站，狀態用官方 status 原文）。兩者皆走既有 gate（登入＋skyeyes 開關），金鑰不進 repo/前端/錯誤訊息。

舊結構（`worker/src/*`、`worker/deploy.py`、`server.py`）已於批C 停用為過時存根，勿再使用。
