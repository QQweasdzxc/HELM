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
  // Same 20-point monochrome outline icons for the sidebar and feature switches.
  var ICON_PATHS = {
    board: 'M4 3.5h12a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 15V5A1.5 1.5 0 0 1 4 3.5ZM7.5 3.5v13m5-13v13',
    log: 'M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V6A1.5 1.5 0 0 1 4 4.5ZM6.5 2.5v4m7-4v4M3 8.5h14M7 12h1m4 0h1m-6 2.5h1m4 0h1',
    vendors: 'M10 2.75v11m0-10.5L4 10.5h6m2-5 4.25 5H12M2.75 13.75h14.5l-2.5 3.5h-9.5Z',
    investment: 'M3.25 3.75v12.5h13.5M6 12l3.25-3.25 2.75 1.5 4.5-4.5m-3.5 0h3.5v3.5',
    skyeye: 'M10 2.75l6.75 3.6v7.3L10 17.25l-6.75-3.6v-7.3ZM3.25 6.35 10 10l6.75-3.65M10 10v7.25m-3.3-13 6.7 3.75',
    shortcuts: 'M7.25 10.75h5.5m-5.25 2.75H6a3 3 0 0 1 0-6h2.5m3 0H14a3 3 0 1 1 0 6h-1.5',
    projects: 'M3.25 5.25h5l1.5 1.75h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H3.25a1 1 0 0 1-1-1V6.25a1 1 0 0 1 1-1Z',
    directory: 'M10 6.5v10m-3-7h6m-10 2 1.75 2m12.25-2-1.75 2M4.75 13.5c1 2 2.75 3 5.25 3s4.25-1 5.25-3M10 3a1.75 1.75 0 1 0 0 3.5A1.75 1.75 0 0 0 10 3Z',
    settings: 'M4 5.5h12m-12 4.5h12m-12 4.5h12M7 3.75v3.5m6 1v3.5m-5 1v3.5',
    captain: 'M10 2.5 16.5 5v4.5c0 3.75-2.5 6-6.5 8-4-2-6.5-4.25-6.5-8V5Zm-2 7.75 1.5 1.5 3-3',
    refresh: 'M16 8.25A6.25 6.25 0 1 0 15.65 13m.35-8.75v4.25h-4.25',
    finance: 'M10 3.25v13.5m3.5-10.75H8.25a2 2 0 1 0 0 4h3.5a2 2 0 1 1 0 4H6.5',
    account: 'M10 3.25a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-5.75 13.5a5.75 4.75 0 0 1 11.5 0',
    logout: 'M9 3.75H5a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h4m1.5-6.25h6.25m-2.5-2.5 2.5 2.5-2.5 2.5'
  };
  window.__helmRenderLineIcon = function (key) {
    var d = ICON_PATHS[key];
    if (!d) return null;
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    [['viewBox','0 0 20 20'],['width','16'],['height','16'],['aria-hidden','true'],['focusable','false']].forEach(function (p) { svg.setAttribute(p[0], p[1]); });
    [['d',d],['fill','none'],['stroke','currentColor'],['stroke-width','1.55'],['stroke-linejoin','round'],['stroke-linecap','round']].forEach(function (p) { path.setAttribute(p[0], p[1]); });
    svg.appendChild(path);
    return svg;
  };
  var mockCatalog = [
    { feature_id: 'board', label: '\u4efb\u52d9\u770b\u677f', icon: 'board' },
    { feature_id: 'worklog', label: '\u822a\u884c\u65e5\u8a8c', icon: 'log' },
    { feature_id: 'vendors', label: '千帆名錄', icon: 'vendors' },
    { feature_id: 'investment', label: '\u6d77\u9580\u671b\u6f6e', icon: 'investment' },
    { feature_id: 'skyeye', label: '\u5929\u773c\u9451\u5eab', icon: 'skyeye' },
    { feature_id: 'shortcuts', label: '捷徑', icon: 'shortcuts' },
    { feature_id: 'projects', label: '專案', icon: 'projects' },
    { feature_id: 'directory', label: '同舟名錄', icon: 'directory' }
  ];
  var mockSwitches = {};
  function mockSeedSwitches() {
    mockSwitches = {};
    mockMembers.forEach(function (m) {
      if (m.status !== 'APPROVED') return;
      mockSwitches[m.applicant_user_id] = {};
      // Fresh approved fixtures have no switch rows.
    });
    if (mockSwitches.u2) mockSwitches.u2.vendors = { enabled: false, revision: 3 };
  }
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
  if (mode === 'ADMIN' || mode === 'MEMBER') mockSeedSwitches();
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
        if (name === 'helm_feature_admin_read_v1') {
          if (mode !== 'ADMIN') { var fe = new Error('access denied'); fe.status = 403; return rej(fe); }
          var rows = [];
          Object.keys(mockSwitches).forEach(function (uid) {
            Object.keys(mockSwitches[uid]).forEach(function (fid) { rows.push({ user_id: uid, feature_id: fid, enabled: mockSwitches[uid][fid].enabled, revision: mockSwitches[uid][fid].revision }); });
          });
          return res({ catalog: mockCatalog, members: rows, approved_default_enabled:true });
        }
        if (name === 'helm_member_worklog_v1') {
          mockWorklog = mockWorklog || {};
          var mu = 'u2', list = (mockWorklog[mu] = mockWorklog[mu] || []);
          if (body.p_action === 'month') return res({ month: body.p_month, entries: list.filter(function (x) { return x.status !== 'deleted' && String(x.work_date).slice(0, 7) === String(body.p_month).slice(0, 7); }).map(function (x) { return x; }) });
          if (body.p_action === 'create') { var ne = { id: body.p_entry, user_uuid: mu, title: body.p_title, note: body.p_note || '', work_date: body.p_started_at.slice(0, 10), started_at: body.p_started_at, ended_at: body.p_started_at, hours: body.p_minutes / 60, updated_at: new Date().toISOString(), status: 'completed' }; list.push(ne); return res(ne); }
          var cur = list.find(function (x) { return x.id === body.p_entry && x.user_uuid === mu && x.status !== 'deleted'; });
          if (!cur || cur.updated_at !== body.p_expected) { var ce2 = new Error('entry unavailable or changed'); ce2.status = 400; return rej(ce2); }
          if (body.p_action === 'update') { cur.started_at = body.p_started_at; cur.ended_at = body.p_started_at; cur.hours = body.p_minutes / 60; cur.title = body.p_title; cur.note = body.p_note || ''; cur.updated_at = new Date().toISOString(); return res(cur); }
          if (body.p_action === 'remove') { cur.status = 'deleted'; cur.updated_at = new Date().toISOString(); return res(cur); }
          return rej(new Error('invalid operation'));
        }
        if (name === 'helm_feature_my_switches_v1') {
          var myu = mockSwitches.u2 || {};
          return res(mockCatalog.map(function (f) { var cur = myu[f.feature_id]; return { feature_id: f.feature_id, label: f.label, icon: f.icon, enabled: cur ? cur.enabled === true : true, revision: cur ? cur.revision : 0 }; }));
        }
        if (name === 'helm_feature_admin_set_v1') {
          if (mode !== 'ADMIN') { var fe2 = new Error('access denied'); fe2.status = 403; return rej(fe2); }
          var us = mockSwitches[body.p_user_id] || (mockSwitches[body.p_user_id] = {});
          var cur = us[body.p_feature_id];
          if (!cur && body.p_revision === 0) cur = us[body.p_feature_id] = { enabled: false, revision: 0 };
          if (!cur || cur.revision !== body.p_revision) { var ce = new Error('revision conflict or unknown member feature'); ce.status = 409; return rej(ce); }
          cur.enabled = !!body.p_enabled; cur.revision += 1;
          return res({ ok: true });
        }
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
      '/* TQ-93 interaction styling only. All colors are named web roles, not stock Apple system colors. */\n#helm-captain-page.hc-settings {--bg:#f2f4f8;--surface:#fff;--label:#171b25;--muted:#4b566a;--line:#d6dbe3;--accent:#165eab;--on:#16643f;--off:#535d6c;--error:#a02636;background:var(--bg);color:var(--label);font-family:-apple-system,BlinkMacSystemFont,"PingFang TC",system-ui,sans-serif;}\n#helm-captain-page.hc-settings .hc-card {background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:none;padding:clamp(12px,2vw,18px);color:var(--label);}\n#helm-captain-page.hc-settings .hc-name,#helm-captain-page.hc-settings .hc-h {color:var(--label);}\n#helm-captain-page.hc-settings .hc-lab,#helm-captain-page.hc-settings .hc-real,#helm-captain-page.hc-settings .hc-mono,#helm-captain-page.hc-settings .hc-sub {color:var(--muted);}\n#helm-captain-page.hc-settings .hc-st {color:var(--muted)!important;}\n#helm-captain-page.hc-settings .hc-inp {background:var(--surface);color:var(--label);border:1px solid var(--line);}\n#helm-captain-page.hc-settings .hc-btn2 {border:1px solid var(--line);box-shadow:none;background:var(--surface);color:var(--accent);min-height:44px;}\n#helm-captain-page.hc-settings .hc-btn2:hover {background:var(--bg);}\n#helm-captain-page.hc-settings .hc-msg {color:var(--muted);}\n#helm-captain-page.hc-settings .hc-err,#helm-captain-page.hc-settings .hc-membership .hc-btn2 {color:var(--error);}\n#helm-captain-page .hc-apple-feat-title {color:var(--label);font-size:1.15rem;line-height:1.3;letter-spacing:0;margin:0;font-weight:700;}\n#helm-captain-page .hc-apple-feat-note {color:var(--muted);font-size:.875rem;line-height:1.45;margin:5px 0 12px;}\n#helm-captain-page .hc-feats {margin-top:18px;}\n#helm-captain-page .hc-feat-list {display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:10px;margin-top:10px;}\n#helm-captain-page .hc-feat-row {display:grid;grid-template-columns:auto minmax(0,1fr) 48px;align-items:center;gap:8px;min-height:64px;padding:10px 12px;color:var(--label);border:1px solid var(--line);border-radius:14px;background:var(--surface);}\n\n#helm-captain-page .hc-feat-icon {display:grid;place-items:center;width:1.8rem;height:1.8rem;border-radius:7px;background:var(--bg);color:var(--accent);font-size:.95rem;font-weight:650;}\n#helm-captain-page .hc-feat-name {display:block;color:var(--label);font-size:1rem;font-weight:600;line-height:1.25;overflow-wrap:anywhere;}\n#helm-captain-page .hc-feat-state {display:block;color:var(--muted);font-size:.8125rem;line-height:1.3;margin-top:2px;}\n#helm-captain-page .hc-feat-state[data-state=error] {color:var(--error);}\n#helm-captain-page .hc-toggle {position:relative;display:grid;place-items:center;width:48px;height:44px;border:0;border-radius:12px;padding:0;background:none;cursor:pointer;}\n#helm-captain-page .hc-toggle-track {position:relative;display:block;width:43px;height:25px;border-radius:999px;background:var(--off);}\n#helm-captain-page .hc-toggle-track::after {content:"";position:absolute;inset:3px auto auto 3px;width:19px;height:19px;border-radius:100%;background:#fff;}\n#helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track {background:var(--on);}\n#helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track::after {inset-inline-start:21px;}\n#helm-captain-page .hc-toggle[aria-disabled=true] {cursor:wait;}\n#helm-captain-page .hc-toggle:focus-visible {outline:2px solid var(--accent);outline-offset:1px;}\n#helm-captain-page .hc-membership {border-top:1px solid var(--line);margin-top:18px;padding-top:12px;}\n#helm-captain-page .hc-membership .hc-lab {margin-bottom:5px;}\n#helm-captain-page .hc-toggle:hover:not([aria-disabled=true]) {background:var(--bg);}\n@media (prefers-color-scheme:dark) {#helm-captain-page.hc-settings{--bg:#161a22;--surface:#232833;--label:#f2f4f8;--muted:#bec8d8;--line:#4b5565;--accent:#9ccaff;--on:#0e6943;--off:#596579;--error:#ffb0af;}}\n@media (prefers-contrast:more) {#helm-captain-page .hc-feat-list {border-width:2px;} #helm-captain-page .hc-toggle-track {outline:1px solid var(--label);}}\n@media (forced-colors:active) {#helm-captain-page .hc-toggle-track {outline:1px solid ButtonText;} #helm-captain-page .hc-toggle-track::after{background:ButtonText;} #helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track {outline-width:2px;}}\n',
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
    win = el('div', { id: 'helm-captain-page', class: 'hc-settings', role: 'main', 'aria-label': '艦長大小事' }, [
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
    var featCatalog = [];
    var featByUser = {};
    var featuresError = false, approvedDefaultOn = false;
    var featureSaving = false;
    async function loadFeatures() {
      try {
        var fs = await rpc('helm_feature_admin_read_v1', {});
        if (!fs || !Array.isArray(fs.catalog) || !Array.isArray(fs.members)) throw new Error('Feature response invalid');
        featCatalog = fs.catalog;
        approvedDefaultOn = fs.approved_default_enabled === true;
        featByUser = {};
        featuresError = false;
        (fs.members || []).forEach(function (r) { (featByUser[r.user_id] = featByUser[r.user_id] || {})[r.feature_id] = { enabled: !!r.enabled, revision: r.revision }; });
      } catch (e) { featCatalog = []; featByUser = {}; featuresError = true; approvedDefaultOn = false; }
    }
    async function load(keep) {
      if (keep !== true) setMsg('讀取中…');
      var rows;
      try { rows = await rpc('list_app_access_applications', {}); }
      catch (e) { setMsg(e.status === 403 || e.status === 401 ? '只有艦長可以進艦長大小事。' : '無法讀取名單，請稍後再試。', true); return; }
      await loadFeatures();
      try { var ns = await rpc('list_app_user_nicknames', {}); nickMap = {}; (ns || []).forEach(function (n) { nickMap[n.subject_user_id] = n.nickname; }); }
      catch (e) { nickMap = nickMap || {}; }
      if (keep !== true) setMsg('');
      list.textContent = '';
      rows.sort(function (a, b) { var o = { PENDING: 0, APPROVED: 2, REJECTED: 1 }; return (o[a.status] != null ? o[a.status] : 3) - (o[b.status] != null ? o[b.status] : 3); });
      updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length);
      if (!rows.length) list.appendChild(el('p', { text: '目前沒有成員。' }));
      if (featuresError) list.appendChild(el('p', { class: 'hc-err', text: '暫時無法讀取各功能開關，未更動設定。' }));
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
      var membership = null;
      var key = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()); };
      var shown = nick || real;
      if (m.status === 'PENDING') {
        acts.appendChild(el('button', { class: 'hc-btn', text: '發登艦許可', onclick: function () { if (confirm('發登艦許可給 ' + shown + '？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'approve', p_review_note: note.value || null, p_idempotency_key: key() }); }, '登艦許可已發出。'); } }));
        acts.appendChild(el('button', { class: 'hc-btn2', text: '先不登艦', onclick: function () { if (confirm('這次先不讓 ' + shown + ' 登艦？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'reject', p_review_note: note.value || null, p_idempotency_key: key() }); }, '已先不登艦。'); } }));
      } else if (!m.is_creator) {
        var on = m.status === 'APPROVED';
        membership = el('section', { class:'hc-membership' });
        membership.appendChild(el('div', { class:'hc-lab',text:'登艦管理' }));
        membership.appendChild(el('button', { class: on ? 'hc-btn2' : 'hc-btn', text: on ? '暫停登艦' : '恢復登艦', onclick: function () { if (confirm((on ? '暫停 ' : '恢復 ') + shown + '？')) act(function () { return rpc('set_app_access_user_enabled', { p_applicant_user_id: m.applicant_user_id, p_enabled: !on, p_note: note.value || null, p_idempotency_key: key() }); }, on ? '已暫停。' : '已恢復。'); } }));
      }
      acts.appendChild(el('button', { class: 'hc-btn2', text: '儲存別稱', onclick: function () { act(function () { return rpc('set_app_user_nickname', { p_subject_user_id: m.applicant_user_id, p_nickname: nickIn.value.trim() }).catch(function (e) { if (e.status === 404) throw new Error('別稱功能尚未開通'); throw e; }); }, '別稱已儲存。'); } }));
      acts.appendChild(el('button', { class: 'hc-btn2', text: '儲存備註', onclick: function () { act(function () { return rpc('upsert_creator_user_note', { p_subject_user_id: m.applicant_user_id, p_note: note.value || '' }); }, '備註已儲存。'); } }));
      var featBox = null;
      if (m.status === 'APPROVED' && m.effective_allowed === true && featCatalog.length) {
        featBox = el('section', { class: 'hc-feats', 'aria-label':'各功能開關' });
        featBox.appendChild(el('h3', { class: 'hc-apple-feat-title', text: '各功能開關' }));
        featBox.appendChild(el('p', { class: 'hc-apple-feat-note', text: '直接調整這位艦員的功能開關，不中斷登入。' }));
        var featList = el('div', { class: 'hc-feat-list' });
        featCatalog.forEach(function (f) {
          var st = (featByUser[m.applicant_user_id] || {})[f.feature_id] || { enabled: typeof f.default_enabled === 'boolean' ? f.default_enabled : approvedDefaultOn, revision: 0 };
          var rowEl = el('div', { class: 'hc-feat-row', 'data-feature-control':m.applicant_user_id + ':' + f.feature_id });
          var iconSlot = el('span', { class: 'hc-feat-icon', 'aria-hidden':'true' });
          var lineIcon = window.__helmRenderLineIcon(f.icon);
          if (lineIcon) iconSlot.appendChild(lineIcon);
          rowEl.appendChild(iconSlot);
          var state = el('span', { class: 'hc-feat-state', 'aria-live':'polite', text: st.enabled ? (st.revision === 0 ? '預設開啟' : '已開啟') : '已關閉' });
          rowEl.appendChild(el('div', {}, [el('span', { class: 'hc-feat-name', text: f.label }), state]));
          function currentRow(){ return [].find.call(root.querySelectorAll('[data-feature-control]'), function(e){return e.dataset.featureControl === rowEl.dataset.featureControl;}); }
          function updateBusy(busy){ root.querySelectorAll('.hc-toggle').forEach(function(e){e.setAttribute('aria-disabled',String(busy));});var row=currentRow();if(row)row.setAttribute('aria-busy',String(busy)); }
          function rowFeedback(message,isError){var row=currentRow();var e=row && row.querySelector('.hc-feat-state');if(!e)return;e.textContent=message;if(isError){e.dataset.state='error';var toggle=row.querySelector('.hc-toggle');if(toggle)e.textContent=(toggle.getAttribute('aria-checked')==='true' ? '已開啟' : '已關閉')+' · '+message;}}
          var toggle = el('button', { type:'button', role:'switch', class:'hc-toggle', 'aria-label':shown + ' 的' + f.label, 'aria-checked':String(st.enabled), onclick: async function () {
            var restoreFocus = document.activeElement === toggle;
            if (featureSaving) return;
            var next = !st.enabled;
            if (!confirm((next ? '開啟 ' : '關閉 ') + shown + ' 的「' + f.label + '」？')) return;
            featureSaving = true;
            updateBusy(true);
            state.textContent = '儲存中…';
            setMsg('正在更新並核對開關…');
            try {
              await rpc('helm_feature_admin_set_v1', { p_user_id: m.applicant_user_id, p_feature_id: f.feature_id, p_enabled: next, p_revision: st.revision });
              await load(true);
              var current = (featByUser[m.applicant_user_id] || {})[f.feature_id];
              if (featuresError || !current || current.enabled !== next || current.revision !== st.revision + 1) {
                setMsg('未能核實開關結果，請重新整理確認，不要重複送出。', true);
                rowFeedback('未能確認，請重新整理', true);
              } else {
                setMsg('已更新並核對「' + f.label + '」開關。');
                rowFeedback(next ? '已開啟' : '已關閉');
                window.dispatchEvent(new CustomEvent('helm-feature-switch-changed'));
              }
            } catch (e) {
              await load(true);
              setMsg(e.status === 403 ? '沒有調整此開關的權限。' : '開關未確認，請確認讀回的狀態。', true);
              rowFeedback('未儲存，請重試', true);
            } finally { featureSaving = false; updateBusy(false); var nextRow = currentRow(); if (restoreFocus && nextRow) nextRow.querySelector('button').focus({preventScroll:true}); }
          } }, [el('span',{class:'hc-toggle-track','aria-hidden':'true'})]);
          rowEl.appendChild(toggle);
          featList.appendChild(rowEl);
        });
        featBox.appendChild(featList);
      }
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
        el('label', { class: 'hc-lab', text: '備註' }), note, acts, featBox, membership, hist]);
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
  /* ---------- member feature gate (reads the same central switches; hide-only, server still enforces) ---------- */
  var FEATURE_NAV = { '\u25a4': 'board', '\u25a6': 'worklog', '\u25a9': 'vendors', '⛵': 'vendors', '\u25c8': 'investment', '\u29c9': 'shortcuts', '\u2693': 'directory' };
  var featureGateRows = null, featureGateEpoch = 0;
  var strictFeatureToken = null, strictFeatureNames = {};
  function notifyStrictFeatures() { window.dispatchEvent(new CustomEvent('helm-explicit-feature-gate')); }
  function dirEnsureNav() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-directory-nav');
    if (!btn) {
      btn = el('button', { id: 'helm-directory-nav', class: 'helm-fn', type: 'button', text: '\u2693\u3000同舟名錄' });
      btn.addEventListener('click', function (e) {
        if (featureGateRows && featureGateRows.directory === false) return;
        e.preventDefault(); e.stopPropagation();
        dirOpen();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
  }
  function applyFeatureGate() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    dirEnsureNav();
    var bs = aside.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].id === 'helm-access-open') continue;
      var t = (bs[i].textContent || '').trim();
      var f = FEATURE_NAV[t.charAt(0)];
      if (!f) continue;
      bs[i].style.display = (featureGateRows && featureGateRows[f] === false) ? 'none' : '';
    }
    var pg = aside.querySelector('.helm-projects');
    if (pg) pg.style.display = (featureGateRows && featureGateRows.projects === false) ? 'none' : '';
  }
  function refreshFeatureGate(token) {
    var turn = ++featureGateEpoch;
    rpc('helm_feature_my_switches_v1', {}, token).then(function (rows) {
      if (turn !== featureGateEpoch) return;
      if (!Array.isArray(rows)) { featureGateRows = null; strictFeatureToken = null; strictFeatureNames = {}; applyFeatureGate(); notifyStrictFeatures(); return; }
      var m = {}, names = {};
      rows.forEach(function (r) { if (r && typeof r.feature_id === 'string') { m[r.feature_id] = r.enabled === true; if (typeof r.label === 'string') names[r.feature_id] = r.label; } });
      featureGateRows = m;
      strictFeatureToken = !mode && token && token === lastToken ? token : null;
      strictFeatureNames = strictFeatureToken ? names : {};
      applyFeatureGate();
      notifyStrictFeatures();
    }).catch(function () { if (turn === featureGateEpoch) { featureGateRows = null; strictFeatureToken = null; strictFeatureNames = {}; applyFeatureGate(); notifyStrictFeatures(); } });
  }
  window.__helmAccessIsAdmin = function () { return !!isAdmin; };
  // Opt-in features require an explicit positive row from this authenticated session.
  window.__helmExplicitFeatureOn = function (f) { return !!(!mode && strictFeatureToken && strictFeatureToken === lastToken && featureGateRows && featureGateRows[f] === true); };
  window.__helmExplicitFeatureLabel = function (f) { return window.__helmExplicitFeatureOn(f) ? (strictFeatureNames[f] || null) : null; };
  window.addEventListener('helm-feature-switch-changed', function () { if (!mode && lastToken) refreshFeatureGate(lastToken); });
  window.__helmMyFeatureEnabled = function (f) {
    if (featureGateRows) return Promise.resolve(featureGateRows[f] !== false);
    if (!lastToken) return Promise.resolve(null);
    return rpc('helm_feature_my_switches_v1', {}, lastToken).then(function (rows) {
      if (!Array.isArray(rows)) return null;
      var m = null;
      rows.forEach(function (r) { if (r && r.feature_id === f) m = r.enabled === true; });
      return m;
    }).catch(function () { return null; });
  };
  /* member worklog: members use the native 航行日誌 page; per-identity RPCs serve their own hours */
  var mockWorklog = null;
  /* ---------- shared directory (同舟名錄): one page for all approved members; captain manages via import ---------- */
  var dirRoot = null, dirStyleEl = null, dirNavBtn = null;
  var dirState = { entries: null, status: '', sourceDate: '' };
  var dirSearchOpen = false, dirSearchQuery = '';
  function dirEnsureStyle() {
    if (dirStyleEl && dirStyleEl.isConnected) return;
    dirStyleEl = document.createElement('style');
    dirStyleEl.id = 'helm-directory-css';
    dirStyleEl.textContent =
      'html.helm-directory-open section.tf-board:not(#helm-directory){display:none !important;}' +
      '#helm-directory{display:none;}' +
      'html.helm-directory-open #helm-directory{display:block;}' +
      '#helm-directory .dir-msg{color:var(--text-secondary,#5d5d5f);min-height:20px;margin:8px 0;}' +
      '#helm-directory .dir-msg:empty{display:none;}' +
      '#helm-directory .dir-heading{display:grid;grid-template-columns:auto minmax(0,1fr) 44px;align-items:center;column-gap:8px;margin:0 0 12px;}' +
      '#helm-directory .dir-heading h1{grid-area:1/1;margin:0;white-space:nowrap;}' +
      '#helm-directory .dir-search{grid-area:1/2;justify-self:end;width:100%;min-width:0;max-width:260px;margin:0;}' +
      '#helm-directory .dir-search-toggle{grid-area:1/3;}' +
      '#helm-directory .dir-search[hidden]{display:none;}' +
      '#helm-directory .dir-search input{box-sizing:border-box;display:block;width:100%;max-width:none;min-height:44px;padding:8px 14px;font-size:16px;border:1px solid var(--border,#e1e1e1);border-radius:12px;background:var(--surface-muted,#f3f3f4);color:inherit;}' +
      '#helm-directory .dir-footer{display:flex;justify-content:flex-end;margin-top:12px;}' +
      '@media (max-width:680px), (hover:none) and (pointer:coarse) and (max-width:950px){#helm-directory .dir-footer{display:none;}}' +
      '#helm-directory .dir-meta{display:flex;flex-direction:column;align-items:center;gap:3px;}' +
      '#helm-directory .dir-date.dir-note{margin:0;font-size:12px;line-height:1.25;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
      '#helm-directory .dir-table{width:100%;border-collapse:separate;border-spacing:0;background:var(--surface,#fff);border:1px solid var(--border,#e1e1e1);border-radius:14px;overflow:hidden;}' +
      '#helm-directory .dir-table th{background:var(--surface-muted,#f3f3f4);color:var(--text-primary,#1b1b1b);font-weight:600;padding:12px 14px;text-align:left;border-bottom:1px solid var(--border,#e1e1e1);}' +
      '#helm-directory .dir-table td{padding:12px 14px;text-align:left;border-bottom:1px solid var(--border,#e1e1e1);}' +
      '#helm-directory .dir-table tr:last-child td{border-bottom:none;}' +
      '#helm-directory .dir-table tr:nth-child(even) td{background:var(--surface-muted,#f3f3f4);}' +
      '#helm-directory .dir-list{display:none;list-style:none;padding:0;margin:0;}' +
      '#helm-directory .dir-import{position:relative;flex:none;}' +
      '#helm-directory .dir-search-toggle,#helm-directory .dir-import button{display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid var(--border,#d2d2d7);border-radius:10px;background:var(--surface-muted,#f5f5f7);color:var(--text-primary,#1d1d1f);touch-action:manipulation;flex:0 0 44px;cursor:pointer;}' +
      '#helm-directory .dir-search-toggle:focus-visible,#helm-directory .dir-import button:focus-visible{outline:2px solid currentColor;outline-offset:2px;}' +
      '@media (max-width:680px){' +
      '#helm-directory{overflow:auto;min-width:0;background:var(--bg,#f5f5f7);}' +
      '#helm-directory .hw-page{box-sizing:border-box;width:100%;min-width:0;padding:16px 16px max(24px,env(safe-area-inset-bottom));}' +
      '#helm-directory .dir-search{width:calc(100% - 12px);max-width:160px;}' +
      '#helm-directory .dir-heading h1{font-size:clamp(20px,6.5vw,28px);line-height:1.2;}' +
      '#helm-directory .dir-search input{padding-inline:8px;}' +
      '#helm-directory .dir-table{display:none;}' +
      '#helm-directory .dir-list{display:grid;gap:12px;}' +
      '#helm-directory .dir-person{box-sizing:border-box;min-width:0;padding:14px 16px;border:1px solid var(--border,#e1e1e1);border-radius:16px;background:var(--surface,#fff);color:var(--text-primary,#1d1d1f);}' +
      '#helm-directory .dir-name-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0;}' +
      '#helm-directory .dir-name-left{display:flex;align-items:baseline;gap:6px;min-width:0;}' +
      '#helm-directory .dir-person h2{min-width:0;flex:none;max-width:100%;margin:0;font-size:1.25rem;line-height:1.25;font-weight:700;overflow-wrap:anywhere;}' +
      '#helm-directory .dir-person .dir-en{flex:0 1 auto;max-width:40%;min-width:0;margin:0;font-size:.875rem;line-height:1.35;font-weight:400;text-align:right;color:var(--text-secondary,#555);overflow-wrap:anywhere;}' +
      '#helm-directory .dir-person .dir-title{min-width:0;margin:0;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.4;font-weight:400;overflow-wrap:anywhere;}' +
      '#helm-directory .dir-contacts{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin:8px 0 0;border-top:1px solid var(--border,#e1e1e1);}' +
      '#helm-directory .dir-contact{display:flex;align-items:center;gap:5px;min-width:0;min-height:44px;}' +
      '#helm-directory .dir-contact--extension{grid-column:1;}' +
      '#helm-directory .dir-contact--mobile{grid-column:2;justify-content:flex-end;}' +
      '#helm-directory .dir-contact dt{font-size:.8125rem;white-space:nowrap;color:var(--text-secondary,#555);}' +
      '#helm-directory .dir-contact dd{margin:0;font-variant-numeric:tabular-nums;font-size:.875rem;overflow-wrap:anywhere;}' +
      '#helm-directory .dir-contact a{display:inline-flex;align-items:center;min-height:44px;padding-inline:4px;color:var(--accent-hover,var(--accent,#0057c7));text-decoration:underline;text-underline-offset:.17em;white-space:nowrap;}' +
      '#helm-directory .dir-contact a:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:4px;}' +
      '}' +
      '#helm-directory .dir-note{color:var(--text-secondary,#5d5d5f);font-size:13px;}';
    (document.head || document.documentElement).appendChild(dirStyleEl);
  }
  function dirImport(file) {
    dirState.status = '匯入中…';
    dirRender();
    var done = function (wb) {
      var ws = wb.Sheets[wb.SheetNames[0]];
      var rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      var head = (rows[0] || []).map(function (h) { return String(h); });
      var out = [], i, r;
      var groupStarts = [];
      for (i = 0; i < head.length - 1; i++) { if (head[i].indexOf('職') !== -1 && head[i + 1].indexOf('姓名') !== -1) groupStarts.push(i); }
      if (groupStarts.length) {
        groupStarts.forEach(function (g) {
          var dept = '';
          for (r = 1; r < rows.length; r++) {
            var row = rows[r], cell = function (k) { return String((g + k < row.length ? row[g + k] : '') || '').trim(); };
            var title = cell(0), name = cell(1), en = cell(2), ext = cell(3), mobile = cell(4);
            if (title && !name && !ext && !mobile) { dept = title.split(/\s+/).join(' '); continue; }
            if (!name) continue;
            out.push({ name: name, title: title, department: dept, phone: ext + (mobile ? ' · ' + mobile : ''), email: '', note: en });
          }
        });
      } else {
        function col(names) { for (var i2 = 0; i2 < head.length; i2++) { for (var j2 = 0; j2 < names.length; j2++) { if (head[i2].indexOf(names[j2]) !== -1) return i2; } } return -1; }
        var ci = { name: col(['姓名', '名稱', 'name']), title: col(['職稱', 'title']), department: col(['部門', 'department']), phone: col(['電話', '分機', 'phone']), email: col(['信箱', '郵件', 'email']), note: col(['備註', 'note']) };
        for (r = 1; r < rows.length; r++) {
          var rw = rows[r], nm = ci.name >= 0 ? String(rw[ci.name] || '').trim() : '';
          if (!nm) continue;
          out.push({ name: nm, title: ci.title >= 0 ? String(rw[ci.title] || '') : '', department: ci.department >= 0 ? String(rw[ci.department] || '') : '', phone: ci.phone >= 0 ? String(rw[ci.phone] || '') : '', email: ci.email >= 0 ? String(rw[ci.email] || '') : '', note: ci.note >= 0 ? String(rw[ci.note] || '') : '' });
        }
      }
      var seenKey = {};
      out = out.filter(function (e) {
        var k = (e.note || '') + '|' + (e.phone || '');
        if (!e.note || !e.phone) return true;
        if (seenKey[k]) return false;
        seenKey[k] = true;
        return true;
      });
      // The uploaded workbook is the only directory source. Do not merge existing rows or account profiles.
      if (!out.length) {
        dirState.status = '檔案沒有可匯入的分機表資料，保留現有名錄。';
        dirRender();
        return;
      }
      var srcDate = '';
      for (var dr = 0; dr < rows.length && !srcDate; dr++) {
        for (var dc = 0; dc < (rows[dr] || []).length; dc++) {
          var m = String(rows[dr][dc] || '').match(/更新日期[：:]\s*(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/);
          if (m) { srcDate = m[1]; break; }
        }
      }
      if (!srcDate) { var fm = (file.name || '').match(/(20\d{2})[.\-_]?(\d{2})[.\-_]?(\d{2})/); if (fm) srcDate = fm[1] + '.' + fm[2] + '.' + fm[3]; }
      rpc('helm_directory_import_v1', { p_rows: out, p_source_date: srcDate }, lastToken).then(function () { dirState.status = ''; dirLoad(); }).catch(function () { dirState.status = '匯入失敗，請稍後再試。'; dirRender(); });
    };
    var fr = new FileReader();
    fr.onload = function () {
      if (window.XLSX) { done(XLSX.read(fr.result, { type: 'array' })); return; }
      var s = document.createElement('script');
      s.src = './assets/xlsx.full.min.js';
      s.onload = function () { done(XLSX.read(fr.result, { type: 'array' })); };
      s.onerror = function () { dirState.status = '匯入元件載入失敗。'; dirRender(); };
      document.head.appendChild(s);
    };
    fr.onerror = function () { dirState.status = '檔案讀取失敗。'; dirRender(); };
    fr.readAsArrayBuffer(file);
  }
  function dirLoad() {
    dirState.status = '讀取中…';
    dirRender();
    rpc('helm_directory_read_v1', {}, lastToken).then(function (r) {
      dirState.entries = (r && r.entries) || [];
      dirState.sourceDate = (r && r.source_date) || '';
      dirState.status = '';
      dirRender();
    }).catch(function () {
      dirState.entries = [];
      dirState.status = '同舟名錄目前無法使用，請稍後再試。';
      dirRender();
    });
  }
  function dirRender() {
    if (!dirRoot || !dirRoot.isConnected) return;
    var oldFocus = dirRoot.contains(document.activeElement) ? document.activeElement : null;
    var refocusSearch = oldFocus && oldFocus.matches('.dir-search input');
    var refocusToggle = oldFocus && oldFocus.matches('.dir-search-toggle');
    dirRoot.textContent = '';
    var msg = el('p', { class: 'dir-msg', role: 'status', text: dirState.status });
    var importRow = null;
    var isAdmin = window.__helmAccessIsAdmin && window.__helmAccessIsAdmin();
    var searchInput = el('input', { type: 'search', placeholder: '搜尋名錄', 'aria-label': '搜尋同舟名錄', 'aria-description': '可搜尋姓名、分機或手機號碼' });
    var searchRegion = el('div', { class: 'dir-search', id: 'helm-directory-search', hidden: '' }, [searchInput]);
    var iconNS = 'http://www.w3.org/2000/svg';
    var searchIcon = document.createElementNS(iconNS, 'svg');
    Object.entries({'viewBox':'0 0 24 24',width:'21',height:'21','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round'}).forEach(function (entry) { searchIcon.setAttribute(entry[0], entry[1]); });
    var searchPath = document.createElementNS(iconNS, 'path');
    var magnifier = 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.75 4.25L20 20';
    searchPath.setAttribute('d', magnifier);
    searchIcon.appendChild(searchPath);
    var searchToggle = el('button', { class: 'dir-search-toggle', type: 'button', 'aria-label': '展開搜尋', 'aria-expanded': 'false', 'aria-controls': searchRegion.id }, [searchIcon]);
    function paintSearch(open) {
      searchRegion.hidden = !open;
      searchToggle.setAttribute('aria-expanded', String(open));
      searchToggle.setAttribute('aria-label', open ? '收起搜尋' : '展開搜尋');
      searchPath.setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : magnifier);
    }
    function setSearchOpen(open) {
      dirSearchOpen = open;
      paintSearch(open);
      if (open) { searchInput.focus({ preventScroll: true }); }
      else { dirSearchQuery = searchInput.value = ''; renderRows(''); searchToggle.focus({ preventScroll: true }); }
    }
    searchToggle.addEventListener('click', function () { setSearchOpen(searchRegion.hidden); });
    function escapeSearch(e) {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229 || searchRegion.hidden) return;
      e.preventDefault(); e.stopPropagation(); setSearchOpen(false);
    }

    var table = el('table', { class: 'dir-table' });
    var thead = el('thead', {});
    var headRow = el('tr', {});
    ['職稱', '姓名', '英文名', '分機', '手機號碼'].forEach(function (h) { headRow.appendChild(el('th', { text: h })); });
    thead.appendChild(headRow);
    var tbody = el('tbody', {});
    var cards = el('ul', { class: 'dir-list', role: 'list', 'aria-label': '同舟名錄' });
    function phones(x) {
      var p = String(x.phone || '').split(' · ');
      var ext = (p[0] || '').trim(), mobile = (p[1] || '').trim();
      if (!mobile && /^09[0-9]{8}$/.test(ext.replace(/[()\s-]/g, ''))) { mobile = ext; ext = ''; }
      return [ext, mobile];
    }
    function contact(label, value, kind) {
      var dial = value.replace(/[()\s.-]/g, '');
      var node = /^\+?[0-9]{7,15}$/.test(dial) ? el('a', { href: 'tel:' + dial, text: value, 'aria-label': '撥打' + label + ' ' + value }) : value;
      return el('div', { class: 'dir-contact dir-contact--' + kind }, [el('dt', { text: label }), el('dd', {}, [node])]);
    }
    function rowCells(x, parts) {
      var tr = el('tr', {}, [x.title, x.name, x.note, parts[0], parts[1]].map(function (v) { return el('td', { text: v || '' }); }));
      return tr;
    }
    function personCard(x, parts) {
      var identity = el('div', { class: 'dir-name-left' }, [el('h2', { text: x.name || '未命名' })]);
      if (x.title) identity.appendChild(el('p', { class: 'dir-title', text: x.title }));
      var nameRow = el('div', { class: 'dir-name-row' }, [identity]);
      if (x.note) nameRow.appendChild(el('span', { class: 'dir-en', text: x.note }));
      var card = el('li', { class: 'dir-person' }, [nameRow]);
      var rows = [parts[0] ? contact('分機', parts[0], 'extension') : null, parts[1] ? contact('手機', parts[1], 'mobile') : null];
      if (rows.some(Boolean)) card.appendChild(el('dl', { class: 'dir-contacts' }, rows));
      return card;
    }
    function renderRows(filter) {
      tbody.textContent = ''; cards.textContent = '';
      var q = (filter || '').trim().toLowerCase(), digits = /^[0-9+().\s-]+$/.test(q) ? q.replace(/[^0-9]/g, '') : '';
      var tr = document.createDocumentFragment(), list = document.createDocumentFragment();
      (dirState.entries || []).forEach(function (x) {
        var parts = phones(x);
        var hay = [x.name, x.phone, x.note, x.title].join(' ').toLowerCase();
        if (q && hay.indexOf(q) === -1 && !(digits && parts.some(function (part) { return part.replace(/[^0-9]/g, '').indexOf(digits) !== -1; }))) return;
        tr.appendChild(rowCells(x, parts)); list.appendChild(personCard(x, parts));
      });
      if (!tr.childNodes.length && !dirState.status) {
        var empty = (dirState.entries && dirState.entries.length) ? '沒有符合的資料。' : '名錄尚未建立，等待艦長匯入。';
        tr.appendChild(el('tr', {}, [el('td', { colspan: '5', class: 'dir-note', text: empty })]));
        list.appendChild(el('li', { class: 'dir-note', text: empty }));
      }
      tbody.appendChild(tr); cards.appendChild(list);
    }
    searchInput.addEventListener('input', function () { dirSearchQuery = searchInput.value; renderRows(dirSearchQuery); });
    table.appendChild(thead); table.appendChild(tbody);
    if (isAdmin) {
      var fi = el('input', { type: 'file', accept: '.xlsx,.xls,.csv', style: 'display:none;' });
      fi.addEventListener('change', function () { if (fi.files && fi.files[0]) dirImport(fi.files[0]); });
      var importLabel = '匯入 xls 更新名錄';
      var icon = document.createElementNS(iconNS, 'svg');
      Object.entries({'viewBox':'0 0 24 24',width:'21',height:'21','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round'}).forEach(function (entry) { icon.setAttribute(entry[0], entry[1]); });
      var arcs = document.createElementNS(iconNS, 'path');
      arcs.setAttribute('d', 'M20.2 10a8.3 8.3 0 0 0-14-4.1L3 9m0-5v5h5m-4.2 5a8.3 8.3 0 0 0 14 4.1L21 15m0 5v-5h-5');
      icon.appendChild(arcs);
      var importButton = el('button', { type: 'button', 'aria-label': importLabel, onclick: function () { fi.click(); } }, [icon]);
      importRow = el('div', { class: 'dir-import' }, [importButton, fi]);
    }
    searchInput.value = dirSearchQuery;
    paintSearch(dirSearchOpen);
    renderRows(dirSearchQuery);
    var dateNote = dirState.sourceDate ? el('time', { class: 'dir-note dir-date', 'aria-label': '資料更新日期：' + dirState.sourceDate, text: dirState.sourceDate }) : null;
    var main = el('main', { class: 'hw-page' }, [
      el('header', { class: 'hw-heading dir-heading' }, [el('h1', { text: '同舟名錄' }), searchRegion, searchToggle]),
      msg
    ]);
    main.addEventListener('keydown', escapeSearch);
    main.appendChild(table); main.appendChild(cards);
    if (dateNote || importRow) main.appendChild(el('footer', { class: 'dir-footer' }, [el('div', { class: 'dir-meta' }, [importRow, dateNote])]));
    dirRoot.appendChild(main);
    if (refocusSearch && dirSearchOpen) searchInput.focus({ preventScroll: true });
    else if (refocusToggle) searchToggle.focus({ preventScroll: true });
  }
  function dirOpen() {
    dirEnsureStyle();
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return;
    if (!dirRoot || !dirRoot.isConnected) {
      dirRoot = el('section', { id: 'helm-directory', class: 'tf-board' });
      board.parentElement.insertBefore(dirRoot, board.nextSibling);
    }
    document.documentElement.classList.add('helm-directory-open');
    dirNavBtn = document.getElementById('helm-directory-nav');
    if (dirNavBtn) dirNavBtn.setAttribute('aria-current', 'page');
    dirLoad();
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function dirClose() {
    if (!document.documentElement.classList.contains('helm-directory-open')) return;
    document.documentElement.classList.remove('helm-directory-open');
    dirSearchOpen = false; dirSearchQuery = '';
    if (dirNavBtn) dirNavBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    var other = e.target.closest && e.target.closest('aside.tf-nav > button, aside.tf-nav > a');
    if (other && other.id !== 'helm-directory-nav') dirClose();
  }, true);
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
  new MutationObserver(function () { ensureEntry(); ensureLoginHint(); applyAdminOnly(); applyFeatureGate(); }).observe(document.documentElement, { childList: true, subtree: true });

  async function checkAdmin(token) {
    try { var c = await rpc('resolve_creator_capability', {}, token); isAdmin = !!(c && c.is_creator); } catch (e) { isAdmin = false; }
    ensureEntry();
  }

  /* ---------- fetch gate ---------- */
  window.fetch = async function (input, init) {
    var u = reqUrl(input);
    if (isSb(u)) {
      var b = bearer(init);
      if (b && b !== lastToken) {
        var previousStrict = strictFeatureToken;
        lastToken = b; strictFeatureToken = null; strictFeatureNames = {}; notifyStrictFeatures();
        if (previousStrict && !mode && u.indexOf('/auth/v1/logout') === -1) refreshFeatureGate(b);
      }
      if (u.indexOf('/auth/v1/logout') !== -1) { isAdmin = false; featureGateRows = null; strictFeatureToken = null; strictFeatureNames = {}; featureGateEpoch++; notifyStrictFeatures(); closeWin(); if (typeof mwClose === 'function') mwClose(); ensureEntry(); applyFeatureGate(); }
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
          refreshFeatureGate(tok);
        }
      }
    }
    return realFetch(input, init);
  };

  /* ---------- test mode ---------- */
  if (mode) {
    window.addEventListener('DOMContentLoaded', function () {
      if (mode === 'ADMIN') { isAdmin = true; lastToken = 'mock'; var t = setInterval(function () { ensureEntry(); if (document.getElementById('helm-access-open')) clearInterval(t); }, 300); if (!document.querySelector('.helm-nav-footer')) { var fl = el('button', { id: 'helm-access-open', style: 'position:fixed;left:12px;bottom:12px;z-index:2147481000;' + BTN, onclick: openCaptain }, ['⚙　艦長大小事（測試）']); document.body.appendChild(fl); } }
      else if (mode === 'MEMBER') { lastToken = 'mock'; refreshFeatureGate('mock'); }
      else showHeld({ status: mockState.status, email: 'zz-test@example.test', review_note: '測試用留言', access_disabled: mode === 'DISABLED' }, 'mock');
    });
  }
})();
