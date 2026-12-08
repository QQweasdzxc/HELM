/* HELM access control UI (stage41). Front end only. Server enforces everything.
   - Held users (not approved) see an apply / pending / rejected screen.
   - Admins (creator/owner) get a settings window with a member list.
   Test mode: add ?gate_test=NEW|PENDING|REJECTED|ADMIN to simulate with no server writes. */
(function () {
  if (window.__helmAccess) return;
  window.__helmAccess = 1;
  var SB = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var realFetch = window.fetch.bind(window);
  var mode = '';
  try { mode = new URLSearchParams(location.search).get('gate_test') || ''; } catch (e) {}
  var lastToken = null;
  var isAdmin = false;
  var mockState = { status: mode === 'PENDING' ? 'PENDING' : (mode === 'REJECTED' || mode === 'DISABLED') ? 'REJECTED' : 'NEW', display_name: '', reason: '' };
  var mockNicks = { u2: '乙乙' };
  var mockMembers = [
    { application_id: 'a1', applicant_user_id: 'u1', display_name: '測試申請人甲', email: 'zz-a@example.test', reason: '想用 HELM 管理自己的工作', review_note: null, status: 'PENDING', effective_allowed: false, is_creator: false, submitted_at: '2026-12-01T12:00:00Z' },
    { application_id: 'a2', applicant_user_id: 'u2', display_name: '測試成員乙', email: 'zz-b@example.test', reason: '', review_note: '家人', status: 'APPROVED', effective_allowed: true, is_creator: false, submitted_at: '2026-11-01T12:00:00Z' },
    { application_id: 'a3', applicant_user_id: 'u3', display_name: '測試艦長', email: 'zz-admin@example.test', reason: '', review_note: null, status: 'APPROVED', effective_allowed: true, is_creator: true, submitted_at: '2026-09-01T12:00:00Z' },
    { application_id: 'a4', applicant_user_id: 'u4', display_name: '測試被拒者', email: 'zz-c@example.test', reason: '不明申請', review_note: '不認識', status: 'REJECTED', effective_allowed: false, is_creator: false, submitted_at: '2026-11-20T12:00:00Z' }
  ];

  function isSb(u) { return typeof u === 'string' && u.indexOf(SB + '/') === 0; }
  function reqUrl(i) { return typeof i === 'string' ? i : (i && i.url) || ''; }
  function bearer(init) {
    try {
      var h = init && init.headers; var a = null;
      if (h && typeof h.get === 'function') a = h.get('Authorization');
      else if (h) a = h.Authorization || h.authorization;
      if (a && a.indexOf('Bearer ') === 0 && a.slice(7) !== ANON) return a.slice(7);
    } catch (e) {}
    return null;
  }
  async function rpc(name, body, token) {
    if (mode) return mockRpc(name, body);
    var r = await realFetch(SB + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + (token || lastToken), 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    });
    var j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { var err = new Error((j && j.message) || '操作未完成'); err.status = r.status; throw err; }
    return j;
  }
  function mockRpc(name, body) {
    return new Promise(function (res, rej) {
      setTimeout(function () {
        if (name === 'resolve_app_access') return res({ status: mockState.status, effective_allowed: false, display_name: mockState.display_name, reason: mockState.reason, review_note: mockState.status === 'REJECTED' ? '測試用拒絕說明' : null, email: 'zz-test@example.test' });
        if (name === 'submit_app_access_request') { mockState = { status: 'PENDING', display_name: body.p_display_name, reason: body.p_reason }; return res({ status: 'PENDING' }); }
        if (name === 'list_app_access_applications') return res(JSON.parse(JSON.stringify(mockMembers)));
        if (name === 'review_app_access_application') { mockMembers.forEach(function (m) { if (m.application_id === body.p_application_id) { m.status = body.p_decision === 'approve' ? 'APPROVED' : 'REJECTED'; m.effective_allowed = body.p_decision === 'approve'; m.review_note = body.p_review_note; } }); return res({}); }
        if (name === 'set_app_access_user_enabled') { mockMembers.forEach(function (m) { if (m.applicant_user_id === body.p_applicant_user_id) { m.status = body.p_enabled ? 'APPROVED' : 'REJECTED'; m.effective_allowed = body.p_enabled; } }); return res({}); }
        if (name === 'list_app_user_nicknames') return res(Object.keys(mockNicks).map(function (k) { return { subject_user_id: k, nickname: mockNicks[k] }; }));
        if (name === 'set_app_user_nickname') { if (body.p_nickname) mockNicks[body.p_subject_user_id] = body.p_nickname; else delete mockNicks[body.p_subject_user_id]; return res({}); }
        if (name === 'upsert_creator_user_note') { mockMembers.forEach(function (m) { if (m.applicant_user_id === body.p_subject_user_id) m.review_note = body.p_note; }); return res({}); }
        if (name === 'get_app_access_application_history') return res([{ event_no: 1, event_type: 'application_submitted', created_at: '2026-12-01T12:00:00Z', reason: '測試' }]);
        if (name === 'resolve_creator_capability') return res({ is_creator: mode === 'ADMIN' });
        rej(new Error('未支援'));
      }, 150);
    });
  }

  /* ---------- tiny DOM helpers ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'style') n.style.cssText = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  var CARD = 'background:#fff;color:#1d1d1f;border-radius:16px;padding:24px;box-shadow:0 12px 40px rgba(0,0,0,.25);font:15px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;';
  var BTN = 'border:0;border-radius:10px;padding:10px 16px;font:inherit;cursor:pointer;background:#f5bd62;color:#1d1d1f;font-weight:600;';
  var BTN2 = 'border:1px solid #c9c9ce;border-radius:10px;padding:8px 14px;font:inherit;cursor:pointer;background:#fff;color:#1d1d1f;';
  var INP = 'width:100%;box-sizing:border-box;border:1px solid #c9c9ce;border-radius:10px;padding:10px;font:inherit;margin:4px 0 12px;';
  function fmt(t) { try { return new Date(t).toLocaleString('zh-TW', { hour12: false }); } catch (e) { return ''; } }
  var STATUS = { PENDING: '待核准', APPROVED: '已核准', REJECTED: '已拒絕或停用' };

  /* ---------- held-user overlay ---------- */
  var overlay = null;
  function closeOverlay() { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); overlay = null; }
  async function doLogout(token) {
    try { if (!mode) await realFetch(SB + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + token }, cache: 'no-store', credentials: 'omit' }); } catch (e) {}
    closeOverlay();
    try { location.reload(); } catch (e) {}
  }
  var CY = '#19e3ff', OR = '#ff8a1f';
  var TK_MASK = 'radial-gradient(circle 12px at 0 calc(100% - 84px),#0000 97%,#000),radial-gradient(circle 12px at 100% calc(100% - 84px),#0000 97%,#000)';
  var TK_CARD = 'position:relative;width:100%;box-sizing:border-box;color:#e6fbff;border-radius:16px;overflow:hidden;font:15px/1.65 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;background:linear-gradient(rgba(25,227,255,.07) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,rgba(25,227,255,.07) 1px,transparent 1px) 0 0/22px 22px,#04080e;border:1px solid ' + CY + 'cc;box-shadow:inset 0 0 26px #19e3ff22;-webkit-mask:' + TK_MASK + ';-webkit-mask-composite:source-in;mask:' + TK_MASK + ';mask-composite:intersect;';
  var TK_BTN = 'border:0;border-radius:999px;padding:10px 20px;font:inherit;font-weight:700;cursor:pointer;background:linear-gradient(90deg,' + OR + ',#ffb15c);color:#1a0d00;box-shadow:0 0 14px #ff8a1f88;';
  var TK_BTN2 = 'border:1px solid ' + CY + 'aa;border-radius:999px;padding:9px 18px;font:inherit;cursor:pointer;background:transparent;color:#aef4ff;box-shadow:0 0 10px #19e3ff33;';
  var TK_INP = 'width:100%;box-sizing:border-box;border:1px solid ' + CY + '88;border-radius:8px;padding:10px;font:inherit;margin:4px 0 12px;background:#02060b;color:#e6fbff;box-shadow:inset 0 0 10px #19e3ff1a;';
  function ticketNo(seed) { var h = 7; var t = String(seed || 'trqn'); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 9973; return 'TRQN-' + String(1000 + h); }
  function stubFor(state, kind) {
    var gate = kind === 'PENDING' ? 'SCANNING' : kind === 'REJECTED' ? 'STANDBY' : 'OPEN';
    var bar = el('div', { 'aria-hidden': 'true', style: 'flex:0 0 96px;height:40px;background:repeating-linear-gradient(90deg,' + CY + ' 0 2px,transparent 2px 5px,' + CY + ' 5px 6px,transparent 6px 10px);opacity:.9;' });
    var info = el('div', { style: 'flex:1;min-width:0;font:11px/1.5 ui-monospace,Menlo,monospace;letter-spacing:.14em;color:' + CY + ';' }, [
      el('div', { text: 'NO. ' + ticketNo(state && state.email) }),
      el('div', { text: 'GATE  ' + gate, style: 'color:' + OR + ';' }),
      el('div', { text: 'ASSIST  嗶嗶鳥 ✦' })]);
    var trace = el('div', { 'aria-hidden': 'true', style: 'position:absolute;left:14px;right:14px;top:0;height:2px;background:repeating-linear-gradient(90deg,' + CY + ' 0 9px,transparent 9px 15px);box-shadow:0 0 8px ' + CY + ';' }, [
      el('i', { style: 'position:absolute;left:30%;top:-3px;width:8px;height:8px;background:' + OR + ';box-shadow:0 0 8px ' + OR + ';' }),
      el('i', { style: 'position:absolute;left:72%;top:-3px;width:8px;height:8px;border:1px solid ' + CY + ';background:#04080e;' })]);
    return el('div', { style: 'position:relative;height:84px;box-sizing:border-box;padding:0 22px;display:flex;align-items:center;gap:14px;' }, [trace, info, bar]);
  }
  function showHeld(state, token) {
    closeOverlay();
    var st = state && state.status;
    var main = el('div', { style: 'padding:20px 24px 16px;' });
    var card = el('div', { style: TK_CARD }, [
      el('div', { style: 'height:3px;background:linear-gradient(90deg,' + CY + ',' + OR + ');box-shadow:0 0 10px ' + CY + ';' }),
      el('div', { style: 'padding:12px 24px 0;font:11px/1 ui-monospace,Menlo,monospace;letter-spacing:.26em;color:' + CY + ';display:flex;justify-content:space-between;gap:8px;' }, [el('span', { text: 'TRQN · 登艦票' }), el('span', { text: 'BOARDING PASS' })]),
      main, stubFor(state, st)]);
    var box = el('div', { style: 'width:100%;max-width:440px;filter:drop-shadow(0 0 6px #19e3ff99) drop-shadow(0 0 22px #19e3ff44);' }, [card]);
    overlay = el('div', { id: 'helm-access-overlay', role: 'dialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;z-index:2147483000;background:radial-gradient(circle at 50% 35%,#0a2236ee,#02050a);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;' }, [box]);
    document.body.appendChild(overlay);
    var H = 'margin:6px 0 8px;font-size:22px;color:#fff;letter-spacing:.03em;text-shadow:0 0 12px #19e3ff88;';
    var msg = el('p', { role: 'status', style: 'margin:8px 0 0;color:#ffb48a;min-height:1.4em;font-size:14px;' });
    function logoutBtn(label) { return el('button', { style: TK_BTN2, onclick: function () { doLogout(token); }, text: label || '先看看' }); }
    if (st === 'PENDING') {
      main.appendChild(el('h2', { style: H, text: '登艦申請已送出 📡' }));
      main.appendChild(el('p', { style: 'margin:0 0 6px;', text: '登艦申請已傳給艦長，嗶嗶鳥正在掃描回覆中～ 艦長批准前，我們不會動你的任何資料。' }));
      if (state.display_name) main.appendChild(el('p', { style: 'color:' + CY + ';font-size:13px;margin:0 0 6px;', text: '你的代號：' + state.display_name }));
      var re = el('button', { style: TK_BTN, text: '查看批准狀態', onclick: async function () {
        re.disabled = true; msg.style.color = CY; msg.textContent = '嗶嗶鳥掃描中…';
        try { var s = await rpc('resolve_app_access', {}, token);
          if (s && s.effective_allowed) { msg.textContent = '艦門開啟！請重新登入登艦～'; setTimeout(function () { doLogout(token); }, 900); }
          else { showHeld(s, token); }
        } catch (e) { msg.style.color = '#ffb48a'; msg.textContent = '訊號不太穩，等一下再掃描一次～'; re.disabled = false; } } });
      main.appendChild(el('div', { style: 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;' }, [re, logoutBtn('先看看')]));
    } else if (st === 'REJECTED') {
      main.appendChild(el('h2', { style: H, text: state.access_disabled ? '艦門暫時關閉 🔒' : '還沒排上這班 🛰️' }));
      main.appendChild(el('p', { style: 'margin:0 0 6px;', text: state.access_disabled ? '艦門暫時關閉，你的資料都在艙內，艦長說可以再開。' : '這次還沒排上登艦名單，不是你的問題，下次再來～' }));
      if (state.review_note) main.appendChild(el('p', { style: 'background:#02060b;border:1px solid ' + CY + '55;border-radius:8px;padding:10px;margin:8px 0;', text: '艦長留言：' + state.review_note }));
      main.appendChild(el('div', { style: 'margin-top:12px;' }, [logoutBtn('先看看')]));
    } else {
      main.appendChild(el('h2', { style: H, text: '歡迎登艦 🚀' }));
      main.appendChild(el('p', { style: 'margin:0 0 10px;', text: '登艦前，艦長想先認識你。留個代號和任務就好～' }));
      if (state && state.email) main.appendChild(el('p', { style: 'color:' + CY + ';font-size:13px;margin:0 0 8px;word-break:break-all;', text: '登艦帳號：' + state.email }));
      var nm = el('input', { style: TK_INP, maxlength: '120', placeholder: '你的代號（怎麼稱呼你？）', 'aria-label': '你的代號' });
      var rs = el('textarea', { style: TK_INP + 'min-height:80px;resize:vertical;', maxlength: '2000', placeholder: '這趟想執行什麼任務？', 'aria-label': '這趟想執行什麼任務' });
      var go = el('button', { style: TK_BTN, text: '申請登艦', onclick: async function () {
        var n = nm.value.trim(), r = rs.value.trim();
        if (!n || !r) { msg.style.color = '#ffb48a'; msg.textContent = '兩格都留幾個字，艦長才認得你喔～'; return; }
        go.disabled = true; msg.style.color = CY; msg.textContent = '傳送中…';
        try { var s = await rpc('submit_app_access_request', { p_display_name: n, p_reason: r, p_idempotency_key: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : null }, token);
          showHeld(s && s.status ? s : { status: 'PENDING', display_name: n }, token);
        } catch (e) { msg.style.color = '#ffb48a'; msg.textContent = '訊號中斷了，等一下再申請一次～'; go.disabled = false; } } });
      main.appendChild(nm); main.appendChild(rs);
      main.appendChild(el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [go, logoutBtn('先看看')]));
    }
    main.appendChild(msg);
  }

  /* ---------- admin: 艦長大小事 full page ---------- */
  var win = null;
  var LOGOUT_ID = 'helm-captain-logout-action';
  var CSS_ID = 'helm-captain-css';
  function ensureCss() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style'); s.id = CSS_ID;
    s.textContent = [
      '#helm-captain-page{position:fixed;left:0;top:0;right:0;bottom:0;z-index:20;overflow:hidden;display:flex;flex-direction:column;color:#e6fbff;font:15px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;background:linear-gradient(rgba(25,227,255,.06) 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,rgba(25,227,255,.06) 1px,transparent 1px) 0 0/28px 28px,#04080e;}',
      '#helm-captain-page *{box-sizing:border-box;}',
      '.hc-top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid #19e3ff88;box-shadow:0 0 18px #19e3ff33;background:#03060bcc;}',
      '.hc-brand{font:12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.16em;color:#19e3ff;}',
      '.hc-title{flex:1;margin:0;font-size:20px;font-weight:700;color:#fff;text-shadow:0 0 10px #19e3ff99;}',
      '.hc-body{flex:1;min-height:0;display:flex;gap:18px;padding:18px;max-width:1100px;width:100%;margin:0 auto;}',
      '.hc-footer{flex:none;display:flex;justify-content:center;padding:10px 18px calc(10px + env(safe-area-inset-bottom, 0px));border-top:1px solid #19e3ff88;background:#03060bcc;}',
      '.hc-footer .hc-btn2{min-height:44px;}',
      '@media (max-width:980px){.hc-footer{padding-bottom:max(62px,calc(env(safe-area-inset-bottom, 0px) + 52px));}}',
      '.hc-nav{display:flex;flex-direction:column;gap:8px;min-width:140px;}',
      '.hc-main{flex:1;min-width:0;overflow:auto;padding-right:4px;}',
      '.hc-tab,.hc-btn2{border:1px solid #19e3ffaa;border-radius:999px;padding:8px 16px;font:inherit;cursor:pointer;background:transparent;color:#aef4ff;text-align:left;box-shadow:0 0 10px #19e3ff33;}',
      '.hc-tab[aria-current=true]{background:linear-gradient(90deg,#ff8a1f,#ffb15c);color:#1a0d00;border-color:transparent;font-weight:700;box-shadow:0 0 14px #ff8a1f88;}',
      '.hc-btn{border:0;border-radius:999px;padding:9px 18px;font:inherit;font-weight:700;cursor:pointer;background:linear-gradient(90deg,#ff8a1f,#ffb15c);color:#1a0d00;box-shadow:0 0 14px #ff8a1f88;}',
      '.hc-h{margin:0 0 6px;font-size:18px;color:#fff;}',
      '.hc-sub{margin:0 0 12px;color:#8fc9d6;}',
      '.hc-list{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));}',
      '.hc-card{position:relative;border:1px solid #19e3ffaa;border-radius:14px;padding:14px;background:#02060bd9;box-shadow:inset 0 0 22px #19e3ff1a,0 0 14px #19e3ff22;}',
      '.hc-card.pending{border-color:#ff8a1f;box-shadow:inset 0 0 22px #ff8a1f22,0 0 14px #ff8a1f44;}',
      '.hc-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline;}',
      '.hc-name{font-size:17px;font-weight:700;color:#fff;}',
      '.hc-real{font-size:13px;color:#8fc9d6;}',
      '.hc-mono{font:12px/1.5 ui-monospace,Menlo,monospace;letter-spacing:.08em;color:#19e3ff;word-break:break-all;}',
      '.hc-st{font:12px ui-monospace,Menlo,monospace;letter-spacing:.12em;}',
      '.hc-inp{width:100%;border:1px solid #19e3ff88;border-radius:8px;padding:8px 10px;font:inherit;background:#02060b;color:#e6fbff;box-shadow:inset 0 0 10px #19e3ff1a;margin:3px 0;}',
      '.hc-lab{display:block;font-size:12px;color:#8fc9d6;margin-top:8px;letter-spacing:.06em;}',
      '.hc-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}',
      '.hc-msg{min-height:1.5em;color:#8fc9d6;}',
      '.hc-err{color:#ff7a6b;}',
      '@media (max-width:760px){.hc-body{flex-direction:column;padding:12px;gap:10px;}.hc-nav{flex-direction:row;overflow-x:auto;min-width:0;padding-bottom:4px;flex:0 0 auto;}.hc-tab{white-space:nowrap;padding:7px 14px;}.hc-list{grid-template-columns:1fr;}.hc-title{font-size:17px;}.hc-brand{display:none;}}'
    ].join('\n');
    document.head.appendChild(s);
  }
  var posTimer = null;
  function placeWin() {
    if (!win) return;
    var m = document.querySelector('main.workspace') || document.querySelector('main');
    if (!m) return;
    var r = m.getBoundingClientRect();
    win.style.left = Math.max(0, r.left) + 'px'; win.style.top = Math.max(0, r.top) + 'px';
    win.style.right = 'auto'; win.style.bottom = 'auto';
    win.style.width = Math.max(0, Math.min(window.innerWidth - r.left, r.width)) + 'px';
    win.style.height = Math.max(0, window.innerHeight - r.top) + 'px';
  }
  function navClick(e) {
    if (!win) return;
    var t = e.target;
    if (t && t.closest && t.closest('aside.tf-nav, .tf-nav') && !t.closest('#helm-access-open')) closeWin();
  }
  function closeWin() { if (win && win.parentNode) win.parentNode.removeChild(win); win = null; document.removeEventListener('keydown', escClose); document.removeEventListener('click', navClick, true); window.removeEventListener('resize', placeWin); if (posTimer) { clearInterval(posTimer); posTimer = null; } }
  function escClose(e) { if (e.key === 'Escape') closeWin(); }
  function clickExisting(label) {
    closeWin();
    var bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = (bs[i].getAttribute('aria-label') || '') + ' ' + (bs[i].textContent || '');
      if (bs[i].id !== 'helm-access-open' && t.indexOf(label) !== -1) { bs[i].click(); return true; }
    }
    return false;
  }
  function openSettings(startTab) {
    closeWin(); ensureCss();
    var body = el('div', { class: 'hc-main' });
    var tabs = el('div', { class: 'hc-nav', role: 'tablist' });
    var logoutAction = document.getElementById(LOGOUT_ID);
    var footer = logoutAction && el('footer', { class: 'hc-footer' }, [
      el('button', { class: 'hc-btn2', type: 'button', text: logoutAction.textContent, onclick: function () {
        var action = document.getElementById(LOGOUT_ID);
        closeWin();
        if (action) action.click();
      } })
    ]);
    win = el('div', { id: 'helm-captain-page', role: 'main', 'aria-label': '艦長大小事' }, [
      el('div', { class: 'hc-top' }, [
        el('button', { class: 'hc-btn2', 'aria-label': '回到任務', text: '← 回到任務', onclick: closeWin }),
        el('h1', { class: 'hc-title', text: '艦長大小事' }),
        el('span', { class: 'hc-brand', text: 'TRQN · CAPTAIN DECK' })]),
      el('div', { class: 'hc-body' }, [tabs, body]), footer]);
    document.body.appendChild(win); placeWin();
    document.addEventListener('keydown', escClose); document.addEventListener('click', navClick, true); window.addEventListener('resize', placeWin); posTimer = setInterval(placeWin, 400);
    var sections = [['members', '艦員名單'], ['display', '顯示'], ['jira', 'Jira'], ['auto', '自動認領']];
    var visibleSections = sections.filter(function (s) { return s[0] === 'members'; });
    visibleSections.forEach(function (s) {
      tabs.appendChild(el('button', { 'data-tab': s[0], class: 'hc-tab', role: 'tab', text: s[1], onclick: function () { show(s[0]); } }));
    });
    function show(k) {
      Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute('aria-current', b.getAttribute('data-tab') === k ? 'true' : 'false'); });
      body.textContent = '';
      if (k === 'members') return renderMembers(body);
      var map = { display: ['顯示設定', '調整任務清單的顯示方式。', '顯示設定'], jira: ['Jira', '連線或修改 Jira。', 'Jira'], auto: ['自動認領', '自動認領待辦的設定。', '自動認領'] };
      var m = map[k];
      body.appendChild(el('h2', { class: 'hc-h', text: m[0] }));
      body.appendChild(el('p', { class: 'hc-sub', text: m[1] }));
      var note = el('p', { class: 'hc-msg hc-err' });
      body.appendChild(el('button', { class: 'hc-btn', text: '開啟' + m[0], onclick: function () { if (!clickExisting(m[2])) note.textContent = '請先回到任務頁面，再從這裡開啟。'; } }));
      body.appendChild(note);
    }
    show(visibleSections.some(function (s) { return s[0] === startTab; }) ? startTab : visibleSections[0][0]);
  }

  var nickMap = {};
  async function renderMembers(root) {
    root.appendChild(el('h2', { class: 'hc-h', text: '艦員名單' }));
    root.appendChild(el('p', { class: 'hc-sub', text: '新夥伴要先申請登艦，艦長在這裡發登艦許可後才能使用。每人的任務資料彼此分開，艦長看不到別人的任務。別稱只有艦長看得到。' }));
    var status = el('p', { role: 'status', class: 'hc-msg' });
    var list = el('div', { class: 'hc-list' });
    root.appendChild(el('div', { style: 'margin-bottom:8px;' }, [el('button', { class: 'hc-btn2', text: '重新整理', onclick: function () { load(); } })]));
    root.appendChild(status); root.appendChild(list);
    function setMsg(t, bad) { status.className = 'hc-msg' + (bad ? ' hc-err' : ''); status.textContent = t; }
    async function act(fn, okMsg) {
      setMsg('處理中…');
      try { await fn(); setMsg(okMsg); await load(true); }
      catch (e) { setMsg('未完成：' + (e.message || '請稍後再試'), true); }
    }
    async function load(keep) {
      if (keep !== true) setMsg('讀取中…');
      var rows;
      try { rows = await rpc('list_app_access_applications', {}); }
      catch (e) { setMsg(e.status === 403 || e.status === 401 ? '只有艦長可以進艦長大小事。' : '無法讀取名單，請稍後再試。', true); return; }
      try { var ns = await rpc('list_app_user_nicknames', {}); nickMap = {}; (ns || []).forEach(function (n) { nickMap[n.subject_user_id] = n.nickname; }); }
      catch (e) { nickMap = nickMap || {}; }
      if (keep !== true) setMsg('');
      list.textContent = '';
      rows.sort(function (a, b) { var o = { PENDING: 0, APPROVED: 2, REJECTED: 1 }; return (o[a.status] != null ? o[a.status] : 3) - (o[b.status] != null ? o[b.status] : 3); });
      updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length);
      if (!rows.length) list.appendChild(el('p', { text: '目前沒有成員。' }));
      rows.forEach(function (m) { list.appendChild(card(m)); });
    }
    function card(m) {
      var label = m.status === 'APPROVED' ? 'ONBOARD · 已登艦' : m.status === 'PENDING' ? 'SCANNING · 待艦長批准' : 'STANDBY · 未登艦／暫停';
      var color = m.status === 'APPROVED' ? '#4dffb0' : m.status === 'PENDING' ? '#ff8a1f' : '#ff7a6b';
      var real = m.display_name || m.email || '(未命名)';
      var nick = nickMap[m.applicant_user_id] || '';
      var nickIn = el('input', { class: 'hc-inp', maxlength: '40', placeholder: '幫這位成員取個別稱（只有艦長看得到）', value: nick, 'aria-label': '別稱' });
      var note = el('input', { class: 'hc-inp', maxlength: '1000', placeholder: '備註（只有艦長看得到）', value: m.review_note || '', 'aria-label': '備註' });
      var acts = el('div', { class: 'hc-acts' });
      var key = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()); };
      var shown = nick || real;
      if (m.status === 'PENDING') {
        acts.appendChild(el('button', { class: 'hc-btn', text: '發登艦許可', onclick: function () { if (confirm('發登艦許可給 ' + shown + '？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'approve', p_review_note: note.value || null, p_idempotency_key: key() }); }, '登艦許可已發出。'); } }));
        acts.appendChild(el('button', { class: 'hc-btn2', text: '先不登艦', onclick: function () { if (confirm('這次先不讓 ' + shown + ' 登艦？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'reject', p_review_note: note.value || null, p_idempotency_key: key() }); }, '已先不登艦。'); } }));
      } else if (!m.is_creator) {
        var on = m.status === 'APPROVED';
        acts.appendChild(el('button', { class: on ? 'hc-btn2' : 'hc-btn', text: on ? '暫停登艦' : '恢復登艦', onclick: function () { if (confirm((on ? '暫停 ' : '恢復 ') + shown + '？')) act(function () { return rpc('set_app_access_user_enabled', { p_applicant_user_id: m.applicant_user_id, p_enabled: !on, p_note: note.value || null, p_idempotency_key: key() }); }, on ? '已暫停。' : '已恢復。'); } }));
      }
      acts.appendChild(el('button', { class: 'hc-btn2', text: '儲存別稱', onclick: function () { act(function () { return rpc('set_app_user_nickname', { p_subject_user_id: m.applicant_user_id, p_nickname: nickIn.value.trim() }).catch(function (e) { if (e.status === 404) throw new Error('別稱功能尚未開通'); throw e; }); }, '別稱已儲存。'); } }));
      acts.appendChild(el('button', { class: 'hc-btn2', text: '儲存備註', onclick: function () { act(function () { return rpc('upsert_creator_user_note', { p_subject_user_id: m.applicant_user_id, p_note: note.value || '' }); }, '備註已儲存。'); } }));
      var hist = el('div', { class: 'hc-real', style: 'margin-top:6px;' });
      acts.appendChild(el('button', { class: 'hc-btn2', text: '紀錄', onclick: async function () {
        if (hist.textContent) { hist.textContent = ''; return; }
        try { var h = await rpc('get_app_access_application_history', { p_application_id: m.application_id });
          var names = { application_submitted: '送出申請', application_approved: '發登艦許可', application_rejected: '先不登艦', access_disabled: '暫停', access_enabled: '恢復', approved_bootstrap: '初始艦員' };
          hist.textContent = (h || []).map(function (e) { return fmt(e.created_at) + ' ' + (names[e.event_type] || e.event_type) + (e.review_note ? '（' + e.review_note + '）' : ''); }).join('；') || '沒有紀錄';
        } catch (e) { hist.textContent = '無法讀取紀錄'; } } }));
      return el('article', { class: 'hc-card' + (m.status === 'PENDING' ? ' pending' : '') }, [
        el('div', { class: 'hc-row' }, [
          el('span', { class: 'hc-name', text: shown + (m.is_creator ? '（艦長）' : '') }),
          el('span', { class: 'hc-st', style: 'color:' + color + ';', text: label })]),
        nick ? el('div', { class: 'hc-real', text: '本名／登記名：' + real }) : null,
        el('div', { class: 'hc-mono', text: m.email || '' }),
        m.reason ? el('div', { style: 'margin-top:6px;', text: '申請原因：' + m.reason }) : null,
        m.submitted_at ? el('div', { class: 'hc-real', text: '申請時間：' + fmt(m.submitted_at) }) : null,
        el('label', { class: 'hc-lab', text: '別稱' }), nickIn,
        el('label', { class: 'hc-lab', text: '備註' }), note, acts, hist]);
    }
    load();
  }

  /* ---------- captain entry in the sidebar ---------- */
  var badge = null;
  function updateBadge(n) { if (badge) { badge.textContent = n ? String(n) : ''; badge.style.display = n ? 'inline-block' : 'none'; } }
  function openCaptain() {
    if (!isAdmin) return;
    var toggle = document.querySelector('button.tf-nav-toggle[aria-expanded="true"]');
    if (toggle && matchMedia('(max-width: 980px)').matches) toggle.click();
    openSettings('members');
  }
  function ensureEntry() {
    var present = document.getElementById('helm-access-open');
    applyAdminOnly();
    var logoutAction = document.getElementById(LOGOUT_ID);
    if (logoutAction) logoutAction.style.display = isAdmin ? 'none' : '';
    if (!isAdmin) {
      if (present) present.remove();
      badge = null;
      return;
    }
    var foot = document.querySelector('.helm-nav-footer');
    if (!foot || (present && present.parentNode === foot)) return;
    if (present) present.remove();
    badge = el('span', { style: 'display:none;margin-left:8px;background:#b3261e;color:#fff;border-radius:10px;padding:0 7px;font-size:12px;' });
    var b = el('button', { id: 'helm-access-open', onclick: openCaptain }, ['⚙　艦長大小事', badge]);
    foot.insertBefore(b, foot.children[1] || null);
    rpc('list_app_access_applications', {}).then(function (rows) { updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length); }).catch(function () {});
  }
  function ensureLoginHint() {
    var m = document.querySelector('main.helm-auth-brand');
    if (!m || m.querySelector('#helm-access-hint')) return;
    var p = m.querySelector('.helm-auth-status');
    m.insertBefore(el('p', { id: 'helm-access-hint', style: 'max-width:320px;margin:10px auto;text-align:center;font-size:13px;opacity:.8;', text: '第一次來？用 Google 登入後申請登艦，艦長會幫你開艙門～' }), p);
  }
  var ADMIN_ONLY = ['修復 Google 日曆同步登入', '管理者已批准的故障復原', '驗證目前工作台登入'];
  function applyAdminOnly() {
    var foot = document.querySelector('.helm-nav-footer');
    if (!foot) return;
    var bs = foot.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = (bs[i].textContent || '').trim();
      if (ADMIN_ONLY.indexOf(t) !== -1) bs[i].style.display = 'none';
    }
  }
  new MutationObserver(function () { ensureEntry(); ensureLoginHint(); applyAdminOnly(); }).observe(document.documentElement, { childList: true, subtree: true });

  async function checkAdmin(token) {
    try { var c = await rpc('resolve_creator_capability', {}, token); isAdmin = !!(c && c.is_creator); } catch (e) { isAdmin = false; }
    ensureEntry();
  }

  /* ---------- fetch gate ---------- */
  window.fetch = async function (input, init) {
    var u = reqUrl(input);
    if (isSb(u)) {
      var b = bearer(init); if (b) lastToken = b;
      if (u.indexOf('/auth/v1/logout') !== -1) { isAdmin = false; closeWin(); ensureEntry(); }
      if (u.indexOf('/rest/v1/rpc/helm_provision_personal_workspace_v1') !== -1 && !mode) {
        var tok = b || lastToken;
        if (tok) {
          var s = null;
          try { s = await rpc('resolve_app_access', {}, tok); } catch (e) { s = null; }
          if (s && s.effective_allowed === false && s.status !== 'UNAUTHENTICATED') {
            showHeld(s, tok);
            return new Response('{"message":"access held"}', { status: 403, headers: { 'Content-Type': 'application/json' } });
          }
          closeOverlay();
          checkAdmin(tok);
        }
      }
    }
    return realFetch(input, init);
  };

  /* ---------- test mode ---------- */
  if (mode) {
    window.addEventListener('DOMContentLoaded', function () {
      if (mode === 'ADMIN') { isAdmin = true; lastToken = 'mock'; var t = setInterval(function () { ensureEntry(); if (document.getElementById('helm-access-open')) clearInterval(t); }, 300); if (!document.querySelector('.helm-nav-footer')) { var fl = el('button', { id: 'helm-access-open', style: 'position:fixed;left:12px;bottom:12px;z-index:2147481000;' + BTN, onclick: openCaptain }, ['⚙　艦長大小事（測試）']); document.body.appendChild(fl); } }
      else if (mode === 'MEMBER') { /* normal non-admin member view */ }
      else showHeld({ status: mockState.status, email: 'zz-test@example.test', review_note: '測試用留言', access_disabled: mode === 'DISABLED' }, 'mock');
    });
  }
})();
