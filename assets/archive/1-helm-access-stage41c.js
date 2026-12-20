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
  var mockMembers = [
    { application_id: 'a1', applicant_user_id: 'u1', display_name: '測試申請人甲', email: 'zz-a@example.test', reason: '想用 HELM 管理自己的工作', review_note: null, status: 'PENDING', effective_allowed: false, is_creator: false, submitted_at: '2026-12-01T12:00:00Z' },
    { application_id: 'a2', applicant_user_id: 'u2', display_name: '測試成員乙', email: 'zz-b@example.test', reason: '', review_note: '家人', status: 'APPROVED', effective_allowed: true, is_creator: false, submitted_at: '2026-11-01T12:00:00Z' },
    { application_id: 'a3', applicant_user_id: 'u3', display_name: '測試管理者', email: 'zz-admin@example.test', reason: '', review_note: null, status: 'APPROVED', effective_allowed: true, is_creator: true, submitted_at: '2026-09-01T12:00:00Z' },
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
  function showHeld(state, token) {
    closeOverlay();
    var box = el('div', { style: CARD + 'max-width:440px;width:100%;' });
    overlay = el('div', { id: 'helm-access-overlay', role: 'dialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;z-index:2147483000;background:rgba(20,20,24,.72);display:flex;align-items:center;justify-content:center;padding:16px;' }, [box]);
    document.body.appendChild(overlay);
    var st = state && state.status;
    var msg = el('p', { role: 'status', style: 'margin:8px 0 0;color:#b3261e;min-height:1.4em;' });
    function logoutBtn() { return el('button', { style: BTN2, onclick: function () { doLogout(token); } , text: '先離開' }); }
    if (st === 'PENDING') {
      box.appendChild(el('h2', { style: 'margin:0 0 8px;font-size:20px;', text: '門鈴已經按下去了 🔔' }));
      box.appendChild(el('p', { text: '管理者看到就會來開門，先喝杯茶～ 開門之前，我們不會動你的任何資料。' }));
      if (state.display_name) box.appendChild(el('p', { style: 'color:#555;font-size:13px;', text: '你的稱呼：' + state.display_name }));
      var re = el('button', { style: BTN, text: '看看門開了沒', onclick: async function () {
        re.disabled = true; msg.style.color = '#555'; msg.textContent = '偷看一下門縫…';
        try { var s = await rpc('resolve_app_access', {}, token);
          if (s && s.effective_allowed) { msg.textContent = '門開囉！請重新登入進來～'; setTimeout(function () { doLogout(token); }, 900); }
          else { showHeld(s, token); }
        } catch (e) { msg.style.color = '#b3261e'; msg.textContent = '現在看不到門縫，等一下再試試～'; re.disabled = false; } } });
      box.appendChild(el('div', { style: 'display:flex;gap:8px;margin-top:12px;' }, [re, logoutBtn()]));
    } else if (st === 'REJECTED') {
      box.appendChild(el('h2', { style: 'margin:0 0 8px;font-size:20px;', text: st === 'REJECTED' && state.access_disabled ? '這扇門先暫時關起來囉' : '這次還沒辦法開門' }));
      box.appendChild(el('p', { text: state.access_disabled ? '管理者先把這個帳號的使用權限暫停了，你的資料都還在，之後可以再開門。' : '這次的申請管理者先沒有開門，不是你的問題，有需要可以直接跟管理者聊聊～' }));
      if (state.review_note) box.appendChild(el('p', { style: 'background:#f4f4f6;border-radius:10px;padding:10px;', text: '管理者留言：' + state.review_note }));
      box.appendChild(el('div', { style: 'margin-top:12px;' }, [logoutBtn()]));
    } else {
      box.appendChild(el('h2', { style: 'margin:0 0 8px;font-size:20px;', text: '嗨，歡迎來到 HELM 👋' }));
      box.appendChild(el('p', { style: 'margin:0 0 12px;', text: '這裡需要管理者點頭才能進門，跟我們打聲招呼就好～' }));
      if (state && state.email) box.appendChild(el('p', { style: 'color:#555;font-size:13px;margin:0 0 8px;', text: '你用的帳號：' + state.email }));
      var nm = el('input', { style: INP, maxlength: '120', placeholder: '怎麼稱呼你？', 'aria-label': '怎麼稱呼你' });
      var rs = el('textarea', { style: INP + 'min-height:90px;resize:vertical;', maxlength: '2000', placeholder: '想用 HELM 做什麼？隨便寫幾個字也可以', 'aria-label': '想用 HELM 做什麼' });
      var go = el('button', { style: BTN, text: '敲敲門', onclick: async function () {
        var n = nm.value.trim(), r = rs.value.trim();
        if (!n || !r) { msg.style.color = '#b3261e'; msg.textContent = '兩格都留幾個字，管理者才認得你喔～'; return; }
        go.disabled = true; msg.style.color = '#555'; msg.textContent = '敲門中…';
        try { var s = await rpc('submit_app_access_request', { p_display_name: n, p_reason: r, p_idempotency_key: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : null }, token);
          showHeld(s && s.status ? s : { status: 'PENDING', display_name: n }, token);
        } catch (e) { msg.style.color = '#b3261e'; msg.textContent = '門鈴好像沒響，等一下再按一次～'; go.disabled = false; } } });
      box.appendChild(nm); box.appendChild(rs);
      box.appendChild(el('div', { style: 'display:flex;gap:8px;' }, [go, logoutBtn()]));
    }
    box.appendChild(msg);
  }

  /* ---------- admin: settings window ---------- */
  var win = null;
  function closeWin() { if (win && win.parentNode) win.parentNode.removeChild(win); win = null; }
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
    closeWin();
    var body = el('div', { style: 'flex:1;min-width:0;overflow:auto;padding:4px 4px 4px 16px;' });
    var tabs = el('div', { style: 'display:flex;flex-direction:column;gap:6px;min-width:130px;' });
    var shell = el('div', { style: CARD + 'width:min(860px,100%);max-height:88vh;display:flex;flex-direction:column;' }, [
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;' }, [
        el('h2', { style: 'margin:0;font-size:20px;', text: '設定' }),
        el('button', { style: BTN2, 'aria-label': '關閉設定', text: '關閉', onclick: closeWin })]),
      el('div', { style: 'display:flex;gap:8px;min-height:0;flex:1;' }, [tabs, body])]);
    win = el('div', { id: 'helm-access-window', role: 'dialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;z-index:2147482000;background:rgba(20,20,24,.5);display:flex;align-items:center;justify-content:center;padding:16px;' , onclick: function (e) { if (e.target === win) closeWin(); } }, [shell]);
    document.body.appendChild(win);
    var sections = [
      ['display', '顯示'], ['jira', 'Jira'], ['auto', '自動認領'], ['cal', '日曆'], ['members', '成員與權限']];
    function tabBtn(k, label) {
      return el('button', { 'data-tab': k, style: BTN2 + 'text-align:left;', text: label, onclick: function () { show(k); } });
    }
    sections.forEach(function (s) { tabs.appendChild(tabBtn(s[0], s[1])); });
    function show(k) {
      Array.prototype.forEach.call(tabs.children, function (b) { b.style.background = b.getAttribute('data-tab') === k ? '#f5bd62' : '#fff'; });
      body.textContent = '';
      if (k === 'members') return renderMembers(body);
      var map = { display: ['顯示設定', '調整任務清單的顯示方式。', '顯示設定'], jira: ['Jira', '連線或修改 Jira。', 'Jira'], auto: ['自動認領', '自動認領待辦的設定。', '自動認領'] };
      if (k === 'cal') { body.appendChild(el('h3', { style: 'margin-top:0', text: '日曆' })); body.appendChild(el('p', { text: '日曆同步目前暫停，這裡先保留位置。工時與日曆頁面的按鈕沒有改動。' })); return; }
      var m = map[k];
      body.appendChild(el('h3', { style: 'margin-top:0', text: m[0] }));
      body.appendChild(el('p', { text: m[1] }));
      var note = el('p', { style: 'color:#b3261e;min-height:1.4em;' });
      body.appendChild(el('button', { style: BTN, text: '開啟' + m[0], onclick: function () { if (!clickExisting(m[2])) note.textContent = '請先回到任務頁面，再從這裡開啟。'; } }));
      body.appendChild(note);
    }
    show(startTab || 'members');
  }

  async function renderMembers(root) {
    root.appendChild(el('h3', { style: 'margin-top:0', text: '成員與權限' }));
    root.appendChild(el('p', { style: 'color:#555;margin-top:-6px;', text: '新使用者要先申請，在這裡核准後才能使用。每人的任務資料彼此分開，管理者看不到別人的任務。' }));
    var status = el('p', { role: 'status', style: 'min-height:1.4em;color:#555;' });
    var list = el('div', { style: 'display:grid;gap:10px;' });
    var refresh = el('button', { style: BTN2, text: '重新整理', onclick: load });
    root.appendChild(el('div', { style: 'margin-bottom:8px;' }, [refresh]));
    root.appendChild(status); root.appendChild(list);
    async function act(fn, okMsg) {
      status.style.color = '#555'; status.textContent = '處理中…';
      try { await fn(); status.textContent = okMsg; await load(true); }
      catch (e) { status.style.color = '#b3261e'; status.textContent = '未完成：' + (e.message || '請稍後再試'); }
    }
    async function load(keep) {
      if (keep !== true) { status.style.color = '#555'; status.textContent = '讀取中…'; }
      var rows;
      try { rows = await rpc('list_app_access_applications', {}); }
      catch (e) { status.style.color = '#b3261e'; status.textContent = e.status === 403 || e.status === 401 ? '只有管理者可以查看。' : '無法讀取名單，請稍後再試。'; return; }
      if (keep !== true) status.textContent = '';
      list.textContent = '';
      rows.sort(function (a, b) { var o = { PENDING: 0, APPROVED: 2, REJECTED: 1 }; return (o[a.status] != null ? o[a.status] : 3) - (o[b.status] != null ? o[b.status] : 3); });
      var pending = rows.filter(function (r) { return r.status === 'PENDING'; }).length;
      updateBadge(pending);
      if (!rows.length) list.appendChild(el('p', { text: '目前沒有成員。' }));
      rows.forEach(function (m) { list.appendChild(card(m)); });
    }
    function card(m) {
      var label = m.status === 'APPROVED' ? '已核准' : m.status === 'PENDING' ? '待核准' : '已拒絕／停用';
      var color = m.status === 'APPROVED' ? '#1a7f37' : m.status === 'PENDING' ? '#9a6700' : '#b3261e';
      var note = el('input', { style: INP + 'margin:2px 0;', maxlength: '1000', placeholder: '備註（只有管理者看得到）', value: m.review_note || '', 'aria-label': '備註' });
      var acts = el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;' });
      var key = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()); };
      if (m.status === 'PENDING') {
        acts.appendChild(el('button', { style: BTN, text: '核准', onclick: function () { if (confirm('核准 ' + (m.display_name || m.email) + ' 使用 HELM？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'approve', p_review_note: note.value || null, p_idempotency_key: key() }); }, '已核准。'); } }));
        acts.appendChild(el('button', { style: BTN2, text: '拒絕', onclick: function () { if (confirm('拒絕 ' + (m.display_name || m.email) + '？')) act(function () { return rpc('review_app_access_application', { p_application_id: m.application_id, p_decision: 'reject', p_review_note: note.value || null, p_idempotency_key: key() }); }, '已拒絕。'); } }));
      } else if (!m.is_creator) {
        var on = m.status === 'APPROVED';
        acts.appendChild(el('button', { style: on ? BTN2 : BTN, text: on ? '停用' : '啟用', onclick: function () { if (confirm((on ? '停用 ' : '啟用 ') + (m.display_name || m.email) + '？')) act(function () { return rpc('set_app_access_user_enabled', { p_applicant_user_id: m.applicant_user_id, p_enabled: !on, p_note: note.value || null, p_idempotency_key: key() }); }, on ? '已停用。' : '已啟用。'); } }));
      }
      acts.appendChild(el('button', { style: BTN2, text: '儲存備註', onclick: function () { act(function () { return rpc('upsert_creator_user_note', { p_subject_user_id: m.applicant_user_id, p_note: note.value || '' }); }, '備註已儲存。'); } }));
      var hist = el('div', { style: 'font-size:13px;color:#555;margin-top:6px;' });
      acts.appendChild(el('button', { style: BTN2, text: '紀錄', onclick: async function () {
        if (hist.textContent) { hist.textContent = ''; return; }
        try { var h = await rpc('get_app_access_application_history', { p_application_id: m.application_id });
          var names = { application_submitted: '送出申請', application_approved: '核准', application_rejected: '拒絕', access_disabled: '停用', access_enabled: '啟用', approved_bootstrap: '初始核准' };
          hist.textContent = (h || []).map(function (e) { return fmt(e.created_at) + ' ' + (names[e.event_type] || e.event_type) + (e.review_note ? '（' + e.review_note + '）' : ''); }).join('；') || '沒有紀錄';
        } catch (e) { hist.textContent = '無法讀取紀錄'; } } }));
      return el('article', { style: 'border:1px solid #e0e0e5;border-radius:12px;padding:12px;' }, [
        el('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;' }, [
          el('strong', { text: (m.display_name || m.email || '(未命名)') + (m.is_creator ? '（管理者）' : '') }),
          el('span', { style: 'color:' + color + ';font-weight:600;', text: label })]),
        el('div', { style: 'color:#555;font-size:13px;word-break:break-all;', text: m.email || '' }),
        m.reason ? el('div', { style: 'margin-top:6px;', text: '申請原因：' + m.reason }) : null,
        m.submitted_at ? el('div', { style: 'color:#777;font-size:12px;', text: '申請時間：' + fmt(m.submitted_at) }) : null,
        note, acts, hist]);
    }
    load();
  }

  /* ---------- admin entry in the sidebar ---------- */
  var badge = null;
  function updateBadge(n) { if (badge) { badge.textContent = n ? String(n) : ''; badge.style.display = n ? 'inline-block' : 'none'; } }
  function ensureEntry() {
    var present = document.getElementById('helm-access-open');
    applyAdminOnly();
    if (!isAdmin) { if (present) present.remove(); badge = null; return; }
    if (present) return;
    var foot = document.querySelector('.helm-nav-footer');
    if (!foot) return;
    badge = el('span', { style: 'display:none;margin-left:8px;background:#b3261e;color:#fff;border-radius:10px;padding:0 7px;font-size:12px;' });
    var b = el('button', { id: 'helm-access-open', onclick: function () { openSettings('members'); } }, ['⚙　設定與成員', badge]);
    foot.insertBefore(b, foot.children[1] || null);
    rpc('list_app_access_applications', {}).then(function (rows) { updateBadge(rows.filter(function (r) { return r.status === 'PENDING'; }).length); }).catch(function () {});
  }
  function ensureLoginHint() {
    var m = document.querySelector('main.helm-auth-brand');
    if (!m || m.querySelector('#helm-access-hint')) return;
    var p = m.querySelector('.helm-auth-status');
    m.insertBefore(el('p', { id: 'helm-access-hint', style: 'max-width:320px;margin:10px auto;text-align:center;font-size:13px;opacity:.8;', text: '第一次來？用 Google 登入後敲敲門，跟管理者打聲招呼就好～' }), p);
  }
  var ADMIN_ONLY = ['修復 Google 日曆同步登入', '管理者已批准的故障復原', '驗證目前工作台登入'];
  function applyAdminOnly() {
    var foot = document.querySelector('.helm-nav-footer');
    if (!foot) return;
    var bs = foot.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = (bs[i].textContent || '').trim();
      if (ADMIN_ONLY.indexOf(t) !== -1) bs[i].style.display = isAdmin ? '' : 'none';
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
      if (mode === 'ADMIN') { isAdmin = true; lastToken = 'mock'; var t = setInterval(function () { ensureEntry(); if (document.getElementById('helm-access-open')) clearInterval(t); }, 300); if (!document.querySelector('.helm-nav-footer')) { var fl = el('button', { id: 'helm-access-open', style: 'position:fixed;left:12px;bottom:12px;z-index:2147481000;' + BTN, onclick: function () { openSettings('members'); } }, ['⚙　設定與成員（測試）']); document.body.appendChild(fl); } }
      else if (mode === 'MEMBER') { /* normal non-admin member view */ }
      else showHeld({ status: mockState.status, email: 'zz-test@example.test', review_note: '測試用留言', access_disabled: mode === 'DISABLED' }, 'mock');
    });
  }
})();
