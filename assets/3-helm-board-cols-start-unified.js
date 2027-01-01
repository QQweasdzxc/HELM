/* HELM stage71: 看板欄位管理(新增狀態/改名/換色/隱藏/刪除/拖曳排序,寫入後端 RPC) + 暫停處理列只
   在 AI 真的接手時顯示 + 取消→已取消(僅狀態脈絡) + 版面修正(外觀按鈕移到右上、聖誕樹移到
   右下與 AI 摘要按鈕合體)。新增狀態在單一專案與全部任務(聚合)看板都可操作;聚合看板需選
   目標專案,新欄位以 reorder 寫入該專案順序才會在該專案顯示(空欄位在聚合看板本來就會顯示)。
   後端:public.ownboard_owner_status_op_20261203_v1(create/rename/recolor/reorder/hide/unhide/delete,
   簽名含 p_color,2026-12-18 已查證)。表單用 <dialog>,背景刷新不打斷輸入(原則第 11 條)。
   有卡的狀態欄被隱藏時自動恢復(__helmRestoreColumnsWithCards,空欄/已取消不碰)。
   寫入後不整頁重整:讀回驗證後走 refreshBoard(存/還原捲動+fetchCfg+__helmReloadWorkspace
   silent 刷新),結果用常駐 toast 提示(不自動消失、不搶焦點);hook 不存在時不自動 reload,
   改在提示附「重新整理」按鈕由使用者決定。管理狀態刪除保留 dialog 開啟,提示放 dialog 內。 */
(function () {
  if (window.__helmBoardCols71) return; window.__helmBoardCols71 = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var SYS = { backlog: 1, todo: 1, in_progress: 1, in_review: 1, blocked: 1, done: 1, cancelled: 1, canceled: 1, archived: 1 };
  /* 系統狀態真名(全站統一):backlog 待辦 / todo 未開始 / in_progress 進行中 / blocked 阻礙 /
     in_review 驗收中 / done 已完成 / cancelled 已取消。顯示時優先於後端英文 row.name。 */
  var SYS_ZH = { backlog: '待辦', todo: '未開始', in_progress: '進行中', blocked: '阻礙', in_review: '驗收中', done: '已完成', cancelled: '已取消', canceled: '已取消', archived: '已封存' };
  /* 新增狀態「對應進度」→ 後端 p_category。後端 category 值域已查證:系統狀態用
     unstarted / started / done / closed 四值,自訂狀態照此對映寫入。 */
  var PROGRESS_OPTIONS = [
    { label: '待辦', category: 'unstarted' },
    { label: '未開始', category: 'unstarted' },
    { label: '進行中', category: 'started' },
    { label: '驗收中', category: 'started' },
    { label: '阻礙', category: 'started' },
    { label: '待繼續', category: 'unstarted' },
    { label: '已完成', category: 'done' },
    { label: '已取消', category: 'closed' }
  ];

  var css = ''
    /* 版面修正:外觀按鈕收進頂列、放在品牌字左邊(12/03 使用者指示:不要懸浮特大顆) */
    + '.helm-theme-fab{position:static !important;display:inline-flex !important;align-items:center !important;justify-content:center !important;height:44px !important;min-height:44px !important;padding:0 12px !important;font-size:12px !important;line-height:1 !important;border-radius:9px !important;background:var(--surface-raised,color-mix(in srgb,var(--helm-board-line) 12%,transparent)) !important;border:1px solid color-mix(in srgb,var(--helm-board-line) 35%,transparent) !important;color:inherit !important;box-shadow:0 1px 2px rgba(0,0,0,.18),0 4px 12px rgba(0,0,0,.16) !important;margin:6px 12px 6px auto !important;cursor:pointer !important;}'
    + 'html body .helm-topbar #helm-theme-fab{margin:6px 12px 6px auto !important;height:44px !important;min-height:44px !important;box-shadow:0 1px 2px rgba(0,0,0,.18),0 4px 12px rgba(0,0,0,.16) !important;}'
    + '.helm-theme-panel{left:auto !important;right:14px !important;top:44px !important;bottom:auto !important;z-index:2100 !important;}'
    /* 聖誕樹移到右下,作為 AI 摘要按鈕的底座(按鈕 z-index 9000 在上,樹在下層) */
    /* 12/11 本人裁示：浮鈕是花盆底座，樹在鈕正上方、樹幹接鈕上緣、不被鈕蓋住。浮鈕 right:18/bottom:18/44px（stage59），鈕心距右 40、鈕頂距底 62；樹 SVG 樹幹已加長到 viewBox 底（y66），樹冠底 y60 在鈕上方，故 bottom = 62（樹幹底恰接鈕頂、無重疊），right = 40 - 樹寬/2。 */
    + '.hx-tree{left:auto !important;right:8px !important;bottom:62px !important;width:64px !important;height:88px !important;z-index:8999 !important;}'
    + '@media (max-width:700px){.hx-tree{right:12px !important;bottom:62px !important;width:56px !important;height:76px !important;}.hx-sleigh{bottom:110px !important;}}'
    /* 分頁列統一(12/03 使用者:全站同一條列一個樣):分頁不擠壓、右側圖示列不切邊;分頁多時橫向捲動 */
    + '.view-tabs .view-tab{flex:0 0 auto !important;}'
    + '.board-toolbar .toolbar-tools{flex:0 0 auto !important;}'
    /* 暫停處理:沒有 AI 接手時整列隱藏 */
    + '.task-processing-row.is-paused{display:none !important;}'
    /* 欄位標題:六點拖曳把手 + ⋯ 選單 */
    + '.column-header .column-heading{gap:4px;}'
    + '.helm-col-grip{cursor:grab;opacity:.45;font-size:15px;line-height:1;padding:6px 4px;color:inherit;user-select:none;touch-action:none;transition:opacity .15s;}'
    + '.column-header:hover .helm-col-grip,.helm-col-grip.helm-col-dragging{opacity:.9;}'
    + '@media (hover:none){.helm-col-grip{opacity:.6;min-width:44px;min-height:44px;display:inline-grid;place-items:center;}}'
    + '.helm-col-menu-btn{opacity:.45;background:none;border:none;color:inherit;font-size:16px;line-height:1;padding:2px 4px;cursor:pointer;border-radius:6px;transition:opacity .15s;}'
    + '.column-header:hover .helm-col-menu-btn,.helm-col-menu-btn.is-open{opacity:.6;}'
    + '.helm-col-menu-btn:hover{background:color-mix(in srgb,var(--helm-board-line) 18%,transparent);}'
    + '@media (hover:none){.helm-col-menu-btn{opacity:.5;}}'
    + '.column-header{position:relative;}'
    + '.helm-col-menu{position:absolute;top:100%;right:0;z-index:9500;min-width:180px;background:var(--surface-raised,var(--helm-board-raised));color:var(--text-primary,var(--helm-board-ink));border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 40%,transparent));border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.45);padding:4px;font-size:13px;}'
    + '.helm-col-menu button{display:block;width:100%;text-align:left;background:none;border:none;color:inherit;padding:8px 10px;border-radius:7px;cursor:pointer;font-size:13px;}'
    + '.helm-col-menu button:hover{background:color-mix(in srgb,var(--helm-board-line) 16%,transparent);}'
    + '.helm-col-menu button:disabled{opacity:.45;cursor:default;}'
    + '.helm-col-menu .helm-col-sep{height:1px;background:var(--border-strong,color-mix(in srgb,var(--helm-board-line) 30%,transparent));margin:4px 6px;}'
    + '.helm-col-menu .helm-col-note{padding:6px 10px;font-size:12px;opacity:.65;}'
    /* 自訂欄小標記(12/03 本人定案:低調小符號,預設欄不加) */
    + '.helm-col-mark-custom{font-size:10px;line-height:1;opacity:.45;margin-left:4px;user-select:none;vertical-align:1px;}'
    + 'section.board-column.helm-col-drag-src{opacity:.92;box-shadow:0 12px 32px rgba(0,0,0,.45);z-index:5;position:relative;outline:2px solid var(--accent,var(--helm-board-accent-fb));outline-offset:-2px;}'
    + 'section.board-column.helm-col-drop-before{box-shadow:inset 3px 0 0 var(--accent,var(--helm-board-accent-fb));}'
    + 'section.board-column.helm-col-drop-after{box-shadow:inset -3px 0 0 var(--accent,var(--helm-board-accent-fb));}'
    /* 新增狀態:看板末端可見入口 + 小表單(三主題用既有變數,手機點擊區 ≥44) */
    + '.helm-add-status-btn{flex:0 0 176px;align-self:flex-start;min-height:44px;margin:0 4px;padding:10px 14px;border:1px dashed var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));border-radius:12px;background:transparent;color:var(--text-secondary,inherit);font-size:13px;cursor:pointer;text-align:left;}'
    + '.helm-add-status-btn:hover{background:color-mix(in srgb,var(--helm-board-line) 12%,transparent);color:var(--text-primary,inherit);}'
    + '.helm-status-btn-col{flex:0 0 176px;align-self:flex-start;display:flex;flex-direction:column;gap:8px;margin:0 4px;}'
    + '.helm-status-btn-col .helm-add-status-btn{flex:0 0 auto;margin:0;}'
    + '.helm-manage-status-btn{min-height:44px;padding:10px 12px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));border-radius:12px;background:transparent;color:var(--text-secondary,inherit);font-size:13px;cursor:pointer;text-align:left;}'
    + '.helm-manage-status-btn:hover{background:color-mix(in srgb,var(--helm-board-line) 12%,transparent);color:var(--text-primary,inherit);}'
    + '.helm-status-manage-list{display:flex;flex-direction:column;gap:4px;max-height:55vh;overflow:auto;}'
    + '.helm-status-manage-row{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 6px;border-radius:9px;}'
    + '.helm-status-manage-row:hover{background:color-mix(in srgb,var(--helm-board-line) 10%,transparent);}'
    + '.helm-status-manage-dot{width:12px;height:12px;border-radius:999px;flex:0 0 12px;background:var(--helm-board-dot);}'
    + '.helm-status-manage-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;}'
    + '.helm-status-manage-tag{font-size:11px;opacity:.6;flex:0 0 auto;}'
    + '.helm-status-manage-row button{min-width:44px;min-height:44px;border:none;background:none;color:inherit;cursor:pointer;border-radius:8px;font-size:15px;padding:0 6px;}'
    + '.helm-status-manage-row button:hover{background:color-mix(in srgb,var(--helm-board-line) 18%,transparent);}'
    + '.helm-status-manage-row button:disabled{opacity:.3;cursor:default;}'
    + '.helm-status-dialog{border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 40%,transparent));border-radius:16px;padding:0;width:min(360px,calc(100vw - 32px));background:var(--surface-raised,var(--helm-board-raised));color:var(--text-primary,var(--helm-board-ink));box-shadow:0 18px 50px rgba(0,0,0,.45);}'
    + '.helm-status-dialog::backdrop{background:rgba(0,0,0,.45);}'
    + '.helm-status-form{display:flex;flex-direction:column;gap:12px;padding:18px;}'
    + '.helm-status-form h3{margin:0;font-size:15px;}'
    + '.helm-status-form label{display:flex;flex-direction:column;gap:6px;font-size:12px;opacity:.9;}'
    + '.helm-status-form input[type=text],.helm-status-form select{min-height:44px;padding:8px 10px;border-radius:9px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 40%,transparent));background:var(--surface,var(--helm-board-surface));color:inherit;font-size:14px;}'
    + '.helm-status-colors{display:flex;gap:8px;flex-wrap:wrap;}'
    + '.helm-status-color{width:44px;height:44px;border-radius:999px;border:2px solid transparent;cursor:pointer;padding:0;}'
    + '.helm-status-color[aria-checked=true]{border-color:var(--text-primary,var(--helm-on-accent));box-shadow:0 0 0 2px color-mix(in srgb,var(--helm-board-line) 50%,transparent);}'
    + '.helm-status-error{font-size:12px;color:var(--helm-board-err);min-height:1em;}'
    + '.helm-status-actions{display:flex;gap:8px;justify-content:flex-end;}'
    + '.helm-status-actions button{min-height:44px;padding:8px 16px;border-radius:9px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 40%,transparent));background:transparent;color:inherit;cursor:pointer;font-size:13px;}'
    + '.helm-status-actions button[type=submit]{background:var(--accent,var(--helm-board-submit));border-color:transparent;color:var(--helm-on-accent);}'
    + '.helm-status-actions button:disabled{opacity:.5;cursor:default;}'
    /* 常駐提示 toast:不自動消失、✕ 點擊區 ≥44、不搶焦點(role=status) */
    + '.helm-status-toasts{position:fixed;right:14px;bottom:14px;z-index:12000;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 28px));}'
    + '.helm-status-toast{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 14px;border-radius:12px;background:var(--surface-raised,var(--helm-board-raised));color:var(--text-primary,var(--helm-board-ink));border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));box-shadow:0 12px 34px rgba(0,0,0,.45);font-size:13px;line-height:1.5;}'
    + '.helm-status-toast.is-error{border-color:var(--helm-board-err);}'
    + '.helm-status-toast-msg{flex:1;min-width:0;}'
    + '.helm-status-toast button{min-width:44px;min-height:44px;padding:6px 10px;border:none;background:none;color:inherit;cursor:pointer;border-radius:9px;font-size:13px;flex:0 0 auto;}'
    + '.helm-status-toast button:hover{background:color-mix(in srgb,var(--helm-board-line) 18%,transparent);}'
    + '.helm-status-toast .helm-status-toast-action{border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));}'
    /* dialog 內常駐提示(管理狀態刪除用,與 toast 二選一:管理刪除一律放 dialog 內) */
    + '.helm-status-notice{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-radius:10px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));font-size:13px;line-height:1.5;}'
    + '.helm-status-notice[hidden]{display:none;}'
    + '.helm-status-notice.is-error{border-color:var(--helm-board-err);color:var(--helm-board-err);}'
    + '.helm-status-notice-msg{flex:1;min-width:0;}'
    + '.helm-status-notice button{min-width:44px;min-height:44px;padding:6px 10px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));background:none;color:inherit;cursor:pointer;border-radius:9px;font-size:13px;flex:0 0 auto;}'
    + '.helm-status-form .helm-status-scope-note{font-size:12px;opacity:.65;line-height:1.6;}'
    + '@media (hover:none){.helm-col-menu-btn{min-width:44px;min-height:44px;}}'
    /* 搜尋無結果空狀態(p1-project):不再整片空白,給白話文案+清除搜尋入口 */
    + '.helm-board-search-empty{flex:0 1 min(420px,calc(100vw - 36px));max-width:calc(100vw - 36px);box-sizing:border-box;grid-column:1/-1;align-self:flex-start;display:flex;flex-direction:column;align-items:flex-start;gap:8px;margin:4px;padding:20px;border:1px dashed var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));border-radius:14px;color:var(--text-primary,inherit);}'
    + '.helm-board-search-empty strong{font-size:15px;}'
    + '.helm-board-search-empty span{font-size:13px;color:var(--text-secondary,inherit);line-height:1.6;overflow-wrap:anywhere;}'
    + '.helm-board-search-empty button{min-height:44px;padding:8px 16px;border-radius:9px;border:1px solid var(--border-strong,color-mix(in srgb,var(--helm-board-line) 45%,transparent));background:transparent;color:inherit;cursor:pointer;font-size:13px;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* 12/03: 把「外觀」按鈕從 body 移進頂列,放在品牌字左邊 */
  function helmMoveThemeFab() {
    var fab = document.querySelector('.helm-theme-fab');
    var bar = document.querySelector('.helm-topbar');
    if (!fab || !bar) return false;
    if (fab.parentElement === bar) return true;
    var brand = null;
    for (var i = 0; i < bar.children.length; i++) {
      if (bar.children[i].tagName === 'SPAN') { brand = bar.children[i]; break; }
    }
    if (brand) bar.insertBefore(fab, brand); else bar.appendChild(fab);
    return true;
  }
  if (!helmMoveThemeFab()) {
    var fabTries = 0;
    var fabTimer = setInterval(function () { if (helmMoveThemeFab() || ++fabTries > 24) clearInterval(fabTimer); }, 500);
  }

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function rpc(fn, body) {
    var s = sess(); if (!s || !window.fetch) return Promise.reject({ error: 'no_session' });
    return fetch(SUPA + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.text().then(function (txt) {
        var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!r.ok) throw (j && j.message) ? { error: 'http', message: j.message } : { error: 'http', status: r.status };
        return j;
      });
    });
  }
  function statusOp(op, args) {
    var b = { p_op: op }; for (var k in args) b[k] = args[k];
    return rpc('ownboard_owner_status_op_20261203_v1', b).then(function (j) {
      if (j && j.ok === false) { var e = { error: j.error, issue_count: j.issue_count }; throw e; }
      return j;
    });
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
  function isUuid(v) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || ''); }
  var cfgCache = { t: 0, data: null };
  var cfgPromise = null;
  function fetchCfg(force) {
    if (!force && cfgCache.data) return Promise.resolve(cfgCache.data);
    if (!force && cfgPromise) return cfgPromise;
    cfgPromise = rpc('ownboard_owner_display_config_20261126_v1', {}).then(function (d) { cfgCache = { t: Date.now(), data: d }; return d; }).catch(function () { cfgPromise = null; return null; });
    return cfgPromise;
  }
  function projectPrefs(pid) {
    return fetchCfg(false).then(function (d) {
      var prefs = (d && d.preferences) || [];
      for (var i = 0; i < prefs.length; i++) if (prefs[i].scope_id === pid) return prefs[i];
      return null;
    });
  }
  function applyStatusColors() {
    fetchCfg(false).then(function (d) {
      if (!d || !Array.isArray(d.statuses)) return;
      var colors = {};
      d.statuses.forEach(function (x) { if (x && /^#[0-9a-f]{6}$/i.test(x.color || '')) colors[x.key] = x.color; });
      /* 空的自訂欄只有已排入某專案順序/標籤(即明確新增)才顯示,避免舊空欄全冒出來 */
      var pid = currentProjectId(), placed = {};
      (d.preferences || []).forEach(function (pref) {
        if (isUuid(pid) && pref.scope_id !== pid) return;
        (pref.status_order || []).forEach(function (k) { placed[k] = 1; });
        Object.keys(pref.status_labels || {}).forEach(function (k) { placed[k] = 1; });
      });
      mainSections().forEach(function (sec) {
        var key = colKey(sec), c = colors[key];
        sec.classList.toggle('helm-custom-col', !SYS[key] && !!placed[key]);
        /* 剛新增的空欄本次工作階段暫時顯示(才能加卡),之後空欄照定案隱藏 */
        var showEmpty = null;
        try { showEmpty = sessionStorage.getItem('helm.showEmptyCol'); } catch (e) {}
        if (showEmpty && colCount(sec) > 0 && key === showEmpty) { try { sessionStorage.removeItem('helm.showEmptyCol'); } catch (e) {} showEmpty = null; }
        sec.classList.toggle('helm-show-empty', !!key && key === showEmpty);
        /* 只有暫時顯示的新空欄保留 inline display;非目標一律移除,避免舊 inline 蓋掉空欄隱藏 */
        if (key && key === showEmpty) sec.style.setProperty('display', 'flex', 'important');
        else sec.style.removeProperty('display');
        if (c && !SYS[key]) {
          sec.style.setProperty('--column-status-color', c);
          sec.style.setProperty('--column-status-background', c + '1f');
        }
      });
      var styleEl = document.getElementById('helm-status-colors');
      if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = 'helm-status-colors'; document.head.appendChild(styleEl); }
      var css = Object.keys(colors).filter(function (k) { return !SYS[k] && /^[a-z0-9_]+$/i.test(k); })
        .map(function (k) { return 'section.board-column.status-' + k + '{--column-status-color:' + colors[k] + ';--column-status-background:' + colors[k] + '1f}'; }).join('\n');
      if (styleEl.textContent !== css) styleEl.textContent = css;
    });
  }

  function colKey(sec) {
    var h = sec.querySelector('h2[id^="column-"]');
    if (h) return h.id.slice('column-'.length);
    var m = (sec.className || '').match(/(?:^|\s)status-([a-z0-9_]+)/i);
    return m ? m[1] : null;
  }
  function colCount(sec) {
    var h = sec.querySelector('h2[id^="column-"]');
    var m = h && (h.textContent || '').match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : 0;
  }
  function mainSections() {
    return [].slice.call(document.querySelectorAll('section.board-column')).filter(function (s) { return !!colKey(s); });
  }

  var openMenu = null;
  function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } document.querySelectorAll('.helm-col-menu-btn.is-open').forEach(function (b) { b.classList.remove('is-open'); }); }
  document.addEventListener('click', function (e) { if (openMenu && !e.target.closest('.helm-col-menu') && !e.target.closest('.helm-col-menu-btn')) closeMenu(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* 常駐提示:成功/失敗都用 toast(role=status、不自動消失、✕ ≥44、不搶焦點),
     取代 alert。opts.noticeEl 存在時改放該 dialog 內提示區(管理狀態刪除用,二選一一致);
     opts.reloadAction 時附「重新整理」按鈕(只在使用者按下才真的 reload)。 */
  function showToast(msg, type, opts) {
    opts = opts || {};
    if (opts.noticeEl) {
      var box = opts.noticeEl;
      box.textContent = '';
      box.className = 'helm-status-notice' + (type === 'error' ? ' is-error' : '');
      box.setAttribute('role', 'status');
      var nmsg = document.createElement('span'); nmsg.className = 'helm-status-notice-msg'; nmsg.textContent = msg;
      box.appendChild(nmsg);
      if (opts.reloadAction) {
        var rb = document.createElement('button'); rb.type = 'button'; rb.textContent = '重新整理';
        rb.addEventListener('click', function () { location.reload(); });
        box.appendChild(rb);
      }
      box.hidden = false;
      return box;
    }
    var wrap = document.querySelector('.helm-status-toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'helm-status-toasts'; document.body.appendChild(wrap); }
    var toast = document.createElement('div');
    toast.className = 'helm-status-toast' + (type === 'error' ? ' is-error' : '');
    toast.setAttribute('role', 'status');
    var tmsg = document.createElement('span'); tmsg.className = 'helm-status-toast-msg'; tmsg.textContent = msg;
    toast.appendChild(tmsg);
    if (opts.reloadAction) {
      var act = document.createElement('button'); act.type = 'button'; act.className = 'helm-status-toast-action'; act.textContent = '重新整理';
      act.addEventListener('click', function () { location.reload(); });
      toast.appendChild(act);
    }
    var close = document.createElement('button'); close.type = 'button'; close.textContent = '✕'; close.setAttribute('aria-label', '關閉提示');
    close.addEventListener('click', function () { toast.remove(); });
    toast.appendChild(close);
    wrap.appendChild(toast);
    return toast;
  }
  function failMsg(e) {
    if (e && e.error === 'in_use') return '此欄還有 ' + (e.issue_count || '?') + ' 張卡片,請先移到其他欄位再刪除。';
    if (e && e.error === 'system_status') return '預設欄位不能刪除,可以改用「隱藏此欄位」。';
    if (e && e.error === 'name_or_key_taken') return '已有同名欄位,請換一個名稱。';
    if (e && e.error === 'not_found') return '找不到此欄位,可能已被刪除,請重新整理。';
    if (e && e.error === 'no_session') return '登入狀態失效,請重新整理後再試。';
    if (e && e.error === 'readback') return '已送出,但讀回未確認結果,請重新整理確認。';
    return '操作失敗,請稍後再試。';
  }
  function fail(e, opts) { var m = failMsg(e); showToast(m, 'error', opts); return m; }

  function saveScroll() {
    var board = document.querySelector('.board');
    var cols = {};
    mainSections().forEach(function (sec) {
      var list = sec.querySelector('.column-list');
      cols[colKey(sec)] = {
        secTop: sec.scrollTop, secLeft: sec.scrollLeft,
        listTop: list ? list.scrollTop : 0, listLeft: list ? list.scrollLeft : 0
      };
    });
    return {
      winX: window.scrollX || 0, winY: window.scrollY || 0,
      boardLeft: board ? board.scrollLeft : 0, boardTop: board ? board.scrollTop : 0,
      boardParentLeft: board && board.parentElement ? board.parentElement.scrollLeft : 0,
      boardParentTop: board && board.parentElement ? board.parentElement.scrollTop : 0,
      cols: cols
    };
  }
  function restoreScroll(saved, skipBoardLeft) {
    if (!saved) return;
    var board = document.querySelector('.board');
    if (board) {
      if (!skipBoardLeft) board.scrollLeft = saved.boardLeft;
      board.scrollTop = saved.boardTop;
      if (board.parentElement) {
        if (!skipBoardLeft) board.parentElement.scrollLeft = saved.boardParentLeft;
        board.parentElement.scrollTop = saved.boardParentTop;
      }
    }
    mainSections().forEach(function (sec) {
      var c = saved.cols[colKey(sec)]; if (!c) return;
      sec.scrollTop = c.secTop; sec.scrollLeft = c.secLeft;
      var list = sec.querySelector('.column-list');
      if (list) { list.scrollTop = c.listTop; list.scrollLeft = c.listLeft; }
    });
    window.scrollTo(saved.winX, saved.winY);
  }
  /* 新空欄暫時顯示(helm-show-empty)+捲入畫面;非目標欄移除 inline display,空欄隱藏不退步 */
  function applyShowEmpty(key, scrollToIt) {
    if (!key) return false;
    var found = null;
    mainSections().forEach(function (sec) {
      var isTarget = colKey(sec) === key;
      sec.classList.toggle('helm-show-empty', isTarget);
      if (isTarget) { sec.style.setProperty('display', 'flex', 'important'); found = sec; }
      else sec.style.removeProperty('display');
    });
    if (found && scrollToIt) { try { found.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { found.scrollIntoView(); } }
    return !!found;
  }
  /* 寫入成功後的畫面更新(取代 location.reload):
     存捲動 → 關 dialog/menu(keepDialog 除外) → fetchCfg(true) → __helmReloadWorkspace({silent:true})
     → 還原捲動、reorderDom 定時再套、新空欄暫時顯示並捲入。
     hook 不存在/失敗時不自動 reload,常駐提示附「重新整理」按鈕,不假裝畫面已更新。
     opts: {message, type, showEmptyKey, orderKeys, keepDialog, noticeEl} */
  function refreshBoard(opts) {
    opts = opts || {};
    var saved = saveScroll();
    closeMenu();
    document.querySelectorAll('dialog.helm-status-dialog').forEach(function (d) {
      if (d !== opts.keepDialog && d.open) { try { d.close(); } catch (e) {} }
    });
    var msg = opts.message || '已更新。';
    var type = opts.type || 'success';
    function settle(timed, restore) {
      if (opts.orderKeys && opts.orderKeys.length) {
        var now = mainSections().map(colKey).filter(Boolean);
        if (now.join(',') !== opts.orderKeys.join(',')) reorderDom(opts.orderKeys);
      }
      var hasEmptyTarget = opts.showEmptyKey && mainSections().some(function (s) { return colKey(s) === opts.showEmptyKey; });
      if (restore) restoreScroll(saved, !!hasEmptyTarget);
      if (opts.showEmptyKey) applyShowEmpty(opts.showEmptyKey, timed);
      try { decorate(); } catch (e) {}
      if (opts.showEmptyKey) applyShowEmpty(opts.showEmptyKey, timed);
    }
    return fetchCfg(true).then(function (cfg) {
      var cfgOk = !!cfg;
      var hook = window.__helmReloadWorkspace;
      if (typeof hook !== 'function') return { cfgOk: cfgOk, hook: 'missing' };
      return Promise.resolve().then(function () { return hook({ silent: true }); })
        .then(function () { return { cfgOk: cfgOk, hook: 'ok' }; })
        .catch(function () { return { cfgOk: cfgOk, hook: 'failed' }; });
    }).then(function (res) {
      settle(false, true);
      /* reorderDom/新空欄定時再套(背景重繪可能蓋掉);捲動還原只到 1200ms,不跟使用者搶 */
      [400, 1200, 2500].forEach(function (ms) { setTimeout(function () { settle(true, ms <= 1200); }, ms); });
      var suffix = '', reloadAction = false;
      if (res.hook === 'missing') { suffix = '畫面還沒更新,請按「重新整理」查看最新狀態。'; reloadAction = true; }
      else if (res.hook === 'failed') { suffix = '畫面更新失敗,請按「重新整理」查看最新狀態。'; reloadAction = true; }
      else if (!res.cfgOk) { suffix = '狀態清單讀回失敗,如畫面不對請按「重新整理」。'; reloadAction = true; }
      showToast(suffix ? (msg + suffix) : msg, (reloadAction && type === 'success') ? 'error' : type,
        { noticeEl: opts.noticeEl, reloadAction: reloadAction });
      return res;
    });
  }


  function mkItem(menu, label, fn, disabled) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (disabled) b.disabled = true;
    b.addEventListener('click', function (ev) { ev.stopPropagation(); closeMenu(); fn(); });
    menu.appendChild(b); return b;
  }


  var STATUS_COLORS = ['#888888', '#e5484d', '#f76b15', '#ffb224', '#30a46c', '#12a594', '#0091ff', '#6e56cf', '#d6409f'];
  var DEF_COLS = ['todo', 'backlog', 'in_progress', 'blocked', 'in_review', 'done', 'cancelled'];
  function colName(sec) {
    var h2 = sec.querySelector('h2[id^="column-"]');
    return h2 ? (h2.dataset.columnLabel ?? (h2.textContent || '').replace(/\d+\s*$/, '')).trim() : colKey(sec);
  }

  /* 看板欄位實際順序由個人顯示設定決定(mainStatuses,依帳號+workspace+專案存本機),
     後端 status_order 只決定欄位是否出現;新增/拖曳排序都要同步寫這裡才會照位置顯示。 */
  function writeLocalViewOrder(pid, order, cfg) {
    try {
      var prefix = 'trqn.helm.personal-board-view.v1.';
      var key = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0 && k.slice(-(pid.length + 1)) === '.' + pid) { key = k; break; }
      }
      if (!key) {
        var s = sess(); if (!s) return false;
        var ws = (cfg && cfg.workspace_id) || '';
        if (!ws) {
          /* cfg 還沒抓到時,從同帳號既有個人顯示鍵推 workspace,避免拖完立刻重整順序遺失 */
          var head = prefix + encodeURIComponent(s.u) + '.';
          for (var j = 0; j < localStorage.length && !ws; j++) {
            var kk = localStorage.key(j);
            if (kk && kk.indexOf(head) === 0) ws = decodeURIComponent(kk.slice(head.length).split('.')[0] || '');
          }
        }
        if (!ws) return false;
        key = prefix + encodeURIComponent(s.u) + '.' + encodeURIComponent(ws) + '.' + pid;
      }
      var cur = null;
      try { cur = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
      var view = {
        mainStatuses: order.slice(),
        sidebarStatuses: (cur && cur.sidebarStatuses) || ['archived'],
        hiddenStatuses: (cur && cur.hiddenStatuses) || ['canceled'],
        cover: !!(cur && cur.cover), body: !!(cur && cur.body), createdAt: !!(cur && cur.createdAt)
      };
      localStorage.setItem(key, JSON.stringify(view));
      return true;
    } catch (e) { return false; }
  }
  function buildOrder(pid, newKey, position, cfg) {
    var prefs = (cfg && cfg.preferences) || [];
    var pref = null;
    for (var i = 0; i < prefs.length; i++) if (prefs[i].scope_id === pid) pref = prefs[i];
    var domKeys = mainSections().map(colKey).filter(Boolean);
    var base;
    if (isUuid(currentProjectId()) && currentProjectId() === pid) base = domKeys.slice();
    else if (pref && Array.isArray(pref.status_order) && pref.status_order.length) base = pref.status_order.slice();
    else base = DEF_COLS.filter(function (k) { return (cfg.statuses || []).some(function (x) { return x.key === k; }); });
    // 保留既有順序/標籤裡的欄位,避免存新順序時把其他自訂欄擠掉
    var keep = [];
    if (pref) {
      keep = keep.concat(pref.status_order || [], Object.keys(pref.status_labels || {}));
    }
    keep.forEach(function (k) { if (base.indexOf(k) < 0) base.push(k); });
    base = base.filter(function (k) { return k !== newKey; });
    if (position === '__first__') base.unshift(newKey);
    else if (position && position.indexOf('after:') === 0) {
      var idx = base.indexOf(position.slice(6));
      if (idx < 0) base.push(newKey); else base.splice(idx + 1, 0, newKey);
    } else base.push(newKey);
    return base;
  }
  /* opts: {mode:'create'|'edit', key, name, color, projectId, afterKey, onCreated}
     projectId 指定新欄位先加到哪個專案;onCreated(key, {failedProjects}) 於建立後呼叫。 */
  function openStatusDialog(opts) {
    opts = opts || {};
    closeMenu();
    var editing = opts.mode === 'edit';
    var dlg = document.createElement('dialog');
    dlg.className = 'helm-status-dialog';
    dlg.setAttribute('aria-label', editing ? '編輯狀態欄位' : '新增狀態');
    var form = document.createElement('form');
    form.className = 'helm-status-form';
    form.method = 'dialog';
    var title = document.createElement('h3');
    title.textContent = editing ? '編輯「' + opts.name + '」' : '新增狀態';
    form.appendChild(title);
    var nameLabel = document.createElement('label');
    nameLabel.textContent = '名稱';
    var nameInput = document.createElement('input');
    nameInput.type = 'text'; nameInput.required = true; nameInput.maxLength = 40;
    nameInput.value = editing ? opts.name : '';
    nameInput.placeholder = '例如:等待回覆';
    nameLabel.appendChild(nameInput);
    form.appendChild(nameLabel);
    var colorLabel = document.createElement('label');
    colorLabel.textContent = '顏色';
    var colorRow = document.createElement('div');
    colorRow.className = 'helm-status-colors';
    colorRow.setAttribute('role', 'radiogroup');
    var chosenColor = (opts.color && STATUS_COLORS.indexOf(opts.color.toLowerCase()) >= 0) ? opts.color.toLowerCase() : STATUS_COLORS[4];
    if (editing && opts.color && /^#[0-9a-f]{6}$/i.test(opts.color) && STATUS_COLORS.indexOf(opts.color.toLowerCase()) < 0) {
      STATUS_COLORS = [opts.color.toLowerCase()].concat(STATUS_COLORS);
      chosenColor = opts.color.toLowerCase();
    }
    STATUS_COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'helm-status-color';
      b.style.background = c; b.dataset.color = c;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', '顏色 ' + c);
      b.setAttribute('aria-checked', c === chosenColor ? 'true' : 'false');
      b.addEventListener('click', function () {
        chosenColor = c;
        colorRow.querySelectorAll('.helm-status-color').forEach(function (x) { x.setAttribute('aria-checked', x.dataset.color === c ? 'true' : 'false'); });
      });
      colorRow.appendChild(b);
    });
    colorLabel.appendChild(colorRow);
    form.appendChild(colorLabel);
    var pid = isUuid(opts.projectId) ? opts.projectId : currentProjectId();
    var projectSelect = null, positionSelect = null, progressSelect = null, scopeSelect = null;
    if (!editing) {
      if (!isUuid(pid)) {
        var projLabel = document.createElement('label');
        projLabel.textContent = '加到哪個專案看板';
        projectSelect = document.createElement('select');
        projectSelect.required = true;
        projLabel.appendChild(projectSelect);
        form.appendChild(projLabel);
        fetchCfg(false).then(function (cfg) {
          ((cfg && cfg.projects) || []).filter(function (x) { return isUuid(x.id); }).forEach(function (x) {
            var o = document.createElement('option');
            o.value = x.id; o.textContent = x.title || x.id;
            projectSelect.appendChild(o);
          });
        });
      }
      var posLabel = document.createElement('label');
      posLabel.textContent = '插入位置';
      positionSelect = document.createElement('select');
      var first = document.createElement('option');
      first.value = '__first__'; first.textContent = '最前面';
      positionSelect.appendChild(first);
      mainSections().forEach(function (sec) {
        var o = document.createElement('option');
        o.value = 'after:' + colKey(sec);
        o.textContent = '在「' + colName(sec) + '」之後';
        positionSelect.appendChild(o);
      });
      var last = document.createElement('option');
      last.value = '__last__'; last.textContent = '最後面';
      positionSelect.appendChild(last);
      positionSelect.value = opts.afterKey ? 'after:' + opts.afterKey : '__last__';
      posLabel.appendChild(positionSelect);
      form.appendChild(posLabel);
      /* 對應進度:決定後端 category(待辦/未開始/待繼續→unstarted、進行中/驗收中/阻礙→started、
         已完成→done、已取消→closed),並存 localStorage helm.statusProgress.<key> 供日後判讀 */
      var progLabel = document.createElement('label');
      progLabel.textContent = '對應進度';
      progressSelect = document.createElement('select');
      PROGRESS_OPTIONS.forEach(function (p) {
        var o = document.createElement('option');
        o.value = p.label; o.textContent = p.label; o.dataset.category = p.category;
        progressSelect.appendChild(o);
      });
      progressSelect.value = '進行中';
      progLabel.appendChild(progressSelect);
      form.appendChild(progLabel);
      /* 適用範圍:本專案=只 reorder 進目標專案(現況);全站=每個專案都 buildOrder+reorder */
      var scopeLabel = document.createElement('label');
      scopeLabel.textContent = '適用範圍';
      scopeSelect = document.createElement('select');
      var scopeProject = document.createElement('option');
      scopeProject.value = 'project'; scopeProject.textContent = '本專案(只加到這個專案看板)';
      var scopeAll = document.createElement('option');
      scopeAll.value = 'all'; scopeAll.textContent = '全站(加到所有專案看板)';
      scopeSelect.appendChild(scopeProject); scopeSelect.appendChild(scopeAll);
      scopeSelect.value = 'project';
      scopeLabel.appendChild(scopeSelect);
      form.appendChild(scopeLabel);
    }
    var scopeNote = document.createElement('div');
    scopeNote.className = 'helm-status-scope-note';
    scopeNote.textContent = editing
      ? '改名/換色是全站生效,所有專案看板都會一起變。'
      : '狀態本身全站共用:之後改名/換色/刪除都是全站生效;「適用範圍」只決定新欄位先出現在哪些專案看板。';
    form.appendChild(scopeNote);
    var errorBox = document.createElement('div');
    errorBox.className = 'helm-status-error';
    errorBox.setAttribute('role', 'alert');
    form.appendChild(errorBox);
    var actions = document.createElement('div');
    actions.className = 'helm-status-actions';
    var cancel = document.createElement('button');
    cancel.type = 'button'; cancel.textContent = '取消';
    cancel.addEventListener('click', function () { dlg.close(); });
    var submit = document.createElement('button');
    submit.type = 'submit'; submit.textContent = editing ? '儲存' : '新增';
    actions.appendChild(cancel); actions.appendChild(submit);
    form.appendChild(actions);
    dlg.appendChild(form);
    document.body.appendChild(dlg);
    dlg.addEventListener('close', function () { dlg.remove(); });
    var createdKey = null, createdProgress = null, editRenamed = false;
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = nameInput.value.trim();
      if (!name) { errorBox.textContent = '請輸入名稱。'; nameInput.focus(); return; }
      submit.disabled = true; cancel.disabled = true;
      submit.textContent = '儲存中…'; errorBox.textContent = '';
      function unlock(msg) {
        submit.disabled = false; cancel.disabled = false;
        submit.textContent = editing ? '儲存' : '新增';
        errorBox.textContent = msg;
      }
      if (editing) {
        (editRenamed ? Promise.resolve() : statusOp('rename', { p_status_key: opts.key, p_name: name })
          .then(function () { editRenamed = true; nameInput.disabled = true; }))
          .then(function () { return statusOp('recolor', { p_status_key: opts.key, p_color: chosenColor }); })
          .then(function () { return fetchCfg(true); })
          .then(function (cfg) {
            var row = cfg && (cfg.statuses || []).find(function (x) { return x.key === opts.key; });
            if (!row || row.name !== name || String(row.color || '').toLowerCase() !== chosenColor.toLowerCase()) throw { error: 'readback' };
            dlg.close();
            return refreshBoard({ message: '已儲存「' + name + '」(全站生效)。' });
          })
          .catch(function (e) { unlock(e && e.error === 'name_or_key_taken' ? '已有同名欄位,請換一個名稱。' : failMsg(e)); });
        return;
      }
      var targetPid = isUuid(pid) ? pid : (projectSelect && projectSelect.value);
      if (!isUuid(targetPid)) { unlock('請先選擇專案。'); return; }
      var scopeAll = !!(scopeSelect && scopeSelect.value === 'all');
      if (!createdKey) {
        createdProgress = PROGRESS_OPTIONS.filter(function (p) { return p.label === (progressSelect && progressSelect.value); })[0]
          || { label: '進行中', category: 'started' };
      }
      var createStep = createdKey
        ? Promise.resolve({ key: createdKey })
        : statusOp('create', { p_name: name, p_color: chosenColor, p_category: createdProgress.category });
      createStep.then(function (j) {
        createdKey = j && j.key;
        if (!createdKey) throw { error: 'no_key' };
        /* 已建立後名稱/顏色/category 不能改,重試只重存順序 */
        if (progressSelect) progressSelect.disabled = true;
        nameInput.disabled = true;
        colorRow.querySelectorAll('.helm-status-color').forEach(function (x) { x.disabled = true; });
        try {
          localStorage.setItem('helm.statusProgress.' + createdKey,
            JSON.stringify({ progress: createdProgress.label, category: createdProgress.category }));
        } catch (e) {}
        return fetchCfg(true);
      }).then(function (cfg) {
        cfg = cfg || { statuses: [], preferences: [], projects: [] };
        var titleOf = {};
        (cfg.projects || []).forEach(function (x) { if (x && isUuid(x.id)) titleOf[x.id] = x.title || x.id; });
        var targets = scopeAll
          ? (cfg.projects || []).filter(function (x) { return x && isUuid(x.id); }).map(function (x) { return x.id; })
          : [targetPid];
        if (!targets.length) throw { error: 'no_projects' };
        /* 逐專案 buildOrder+reorder(循序,避免同時寫偏好互相蓋);失敗的專案收集起來,不假成功 */
        var failed = [], targetOrder = null;
        var chain = Promise.resolve();
        targets.forEach(function (tp) {
          chain = chain.then(function () {
            var order = buildOrder(tp, createdKey, positionSelect.value, cfg);
            if (tp === targetPid) targetOrder = order;
            writeLocalViewOrder(tp, order, cfg);
            return statusOp('reorder', { p_project_id: tp, p_order: order })
              .catch(function () { failed.push(tp); });
          });
        });
        return chain.then(function () { return fetchCfg(true); }).then(function (cfg2) {
          var row = cfg2 && (cfg2.statuses || []).find(function (x) { return x.key === createdKey; });
          if (!row || row.name !== name) throw { error: 'readback' };
          targets.forEach(function (tp) {
            var pref = cfg2 && (cfg2.preferences || []).find(function (x) { return x.scope_id === tp; });
            if ((!pref || (pref.status_order || []).indexOf(createdKey) < 0) && failed.indexOf(tp) < 0) failed.push(tp);
          });
          var failedTitles = failed.map(function (tp) { return titleOf[tp] || (tp === targetPid ? '目標專案' : '其他專案'); });
          if (failed.length >= targets.length) {
            unlock('欄位已建立,但加到看板失敗(' + failedTitles.join('、') + ');再按一次「新增」只會重試存順序,不會重複建立。');
            return null;
          }
          try { sessionStorage.setItem('helm.showEmptyCol', createdKey); } catch (e) {}
          dlg.close();
          if (typeof opts.onCreated === 'function') {
            try { opts.onCreated(createdKey, { failedProjects: failedTitles }); } catch (e) {}
          }
          if (failed.length) {
            return refreshBoard({
              type: 'error', showEmptyKey: createdKey, orderKeys: targetOrder,
              message: '已新增狀態「' + name + '」,但有 ' + failed.length + ' 個專案沒加成功:' + failedTitles.join('、') + '。'
            });
          }
          return refreshBoard({
            showEmptyKey: createdKey, orderKeys: targetOrder,
            message: '已新增狀態「' + name + '」' + (scopeAll ? '(已加到所有專案看板)。' : '。')
          });
        });
      }).catch(function (e) {
        if (e && e.error === 'name_or_key_taken') unlock('已有同名欄位,請換一個名稱。');
        else if (e && e.error === 'no_projects') unlock('讀不到專案清單,請稍後再試。');
        else if (createdKey) unlock('欄位已建立,但順序儲存未確認;再按一次「新增」只會重試存順序,不會重複建立。');
        else unlock('新增失敗,請稍後再試。');
      });
    });
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    nameInput.focus();
    nameInput.select();
  }
  /* 供 bundle 卡片選單呼叫:window.__helmOpenStatusDialog({projectId, afterKey, onCreated}) */
  window.__helmOpenStatusDialog = function (opts) {
    var o = { mode: 'create' };
    if (opts) for (var k in opts) o[k] = opts[k];
    openStatusDialog(o);
  };

  function prefOf(cfg, pid) {
    return cfg && (cfg.preferences || []).find(function (x) { return x.scope_id === pid; });
  }
  /* todo/backlog 在 start 統一模式互為別名,讀回驗證兩者都認 */
  function hiddenIncludes(pref, key) {
    var hid = (pref && pref.hidden_statuses) || [];
    if (hid.indexOf(key) >= 0) return true;
    if (key === 'todo') return hid.indexOf('backlog') >= 0;
    if (key === 'backlog') return hid.indexOf('todo') >= 0;
    return false;
  }

  /* 有卡的狀態欄自動恢復顯示(2026-12-29):建卡前空欄被隱藏、之後 DB 塞入
     已完成卡,欄位沒跟著取消隱藏,使用者看不到 done 欄還被迫自己建。
     既有規則本來就禁止隱藏有卡的欄(欄位選單 n>0 擋),所以有卡卻被隱藏
     一律自動 unhide + 補回個人顯示設定 mainStatuses,不叫使用者自建。
     只處理呼叫端給的 statusCounts>0 的狀態:空的自訂隱藏欄不碰;
     已取消/已封存是系統刻意收起,不自動恢復。呼叫端目前只有舵台輿圖
     (helm-sitemap 讀 helm_sitemap_stats_v1 後觸發),其他專案不受影響。 */
  var restoreBusy = {}, restoreDone = {}, restoreFailedAt = {};
  function localViewKey(pid) {
    var prefix = 'trqn.helm.personal-board-view.v1.';
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0 && k.slice(-(pid.length + 1)) === '.' + pid) return k;
      }
    } catch (e) {}
    return null;
  }
  function readLocalView(pid) {
    var key = localViewKey(pid);
    if (!key) return null;
    try { return { key: key, view: JSON.parse(localStorage.getItem(key) || 'null') }; } catch (e) { return null; }
  }
  /* 把缺的狀態依預設欄序插入既有順序(done 在 cancelled 前),自訂欄放 cancelled 前 */
  function insertByDefOrder(order, keys) {
    var out = order.slice();
    keys.forEach(function (k) {
      if (out.indexOf(k) >= 0) return;
      var di = DEF_COLS.indexOf(k);
      var at = -1;
      for (var i = 0; i < out.length; i++) {
        var oi = DEF_COLS.indexOf(out[i]);
        if (di >= 0 && oi > di) { at = i; break; }
        if (di < 0 && out[i] === 'cancelled') { at = i; break; }
      }
      if (at < 0) out.push(k); else out.splice(at, 0, k);
    });
    return out;
  }
  window.__helmRestoreColumnsWithCards = function (pid, counts) {
    if (!isUuid(pid) || !counts || typeof counts !== 'object') return Promise.resolve({ ok: false, restored: [] });
    var keys = Object.keys(counts).filter(function (k) {
      return Number(counts[k]) > 0 && k !== 'cancelled' && k !== 'canceled' && k !== 'archived';
    });
    if (!keys.length) return Promise.resolve({ ok: true, restored: [] });
    var sig = pid + '|' + keys.sort().join(',');
    if (restoreBusy[sig] || restoreDone[sig]) return Promise.resolve({ ok: true, restored: [], skipped: true });
    if (restoreFailedAt[sig] && Date.now() - restoreFailedAt[sig] < 60000) return Promise.resolve({ ok: false, restored: [], skipped: true });
    restoreBusy[sig] = 1;
    return fetchCfg(false).then(function (cfg) {
      var pref = prefOf(cfg, pid);
      var hiddenKeys = keys.filter(function (k) { return hiddenIncludes(pref, k); });
      var local = readLocalView(pid);
      var localView = local && local.view && Array.isArray(local.view.mainStatuses) ? local.view : null;
      var missingLocal = localView ? keys.filter(function (k) {
        return localView.mainStatuses.indexOf(k) < 0
          || (Array.isArray(localView.hiddenStatuses) && localView.hiddenStatuses.indexOf(k) >= 0);
      }) : [];
      var orderMissing = (pref && Array.isArray(pref.status_order) && pref.status_order.length)
        ? keys.filter(function (k) { return pref.status_order.indexOf(k) < 0; }) : [];
      if (!hiddenKeys.length && !missingLocal.length && !orderMissing.length) {
        restoreDone[sig] = 1;
        return { ok: true, restored: [] };
      }
      var labels = (pref && pref.status_labels) || {};
      var restoredNames = keys.filter(function (k) {
        return hiddenKeys.indexOf(k) >= 0 || missingLocal.indexOf(k) >= 0 || orderMissing.indexOf(k) >= 0;
      }).map(function (k) { return SYS_ZH[k] || labels[k] || k; });
      var chain = Promise.resolve();
      hiddenKeys.forEach(function (k) {
        chain = chain.then(function () { return statusOp('unhide', { p_status_key: k, p_project_id: pid }); });
      });
      return chain.then(function () {
        if (!orderMissing.length) return null;
        return statusOp('reorder', { p_project_id: pid, p_order: insertByDefOrder(pref.status_order, orderMissing) });
      }).then(function () { return fetchCfg(true); }).then(function (cfg2) {
        var pref2 = prefOf(cfg2, pid);
        var stillHidden = hiddenKeys.filter(function (k) { return hiddenIncludes(pref2, k); });
        if (stillHidden.length) throw { error: 'readback' };
        if (localView) {
          var order = insertByDefOrder(localView.mainStatuses, keys);
          writeLocalViewOrder(pid, order, cfg2);
          var after = readLocalView(pid);
          if (after && after.view && Array.isArray(after.view.hiddenStatuses)) {
            after.view.hiddenStatuses = after.view.hiddenStatuses.filter(function (k) { return keys.indexOf(k) < 0; });
            try { localStorage.setItem(after.key, JSON.stringify(after.view)); } catch (e) {}
          }
        }
        restoreDone[sig] = 1;
        return refreshBoard({ message: '已恢復顯示「' + restoredNames.join('、') + '」欄位(欄內有卡片,不用自己建)。' })
          .then(function () { return { ok: true, restored: restoredNames }; });
      });
    }).catch(function (e) {
      restoreFailedAt[sig] = Date.now();
      showToast('有卡的欄位自動恢復顯示失敗,請稍後重新整理再試。', 'error');
      return { ok: false, restored: [] };
    }).then(function (res) {
      delete restoreBusy[sig];
      return res;
    });
  };

  function openColMenu(sec, btn) {
    closeMenu();
    var key = colKey(sec), pid = currentProjectId();
    if (!key) { showToast('此頁面不支援欄位設定。', 'error'); return; }
    btn.classList.add('is-open');
    var menu = document.createElement('div'); menu.className = 'helm-col-menu';
    var isSys = !!SYS[key];
    var curName = colName(sec);
    var singleProject = isUuid(pid);

    if (!isSys) mkItem(menu, '編輯「' + curName + '」(改名/顏色)…', function () {
      fetchCfg(false).then(function (cfg) {
        var row = cfg && (cfg.statuses || []).find(function (x) { return x.key === key; });
        openStatusDialog({ mode: 'edit', key: key, name: curName, color: row && row.color });
      });
    });
    mkItem(menu, '＋ 新增狀態…', function () { openStatusDialog({ mode: 'create', afterKey: key }); });
    var n = colCount(sec);
    if (singleProject) mkItem(menu, '隱藏此欄位', function () {
      if (n > 0) { showToast('此欄還有 ' + n + ' 張卡片;把卡片移到其他欄位後才能隱藏。', 'error'); return; }
      statusOp('hide', { p_status_key: key, p_project_id: pid })
        .then(function () { return fetchCfg(true); })
        .then(function (cfg) {
          if (!hiddenIncludes(prefOf(cfg, pid), key)) throw { error: 'readback' };
          return refreshBoard({ message: '已隱藏「' + curName + '」。' });
        }).catch(function (e) {
          if (e && e.error === 'readback') return refreshBoard({ type: 'error', message: failMsg(e) });
          fail(e);
        });
    });
    if (!isSys) {
      mkItem(menu, '刪除此欄位', function () {
        if (n > 0) { showToast('此欄還有 ' + n + ' 張卡片,請先移到其他欄位再刪除。', 'error'); return; }
        if (!confirm('確定刪除欄位「' + curName + '」?刪除是全站生效,所有專案都會一起消失。欄位內必須沒有卡片。')) return;
        statusOp('delete', { p_status_key: key })
          .then(function () { return fetchCfg(true); })
          .then(function (cfg) {
            var row = cfg && (cfg.statuses || []).find(function (x) { return x.key === key && !x.archived_at; });
            if (row) throw { error: 'readback' };
            return refreshBoard({ message: '已刪除「' + curName + '」(全站生效)。' });
          }).catch(function (e) {
            if (e && e.error === 'readback') return refreshBoard({ type: 'error', message: failMsg(e) });
            fail(e);
          });
      });
    }
    if (isSys) {
      var sysNote = document.createElement('div');
      sysNote.className = 'helm-col-note';
      sysNote.textContent = '預設欄位不能刪除' + (singleProject ? ',可以隱藏。' : '。');
      menu.appendChild(sysNote);
    }
    if (singleProject) {
      var sep = document.createElement('div'); sep.className = 'helm-col-sep'; menu.appendChild(sep);
      var holder = document.createElement('div'); menu.appendChild(holder);
      var note = document.createElement('div'); note.className = 'helm-col-note'; note.textContent = '讀取已隱藏欄位…'; holder.appendChild(note);
      projectPrefs(pid).then(function (p) {
        if (!holder.isConnected) return;
        holder.removeChild(note);
        var hid = (p && p.hidden_statuses) || [];
        var labels = (p && p.status_labels) || {};
        if (window.__helmStartEnabled?.()) { hid = Array.from(new Set(hid.map(function(k){return k === 'todo' ? 'backlog' : k;}))); }
        if (!hid.length) { var d = document.createElement('div'); d.className = 'helm-col-note'; d.textContent = '沒有已隱藏的欄位'; holder.appendChild(d); return; }
        hid.forEach(function (hk) {
          /* 系統狀態真名優先,自訂欄才用專案標籤 */
          var hkName = SYS_ZH[hk] || labels[hk] || hk;
          mkItem(holder, '顯示「' + hkName + '」', function () {
            statusOp('unhide', { p_status_key: hk, p_project_id: pid })
              .then(function () { return fetchCfg(true); })
              .then(function (cfg) {
                if (hiddenIncludes(prefOf(cfg, pid), hk)) throw { error: 'readback' };
                return refreshBoard({ message: '已顯示「' + hkName + '」。' });
              }).catch(function (e) {
                if (e && e.error === 'readback') return refreshBoard({ type: 'error', message: failMsg(e) });
                fail(e);
              });
          });
        });
      });
    }

    var head = sec.querySelector('.column-header') || sec;
    head.appendChild(menu); openMenu = menu;
  }

  /* 欄位拖曳排序:pointer 事件(滑鼠+觸控皆可;HTML5 drag 手機不能用)。
     順序同時寫後端 reorder 與個人顯示設定 mainStatuses,只寫後端畫面不會換順序。 */
  var dragKey = null, dragSec = null;
  function clearDrop() {
    document.querySelectorAll('.helm-col-drop-before,.helm-col-drop-after').forEach(function (s) { s.classList.remove('helm-col-drop-before', 'helm-col-drop-after'); });
  }
  /* 樂觀更新:畫面已即時換位,背景寫入;不 reload、不恢復工作空間。
     寫入失敗才回滾 DOM 與本機順序,並白話提示。 */
  function reorderDom(keys) {
    var secs = {};
    mainSections().forEach(function (sec) { secs[colKey(sec)] = sec; });
    var parent = null;
    keys.forEach(function (k) { if (secs[k]) parent = secs[k].parentElement; });
    if (!parent) return;
    var anchor = parent.querySelector('.helm-status-btn-col');
    keys.forEach(function (k) {
      if (!secs[k]) return;
      if (anchor) parent.insertBefore(secs[k], anchor); else parent.appendChild(secs[k]);
    });
  }
  function commitOrder(keys, prevKeys) {
    var pid = currentProjectId();
    if (!isUuid(pid)) return;
    writeLocalViewOrder(pid, keys, cfgCache.data);
    reorderDom(keys);
    /* 背景重繪可能短暫蓋掉樂觀換位:短時間內再套一次,確保畫面順序不跳回 */
    [400, 1200, 2500].forEach(function (ms) {
      setTimeout(function () {
        var now = mainSections().map(colKey).filter(Boolean);
        if (now.join(',') !== keys.join(',')) reorderDom(keys);
      }, ms);
    });
    fetchCfg(false).then(function (cfg) { writeLocalViewOrder(pid, keys, cfg); });
    statusOp('reorder', { p_project_id: pid, p_order: keys }).catch(function () {
      writeLocalViewOrder(pid, prevKeys, cfgCache.data);
      reorderDom(prevKeys);
      fetchCfg(false).then(function (cfg) { writeLocalViewOrder(pid, prevKeys, cfg); });
      showToast('欄位順序儲存失敗,已恢復原順序,請稍後再試。', 'error');
    });
  }
  function dropTarget(clientX) {
    var secs = mainSections().filter(function (sec) { return sec !== dragSec; });
    for (var i = 0; i < secs.length; i++) {
      var r = secs[i].getBoundingClientRect();
      if (clientX < r.left + r.width / 2) return { sec: secs[i], before: true };
      if (clientX <= r.right) return { sec: secs[i], before: false };
    }
    return secs.length ? { sec: secs[secs.length - 1], before: false } : null;
  }
  function bindGrip(grip, sec, key) {
    grip.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      dragKey = key; dragSec = sec;
      fetchCfg(false); /* 預抓 cfg,放開時能同步寫本機順序 */
      var startX = e.clientX, moved = false, target = null;
      var prevKeys = mainSections().map(colKey).filter(Boolean);
      sec.classList.add('helm-col-drag-src'); grip.classList.add('helm-col-dragging');
      try { grip.setPointerCapture(e.pointerId); } catch (x) {}
      function move(ev) {
        if (Math.abs(ev.clientX - startX) > 4) moved = true;
        if (!moved) return;
        /* 邊緣自動捲動:手指靠近左右緣時看板跟著捲,不用放開重拖 */
        var scroller = sec.parentElement;
        while (scroller && scroller.scrollWidth <= scroller.clientWidth) scroller = scroller.parentElement;
        if (scroller) {
          if (ev.clientX < 56) scroller.scrollLeft -= 14;
          else if (ev.clientX > window.innerWidth - 56) scroller.scrollLeft += 14;
        }
        target = dropTarget(ev.clientX);
        clearDrop();
        if (!target) return;
        target.sec.classList.add(target.before ? 'helm-col-drop-before' : 'helm-col-drop-after');
        /* 拖曳欄位跟著手指走,不與其他欄位重疊跳動 */
        sec.style.transform = 'translateX(' + (ev.clientX - startX) + 'px)';
        sec.style.transition = 'none';
      }
      function up(ev) {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        grip.removeEventListener('pointercancel', up);
        sec.classList.remove('helm-col-drag-src'); grip.classList.remove('helm-col-dragging');
        sec.style.transform = ''; sec.style.transition = '';
        var t = (moved && ev.type !== 'pointercancel') ? (target || dropTarget(ev.clientX)) : null;
        clearDrop();
        var k = dragKey; dragKey = null; dragSec = null;
        if (!t || !k) return;
        var keys = prevKeys.filter(function (x) { return x !== k; });
        var ti = keys.indexOf(colKey(t.sec));
        if (ti < 0) return;
        keys.splice(t.before ? ti : ti + 1, 0, k);
        if (keys.join(',') === prevKeys.join(',')) return;
        commitOrder(keys, prevKeys);
      }
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
      grip.addEventListener('pointercancel', up);
    });
  }

  /* 管理狀態:列出全部狀態(預設+自訂,含沒卡片不顯示的空自訂欄),
     可改名/換色(自訂)/排序/刪除(限自訂且無卡片,有卡片由後端擋下並提示張數)。
     空欄維持不顯示在看板(使用者定案),只在這裡管理。 */
  function openManageDialog() {
    fetchCfg(true).then(function (cfg) {
      if (!cfg || !Array.isArray(cfg.statuses)) { showToast('讀不到狀態清單,請稍後再試。', 'error'); return; }
      var pid = currentProjectId();
      var pref = (cfg.preferences || []).find(function (x) { return x.scope_id === pid; });
      /* 真正狀態名在各專案 status_labels;statuses.name 可能是 TF: 內部代號,不可外洩 */
      var labelMap = {};
      (cfg.preferences || []).forEach(function (x) {
        Object.keys(x.status_labels || {}).forEach(function (k) { if (!labelMap[k]) labelMap[k] = x.status_labels[k]; });
      });
      if (pref) Object.keys(pref.status_labels || {}).forEach(function (k) { labelMap[k] = pref.status_labels[k]; });
      function displayName(row) {
        /* 系統狀態真名優先於英文 row.name 與專案標籤;TF: 內部代號不可外洩 */
        if (SYS_ZH[row.key]) return SYS_ZH[row.key];
        if (labelMap[row.key] && !/^TF:/.test(labelMap[row.key])) return labelMap[row.key];
        var n = row.name || '';
        if (/^TF:/.test(n)) {
          var last = n.split(':').pop();
          return (last && !/^[0-9a-f-]{8,}$/i.test(last) && last !== n) ? last : '自訂狀態';
        }
        return n || row.key;
      }
      var order = (pref && pref.status_order) || [];
      var rows = cfg.statuses.filter(function (x) { return x && x.key && !x.archived_at; });
      rows.sort(function (a, b) {
        var ia = order.indexOf(a.key), ib = order.indexOf(b.key);
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      });
      var dlg = document.createElement('dialog');
      dlg.className = 'helm-status-dialog';
      dlg.setAttribute('aria-label', '管理狀態');
      var form = document.createElement('form');
      form.className = 'helm-status-form'; form.method = 'dialog';
      var title = document.createElement('h3'); title.textContent = '⚙ 管理狀態';
      form.appendChild(title);
      var list = document.createElement('div'); list.className = 'helm-status-manage-list';
      form.appendChild(list);
      var note = document.createElement('div'); note.className = 'helm-col-note';
      note.textContent = (isUuid(pid) ? '沒卡片的欄位不會顯示在看板,在這裡管理。' : '排序請在單一專案看板操作。')
        + '改名/換色/刪除都是全站生效;刪除限自訂且無卡片。';
      form.appendChild(note);
      /* 管理刪除的提示一律放 dialog 內(保留開啟,不用 toast) */
      var notice = document.createElement('div');
      notice.className = 'helm-status-notice'; notice.setAttribute('role', 'status'); notice.hidden = true;
      form.appendChild(notice);
      var actions = document.createElement('div'); actions.className = 'helm-status-actions';
      var closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.textContent = '關閉';
      closeBtn.addEventListener('click', function () { dlg.close(); });
      actions.appendChild(closeBtn); form.appendChild(actions);
      dlg.appendChild(form); document.body.appendChild(dlg);
      dlg.addEventListener('close', function () { dlg.remove(); });

      function render() {
        list.textContent = '';
        rows.forEach(function (row, idx) {
          var isSys = !!SYS[row.key] || row.is_system === true;
          var el = document.createElement('div'); el.className = 'helm-status-manage-row';
          el.dataset.statusKey = row.key;
          var dot = document.createElement('span'); dot.className = 'helm-status-manage-dot';
          if (/^#[0-9a-f]{6}$/i.test(row.color || '')) dot.style.background = row.color;
          var name = document.createElement('span'); name.className = 'helm-status-manage-name';
          name.textContent = displayName(row);
          var tag = document.createElement('span'); tag.className = 'helm-status-manage-tag';
          tag.textContent = isSys ? '預設' : '自訂';
          el.appendChild(dot); el.appendChild(name); el.appendChild(tag);
          function btn(label, titleText, fn, disabled) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = titleText;
            if (disabled) b.disabled = true;
            b.addEventListener('click', fn); el.appendChild(b); return b;
          }
          btn('↑', '上移', function () { move(idx, -1); }, !isUuid(pid) || idx === 0);
          btn('↓', '下移', function () { move(idx, 1); }, !isUuid(pid) || idx === rows.length - 1);
          if (!isSys) btn('✎', '改名/換色', function () {
            dlg.close();
            openStatusDialog({ mode: 'edit', key: row.key, name: displayName(row), color: row.color });
          });
          if (!isSys) btn('🗑', '刪除', function () {
            var rowName = displayName(row);
            if (!confirm('確定刪除狀態「' + rowName + '」?刪除是全站生效,所有專案都會一起消失。欄位內必須沒有卡片。')) return;
            /* 保留管理 dialog 開啟:讀回驗證後 refreshBoard(keepDialog),提示放 dialog 內 */
            statusOp('delete', { p_status_key: row.key })
              .then(function () { return fetchCfg(true); })
              .then(function (cfg2) {
                var still = cfg2 && (cfg2.statuses || []).find(function (x) { return x.key === row.key && !x.archived_at; });
                if (still) throw { error: 'readback' };
                rows = rows.filter(function (x) { return x.key !== row.key; });
                render();
                return refreshBoard({
                  keepDialog: dlg, noticeEl: notice,
                  message: '已刪除「' + rowName + '」(全站生效)。'
                });
              }).catch(function (e) {
                if (e && e.error === 'readback') {
                  return refreshBoard({ keepDialog: dlg, noticeEl: notice, type: 'error', message: failMsg(e) });
                }
                fail(e, { noticeEl: notice });
              });
          });
          list.appendChild(el);
        });
      }
      function move(idx, dir) {
        var j = idx + dir;
        if (j < 0 || j >= rows.length) return;
        var prev = rows.map(function (x) { return x.key; });
        var tmp = rows[idx]; rows[idx] = rows[j]; rows[j] = tmp;
        var keys = rows.map(function (x) { return x.key; });
        render();
        commitOrder(keys, prev);
      }
      render();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    });
  }

  /* 搜尋有字但看板 0 張卡:顯示空狀態(同舟名錄已有,看板補齊同一套) */
  function syncSearchEmpty(board) {
    var input = document.querySelector('.board-toolbar .search-field input');
    var q = input ? (input.value || '').trim() : '';
    var cards = board ? board.querySelectorAll('.task-card') : [];
    var visible = 0;
    cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.width > 0 && r.height > 0) visible++; });
    var existing = board ? board.querySelector('.helm-board-search-empty') : null;
    if (!board || !q || visible > 0) { if (existing) existing.remove(); return; }
    if (existing) return;
    var box = document.createElement('div');
    box.className = 'helm-board-search-empty';
    box.setAttribute('role', 'status');
    var title = document.createElement('strong'); title.textContent = '沒有符合的任務';
    var hint = document.createElement('span'); hint.textContent = '搜尋「' + q + '」找不到任務，換個關鍵字，或清除搜尋看全部。';
    var clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = '清除搜尋';
    clear.addEventListener('click', function () {
      var el = document.querySelector('.board-toolbar .search-field input');
      if (!el) return;
      var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.focus();
    });
    box.appendChild(title); box.appendChild(hint); box.appendChild(clear);
    var btnCol = board.querySelector('.helm-status-btn-col');
    if (btnCol) board.insertBefore(box, btnCol); else board.appendChild(box);
  }

  function decorate() {
    var pid = currentProjectId();
    var board = document.querySelector('.board');
    syncSearchEmpty(board);
    if (board && mainSections().length && !board.querySelector('.helm-manage-status-btn')) {
      if (board.querySelector('.helm-add-status-btn')) board.querySelector('.helm-add-status-btn').remove();
      var addBtn = document.createElement('button');
      addBtn.type = 'button'; addBtn.className = 'helm-add-status-btn';
      addBtn.textContent = '＋ 新增狀態';
      addBtn.title = '新增看板狀態欄位';
      addBtn.addEventListener('click', function () { openStatusDialog({ mode: 'create' }); });
      var btnCol = document.createElement('div'); btnCol.className = 'helm-status-btn-col';
      btnCol.appendChild(addBtn);
      var manageBtn = document.createElement('button');
      manageBtn.type = 'button'; manageBtn.className = 'helm-manage-status-btn';
      manageBtn.textContent = '⚙ 管理狀態';
      manageBtn.title = '管理全部狀態(含沒卡片不顯示的自訂欄)';
      manageBtn.addEventListener('click', function () { openManageDialog(); });
      btnCol.appendChild(manageBtn);
      board.appendChild(btnCol);
    }
    applyStatusColors();
    try {
      var se = sessionStorage.getItem('helm.showEmptyCol');
      if (se) mainSections().forEach(function (sec) { if (colKey(sec) === se) { sec.classList.add('helm-show-empty'); sec.style.setProperty('display', 'flex', 'important'); } });
    } catch (e) {}
    mainSections().forEach(function (sec) {
      var head = sec.querySelector('.column-header');
      if (!head || head.__helmColDecorated) return; head.__helmColDecorated = 1;
      var key = colKey(sec); if (!key) return;
      var heading = head.querySelector('.column-heading');
      if (!isUuid(pid)) {
        if (!SYS[key]) {
          var h2agg = head.querySelector('h2[id^="column-"]');
          var markAgg = document.createElement('span');
          markAgg.className = 'helm-col-mark-custom'; markAgg.textContent = '\u2726'; markAgg.title = '自訂欄位';
          if (heading) heading.insertBefore(markAgg, h2agg ? h2agg.nextSibling : null);
        }
        var actionsAgg = head.querySelector('.column-actions');
        var btnAgg = document.createElement('button');
        btnAgg.type = 'button'; btnAgg.className = 'helm-col-menu-btn'; btnAgg.textContent = '⋯'; btnAgg.title = '欄位設定';
        btnAgg.addEventListener('click', function (e) { e.stopPropagation(); openColMenu(sec, btnAgg); });
        if (actionsAgg) actionsAgg.appendChild(btnAgg); else head.appendChild(btnAgg);
        return;
      }
      var grip = document.createElement('span');
      grip.className = 'helm-col-grip'; grip.textContent = '⠿'; grip.title = '拖曳調整欄位順序';
      bindGrip(grip, sec, key);
      if (heading) heading.insertBefore(grip, heading.firstChild); else head.insertBefore(grip, head.firstChild);
      if (!SYS[key]) {
        var h2el = head.querySelector('h2[id^="column-"]');
        var mark = document.createElement('span');
        mark.className = 'helm-col-mark-custom'; mark.textContent = '\u2726'; mark.title = '自訂欄位';
        if (heading) heading.insertBefore(mark, h2el ? h2el.nextSibling : null);
      }
      var actions = head.querySelector('.column-actions');
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'helm-col-menu-btn'; btn.textContent = '⋯'; btn.title = '欄位設定';
      btn.addEventListener('click', function (e) { e.stopPropagation(); openColMenu(sec, btn); });
      if (actions) actions.appendChild(btn); else head.appendChild(btn);
    });
  }

  /* 暫停處理:AI 真的接手時,標籤寫清楚是誰接手 */
  function fixProcessingRows() {
    document.querySelectorAll('.task-processing-row.is-running .task-processing-label').forEach(function (el) {
      var t = (el.textContent || '').trim();
      if (t.indexOf('接手') >= 0) return;
      var m = t.match(/^已處理\s*(.+?)\s*\.\.\.$/);
      el.textContent = m ? ('Codex 接手處理 ' + m[1] + '・可忽略此卡') : 'Codex 接手處理中・可忽略此卡';
    });
  }
  /* 取消→已取消,只限狀態脈絡(不碰對話框的取消按鈕) */
  function fixCanceledLabel() {
    document.querySelectorAll('[class*="status"], [class*="canceled"], [class*="tone-"]').forEach(function (el) {
      if (el.children.length) return;
      if ((el.textContent || '').trim() === '取消') el.textContent = '已取消';
    });
    document.querySelectorAll('option').forEach(function (o) {
      if ((o.textContent || '').trim() === '取消' && o.closest('select') && /status/i.test(o.closest('select').className || '')) o.textContent = '已取消';
    });
  }

  var scheduled = false;
  function sweep() {
    if (scheduled) return; scheduled = true;
    setTimeout(function () {
      scheduled = false;
      try { decorate(); fixProcessingRows(); fixCanceledLabel(); } catch (e) {}
    }, 150);
  }
  /* 融合第6批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('board-cols', document.documentElement, sweep, { childList: true, subtree: true });
  sweep();
})();

/* stage83: 看板尺寸照抄原版(小杜 taskboard demo)實測值。只改尺寸/比例,配色與切角不動。 */
(function () {
  if (window.__helmBoardSize83) return; window.__helmBoardSize83 = 1;
  var css = ''
    + "html body .board .column-heading h2{font-size:11px !important;line-height:16.5px !important}\n"
    + "html body .board .task-card-description{font-size:11px !important;line-height:16px !important}\n"
    + "html body .board .task-card-created-at{font-size:11px !important;line-height:18px !important}\n"
    /* 欄寬 minmax(300px,1fr)/欄距 24/新增鈕 20 由 helm-native-metrics.css 提供（三主題一致，手機點擊區 ≥44） */
    + "@media (max-width:768px){html body .board .board-column{display:flex !important}html body .helm-mobtabs82{display:none !important}}\n"
    + "@media (max-width:719px){html body .board{display:flex !important;grid-auto-flow:row !important}html body .board .board-column{flex:0 0 300px !important;width:auto !important;min-width:300px !important}}\n";
  var st = document.createElement('style'); st.id = 'helm-board-size83'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();

/* stage84: 分頁列與工具列尺寸照抄原版實測值，數值改由 helm-native-metrics.css 統一提供
   （原生主題下本段會被 skin-switch 停用，集中一層才三主題一致；手機點擊區 ≥44 亦在該層）。 */
(function () {
  if (window.__helmBoardSize84) return; window.__helmBoardSize84 = 1;
  var css = "html body .board-toolbar .toolbar-tools .helm-sortbtn81{flex:0 0 auto !important;white-space:nowrap !important}\n";
  var st = document.createElement('style'); st.id = 'helm-board-size84'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
