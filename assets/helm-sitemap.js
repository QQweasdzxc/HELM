/* HELM 舵台輿圖:9 個箱子完成度總覽。
   名詞定案(2026-12-20):左欄第一層一共 9 個箱子(照左欄序:專案、同舟名錄、航行日誌、
   千帆名錄、海門望潮、天眼鑑庫、司庫總賬、空橋、靠港與船員),輿圖就叫 9 個箱子,
   每箱一個功能、卡片是該箱任務;完善度百分比只在輿圖看,左欄只留功能名稱與卡片數。
   百分比邏輯(2026-12-29 修復):% 讀資料來源 helm_sitemap_stats_v1 RPC
   (taskflow.issue 的 properties.helm_box + status,gate board+projects、只讀自己
   workspace 的舵台輿圖專案),不讀看板 DOM——已完成欄被顯示設定隱藏時 DOM 沒有
   done 卡,舊版因此算出 0/2、千帆無卡。已完成卡 ÷ 計入卡(待辦/未開始/進行中/
   驗收中/阻礙/待繼續/已完成/其他自訂狀態);已取消/已封存不計入分母。
   載入失敗明示「讀取失敗」+重試,不顯示 0% 冒充;無卡的箱顯示「—」。
   展開只留百分比/卡片完成 x/y/驗收中與「前往功能」(2026-12-29 使用者定案:
   功能清單文字不用出現,舊 DATA done/pending/future 清單已移除)。
   功能欄看板:欄位=箱子、卡片=該功能任務(點卡開啟原卡片,卡片列仍讀原看板 DOM);
   每欄上方 % 與完成 x/y 與上方總覽同由 RPC 統計計算,不受欄位隱藏影響。
   統計讀回後若有卡的狀態欄被隱藏,交 board-cols 的
   __helmRestoreColumnsWithCards 自動恢復顯示(不用使用者自己建欄)。 */
(function () {
  'use strict';
  if (window.__helmSitemap) return; window.__helmSitemap = 1;

  var BOXES = [
    { key: 'projects', name: '專案', icon: '◇', match: ['全部任務'] },
    { key: 'directory', name: '同舟名錄', icon: '⚓', match: ['同舟名錄'] },
    { key: 'worklog', name: '航行日誌', icon: '▦', match: ['航行日誌', '工時與日曆', '航行設定'] },
    { key: 'vendors', name: '千帆名錄', icon: '⛵', match: ['千帆名錄'] },
    { key: 'sea', name: '海門望潮', icon: '◈', match: ['海門望潮'] },
    { key: 'skyeye', name: '天眼鑑庫', icon: '▣', match: ['天眼鑑庫'] },
    { key: 'sikuo', name: '司庫總賬', icon: '＄', match: ['司庫總賬'] },
    { key: 'shortcuts', name: '空橋', icon: '⧉', match: ['空橋', '捷徑'] },
    { key: 'harbor', name: '靠港與船員', icon: '⚙', match: ['艦長大小事', '靠港與船員'] }
  ];

  /* 名稱單一來源:helm-core.js 功能清單(融合第1批);core 未載入時用上方寫死名備援,行為不變 */
  if (window.HelmCore) BOXES.forEach(function (d) {
    var f = window.HelmCore.feature(d.key);
    if (f) { d.name = f.name; d.icon = f.icon; }
  });

  /* 統計來源:helm_sitemap_stats_v1 RPC(helm_box+status),不讀 DOM。
     raw status 對應進度;自訂狀態 key 後綴對應見 CUSTOM_PROG(下方功能欄看板共用),
     對不到的自訂狀態計入分母標「其他」,不假裝已完成。已取消/已封存不計。 */
  var RAW_PROG = { backlog: '待辦', todo: '未開始', in_progress: '進行中', blocked: '阻礙', in_review: '驗收中', done: '已完成', cancelled: '已取消', canceled: '已取消', archived: '暫停' };
  var EXCLUDED_PROG = { '已取消': 1, '暫停': 1 };
  var statsState = { status: 'idle', boxes: {}, statusCounts: {}, projectId: null, error: '', fetchedAt: 0 };
  var statsInFlight = null, statsTimer = null, restoreTriedFor = '', statsRetryCount = 0, statsRetryTimer = null;
  function progOfRaw(raw) {
    if (RAW_PROG[raw]) return RAW_PROG[raw];
    if (typeof CUSTOM_PROG !== 'undefined' && (CUSTOM_PROG[raw] || CUSTOM_PROG[String(raw).split('_').pop()])) {
      return CUSTOM_PROG[raw] || CUSTOM_PROG[String(raw).split('_').pop()];
    }
    return '其他';
  }
  function statsOf(name) {
    var byStatus = (statsState.boxes && statsState.boxes[name] && statsState.boxes[name].by_status) || {};
    var byProg = {}, total = 0, done = 0, excluded = 0;
    Object.keys(byStatus).forEach(function (raw) {
      var n = Number(byStatus[raw]) || 0;
      if (!n) return;
      var prog = progOfRaw(raw);
      byProg[prog] = (byProg[prog] || 0) + n;
      if (EXCLUDED_PROG[prog]) excluded += n;
      else { total += n; if (prog === '已完成') done += n; }
    });
    return { total: total, done: done, byProg: byProg, excluded: excluded,
      pct: total ? Math.round(done / total * 100) : null };
  }
  function statsReady() { return statsState.status === 'ok' || statsState.status === 'stale'; }
  function pctText(st) { return (!statsReady() || st.pct == null) ? '—' : st.pct + '%'; }
  function metaText(st) {
    if (statsState.status === 'loading' || statsState.status === 'idle') return '卡片數讀取中…';
    if (statsState.status === 'error') return '讀取失敗';
    if (!st.total) return '尚無任務卡';
    var parts = ['卡片完成 ' + st.done + '/' + st.total];
    if (st.byProg['驗收中']) parts.push('驗收中 ' + st.byProg['驗收中']);
    return parts.join(' · ');
  }
  function currentProjectId() {
    try {
      var q = new URLSearchParams(location.search).get('project');
      if (q) return q;
    } catch (e) {}
    var sel = document.querySelector('.helm-project-link[aria-current="page"]');
    var row = sel && sel.closest('[data-project-row]');
    return row ? row.getAttribute('data-project-row') : null;
  }
  function restoreColumns() {
    if (!statsReady()) return;
    var pid = statsState.projectId || currentProjectId();
    if (!pid || typeof window.__helmRestoreColumnsWithCards !== 'function') return;
    var sig = pid + '|' + JSON.stringify(statsState.statusCounts);
    if (sig === restoreTriedFor) return;
    restoreTriedFor = sig;
    try {
      var r = window.__helmRestoreColumnsWithCards(pid, statsState.statusCounts);
      if (r && typeof r.then === 'function') r.then(function (res) {
        if (!res || res.ok === false) restoreTriedFor = '';
      }, function () { restoreTriedFor = ''; });
    } catch (e) { restoreTriedFor = ''; }
  }
  /* 首次讀取可能搶在登入 token 就緒前:失敗自動重試至多 3 次(間隔 3 秒),
     之後留錯誤明示+手動重試,不無限打 RPC */
  function scheduleStatsRetry() {
    if (statsRetryTimer || statsRetryCount >= 3) return;
    statsRetryCount++;
    statsRetryTimer = setTimeout(function () { statsRetryTimer = null; fetchStats(true); }, 3000);
  }
  function fetchStats(force) {
    if (statsInFlight) return statsInFlight;
    var now = Date.now();
    if (!force && statsState.status === 'ok' && now - statsState.fetchedAt < 3000) return Promise.resolve(statsState);
    if (!force && statsState.status === 'error' && now - statsState.fetchedAt < 15000) return Promise.resolve(statsState);
    var bridge = window.__helmAccessBridge;
    if (!bridge || typeof bridge.rpc !== 'function') {
      statsState.status = statsReady() ? 'stale' : 'error';
      statsState.error = '登入狀態還沒就緒';
      statsState.fetchedAt = now;
      renderStats();
      scheduleStatsRetry();
      return Promise.resolve(statsState);
    }
    if (!statsReady()) { statsState.status = 'loading'; renderStats(); }
    statsInFlight = bridge.rpc('helm_sitemap_stats_v1', { p_project_id: currentProjectId() })
      .then(function (j) {
        if (!j || typeof j !== 'object' || !j.boxes || typeof j.boxes !== 'object') throw new Error('統計格式不正確');
        statsRetryCount = 0;
        statsState = { status: 'ok', boxes: j.boxes, statusCounts: j.status_counts || {},
          projectId: j.project_id || currentProjectId(), error: '', fetchedAt: Date.now() };
        renderStats();
        boardSig = ''; renderFeatureBoard();
        restoreColumns();
      })
      .catch(function (e) {
        var had = statsReady();
        statsState.status = had ? 'stale' : 'error';
        statsState.error = (e && e.message) || '讀取失敗';
        statsState.fetchedAt = Date.now();
        renderStats();
        scheduleStatsRetry();
      })
      .then(function () { statsInFlight = null; return statsState; });
    return statsInFlight;
  }
  function scheduleStatsRefetch() {
    if (statsTimer) clearTimeout(statsTimer);
    statsTimer = setTimeout(function () { statsTimer = null; fetchStats(true); }, 800);
  }
  function setText(el, txt) { if (el && el.textContent !== txt) el.textContent = txt; }
  function renderStats() {
    if (!panel || !panel.isConnected) return;
    BOXES.forEach(function (d) {
      var card = panel.querySelector('.hsm-card[data-sitemap-name="' + d.name + '"]');
      if (!card) return;
      var st = statsOf(d.name);
      setText(card.querySelector('.hsm-pct'), pctText(st));
      var fill = card.querySelector('.hsm-fill');
      var w = (statsReady() && st.pct != null ? Math.max(0, Math.min(100, st.pct)) : 0) + '%';
      if (fill && fill.style.width !== w) fill.style.width = w;
      setText(card.querySelector('.hsm-meta'), metaText(st));
    });
    var errBox = panel.querySelector('.hsm-stats-error');
    if (errBox) {
      var show = statsState.status === 'error' || statsState.status === 'stale';
      if (errBox.hidden === show) errBox.hidden = !show;
      if (show) {
        setText(errBox.querySelector('.hsm-stats-error-msg'), statsState.status === 'stale'
          ? '完成度更新失敗,先顯示上次數字。'
          : '完成度讀取失敗,百分比先不顯示(不是 0%)。');
      }
    }
    var dh = panel.querySelector('.hsm-detail-head');
    if (dh && dh.dataset.sitemapName) {
      var dst = statsOf(dh.dataset.sitemapName);
      setText(dh, dh.dataset.sitemapName + ' ' + pctText(dst) + ' · ' + metaText(dst));
    }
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
    + '#helm-sitemap .hsm-note{font-size:12px;opacity:.65;}'
    + '#helm-sitemap .hsm-detail{display:none;border-top:1px solid color-mix(in srgb,var(--helm-board-line) 25%,transparent);padding-top:8px;}'
    + '#helm-sitemap .hsm-card.open .hsm-detail{display:block;}'
    + '#helm-sitemap .hsm-sec{font-size:12.5px;font-weight:700;opacity:.85;margin:8px 0 4px;}'
    + '#helm-sitemap .hsm-stats-error{border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));border-radius:10px;padding:10px;margin:0 0 10px;font-size:12.5px;line-height:1.6;}'
    + '#helm-sitemap .hsm-stats-error[hidden]{display:none;}'
    + '#helm-sitemap .hsm-retry{margin-top:8px;min-height:44px;width:100%;border-radius:10px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;}'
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
  var BOX_NAMES = BOXES.map(function (d) { return d.name; });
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
    var sig = filterProg + '|' + statsState.status + '|' + JSON.stringify(statsState.boxes) + '|' + cards.map(function (c) { return c.id + ':' + c.prog + ':' + c.feature; }).join(',');
    if (sig === boardSig) return;
    boardSig = sig;
    var byFeature = {};
    cards.forEach(function (c) { (byFeature[c.feature] = byFeature[c.feature] || []).push(c); });
    var names = BOXES.map(function (d) { return d.name; });
    if (byFeature['未歸類']) names.push('未歸類');
    boardEl.textContent = '';
    names.forEach(function (name) {
      var d = BOXES.filter(function (x) { return x.name === name; })[0];
      var col = document.createElement('div');
      col.className = 'hfb-col'; col.dataset.feature = name;
      var head = document.createElement('div'); head.className = 'hfb-col-head';
      var nm = document.createElement('span'); nm.textContent = (d ? d.icon + ' ' : '') + name;
      head.appendChild(nm);
      var meta = document.createElement('div'); meta.className = 'hfb-col-meta';
      var list = byFeature[name] || [];
      var st = statsOf(name);
      if (d) {
        var pct = document.createElement('span'); pct.className = 'hfb-col-pct'; pct.textContent = pctText(st);
        head.appendChild(pct);
      }
      meta.textContent = metaText(st);
      col.append(head, meta);
      var shown = list.filter(function (c) { return filterProg === '全部' || c.prog === filterProg; });
      if (!shown.length) {
        var empty = document.createElement('div'); empty.className = 'hfb-empty';
        empty.textContent = list.length ? '此進度沒有卡片'
          : (d && statsReady() && st.total ? '卡片在下方原看板(欄位恢復顯示後可點開)' : '目前沒有卡片(欄位保留)');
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
    sub.textContent = '現有卡片依功能歸欄,空欄保留;已取消與已封存不計入百分比。每欄% 與上方總覽同由任務卡狀態計算(讀資料來源,不受欄位隱藏影響)。改進度在下方原看板拖曳或編輯;點卡開啟原卡片。';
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
    sub.textContent = '9 個功能艙區,一個箱子一個功能。百分比由任務卡狀態計算:已完成卡 ÷ 計入卡(已取消/已封存不計),讀資料來源不受欄位隱藏影響。';
    var errBox = document.createElement('div'); errBox.className = 'hsm-stats-error'; errBox.hidden = true;
    errBox.setAttribute('role', 'status');
    var errMsg = document.createElement('div'); errMsg.className = 'hsm-stats-error-msg';
    var retryBtn = document.createElement('button');
    retryBtn.type = 'button'; retryBtn.className = 'hsm-retry'; retryBtn.textContent = '重新讀取完成度';
    retryBtn.addEventListener('click', function () { statsRetryCount = 0; fetchStats(true); });
    errBox.append(errMsg, retryBtn);
    var grid = document.createElement('div'); grid.className = 'hsm-grid';
    BOXES.forEach(function (d) {
      var st = statsOf(d.name);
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
      fill.style.width = (statsReady() && st.pct != null ? Math.max(0, Math.min(100, st.pct)) : 0) + '%';
      bar.appendChild(fill);
      var meta = document.createElement('span'); meta.className = 'hsm-meta';
      meta.textContent = metaText(st);
      head.append(top, bar, meta);
      head.addEventListener('click', function () {
        var wasOpen = card.classList.contains('open');
        grid.querySelectorAll('.hsm-card.open').forEach(function (c) { c.classList.remove('open'); c.querySelector('.hsm-head').setAttribute('aria-expanded', 'false'); });
        detailBox.textContent = '';
        if (wasOpen) { detailBox.classList.remove('open'); return; }
        card.classList.add('open');
        head.setAttribute('aria-expanded', 'true');
        var detail = document.createElement('div'); detail.className = 'hsm-detail';
        detail.style.display = 'block';
        var dh = document.createElement('div'); dh.className = 'hsm-sec hsm-detail-head';
        dh.dataset.sitemapName = d.name;
        var stNow = statsOf(d.name);
        dh.textContent = d.name + ' ' + pctText(stNow) + ' · ' + metaText(stNow);
        detail.appendChild(dh);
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
    panel.append(sum, sub, errBox, grid, sailorNote, detailBox, fbWrap);
    return panel;
  }

  var domSig = '';
  function watchDomChange() {
    if (!panel || !panel.isConnected) return;
    var cards = readNativeCards();
    var sig = cards.map(function (c) { return c.id + ':' + c.prog + ':' + c.feature; }).join(',');
    if (sig === domSig) return;
    var first = !domSig;
    domSig = sig;
    /* 拖卡改狀態後重讀統計(防抖);第一次只是建立基準,ensure 已觸發首次讀取 */
    if (!first && statsReady()) scheduleStatsRefetch();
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
    watchDomChange();
    fetchStats(false);
    restoreColumns();
    renderStats();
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
