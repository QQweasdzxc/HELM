/* HELM stage72 v2: 靜默背景同步（2026-12-03 本人反映：同步太頻繁、會刷屏）。
   作法：背景定期用 RPC 拉一次任務清單並讀取既有顯示設定，計算任務修訂號與專案指紋，沒變 → 完全不做任何事；
   有變 → 呼叫 App 與手動重讀共用的背景函式，不顯示提示並保留捲動位置。打字中 / 對話框或選單開著 / 拖曳中 → 延後；分頁隱藏 → 暫停。
   間隔調整：航行設定「背景重新整理間隔」（localStorage 'helm_sync_interval_min'，預設 3 分鐘），
   由 helm-refresh-controller 統一讀取，所有背景刷新路徑共用，改了立即生效。
   */
(function () {
  if (window.__helmSync72) return; window.__helmSync72 = 4;

  function intervalMin() { return window.HelmRefresh ? window.HelmRefresh.intervalMin() : 3; }
  var MINGAP = 30000; /* 兩次檢查的最小間隔（毫秒） */

  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  /* 隱藏「正在更新」提示條（僅在靜默同步觸發的重新整理期間加上這個 class） */
  var st = document.createElement('style');
  st.textContent = '.helm-silent-sync .tf-read-notice{display:none!important}';
  document.head.appendChild(st);

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return s.access_token;
    } catch (e) { return null; }
  }
  function readRpc(token, name, body) {
    return fetch(SUPA + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function fingerprint(issues, config) {
    var issueRevisions = issues.map(function (issue) {
      return JSON.stringify([issue.id, issue.revision, issue.project_id ?? config.issue_projects?.[issue.id]]);
    }).sort();
    var projectVersions = config.projects.map(function (project) {
      return JSON.stringify([project.id, project.title, project.lead_type, project.created_at, project.updated_at]);
    }).sort();
    var preferences = (config.preferences || []).map(function (preference) {
      return JSON.stringify(preference);
    }).sort();
    return JSON.stringify([config.workspace_id, issueRevisions, projectVersions, config.statuses, preferences]);
  }

  function busy() {
    var a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.tagName === 'SELECT' || a.isContentEditable)) return true;
    if (document.querySelector('[role="dialog"], dialog[open], .project-dialog, .helm-col-menu, [role="menu"], .context-menu')) return true;
    if (document.querySelector('.helm-nav-dragging, .helm-col-drag-src, .is-dragging')) return true;
    if (document.querySelector('.tf-read-notice')) return true; /* App 正在提示操作狀態，別插隊 */
    return false;
  }
  function saveScroll() {
    var out = [];
    var all = document.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if ((el.scrollTop > 0 || el.scrollLeft > 0) &&
          (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)) {
        var selector = el.matches('.board-scroll') ? '.board-scroll' : null;
        var column = el.matches('.column-list') && el.closest('.board-column[aria-labelledby]');
        if (column) selector = '.board-column[aria-labelledby="' + CSS.escape(column.getAttribute('aria-labelledby')) + '"] .column-list';
        out.push({ el: el, selector: selector, top: el.scrollTop, left: el.scrollLeft });
      }
    }
    out.push({ el: document.scrollingElement || document.documentElement, top: window.scrollY, left: window.scrollX, win: true });
    return out;
  }
  function restoreScroll(saved) {
    for (var i = 0; i < saved.length; i++) {
      var s = saved[i];
      if (s.win) { window.scrollTo(s.left, s.top); continue; }
      var el = s.el.isConnected ? s.el : s.selector && document.querySelector(s.selector);
      if (el) { el.scrollTop = s.top; el.scrollLeft = s.left; }
    }
  }

  var last = 0, sig = null, sigInit = false, refreshing = false;
  var stat = { checks: 0, changes: 0, refreshes: 0, skips: 0, lastAt: null, lastResult: 'init' };

  function quietRefresh(reload, nextSig) {
    refreshing = true;
    var saved = saveScroll();
    document.documentElement.classList.add('helm-silent-sync');
    var settled = false;
    var n = 0;
    var userScrolled = false;
    function onUserScroll() { userScrolled = true; }
    window.addEventListener('wheel', onUserScroll, { passive: true });
    window.addEventListener('touchmove', onUserScroll, { passive: true });
    var iv = setInterval(function () {
      /* 只在套用後短暫還原捲動；使用者一捲動就停手，不跟前台對打。 */
      if (!userScrolled) restoreScroll(saved);
      if (userScrolled || (++n >= 4 && settled)) finish();
    }, 500);
    function finish() {
      clearInterval(iv);
      window.removeEventListener('wheel', onUserScroll);
      window.removeEventListener('touchmove', onUserScroll);
      document.documentElement.classList.remove('helm-silent-sync');
      refreshing = false;
    }
    function fail() {
      stat.lastResult = 'refreshfail';
      finish();
    }
    stat.lastResult = 'refreshing';
    return Promise.resolve().then(function () {
      return reload({ silent: true, background: true });
    }).then(function (success) {
      if (!success) return fail();
      sig = nextSig;
      stat.refreshes++;
      stat.lastAt = new Date().toISOString();
      stat.lastResult = 'refreshed';
      settled = true;
    }, fail);
  }

  function tick(reason) {
    var now = Date.now();
    if (document.visibilityState !== 'visible') return (stat.lastResult = 'hidden');
    if (reason !== 'visible' && now - last < MINGAP) return (stat.lastResult = 'gap');
    last = now;
    var token = sess();
    if (!token || !window.fetch) return (stat.lastResult = 'nosession');
    stat.checks++;
    return Promise.all([
      readRpc(token, 'ownboard_owner_issue_read_20261126_v1', { p_issue_id: null }),
      readRpc(token, 'ownboard_owner_display_config_20261126_v1', {})
    ]).then(function (results) {
      if (document.visibilityState !== 'visible') return (stat.lastResult = 'hidden');
      var issues = results[0]?.issues;
      var config = results[1];
      if (!Array.isArray(issues) || !Array.isArray(config?.projects) || !Array.isArray(config?.statuses)) return (stat.lastResult = 'readfail');
      var s = fingerprint(issues, config);
      if (!sigInit) { sig = s; sigInit = true; return (stat.lastResult = 'baseline'); }
      if (s === sig) { stat.skips++; return (stat.lastResult = 'same'); }
      if (busy()) { stat.lastResult = 'changed-busy'; return 'busy'; } /* sig 不更新，下次 tick 重試 */
      if (refreshing) return (stat.lastResult = 'inflight');
      var reload = window.__helmReloadWorkspace;
      if (typeof reload !== 'function') return (stat.lastResult = 'nohook');
      stat.changes++;
      return window.HelmRefresh.run('workspace','background',()=>quietRefresh(reload,s),{key:'fingerprint',busy:busy,join:true});
    });
  }

  window.HelmRefresh.every(window.HelmRefresh.cadenceMs,()=>tick('interval'));
  setTimeout(function () { tick('init'); }, 4000); /* 啟動先建基線，免得錯過載入後第一個變動 */
  window.HelmRefresh.onReturn(tick);
  window.__helmSyncStatus = function () { /* 驗證用 */
    return { intervalMin: intervalMin(), checks: stat.checks, skips: stat.skips, changes: stat.changes, refreshes: stat.refreshes, lastResult: stat.lastResult, lastAt: stat.lastAt };
  };
})();
