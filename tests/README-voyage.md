# 航行日誌與航行設定快照

用 Chromium 讀取基準 commit 的 `index.html` 與目前工作樹的 `index.html`，各自按照原頁面的載入順序執行補丁和樣式。兩邊用同一份 fixture 代替編譯模組，並在瀏覽器攔截 Supabase 請求。測試的工作時數、身分、日曆和下載檔案均為 mock 資料。

在儲存庫根目錄執行以下指令。需要 Node.js、Chromium 及包含基準 commit 的 checkout。

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --no-save playwright-core@1.65.2
PLAYWRIGHT_MODULE="$deps/node_modules/playwright-core/index.mjs" \
CHROMIUM_PATH=/usr/bin/chromium \
VOYAGE_RESULTS=tests/voyage-snapshots.results.json \
node tests/voyage-snapshots.mjs
```

以 390 和 1440 像素、粗細指標、原生和 TRON 外觀跑完整交叉組合。快照比較 DOM 結構、文字、欄位值、`display`、最小高度、字級和底部留白。結果 JSON 保留每個狀態的前後 SHA-256 和差異位置。

測試另檢查原下載鈕代點、mock 檔名與 SHA-256、空白任務提醒、跨日與同日結束時間、請假欄位、關聯欄位、Google 日曆狀態請求，以及 ECP 身分更新後重新 GET 並顯示資料庫回傳值。請求的路徑、方法與內容前後比對，時間戳標準化。快照唯一允許的可見差異是已核准的 ECP 成功提示，涵蓋日誌原提示及航行設定下載卡的同一段文字。

此驗證使用合成 DOM 和下載內容。線上帳號、真實匯出內容與完整編譯版互動由線上唯讀比對涵蓋。
