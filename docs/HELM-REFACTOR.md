# HELM 重構守則（bundle 副本對齊＋歷代 stage 封存）

> 盤點基準：main `d2e9c27`（PR #240 合併後，2026-12-24）；2026-12-27 批 C 追記至 PR #262 合併後現況。全站盤點與融合順序見 `docs/HELM-FUSION-INVENTORY-20261224.md`（含追記）；融合 0–7 批已落地，審查批 A（權限補洞）／批 B（後端事實來源）已合併，批 C docs 對齊、批 D 補丁融合、批 E 封存刪除依序推進；實機驗收與上述批次完成前不新增「今日甲板」。
> 本文件是「怎麼改才不會再疊出新一代 stage」的守則，不是功能規格；
> 與 `docs/HELM-PRINCIPLES.md` 衝突時，以原則文件為準並先回報。

## 1. 現在的載入鏈（事實，2026-12-27 查證 PR #262 後）

`index.html` 直接載入 45 支 JS/CSS（37 JS＋8 CSS，另有 icon/manifest 與 3 段內嵌 style；融合第 1 批起最前面加共用骨架 `helm-core.js`／`helm-core.css`，第 2 批移除 TRON 載入並把 CSS 14 層收斂為 8 層，第 7 批後為 44 支，光明之眼 `helm-skyeyes.js` 加入後為 45 支），
順序即行為，**改順序＝改行為**，任何批次不得順手重排：

1. **同步前置（無 defer，依序執行）**：`helm-core.js` → `helm-ui-extras.js` → `1-1-helm-themes-stage60.js`
   → `helm-access.js`。門禁（access）在 bundle 之前，順序有語意。
   TRON 舊層（`1-helm-tron-stage48a.js`）已於融合第 2 批移除載入：主題只剩
   native／hig-dark／christmas，舊 tron 設定對應 hig-dark，主題程式永遠預設
   `__helmTron` 使其退出，證明無畫面依賴；檔案保留待第 7 批封存。
2. **defer 補丁層**：thread-link、board-cols、refresh-controller、sync-stage72、
   review-unread、erp-native session/盤點、project-summary、nav-order、codex-handoff、
   codex-panel、vendor、sea-app、shortcuts、holidays、mate、sailor、skyeyes、punch-mark、
   metric-clean、models、hig、voyage-gcal、sitemap、nav-autohide、order-sync、
   erp-native entry。這些是歷代 stage 補丁收斂後的**現行**檔案，檔名帶 stage 號
   不代表可刪——它們就是現在的功能本體。
3. **主 bundle（module）**：`assets/4-helm-board-native-start-name-v11.js`
   ＋ `rolldown-runtime-QTnfLwEv.js`（modulepreload）＋ `index-Dn9226Vh.css`。
   bundle 開頭 import `../repair/*.mjs`（caller-stepup、host-mount、helm-auth-bridge），
   repair/ 是活的原始碼，不是封存區。
4. **bundle 動態依賴**：bundle 內 `__vite__mapDeps` 列 26 個 chunk
   （mermaid.core、purify、GanttView 等），這些 chunk 再引用約 62 個二層 chunk
   （各 diagram 類型）。**這約 88 個 hashed chunk 是活的，禁止以「沒被 index 載入」為由刪除。**
5. **CSS 層（融合第 2 批收斂為 8 層）**：bundle css → helm-core（三主題 token
   單一來源＋共用元件）→ mobile-focus（含 dark-attachment）→ hig-themes-v3
   （含原 themes-stage60）→ inline-attachment → kbcards-v2（含 order／issue-amount）
   → visual-stage97（含原 voyage）→ native-metrics（含原 detail-amount）。
   合併皆保持原相對順序；後載入者覆蓋先載入者，刪任一層或調序都要逐主題驗證。
6. **ERP 獨立殼**：`ERP/index.html` 只載 session＋盤點模組＋standalone CSS，
   不載主 bundle（smoke 有檢查）。erp-native 其餘檔案由 entry 動態載入，
   盤點分類 B 者皆為活引用。

### 盤點數字（2026-12-24 盤點，待以現行 main 重跑；assets＋erp-native 共 952 檔、152.2 MB）

| 分類 | 檔數 | 大小 | 處置 |
|---|---:|---:|---|
| A index 直接載入 | 43（12-24 值；12-27 index 直接引用 45 支，分類表待重跑） | 2.4 MB（12-24 值） | 現行，勿動順序 |
| B bundle 依賴（25）＋活 chunk 二層引用（62）＋被載入檔引用（18） | 105 | 5.5 MB | 活的，禁止刪 |
| C 僅測試頁／其他頁引用 | 68 | 55.9 MB | 封存候選（連同測試頁一起封存，見 §4） |
| D smoke／readable 來源（未載入） | 1 | 1.4 MB | 對齊問題，見 §2 |
| E 無引用、非 hashed chunk | 89 | 55.8 MB | 封存候選，證據見清單 |
| F 無引用 hashed／mermaid chunk | 646 | 31.3 MB | **不刪**，只列封存清單 |

背景：assets 共 905 檔 150.5 MB，其中 stage 命名 130 檔約 97 MB——
多數是歷代「整包 bundle 換一代」留下的 1.3 MB 級舊 bundle
（index-stage2…stage48m、docs-cards、board-* 等），每代都整包複製。
hashed chunk 727 檔約為 9 代 build 的 chunk 疊加（同 stem 平均 9 份）。
根目錄另有 65 個 stage*-test／candidate 測試頁與 8 個 5.3–5.4 MB 舊 bundle
（1-2-1-index-*.js 等），皆未被 index 載入。

完整逐檔分類、大小、blob SHA、引用者：見隨批清單 `assets-inventory.csv`；
封存候選：`archive-candidates.csv`；測試頁與其引用：`test-pages.csv`。

## 2. bundle 與 readable 副本對齊（融合第 6 批文件對齊）

- **上線 bundle**：`assets/4-helm-board-native-start-name-v11.js`（index 實際載入，融合第 6 批不重寫本體）。
- **readable 副本**：`src/readable/helm-bundle.js`，其 README 已寫明來源為上線 v11
  （2026-12-25 融合第 6 批查證；舊文案稱來源為上一代 bundle 已過時移除）。
- **smoke 同步檢查**是否已指向 v11 待查（2026-12-27 code search `path:tests` 未見 v11 檔名字串，與 12-24 盤點「smoke 引用 v11 6 處」不一致，待直接讀 smoke 檔查證）；
  查證前不宣稱 smoke 驗到上線 bundle。smoke 既有紅燈已於 PR #255–#257 修復、main 轉綠（2026-12-26）。

對齊流程（每批只要動到 bundle 或 readable，整套做完才算完成）：

1. 先在 readable 定位要改的邏輯，記錄定位錨點（函式名／文案字串）。
2. 對**上線 bundle**（index 當下載入的那支，先查 index，不要憑記憶）做最小修改；
   禁止整包換新檔名再疊一代——若必須換代，舊代同批進封存清單並註明取代關係。
3. 同批更新 readable：以**上線 bundle** 為來源重跑
   `prettier --no-config assets/<上線bundle> > src/readable/helm-bundle.js`，
   並同步改 `src/readable/README.md` 的來源檔名。
4. 同批更新 smoke 同步檢查指向的 bundle 檔名（與上線 bundle 一致），
   檢查文案至少涵蓋本批改動的錨點字串。
5. index 的 `?v=` 版號 bump；diff 確認沒有蓋掉最近幾批的檔案
   （2026-12-19 全站設定曾被舊版覆蓋的教訓）。
6. 跑 smoke＋§6 逐艙區驗證；回報時附「上線 bundle 檔名／readable 來源／smoke 指向」
   三者一致的證據。

在上述流程落實前，**不要**只改 readable 就宣稱改了上線行為，
也不要只改 bundle 不回寫 readable——兩者都會讓下一批定位到錯的程式碼。

## 3. 禁止再疊補丁：新功能落點

1. **新功能先找現行落點**：屬於哪個功能艙區，就改該艙區現行檔案
   （defer 補丁層對應檔、repair/、erp-native/ 或 bundle 內邏輯），
   不新增 `helm-xxx-stageNN.js`。stage 編號到此為止，不再往上疊。
2. **不新增整包 bundle 世代**：改 bundle 用最小修改＋`?v=` bump（§2），
   不複製一份新檔名留舊檔。真的換代時，舊代同批封存（§4）。
3. **不新增測試頁**：驗證寫進 `tests/smoke/`；臨時驗證頁用完即刪，不進 repo。
   既有 65 個 stage 測試頁依 §4 封存（2026-12-27 查證仍 65 檔未刪，刪除屬批 E），不再往上加引用。
4. **CSS 改現行層**：樣式改對應現行 CSS 檔，不新疊一層覆蓋檔；
   主題相關改動三種主題（原生／Apple 深色／節慶）都要驗。
5. **功能開關與清單**：照原則文件——開關統一在艦長大小事、關閉須伺服器端擋資料、
   功能清單只有一份；新功能登記進舵台輿圖對應艙區（9 箱外 extra 如小水手、光明之眼登記進功能清單並標 extra，不新增輿圖欄位），不另建清單。
6. 例外要先講：若現行落點真的放不下（例如全新獨立模組），
   在 PR 說明寫清為什麼、落點命名（不用 stage 號）、與舊檔的取代關係，再動手。

## 4. 封存規則（歷代 stage 清理）

原則：**寧可封存清單，不亂刪。** 刪除是不可逆的跨批決策，封存清單是可逆的。

1. **可封存（分類 C／E）**：僅測試頁引用的舊 bundle 世代、無引用的舊 stage 檔。
   封存方式二選一，整批一致：
   - 移到 `legacy/stage-archive/`（保留原檔名，附 `ARCHIVE.md` 記錄原路徑、
     封存日期、取代它的現行檔案、盤點證據連結）；測試頁與其引用的 bundle
     **成對封存**，不留指向已封存檔的活連結。
   - 或直接刪除，但必須同時滿足 §4.3 的證據門檻，且在 PR 逐檔列出。
2. **不刪（分類 F）**：hashed／mermaid chunk 即使無引用也不在本批刪——
   動態 import 的引用關係靠字串比對可能漏判（拼接檔名、mapDeps 索引），
   且 mermaid chunk 是上游 build 產物。只列清單；要清必須先有
   「以活 chunk 集合為根的完整依賴圖」＋逐 diagram 類型實測（§6 天眼／看板含圖卡片）。
3. **刪除證據門檻**（每檔都要，缺一就只封存不刪）：
   - index 未載入、bundle mapDeps 與活 chunk 二層引用未提及；
   - 全部測試頁、ERP 殼、smoke、docs 皆未引用（字串比對需用邊界比對，
     避免 `1-helm-…` 被 `1-1-helm-…` 子字串誤判）；
   - 非 mermaid／hashed chunk、非 repair/、非 erp-native 活引用；
   - 刪除後 smoke 全綠＋§6 逐艙區驗證通過，證據附在 PR。
4. **重複檔**：同 blob SHA 者共 14 組（多為 classDiagram 雙名 chunk，
   屬分類 F 不刪）；非 chunk 的重複只有
   `helm-tron-stage45.js`＝`helm-tron-stage45b.js`（各被對應測試頁引用，成對封存）、
   erp-native 兩支 county CSS 同內容（活引用待 entry 確認，先不動）、
   根目錄 favicon／1-index／stage11 測試頁重複（隨測試頁封存批處理）。
   同名不同內容的「數字前綴副本」（如 themes-stage60 有 1-1-／1-／2-／2-2- 四份，
   只有 1-1- JS 與 1-2-2- CSS 被載入）以 index 載入者為現行，
   其餘進封存清單並註明「舊版副本，勿再引用」。
5. **根目錄舊 bundle**（5.3–5.4 MB × 8）與舊 CSS：未被 index 載入，
   但可能被外部書籤／舊測試頁引用；比照分類 E 先封存清單，
   刪除前另查 smoke 與 docs 引用。
6. 封存後更新本文件 §1 數字與清單 CSV；清單是活文件，每批封存都要重跑盤點。

## 5. 盤點方法（可重跑）

1. 以 main 指定 commit 的目錄清單為準（assets、assets/erp-native、根目錄），
   記錄每檔大小與 blob SHA；本地副本先以 SHA 核對一致率再用於內容比對
   （本批：根目錄 98/99 一致、assets 896/905 一致，差異 9 檔為近期批次，
   引用比對結論以 main 清單＋index 為準，差異檔不影響分類）。
2. index 載入清單以 `src`／`href` 實際引用為準（含 `?v=` 去除）。
3. 引用比對語料：index、65 個測試頁、index 載入的全部 assets、ERP 殼、
   smoke、manifest；檔名以邊界比對（前後非 word 字元與 `-`）。
4. bundle 活 chunk：mapDeps 26 個＋其內容引用的二層 chunk。
5. 分類 A–F 如 §1 表；逐檔結果輸出 CSV 隨批保存。

## 6. 逐艙區驗證清單（每批合併前）

通用（每批都做）：手機＋桌機各開一次、等背景刷新一輪（輸入不被清、焦點不跳）、
連點／拖曳不整頁重整、空狀態有入口、三種主題各看一眼、
最近幾批已上線功能還在（diff 核對）、smoke 全綠。

| 功能艙區 | 必驗 |
|---|---|
| 全部任務 | 聚合清單載入、狀態欄位管理入口、新增狀態可刪（含空欄） |
| 任務看板 | 欄位拖曳樂觀換位不重整、專案順序跨裝置同步、卡片開啟／編輯、含 mermaid 圖卡片可渲染 |
| 航行日誌 | 展開／收合、工時填寫、ECP 同步結果常駐顯示（成功／跳過／失敗筆數）、請假不套任務 |
| 航行設定 | 設定分頁齊全、背景間隔在全站設定（不在航行設定）、Google 日曆同步狀態 |
| 同舟名錄 | 手機卡片兩行版式、電話按鈕靠右、無分機無手機列隱藏、搜尋 |
| 千帆名錄 | 編輯寫回成功（先確認資料真的寫入再回報）、廠商成員清單 |
| 海門望潮 | 投資頁載入、數字顯示、權限關閉時伺服器端擋資料 |
| 天眼鑑庫 | ERP 獨立殼開啟、盤點流程、session 正常、不載主 bundle |
| 司庫總賬 | 總賬頁載入、金額欄位、權限關閉時擋資料 |
| 空橋 | 捷徑清單跨裝置同步、可編輯（新增／改名／改連結／刪除／排序） |
| 艦長大小事 | 僅艦長可進、艦員名單權限格連點不跳捲動、全站設定分頁在、離艦按鈕 |
| 專案（左欄） | 專案清單與輿圖 9 艙區歸欄、完成度即時計算、暫停卡不算百分比 |
| 小水手（extra） | 內建頁面左欄保留、左右一人一張現況卡、開關關閉入口隱藏且後端擋、家人以外看不到 |
| 光明之眼（extra） | 內建頁面左欄保留可拖曳排序、地圖定位中心、國道／高架／平面篩選、點圖釘彈窗播放、連按不清空、開關 `skyeyes` 關閉入口隱藏且 Worker `/api` 擋（403 實機驗） |

封存批額外驗證：被封存測試頁的連結不再被任何活頁面引用；
刪除批額外驗證：§4.3 證據逐檔附上，且刪除後重跑盤點分類無新孤兒引用。

> 2026-12-27 批 C 查證註記：§1 載入數（45 支）以現行 main `index.html` 的 src/href 直接引用計數；分類 A–F 表、assets 檔數／大小、!important 等文字出現次數未重跑，仍為 12-24／PR #246 後值，引用時須標基準，批 D/E 前以 §5 方法重跑。
