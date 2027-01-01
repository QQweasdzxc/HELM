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
    edit: 'M4 15.5l.75-4L13.5 2.75l3.75 3.75-8.75 8.75-4.5.75Zm8-11 3.75 3.75M4 17h12',
    clock: 'M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0 3.5v4.25h3',
    crown: 'M3 6l3.5 3.5L10 4l3.5 5.5L17 6l-1.5 7.5h-11ZM4.5 16h11',
    finance: 'M10 3.25v13.5m3.5-10.75H8.25a2 2 0 1 0 0 4h3.5a2 2 0 1 1 0 4H6.5',
    account: 'M10 3.25a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-5.75 13.5a5.75 4.75 0 0 1 11.5 0',
    skyeyes: 'M10 2.5 17.5 16.5H2.5ZM6 12.5C7.5 10.8 8.7 10 10 10s2.5.8 4 2.5c-1.5 1.7-2.7 2.5-4 2.5s-2.5-.8-4-2.5ZM10 11.3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z',
    sailor: 'M10 3a2.25 2.25 0 1 0 0 4.5A2.25 2.25 0 0 0 10 3Zm-4.5 14.5c.5-3 2.25-4.5 4.5-4.5s4 1.5 4.5 4.5M3 17.5h14',
    mate: 'M10 2.75a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Zm0 3.5v11M6.5 8.5h7M3.5 12.5c.75 3 3.25 4.75 6.5 4.75s5.75-1.75 6.5-4.75M2.75 14.5l.75-2 1.75 1.5m9.5-1.5 1.75-1.5.75 2',
    brain: 'M10 3a4 4 0 0 1 4 4c1.7.4 3 1.9 3 3.7 0 2.4-2 4.3-4.5 4.3H7.5C5 15 3 13.1 3 10.7 3 8.9 4.3 7.4 6 7a4 4 0 0 1 4-4Zm0 0v12',
    today: 'M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm0-4v2m0 11v2m7.5-7.5h-2m-11 0h-2m12.8-5.3-1.4 1.4M5.1 14.9l-1.4 1.4m11.6 0-1.4-1.4M5.1 5.1 3.7 3.7',
    atlas: 'M3.5 5.5 8 4l4 1.5L16.5 4v11L12 16.5 8 15l-4.5 1.5Zm4.5-1.5v11m4-9.5v11',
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
  // 測試模式（?gate_test=）用的 catalog 副本：須與後端 private.helm_feature_catalog_v1
  // 17 項逐項一致（順序照 sort、month_close/sailor/brain/atlas/atlas_transfer 預設關），對照表見 docs/HELM-FEATURE-CATALOG.md。
  var mockCatalog = [
    { feature_id: 'board', label: '\u4efb\u52d9\u770b\u677f', icon: 'board' },
    { feature_id: 'worklog', label: '\u822a\u884c\u65e5\u8a8c', icon: 'log' },
    { feature_id: 'vendors', label: '千帆名錄', icon: 'vendors' },
    { feature_id: 'investment', label: '\u6d77\u9580\u671b\u6f6e', icon: 'investment' },
    { feature_id: 'skyeye', label: '\u5929\u773c\u9451\u5eab', icon: 'skyeye' },
    { feature_id: 'shortcuts', label: '空橋', icon: 'shortcuts' },
    { feature_id: 'projects', label: '專案', icon: 'projects' },
    { feature_id: 'directory', label: '同舟名錄', icon: 'directory' },
    { feature_id: 'month_close', label: '司庫總賬', icon: 'finance', default_enabled: false },
    { feature_id: 'ecp_sync', label: 'ECP 同步', icon: 'log' },
    { feature_id: 'mate', label: '大副', icon: 'mate' },
    { feature_id: 'sailor', label: '小水手', icon: 'sailor', default_enabled: false },
    { feature_id: 'skyeyes', label: '光明之眼', icon: 'skyeyes' },
    { feature_id: 'brain', label: '共同大腦', icon: 'brain', default_enabled: false },
    { feature_id: 'today', label: '今日甲板', icon: 'today' },
    { feature_id: 'atlas', label: '山海圖閣', icon: 'atlas', default_enabled: false },
    { feature_id: 'atlas_transfer', label: '調任單Plus', icon: 'atlas', default_enabled: false }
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
          return res(mockCatalog.map(function (f) { var cur = myu[f.feature_id]; return { feature_id: f.feature_id, label: f.label, icon: f.icon, enabled: cur ? cur.enabled === true : f.default_enabled !== false, revision: cur ? cur.revision : 0 }; }));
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
  var BTN = 'border:0;border-radius:10px;padding:10px 16px;font:inherit;cursor:pointer;background:#f5bd62;color:#1d1d1f;font-weight:600;';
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
  var CY = '#19e3ff', OR = '#ff8a1f', TK_WARN = '#ffb48a';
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
    var msg = el('p', { role: 'status', style: 'margin:8px 0 0;color:' + TK_WARN + ';min-height:1.4em;font-size:14px;' });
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
        } catch (e) { msg.style.color = TK_WARN; msg.textContent = '訊號不太穩，等一下再掃描一次～'; re.disabled = false; } } });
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
        if (!n || !r) { msg.style.color = TK_WARN; msg.textContent = '兩格都留幾個字，艦長才認得你喔～'; return; }
        go.disabled = true; msg.style.color = CY; msg.textContent = '傳送中…';
        try { var s = await rpc('submit_app_access_request', { p_display_name: n, p_reason: r, p_idempotency_key: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : null }, token);
          showHeld(s && s.status ? s : { status: 'PENDING', display_name: n }, token);
        } catch (e) { msg.style.color = TK_WARN; msg.textContent = '訊號中斷了，等一下再申請一次～'; go.disabled = false; } } });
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
      '#helm-captain-page{--hc-dim:#8fc9d6;position:fixed;left:0;top:0;right:0;bottom:0;z-index:20;overflow:hidden;display:flex;flex-direction:column;color:#e6fbff;font:15px/1.6 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;background:linear-gradient(rgba(25,227,255,.06) 1px,transparent 1px) 0 0/28px 28px,linear-gradient(90deg,rgba(25,227,255,.06) 1px,transparent 1px) 0 0/28px 28px,#04080e;}',
      '#helm-captain-page *{box-sizing:border-box;}',
      '.hc-top{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid #19e3ff88;box-shadow:0 0 18px #19e3ff33;background:#03060bcc;}',
      '.hc-brand{font:12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.16em;color:#19e3ff;}',
      '.hc-title{flex:1;margin:0;white-space:nowrap;font-size:22px;font-weight:700;color:#fff;text-shadow:0 0 10px #19e3ff99;}',
      '.hc-body{flex:1;min-height:0;display:flex;gap:18px;padding:18px;max-width:1100px;width:100%;margin:0 auto;}',
      '.hc-footer{flex:none;display:flex;justify-content:center;padding:10px 18px calc(10px + env(safe-area-inset-bottom, 0px));border-top:1px solid #19e3ff88;background:#03060bcc;}',
      '.hc-footer .hc-btn2{min-height:44px;}',
      '@media (max-width:980px){.hc-footer{padding-bottom:max(62px,calc(env(safe-area-inset-bottom, 0px) + 52px));}}',
      '.hc-nav{display:flex;flex-direction:column;gap:8px;min-width:140px;}',
      '.hc-main{flex:1;min-width:0;overflow:auto;padding-right:4px;}',
      '.hc-tab,.hc-btn2{border:1px solid #19e3ffaa;border-radius:999px;padding:8px 16px;font:inherit;cursor:pointer;background:transparent;color:#aef4ff;text-align:left;box-shadow:0 0 10px #19e3ff33;}',
      '.hc-tab[aria-current=true],.hc-btn{background:linear-gradient(90deg,#ff8a1f,#ffb15c);color:#1a0d00;font-weight:700;box-shadow:0 0 14px #ff8a1f88;}',
      '.hc-tab[aria-current=true]{border-color:transparent;}',
      '.hc-btn{border:0;border-radius:999px;padding:9px 18px;font:inherit;cursor:pointer;}',
      '.hc-h{margin:0 0 6px;font-size:18px;color:#fff;}',
      '.hc-sub{margin:0 0 12px;color:var(--hc-dim);}',
      '.hc-list{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));}',
      '.hc-card{position:relative;border:1px solid #19e3ffaa;border-radius:14px;padding:14px;background:#02060bd9;box-shadow:inset 0 0 22px #19e3ff1a,0 0 14px #19e3ff22;}',
      '.hc-card.pending{border-color:#ff8a1f;box-shadow:inset 0 0 22px #ff8a1f22,0 0 14px #ff8a1f44;}',
      '.hc-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline;}',
      '.hc-name{font-size:17px;font-weight:700;color:#fff;}',
      '.hc-real{font-size:13px;color:var(--hc-dim);}',
      '.hc-mono{font:12px/1.5 ui-monospace,Menlo,monospace;letter-spacing:.08em;color:#19e3ff;word-break:break-all;}',
      '.hc-st{font:12px ui-monospace,Menlo,monospace;letter-spacing:.12em;}',
      '.hc-inp{width:100%;border:1px solid #19e3ff88;border-radius:8px;padding:8px 10px;font:inherit;background:#02060b;color:#e6fbff;box-shadow:inset 0 0 10px #19e3ff1a;margin:3px 0;}',
      '.hc-lab{display:block;font-size:12px;color:var(--hc-dim);margin-top:8px;letter-spacing:.06em;}',
      '.hc-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}',
      '/* TQ-93 interaction styling only. All colors are named web roles, not stock Apple system colors. */\n#helm-captain-page.hc-settings {--bg:var(--helm-harbor-bg);--surface:var(--helm-harbor-surface);--label:var(--helm-harbor-label);--muted:var(--helm-harbor-muted);--line:var(--helm-harbor-line);--accent:var(--helm-harbor-accent);--on:var(--helm-harbor-on);--off:var(--helm-harbor-off);--error:var(--helm-harbor-error);background:var(--bg);color:var(--label);font-family:-apple-system,BlinkMacSystemFont,"PingFang TC",system-ui,sans-serif;}\n#helm-captain-page.hc-settings .hc-card {background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:none;padding:clamp(12px,2vw,18px);color:var(--label);}\n#helm-captain-page.hc-settings .hc-name,#helm-captain-page.hc-settings .hc-h {color:var(--label);}\n#helm-captain-page.hc-settings .hc-lab,#helm-captain-page.hc-settings .hc-real,#helm-captain-page.hc-settings .hc-mono,#helm-captain-page.hc-settings .hc-sub,#helm-captain-page.hc-settings .hc-st {color:var(--muted);}\n#helm-captain-page.hc-settings .hc-inp {background:var(--surface);color:var(--label);border:1px solid var(--line);}\n#helm-captain-page.hc-settings .hc-btn2 {border:1px solid var(--line);box-shadow:none;background:var(--surface);color:var(--accent);min-height:44px;}\n#helm-captain-page.hc-settings .hc-btn2:hover {background:var(--bg);}\n#helm-captain-page.hc-settings .hc-tab {border:1px solid var(--line);box-shadow:none;background:var(--surface);color:var(--label);}\n#helm-captain-page.hc-settings .hc-tab[aria-current=true] {background:var(--accent);color:var(--helm-harbor-on,#fff);border-color:transparent;}\n#helm-captain-page.hc-settings .hc-msg {color:var(--muted);}\n#helm-captain-page.hc-settings .hc-err,#helm-captain-page.hc-settings .hc-membership .hc-btn2 {color:var(--error);}\n#helm-captain-page .hc-apple-feat-title {color:var(--label);font-size:1.15rem;line-height:1.3;letter-spacing:0;margin:0;font-weight:700;}\n#helm-captain-page .hc-apple-feat-note {color:var(--muted);font-size:.875rem;line-height:1.45;margin:5px 0 12px;}\n#helm-captain-page .hc-feats {margin-top:18px;}\n#helm-captain-page .hc-feat-list {display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:10px;margin-top:10px;}\n#helm-captain-page .hc-feat-row {display:grid;grid-template-columns:auto minmax(0,1fr) 48px;align-items:center;gap:8px;min-height:64px;padding:10px 12px;color:var(--label);border:1px solid var(--line);border-radius:14px;background:var(--surface);}\n\n#helm-captain-page .hc-feat-icon {display:grid;place-items:center;width:1.8rem;height:1.8rem;border-radius:7px;background:var(--bg);color:var(--accent);font-size:.95rem;font-weight:650;}\n#helm-captain-page .hc-feat-name {display:block;color:var(--label);font-size:1rem;font-weight:600;line-height:1.25;overflow-wrap:anywhere;}\n#helm-captain-page .hc-feat-state {display:block;color:var(--muted);font-size:.8125rem;line-height:1.3;margin-top:2px;}\n#helm-captain-page .hc-feat-state[data-state=error] {color:var(--error);}\n#helm-captain-page .hc-toggle {position:relative;display:grid;place-items:center;width:48px;height:44px;border:0;border-radius:12px;padding:0;background:none;cursor:pointer;}\n#helm-captain-page .hc-toggle-track {position:relative;display:block;width:43px;height:25px;border-radius:999px;background:var(--off);}\n#helm-captain-page .hc-toggle-track::after {content:"";position:absolute;inset:3px auto auto 3px;width:19px;height:19px;border-radius:100%;background:#fff;}\n#helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track {background:var(--on);}\n#helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track::after {inset-inline-start:21px;}\n#helm-captain-page .hc-toggle[aria-disabled=true] {cursor:wait;}\n#helm-captain-page .hc-toggle:focus-visible {outline:2px solid var(--accent);outline-offset:1px;}\n#helm-captain-page .hc-membership {border-top:1px solid var(--line);margin-top:18px;padding-top:12px;}\n#helm-captain-page .hc-membership .hc-lab {margin-bottom:5px;}\n#helm-captain-page .hc-toggle:hover:not([aria-disabled=true]) {background:var(--bg);}\n\n\n@media (prefers-contrast:more) {#helm-captain-page .hc-feat-list {border-width:2px;} #helm-captain-page .hc-toggle-track {outline:1px solid var(--label);}}\n@media (forced-colors:active) {#helm-captain-page .hc-toggle-track {outline:1px solid ButtonText;} #helm-captain-page .hc-toggle-track::after{background:ButtonText;} #helm-captain-page .hc-toggle[aria-checked=true] .hc-toggle-track {outline-width:2px;}}\n',
      '.hc-msg{min-height:1.5em;color:var(--hc-dim);}',
      '.hc-group{max-width:800px;margin:0 auto 18px;}',' .hc-group>h2{font-size:13px;letter-spacing:.08em;color:var(--muted,var(--hc-dim));margin:0 0 8px;font-weight:700;}','.hc-logout{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;border:1px solid var(--error,#b3261e);border-radius:14px;background:var(--surface,#fff);color:var(--error,#b3261e);font:inherit;font-size:17px;font-weight:700;cursor:pointer;}','.hc-logout small{font-size:13px;font-weight:400;opacity:.75;}','.hc-setrow{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}','.hc-setrow select{min-height:44px;font:inherit;font-size:16px;border-radius:10px;padding:6px 10px;}',
      '.hc-err{color:#ff7a6b;}',
      '@media (max-width:760px){.hc-top{gap:8px;padding:10px 12px;}.hc-tab{padding:7px 10px;}.hc-body{flex-direction:column;padding:12px;gap:10px;}.hc-nav{flex-direction:row;overflow-x:auto;min-width:0;padding-bottom:4px;flex:0 0 auto;}.hc-tab{white-space:nowrap;padding:7px 14px;}.hc-list{grid-template-columns:1fr;}.hc-title{font-size:17px;}.hc-brand{display:none;}}'
    ].join('\n');
    s.textContent += '\n' + [
      "#helm-captain-page.hc-settings {--mini-on-bg:var(--helm-harbor-mini-on-bg);--mini-on-line:var(--helm-harbor-mini-on-line);--mini-on-ink:var(--helm-harbor-mini-on-ink);--mini-off-bg:var(--helm-harbor-mini-off-bg);--mini-off-ink:var(--helm-harbor-mini-off-ink);--mini-dot:var(--helm-harbor-mini-dot);--mini-gold:var(--helm-harbor-mini-gold);--mini-gold-bg:var(--helm-harbor-mini-gold-bg)}",
      "",
      "#helm-captain-page .hcm-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}",
      "#helm-captain-page .hcm-toolbar h2{margin:0;color:var(--label);font-size:18px;font-weight:720;white-space:nowrap}",
      "#helm-captain-page .hcm-kicker{color:var(--muted);font-size:12px;display:block;line-height:1.4}",
      "#helm-captain-page .hcm-toolbar .hc-btn2{min-height:44px;white-space:nowrap;padding:4px 11px}",
      "#helm-captain-page .hcm-config{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px;flex-wrap:wrap}",
      "#helm-captain-page .hcm-legend{font-size:12px;color:var(--muted);white-space:nowrap;display:flex;align-items:center;gap:7px;margin:0}",
      "#helm-captain-page .hcm-legend b{color:var(--mini-on-ink);font-weight:650}",
      "#helm-captain-page .hcm-legend .hcm-sep{opacity:.6}",
      "#helm-captain-page .hcm-list{grid-template-columns:repeat(4,minmax(0,1fr));max-width:none;margin-inline:0;gap:12px;align-items:start;width:100%}",
      "#helm-captain-page .hc-card.hcm-card{padding:11px;border-radius:20px;min-width:0;box-shadow:none;container-type:inline-size}",
      "#helm-captain-page .hcm-head{display:grid;grid-template-columns:32px minmax(0,1fr) 134px;align-items:center;gap:6px;min-height:48px}",
      "#helm-captain-page .hcm-avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;color:#fff;background:linear-gradient(135deg,#087d69,#146697);font-size:15px;font-weight:760;position:relative}",
      "#helm-captain-page .hcm-avatar[data-state=on]::after{content:'';position:absolute;bottom:-1px;right:-1px;width:10px;height:10px;border:2px solid var(--surface);border-radius:50%;background:var(--mini-dot)}",
      "#helm-captain-page .hcm-identity{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:\"name role\" \"account account\";align-items:center;gap:1px 4px;min-width:0;line-height:1.25;color:var(--label)}",
      "#helm-captain-page .hcm-name{grid-area:name;min-width:0;font-size:14px;font-weight:740;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      "#helm-captain-page .hcm-role{grid-area:role;justify-self:start;color:var(--hcm-member-ink,#174c6b);background:var(--hcm-member-bg,#e1edf5);font-size:10px;font-weight:750;border-radius:999px;padding:2px 5px;white-space:nowrap}",
      "#helm-captain-page .hcm-state{display:flex;align-items:center;gap:5px;margin-top:3px;font-size:11px;color:var(--muted);white-space:nowrap}",
      "#helm-captain-page .hcm-state[data-state=on]{color:var(--mini-on-ink)}",
      "#helm-captain-page .hcm-state strong{font-size:11px;font-weight:680;color:var(--label);font-variant-numeric:tabular-nums}",
      "#helm-captain-page .hcm-account{grid-area:account;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:11px}",
      "#helm-captain-page .hcm-sr{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}",
      "#helm-captain-page .hcm-role[data-captain=true]{color:var(--mini-gold);background:var(--mini-gold-bg)}",
      "#helm-captain-page .hcm-avatar[data-captain=true]{background:linear-gradient(140deg,#197ffe,#5658db)}",
      "html[data-helm-theme=\"hig-dark\"] #helm-captain-page.hc-settings{--hcm-member-ink:#9edaf1;--hcm-member-bg:#24333d;--mini-on-bg:#1c382b;--mini-on-line:#395e4b}",
      "#helm-captain-page .hcm-icon svg{width:23px;height:23px}",
      "#helm-captain-page .hcm-cell[aria-checked=false]>svg{filter:grayscale(1);opacity:.51}",
      "html:not([data-helm-theme=\"hig-dark\"]) #helm-captain-page .hcm-cell[aria-checked=true]>svg,html:not([data-helm-theme=\"hig-dark\"]) #helm-captain-page .hcm-icon>svg{filter:brightness(.72) saturate(1.12)}",
      "html:not([data-helm-theme=\"hig-dark\"]) #helm-captain-page .hcm-cell[aria-checked=false]>svg{filter:grayscale(1) brightness(.72);opacity:.75}",
      "#helm-captain-page .hcm-cell:focus-visible,#helm-captain-page .hcm-icon:focus-visible{outline:2px solid #70a8e8;outline-offset:2px}",
      "#helm-captain-page .hcm-actions{display:flex;align-items:center;justify-content:flex-end;gap:1px}",
      "#helm-captain-page .hcm-icon{border:0;border-radius:9px;width:44px;height:44px;flex:0 0 44px;color:var(--muted);background:transparent;display:grid;place-items:center;cursor:pointer;padding:0}",
      "#helm-captain-page .hcm-icon:hover,#helm-captain-page .hcm-icon[aria-expanded=true]{background:var(--mini-off-bg);color:var(--label)}",
      "#helm-captain-page .hcm-switches{display:grid;grid-template-columns:repeat(5,minmax(44px,1fr));gap:6px;margin-top:8px}",
      "#helm-captain-page .hcm-cell{display:grid;place-items:center;height:48px;min-width:44px;padding:0;border:1px solid var(--line);border-radius:11px;background:var(--mini-off-bg);color:var(--mini-off-ink);cursor:pointer}",
      "#helm-captain-page .hcm-cell[aria-checked=true]{background:var(--mini-on-bg);color:var(--mini-on-ink);border-color:var(--mini-on-line)}",
      "#helm-captain-page .hcm-cell[aria-disabled=true]{cursor:wait}",
      "#helm-captain-page .hcm-cell>svg{width:29px;height:29px;display:block}",
      "#helm-captain-page .hcm-profile,#helm-captain-page .hcm-history{border-top:1px solid var(--line);margin-top:8px;padding-top:8px}",
      "#helm-captain-page .hcm-detail{margin:0;color:var(--muted);font-size:12px;overflow-wrap:anywhere}",
      "#helm-captain-page .hcm-profile .hc-inp{min-height:44px;font-size:16px}",
      "#helm-captain-page .hcm-actionbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px}",
      "#helm-captain-page .hcm-actionbar button,#helm-captain-page .hcm-membership>button{min-height:44px;font-size:13px}",
      "#helm-captain-page .hcm-membership{display:flex;flex-direction:column;align-items:stretch;gap:6px;border-top:1px solid var(--line);padding-top:10px;margin-top:10px}",
      "#helm-captain-page .hcm-membership>button{text-align:center;color:var(--error);border-radius:9px}",
      "#helm-captain-page .hcm-pending,#helm-captain-page .hcm-history p{color:var(--muted);font-size:12px;margin:8px 0 0}",
      "#helm-captain-page .hc-body{flex-direction:column;gap:8px;max-width:1376px;padding:12px 16px 10px}",
      "#helm-captain-page .hc-nav{flex:none;flex-direction:row;min-width:0;gap:8px;padding:0}",
      "#helm-captain-page .hc-tab,#helm-captain-page .hc-top .hc-btn2{min-height:44px}",
      "#helm-captain-page .hc-top .hc-nav{margin-left:auto}",
      "#helm-captain-page .hc-main{min-height:0;min-width:0;overflow-anchor:none}",
      "#helm-captain-page .hcm-toolbar{margin-bottom:6px}",
      "#helm-captain-page .hcm-config{margin-bottom:8px}",
      "#helm-captain-page .hcm-list{gap:10px}",
      "#helm-captain-page .hcm-status{color:var(--muted);margin:0 0 7px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;font-size:13px;min-height:20px;box-sizing:content-box;overflow-wrap:anywhere}",
      "#helm-captain-page .hcm-status:empty{border-color:transparent;visibility:hidden}",
      "#helm-captain-page .hcm-status.hc-err,#helm-captain-page [data-state=error]{color:var(--error)}",
      "#helm-captain-page .hcm-state[data-state=pending]{color:var(--mini-gold)}",
      "#helm-captain-page .hcm-toast{position:absolute;right:20px;bottom:78px;z-index:4;max-width:calc(100% - 40px);border:1px solid var(--mini-on-line);background:var(--surface);box-shadow:0 8px 30px #0006;border-radius:12px;padding:6px 8px 6px 12px;color:var(--label);display:flex;gap:8px;align-items:center;font-size:13px}",
      "#helm-captain-page .hcm-toast[hidden],#helm-captain-page .hcm-undo[hidden]{display:none}",
      "#helm-captain-page .hcm-toast [role=status]{min-width:0;overflow-wrap:anywhere}",
      "#helm-captain-page .hcm-toast .hcm-undo{height:44px;min-width:56px;padding:3px 9px;text-align:center;font-size:13px;border-radius:8px;flex:none}",
      "@media(max-width:980px){#helm-captain-page .hcm-toast{bottom:117px;right:12px;max-width:calc(100% - 24px)}}",
      "#helm-captain-page .hcm-profile-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}",
      "#helm-captain-page .hcm-profile input{display:block}",
      "#helm-captain-page .hcm-membership>button.hc-btn{color:var(--label)}",
      "@media(max-width:760px){#helm-captain-page .hc-body{padding:9px 12px}#helm-captain-page .hc-top{padding:8px 12px;gap:8px}#helm-captain-page .hc-top .hc-btn2,#helm-captain-page .hc-top .hc-tab{padding-inline:9px;white-space:nowrap}#helm-captain-page .hcm-list{grid-template-columns:minmax(0,1fr)}}",
      "@media(max-width:360px){#helm-captain-page .hc-top{padding-inline:8px;gap:6px}#helm-captain-page .hc-top .hc-title{font-size:16px}#helm-captain-page .hcm-name{font-size:13px}#helm-captain-page .hcm-head{gap:4px}}",
      "@container (min-width:300px){#helm-captain-page .hcm-switches{grid-template-columns:repeat(6,minmax(44px,1fr))}}",
      "@container (min-width:444px){#helm-captain-page .hcm-head{gap:12px;grid-template-columns:44px minmax(0,1fr) 154px}#helm-captain-page .hcm-avatar{width:44px;height:44px;font-size:19px}#helm-captain-page .hcm-identity{grid-template-areas:\"name role\" \"account role\";grid-template-columns:minmax(0,1fr) minmax(60px,38%)}#helm-captain-page .hcm-name{font-size:19px}#helm-captain-page .hcm-role{font-size:12px;padding:3px 9px}#helm-captain-page .hcm-account{font-size:14px}#helm-captain-page .hcm-actions{gap:5px}#helm-captain-page .hcm-icon svg{width:26px;height:26px}#helm-captain-page .hcm-switches{grid-template-columns:repeat(6,minmax(44px,1fr));margin-top:10px}#helm-captain-page .hcm-cell{height:52px}#helm-captain-page .hcm-cell>svg{width:32px;height:32px}}",
      "@container (min-width:600px){#helm-captain-page .hcm-switches{grid-template-columns:repeat(11,minmax(44px,1fr));gap:8px}#helm-captain-page .hcm-cell{height:56px}}",
      "@media(max-width:1500px){#helm-captain-page .hcm-list{grid-template-columns:repeat(3,minmax(0,1fr))}}",
      "@media(max-width:1080px){#helm-captain-page .hcm-list{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media(max-width:700px){#helm-captain-page .hcm-list{grid-template-columns:minmax(0,1fr)}}",
      "#helm-captain-page .hcm-cell>svg{width:22px;height:22px}",
      "#helm-captain-page .hcm-cell[aria-checked=false]>svg{filter:none;opacity:.55}"
    ].join('\n');
    document.head.appendChild(s);
  }
  var posTimer = null;
  var placeFrozen = false;
  function placeWin(event) {
    if (!win) return;
    // 捲動守衛期間凍結定位：宿主版面（左欄收合/導航重建）改變 main 幾何時，
    // 400ms 計時器追上會讓卡片寬度跨 container 斷點、開關格換排、卡片跳位（原則11）。
    // 真的視窗 resize（旋轉/改尺寸）不凍結，照常跟。
    if (placeFrozen && !(event && event.type === 'resize')) return;
    var m = document.querySelector('main.workspace') || document.querySelector('main');
    if (!m) return;
    var r = m.getBoundingClientRect();
    // ≤980 左欄是覆蓋式、開艦長頁時會收合（openCaptain 點 toggle）：若跟著 main
    // 的 left/width，收合動畫/慢裝置下頁寬會在操作中途變寬，卡片跨 300px
    // container 斷點由 5 欄變 6 欄，上方每卡少一排（54px）整列跳位。
    // 此寬度艦長頁一律全寬（top 仍跟 main，保留宿主頂欄），幾何開頁即定。
    var full = window.innerWidth <= 980;
    // 同值不重寫：400ms 定位計時器不得觸發重排把 .hc-main 捲動拉回頂（原則11）。
    var next = { left: (full ? 0 : Math.max(0, r.left)) + 'px', top: Math.max(0, r.top) + 'px', right: 'auto', bottom: 'auto',
      width: (full ? window.innerWidth : Math.max(0, Math.min(window.innerWidth - r.left, r.width))) + 'px',
      height: Math.max(0, window.innerHeight - r.top) + 'px' };
    var sc = win.querySelector('.hc-main');
    var keep = sc ? sc.scrollTop : 0;
    var changed = false;
    for (var k in next) if (win.style[k] !== next[k]) { win.style[k] = next[k]; changed = true; }
    // 定位尺寸改變可能讓 .hc-main 高度暴增、捲動被夾到 0（原則11）：改完立即還原。
    if (changed && sc && keep && Math.abs(sc.scrollTop - keep) > 1) {
      sc.scrollTop = keep;
      requestAnimationFrame(function () { if (sc.isConnected && Math.abs(sc.scrollTop - keep) > 1) sc.scrollTop = keep; });
    }
  }
  function navClick(e) {
    if (!win) return;
    var t = e.target;
    if (t && t.closest && t.closest('aside.tf-nav, .tf-nav') && !t.closest('#helm-access-open')) closeWin();
  }
  function closeWin() { placeFrozen = false; if (win && win.parentNode) win.parentNode.removeChild(win); win = null; document.removeEventListener('keydown', escClose); document.removeEventListener('click', navClick, true); window.removeEventListener('resize', placeWin); if (posTimer) { clearInterval(posTimer); posTimer = null; } }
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
    win = el('div', { id: 'helm-captain-page', class: 'hc-settings', role: 'main', 'aria-label': '艦長大小事' }, [
      el('div', { class: 'hc-top' }, [
        el('button', { class: 'hc-btn2', 'aria-label': '回到任務', text: '← 回到任務', onclick: closeWin }),
        el('h1', { class: 'hc-title', text: '艦長大小事' }), tabs,
        el('span', { class: 'hc-brand', text: 'TRQN · CAPTAIN DECK' })]),
      el('div', { class: 'hc-body' }, [body])]);
    document.body.appendChild(win); placeWin();
    document.addEventListener('keydown', escClose); document.addEventListener('click', navClick, true); window.addEventListener('resize', placeWin); posTimer = setInterval(placeWin, 400);
    var sections = [['members', '艦員名單'], ['display', '顯示'], ['jira', 'Jira'], ['auto', '自動認領']];
    var visibleSections = [['members', '艦員名單'], ['settings', '全站設定']];
    visibleSections.forEach(function (s) {
      tabs.appendChild(el('button', { 'data-tab': s[0], class: 'hc-tab', role: 'tab', text: s[1], onclick: function (event) { if (event.currentTarget.getAttribute('aria-current') !== 'true') show(s[0]); } }));
    });
    function show(k) {
      Array.prototype.forEach.call(tabs.children, function (b) { b.setAttribute('aria-current', b.getAttribute('data-tab') === k ? 'true' : 'false'); });
      body.textContent = '';
      if (k === 'members') return renderMembers(body);
      if (k === 'settings') return renderGlobalSettings(body);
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
  // The crew glyph paths are static; account fields always go through textContent.
  var crewGlyphPaths = {
 board:'<path fill="#b78a60" d="M5 7h17l4 6H2z"/><path fill="#f3c179" d="M2 13h24v12H2z"/><path fill="#c79260" d="M2 15h24v2H2z"/><path fill="#9ebdec" d="M7 7h4v5H7z"/><path fill="#ed9d96" d="M14 8h6v4h-6z"/>',
 log:'<rect x="4" y="5" width="20" height="20" rx="3" fill="#f1e7d2"/><path d="M4 10V8q0-3 3-3h14q3 0 3 3v2z" fill="#e1847d"/><path d="M9 3v5m10-5v5" stroke="#f4e9db" stroke-width="2" stroke-linecap="round"/><path d="M8 15h3m3 0h3m3 0h1m-13 4h3m3 0h3m3 0h1" stroke="#435058" stroke-width="1.7" stroke-linecap="round"/>',
 vendors:'<path d="M13 3 5 20h8z" fill="#f5cb65"/><path d="M15 4v16h10z" fill="#ef846c"/><path d="M9 11h4v4H7zm6 4h7l2 3h-9z" fill="#f1a66b"/><path d="M3 21h24l-5 4H8z" fill="#ae815a"/>',
 investment:'<path d="M2 23c5-1 6-13 13-16 4-2 9 0 10 4-5-3-8 0-7 4 1 4 4 5 8 5v5H2z" fill="#5f9ed9"/><path d="M3 20c5-8 8-12 13-13 4-1 7 0 9 4-4-2-6-2-9 1-2 2-2 5-5 7-3 2-6 2-8 1z" fill="#e0f0fd"/><path d="M7 23c4-1 8-4 8-8 0 5 3 7 7 8" fill="none" stroke="#95ceee" stroke-width="1.3"/>',
 skyeye:'<path d="M2 14q12-15 24 0-12 15-24 0z" fill="#eee1d3"/><circle cx="14" cy="14" r="6.4" fill="#be8c5e"/><circle cx="14" cy="14" r="4.15" fill="#252232"/><circle cx="15.8" cy="12" r="1.3" fill="#fff3e4"/>',
 shortcuts:'<path d="M11 8l4-4a5.3 5.3 0 0 1 7.5 7.5l-4 4M17 20l-4 4a5.3 5.3 0 0 1-7.5-7.5l4-4m0 6 9-9" fill="none" stroke="#b9d2e7" stroke-width="2.5" stroke-linecap="round"/>',
 projects:'<path d="M3 6h8l3 3h11v15H3z" fill="#a3b8d2"/><path d="M5 12h21l-2 12H3z" fill="#d0d8e9"/><path d="M6 14h17" stroke="#e9eff8" stroke-width="1.3"/>',
 directory:'<circle cx="14" cy="6" r="2.7" fill="none" stroke="#bed3e0" stroke-width="2"/><path d="M14 9v15M9 13h10M4 17c0 5 5 8 10 8s10-3 10-8M4 17l3 2m17-2-3 2" fill="none" stroke="#bed3e0" stroke-width="2" stroke-linecap="round"/>',
 finance:'<path d="M8 4h12l-3 6q8 4 8 11 0 5-11 5T3 21q0-7 8-11z" fill="#e3b75a"/><path d="M11 10h6M14 13v10m3-8h-4a1.7 1.7 0 0 0 0 3.5h2a1.7 1.7 0 0 1 0 3.5h-4" fill="none" stroke="#725325" stroke-width="1.5" stroke-linecap="round"/>',
 tag:'<path d="M2 10l7-5h17v18H9l-7-5z" fill="#eac18e"/><circle cx="7" cy="14" r="1.6" fill="#755d4b"/>',
 edit:'<path d="M5 3h15v22H5z" fill="#e0e7f3"/><path d="M8 7h9M8 11h9m-9 4h6m-6 4h4" stroke="#7b91a7" stroke-width="1.4"/><path d="m13 20 1-4 9-8 3 3-9 9-4 1Z" fill="#edb868"/><path d="m22 8 2-2 3 3-2 2z" fill="#e78e8f"/>',
 sailor:'<circle cx="14" cy="8" r="5" fill="#ffd60a"/><path d="M6 25c1-5 4-7 8-7s7 2 8 7z" fill="#64d2ff"/>',
 mate:'<circle cx="14" cy="5" r="3" fill="none" stroke="#e8b34b" stroke-width="2.2"/><path d="M14 8v16M8.5 11.5h11M4.5 17c1 4.5 4.75 7 9.5 7s8.5-2.5 9.5-7M2.75 19.5 4.5 16l2.75 2.25m13.5 0L23.5 16l1.75 3.5" fill="none" stroke="#e8b34b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
 clock:'<circle cx="14" cy="14" r="11" fill="#d6e1ee"/><circle cx="14" cy="14" r="8.5" fill="#f2f5f8"/><path d="M14 8v6H9" fill="none" stroke="#687889" stroke-width="2" stroke-linecap="round"/>'
  };
  function crewGlyph(key) {
    if (!Object.prototype.hasOwnProperty.call(crewGlyphPaths, key)) return window.__helmRenderLineIcon('settings');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 28 28'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.innerHTML = crewGlyphPaths[key];
    return svg;
  }

  function renderGlobalSettings(root) {
    var cur = window.HelmRefresh ? window.HelmRefresh.intervalMin() : 3;
    var sel = el('select', { 'aria-label': '背景重新整理間隔' });
    [1, 2, 3, 5, 10, 15, 30, 60].forEach(function (m) {
      var o = el('option', { value: String(m), text: '每 ' + m + ' 分鐘' });
      if (m === cur) o.selected = true;
      sel.appendChild(o);
    });
    var note = el('p', { class: 'hc-sub', text: '目前每 ' + cur + ' 分鐘在背景同步一次（任務、航行日誌、千帆名錄、海門望潮、天眼鑑庫、待驗收提醒共用）。背景更新不會打斷打字或操作，改了立即生效。' });
    sel.addEventListener('change', function () {
      var v = window.HelmRefresh ? window.HelmRefresh.setIntervalMin(sel.value) : Number(sel.value);
      note.textContent = '已改為每 ' + v + ' 分鐘背景同步一次，立即生效。背景更新不會打斷打字或操作。';
    });
    var logoutAction = document.getElementById(LOGOUT_ID);
    var groups = [
      ['背景更新', el('div', { class: 'hc-card' }, [
        el('div', { class: 'hc-setrow' }, [el('span', { class: 'hc-name', text: '背景重新整理間隔' }), sel]), note])],
      ['同步連動', el('div', { class: 'hc-card' }, [
        el('p', { class: 'hc-sub', text: 'Google 日曆、ECP 工時同步在「航行日誌 → 航行設定」，那是跟工時綁在一起的連動，留在原地比較好找。' })])],
      ['外觀', el('div', { class: 'hc-card' }, [
        el('p', { class: 'hc-sub', text: '主題在頂列「外觀」切換（原生／Apple 深色／聖誕季限定），全站共用。' })])],
      ['帳號', el('div', { class: 'hc-card' }, [
        logoutAction ? el('button', { class: 'hc-logout', type: 'button', 'aria-label': '離艦（登出）', onclick: function () {
          var action = document.getElementById(LOGOUT_ID);
          closeWin();
          if (action) action.click();
        } }, ['⚓ 離艦', el('small', { text: '登出' })]) : el('p', { class: 'hc-sub', text: '目前沒有可登出的帳號動作。' })])]
    ];
    groups.forEach(function (g) {
      root.appendChild(el('section', { class: 'hc-group' }, [el('h2', { text: g[0] }), g[1]]));
    });
  }
  async function renderMembers(root) {
    var count = el('span', { class: 'hcm-kicker' });
    var status = el('p', { role: 'status', class: 'hcm-status' });
    var list = el('div', { class: 'hc-list hcm-list' });
    var refresh = el('button', { type: 'button', class: 'hc-btn2', text: '重新整理', onclick: function () { if (!featureSaving && !memberSaving && !loading) { clearUndo(); load(); } } });
    root.appendChild(el('div', { class: 'hcm-toolbar' }, [el('div', {}, [el('h2', { text: '艦員名單' }), count]), refresh]));
    root.appendChild(el('div', { class: 'hcm-config' }, [el('p', { class: 'hcm-legend' }, [el('b', { text: '綠底開啟' }), '·', '灰底關閉'])]));
    root.appendChild(status); root.appendChild(list);
    var panels = Object.create(null);
    var drafts = Object.create(null);
    var loading = false, memberSaving = false;
    function setMsg(t, bad) { status.className = 'hcm-status' + (bad ? ' hc-err' : ''); status.textContent = t; }
    function effectiveOn(m) { return m.status === 'APPROVED' && m.effective_allowed === true; }
    function featureState(m, f) {
      return (featByUser[m.applicant_user_id] || {})[f.feature_id] || { enabled: typeof f.default_enabled === 'boolean' ? f.default_enabled : approvedDefaultOn, revision: 0 };
    }
    async function act(fn, okMsg) {
      if (featureSaving || memberSaving || loading) return;
      memberSaving = true; refresh.disabled = true; clearUndo();
      setMsg('處理中…');
      try { await fn(); setMsg(okMsg); await load(true); }
      catch (e) { setMsg('未完成：' + (e.message || '請稍後再試'), true); }
      finally { memberSaving = false; refresh.disabled = loading; }
    }
    var featCatalog = [];
    var featByUser = {};
    var featuresError = false, approvedDefaultOn = false;
    var featureSaving = false;
    // 原則11 捲動守衛：寫入與其後非同步更新（gate 刷新、定位 resize、背景重排）
    // 都不得把 .hc-main 捲動拉走。scroll 事件之外再用 rAF 逐幀檢查，
    // 連不發 scroll 事件的版面夾擠也拉回；使用者真的想捲（滾輪/觸控滑動/捲動鍵/
    // 點開關以外區域）立即解除，不跟使用者搶。守衛活到復原 toast 結束（約10秒），
    // 因為 CI/慢裝置上非同步後續可能在寫入完成數秒後才動版面。
    var scrollGuardStop = null;
    var scrollGuardKeep = null;
    var pendingScroll = null;
    // 最後穩定捲動位置：tap 前若被焦點/工具捲動瞬間拉走（click 前已歸零），
    // pointerdown 當下擷取到的會是錯誤位置；用穩定位置當還原目標。
    var lastStableScroll = { top: 0, at: 0 };
    var stableTimer = 0;
    root.addEventListener('scroll', function () {
      clearTimeout(stableTimer);
      stableTimer = setTimeout(function () { lastStableScroll = { top: root.scrollTop, at: Date.now() }; }, 150);
    }, { passive: true });
    function intendedScroll(scroller) {
      var cur = scroller ? scroller.scrollTop : 0;
      if (scrollGuardKeep !== null) return scrollGuardKeep;
      if (lastStableScroll.at && Date.now() - lastStableScroll.at < 10000 && Math.abs(cur - lastStableScroll.top) > 80) return lastStableScroll.top;
      return cur;
    }
    function startScrollGuard(scroller, keepScroll, holdMs, delayMs) {
      if (scrollGuardStop) scrollGuardStop();
      if (!scroller) return function () {};
      var stopped = false, raf = 0, timer = 0, iv = 0, wheelSum = 0, touchY = null;
      scrollGuardKeep = keepScroll;
      placeFrozen = true;
      var armAt = Date.now() + (delayMs || 0);
      function restore() {
        // pointerdown 先守不還原：立即還原會讓開關在手指下移位、click 落空；
        // click 後 saveFeature 重新武裝（delay 0）才開始拉回。
        if (!stopped && Date.now() >= armAt && scroller.isConnected && Math.abs(scroller.scrollTop - keepScroll) > 1) scroller.scrollTop = keepScroll;
      }
      function loop() { if (stopped) return; restore(); raf = requestAnimationFrame(loop); }
      function stop() {
        if (stopped) return; stopped = true;
        cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(iv);
        scroller.removeEventListener('scroll', restore);
        scroller.removeEventListener('wheel', wheelIntent, true);
        scroller.removeEventListener('touchstart', touchStart, true);
        scroller.removeEventListener('touchmove', touchIntent, true);
        window.removeEventListener('keydown', keyIntent, true);
        if (scrollGuardStop === stop) { scrollGuardStop = null; scrollGuardKeep = null; placeFrozen = false; }
      }
      // 使用者真的想捲才解除：tap 的手指微抖/小滾輪不算意圖，
      // 累積位移夠大才放手，不跟使用者搶、也不被微抖解除保護。
      function wheelIntent(e) { wheelSum += Math.abs(e.deltaY || 0); if (wheelSum > 40) stop(); }
      function touchStart(e) { var t = e.touches && e.touches[0]; touchY = t ? t.clientY : null; }
      function touchIntent(e) { var t = e.touches && e.touches[0]; if (t && touchY !== null && Math.abs(t.clientY - touchY) > 24) stop(); }
      function keyIntent(e) {
        var t = e.target;
        if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName || '')) return;
        if (/^(ArrowDown|ArrowUp|PageDown|PageUp|Home|End)$/.test(e.key || '')) stop();
        if (e.key === ' ' && !(t && t.tagName === 'BUTTON')) stop();
      }
      scroller.addEventListener('scroll', restore, { passive: true });
      scroller.addEventListener('wheel', wheelIntent, { passive: true, capture: true });
      scroller.addEventListener('touchstart', touchStart, { passive: true, capture: true });
      scroller.addEventListener('touchmove', touchIntent, { passive: true, capture: true });
      window.addEventListener('keydown', keyIntent, true);
      raf = requestAnimationFrame(loop);
      iv = setInterval(restore, 50); // rAF 在背景/慢裝置可能停，定時器補位
      timer = setTimeout(stop, holdMs || 10000);
      scrollGuardStop = stop;
      return stop;
    }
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
      loading = true; refresh.disabled = true;
      if (keep !== true) setMsg('讀取中…');
      var rows;
      try { rows = await rpc('list_app_access_applications', {}); }
      catch (e) { list.textContent = ''; count.textContent = ''; loading = false; refresh.disabled = false; setMsg(e.status === 403 || e.status === 401 ? '只有艦長可以進艦長大小事。' : '無法讀取名單，請稍後再試。', true); return false; }
      await loadFeatures();
      try { var ns = await rpc('list_app_user_nicknames', {}); nickMap = {}; (ns || []).forEach(function (n) { nickMap[n.subject_user_id] = n.nickname; }); }
      catch (e) { nickMap = nickMap || {}; }
      if (keep !== true) setMsg('');
      var scroller = root.querySelector('.hc-main') || root.closest('.hc-main'); var keepScroll = intendedScroll(scroller);
      if (scroller && keepScroll) startScrollGuard(scroller, keepScroll, 2500);
      list.textContent = '';
      count.textContent = rows.length + ' 位艦員 · ' + rows.filter(effectiveOn).length + ' 位已登艦';
      // Keep same-state source order; put active members first as in the reviewed prototype.
      function rank(m) { return effectiveOn(m) ? 0 : m.status === 'PENDING' ? 1 : 2; }
      rows.sort(function (a, b) { return rank(a) - rank(b); });
      updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length);
      if (!rows.length) list.appendChild(el('p', { text: '目前沒有成員。' }));
      if (featuresError) list.appendChild(el('p', { class: 'hc-err', text: '暫時無法讀取各功能開關，未更動設定。' }));
      rows.forEach(function (m) { list.appendChild(card(m)); });
      if (scroller && keepScroll) { var restoreLoad=function(){ if (scroller.isConnected && Math.abs(scroller.scrollTop-keepScroll)>1) scroller.scrollTop = keepScroll; }; restoreLoad(); requestAnimationFrame(restoreLoad); setTimeout(restoreLoad,60); setTimeout(restoreLoad,180); setTimeout(restoreLoad,400); }
      loading = false; refresh.disabled = featureSaving || memberSaving;
      return true;
    }
    // Undo is a new conditional write, not a local toggle or an unconditional rollback.
    var undoTimer = 0, undoAction = null;
    var toastText = el('span', { role: 'status' });
    var toastUndo = el('button', { type:'button', class:'hc-btn2 hcm-undo', text:'復原', onclick: undoLatest });
    var toast = el('div', { class:'hcm-toast', hidden:'' }, [toastText,toastUndo]);
    win.appendChild(toast);
    function findToggle(k) { return [].find.call(root.querySelectorAll('[data-feature-control]'), function(e) { return e.dataset.featureControl === k; }); }
    function restoreToggle(k) { var b = findToggle(k); if (b) b.focus({preventScroll:true}); }
    function clearUndo() {
      var focused = document.activeElement === toastUndo && undoAction;
      clearTimeout(undoTimer); undoAction = null; toast.hidden = true; toastUndo.hidden = true;
      if (focused) restoreToggle(focused.control);
    }
    function giveUndo(m, f, before, current, control, token, shown) {
      undoAction = { m:m, f:f, before:before, current:current, control:control, token:token, shown:shown, until:Date.now()+10000 };
      toastText.textContent = shown + '的' + f.label + (current.enabled ? '已開啟' : '已關閉');
      toastUndo.hidden = false; toast.hidden = false;
      undoTimer = setTimeout(clearUndo, 10000);
    }
    function undoLatest() {
      var u = undoAction;
      if (!u || featureSaving || memberSaving || loading) return;
      if (Date.now() >= u.until || u.token !== lastToken || !findToggle(u.control)) { clearUndo(); return; }
      var row = (featByUser[u.m.applicant_user_id] || {})[u.f.feature_id];
      if (!row || row.revision !== u.current.revision || row.enabled !== u.current.enabled) {
        clearUndo(); setMsg('此開關已變更，沒有復原。請重新整理確認。', true); return;
      }
      saveFeature(u.m, u.f, row, u.before, u.control, u.shown, true, true);
    }
    function syncToggleUI(m) {
      // 原則11：只更新該艦員權限格與計數，不重建清單、不動捲動位置。
      var n = 0;
      featCatalog.forEach(function (ff) {
        var cur = featureState(m, ff); if (cur.enabled) n++;
        var b = findToggle(m.applicant_user_id + ':' + ff.feature_id);
        if (b) b.setAttribute('aria-checked', String(cur.enabled));
      });
      var b0 = findToggle(m.applicant_user_id + ':' + (featCatalog[0] || {}).feature_id);
      var art = b0 && b0.closest('.hcm-card');
      var strong = art && art.querySelector('.hcm-state strong');
      if (strong) { strong.textContent = n + '/' + featCatalog.length; strong.setAttribute('aria-label', n + ' 項功能已開啟，共 ' + featCatalog.length + ' 項'); }
    }
    async function saveFeature(m, f, st, next, control, shown, reversing, restoreFocus) {
      if (!root.isConnected || !isAdmin || featureSaving || memberSaving || loading) return;
      var token = lastToken;
      var action = reversing ? '復原' : '更新';
      featureSaving = true;
      var scroller = root.closest('.hc-main') || root.querySelector('.hc-main');
      // pointerdown 當下擷取的位置優先：click 前的焦點/工具捲動若已把捲動拉走，
      // 用 click 後的位置會忠實守住錯誤位置。
      var keepScroll = pendingScroll && Date.now() - pendingScroll.at < 1000 ? pendingScroll.top : intendedScroll(scroller);
      pendingScroll = null;
      // 原則11：寫入/讀回/狀態列展開收合都不得把捲動拉回頂；每階段後立即還原，
      // 守衛延長到復原 toast 結束，擋寫入完成數秒後的非同步版面位移。
      function restoreScroll() { if (scroller && scroller.isConnected && Math.abs(scroller.scrollTop - keepScroll) > 1) scroller.scrollTop = keepScroll; }
      if (scroller) startScrollGuard(scroller, keepScroll, 12000);
      clearUndo();
      function updateBusy(busy) {
        root.querySelectorAll('.hcm-cell').forEach(function(e){e.setAttribute('aria-disabled',String(busy));});
        refresh.disabled = busy || loading;
        var b = findToggle(control); if (b) b.setAttribute('aria-busy',String(busy));
      }
      updateBusy(true);
      setMsg('正在' + action + shown + '的' + f.label + '…'); restoreScroll();
      try {
        await rpc('helm_feature_admin_set_v1', { p_user_id:m.applicant_user_id, p_feature_id:f.feature_id, p_enabled:next, p_revision:st.revision }, token);
        if (!root.isConnected || token !== lastToken) return;
        await loadFeatures();
        if (!root.isConnected || token !== lastToken) return;
        var current = (featByUser[m.applicant_user_id] || {})[f.feature_id];
        if (!featuresError) syncToggleUI(m);
        if (featuresError || !current || current.enabled !== next || current.revision !== st.revision + 1) {
          setMsg('未能核實' + action + '結果，請重新整理確認，不要重複送出。', true);
        } else {
          setMsg(reversing ? '已復原' + shown + '的' + f.label + '。' : '');
          if (!reversing && findToggle(control)) giveUndo(m, f, st.enabled, current, control, token, shown);
          restoreScroll();
          window.dispatchEvent(new CustomEvent('helm-feature-switch-changed'));
          restoreScroll(); requestAnimationFrame(restoreScroll);
        }
      } catch (e) {
        if (!root.isConnected || token !== lastToken) return;
        await loadFeatures();
        if (!root.isConnected || token !== lastToken) return;
        if (!featuresError) syncToggleUI(m);
        var message = e.status === 403 || e.status === 401 ? '沒有調整此開關的權限。' : e.status === 409 ? '開關已被其他操作更新，沒有' + action + '。請確認目前狀態。' : '未能確認' + action + '結果，請先重新整理。';
        setMsg(message, true); restoreScroll();
      } finally {
        featureSaving = false; updateBusy(false);
        if (scroller) { restoreScroll(); requestAnimationFrame(restoreScroll); setTimeout(restoreScroll,60); setTimeout(restoreScroll,180); setTimeout(restoreScroll,400); setTimeout(restoreScroll,800); }
        if (restoreFocus && root.isConnected) restoreToggle(control);
      }
    }
    function card(m) {
      var aboard = effectiveOn(m);
      var stateName = aboard ? 'on' : m.status === 'PENDING' ? 'pending' : 'off';
      var label = aboard ? '已登艦' : m.status === 'PENDING' ? '待核准' : '未登艦／暫停';
      var real = m.display_name || m.email || '(未命名)';
      var nick = nickMap[m.applicant_user_id] || '';
      var nickIn = el('input', { class: 'hc-inp', maxlength: '40', placeholder: '幫這位成員取個別稱（只有艦長看得到）', value: nick, 'aria-label': '別稱' });
      var note = el('input', { class: 'hc-inp', maxlength: '1000', placeholder: '備註（只有艦長看得到）', value: m.review_note || '', 'aria-label': '備註' });
      var id = m.applicant_user_id;
      var draft = drafts[id];
      if (draft && draft.nick !== undefined) nickIn.value = draft.nick;
      if (draft && draft.note !== undefined) note.value = draft.note;
      nickIn.addEventListener('input', function () { (drafts[id] || (drafts[id] = {})).nick = nickIn.value; });
      note.addEventListener('input', function () { (drafts[id] || (drafts[id] = {})).note = note.value; });
      var acts = el('div', { class: 'hcm-actionbar' });
      var nickActs = el('div', { class: 'hcm-actionbar' });
      var approveActions = el('div', { class: 'hcm-actionbar' });
      var membership = null;
      var key = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()); };
      var shown = nick || real;
      if (m.status === 'PENDING') {
        approveActions.appendChild(el('button', { class: 'hc-btn', text: '發登艦許可', onclick: function () { if (confirm('發登艦許可給 ' + shown + '？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'approve', p_review_note: note.value || null, p_idempotency_key: key() }); }, '登艦許可已發出。'); } }));
        approveActions.appendChild(el('button', { class: 'hc-btn2', text: '先不登艦', onclick: function () { if (confirm('這次先不讓 ' + shown + ' 登艦？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'reject', p_review_note: note.value || null, p_idempotency_key: key() }); }, '已先不登艦。'); } }));
      } else if (!m.is_creator) {
        var on = m.status === 'APPROVED';
        membership = el('section', { class:'hc-membership hcm-membership' });
        membership.appendChild(el('div', { class:'hc-lab',text:'登艦管理' }));
        membership.appendChild(el('button', { class: on ? 'hc-btn2' : 'hc-btn', text: on ? '暫停登艦' : '恢復登艦', onclick: function () { if (confirm((on ? '暫停 ' : '恢復 ') + shown + '？')) act(function () { return rpc('set_app_access_user_enabled', { p_applicant_user_id: m.applicant_user_id, p_enabled: !on, p_note: note.value || null, p_idempotency_key: key() }); }, on ? '已暫停。' : '已恢復。'); } }));
      }
      nickActs.appendChild(el('button', { class: 'hc-btn2', text: '儲存別稱', onclick: function () { act(function () { return rpc('set_app_user_nickname', { p_subject_user_id: m.applicant_user_id, p_nickname: nickIn.value.trim() }).then(function () { if (drafts[id]) delete drafts[id].nick; }).catch(function (e) { if (e.status === 404) throw new Error('別稱功能尚未開通'); throw e; }); }, '別稱已儲存。'); } }));
      acts.appendChild(el('button', { class: 'hc-btn2', text: '儲存備註', onclick: function () { act(function () { return rpc('upsert_creator_user_note', { p_subject_user_id: m.applicant_user_id, p_note: note.value || '' }).then(function () { if (drafts[id]) delete drafts[id].note; }); }, '備註已儲存。'); } }));
      var featBox = null;
      if (aboard && featCatalog.length) {
        featBox = el('div', { class: 'hcm-switches', role: 'group', 'aria-label':'各功能開關' });
        featCatalog.forEach(function (f) {
          var st = featureState(m, f);
          var controlKey = id + ':' + f.feature_id;
          var toggle = el('button', { type:'button', role:'switch', class:'hcm-cell', 'data-feature-control':controlKey, 'aria-label':shown + ' 的' + f.label, title:f.label, 'aria-checked':String(st.enabled), 'aria-disabled':String(featureSaving), onpointerdown: function (e) { var sc = root.closest('.hc-main') || root.querySelector('.hc-main'); var keep = intendedScroll(sc); pendingScroll = { top: keep, at: Date.now() }; if (sc) startScrollGuard(sc, keep, 12000, 300); e.currentTarget.focus({ preventScroll: true }); e.preventDefault(); }, onclick: function () {
            var cur = featureState(m, f); saveFeature(m, f, cur, !cur.enabled, controlKey, shown, false, document.activeElement === toggle);
          } }, [window.__helmRenderLineIcon(f.icon) || crewGlyph(f.icon)]);
          featBox.appendChild(toggle);
        });
      }
      var nickPanel = el('section', { class: 'hcm-profile', 'aria-label': '別稱' }, [
        el('p', { class: 'hcm-detail', text: '本名／登記名：' + real }),
        m.email ? el('p', { class: 'hcm-detail', text: m.email }) : null,
        el('label', { class: 'hc-lab' }, ['別稱', nickIn]), nickActs
      ]);
      var profile = el('section', { class: 'hcm-profile', 'aria-label': '備註與登艦管理' }, [
        el('p', { class: 'hcm-detail', text: '本名／登記名：' + real }),
        m.email ? el('p', { class: 'hcm-detail', text: m.email }) : null,
        m.reason ? el('p', { class: 'hcm-detail', text: '申請原因：' + m.reason }) : null,
        m.submitted_at ? el('p', { class: 'hcm-detail', text: '申請時間：' + fmt(m.submitted_at) }) : null,
        el('label', { class: 'hc-lab' }, ['備註', note]), acts,
        m.status === 'PENDING' ? approveActions : null, membership
      ]);
      var hist = el('section', { class: 'hcm-history hcm-detail', 'aria-label': '登艦紀錄', role: 'status' });
      async function getHistory() {
        if (hist.getAttribute('aria-busy') === 'true') return;
        hist.setAttribute('aria-busy', 'true');
        hist.textContent = '讀取紀錄中…';
        try {
          var h = await rpc('get_app_access_application_history', { p_application_id: m.application_id });
          var names = { application_submitted: '送出申請', application_approved: '發登艦許可', application_rejected: '先不登艦', access_disabled: '暫停', access_enabled: '恢復', approved_bootstrap: '初始艦員' };
          hist.replaceChildren();
          (h || []).forEach(function (e) { hist.appendChild(el('p', { text: fmt(e.created_at) + ' ' + (names[e.event_type] || e.event_type) + (e.review_note ? '（' + e.review_note + '）' : '') })); });
          if (!hist.childNodes.length) hist.textContent = '沒有紀錄';
        } catch (e) { hist.textContent = '無法讀取紀錄'; }
        finally { hist.removeAttribute('aria-busy'); }
      }
      var tag = el('button', { type:'button', class:'hcm-icon', 'aria-label':shown + ' 的別稱', title:'別稱', onclick:function () { panel('nickname'); } }, [crewGlyph('tag')]);
      var edit = el('button', { type:'button', class:'hcm-icon', 'aria-label':shown + ' 的備註與登艦管理', title:'備註與登艦管理', onclick:function () { panel('profile'); } }, [crewGlyph('edit')]);
      var history = el('button', { type:'button', class:'hcm-icon', 'aria-label':shown + ' 的登艦紀錄', title:'登艦紀錄', onclick:function () { panel('history'); } }, [crewGlyph('clock')]);
      function renderPanel() {
        nickPanel.hidden = panels[id] !== 'nickname'; profile.hidden = panels[id] !== 'profile'; hist.hidden = panels[id] !== 'history';
        tag.setAttribute('aria-expanded', String(!nickPanel.hidden)); edit.setAttribute('aria-expanded', String(!profile.hidden)); history.setAttribute('aria-expanded', String(!hist.hidden));
      }
      function panel(name) {
        panels[id] = panels[id] === name ? null : name; renderPanel();
        if (!hist.hidden) getHistory();
      }
      renderPanel();
      if (!hist.hidden) getHistory();
      var n = featCatalog.filter(function (f) { return featureState(m,f).enabled; }).length;
      var featureCount = aboard && featCatalog.length ? el('strong', { text: n + '/' + featCatalog.length, 'aria-label': n + ' 項功能已開啟，共 ' + featCatalog.length + ' 項' }) : null;
      var fallback = !aboard ? el('p', { class: 'hcm-pending', text: m.status === 'PENDING' ? '核准登艦後才可調整功能。' : '未登艦期間不開放功能設定。' }) : null;
      return el('article', { class: 'hc-card hcm-card', 'aria-label': shown }, [
        el('div', { class: 'hcm-head' }, [
          el('span', { class: 'hcm-avatar', 'aria-hidden': 'true', 'data-state': stateName, 'data-captain':String(!!m.is_creator), text: Array.from(shown)[0] }),
          el('div', { class: 'hcm-identity' }, [
            el('span', { class: 'hcm-name', text: shown, title: shown }),
            el('span', { class: 'hcm-role', 'data-captain':String(!!m.is_creator), text:m.is_creator ? '艦長' : aboard ? '艦員' : label }),
            m.email ? el('span', { class:'hcm-account', text:m.email, title:m.email }) : null,
            aboard ? el('div', { class: 'hcm-state hcm-sr', 'data-state': stateName }, [label, featureCount ? '·' : null, featureCount]) : null
          ]),
          el('div', { class: 'hcm-actions' }, [tag, edit, history])
        ]),
        featBox, fallback, nickPanel, profile, hist
      ]);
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
    /* footer 只留帳號/離艦(2026-12-28):艦長也顯示離艦,否則 eyebrow 隱藏+管理鈕隱藏+離艦隱藏=footer 全空被壓不見 */
    if (logoutAction) logoutAction.style.display = '';
    if (!isAdmin) {
      if (present) present.remove();
      badge = null;
      return;
    }
    var aside = document.querySelector('aside.tf-nav');
    var foot = document.querySelector('.helm-nav-footer');
    if (!aside || !foot) return;
    /* 靠港與船員是第 9 箱真入口(2026-12-28):左欄照 9 箱順序排在空橋後、
       小水手/光明之眼/共同大腦 extra 之前,點進艦長大小事;footer 只留帳號/離艦,
       原「靠港與船員」標題列隱藏不重複。順序/拖曳由 nav-order 以 fn:靠港與船員 管理。 */
    var eyebrow = foot.querySelector('.helm-eyebrow');
    if (eyebrow && /靠港與船員/.test(eyebrow.textContent || '')) eyebrow.style.setProperty('display', 'none', 'important'); /* native-metrics footer 標籤列 display:flex !important,inline 一般值蓋不過(2026-12-28) */
    if (present && present.parentNode === aside) return;
    if (present) present.remove();
    badge = el('span', { style: 'display:none;margin-left:8px;background:#b3261e;color:#fff;border-radius:10px;padding:0 7px;font-size:12px;' });
    var b = el('button', { id: 'helm-access-open', class: 'helm-fn', onclick: openCaptain }, ['⚙　靠港與船員', badge]);
    b.dataset.helmNavKey = 'harbor';
    b.setAttribute('data-helm-feature', 'harbor');
    b.title = '艦長大小事：艦員、登艦核准、功能開關、全站設定';
    var extra = aside.querySelector('#helm-sailor-nav, #helm-skyeyes-nav, #helm-brain-nav');
    aside.insertBefore(b, extra || foot);
    rpc('list_app_access_applications', {}).then(function (rows) { updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length); }).catch(function () {});
  }
  /* ---------- member feature gate (reads the same central switches; hide-only, server still enforces) ---------- */
  /* 穩定識別(重構第3批):以前只靠 textContent.charAt(0) 圖示字首,換圖示/圖示改節點就失效。
     現在解析優先序:完整標籤 > 舊字首對照(保留相容) > data-helm-feature 戳記 >
     nav-order 蓋的 data-helm-nav-key。解析成功就蓋 data-helm-feature,之後文字/圖示再變
     也認得;標籤若解析出不同功能以目前標籤為準(節點被重用不被舊戳綁住)。
     功能集合與舊版相同:skyeye/projects 不在此 gate(projects 另以 .helm-projects 處理)。 */
  var FEATURE_NAV = { '\u25a4': 'board', '\u25a6': 'worklog', '\u25a9': 'vendors', '⛵': 'vendors', '\u25c8': 'investment', '\u29c9': 'shortcuts', '\u2693': 'directory' };
  var FEATURE_LABEL = { '任務看板': 'board', '航行日誌': 'worklog', '千帆名錄': 'vendors', '海門望潮': 'investment', '空橋': 'shortcuts', '同舟名錄': 'directory', '小水手': 'sailor', '光明之眼': 'skyeyes', '上帝之眼': 'skyeyes', '共同大腦': 'brain', '今日甲板': 'today', '山海圖閣': 'atlas', '調任單Plus': 'atlas_transfer' };
  var FEATURE_SET = { board: 1, worklog: 1, vendors: 1, investment: 1, shortcuts: 1, directory: 1, sailor: 1, skyeyes: 1, brain: 1, today: 1, atlas: 1, atlas_transfer: 1 };
  var FEATURE_NAV_KEY = { board: 'board', log: 'worklog', vendors: 'vendors', investment: 'investment', shortcuts: 'shortcuts', directory: 'directory', sailor: 'sailor', skyeyes: 'skyeyes', brain: 'brain', today: 'today', atlas: 'atlas', atlas_transfer: 'atlas_transfer' };
  function navFeatureOf(btn) {
    if (btn.id === 'helm-directory-nav') return 'directory';
    var t = (btn.textContent || '').trim();
    var label = t.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim();
    for (var name in FEATURE_LABEL) {
      if (label === name || label.indexOf(name + ' ') === 0) return FEATURE_LABEL[name];
    }
    var legacy = FEATURE_NAV[t.charAt(0)];
    if (legacy) return legacy;
    var stamped = btn.getAttribute && btn.getAttribute('data-helm-feature');
    if (stamped && FEATURE_SET[stamped]) return stamped;
    var navKey = btn.getAttribute && btn.getAttribute('data-helm-nav-key');
    return (navKey && FEATURE_NAV_KEY[navKey]) || null;
  }
  var featureGateRows = null, featureGateEpoch = 0;
  var strictFeatureToken = null, strictFeatureNames = {};
  function notifyStrictFeatures() { window.dispatchEvent(new CustomEvent('helm-explicit-feature-gate')); }
  function applyFeatureGate() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    if (window.__helmDirectory) window.__helmDirectory.ensureNav();
    if (window.__helmSailor && window.__helmSailor.ensureNav) window.__helmSailor.ensureNav();
    if (window.__helmSkyeyes && window.__helmSkyeyes.ensureNav) window.__helmSkyeyes.ensureNav();
    if (window.__helmAtlas && window.__helmAtlas.ensureNav) window.__helmAtlas.ensureNav();
    if (featureGateRows && featureGateRows.directory === false && window.__helmDirectory) window.__helmDirectory.close();
    var bs = aside.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].id === 'helm-access-open') continue;
      var f = navFeatureOf(bs[i]);
      if (!f) continue;
      if (bs[i].getAttribute('data-helm-feature') !== f) bs[i].setAttribute('data-helm-feature', f);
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
  /* 同舟名錄模組的唯一介面:rpc 帶目前登入 token,isAdmin/featureEnabled 讀現行狀態。 */
  window.__helmAccessBridge = {
    rpc: function (name, body) { return rpc(name, body, lastToken); },
    isAdmin: function () { return !!isAdmin; },
    featureEnabled: function (f) { return featureGateRows ? featureGateRows[f] !== false : null; }
  };
  /* member worklog: members use the native 航行日誌 page; per-identity RPCs serve their own hours */
  var mockWorklog = null;
  /* 同舟名錄已收斂為獨立模組 assets/helm-directory.js(介面:window.__helmAccessBridge)。 */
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
  /* 融合第4批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  var gateFrame = null;
  observeBox('harbor-gate', document.documentElement, function () {
    if (gateFrame !== null) return;
    gateFrame = requestAnimationFrame(function () {
      gateFrame = null;
      ensureEntry(); ensureLoginHint(); applyAdminOnly(); applyFeatureGate();
    });
  }, { childList: true, subtree: true });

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
      if (u.indexOf('/auth/v1/logout') !== -1) { isAdmin = false; featureGateRows = null; strictFeatureToken = null; strictFeatureNames = {}; featureGateEpoch++; notifyStrictFeatures(); closeWin(); if (typeof mwClose === 'function') mwClose(); if (window.__helmDirectory) window.__helmDirectory.close(); ensureEntry(); applyFeatureGate(); }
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
