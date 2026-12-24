# HELM 設計規範審視（2026-12-24）

依 helm_design_system（Apple HIG 為主，Material 3／Fluent 2／Carbon／Atlassian／Ant 融合；
衝突時 HELM 原則 > 使用者定案 > Apple HIG）審視 9 箱＋小水手。

## 本批已修（融合＋規範）
- 主題融合：值域已收斂 native/hig-dark/christmas，移除 tron/harbor/night/bridge 死規則約 70 行，行為不變。
- 三主題漏項：海門分段滑塊 dark/tron 改 hig-dark/christmas；看板 gantt/優先序 chip 補 hig-dark；
  司庫聖誕 accent 深綠改燭金（原深底深字不可讀）。
- 點擊 44：千帆表單桌機輸入/按鈕補 44；小水手退燒藥整列 44；司庫表格 select 36→44。
- 間距 4 倍數：千帆/同舟/空橋/小水手/司庫的 10/14/18 就近歸 12/16/8；空橋輸入字級 15→16 防 iOS 放大。
- 同舟手機匯入入口不再隱藏（footer 手機置中顯示）；名錄清單底部留白單層化（外層統一 16）。

## 結構批已修（2026-12-24 第二批）
- 靠港艦長頁：OS 深色 media 改跟 HELM 主題（hig-dark），補聖誕 token；不再跟系統深色脫鉤。
- 天眼：OS 深色 media 改跟 HELM 主題（hig-dark／christmas）。
- 海門 body fallback：殼晚出現時自動搬回內建頁面（observer 重掛），不再卡在 body 全屏。
- 千帆／小水手表單：掛回各自頁面內（absolute 只蓋內容區、左欄保留），不再 body 全屏覆蓋。
- 航行日誌：全域 body *:has 高度規則收窄為 .app-shell 內，不影響其他箱。

- 全站可用性：鍵盤焦點外框、減少動態、手機輸入 16px 防 iOS 放大（native-metrics v17）。

## 待裁決／下一批（與舊定案衝突，不擅改）
- 左欄列高已裁決 44（2026-12-24 使用者）：桌機/手機統一 44、gap 4，取代 nav-tight 28/40。字級維持原生。
- 靠港艦長頁仍 fixed 定位（placeWin 對齊內容區、左欄保留）；voyage 三層樣式壓一層屬下一批逐箱整盒。
- 原生數值層（helm-native-metrics）間距豁免範圍待定案前不動數值。

## 定案確認未推翻
左欄無百分比、數字不壓六點、同舟網頁小卡手機一欄、千帆只放大鏡、日誌三欄 16＋建議卡說明＋智慧預填＋同步百分比＋節日不同步、海門投資完整內嵌免登入、小水手左欄保留、底部 16。
