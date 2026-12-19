/* HELM 舵台輿圖:功能艙區完成度總覽(清單驅動)。
   名詞定案(2026-12-19):輿圖 12 個功能箱子統稱「功能艙區」,每艙區一個功能、卡片是艙區任務;
   左欄第一層每個功能都是一個大箱子,旁邊顯示完成度%(2026-12-19 使用者定案),讀本清單即時算、單一來源。
   百分比邏輯:現階段% = 已完成 ÷ (已完成 + 待驗收/待決策),即時由下方清單計算,不是靜態評估值。
   強化建議(未來可加)不拉低現階段%,另顯示「含未來%」= 已完成 ÷ 全部項目。
   維護方式:功能上線/驗收通過就把項目從 pending 移到 done;新想法加進 future;百分比自動跟著變。
   點卡片展開三區清單;「前往功能」按鈕去點左欄對應入口(找不到就提示,可能被功能開關關閉)。
   功能欄看板(2026-12-19 使用者定案):欄位=功能、卡片=該功能任務、進度=卡片標籤+篩選;
   空功能欄保留顯示(此看板例外於空欄不顯示);暫停卡 TQ-69/87/117 標暫停不算百分比;
   每欄上方完成 x/y 與% 與上方總覽清單同一份 DATA 連動。卡片即時讀下方原看板 DOM 歸欄,
   不刪卡、不改正式資料;改進度在原看板拖曳/編輯,標籤自動跟著變,點卡開啟原卡片。 */
(function () {
  'use strict';
  if (window.__helmSitemap) return; window.__helmSitemap = 1;

  var DATA = [
    { name: '全部任務', icon: '▤', match: ['全部任務'],
      done: ['聚合所有專案卡片', '狀態欄位管理(新增/改名/換色/刪除)', '空欄不顯示+管理狀態入口', '欄位拖曳不整頁重整', '專案/欄位順序跨裝置同步', '背景更新不打斷前台', '原生數值版面', '搜尋與排序', '三主題套齊'],
      pending: ['待驗收:兩裝置拖曳同步實機確認'],
      future: ['卡片批次操作(多選移動/刪除)', '到期提醒推播', '看板篩選條件儲存'] },
    { name: '任務看板', icon: '▤', match: ['全部任務'],
      done: ['專案看板', '新增自訂狀態', '欄位拖曳平順換位', '桌機專案拖曳把手常駐', '卡片編輯與指派', '狀態跨裝置同步', '背景存檔失敗回滾提示', '手機點擊區≥44', '原生卡片數值'],
      pending: ['待驗收:欄位拖曳手感實機確認'],
      future: ['卡片封面圖/標籤顏色', '子任務清單', '看板活動紀錄'] },
    { name: '航行日誌', icon: '▦', match: ['航行日誌', '工時與日曆'],
      done: ['工時填寫與月曆檢視', 'Google 日曆自動同步(一對二)', 'ECP 單向同步上線(15筆實證)', 'ECP 任務欄自動套用', '請假不套任務(照日曆設定)', '單向/雙向同步開關', '儲存停手1分鐘自動同步+每日08:05補漏', '同步結果常駐顯示筆數', '負責人/部門/多任務自動撈取', '起始月份可設定', '匯入檔備援保留', '工時建議卡', '背景更新不打斷輸入', '航行設定子階層展開'],
      pending: ['待驗收:ECP 雙向拉回實測', '待決策:知識庫 Google Drive 接資料'],
      future: ['工時週/月統計圖表', '未填工時提醒', 'ECP 同步異常主動通知'] },
    { name: '航行設定', icon: '⚙', match: ['航行設定'],
      done: ['ECP 帳密安全區加密儲存', '測試連線按鈕形式+本人資訊', '同步方向開關', '任務清單全撈下拉可選', '負責人/部門空白自動填入', '一對二同步狀態常駐', '手動同步保留', '背景間隔移出至全站設定(留指路卡)', '錯誤訊息繁中白話', '職務對應', '每月任務自動對應'],
      pending: ['待驗收:自動帶入欄位實機確認'],
      future: ['同步紀錄歷史查詢', '多 ECP 帳號切換'] },
    { name: '同舟名錄', icon: '⚓', match: ['同舟名錄'],
      done: ['姓氏頭像漸層', '姓名+職稱+英文名一行', '分機第二行', '右邊只有電話按鈕靠右', '無信箱按鈕', '隱藏沒分機沒手機列', '搜尋', 'Excel 分機表整批取代', '手機小卡精簡'],
      pending: ['待實機確認:頭像顏色/英文名間距/撥號'],
      future: ['部門篩選', '常用聯絡人置頂', '名錄異動通知'] },
    { name: '千帆名錄', icon: '⛵', match: ['千帆名錄'],
      done: ['通訊錄列表', '分帳欄位', '寫回失敗修復(格式誤判+橋接函式)', '錯誤訊息繁中白話', '搜尋', '編輯儲存', '三主題', '背景更新不打斷'],
      pending: ['待驗收:再存一次確認寫回', '待驗收:通訊錄分帳實測'],
      future: ['名片掃描建檔', '重複聯絡人合併', '匯出通訊錄'] },
    { name: '海門望潮', icon: '◈', match: ['海門望潮'],
      done: ['投資頁面入口', '金銀島改名海門望潮', '獨立殼不干擾主頁', '功能開關伺服器端擋資料', '三主題', '左欄入口'],
      pending: ['待決策:投資功能遷移範圍', '待決策:舊帳資料去留', '待決策:與股票網站分工', '待決策:報表格式', '待決策:是否開放艦員'],
      future: ['持股總覽整合', '股息日曆', '風險指標'] },
    { name: '天眼鑑庫', icon: '▣', match: ['天眼鑑庫'],
      done: ['獨立鑑庫殼', '左欄入口', '功能開關', '三主題', 'smoke 檢查對齊獨立殼'],
      pending: ['待決策:盤點範圍', '待決策:借還流程', '待決策:是否建表', '待決策:掃描方式', '待決策:權限分級'],
      future: ['手機掃描盤點', '借還紀錄', '庫存異動提醒'] },
    { name: '司庫總賬', icon: '＄', match: ['司庫總賬'],
      done: ['總賬入口', '關係人欄位', '交易紀錄', '功能開關', '三主題', '左欄入口', '背景更新', '搜尋', '篩選', '匯出', '權限擋資料', '原生版面', '手機檢視'],
      pending: ['待驗收:關係人報表格式確認', '待驗收:應收款篩選', '待決策:報表工具化範圍', '待驗收:不同帳號權限實測', '待決策:舊線對帳', '待驗收:金額核對', '待決策:開放範圍'],
      future: ['月結報表自動產生', '應收逾期提醒', '圖表總覽'] },
    { name: '空橋', icon: '⧉', match: ['空橋', '捷徑'],
      done: ['改名空橋(原捷徑)', '連結捷徑列表', '跟帳號跨裝置同步', '新增連結', '改名/改連結', '刪除', '排序', '本機快取離線備援', '首次遷移上傳'],
      pending: ['待驗收:跨裝置同步實機確認'],
      future: ['連結分組/資料夾', '常用置頂', '圖示自動抓取'] },
    { name: '艦長大小事', icon: '⚙', match: ['艦長大小事'],
      done: ['功能開關統一入口', '關閉伺服器端擋資料', '登艦核准', '艦員權限卡圖示與導航一致', '艦員卡桌機3-4張並排', '全站設定分頁(背景間隔)', '離艦紅字按鈕', 'HIG 分組與標題統一', '靠港與船員改名', '外觀/主題設定', '同步連動說明', '帳號分組', '手機點擊區≥44'],
      pending: ['待決策:一般艦員能否調背景間隔', '待驗收:權限不同帳號實測', '待決策:各頁大標題/手機導航字級'],
      future: ['操作紀錄查詢', '艦員邀請連結', '功能開關變更通知'] },
    { name: '專案', icon: '◇', match: [],
      done: ['左欄專案列表', '專案拖曳排序', '順序跨裝置同步', '專案第一層圖示', '數量顯示', '展開收合', '等距導航列', '文字垂直置中', '原生數值'],
      pending: ['待驗收:兩裝置順序同步實機確認'],
      future: ['專案封存', '專案顏色/圖示自選'] }
  ];

  function pctOf(d) {
    var cur = d.done.length + d.pending.length;
    var all = cur + d.future.length;
    return {
      now: cur ? Math.round(d.done.length / cur * 100) : 100,
      withFuture: all ? Math.round(d.done.length / all * 100) : 100
    };
  }
  function statusOf(d) {
    if (!d.pending.length) return '已上線';
    return d.pending.some(function (p) { return p.indexOf('待決策') === 0; }) ? '待決策' : '待驗收';
  }

  var css = '.helm-nav-pct{margin-left:auto;padding-left:6px;font-size:11px;font-weight:700;opacity:.75;font-variant-numeric:tabular-nums;pointer-events:none;white-space:nowrap;}'
    + ''
    + '#helm-sitemap{margin:10px 14px 4px;border:1px solid var(--border-strong,rgba(127,163,178,.35));border-radius:14px;padding:10px 14px 14px;background:var(--surface-raised,rgba(127,163,178,.06));}'
    + '#helm-sitemap summary{cursor:pointer;font-size:16px;font-weight:700;min-height:44px;display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-sub{font-size:12.5px;opacity:.7;margin:0 0 12px;line-height:1.6;}'
    + '#helm-sitemap .hsm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;align-items:start;}'
    + '#helm-sitemap .hsm-card{display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:12px;border:1px solid var(--border-strong,rgba(127,163,178,.35));background:var(--surface-raised,rgba(127,163,178,.08));}'
    + '#helm-sitemap .hsm-head{display:flex;flex-direction:column;gap:6px;min-height:44px;background:none;border:none;color:inherit;text-align:left;cursor:pointer;font:inherit;padding:0;}'
    + '#helm-sitemap .hsm-top{display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-icon{font-size:17px;line-height:1;}'
    + '#helm-sitemap .hsm-name{font-size:15px;font-weight:600;flex:1 1 auto;min-width:0;}'
    + '#helm-sitemap .hsm-pct{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hsm-bar{height:6px;border-radius:3px;background:rgba(127,163,178,.22);overflow:hidden;}'
    + '#helm-sitemap .hsm-fill{height:100%;border-radius:3px;background:var(--accent,#30a46c);display:block;}'
    + '#helm-sitemap .hsm-meta{display:flex;align-items:center;gap:8px;font-size:12px;opacity:.85;flex-wrap:wrap;}'
    + '#helm-sitemap .hsm-tag{padding:1px 8px;border-radius:999px;border:1px solid var(--border-strong,rgba(127,163,178,.4));white-space:nowrap;}'
    + '#helm-sitemap .hsm-note{font-size:12px;opacity:.65;}'
    + '#helm-sitemap .hsm-detail{display:none;border-top:1px solid rgba(127,163,178,.25);padding-top:8px;}'
    + '#helm-sitemap .hsm-card.open .hsm-detail{display:block;}'
    + '#helm-sitemap .hsm-sec{font-size:12px;font-weight:700;opacity:.8;margin:8px 0 4px;}'
    + '#helm-sitemap .hsm-list{margin:0;padding-left:18px;font-size:12.5px;line-height:1.7;opacity:.9;}'
    + '#helm-sitemap .hsm-go{margin-top:10px;min-height:44px;border-radius:10px;border:1px solid var(--border-strong,rgba(127,163,178,.45));background:rgba(127,163,178,.14);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;width:100%;}'
    + '#helm-sitemap .hfb-title{font-size:15px;font-weight:700;margin:18px 0 4px;}'
    + '#helm-sitemap .hfb-sub{font-size:12.5px;opacity:.7;margin:0 0 10px;line-height:1.6;}'
    + '#helm-sitemap .hfb-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;}'
    + '#helm-sitemap .hfb-chip{min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid var(--border-strong,rgba(127,163,178,.45));background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;}'
    + '#helm-sitemap .hfb-chip[aria-pressed=true]{background:var(--accent,#168b9d);color:#fff;border-color:transparent;}'
    + '#helm-sitemap .hfb-board{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px;align-items:flex-start;}'
    + '#helm-sitemap .hfb-col{flex:0 0 220px;border:1px solid var(--border-strong,rgba(127,163,178,.35));border-radius:12px;padding:10px;background:var(--surface-raised,rgba(127,163,178,.06));}'
    + '#helm-sitemap .hfb-col-head{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:700;}'
    + '#helm-sitemap .hfb-col-pct{margin-left:auto;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hfb-col-meta{font-size:12px;opacity:.7;margin:2px 0 8px;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hfb-empty{font-size:12px;opacity:.55;border:1px dashed rgba(127,163,178,.4);border-radius:10px;padding:10px;text-align:center;}'
    + '#helm-sitemap .hfb-task{display:block;width:100%;text-align:left;min-height:44px;border:1px solid var(--border-strong,rgba(127,163,178,.35));border-radius:10px;background:rgba(127,163,178,.10);color:inherit;font:inherit;padding:9px 10px;margin-bottom:8px;cursor:pointer;}'
    + '#helm-sitemap .hfb-task-title{font-size:13px;line-height:1.5;display:block;}'
    + '#helm-sitemap .hfb-prog{display:inline-block;margin-top:6px;padding:1px 8px;border-radius:999px;font-size:11px;border:1px solid var(--border-strong,rgba(127,163,178,.45));}'
    + '#helm-sitemap .hfb-prog[data-prog="已完成"]{background:rgba(48,164,108,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="待驗收"]{background:rgba(245,165,36,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="進行中"]{background:rgba(56,132,255,.25);}'
    + '#helm-sitemap .hfb-prog[data-prog="暫停"]{opacity:.6;}'
    + '@media (max-width:700px){#helm-sitemap{margin:8px;}#helm-sitemap .hsm-grid{grid-template-columns:1fr 1fr;}#helm-sitemap .hfb-col{flex-basis:78vw;}}';
  var st = document.createElement('style'); st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var PROJECT_ID = '4ec9b2ba-91cc-4de8-92de-50b7030f49e0';
  var panel = null;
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
  var PROGRESS = ['未開始', '進行中', '待驗收', '已完成', '暫停'];
  var PAUSED_TQ = { 69: 1, 87: 1, 117: 1 };
  var STATUS_PROG = { backlog: '未開始', todo: '未開始', in_progress: '進行中', blocked: '進行中', in_review: '待驗收', done: '已完成', cancelled: '暫停', canceled: '暫停', archived: '暫停' };
  /* 已知卡片依功能歸欄(TQ 編號);其餘用標題關鍵字,對不到進「未歸類」不刪卡 */
  var TQ_FEATURE = {
    59: '天眼鑑庫', 69: '海門望潮', 87: '同舟名錄', 93: '千帆名錄', 117: '航行日誌',
    260: '司庫總賬', 263: '航行日誌', 264: '航行日誌', 265: '航行日誌', 266: '千帆名錄',
    267: '司庫總賬', 268: '艦長大小事', 269: '海門望潮', 270: '專案', 271: '專案',
    272: '專案', 273: '司庫總賬', 274: '艦長大小事', 275: '空橋'
  };
  var KEYWORDS = [
    ['航行設定', ['航行設定', 'ECP設定']],
    ['航行日誌', ['航行日誌', '工時', '日曆', 'ECP', '知識庫', 'Drive']],
    ['同舟名錄', ['同舟', '分機']],
    ['千帆名錄', ['千帆', '通訊錄', '名片', '廠商']],
    ['海門望潮', ['海門', '金銀島', '投資', '應收']],
    ['天眼鑑庫', ['天眼', '鑑庫', '盤點', '資產']],
    ['司庫總賬', ['司庫', '總賬', '關係人', '對帳', '報表']],
    ['空橋', ['空橋', '捷徑']],
    ['艦長大小事', ['艦長大小事', '權限', '功能開關', '驗收清單', 'HIG', '指揮台']],
    ['任務看板', ['看板', '欄位', '拖曳', '狀態']],
    ['全部任務', ['全部任務', '聚合']],
    ['專案', ['專案', '群島', '學習', '英語']]
  ];
  var filterProg = '全部';
  var boardEl = null, boardSig = '';
  function featureOf(title, tq) {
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
          : (STATUS_PROG[key] || (PROGRESS.indexOf(headText) >= 0 ? headText : '未開始'));
        out.push({ title: raw, tq: tq, prog: prog, feature: featureOf(raw, tq), id: card.getAttribute('data-task-id') || raw });
      });
    });
    return out;
  }
  function renderFeatureBoard() {
    if (!boardEl) return;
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
      var active = list.filter(function (c) { return c.prog !== '暫停'; });
      var doneCards = active.filter(function (c) { return c.prog === '已完成'; }).length;
      if (d) {
        var p = pctOf(d);
        var pct = document.createElement('span'); pct.className = 'hfb-col-pct'; pct.textContent = p.now + '%';
        head.appendChild(pct);
        meta.textContent = '清單完成 ' + d.done.length + '/' + (d.done.length + d.pending.length)
          + ' · 卡片 ' + doneCards + '/' + active.length + (list.length > active.length ? '(暫停 ' + (list.length - active.length) + ' 不計)' : '');
      } else {
        meta.textContent = '卡片 ' + doneCards + '/' + active.length;
      }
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
    sub.textContent = '現有卡片依功能歸欄,空欄保留;暫停卡不算百分比。每欄% 與上方總覽清單連動。改進度在下方原看板拖曳或編輯,標籤自動更新;點卡開啟原卡片。';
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
    panel.id = 'helm-sitemap'; panel.open = true;
    var sum = document.createElement('summary');
    sum.textContent = '✦ 舵台輿圖 · 功能艙區完成度';
    var sub = document.createElement('p'); sub.className = 'hsm-sub';
    sub.textContent = '12 個功能艙區,一個箱子一個功能,逐箱完善。清單驅動,即時計算:現階段% = 已完成 ÷ (已完成+待驗收/待決策)。強化建議是未來可加,不拉低現階段%,另標含未來%。點卡片展開清單;下方卡片看板照常推進。';
    var grid = document.createElement('div'); grid.className = 'hsm-grid';
    DATA.forEach(function (d) {
      var p = pctOf(d);
      var card = document.createElement('div');
      card.className = 'hsm-card'; card.dataset.sitemapName = d.name;
      var head = document.createElement('button');
      head.type = 'button'; head.className = 'hsm-head';
      head.setAttribute('aria-expanded', 'false');
      var top = document.createElement('span'); top.className = 'hsm-top';
      var ic = document.createElement('span'); ic.className = 'hsm-icon'; ic.textContent = d.icon;
      var nm = document.createElement('span'); nm.className = 'hsm-name'; nm.textContent = d.name;
      var pct = document.createElement('span'); pct.className = 'hsm-pct'; pct.textContent = p.now + '%';
      top.append(ic, nm, pct);
      var bar = document.createElement('span'); bar.className = 'hsm-bar';
      var fill = document.createElement('span'); fill.className = 'hsm-fill';
      fill.style.width = Math.max(0, Math.min(100, p.now)) + '%';
      bar.appendChild(fill);
      var meta = document.createElement('span'); meta.className = 'hsm-meta';
      var tag = document.createElement('span'); tag.className = 'hsm-tag'; tag.textContent = statusOf(d);
      var cnt = document.createElement('span');
      cnt.textContent = '完成 ' + d.done.length + '/' + (d.done.length + d.pending.length) + ' · 含未來 ' + p.withFuture + '%';
      meta.append(tag, cnt);
      var note = document.createElement('span'); note.className = 'hsm-note';
      note.textContent = d.pending.length ? d.pending[0] : '現階段清單全完成,點開看強化建議';
      head.append(top, bar, meta, note);
      head.addEventListener('click', function () {
        var open = card.classList.toggle('open');
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      var detail = document.createElement('div'); detail.className = 'hsm-detail';
      detail.appendChild(section('現有功能(已完成)', d.done));
      if (d.pending.length) detail.appendChild(section('待驗收 / 待決策', d.pending));
      detail.appendChild(section('強化建議(未來可加,目標 95%+)', d.future));
      if (d.match.length) {
        var goBtn = document.createElement('button');
        goBtn.type = 'button'; goBtn.className = 'hsm-go'; goBtn.textContent = '前往「' + d.name + '」';
        goBtn.addEventListener('click', function () { go(d); });
        detail.appendChild(goBtn);
      }
      card.append(head, detail);
      grid.appendChild(card);
    });
    panel.append(sum, sub, grid, buildFeatureBoard());
    return panel;
  }

  /* 左欄第一層大箱子完成度%:同一份 DATA 即時算,不另存數字 */
  var navPctBusy = false, navPctAt = 0;
  function navPct() {
    var now = Date.now();
    if (navPctBusy || now - navPctAt < 1500) return;
    navPctAt = now; navPctBusy = true;
    try { navPctInner(); } finally { navPctBusy = false; }
  }
  function navPctInner() {
    var nav = document.querySelector('aside.tf-nav'); if (!nav) return;
    var els = nav.querySelectorAll('button, a');
    DATA.forEach(function (d) {
      if (d.name === '任務看板') return; /* 無獨立左欄入口,與全部任務同箱 */
      var names = d.name === '專案' ? ['專案'] : (d.match.length ? d.match : [d.name]);
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        if (el.classList.contains('helm-project-link')) continue;
        var clone = el.cloneNode(true);
        clone.querySelectorAll('.helm-nav-pct').forEach(function (n) { n.remove(); });
        var t = (clone.textContent || '').replace(/\s+/g, '');
        var hit = names.some(function (n) { return t.indexOf(n) >= 0 && t.length <= n.length + 6; });
        if (!hit) continue;
        var pct = pctOf(d).now + '%';
        var span = el.querySelector(':scope > .helm-nav-pct');
        if (!span) { span = document.createElement('span'); span.className = 'helm-nav-pct'; el.appendChild(span); }
        if (span.textContent !== pct) span.textContent = pct;
        var ttl = d.name + '完成度 ' + pct; if (span.title !== ttl) span.title = ttl;
        break;
      }
    });
  }
  function ensure() {
    navPct();
    var board = document.querySelector('section.tf-board');
    /* 只在舵台輿圖專案看板顯示:艦長大小事等覆蓋頁開啟、看板不存在/隱藏、
       或切到其他專案時一律移除,避免標題列外洩到其他頁面(2026-12-19 截圖) */
    var overlay = document.getElementById('helm-captain-page');
    if (!board || overlay || board.getClientRects().length === 0 || !isSitemapProject()) {
      if (panel && panel.isConnected) panel.remove();
      return;
    }
    if (panel && panel.isConnected && panel.nextSibling === board) { renderFeatureBoard(); return; }
    if (!panel) buildPanel();
    /* 放在看板 section 外面,避免干擾 React 管理的 DOM */
    board.parentElement.insertBefore(panel, board);
    boardSig = ''; renderFeatureBoard();
  }
  new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true });
  ensure();
})();
