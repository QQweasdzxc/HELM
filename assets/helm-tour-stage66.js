/* HELM onboarding tour (stage66). First-login interactive tutorial, 7 steps with a
   spotlight overlay. Step 3-4 create a real sample card through the normal UI.
   Completion (done or skipped) is recorded per user in public.helm_ui_prefs
   (pref_key "onboarding_v1", same write-on-change pattern as stage64 nav-order),
   with localStorage "helm_tour_done_v1" as a fast cache. Auto-starts once on load
   when neither store has a record. A "? 教學" button next to the AI 摘要 button
   replays it any time. No timers beyond the lightweight tour observer; no polling
   of the network. Cloud failures fall back to local only. */
(function () {
  if (window.__helmTour) return; window.__helmTour = 1;
  var LKEY = 'helm_tour_done_v1', PKEY = 'onboarding_v1';
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  /* ---------- record (local cache + cloud) ---------- */
  function localGet() { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } }
  function localSet(o) { try { localStorage.setItem(LKEY, JSON.stringify(o)); } catch (e) {} }
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function cloudPull(cb) {
    var s = sess(); if (!s || !window.fetch) { cb(null); return; }
    fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + PKEY + '&select=value', { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { cb(j && j[0] && j[0].value && typeof j[0].value === 'object' ? j[0].value : null); })
      .catch(function () { cb(null); });
  }
  function cloudPush(rec) {
    var s = sess(); if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.u, pref_key: PKEY, value: rec, updated_at: new Date().toISOString() })
    }).catch(function () {});
  }
  function record(status) {
    var cur = localGet();
    if (cur && cur.status === status) return; /* write-on-change */
    var rec = { status: status, ts: new Date().toISOString(), v: 1 };
    localSet(rec);
    cloudPush(rec);
  }

  /* ---------- DOM anchors ---------- */
  function btnByText(re, root) {
    var bs = (root || document).querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = ((bs[i].textContent || '') + (bs[i].getAttribute('aria-label') || '')).replace(/\s+/g, '');
      if (re.test(t) && bs[i].getClientRects().length > 0) return bs[i];
    }
    return null;
  }
  function createDialog() {
    var ds = document.querySelectorAll('[role=dialog], dialog');
    for (var i = 0; i < ds.length; i++) {
      if (btnByText(/^建立任務$/, ds[i])) return ds[i];
    }
    return null;
  }
  function detailDialog() { return document.querySelector('.issue-title-input'); }
  function codexButton() {
    var p = document.querySelector('.detail-primary-actions');
    return p ? btnByText(/交給Codex/, p) : null;
  }
  function hoursPageButton() { return btnByText(/新增工時/); }
  function newTaskButton() {
    if (createDialog()) return null;
    var b = btnByText(/^新增任務$/);
    return (b && !b.closest('[role=dialog],dialog')) ? b : null;
  }

  /* ---------- styles ---------- */
  var css = ''
    + '.helm-tour-dim{position:fixed;inset:0;z-index:99990;pointer-events:none;}'
    + '.helm-tour-ring{position:fixed;z-index:99991;pointer-events:none;border:2px solid #6fd3e7;border-radius:10px;box-shadow:0 0 0 9999px rgba(4,12,18,.62),0 0 18px rgba(111,211,231,.5);transition:top .25s,left .25s,width .25s,height .25s;}'
    + '.helm-tour-tip{position:fixed;z-index:99992;width:min(340px,92vw);background:#0d2229;border:1px solid rgba(111,211,231,.45);border-radius:12px;padding:14px 16px;color:#dff3f8;font-size:14px;line-height:1.65;box-shadow:0 8px 30px rgba(0,0,0,.5);}'
    + '.helm-tour-tip h4{margin:0 0 6px;font-size:15px;color:#8fe3f5;font-weight:600;}'
    + '.helm-tour-tip p{margin:0 0 10px;white-space:pre-line;}'
    + '.helm-tour-tip .helm-tour-nav{display:flex;gap:8px;align-items:center;}'
    + '.helm-tour-tip .helm-tour-nav .prog{margin-right:auto;font-size:12px;opacity:.7;}'
    + '.helm-tour-tip button{cursor:pointer;border-radius:8px;border:1px solid rgba(111,211,231,.4);background:transparent;color:#cfeef7;padding:5px 12px;font-size:13px;}'
    + '.helm-tour-tip button.helm-tour-primary{background:#1f6d80;border-color:#6fd3e7;color:#fff;}'
    + '.helm-tour-tip button:disabled{opacity:.4;cursor:default;}'
    + '.helm-tour-replay{cursor:pointer;}'
    + '@media (max-width:640px){.helm-tour-tip{left:4vw !important;right:4vw;width:92vw;top:auto !important;bottom:12px !important;}}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* ---------- steps ---------- */
  var STEPS = [
    { title: '歡迎來到 HELM 舵台', center: true,
      body: '這是你的工作指揮台：任務看板、工時日曆、ERP 庫存都在這裡。\n接下來用 7 個小步驟帶你實際操作一遍，大約 2 分鐘。' },
    { title: '左邊是功能導航', target: function () { return document.querySelector('aside.tf-nav'); },
      body: '所有功能都在左邊這一列：全部任務、航行日誌、ERP 庫存設備、廠商清單等。\n看到 ⠿ 符號的項目可以直接拖曳，排出你順手的順序。' },
    { title: '建立你的第一張任務卡', target: newTaskButton, waitFor: function () { return createDialog(); },
      body: '請點一下「新增任務」按鈕。\n（教學會在你點了之後自動繼續）' },
    { title: '填標題，建立任務', target: createDialog, waitGone: function () { return createDialog(); },
      body: '在「標題」輸入一個練習用的任務名稱，例如「熟悉 HELM 操作」，然後按右下角的「建立任務」。\n這會真的建立一張卡片，不用擔心，之後可以刪掉。' },
    { title: '卡片詳情與「交給 Codex」', target: function () { return codexButton() || detailDialog(); },
      waitFor: function () { return detailDialog(); }, manualAfterWait: true,
      body: '點開任何一張卡片（例如剛建立那張），就能看到完整內容：描述、留言、子任務、屬性。\n右上區塊的「⇢ 交給 Codex」會把這張卡整理成任務包，貼給 Codex 就能請 AI 開工，PR 連結還會自動寫回卡片。' },
    { title: '航行日誌', target: function () { return hoursPageButton() || btnByText(/航行日誌/, document.querySelector('aside.tf-nav') || document); },
      waitFor: function () { return hoursPageButton(); }, manualAfterWait: true,
      body: '請從左邊導航點「▦　航行日誌」。\n這裡用「＋ 新增工時」記每天的工作時間，也能看月曆、請假。要下載 ECP 匯入檔，請到「航行設定」下載。' },
    { title: '教學完成，隨時可重看', center: true,
      body: '右上角「✨ AI 摘要」旁邊有一個「? 教學」按鈕，任何時候想重看都可以點它。\n開始使用吧！' }
  ];

  /* ---------- tour engine ---------- */
  var ui = null, idx = 0, timer = null, running = false;

  function buildUI() {
    var ring = document.createElement('div'); ring.className = 'helm-tour-ring'; ring.style.display = 'none';
    var dim = document.createElement('div'); dim.className = 'helm-tour-dim';
    var tip = document.createElement('div'); tip.className = 'helm-tour-tip';
    document.body.appendChild(dim); document.body.appendChild(ring); document.body.appendChild(tip);
    return { ring: ring, dim: dim, tip: tip };
  }
  function place(tip, target) {
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    if (!target) { tip.style.left = Math.max(12, (innerWidth - tw) / 2) + 'px'; tip.style.top = Math.max(24, (innerHeight - th) / 3) + 'px'; return; }
    var r = target.getBoundingClientRect();
    var left = Math.min(Math.max(12, r.left), Math.max(12, innerWidth - tw - 12));
    var top = r.bottom + 14;
    if (top + th > innerHeight - 12) top = Math.max(12, r.top - th - 14);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function resetStep(s) { s._waited = false; s._seen = false; }
  function go(n) { resetStep(STEPS[n]); idx = n; render(); }
  function render() {
    if (!running) return;
    var s = STEPS[idx];
    /* auto-advance conditions */
    if (s.waitGone) {
      if (s.waitGone()) { s._seen = true; }
      else if (s._seen) { go(idx + 1); return; }
    }
    if (s.waitFor && !s._waited && s.waitFor()) {
      s._waited = true;
      if (!s.manualAfterWait) { go(idx + 1); return; }
    }
    var target = s.center ? null : (s.target ? s.target() : null);
    /* ring */
    if (target) {
      var r = target.getBoundingClientRect();
      ui.ring.style.display = 'block';
      ui.ring.style.left = (r.left - 6) + 'px'; ui.ring.style.top = (r.top - 6) + 'px';
      ui.ring.style.width = (r.width + 12) + 'px'; ui.ring.style.height = (r.height + 12) + 'px';
    } else { ui.ring.style.display = 'none'; }
    /* tooltip */
    var nextLabel = (idx === STEPS.length - 1) ? '完成' : '下一步';
    var showNext = !s.waitFor || (s.manualAfterWait && s._waited);
    ui.tip.innerHTML = '';
    var h = document.createElement('h4'); h.textContent = s.title; ui.tip.appendChild(h);
    var p = document.createElement('p'); p.textContent = s.body; ui.tip.appendChild(p);
    var nav = document.createElement('div'); nav.className = 'helm-tour-nav';
    var prog = document.createElement('span'); prog.className = 'prog'; prog.textContent = (idx + 1) + ' / ' + STEPS.length; nav.appendChild(prog);
    if (idx > 0) {
      var back = document.createElement('button'); back.type = 'button'; back.textContent = '上一步';
      back.onclick = function () { go(idx - 1); };
      nav.appendChild(back);
    }
    var skip = document.createElement('button'); skip.type = 'button'; skip.textContent = '跳過教學';
    skip.onclick = function () { stop(); record('skipped'); };
    nav.appendChild(skip);
    if (showNext) {
      var next = document.createElement('button'); next.type = 'button'; next.className = 'helm-tour-primary'; next.textContent = nextLabel;
      next.onclick = function () {
        if (idx === STEPS.length - 1) { stop(); record('done'); }
        else { go(idx + 1); }
      };
      nav.appendChild(next);
    }
    ui.tip.appendChild(nav);
    place(ui.tip, target);
  }
  function start() {
    if (running) return;
    running = true; idx = 0;
    for (var i = 0; i < STEPS.length; i++) resetStep(STEPS[i]);
    ui = buildUI();
    timer = setInterval(render, 400);
    render();
  }
  function stop() {
    running = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ui) { ui.ring.remove(); ui.dim.remove(); ui.tip.remove(); ui = null; }
  }

  /* ---------- replay button ---------- */
  function addReplay() {
    if (document.querySelector('.helm-tour-replay')) return true;
    var ai = btnByText(/AI摘要/);
    if (!ai || !ai.parentElement) return false;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'helm-tour-replay ' + ai.className;
    b.textContent = '? 教學';
    b.style.marginRight = '8px';
    b.onclick = function () { start(); };
    ai.parentElement.insertBefore(b, ai);
    return true;
  }

  /* ---------- boot ---------- */
  function boardReady() { return !!document.querySelector('aside.tf-nav') && !!btnByText(/^新增任務$/); }
  function boot() {
    var tries = 0, started = false;
    var t = setInterval(function () {
      tries++;
      var replayDone = addReplay();
      var ready = boardReady();
      if ((ready && replayDone) || tries > 60) clearInterval(t);
      if (!ready || started) return;
      started = true;
      if (localGet()) return; /* done or skipped before: no auto-show */
      cloudPull(function (v) {
        if (v && v.status) { localSet(v); return; }
        setTimeout(function () { if (!localGet()) start(); }, 1200);
      });
    }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
