/* HELM 舵台輿圖:9 個箱子完成度總覽(清單驅動)。
   名詞定案(2026-12-20):左欄第一層一共 9 個箱子(照左欄序:專案、同舟名錄、航行日誌、
   千帆名錄、海門望潮、天眼鑑庫、司庫總賬、空橋、靠港與船員),輿圖就叫 9 個箱子,
   每箱一個功能、卡片是該箱任務;完善度百分比只在輿圖看,左欄只留功能名稱與卡片數。
   百分比邏輯(2026-12-28 使用者定案):% 由舵台輿圖任務卡狀態即時計算——
   已完成卡 ÷ 計入卡(待辦/未開始/進行中/驗收中/阻礙/待繼續/已完成);
   已取消與暫停卡(TQ-69/87/117)不計入分母。只計功能卡:標題【箱名】前綴的新卡(134張,properties.helm_box同箱名)
   +沿用舊卡 TQ-59/75/93/267/269(與清單待驗收重疊,不重複建);其他舊工作卡不計,避免重複計算。使用者自創看板狀態
   (待辦/未開始/進行中/驗收中/阻礙/已完成/已取消/待繼續)照狀態欄歸類。
   下方 DATA 清單只作功能盤點參考,不再決定百分比;無卡的箱顯示「—」不冒充 100%。
   點卡片展開三區清單;「前往功能」按鈕去點左欄對應入口(找不到就提示,可能被功能開關關閉)。
   功能欄看板:欄位=箱子、卡片=該功能任務、進度=卡片標籤+篩選;
   空功能欄保留顯示(此看板例外於空欄不顯示);暫停卡 TQ-69/87/117 標暫停不算百分比;
   每欄上方完成 x/y 與% 與上方總覽同由任務卡狀態計算。卡片即時讀下方原看板 DOM 歸欄,
   不刪卡、不改正式資料;改進度在原看板拖曳/編輯,標籤自動跟著變,點卡開啟原卡片。 */
(function () {
  'use strict';
  if (window.__helmSitemap) return; window.__helmSitemap = 1;

  var DATA = [
    { key: 'projects', name: '專案', icon: '◇', match: ['全部任務'],
      done: ['聚合所有專案卡片', '專案看板', '左欄專案列表', '狀態欄位管理(新增/改名/換色/刪除,含自訂狀態)', '空欄不顯示+管理狀態入口', '欄位拖曳平順換位不整頁重整', '專案拖曳排序(桌機把手常駐)', '專案/欄位/狀態順序跨裝置同步', '卡片編輯與指派', '搜尋與排序', '背景更新不打斷前台', '背景存檔失敗回滾提示', '原生數值版面與卡片', '專案第一層圖示', '數量顯示', '展開收合', '等距導航列', '文字垂直置中', '手機點擊區≥44', '三主題套齊', '看板狀態全站一份(進度/自訂流程對應)', '建立副本'],
      pending: ['待驗收:兩裝置拖曳/順序同步實機確認', '待驗收:欄位拖曳手感實機確認'],
      future: ['卡片批次操作(多選移動/刪除)', '到期提醒推播', '看板篩選條件儲存', '卡片封面圖/標籤顏色', '子任務清單', '看板活動紀錄', '專案封存', '專案顏色/圖示自選'] },
    { key: 'directory', name: '同舟名錄', icon: '⚓', match: ['同舟名錄'],
      done: ['姓氏頭像漸層', '姓名+職稱+英文名一行', '分機第二行', '右邊只有電話按鈕靠右', '無信箱按鈕', '隱藏沒分機沒手機列', '搜尋', 'Excel 分機表整批取代', '手機小卡精簡', '整盒獨立模組', '長職稱簡短/名字完整優先', '匯入防呆(空檔/格式不符保留現有名錄)', '開關關閉後端真的擋(實測)'],
      pending: ['待實機確認:長職稱卡片/頭像/撥號'],
      future: ['部門篩選', '常用聯絡人置頂', '名錄異動通知'] },
    { key: 'worklog', name: '航行日誌', icon: '▦', match: ['航行日誌', '工時與日曆', '航行設定'],
      done: ['工時填寫與月曆檢視', '航行設定子階層展開', 'Google 日曆自動同步(一對二)', 'ECP 單向同步上線(15筆實證)', 'ECP 帳密安全區加密儲存', '測試連線按鈕形式+本人資訊', '單向/雙向同步開關', '儲存停手1分鐘自動同步+每日08:05補漏', '手動同步保留', '同步結果常駐顯示筆數', 'ECP 任務欄自動套用+任務清單全撈下拉可選', '請假不套任務(照日曆設定)', '負責人/部門自動撈取,空白自動填入', '起始月份可設定', '匯入檔備援保留', '背景間隔移出至全站設定(留指路卡)', '錯誤訊息繁中白話', '職務對應', '每月任務自動對應', '工時建議卡', '背景更新不打斷輸入', '選本人擁有日曆(不碰共用/主日曆)', 'Drive 選檔加入知識庫', 'ECP 上班打卡查卡(08:28查/08:30沒卡才提醒,絕不代打)', '日曆只顯示小錨不顯示時間'],
      pending: ['待驗收:ECP 打卡提醒實機確認', '待決策:ECP 雙向同步是否開啟(目前單向)'],
      future: ['工時週/月統計圖表', '未填工時提醒', 'ECP 同步異常主動通知', '同步紀錄歷史查詢', '多 ECP 帳號切換'] },
    { key: 'vendors', name: '千帆名錄', icon: '⛵', match: ['千帆名錄'],
      done: ['小卡片點開展開詳細', '試算表唯一帳本雙向編輯', '刪除', '寫回試算表讀回核對', '分帳欄位+後端艦長檢查', '錯誤訊息繁中白話', '搜尋', '左右滑修復', '三主題', '背景更新不打斷', '使用者實機驗收通過'],
      pending: [],
      future: ['名片掃描建檔', '重複聯絡人合併', '匯出通訊錄'] },
    { key: 'sea', name: '海門望潮', icon: '◈', match: ['海門望潮'],
      done: ['錢的總部四區(股票入口/代墊應收/訂閱消費/發票)', '代墊綁任務卡多筆+勾已收日期', '股息小獎勵(下次入帳日+金額)', '訂閱到期提醒', '代墊逾30天標紅', '篩選大按鈕', '應收儲存先讀回核對才顯示已儲存', '功能開關伺服器端擋資料', '三主題', '內建頁面左欄保留'],
      pending: ['待驗收:四區使用者實測', '待決策:發票金額附件抓取修法套用(Apps Script)'],
      future: ['持股總覽整合', '風險指標', '發票自動對獎'] },
    { key: 'skyeye', name: '天眼鑑庫', icon: '▣', match: ['天眼鑑庫'],
      done: ['一畫面一件事:選地方→點位子→掃設備→盤到哪了', '沒QR點種類拍照自動暫編號', '照片烙據點/區域/座位編號/時間+上傳私人區', '座位圖即時抓試算表(唯一帳本)', '手機總覽數字(各據點直接念)', '區域名稱統一', '台中公用區/倉庫大坑先盤', '功能開關伺服器端擋資料', '三主題'],
      pending: ['待驗收:真帳號手機自動拍照+上傳', '待驗收:台中盤完歸座位', '待決策:借還流程'],
      future: ['借還紀錄', '庫存異動提醒', '報廢流程'] },
    { key: 'sikuo', name: '司庫總賬', icon: '＄', match: ['司庫總賬'],
      done: ['內建頁面一頁上傳→產出→下載01/02', '邏輯對平202611 Final(01/02零差異,人工編號除外)', '拖放多檔自動分類', '檔案只在瀏覽器處理不外傳', '檢查指引/例外核定/故障排除與聯絡窗口', '功能開關伺服器端擋資料', '三主題', '手機表格可橫滑填寫'],
      pending: ['待驗收:上傳10月真檔驗證產出數據', '待驗收:正式Chrome下載檔名'],
      future: ['月結提醒', '歷史月份比對'] },
    { key: 'shortcuts', name: '空橋', icon: '⧉', match: ['空橋', '捷徑'],
      done: ['改名空橋(原捷徑)', 'Chrome式圓圖示+網站圖示(favicon)', '跟帳號跨裝置同步(逐筆合併不整份覆蓋)', '新增連結', '改名/改連結', '刪除', '排序', '本機快取離線備援', '內建頁面左欄保留(空資料不退全屏)'],
      pending: ['待驗收:跨裝置同步實機確認'],
      future: ['連結分組/資料夾', '常用置頂'] },
    { key: 'harbor', name: '靠港與船員', icon: '⚙', match: ['艦長大小事', '靠港與船員'],
      done: ['功能開關統一入口', '關閉伺服器端擋資料', '登艦核准', '艦員權限卡圖示與導航一致', '艦員卡桌機3-4張並排', '全站設定分頁(背景間隔)', '離艦紅字按鈕', 'HIG 分組與標題統一', '靠港與船員改名', '外觀/主題設定', '同步連動說明', '帳號分組', '手機點擊區≥44', '全站設定歸艦長(一般艦員不調間隔)', '各功能後端統一接開關(同一套無例外)', '權限收斂唯一模組', '全站驗收標準文件'],
      pending: ['待驗收:權限格連點不跳/被關功能入口不見(TQ-93/268)', '待決策:各頁大標題/手機導航字級'],
      future: ['操作紀錄查詢', '艦員邀請連結', '功能開關變更通知'] }
  ];

  /* 名稱單一來源:helm-core.js 功能清單(融合第1批);core 未載入時用上方寫死名備援,行為不變 */
  if (window.HelmCore) DATA.forEach(function (d) {
    var f = window.HelmCore.feature(d.key);
    if (f) { d.name = f.name; d.icon = f.icon; }
  });

  /* 任務卡狀態即算:計入分母的狀態;已取消/暫停不計 */
  var COUNTED_PROG = { '待辦': 1, '未開始': 1, '進行中': 1, '驗收中': 1, '阻礙': 1, '待繼續': 1, '已完成': 1 };
  function statsOf(cards, name) {
    var list = cards.filter(function (c) { return c.counted && c.feature === name; });
    var counted = list.filter(function (c) { return COUNTED_PROG[c.prog]; });
    var done = counted.filter(function (c) { return c.prog === '已完成'; }).length;
    var byProg = {};
    list.forEach(function (c) { byProg[c.prog] = (byProg[c.prog] || 0) + 1; });
    return {
      total: counted.length, done: done, byProg: byProg,
      excluded: list.length - counted.length,
      pct: counted.length ? Math.round(done / counted.length * 100) : null
    };
  }
  function statusOfStats(st) {
    if (!st.total) return '無卡片';
    var order = ['阻礙', '驗收中', '進行中', '待繼續', '未開始', '待辦'];
    for (var i = 0; i < order.length; i++) if (st.byProg[order[i]]) return order[i];
    return '已完成';
  }
  function pctText(st) { return st.pct == null ? '—' : st.pct + '%'; }
  function metaText(st) {
    if (!st.total) return '尚無任務卡' + (st.excluded ? '（暫停/取消 ' + st.excluded + ' 不計）' : '');
    var parts = ['卡片完成 ' + st.done + '/' + st.total];
    ['驗收中', '進行中', '阻礙', '待繼續'].forEach(function (k) {
      if (st.byProg[k]) parts.push(k + ' ' + st.byProg[k]);
    });
    if (st.excluded) parts.push('暫停/取消 ' + st.excluded + ' 不計');
    return parts.join(' · ');
  }

  /* 面板全寬在看板上方:父層原本是左欄+看板的橫向 flex,面板插在看板前會被擠成左側窄欄;
     面板在場時父層改 grid(左欄跨兩列、面板與看板同在右欄上下排),面板拿滿右欄寬度 */
  var css = '*:has(> #helm-sitemap){display:grid;grid-template-columns:auto 188px minmax(0,1fr);grid-template-rows:minmax(0,1fr);align-content:start;overflow-y:auto;}'
    + '*:has(> #helm-sitemap) > aside.tf-nav{grid-column:1;}'
    + '*:has(> #helm-sitemap) > section.tf-board{grid-column:3;min-width:0;min-height:0;}'
    + '#helm-sitemap{grid-column:2;box-sizing:border-box;width:188px;min-width:188px;max-width:188px;margin:0;border-top:none;border-bottom:none;overflow-y:auto;overflow-x:hidden;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 35%,transparent));border-radius:14px;padding:6px 14px 10px;background:var(--surface-raised,color-mix(in srgb,var(--helm-board-line) 6%,transparent));}'
    + '#helm-sitemap summary{cursor:pointer;font-size:14px;font-weight:700;min-height:44px;display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-sub{font-size:12.5px;opacity:.7;margin:0 0 12px;line-height:1.6;}'
    + '#helm-sitemap .hsm-grid{display:flex;flex-direction:column;gap:6px;}'+ '#helm-sitemap .hsm-sub{display:none;}'+ '#helm-sitemap .hsm-card{padding:8px;gap:4px;}'+ '#helm-sitemap .hsm-name{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'+ '#helm-sitemap .hsm-detail-box{display:none;border-top:1px solid color-mix(in srgb,var(--helm-board-line) 25%,transparent);margin-top:10px;padding-top:8px;}'+ '#helm-sitemap .hsm-detail-box.open{display:block;}'+ '#helm-sitemap .hfb-wrap{margin-top:8px;}'+ '#helm-sitemap .hfb-wrap>summary{font-size:14px;min-height:44px;}'
    + '#helm-sitemap .hsm-card{display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:12px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 35%,transparent));background:var(--surface-raised,color-mix(in srgb,var(--helm-board-line) 8%,transparent));}'
    + '#helm-sitemap .hsm-head{display:flex;flex-direction:column;gap:6px;min-height:44px;background:none;border:none;color:inherit;text-align:left;cursor:pointer;font:inherit;padding:0;}'
    + '#helm-sitemap .hsm-top{display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-icon{font-size:17px;line-height:1;}'
    + '#helm-sitemap .hsm-name{font-size:15px;font-weight:600;flex:1 1 auto;min-width:0;}'
    + '#helm-sitemap .hsm-pct{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hsm-bar{height:6px;border-radius:3px;background:color-mix(in srgb,var(--helm-board-line) 22%,transparent);overflow:hidden;}'
    + '#helm-sitemap .hsm-fill{height:100%;border-radius:3px;background:var(--accent,var(--helm-board-fill));display:block;}'
    + '#helm-sitemap .hsm-meta{display:flex;align-items:center;gap:8px;font-size:12px;opacity:.85;flex-wrap:wrap;}'
    + '#helm-sitemap .hsm-tag{padding:1px 8px;border-radius:999px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 40%,transparent));white-space:nowrap;}'
    + '#helm-sitemap .hsm-note{font-size:12px;opacity:.65;}'
    + '#helm-sitemap .hsm-detail{display:none;border-top:1px solid color-mix(in srgb,var(--helm-board-line) 25%,transparent);padding-top:8px;}'
    + '#helm-sitemap .hsm-card.open .hsm-detail{display:block;}'
    + '#helm-sitemap .hsm-sec{font-size:12px;font-weight:700;opacity:.8;margin:8px 0 4px;}'
    + '#helm-sitemap .hsm-list{margin:0;padding-left:18px;font-size:12.5px;line-height:1.7;opacity:.9;}'
    + '#helm-sitemap .hsm-go{margin-top:10px;min-height:44px;border-radius:10px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));background:color-mix(in srgb,var(--helm-board-line) 14%,transparent);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;width:100%;}'
    + '#helm-sitemap .hfb-title{font-size:15px;font-weight:700;margin:18px 0 4px;}'
    + '#helm-sitemap .hfb-sub{font-size:12.5px;opacity:.7;margin:0 0 10px;line-height:1.6;}'
    + '#helm-sitemap .hfb-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;}'
    + '#helm-sitemap .hfb-chip{min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;}'
    + '#helm-sitemap .hfb-chip[aria-pressed=true]{background:var(--accent,var(--helm-board-submit));color:var(--helm-on-accent);border-color:transparent;}'
    + '#helm-sitemap .hfb-board{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px;align-items:flex-start;}'
    + '#helm-sitemap .hfb-col{flex:0 0 220px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 35%,transparent));border-radius:12px;padding:10px;background:var(--surface-raised,color-mix(in srgb,var(--helm-board-line) 6%,transparent));}'
    + '#helm-sitemap .hfb-col-head{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;}'
    + '#helm-sitemap .hfb-col-pct{margin-left:auto;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hfb-col-meta{font-size:12px;opacity:.7;margin:2px 0 8px;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hfb-empty{font-size:12px;opacity:.55;border:1px dashed color-mix(in srgb,var(--helm-board-line) 40%,transparent);border-radius:10px;padding:10px;text-align:center;}'
    + '#helm-sitemap .hfb-task{display:block;width:100%;text-align:left;min-height:44px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 35%,transparent));border-radius:10px;background:color-mix(in srgb,var(--helm-board-line) 10%,transparent);color:inherit;font:inherit;padding:9px 10px;margin-bottom:8px;cursor:pointer;}'
    + '#helm-sitemap .hfb-task-title{font-size:13px;line-height:1.5;display:block;}'
    + '#helm-sitemap .hfb-prog{display:inline-block;margin-top:6px;padding:1px 8px;border-radius:999px;font-size:11px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));}'
    + '#helm-sitemap .hfb-prog[data-prog="已完成"]{background:rgba(48,164,108,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="驗收中"]{background:rgba(245,165,36,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="阻礙"]{background:rgba(224,49,49,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="已取消"]{opacity:.55;}'
    + '#helm-sitemap .hfb-prog[data-prog="進行中"]{background:rgba(56,132,255,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="暫停"]{opacity:.6;}'
    + '@media (max-width:900px){*:has(> #helm-sitemap){grid-template-columns:auto 148px minmax(0,1fr);}#helm-sitemap{width:148px;min-width:148px;max-width:148px;padding:6px 8px;}}'+ '@media (max-width:700px){#helm-sitemap{margin:0;}#helm-sitemap .hfb-col{flex-basis:78vw;}}'
    + '#helm-sitemap .hsm-note,#helm-sitemap .hsm-icon{display:none !important;}'
    + '#helm-sitemap .hsm-meta{font-size:11.5px;line-height:1.5;}'
    /* 星✦在「舵台輿圖」標題左邊(2026-12-22 使用者定案):按星展開/收合百分比欄,
       收合時整欄消失、不留一條白欄在導航欄右邊,看板拿回全部寬度 */
    + '*:has(> #helm-sitemap:not([open])){grid-template-columns:auto minmax(0,1fr);}'
    + '*:has(> #helm-sitemap:not([open])) > section.tf-board{grid-column:2;}'
    + '#helm-sitemap:not([open]){display:none;}'
    + '#helm-sitemap summary{white-space:nowrap;overflow:hidden;}'
    + '.helm-sitemap-star{flex:0 0 auto;width:44px;height:44px;min-width:44px;min-height:44px;margin:0 0 0 -8px;padding:0;border:none;border-radius:10px;background:transparent;color:inherit;font-size:20px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;opacity:.45;}'
    + '.helm-sitemap-star[aria-expanded="true"]{opacity:1;color:var(--accent,var(--helm-board-star));}'
    + '.helm-sitemap-star:active{background:color-mix(in srgb,var(--helm-board-line) 18%,transparent);}';
  var st = document.createElement('style'); st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var PROJECT_ID = '4ec9b2ba-91cc-4de8-92de-50b7030f49e0';
  var panel = null;
  var star = null;
  function pctStoredOpen() {
    try { return localStorage.getItem('helm.sitemap.pctOpen') !== '0'; } catch (e) { return true; }
  }
  function syncStar() {
    if (!star || !panel) return;
    var open = !!panel.open;
    star.setAttribute('aria-expanded', open ? 'true' : 'false');
    var label = open ? '收合功能艙區完成度' : '展開功能艙區完成度';
    star.setAttribute('aria-label', label);
    star.title = label;
  }
  function ensureStar(board) {
    var switcher = board.querySelector('.workspace-kicker .header-project-switcher');
    if (!switcher) return;
    if (!star) {
      star = document.createElement('button');
      star.type = 'button';
      star.className = 'helm-sitemap-star';
      star.textContent = '✦';
      star.setAttribute('aria-controls', 'helm-sitemap');
      star.addEventListener('click', function () {
        if (!panel) return;
        panel.open = !panel.open;
        try { localStorage.setItem('helm.sitemap.pctOpen', panel.open ? '1' : '0'); } catch (e) {}
        syncStar();
      });
    }
    if (star.nextSibling !== switcher) switcher.parentElement.insertBefore(star, switcher);
    syncStar();
  }
  function removeStar() { if (star && star.isConnected) star.remove(); }
  function isSitemapProject() {
    try {
      var q = new URLSearchParams(location.search).get('project');
      if (q === PROJECT_ID) return true;
    } catch (e) {}
    var sel = document.querySelector('.helm-project-link[aria-current="page"]');
    var row = sel && sel.closest('[data-project-row]');
    if (!row) return false;
    if (row.getAttribute('data-project-row') === PROJECT_ID) return true;
    var t = (sel.textContent || '').trim();
    return t === 'Ai Board' || t === '舵台輿圖';
  }
  function findNav(match) {
    var nav = document.querySelector('aside.tf-nav'); if (!nav) return null;
    var els = nav.querySelectorAll('button, a');
    for (var i = 0; i < match.length; i++) {
      for (var j = 0; j < els.length; j++) {
        if ((els[j].textContent || '').indexOf(match[i]) >= 0) return els[j];
      }
    }
    return null;
  }
  function go(d) {
    if (!d.match.length) return;
    var target = findNav(d.match);
    if (!target) { alert('左欄找不到「' + d.name + '」入口,可能被功能開關關閉。'); return; }
    if (target.classList.contains('helm-nav-settings') && target.getClientRects().length === 0) {
      var chev = document.querySelector('aside.tf-nav .helm-voyage-chevron');
      if (chev) chev.click();
    }
    target.click();
  }
  function section(title, items) {
    var frag = document.createDocumentFragment();
    var h = document.createElement('div'); h.className = 'hsm-sec'; h.textContent = title;
    var ul = document.createElement('ul'); ul.className = 'hsm-list';
    items.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    frag.append(h, ul);
    return frag;
  }

  /* ---- 功能欄看板:欄位=功能、卡片=任務、進度=標籤 ---- */
  var PROGRESS = ['待辦', '未開始', '進行中', '驗收中', '阻礙', '待繼續', '已完成', '已取消', '暫停'];
  var PAUSED_TQ = { 69: 1, 87: 1, 117: 1 };
  var STATUS_PROG = { backlog: '待辦', todo: '未開始', in_progress: '進行中', blocked: '阻礙', in_review: '驗收中', done: '已完成', cancelled: '已取消', canceled: '已取消', archived: '暫停' };
  /* 自訂狀態 key 後綴對應進度(2026-12-20 盤點);台中點鑽為完整 key */
  var CUSTOM_PROG = { '6fjc': '驗收中', 'mrdt': '阻礙', 'm9lm': '進行中', 'c_8c8c596ce57f48d9': '未開始', 'tb1s': '未開始', 'sm3b': '待繼續', 'ah5s': '未開始' };
  /* 已知卡片依功能歸欄(TQ 編號,2026-12-20 使用者親手歸箱);259 不歸箱進「未歸類」;
     暫停卡 69/87/117 照歸箱但不算百分比;其餘用標題關鍵字,對不到進「未歸類」不刪卡 */
  var TQ_FEATURE = {
    59: '天眼鑑庫', 69: '海門望潮', 75: '天眼鑑庫', 87: '天眼鑑庫', 93: '靠港與船員', 117: '航行日誌',
    259: '未歸類', 260: '海門望潮', 263: '航行日誌', 264: '航行日誌', 265: '航行日誌', 266: '千帆名錄',
    267: '司庫總賬', 268: '靠港與船員', 269: '海門望潮', 270: '專案', 271: '專案', 272: '專案',
    273: '司庫總賬', 274: '靠港與船員', 275: '空橋'
  };
  var KEYWORDS = [
    ['航行日誌', ['航行日誌', '航行設定', '工時', '日曆', 'ECP', 'ECP設定', '知識庫', 'Drive']],
    ['同舟名錄', ['同舟', '分機']],
    ['千帆名錄', ['千帆', '通訊錄', '名片', '廠商']],
    ['海門望潮', ['海門', '金銀島', '投資', '應收']],
    ['天眼鑑庫', ['天眼', '鑑庫', '盤點', '資產']],
    ['司庫總賬', ['司庫', '總賬', '關係人', '對帳', '報表']],
    ['空橋', ['空橋', '捷徑']],
    ['靠港與船員', ['靠港與船員', '艦長大小事', '權限', '功能開關', '驗收清單', 'HIG', '指揮台']],
    ['專案', ['專案', '群島', '學習', '英語', '看板', '欄位', '拖曳', '狀態', '全部任務', '聚合']]
  ];
  var filterProg = '全部';
  var boardEl = null, boardSig = '';
  var REUSE_TQ = { 59: 1, 75: 1, 93: 1, 267: 1, 269: 1 };
  var BOX_NAMES = DATA.map(function (d) { return d.name; });
  function boxPrefix(title) {
    var m = title.match(/【([^】]+)】/);
    return (m && BOX_NAMES.indexOf(m[1]) >= 0) ? m[1] : null;
  }
  function featureOf(title, tq) {
    var bp = boxPrefix(title);
    if (bp) return bp;
    if (tq && TQ_FEATURE[tq]) return TQ_FEATURE[tq];
    for (var i = 0; i < KEYWORDS.length; i++) {
      var kws = KEYWORDS[i][1];
      for (var j = 0; j < kws.length; j++) if (title.indexOf(kws[j]) >= 0) return KEYWORDS[i][0];
    }
    return '未歸類';
  }
  function readNativeCards() {
    var out = [];
    document.querySelectorAll('section.board-column').forEach(function (sec) {
      var m = (sec.className || '').match(/(?:^|\s)status-([a-z0-9_]+)/i);
      var key = m ? m[1] : '';
      var head = sec.querySelector('h2');
      var headText = head ? (head.textContent || '').trim() : '';
      sec.querySelectorAll('.task-card').forEach(function (card) {
        var open = card.querySelector('.task-card-open');
        var raw = ((open && open.textContent) || card.textContent || '').replace(/\s+/g, ' ').trim();
        var tqm = raw.match(/TQ-(\d+)/);
        var tq = tqm ? parseInt(tqm[1], 10) : null;
        var prog = (tq && PAUSED_TQ[tq]) ? '暫停'
          : (STATUS_PROG[key] || CUSTOM_PROG[key] || CUSTOM_PROG[key.split('_').pop()]
            || (PROGRESS.indexOf(headText) >= 0 ? headText : '未開始'));
        out.push({ title: raw, tq: tq, prog: prog, feature: featureOf(raw, tq), counted: !!(boxPrefix(raw) || (tq && REUSE_TQ[tq])), id: card.getAttribute('data-task-id') || raw });
      });
    });
    return out;
  }
  function renderFeatureBoard() {
    if (!boardEl || (boardEl.closest('.hfb-wrap') && !boardEl.closest('.hfb-wrap').open)) return;
    var cards = readNativeCards();
    var sig = filterProg + '|' + cards.map(function (c) { return c.id + ':' + c.prog + ':' + c.feature; }).join(',');
    if (sig === boardSig) return;
    boardSig = sig;
    var byFeature = {};
    cards.forEach(function (c) { (byFeature[c.feature] = byFeature[c.feature] || []).push(c); });
    var names = DATA.map(function (d) { return d.name; });
    if (byFeature['未歸類']) names.push('未歸類');
    boardEl.textContent = '';
    names.forEach(function (name) {
      var d = DATA.filter(function (x) { return x.name === name; })[0];
      var col = document.createElement('div');
      col.className = 'hfb-col'; col.dataset.feature = name;
      var head = document.createElement('div'); head.className = 'hfb-col-head';
      var nm = document.createElement('span'); nm.textContent = (d ? d.icon + ' ' : '') + name;
      head.appendChild(nm);
      var meta = document.createElement('div'); meta.className = 'hfb-col-meta';
      var list = byFeature[name] || [];
      var st = statsOf(cards, name);
      if (d) {
        var pct = document.createElement('span'); pct.className = 'hfb-col-pct'; pct.textContent = pctText(st);
        head.appendChild(pct);
      }
      meta.textContent = metaText(st);
      col.append(head, meta);
      var shown = list.filter(function (c) { return filterProg === '全部' || c.prog === filterProg; });
      if (!shown.length) {
        var empty = document.createElement('div'); empty.className = 'hfb-empty';
        empty.textContent = list.length ? '此進度沒有卡片' : '目前沒有卡片(欄位保留)';
        col.appendChild(empty);
      }
      shown.forEach(function (c) {
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'hfb-task';
        var t = document.createElement('span'); t.className = 'hfb-task-title'; t.textContent = c.title;
        var tag = document.createElement('span'); tag.className = 'hfb-prog';
        tag.dataset.prog = c.prog; tag.textContent = c.prog;
        btn.append(t, tag);
        btn.addEventListener('click', function () {
          var native = document.querySelector('.task-card[data-task-id="' + CSS.escape(c.id) + '"] .task-card-open')
            || [].slice.call(document.querySelectorAll('.task-card-open')).filter(function (e) { return (e.textContent || '').indexOf(c.title.slice(0, 12)) >= 0; })[0];
          if (native) { native.scrollIntoView({ block: 'center' }); native.click(); }
        });
        col.appendChild(btn);
      });
      boardEl.appendChild(col);
    });
  }
  function buildFeatureBoard() {
    var wrap = document.createElement('div');
    var title = document.createElement('div'); title.className = 'hfb-title';
    title.textContent = '功能艙區看板(欄位=功能艙區、進度=標籤)';
    var sub = document.createElement('p'); sub.className = 'hfb-sub';
    sub.textContent = '現有卡片依功能歸欄,空欄保留;已取消與暫停卡不計入百分比。每欄% 與上方總覽同由任務卡狀態計算。改進度在下方原看板拖曳或編輯,百分比即時跟著變;點卡開啟原卡片。';
    var filters = document.createElement('div'); filters.className = 'hfb-filters';
    ['全部'].concat(PROGRESS).forEach(function (prog) {
      var chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'hfb-chip'; chip.textContent = prog;
      chip.setAttribute('aria-pressed', prog === filterProg ? 'true' : 'false');
      chip.addEventListener('click', function () {
        filterProg = prog; boardSig = '';
        filters.querySelectorAll('.hfb-chip').forEach(function (c) { c.setAttribute('aria-pressed', c.textContent === prog ? 'true' : 'false'); });
        renderFeatureBoard();
      });
      filters.appendChild(chip);
    });
    boardEl = document.createElement('div'); boardEl.className = 'hfb-board';
    wrap.append(title, sub, filters, boardEl);
    return wrap;
  }

  function buildPanel() {
    panel = document.createElement('details');
    panel.id = 'helm-sitemap'; panel.open = pctStoredOpen();
    panel.addEventListener('toggle', function () {
      try { localStorage.setItem('helm.sitemap.pctOpen', panel.open ? '1' : '0'); } catch (e) {}
      syncStar();
    });
    var sum = document.createElement('summary');
    sum.textContent = '舵台輿圖 · 功能艙區完成度';
    var sub = document.createElement('p'); sub.className = 'hsm-sub';
    sub.textContent = '9 個功能艙區,一個箱子一個功能。百分比由任務卡狀態即時計算:已完成卡 ÷ 計入卡(已取消/暫停不計)。點卡片看卡片分布與功能清單;下方看板拖曳改狀態,百分比馬上跟著變。';
    var grid = document.createElement('div'); grid.className = 'hsm-grid';
    var allCards = readNativeCards();
    DATA.forEach(function (d) {
      var st = statsOf(allCards, d.name);
      var card = document.createElement('div');
      card.className = 'hsm-card'; card.dataset.sitemapName = d.name;
      var head = document.createElement('button');
      head.type = 'button'; head.className = 'hsm-head';
      head.setAttribute('aria-expanded', 'false');
      var top = document.createElement('span'); top.className = 'hsm-top';
      var ic = document.createElement('span'); ic.className = 'hsm-icon'; ic.textContent = d.icon;
      var nm = document.createElement('span'); nm.className = 'hsm-name'; nm.textContent = d.name;
      var pct = document.createElement('span'); pct.className = 'hsm-pct'; pct.textContent = pctText(st);
      top.append(ic, nm, pct);
      var bar = document.createElement('span'); bar.className = 'hsm-bar';
      var fill = document.createElement('span'); fill.className = 'hsm-fill';
      fill.style.width = (st.pct == null ? 0 : Math.max(0, Math.min(100, st.pct))) + '%';
      bar.appendChild(fill);
      var meta = document.createElement('span'); meta.className = 'hsm-meta';
      var tag = document.createElement('span'); tag.className = 'hsm-tag'; tag.textContent = statusOfStats(st);
      var cnt = document.createElement('span');
      cnt.textContent = metaText(st);
      meta.append(tag, cnt);
      var note = document.createElement('span'); note.className = 'hsm-note';
      note.textContent = metaText(st);
      head.append(top, bar, meta, note);
      head.addEventListener('click', function () {
        var wasOpen = card.classList.contains('open');
        grid.querySelectorAll('.hsm-card.open').forEach(function (c) { c.classList.remove('open'); c.querySelector('.hsm-head').setAttribute('aria-expanded', 'false'); });
        detailBox.textContent = '';
        if (wasOpen) { detailBox.classList.remove('open'); return; }
        card.classList.add('open');
        head.setAttribute('aria-expanded', 'true');
        var detail = document.createElement('div'); detail.className = 'hsm-detail';
        detail.style.display = 'block';
        var dh = document.createElement('div'); dh.className = 'hsm-sec';
        var stNow = statsOf(readNativeCards(), d.name);
        dh.textContent = d.name + ' ' + pctText(stNow) + ' · ' + metaText(stNow) + ' · ' + statusOfStats(stNow);
        detail.appendChild(dh);
        detail.appendChild(section('功能清單參考(不決定百分比)', d.done));
        if (d.pending.length) detail.appendChild(section('清單待驗收 / 待決策(參考)', d.pending));
        detail.appendChild(section('強化建議(未來可加,目標 95%+)', d.future));
        if (d.match.length) {
          var goBtn = document.createElement('button');
          goBtn.type = 'button'; goBtn.className = 'hsm-go'; goBtn.textContent = '前往「' + d.name + '」';
          goBtn.addEventListener('click', function () { go(d); });
          detail.appendChild(goBtn);
        }
        detailBox.appendChild(detail);
        detailBox.classList.add('open');
      });
      card.append(head);
      grid.appendChild(card);
    });
    var detailBox = document.createElement('div'); detailBox.className = 'hsm-detail-box';
    var fbWrap = document.createElement('details'); fbWrap.className = 'hfb-wrap';
    var fbSum = document.createElement('summary'); fbSum.textContent = '功能欄看板（點開）';
    fbWrap.append(fbSum, buildFeatureBoard());
    fbWrap.addEventListener('toggle', function () { if (fbWrap.open) { boardSig = ''; renderFeatureBoard(); } });
    fbSum.addEventListener('click', function () { setTimeout(function () { if (fbWrap.open) { boardSig = ''; renderFeatureBoard(); } }, 0); });
    var sailorNote = document.createElement('p'); sailorNote.className = 'hsm-note';
    sailorNote.style.display = 'block';
    sailorNote.textContent = '小水手是家人功能(9箱外),預設只開給艦長,家人需在艦長大小事打開。';
    panel.append(sum, sub, grid, sailorNote, detailBox, fbWrap);
    return panel;
  }

  var pctSig = '';
  function refreshPct() {
    if (!panel || !panel.isConnected) return;
    var cards = readNativeCards();
    var sig = cards.map(function (c) { return c.id + ':' + c.prog + ':' + c.feature; }).join(',');
    if (sig === pctSig) return;
    pctSig = sig;
    DATA.forEach(function (d) {
      var card = panel.querySelector('.hsm-card[data-sitemap-name="' + d.name + '"]');
      if (!card) return;
      var st = statsOf(cards, d.name);
      var pct = card.querySelector('.hsm-pct'); if (pct) pct.textContent = pctText(st);
      var fill = card.querySelector('.hsm-fill');
      if (fill) fill.style.width = (st.pct == null ? 0 : Math.max(0, Math.min(100, st.pct))) + '%';
      var tag = card.querySelector('.hsm-tag'); if (tag) tag.textContent = statusOfStats(st);
      var meta = card.querySelector('.hsm-meta span:last-child'); if (meta) meta.textContent = metaText(st);
    });
  }
  function ensure() {
    var board = document.querySelector('section.tf-board');
    /* 只在舵台輿圖專案看板顯示:艦長大小事等覆蓋頁開啟、看板不存在/隱藏、
       或切到其他專案時一律移除,避免標題列外洩到其他頁面(2026-12-19 截圖) */
    var overlay = document.getElementById('helm-captain-page');
    /* 百分比只在舵台輿圖看板頁:點了左欄其他功能(同舟/千帆/海門…)就移除,
       不跟著每一頁擠版面(2026-12-22 實機影片)。功能鈕 aria-current 或
       目前畫面標記為功能頁時都算離開看板。 */
    var featureCurrent = document.querySelector('aside.tf-nav .helm-fn[aria-current="page"], aside.tf-nav a.helm-erpnext-entry[aria-current="page"]');
    var onFeature = document.documentElement.dataset.helmCurrentView === 'feature';
    if (!board || overlay || featureCurrent || onFeature || board.getClientRects().length === 0 || !isSitemapProject()) {
      if (panel && panel.isConnected) panel.remove();
      removeStar();
      return;
    }
    if (!panel) buildPanel();
    if (!(panel.isConnected && panel.nextSibling === board)) {
      /* 放在看板 section 外面,避免干擾 React 管理的 DOM */
      board.parentElement.insertBefore(panel, board);
      boardSig = '';
    }
    ensureStar(board);
    refreshPct();
    renderFeatureBoard();
  }
  /* 融合第6批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('sitemap', document.documentElement, ensure, { childList: true, subtree: true });
  ensure();
})();
