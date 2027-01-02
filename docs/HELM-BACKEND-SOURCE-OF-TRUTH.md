# HELM 後端事實來源（批 B，2026-12-26 查證）

## 原則
- 雲端部署版是現行真相；改函式先下載雲端原始碼（部署包 source map 抽出）以雲端為底，禁止拿舊 repo 備檔直接部署覆蓋（批 A 同步段差點覆蓋鏡像同步的教訓）。
- repo 是要追上的紀錄：部署後同一批把雲端版推回 repo，兩邊同水平。
- 共用驗證只有一份：`supabase/functions/_shared/helm-auth.ts`（登入、登艦核准、艦長、功能開關、cron 密鑰）。新函式不得再自寫一套。
- `supabase/config.toml` 記錄每支函式 verify_jwt；改它等於改驗證，須明說。

## 現況（2026-12-26 唯讀查證）
| 函式 | 雲端版 | verify_jwt | repo |
|---|---|---|---|
| worklog-google-sync | v58 | false（函式內自驗 session/cron） | 有（PR #260 與雲端一致） |
| helm-vendor-bridge | v10 | true | 有（與雲端逐字一致） |
| helm-invoice-bridge | v1 | true | 有（與雲端逐字一致） |

## ECP 雲端同步清除（2027-01-02 資安健檢 A，艦長拍板）
- helm-ecp-sync：雲端函式 2026-12-29 已刪；2027-01-02 再刪 repo 程式、config.toml 登記與文件金鑰名稱，防止誤部署復活。ECP 帳密不進雲端，同步只走本機中繼（公司內網、手動觸發）。
- helm_ecp_connections 空表（刪前確認 0 筆、無相依物件）一併刪除，migration `20270102_drop_helm_ecp_connections.sql`（含非空即擋護欄）。

## 舊函式裁決（2026-12-31 艦長拍板留1刪5）
- helm-member-drive（雲端 v6、verify_jwt false，函式內自驗登入/登艦核准/功能開關）：保留，雲端原始碼已收編進 repo `supabase/functions/helm-member-drive/`，config.toml 已登記。
- 已刪除：helm-attachment-v2、helm-private-media、helm-trusted-agent、helm-codex-dispatch、helm-codex-webhook（刪前部署包備份於本機私有目錄，可回復）。
- codex 相關 secrets（GITHUB_TOKEN、GITHUB_WEBHOOK_SECRET、GITHUB_REPO）一併清除。

## Migrations
- repo 14 支（20261220–20261226）+ 光明之眼 catalog 1 支待補入 repo。
- 雲端登記表 180 支多屬共用專案其他 app（學習島/股票/zhuge），repo 的 HELM migrations 不在登記表內（多為直接 SQL 套用）。
- 禁止假登記：不得為了好看把沒跑過登記流程的 migration 塞進雲端登記表。要嘛之後統一走登記流程套用新 migration，要嘛維持「repo 檔案 + 套用紀錄」為 HELM 事實來源並在此文件登記每支套用日期。
- 新 migration 套用順序：先 SQL 套雲端並 verify，再推 repo；函式依賴新 RPC 時 SQL 先行、函式後部署。

## 部署與回滾
- 部署前備份雲端部署包（batchB/download_cloud.py + extract_cloud.py）。
- 多檔部署（index.ts + _shared/helm-auth.ts）走 Management API multipart，verify_jwt 照 config.toml，部署後讀回版本與 verify_jwt，並以 access-check/無 token 401 驗證。
- 回滾 = 重新部署備份的雲端原版原始碼。
- Secrets 只記名稱不記值：WORKLOG_SYNC_ENCRYPTION_KEY、WORKLOG_SYNC_SCHEDULER_SECRET、GOOGLE_CLIENT_ID/SECRET 等（完整清單以函式 env 引用為準）。
