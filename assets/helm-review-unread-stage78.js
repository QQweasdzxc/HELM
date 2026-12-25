/* HELM stage78: 待驗收(in_review)未讀提醒。
   AI 或任何人把卡送進「待驗收」後,主人還沒點開看過的卡:
   - 待驗收欄標題出現紅色未讀數
   - 該卡右上角出現紅點
   - 瀏覽器分頁標題出現 (n) 前綴
   點開卡片詳情即標為已讀(記在 localStorage,以卡片 revision 判新舊)。
   卡被移出待驗收後自動清除紀錄,下次再進待驗收會重新提醒。
   純前端:依「背景重新整理間隔」設定(預設 3 分鐘)與分頁聚焦時,用既有唯讀 RPC 比對;不寫任何資料。 */
(function () {
  if (window.__helmReviewUnread78) return; window.__helmReviewUnread78 = 1;

  /* 看板預設欄遷移：舊五欄預設（待執行/進行中/遇到阻礙/已完成/已取消）→ 新七欄預設
     （加 待規劃 在最前、待驗收 在完成前）。只套用在從未自訂過看板欄位的裝置：
     存的設定必須與舊預設一字不差才換；自己拖過/藏過欄位的裝置完全不動。 */
  (function migrateDefaultCols() {
    var PREFIX = 'trqn.helm.personal-board-view.v1.';
    var OLD_MAIN = 'backlog,in_progress,blocked,done,cancelled';
    var OLD_HIDDEN = 'todo,in_review,canceled';
    var NEW_MAIN = ['todo', 'backlog', 'in_progress', 'blocked', 'in_review', 'done', 'cancelled'];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf(PREFIX) !== 0) continue;
        var v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
        if (!v || !Array.isArray(v.mainStatuses) || !Array.isArray(v.hiddenStatuses)) continue;
        if (v.mainStatuses.join(',') !== OLD_MAIN || v.hiddenStatuses.join(',') !== OLD_HIDDEN) continue;
        v.mainStatuses = NEW_MAIN.slice(); v.hiddenStatuses = ['canceled'];
        localStorage.setItem(k, JSON.stringify(v));
      }
    } catch (e) {}
  })();
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var SEEN_KEY = 'helm_review_seen_v1';

  var css = ''
    + '.helm-review-badge{display:inline-block;min-width:18px;height:18px;line-height:18px;text-align:center;'
    + 'font-size:11px;font-weight:700;border-radius:9px;background:var(--helm-board-err);color:var(--helm-on-accent);padding:0 5px;margin-left:6px;vertical-align:2px;}'
    + '.helm-review-dot{position:absolute;top:6px;right:6px;width:9px;height:9px;border-radius:50%;background:var(--helm-board-err);'
    + 'box-shadow:0 0 0 2px rgba(229,72,77,.25);z-index:5;pointer-events:none;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return s.access_token;
    } catch (e) { return null; }
  }
  function loadSeen() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveSeen(m) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(m)); } catch (e) {}
  }

  var reviewCards = []; /* [{id, number, title, revision}] */
  var unseenByNumber = {}; /* number -> true */

  function poll() {
    var tok = sess(); if (!tok) { reviewCards = []; unseenByNumber = {}; paint(); return; }
    fetch(SUPA + '/rest/v1/rpc/ownboard_owner_issue_read_20261126_v1', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_issue_id: null })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !Array.isArray(j.issues)) return; /* 讀取失敗保留舊狀態，不清已讀紀錄 */
      var issues = j.issues;
      reviewCards = issues.filter(function (i) { return i && i.status === 'in_review'; })
        .map(function (i) { return { id: i.id, number: i.number, title: i.title || '', revision: i.revision || 0 }; });
      var seen = loadSeen();
      var inReview = {}; reviewCards.forEach(function (c) { inReview[c.id] = 1; });
      var changed = false;
      Object.keys(seen).forEach(function (id) { if (!inReview[id]) { delete seen[id]; changed = true; } });
      if (changed) saveSeen(seen);
      unseenByNumber = {};
      reviewCards.forEach(function (c) { if ((seen[c.id] || 0) < c.revision) unseenByNumber[c.number] = 1; });
      paint();
    }).catch(function () {});
  }

  function cardNumber(el) {
    var m = (el.textContent || '').match(/ID:\s*TQ-(\d+)/) || (el.textContent || '').match(/TQ-(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  var lastPaintSig = null;
  function paint() {
    var unseenCount = Object.keys(unseenByNumber).length;
    /* 未讀集合沒變且紅點/badge 都還在就不重建，避免 observer 自我觸發迴圈。 */
    var sig = Object.keys(unseenByNumber).sort().join(',');
    if (sig === lastPaintSig) {
      var dots = document.querySelectorAll('.helm-review-dot').length;
      var badge = document.querySelector('.helm-review-badge');
      if (dots === unseenCount && (unseenCount === 0 || (badge && badge.textContent === String(unseenCount)))) return;
    }
    lastPaintSig = sig;
    /* 欄標題紅色未讀數 */
    document.querySelectorAll('h2[id="column-in_review"]').forEach(function (h) {
      var old = h.parentElement && h.parentElement.querySelector('.helm-review-badge');
      if (old) old.remove();
      if (unseenCount > 0) {
        var b = document.createElement('span');
        b.className = 'helm-review-badge'; b.textContent = String(unseenCount);
        b.title = '有 ' + unseenCount + ' 張卡等你點收';
        h.insertAdjacentElement('afterend', b);
      }
    });
    /* 卡片紅點 */
    document.querySelectorAll('.helm-review-dot').forEach(function (d) { d.remove(); });
    if (unseenCount > 0) {
      document.querySelectorAll('.task-card').forEach(function (card) {
        var n = cardNumber(card);
        if (n != null && unseenByNumber[n]) {
          var cs = getComputedStyle(card);
          if (cs.position === 'static') card.style.position = 'relative';
          var d = document.createElement('span'); d.className = 'helm-review-dot';
          d.title = '等你點收';
          card.appendChild(d);
        }
      });
    }
    /* 分頁標題 (n) 前綴 */
    if (!window.__helmReviewOrigTitle) window.__helmReviewOrigTitle = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = (unseenCount > 0 ? '(' + unseenCount + ') ' : '') + window.__helmReviewOrigTitle;
  }

  /* 點開卡片詳情 → 標已讀 */
  function markOpenCardSeen() {
    var n = null;
    var panels = document.querySelectorAll('[class*="detail"], [role="dialog"], aside, [class*="panel"]');
    for (var i = 0; i < panels.length; i++) {
      var m = (panels[i].textContent || '').match(/TQ-(\d+)/);
      if (m) { n = parseInt(m[1], 10); break; }
    }
    if (n == null || !unseenByNumber[n]) return;
    var c = null;
    for (var j = 0; j < reviewCards.length; j++) if (reviewCards[j].number === n) { c = reviewCards[j]; break; }
    if (!c) return;
    var seen = loadSeen();
    if ((seen[c.id] || 0) >= c.revision) return;
    seen[c.id] = c.revision; saveSeen(seen);
    delete unseenByNumber[n];
    paint();
  }

  var scheduled = false;
  function sweep() {
    if (scheduled) return; scheduled = true;
    setTimeout(function () {
      scheduled = false;
      try { paint(); markOpenCardSeen(); } catch (e) {}
    }, 300);
  }
  /* 融合第6批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('review-unread', document.documentElement, sweep, { childList: true, subtree: true });

  var lastPollAt = 0;
  function pollThrottled() {
    var cadence = window.HelmRefresh ? window.HelmRefresh.cadenceMs : 180000;
    if (Date.now() - lastPollAt < cadence) return;
    lastPollAt = Date.now(); poll();
  }
  poll(); lastPollAt = Date.now();
  if (window.HelmRefresh) window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function () { lastPollAt = Date.now(); poll(); });
  else setInterval(function () { if (!document.hidden) poll(); }, 180000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pollThrottled(); });
  window.addEventListener('focus', pollThrottled);
})();
