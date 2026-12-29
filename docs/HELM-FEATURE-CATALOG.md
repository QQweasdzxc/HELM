# HELM 功能清單登記表（批C 對齊、共同大腦地基＋今日甲板更新，2026-12-28）

原則第 6 條「功能清單只有一份」的操作定義：清單分兩層，各有一個事實來源，本文件是對照登記、不是第三份來源。

- **開關層（17 項）**：事實來源是後端 `private.helm_feature_catalog_v1()`（函式、非資料表）。
  艦長大小事開關 UI（`helm_feature_admin_read_v1` 回傳 catalog 渲染）、成員自己的開關
  （`helm_feature_my_switches_v1`）、後端判定（`private.helm_feature_allowed` 查 catalog＋
  `private.helm_feature_switch` 逐人列）全部讀它。新增/改名開關只改這支函式（整份重建的 migration 慣例）。
- **導航箱層（14 項）**：事實來源是 `assets/helm-core.js` 的 `FEATURES`（9 箱＋小水手＋光明之眼＋共同大腦＋今日甲板 extra），
  每箱 `switchId` 指回開關層；不是箱子的 4 個子開關登記在同檔 `SUB_SWITCHES`。
  `FEATURES` 的 switchId（13 個非 null）＋`SUB_SWITCHES`（4 個）＝catalog 17 項。
- **測試副本**：`assets/helm-access.js` 的 `mockCatalog`（`?gate_test=` 模式）是唯一允許的副本，
  須與 catalog 逐項一致（含 sort 序與預設關標記）。

## 對帳表（2026-12-27 唯讀查證：DB catalog 實查 13 列、repo main 510b295）

| sort | feature_id | 中文名 | 層級 | helm-core | 艦長大小事開關 | 前端藏入口 | 後端 gate | 預設 |
|---|---|---|---|---|---|---|---|---|
| 1 | board | 任務看板 | 子開關（專案箱內） | SUB_SWITCHES | 有（讀 catalog） | access FEATURE_SET | board_tasks 等 RLS（board＋projects 雙查）、helm_task_* RPC | 開 |
| 2 | worklog | 航行日誌 | 箱 | worklog | 有 | FEATURE_SET | work_entries RLS、helm_worklog_*／helm_member_worklog RPC | 開 |
| 3 | vendors | 千帆名錄 | 箱 | vendors | 有 | FEATURE_SET | helm_member_vendor_v1 等 RPC | 開 |
| 4 | investment | 海門望潮 | 箱（core key=sea） | sea→investment | 有 | FEATURE_SET | investment_*／helm_issue_amount* RPC（批A拆 gate 後金額歸此） | 開 |
| 5 | skyeye | 天眼鑑庫 | 箱 | skyeye | 有 | 不在 access FEATURE_SET（erp 模組自行處理，未逐行驗） | erp_* RPC、skyeye-photos storage RLS | 開 |
| 6 | shortcuts | 空橋 | 箱 | shortcuts | 有 | FEATURE_SET | helm_ui_prefs RLS（shortcuts-v1） | 開 |
| 7 | projects | 專案 | 箱 | projects | 有 | access 另藏 .helm-projects | board 系 RLS 雙查、helm_project_* RPC | 開 |
| 8 | directory | 同舟名錄 | 箱 | directory | 有 | FEATURE_SET | helm_directory_* RPC | 開 |
| 9 | month_close | 司庫總賬 | 箱（core key=sikuo） | sikuo→month_close | 有 | helm-month-close-info 明確 opt-in（__helmExplicitFeatureOn） | helm_month_close_local_* RPC | **關** |
| 10 | ecp_sync | ECP 同步 | 子開關（航行日誌同步） | SUB_SWITCHES | 有 | 無入口（子功能） | helm-ecp-sync Edge Function 逐人查（cron_punch 豁免已登記）、worklog-google-sync | 開 |
| 11 | mate | 大副 | 子開關（靠港與船員內） | SUB_SWITCHES | 有 | helm-mate featureEnabled('mate') | helm_mate_tasks_v1 RPC | 開 |
| 12 | sailor | 小水手 | extra（9 箱外家人區） | sailor | 有 | FEATURE_SET | helm_sailor_v1 RPC | **關** |
| 13 | skyeyes | 光明之眼 | extra（9 箱外） | skyeyes | 有 | FEATURE_SET | skyeye-nearby Worker 驗 helm_feature_allowed_v1('skyeyes')（批A） | 開 |
| 14 | brain | 共同大腦 | extra（9 箱外） | brain | 有 | FEATURE_SET | helm_brain_* RPC＋helm-brain-gateway 驗 helm_feature_allowed（地基） | **關** |
| 15 | today | 今日甲板 | extra（9 箱外，左欄最上） | today | 有 | FEATURE_SET | helm_today_v1／search／quick_task RPC 驗 today＋逐區查來源開關 | 開 |
| 16 | atlas | 山海圖閣 | extra 專區（9 箱外，可展開） | atlas | 有 | FEATURE_SET＋explicit-on | helm_atlas_template_v1 RPC 同驗 atlas＋atlas_transfer | **關** |
| 17 | atlas_transfer | 調任單Plus | 子開關（山海圖閣內） | SUB_SWITCHES | 有 | FEATURE_SET＋explicit-on | 同上（雙開關才給正式範本） | **關** |

靠港與船員（core key=harbor）是管理入口本身、無開關（switchId=null），艦長大小事在它裡面；
它的子功能大副另有 mate 開關。注意 skyeye（天眼鑑庫）與 skyeyes（光明之眼）只差一個 s，勿混。

## 預設值規則（單一判定點）

`private.helm_feature_allowed`：無逐人列時，`month_close`、`sailor`、`brain`、`atlas`、`atlas_transfer` 預設關，其餘預設開；
同時要求登艦核准（app_access_effective_allowed）且 feature_id 存在於 catalog（查無恆 false）。
艦長大小事顯示預設須與此一致：`helm_feature_admin_read_v1` 對預設關項目回 `default_enabled:false`。

## 新增/修改一個功能開關的完整步驟（一次到位）

1. migration 整份重建 `private.helm_feature_catalog_v1()` 加一列（尾端、sort 接續）；
   若預設關，同步改 `helm_feature_allowed` 排除清單與 `helm_feature_admin_read_v1` 的 default_enabled 標記。
2. `assets/helm-core.js`：是箱子加 `FEATURES` 一列（switchId 指回）；是子功能加 `SUB_SWITCHES` 一列。
3. `assets/helm-access.js`：`mockCatalog` 加一列（照 sort 序）；有左欄入口者加進
   FEATURE_SET／FEATURE_LABEL／FEATURE_NAV_KEY（藏入口），icon 加進 ICON_PATHS。
4. 後端 gate：資料/RPC/Edge Function/Worker 實際查 `helm_feature_allowed(_v1)`，關閉須伺服器端擋（原則第 5 條）。
5. 本表加一列；交付前實測開/關兩態（入口隱藏＋後端拒絕），手機＋桌機。
