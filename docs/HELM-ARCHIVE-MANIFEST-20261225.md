# HELM 封存清單與融合結案盤點（2026-12-25）

> 融合第 7 批。基準 main PR #246 後（49f3138）。使用者指示：遺留資訊垃圾要移除；可證明無引用才刪，證明不了封存列待查，不刪使用者資料與活引用零件。刪除皆可由 git 歷史回滾。

## 本批實際刪除（逐檔證據）

證據方法：正式 `index.html`／`ERP/index.html`／manifest 載入鏈逐項比對（皆無下列檔）、GitHub code search 全 repo 引用（僅文件提及或測試頁互相引用）、smoke 路徑搜尋無引用。TRON 第 2 批已移除載入並證明無畫面依賴。

### TRON 舊外觀層（12 檔）
- `assets/1-helm-tron-stage44.js`（4,275 bytes）
- `assets/1-helm-tron-stage46c.js`（11,290 bytes）
- `assets/1-helm-tron-stage46e.js`（12,051 bytes）
- `assets/1-helm-tron-stage47.js`（13,552 bytes）
- `assets/1-helm-tron-stage48a.js`（14,327 bytes）
- `assets/10-helm-tron-stage47b.js`（13,950 bytes）
- `assets/3-helm-tron-stage46d.js`（11,552 bytes）
- `assets/helm-tron-stage44b.js`（4,371 bytes）
- `assets/helm-tron-stage45.js`（6,949 bytes）
- `assets/helm-tron-stage45b.js`（6,949 bytes）
- `assets/helm-tron-stage46a.js`（9,852 bytes）
- `assets/helm-tron-stage46b.js`（9,861 bytes）

### legacy 舊覆寫（10 檔）
- `legacy/voyage/15-82-settings-card.js`（47,305 bytes）
- `legacy/voyage/helm-endtime-stage85.js`（2,090 bytes）
- `legacy/voyage/helm-form-polish-stage86.js`（1,611 bytes）
- `legacy/voyage/helm-gcal-status-stage89.js`（3,215 bytes）
- `legacy/voyage/helm-worklog-move-stage91.js`（7,114 bytes）
- `legacy/voyage/helm-worklog-text-stage90.js`（1,810 bytes）
- `legacy/extras/14-81-uiux-card.js`（39,241 bytes）
- `legacy/extras/helm-skin-switch.js`（16,429 bytes）
- `legacy/extras/helm-tour-stage66.js`（12,935 bytes）
- `legacy/extras/helm-zh-polish-stage62.js`（6,129 bytes）

## 封存候選（未刪，待逐檔證據齊全或使用者裁決）

以下不在正式載入鏈，但刪除量大（每檔一次核准）且部分互相引用、可能仍作歷史對照；先封存登記，不冒充已刪。git 歷史本身即封存。

### 根目錄 test/candidate 測試頁（65 檔、0.14 MB）
- `11-stage14-test.html`（2,030 bytes）
- `11-stage47e-test.html`（2,142 bytes）
- `2-3-stage48m-test.html`（2,462 bytes）
- `2-3-stage56-test.html`（2,462 bytes）
- `2-4-stage36-test.html`（2,033 bytes）
- `2-5-stage37-test.html`（2,033 bytes）
- `2-6-stage38-test.html`（2,033 bytes）
- `2-8-stage40-test.html`（2,035 bytes）
- `2-stage10-test.html`（2,029 bytes）
- `2-stage12-test.html`（2,029 bytes）
- `2-stage29-test.html`（2,031 bytes）
- `2-stage2d-test.html`（2,000 bytes）
- `2-stage30-test.html`（2,029 bytes）
- `2-stage31-test.html`（2,029 bytes）
- `2-stage32-test.html`（2,029 bytes）
- `2-stage33-test.html`（2,029 bytes）
- `2-stage34-test.html`（2,031 bytes）
- `2-stage41-test.html`（2,097 bytes）
- `2-stage41c-test.html`（2,098 bytes）
- `2-stage41d-test.html`（2,098 bytes）
- `2-stage42-test.html`（2,097 bytes）
- `2-stage43-test.html`（2,097 bytes）
- `2-stage44-test.html`（2,152 bytes）
- `2-stage46c-test.html`（2,151 bytes）
- `2-stage46e-test.html`（2,151 bytes）
- `2-stage48i-test.html`（2,262 bytes）
- `2-stage5-test.html`（2,028 bytes）
- `2-stage58-test.html`（2,465 bytes）
- `2-stage6-test.html`（2,028 bytes）
- `3-3-stage48k-test.html`（2,462 bytes）
- `3-7-stage39-test.html`（2,033 bytes）
- `3-stage15-test.html`（2,029 bytes）
- `3-stage2b-test.html`（2,000 bytes）
- `3-stage47-test.html`（2,139 bytes）
- `3-stage48a-test.html`（2,141 bytes）
- `3-stage48c-test-fixed.html`（2,267 bytes）
- `3-stage48j-test.html`（2,328 bytes）
- `4-helm-agent-candidate1340.html`（1,661 bytes）
- `4-helm-media-candidate1253.html`（1,647 bytes）
- `4-stage10b-test.html`（2,030 bytes）
- `4-stage35-test.html`（2,031 bytes）
- `4-stage41b-test.html`（2,098 bytes）
- `4-stage46d-test.html`（2,151 bytes）
- `4-stage57-test.html`（2,462 bytes）
- `4-stage5b-test.html`（2,029 bytes）
- `5-candidate-final1305.html`（1,647 bytes）
- `5-stage2-test.html`（1,999 bytes）
- `5-stage2c-test.html`（2,000 bytes）
- `5-stage47b-test.html`（2,140 bytes）
- `5-stage48b-test.html`（2,141 bytes）
- `5-stage5c-test.html`（2,029 bytes）
- `6-stage11-test.html`（2,029 bytes）
- `6-stage11chk-test.html`（2,029 bytes）
- `7-stage13-test.html`（2,029 bytes）
- `7-stage47c-test.html`（2,140 bytes）
- `8-stage9-test.html`（2,028 bytes）
- `9-stage13b-test.html`（2,029 bytes）
- `9-stage47d-test.html`（2,140 bytes）
- `cards-test.html`（3,572 bytes）
- `stage3-test.html`（2,028 bytes）
- `stage3b-test.html`（2,029 bytes）
- `stage45-test.html`（2,148 bytes）
- `stage45b-test.html`（2,149 bytes）
- `stage46a-test.html`（2,149 bytes）
- `stage46b-test.html`（2,149 bytes）

### 根目錄舊主包與舊樣式（>200KB，17 檔、45.63 MB）
- `1-2-1-index-B0Bb1XMC.js`（5,444,568 bytes）
- `1-2-1-index-CBhaILIV.js`（5,444,382 bytes）
- `1-helm-agent-avatar1338.js`（5,286,120 bytes）
- `1-helm-attachments1918.js`（5,301,709 bytes）
- `1-helm-media1253.js`（5,285,860 bytes）
- `1-helm-sidebar-compact1002.css`（300,167 bytes）
- `1-helm-sidebar-refined1014.css`（300,767 bytes）
- `2-1-index-DgsjwgOW.js`（5,434,148 bytes）
- `2-3-2-index-B5cXTZXG.css`（299,299 bytes）
- `2-3-2-index-BeMWo5dC.css`（299,543 bytes）
- `2-helm-attachments1918.css`（302,546 bytes）
- `2-helm-media1253.css`（302,660 bytes）
- `2-helm-media1304.js`（5,286,199 bytes）
- `3-2-index-CA7sDZD9.css`（296,111 bytes）
- `3-helm-agent-avatar1339.css`（303,024 bytes）
- `3-helm-media1304.css`（302,873 bytes）
- `3-helm-reload-only-0849.js`（5,438,088 bytes）

### preview-ts 舊預覽整包（109 檔、5.65 MB）
全 repo code search 僅盤點文件提及；檔名清單以目錄為準，刪除前逐檔再查動態引用。

### assets 歷代世代
assets 共 914 檔、150.82 MB。約 88 個圖表 hashed chunk 為主包動態活引用，**不刪**；其餘歷代 board/docs 世代需依賴圖逐檔證明後才刪，列待查。`assets/archive/` 已是封存區，保留。

## 融合後盤點數字（對照第 0 批）

| 項目 | 第 0 批（PR #240） | 第 7 批（PR #246 後） |
|---|---:|---:|
| index 直接載入 JS/CSS | 49 | 44（JS 36、CSS 8） |
| CSS 層 | 13＋2 內嵌 | 8＋3 內嵌小段 |
| !important（載入檔文字出現，主包本體未計） | 1,209 | 1,016 |
| MutationObserver 文字出現 | 33 | 26（多數已登記註冊表，helper 退回原生各一份） |
| setInterval 文字出現 | 33 | 20 |
| 寫死色碼（載入檔，主包未計） | 1,682 | 1,199（含 core token 原值與資料色） |
| assets | 912 檔 150.77 MB | 914 檔 150.82 MB（刪 TRON 後再減） |
| 根目錄 | 99 檔 45.92 MB | 99 檔 45.92 MB（測試頁與舊主包封存登記未刪） |

## 「融合完成」12 項判定（老實版）

1. 功能清單單一來源：**部分**——helm-core 清單已立、輿圖已讀；左欄/開關仍有各自來源未全收。
2. 三主題同一套 token：**大致達成**——token 入 core 單一來源，ui-extras 等仍有寫死色。
3. 每箱一入口一樣式一權限：**部分**——各箱已改吃 core，ui-extras 全站共用層未碰。
4. 背景刷新單一控制器：**部分**——註冊表已立，定時器仍 20 處多為功能性。
5. 監看註冊表離開卸載：**達成（已登記箱）**；改 A 不影響 B 僅預覽比對、正式機待驗。
6. CSS/!important 預算：**未達標**——8 層、1,016 處，native-metrics 484 與 visual 210 仍靠硬壓。
7. 主包/readable/smoke/index 同源：**部分**——readable 對齊 v11，smoke 既有紅燈未修。
8. 後端關閉直接呼叫被擋：**待查**——同步後端共用驗證未做、雲端版本未查證。
9. 舊包封存清單、刪除逐檔證據：**本批達成登記**；大批舊檔未實際刪除。
10. docs 與現況一致：**大致達成**，本批同步。
11. 正式機逐一實際操作：**未達成**——各批皆預覽比對，待使用者實機驗收。
12. 最近批次未覆蓋、分支最新 main：**達成**（逐批 diff 核對）。

結論：融合 0–7 批程式面完成，但依 12 項定義**尚未全數達標**，不得宣稱融合完全完成。

## 今日甲板前置判定

功能清單、共用 token/元件、監看註冊表已具備，可開始設計；但每箱資料契約、搜尋/提醒權限、後端關閉擋資料待查未清，正式機驗收未過。建議：先實機驗收 0–7 批＋修 smoke，再新增今日甲板；週報不做。

## 追記（2026-12-27 批 C 查證，不改上方 12-25 快照數字）

上方數字是 PR #246 後的歷史快照，保留不改；現況以本追記為準，之後每批只加追記、不回改快照。

- 進度：main 已至 PR #262 合併（#248 小水手 v4、#250–#254 光明之眼進 HELM 與 TDX 代理、#255–#257 smoke 修復、#258–#260 審查批 A 權限補洞、#261–#262 批 B 後端事實來源與共用驗證）。唯一 open PR 為 #119（草稿，待裁決，見批 C notes）。
- 載入：`index.html` 直接載入 45 支（JS 37、CSS 8，另有 icon/manifest 與 3 段內嵌 style）；較第 7 批 44 支多 1 支 `assets/helm-skyeyes.js`（光明之眼）。CSS 仍 8 層。
- 功能開關 catalog：13 列（批 A 補 `skyeyes` 光明之眼 sort 13；`skyeye` 天眼鑑庫 sort 5，勿混）。
- `!important`：1,016 處為 PR #246 後數字；批 A/B 與 skyeyes 新增載入後未重跑，現況待重跑盤點，不以 1,016 當現行精確值（約略量級未變）。MutationObserver／setInterval／寫死色碼同樣待重跑。
- 根目錄：99 檔，test/candidate 測試頁仍 65 檔（未刪）；`preview-ts/` 仍 109 檔、5.65 MB（未刪）。封存候選清單仍有效，刪除屬批 E。
- `assets/`：2026-12-27 以目錄清單查得最上層 903 檔＋2 目錄（archive、erp-native）、150.73 MB；與上方 914 檔、150.82 MB 計數口徑不同（是否含子目錄），待以同一口徑重跑後再更新，不直接相減宣稱減少。
- `legacy/`：上方已刪 10 檔的目錄現已不存在（code search `path:legacy` 無結果）；封存候選中 legacy 段落視為已結案。
- 12 項判定更新：第 7 項 smoke 紅燈已修（PR #255–#257，main smoke 轉綠）；第 8 項後端擋資料由「待查」改為「部分」——批 A 補光明之眼後端開關、專案／海門 gate 拆分、同步逐人查開關，批 B 共用驗證收斂；逐功能關閉後直接呼叫全擋仍待實機逐項驗證，不宣稱全達標。第 10 項 docs 一致性由批 C 本批同步中（原則補 skyeyes、本追記、REFACTOR 載入數）。其餘判定（ui-extras 未融合、!important 未達標、大批舊檔未刪、正式機待驗）不變。

## 追記（2026-12-28 批 E 備齊，未觸發）

- 基準 main `ffc3837`（PR #271 合併版）。封存候選實查仍在：根目錄測試頁 65 檔、舊主包與舊樣式 17 檔、preview-ts 109 檔，合計 191 檔、51.42 MB；逐檔大小與上方清單一致（preview-ts 以目錄清單為準）。
- 引用證據（2026-12-28 重跑）：正式 `index.html`／`ERP/index.html`／manifest／smoke 皆無候選檔名與 preview-ts 引用；GitHub code search 抽查 preview-ts、舊主包、測試頁僅文件提及，舊主包僅被同批候選測試頁引用（整批一起停用無懸空引用）。
- 刪除路徑老實講：snapshot 批次推送不能刪檔；逐檔 delete_file 需 191 張核准卡，不可行。本批備法比照批 C skyeyes 舊結構：一次推送把 189 檔內容換成停用存根（約 4 張卡），體積幾乎全清、檔名留作墓碑，git 歷史可回滾；不冒充真刪除。preview-ts 內 2 支 PNG 為二進位、文字推送碰不了，留待真刪除時一併處理。
- assets 歷代世代（903 檔、150.75 MB，含約 88 活 chunk）本批不動：需依賴圖逐檔證明，列 E2 待查，不亂刪活引用。

## 追記（2026-12-31 批 E2 assets 歷代依賴盤點）

- 基準 main `09f1385`（PR #318 合併，brain v6／sea v24／voyage v29／atlas v3）。
- 方法：以 index.html／ERP/index.html／google-calendar-connect.html／skyeyes/index.html／manifest 為入口，遞迴追 assets 檔名引用（含 Vite chunk 動態 import 字面檔名、天眼 SCRIPTS 清單、根目錄活 CSS 引用）；另查 tests/smoke、docs 與全 repo 其他目錄引用。assets 共 984 檔 153.3 MB，活引用 173 檔（含根 CSS 引用的 2-helm-dark-attachment1130.css）全保留不動。
- 結果：807 檔可證明無活引用，內容換停用存根（比照批 E，snapshot 不能真刪、檔名留墓碑、git 歷史可回滾），移除約 141.7 MB。未動 index／版號／smoke（PR #319 隨機測試 smoke 進行中）。
- 封存候選（證明不了、本批不動）：`assets/1-1-8-helm-docs-cards-order.js`（tests/voyage-snapshots.mjs 以此檔名作 fixture 攔截）、`assets/GanttView-Bdkq0oNH.js`（僅被 helm/assets 舊主包引用，該包無入口載入，保守保留）、`assets/archive/README.md`（docs 提及，屬文件）、`assets/archive/skyeye/5-zxing-js-LICENSE.txt`（授權文字保留）。真刪除需逐檔 delete_file 或另找批次路徑，待裁決。
