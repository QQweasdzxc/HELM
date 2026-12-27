# HELM 全站補丁盤點（2026-12-24）

> 盤點基準：GitHub `QQweasdzxc/HELM` 最新 `main`，PR #240 合併後，commit `d2e9c272f4bd630f5f1766ad487eca46e04e63a7`。
> 本輪只盤點：沒有改 HELM 程式、沒有刪檔、沒有推 PR、沒有新增「今日甲板」。
> 融合進度：使用者 2026-12-24 核准開始，第 0 批（本文件凍結進 repo＋過時 docs 同步）與第 1 批（共用骨架 `assets/helm-core.js`／`helm-core.css`：token、共用元件、功能清單單一來源、監看/掛載註冊表）已落地；第 2 批（PR #242 主題/CSS）、第 3 批（PR #243 同舟/空橋/小水手/千帆）、第 4 批（PR #244 海門/司庫/天眼/靠港）、第 5 批（PR #245 航行日誌前端改吃 helm-core、監看登記註冊表）、第 6 批（專案看板外掛層 board-cols/kbcards/sitemap/nav-order/review-unread/thread-link 改吃 helm-core、監看登記註冊表；主包 bundle 本體不重寫）已落地；第 7 批封存刪除待推進。資訊垃圾已清：kbcards 空 @media 規則、sitemap 同規則死宣告 border-radius:0、REFACTOR readable 過時文案；證明不了的舊包/測試頁/歷代 chunk 列第 7 批封存候選,不亂刪活引用。同步後端（worklog-google-sync／helm-ecp-sync）共用驗證收斂未部署：repo 與雲端部署版本一致性未查證前不改後端程式，避免 repo/雲端漂移，列待查。
> 使用者順序已記錄：先盤點並融合完畢，再新增「今日甲板」；週報不做。

## 先講結論

HELM 現在不是壞掉，而是「功能都長出來了，但身上有三代衣服」：

1. **主程式包（bundle）**：最早的看板本體，像整台機器封在一個大箱子裡。
2. **歷代 stage 補丁層**：每次加功能，在外面再掛一支程式，靠載入順序與監看畫面變化把功能接上去。
3. **最近整盒模組**：同舟、千帆、海門、航行日誌、小水手等，已開始一箱一檔，但仍各自寫樣式、各自監看、各自接權限。

所以融合不是重寫全部，也不是刪掉看不懂的檔案。正確順序是：先把共用骨架收成一套，再一箱一箱把舊覆寫搬進該箱的正式模組，最後才封存或刪除歷代舊包。

### 最重要的數字

| 項目 | 數量 | 白話意思 |
|---|---:|---|
| `index.html` 直接載入 | 49 支 JS/CSS（另有 icon/manifest） | 打開 HELM 就先載入這麼多層 |
| 直接載入 JS | 36 支 | 主程式包之外，還有 35 支外掛式功能 |
| 直接載入 CSS | 13 層，另有 2 段寫在 index 裡的樣式 | 後面的樣式蓋前面的 |
| 直接載入程式總量 | 約 2.52 MB、16,135 行（主包壓縮後行數少） | 不含動態載入的圖表零件 |
| `assets/` 全部 | 912 個檔案、150.77 MB | 大多是歷代舊主包與圖表零件世代 |
| `assets/` 被 index 直接載入 | 45 檔、2.59 MB | 其餘 867 檔、148.18 MB 不是全部可刪，約 88 個圖表零件是活的 |
| 根目錄 | 99 檔、45.92 MB | 65 個 test/candidate 測試頁，8 個 5 MB 級舊主包 |
| `preview-ts/` | 109 檔、5.65 MB | 舊預覽整包，與正式站分開 |
| 強制覆蓋 `!important` | 載入檔中共 1,209 處 | 「不管前面怎麼寫，聽我的」出現太多次 |
| 畫面監看 `MutationObserver` | 載入檔中共 33 處 | 很多功能靠盯畫面變化才知道要出現 |
| 定時器 `setInterval` | 載入檔中共 33 處 | 背景刷新還不是全部共用一個節奏 |
| 寫死顏色 | 載入檔中共 1,682 處色碼 | 三主題靠大量覆蓋，不是全部吃同一套顏色表 |
| Supabase Edge Functions | repo 內 4 支、共 7,397 行 | Google 同步一支就 5,404 行 |
| Smoke 檢查 | 1 支 6,369 行 | 檢查很多，但本身也長成巨型補丁 |

> 上面是文字出現次數統計，不等於每個都真的有問題；它用來找「哪裡最像補丁」，融合時逐項驗證。

## 名詞白話

- **bundle（主程式包）**：把很多程式壓成一大包。改它最危險，因為看板本體、登入、設定、部分功能都在裡面。
- **stage**：歷代開發批次編號。檔名有 stage 不代表可刪，現在很多 stage 檔就是正式功能本體。
- **overlay／覆寫層**：在原畫面上再蓋一層自己的頁面或樣式。以前常用，現在定案是內建頁面、左欄保留。
- **readable（可讀副本）**：把壓縮主包展開給人看的副本，不上線；它必須跟上線主包同源，否則會改錯地方。
- **MutationObserver（畫面監看器）**：一直盯畫面有沒有變，變了就把自己的按鈕或頁面塞回去。用太多會頓，也容易改 A 影響 B。
- **`!important`（強制覆蓋）**：樣式打架時硬壓過去。少量可用，太多代表樣式來源沒有收斂。
- **token（設計變數）**：顏色、間距、圓角先取名字，全站共用；換主題只換變數，不逐頁改色。
- **RLS／RPC**：Supabase 後端權限與函式。前端把入口藏起來不算，後端也要擋。
- **smoke**：自動檢查程式，模擬開頁面點功能，確認沒壞。

## 載入鏈：現在誰蓋誰

### JS 順序

1. **同步前置 4 支**（不等其他，先執行）：
   `helm-ui-extras.js` → `1-1-helm-themes-stage60.js` → `1-helm-tron-stage48a.js` → `helm-access.js`
   - 主題先決定、舊 TRON 樣式再注入、權限門禁在主包前。
   - 風險：順序有語意，不能隨手重排。
2. **defer 外掛層約 31 支**：同舟、看板欄位、背景刷新、同步、未讀、天眼入口、專案摘要、偏好、左欄排序、Codex、千帆、海門、空橋、節日、大副、小水手、打卡、模型、HIG、航行設定、航行日誌、舵台輿圖、左欄自動收合、順序同步、司庫等。
   - 這些多半等主包畫面出現後，用監看器把入口與頁面掛進去。
3. **主包 module**：`assets/4-helm-board-native-start-name-v11.js`（1,385,959 bytes）＋ `rolldown-runtime-QTnfLwEv.js`。
   - 主包再動態載入約 26 個第一層圖表零件，零件再引用約 62 個第二層；這約 88 檔是活的，不能因 index 沒寫就刪。
   - 主包引用 `repair/caller-stepup.mjs`、`repair/helm-auth-bridge.mjs`、`repair/host-mount.mjs`，所以 `repair/` 不是封存區。
4. **動態載入**：
   - 同舟匯入時載 `assets/xlsx.full.min.js`。
   - 天眼入口載 `assets/erp-native/` 其他模組與 `erp-next/vendor/zxing-reader-3.1.6.js`。
   - 海門投資用 iframe 載股票網站，共用 HELM 登入訊息。

### CSS 順序（後蓋前）

`index-Dn9226Vh.css`（主包樣式）→ mobile-focus → dark-attachment → `helm-hig-themes-v3.css` → inline-attachment → `1-2-2-helm-themes-stage60.css` → kbcards-v2 → kbcards-order → issue-amount → `helm-voyage.css` → `helm-visual-stage97-v19.css` → detail-amount → `helm-native-metrics.css`（最後）。

另外多支 JS 會再注入自己的 `<style>`，等於 CSS 之外還有第二套樣式來源。

誰最常硬蓋：
- `helm-native-metrics.css`：1,005 行、`!important` 542 處。它是最後一層，左欄 44、底部 16、可用性多半靠它壓住前面。
- `helm-voyage.css`：196 行、`!important` 147 處。航行設定／艦長大小事舊樣式。
- `1-helm-tron-stage48a.js`：141 行、注入樣式 `!important` 121 處、色碼 207 處。舊外觀層仍在同步前置。
- 主包 CSS `index-Dn9226Vh.css`：231,891 字元、幾乎壓成 2 行、色碼 393 處、尺寸 3,428 處。
- `helm-visual-stage97-v19.css`：914 行、`!important` 73 處。

分類：**合併**。先建立單一 token 與共用元件，再逐層把規則搬回所屬箱子；不能直接刪層。風險：高。驗證：三主題、手機 390、桌機 1440、逐箱與相鄰箱。

## 全站逐區盤點

### 共用骨架／左欄／舵台輿圖

- 活檔案：`helm-ui-extras.js`（1,122 行）、`helm-nav-order-stage64.js`、`helm-nav-autohide.js`、`helm-sitemap.js`（舵台輿圖，439 行）、`helm-prefs.js`、`helm-refresh-controller.js`、`helm-order-sync.js`、`helm-sync-stage72.js`、`helm-review-unread-stage78.js`、`helm-project-summary-stage79.js`、`helm-metric-clean-stage84.js`、`helm-hig-stage88.js`。
- 補丁訊號：`helm-ui-extras.js` 監看器 3、定時器 3、強制覆蓋 67、色碼 160；多支小檔各自監看左欄、各自存 localStorage。
- 分類：**合併**成「功能清單單一來源＋左欄控制器＋背景刷新控制器＋偏好單一入口」。`helm-prefs.js` 已是偏好收斂方向，保留並擴大。
- 風險：高（改 A 影響 B 的源頭）。驗證：左欄排序跨裝置、數字不壓六點、星收合、百分比只在舵台、背景刷新不打斷輸入。

### 登入／權限／功能開關／艦長大小事／靠港與船員

- 活檔案：`helm-access.js`（909 行，權限唯一模組方向）、主包內登入與設定、`repair/` 3 支橋接、`helm-voyage.css`、艦長頁 fixed 定位。
- 補丁訊號：access 色碼 181、尺寸 423、定時器 3、監看器 1；舊 access stage41–43 已封存於 `assets/archive/`，不要再改封存檔。
- 原則要求：功能清單只有一份、開關只在艦長大小事、關閉後伺服器端擋資料。repo 內可盤前端與部分後端函式；雲端每個功能是否真的被後端擋，列待查。
- 分類：**保留** access 單一入口，**合併**艦長頁樣式與功能清單來源，**封存**舊 access。風險：高。驗證：關功能後入口消失＋直接呼叫後端也被擋、艦員連點權限格不跳。

### 三主題／PWA icon／manifest

- 活檔案：`1-1-helm-themes-stage60.js`（408 行）、`1-2-2-helm-themes-stage60.css`、`helm-hig-themes-v3.css`、`1-helm-tron-stage48a.js`、三款 SVG icon、`6-helm.webmanifest`。
- 已融合：主題值域收斂 native／hig-dark／christmas；分頁 favicon 與 theme-color 跟主題換；聖誕導航與元素全站。
- 未融合：TRON 舊層仍同步載入並大量強制覆蓋；兩份 themes CSS 並存；manifest 目前是聖誕綠底與 `?v=xmas1224`，但使用者已定案原生主畫面 icon 不改、節後要換回品牌版；PNG icon 是否全換 repo 內只能看檔案，不能證明手機主畫面已更新。
- 分類：**合併**主題成單一 token 檔，**刪除候選** TRON 死規則（逐條證明無畫面依賴後），**保留**分頁 icon 跟主題、主畫面原生穩定。風險：中高。驗證：三主題逐頁、切回淺／深無殘留、PWA 重新加入主畫面。

### 專案／看板

- 活檔案：主包、`3-helm-board-cols-start-unified.js`（1,176 行）、kbcards 兩層 CSS、thread-link、review-unread、project-summary。
- 補丁訊號：board-cols 強制覆蓋 50、監看器 1、定時器 1；主包內看板、狀態、拖曳、資料存取混在一起；readable 副本 2,285,255 bytes、約 71k 行。
- 已對齊：`src/readable/README.md` 現在寫來源是上線 v11；smoke 也引用 v11 6 處。比 12-19 盤點時進步。
- 分類：**保留**主包與 readable 同源流程，**合併**欄位／狀態／卡片樣式進看板模組，**封存**歷代 board/docs/index 舊包。風險：最高。驗證：拖曳不重整、狀態管理、空欄、跨裝置順序、mermaid 圖卡。

### 同舟名錄

- 活檔案：`helm-directory.js`（401 行）＋匯入時 xlsx。
- 狀態：相對乾淨，獨立模組、無監看器、無定時器；樣式仍由 JS 注入，色碼 43。
- 分類：**保留**模組，**合併**樣式 token 與共用卡片。風險：低中。驗證：手機一欄、網頁小卡、長職稱不擋名字、匯入防呆、成員唯讀。

### 航行日誌／航行設定／Google／ECP

- 活檔案：`helm-log-cards.js`（1,030 行）、`helm-voyage-gcal-drive1.js`（1,009 行）、`helm-voyage.css`、`2-helm-holidays-stage55.js`、`helm-punch-mark.js`、`helm-models-stage87.js`。
- 已融合：日誌樣式單一來源、三欄 16、建議卡說明、智慧預填、同步百分比、節日只顯示、打卡第一筆。
- 補丁訊號：log-cards 強制覆蓋 34、監看器 2、定時器 2、尺寸 336；voyage CSS 強制覆蓋 147；設定與日誌仍分兩套樣式來源。
- 後端：`worklog-google-sync/index.ts` 5,404 行；`helm-ecp-sync/index.ts` 847 行。repo 可盤程式，雲端部署版本、排程、憑證狀態、實際同步結果待查。
- 分類：**合併** voyage 三層樣式與設定／日誌共用元件；後端先拆共用驗證／錯誤格式，不改同步邏輯。風險：高。驗證：工時規則、午休順延、ECP 任務關聯、請假不套任務、鏡像同步百分比、正式機手機滑動。

### 千帆名錄

- 活檔案：`helm-vendor.js`（571 行）＋ `supabase/functions/helm-vendor-bridge/index.ts`（754 行）。
- 補丁訊號：監看器 1、色碼 35、尺寸 105；表單已掛回頁內。
- 分類：**保留**整盒模組，**合併**卡片／表單共用元件與 token。風險：中。驗證：只放大鏡搜尋、點開展開、寫回試算表讀回、刪除、關開關後端擋。

### 海門望潮

- 活檔案：`helm-sea-app.js`（1,255 行）、issue-amount、detail-amount、`helm-invoice-bridge`（392 行）。
- 補丁訊號：色碼 127、尺寸 385、innerHTML 14、監看器 1；五分頁、投資 iframe、應收、訂閱、發票都在一支大檔。
- 分類：**合併**內部分區成子模組但保持一箱一入口；共用金額／卡片／分段控制。風險：中高。驗證：四卡齊平、投資免登入、只看公司還欠多少、發票對獎、寫後讀回。

### 天眼鑑庫

- 活檔案：`assets/erp-native/` 14 檔、223,352 bytes；index 直接載 3 支，entry 動態載其餘；`ERP/index.html` 獨立殼；`erp-next/` 只剩轉址與解碼器。
- 不一致：index 載 entry `?v=25`，ERP 殼載 `?v=24`；ERP 殼 theme-color 仍舊黃 `#f5bd62`，icon 沒跟聖誕／原生決策同步。
- 分類：**保留** erp-native 活鏈，**合併**版本與主題來源，**封存** archive/skyeye 與 erp-next 舊覆寫。風險：高（盤點現場不能壞）。驗證：手機掃 QR、沒 QR 拍照、座位圖、總覽數字、ERP 殼不載主包。

### 司庫總賬

- 活檔案：`helm-month-close-info.js`（876 行）。檔名看不出司庫，是命名補丁。
- 補丁訊號：監看器 1、尺寸 96；內建頁面已修正，不再彈窗覆蓋。
- 分類：**保留**邏輯，**合併**命名／樣式／共用表格，之後改名需同批更新載入與 smoke。風險：中高（財務正確性）。驗證：上傳下載、數字對 Final、手機表格、產出有問題改輸入重跑。

### 空橋

- 活檔案：`helm-shortcuts.js`（392 行）。
- 補丁訊號：監看器 2、innerHTML 6；同步已改逐筆合併。
- 分類：**保留**，**合併**共用卡片與監看註冊。風險：中。驗證：新增／改名／刪除／排序跨裝置、空狀態左欄不消失。

### 小水手

- 活檔案：`helm-sailor.js`（375 行）。
- 補丁訊號：監看器 3、強制覆蓋 2、色碼 35、尺寸 103；已改內建頁面、左欄保留。
- 分類：**保留**私人功能與開關，**合併**圖表／表單共用元件。風險：中（家人資料權限）。驗證：只開給家人、同事看不到、儀表板與曲線、手機表單不切欄。

### 大副／Codex／其他外掛

- `helm-mate.js` 230 行仍載入，但浮鈕已隱藏；`helm-codex-handoff-stage65.js`、`helm-codex-panel-stage77.js` 仍載入。
- 分類：**保留或封存待裁決**。沒作用的功能不應長期載入；但先確認是否仍有入口與使用者。風險：低中。驗證：關閉後無入口、無背景請求、其他箱不受影響。

### 背景刷新／observer／定時重跑

- 現況：有 `helm-refresh-controller.js`，但載入檔仍有監看器 33 處、定時器 33 處；access、ui-extras、log、punch、order-sync 等各有節奏。
- 原則：背景更新不打斷前台、間隔只有一個全站設定。
- 分類：**合併**成單一刷新控制器＋監看註冊表；每箱只登記「畫面出現時掛載、離開時卸載」。風險：高。驗證：打字不被清、焦點不跳、捲動不跑、延遲幾秒後仍正常、網站不頓。

### Supabase／Edge Functions／RPC／RLS

repo 內可盤：
- `helm-ecp-sync` 847 行：打卡、同步、憑證、建議卡等 action 混一支。
- `worklog-google-sync` 5,404 行：連接、診斷、預覽、衝突、排程、鏡像全混一支，是後端最大補丁。
- `helm-vendor-bridge` 754 行、`helm-invoice-bridge` 392 行。
- `supabase/migrations/` 11 檔、48,047 bytes：功能開關、天眼照片、同舟、海門、小水手、打卡、同步綁定等。
- 前端載入檔 `.from(` 108 處、`.rpc(` 9 處，主包佔多數。

repo 內盤不到、列待查：
- Supabase 雲端實際部署的 Edge Function 版本是否與 repo 一致。
- 每張表 RLS、每個 RPC 權限、排程 cron、secret 是否齊全。
- Google／ECP 憑證與同步健康狀態。
- 每個功能關閉後，後端是否真的擋資料。

分類：**合併**共用驗證／錯誤／權限檢查，**保留**同步邏輯先不重寫。風險：最高。驗證：寫後讀回、關開關直接呼叫被擋、同步筆數對帳、失敗白話常駐。

### 部署／smoke／docs

- 部署：repo 內 workflow 只有 smoke、CodeQL、desktop build；沒有 GitHub Pages 部署 workflow，Pages 設定在 GitHub 雲端，列待查。
- Smoke：`tests/smoke/helm-smoke.mjs` 6,369 行，PR 與 main push 會跑；另有天眼掃描／路由／版本檢查。檢查覆蓋廣，但單檔巨型、維護本身像補丁。
- Docs 不一致：
  - `HELM-REFACTOR.md` 基準停在 2026-12-19 PR #143，載入鏈仍寫舊 access／invest／ai-summary。
  - `HELM-PRINCIPLES.md` 仍有「功能艙區」、八個受管功能、聖誕日期等舊說法，與 9 箱、左欄 44、原生 icon 定案需同步。
  - `HELM-DESIGN-AUDIT-20261224.md` 寫 voyage 三層與原生數值豁免待下一批，仍是未完成清單。
  - archive README 寫 erp-native 20 檔，現在目錄清單是 14 檔，數字過時。
- 分類：**合併** docs 成單一現況來源，smoke 拆成共用工具＋逐箱檢查。風險：中。驗證：docs 與 index 載入鏈逐項對得上，smoke 指向線上檔。

### 歷代舊包／測試頁／封存

- `assets/` stage 命名 125 檔、97.15 MB；93 檔大於 1 MB、共 122.71 MB。
- 根目錄 65 個 test/candidate、8 個舊主包 42.92 MB。
- `preview-ts/` 109 檔、5.65 MB。
- `assets/archive/` 已封存舊 access 與各箱舊覆寫；`legacy/voyage/` 6 檔、`legacy/extras/` 4 檔。
- 重複 SHA：root＋assets 共 14 組，真正同內容重複不多；大問題是「同功能不同世代整包複製」，不是同檔重複。
- 分類：先**封存清單**，證據齊全才**刪除**。圖表 hashed chunk 不刪，先建依賴圖。風險：刪除高、封存低。驗證：index、主包 mapDeps、測試頁、ERP 殼、smoke、docs 都無引用。

## 分類總表

| 類別 | 內容 | 風險 | 融合方式 |
|---|---|---|---|
| 保留 | 主包＋readable 同源、repair 橋接、約 88 活圖表零件、erp-native 活鏈、access 單一入口、prefs、refresh-controller、各箱現行模組 | 中高 | 不刪，先登記依賴 |
| 合併 | token、三主題、卡片／按鈕／表單／表格、功能清單、左欄、刷新／監看、權限檢查、錯誤訊息、docs | 高 | 共用骨架先行，逐箱搬入 |
| 封存 | 舊 stage 主包、測試頁、preview-ts、legacy、archive 舊覆寫、舊 icon 世代 | 低 | 移封存清單，保留取代關係 |
| 刪除 | 證據齊全的死規則、TRON 無用規則、重複測試頁、無引用非 chunk 舊檔 | 高 | 最後一批，逐檔證據＋smoke＋正式機驗證 |

## 融合順序

### 第 0 批：凍結盤點與驗證地圖
- 產出載入鏈、依賴圖、封存候選清單、每箱驗證清單。
- 檔案方向：只加 docs／清單，不動功能。行數小增。

### 第 1 批：共用骨架
- 單一 token：顏色、間距 4/8、圓角、點擊 44、底部 16。
- 共用元件：卡片、按鈕、輸入、表格、分段控制、空狀態、錯誤提示。
- 功能清單單一來源：左欄、開關、舵台輿圖、名稱同步。
- 刷新／監看註冊表：一個間隔、一個掛載／卸載規矩。
- 檔案方向：新增少數共用檔，後續每箱刪重複；短期行數可能小增，整體下降。

### 第 2 批：主題與 CSS 層
- TRON、themes-stage60、hig-themes、visual、voyage、native-metrics 逐層搬回 token／所屬箱。
- 目標：13 層 CSS 收斂，`!important` 大幅下降；不承諾一次到一層。
- 驗證：三主題逐頁、左欄、航行日誌下方 16、相鄰箱。

### 第 3 批：低風險箱整盒
- 同舟、空橋、小水手、千帆。
- 每箱一入口、一樣式來源、一權限檢查、一驗證清單。

### 第 4 批：中高風險箱整盒
- 海門、司庫、天眼、靠港與艦長大小事。
- 財務、盤點、權限逐項對帳與直接呼叫驗證。

### 第 5 批：航行日誌與同步後端
- voyage 三層壓一層；Google／ECP 後端拆共用驗證與錯誤，不改同步規則。
- 驗證鏡像、百分比、打卡、工時規則、失敗常駐。

### 第 6 批：專案主包
- 看板欄位／狀態／卡片從外掛與主包收斂；readable、smoke、index 同批對齊。
- 這批最危險，最後做，行為不變。

### 第 7 批：封存與刪除
- 舊主包、測試頁、preview、legacy、死規則。
- 每檔附無引用證據；刪除後重跑盤點與 smoke。

## 「融合完成」定義

同時滿足才算完成，不能只看畫面漂亮：

1. 功能清單只有一份，左欄／開關／舵台輿圖／名稱同步。
2. 三主題共用同一套 token，逐頁套齊，切回無殘留。
3. 每箱一入口、一樣式來源、一權限檢查；新功能內建頁面、左欄保留。
4. 背景刷新只有一個間隔與控制器，不清輸入、不搶焦點、不跳捲動。
5. 監看器有註冊表，離開頁面會卸載；改 A 不影響 B 有實測證據。
6. CSS 層數與 `!important` 有明確預算並達標，不再靠最後一層硬壓。
7. 主包、readable、smoke、index 版號同源一致。
8. 後端每個功能關閉後直接呼叫也被擋；寫後讀回才報成功。
9. 歷代舊包有封存清單；刪除檔逐檔有無引用證據。
10. docs 原則、重構守則、設計審視與程式現況一致。
11. 正式機手機＋桌機、三主題、空狀態、連點拖曳、延遲後、相鄰箱逐一實際操作通過。
12. 最近幾批功能未被覆蓋，分支以最新 main 為底。

## 之後新增「今日甲板」的前置條件

使用者已定順序：融合完畢再新增。新增前至少要先有：

1. **功能清單單一來源**：今日甲板不新增第 10 箱，只是入口；它讀原 9 箱，不另建資料。
2. **每箱資料契約**：專案逾期／待驗收、航行打卡／工時、海門應收、天眼待查等，每項寫清來源、權限、更新時間、點了去哪。
3. **權限一致**：某功能被關閉，今日甲板也不能偷看該箱摘要。
4. **提醒規矩**：只提醒真的要處理、處理完自動消失、不每天吵；週報不做。
5. **搜尋權限**：全站搜尋只能搜使用者有權看的箱子，結果標明在哪一箱。
6. **快速新增路由**：右上角「+」只進原本箱子填，不另做一套表單。
7. **共用元件與 token**：今日甲板直接用融合後骨架，不再疊新補丁層。
8. **驗證**：手機＋桌機、三主題、空狀態、權限關閉、背景刷新不打斷、相鄰箱不受影響。

## 待查清單（不要假裝盤到）

- Supabase 雲端 Edge Function 部署版本、RLS、RPC、cron、secret。
- GitHub Pages 部署設定與實際傳播版本。
- Google／ECP 同步雲端健康、憑證到期、排程是否真的跑。
- 每個功能開關關閉後，後端是否逐一擋資料。
- 手機主畫面 icon 實際顯示；repo 檔案不等於已安裝捷徑更新。
- 本機 clone 曾觸發執行風險檢查；本輪沒有執行 repo 程式、沒有跑 smoke，只做唯讀文字盤點與 GitHub 連接器讀取。

## 證據附件

- `loaded-files-stats.csv`：49 支直接載入 JS/CSS 的行數與補丁訊號統計。
- 載入順序以本報告「載入鏈」為準，來源是 PR #240 後 `index.html`。


## 融合進度（2026-12-25 第 7 批）

第 0–7 批已依序合併（PR #241–#246 與本批）。封存清單、刪除證據、結案數字與 12 項判定見 `docs/HELM-ARCHIVE-MANIFEST-20261225.md`。老實結論：程式面收斂完成，12 項定義未全達標（smoke 紅、同步後端待查、ui-extras 未碰、正式機待驗、大批舊檔封存登記未刪）；今日甲板待實機驗收與 smoke 修復後再新增。

## 追記（2026-12-27 批 C 查證，不改上方 12-24 盤點快照）

上方數字與逐區狀態是 PR #240 後（2026-12-24）的歷史快照，保留不改；現況以本追記與封存清單追記為準。

- 融合 0–7 批後續：PR #248 小水手 v4、#250–#254 光明之眼（9 箱外 extra、左欄內建可拖曳、TDX 代理）、#255–#257 smoke 修復轉綠、#258–#260 審查批 A（海門／任務卡 gate 拆分、光明之眼 SSO＋後端開關、同步逐人查開關）、#261–#262 批 B（後端事實來源文件、共用驗證 `_shared/helm-auth.ts`、vendor/invoice/ecp 改吃共用驗證）。main 已至 PR #262；唯一 open PR 為 #119 草稿（待裁決）。
- 數字現況（2026-12-27 查證）：index 直接載入 45 支（JS 37、CSS 8；盤點時 49 支、第 7 批 44 支，+1 為 skyeyes）；CSS 8 層＋3 段內嵌；功能開關 catalog 13 列（含 skyeyes）；repo Edge Functions 4 支＋`_shared`；`supabase/migrations/` 15 檔；根目錄 99 檔、test/candidate 65 檔未刪；`preview-ts/` 109 檔未刪。
- 待重跑（不沿用舊數字當現況）：`!important`（1,016 為 PR #246 後值）、MutationObserver、setInterval、寫死色碼、assets 遞迴檔數／大小、各檔行數。重跑口徑照原盤點（載入檔文字出現、主包本體未計）並註明基準 PR。
- 原「待查清單」更新：雲端 Edge Function 版本與 repo 一致性已於批 B 查證（見 `docs/HELM-BACKEND-SOURCE-OF-TRUTH.md`；雲端另有 6 支 helm-* 不在 repo，待艦長裁決）；每功能關閉後後端是否擋資料已部分補洞（批 A），逐項實機驗證未完；GitHub Pages 設定、Google／ECP 同步健康、手機主畫面 icon 仍待查，不宣稱已驗。
- 今日甲板前置：仍待實機驗收與批 C–E 推進後再新增；週報不做（不變）。
