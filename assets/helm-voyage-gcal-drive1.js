/* HELM voyage patches for the compiled worklog and its settings page. */
(function () {
  'use strict';
  var stylesheet = document.getElementById('helm-voyage-style');
  // Keep the voyage rules after the deferred UIUX styles, as on the original page.
  if (stylesheet) document.head.appendChild(stylesheet);

  var copy = {
    replacements: {
      '正式工時': '工時',
      '原格式ECP月報': '原格式ECP匯入檔',
      '下載 ECP 月報': '下載 ECP 匯入檔'
    },
    logSource: '工時與日曆',
    log: '航行日誌',
    settings: '航行設定',
    leave: '記錄請假',
    leaveName: '假別／請假名稱',
    recordType: '記錄類型',
    relatedTask: '關聯原任務',
    endTime: '結束 ',
    nextDay: '隔天 ',
    exportTitle: 'ECP 匯入檔',
    exportSettings: 'ECP 設定',
    exportDownload: '下載 ECP 匯入檔',
    exportMonth: '目前所選月份：',
    visitLog: '請先回到「航行日誌」頁，再回來下載。'
  };

  function exportNotice(value) {
    if (!/^已產生 \d+ 筆原格式ECP月報。$/.test(value)) return value;
    var source = '原格式ECP月報';
    return value.replace(source, copy.replacements[source]);
  }

  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function session(requireUser) {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if ((requireUser && !p.sub) || !p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  // Settings and navigation
  var OLD = copy.logSource, NEW = copy.log;
  var MONTHLY = /^(20\d{2})(0[1-9]|1[0-2])(.+)$/;

  /* ---------- helpers ---------- */
  function h(tag, props) {
    var e = document.createElement(tag), k, i, c;
    for (k in (props || {})) {
      if (k === 'cls') e.className = props[k];
      else if (k === 'text') e.textContent = props[k];
      else if (k === 'on') { for (var ev in props.on) e.addEventListener(ev, props.on[ev]); }
      else if (props[k] !== undefined && props[k] !== null) e[k] = props[k];
    }
    for (i = 2; i < arguments.length; i++) { c = arguments[i]; if (c == null) continue; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return e;
  }
  function api(path, opts) {
    var s = session(true);
    if (!s) return Promise.reject(new Error('登入已過期，請按左側「重新讀取」後再試'));
    opts = opts || {};
    var hd = { apikey: ANON, Authorization: 'Bearer ' + s.t };
    if (opts.body) hd['Content-Type'] = 'application/json';
    if (opts.prefer) hd.Prefer = opts.prefer;
    return fetch(SUPA + '/rest/v1/' + path, { method: opts.method || 'GET', headers: hd, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) {
        return r.text().then(function (tx) {
          var j = null; try { j = tx ? JSON.parse(tx) : null; } catch (e) { }
          if (!r.ok) throw new Error('資料庫回應 ' + r.status + (j && j.message ? '：' + j.message : ''));
          return j;
        });
      });
  }
  function me() { var s = session(true); return s ? s.u : null; }
  function thisMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit' }).format(new Date()).replace('-', ''); }
  function monthly(name) { var m = MONTHLY.exec(name || ''); return m ? { ym: m[1] + m[2], suffix: m[3] } : null; }

  /* ---------- data ---------- */
  var S = { loaded: false, err: '', roles: [], auto: null, profile: null, exp: null, tasks: [], msg: {} };

  function getPref(key) { return api('helm_ui_prefs?pref_key=eq.' + encodeURIComponent(key) + '&select=value').then(function (j) { return j && j[0] ? j[0].value : null; }); }
  function setPref(key, value) {
    var u = me(); if (!u) return Promise.reject(new Error('登入已過期'));
    return api('helm_ui_prefs', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { user_id: u, pref_key: key, value: value, updated_at: new Date().toISOString() } })
      .then(function () { return getPref(key); })
      .then(function (back) { if (JSON.stringify(back) !== JSON.stringify(value)) throw new Error('讀回內容不符，未確認儲存'); return back; });
  }
  function loadAll() {
    var u = me();
    if (!u) { S.err = '登入已過期，請按左側「重新讀取」後再試'; S.loaded = true; return Promise.resolve(); }
    return Promise.all([
      getPref('settings-roles'), getPref('settings-ecp-auto'),
      api('user_work_profiles?user_uuid=eq.' + u + '&select=id,ecp_responsible_person,ecp_department,default_task,task_effective_month'),
      api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp&select=id,ecp_owner,ecp_department'),
      api('user_ecp_tasks?user_uuid=eq.' + u + '&select=id,name,is_active,sort_order&order=sort_order.asc,name.asc')
    ]).then(function (r) {
      S.roles = r[0] && Array.isArray(r[0].roles) ? r[0].roles : [];
      S.auto = r[1] && r[1].suffixes && typeof r[1].suffixes === 'object' ? r[1] : null;
      S.profile = r[2] && r[2][0] || null; S.exp = r[3] && r[3][0] || null; S.tasks = r[4] || [];
      S.err = ''; S.loaded = true;
    }).catch(function (e) { S.err = String(e.message || e); S.loaded = true; });
  }
  /* auto switch value for a monthly suffix. Before the user ever saves a switch, a monthly-format task counts as on. */
  function autoOn(suffix) { if (S.auto && Object.prototype.hasOwnProperty.call(S.auto.suffixes, suffix)) return !!S.auto.suffixes[suffix]; return true; }

  /* ---------- monthly generation ---------- */
  var genBusy = false;
  function generate() {
    if (genBusy) return Promise.resolve(false);
    var u = me(); if (!u || !S.loaded || S.err) return Promise.resolve(false);
    var cur = thisMonth(), sfx = {}, ops = [], changed = false;
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && autoOn(m.suffix)) sfx[m.suffix] = 1; });
    var plan = [];
    Object.keys(sfx).forEach(function (sf) {
      var name = cur + sf, ex = S.tasks.filter(function (t) { return t.name === name; })[0];
      if (!ex) plan.push({ k: 'add', name: name });
      else if (!ex.is_active) plan.push({ k: 'on', id: ex.id });
    });
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && m.ym !== cur && autoOn(m.suffix)) plan.push({ k: 'off', id: t.id }); });
    if (!plan.length) return Promise.resolve(false);
    genBusy = true;
    var chain = Promise.resolve();
    plan.forEach(function (p) {
      chain = chain.then(function () {
        if (p.k === 'add') return api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: p.name, is_active: true, sort_order: 0 } });
        return api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + p.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: p.k === 'on', updated_at: new Date().toISOString() } });
      });
    });
    return chain.then(function () {
      /* keep the profile default task on the new month when it was the old month of an auto task */
      var pr = S.profile, m = pr && monthly(pr.default_task);
      if (pr && m && m.ym !== cur && sfx[m.suffix]) {
        return api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { default_task: cur + m.suffix, task_effective_month: cur.slice(0, 4) + '-' + cur.slice(4), updated_at: new Date().toISOString() } });
      }
    }).then(function () { genBusy = false; return loadAll().then(function () { return true; }); })
      .catch(function (e) { genBusy = false; S.err = '每月自動產生失敗：' + String(e.message || e); return loadAll().then(function () { S.err = S.err || ''; return false; }); });
  }

  /* ---------- rendering ---------- */
  var root = null, navBtn = null;
  function setMsg(key, text, ok) { S.msg[key] = text ? { t: text, ok: !!ok } : null; }
  function msgEl(key) { var m = S.msg[key]; return h('p', { cls: 'hs-msg' + (m && !m.ok ? ' hs-err' : ''), text: m && !m.ok ? m.t : '' }); }

  function taskChoices() {
    var cur = thisMonth(), seen = {}, out = [];
    S.tasks.forEach(function (t) {
      if (!t.is_active) return;
      var m = monthly(t.name); /* 全部任務都可選，不只本月 */
      var key = m ? m.suffix : t.name;
      if (seen[key]) return; seen[key] = 1; out.push({ key: key, label: m ? cur + m.suffix : t.name });
    });
    return out;
  }

  function picker(r, choices, onPick) {
    var opts = [{ key: '', label: '未對應 ECP 任務' }].concat(choices);
    if (r.task && !choices.some(function (c) { return c.key === r.task; })) opts.push({ key: r.task, label: r.task + '（目前不在清單）' });
    var cur = opts.filter(function (o) { return o.key === (r.task || ''); })[0] || opts[0];
    var wrap = h('div', { cls: 'hs-pick' }), menu = null;
    var btn = h('button', { cls: 'hs-pk-btn', type: 'button' }, h('span', { cls: 'hs-pk-t', text: cur.label }), h('span', { cls: 'hs-pk-c' }));
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', cur.label);
    function items() { return menu ? [].slice.call(menu.querySelectorAll('.hs-pk-it')) : []; }
    function close() {
      if (menu) { menu.remove(); menu = null; }
      btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', key, true);
    }
    function outside(e) { if (!wrap.contains(e.target)) close(); }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); var it = items(), i = it.indexOf(document.activeElement);
        i = e.key === 'ArrowDown' ? (i + 1) % it.length : (i <= 0 ? it.length - 1 : i - 1); it[i].focus();
      }
    }
    function open() {
      menu = h('div', { cls: 'hs-pk-menu' }); menu.setAttribute('role', 'listbox');
      opts.forEach(function (o) {
        var sel = o.key === cur.key;
        var it = h('button', { cls: 'hs-pk-it', type: 'button' }, h('span', { cls: 'hs-pk-ck', text: sel ? '✓' : '' }), h('span', { text: o.label }));
        it.setAttribute('role', 'option'); it.setAttribute('aria-selected', sel ? 'true' : 'false');
        it.addEventListener('click', function () { close(); if (o.key !== cur.key) onPick(o.key); });
        menu.appendChild(it);
      });
      wrap.appendChild(menu); btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', key, true);
      var s0 = items().filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0] || items()[0]; if (s0) s0.focus();
    }
    btn.addEventListener('click', function () { if (menu) close(); else open(); });
    wrap.appendChild(btn);
    return wrap;
  }

  function fld(inp) {
    var w = h('span', { cls: 'hs-fld' }), x = h('button', { cls: 'hs-clr', type: 'button', text: '×' });
    x.setAttribute('aria-label', '清除'); x.tabIndex = -1;
    function sync() { w.classList.toggle('hs-has', !!inp.value); }
    inp.addEventListener('input', sync); sync();
    x.addEventListener('mousedown', function (e) { e.preventDefault(); });
    x.addEventListener('click', function () { inp.value = ''; sync(); inp.focus(); });
    w.appendChild(inp); w.appendChild(x); return w;
  }

  function iosAlert(title, okText, onOk) {
    var prev = document.activeElement;
    var ov = h('div', { cls: 'hs-al-ov' }), box = h('div', { cls: 'hs-al' }), ttl = h('div', { cls: 'hs-al-t', text: title });
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    function close() { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus && prev.isConnected) prev.focus(); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? ok : no).focus(); } }
    var no = h('button', { cls: 'hs-al-b', type: 'button', text: '取消' }), ok = h('button', { cls: 'hs-al-b hs-al-d', type: 'button', text: okText });
    no.addEventListener('click', close); ok.addEventListener('click', function () { close(); onOk(); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    box.appendChild(ttl); box.appendChild(h('div', { cls: 'hs-al-r' }, no, ok)); ov.appendChild(box);
    document.body.appendChild(ov); document.addEventListener('keydown', key, true); no.focus();
  }

  function rolesCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: '職務' }),
      h('p', { cls: 'hs-desc', text: '每人填寫自己的職務，一人可有多個；每個職務各自對應 ECP 任務，職務與任務不必一對一。' }));
    var choices = taskChoices();
    S.roles.forEach(function (r) {
      var sel = picker(r, choices, function (key) { saveRoles(S.roles.map(function (x) { return x.id === r.id ? { id: x.id, name: x.name, task: key } : x; }), '職務對應已儲存'); });
      card.appendChild(h('div', { cls: 'hs-role2' },
        h('div', { cls: 'hs-l1' }, h('b', { text: r.name }), h('span', { text: '對應 ECP 任務' }),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除職務「' + r.name + '」？', '移除', function () { saveRoles(S.roles.filter(function (x) { return x.id !== r.id; }), '已移除職務'); }); } } })),
        sel));
    });
    var inp = h('input', { type: 'text', placeholder: '新增職務，例如：倉管', maxLength: 40 });
    var add = function () {
      var v = inp.value.trim(); if (!v) return;
      if (S.roles.some(function (x) { return x.name === v; })) { setMsg('roles', '已有同名職務', false); render(); return; }
      saveRoles(S.roles.concat([{ id: 'r' + Date.now().toString(36), name: v, task: '' }]), '已新增職務');
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增', on: { click: add } }), msgEl('roles')));
    return card;
  }
  function saveRoles(next, okText) {
    setMsg('roles', '儲存中…', true); render();
    setPref('settings-roles', { roles: next }).then(function (back) { S.roles = back.roles; setMsg('roles', okText + '（已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('roles', '儲存失敗：' + String(e.message || e) + '。畫面維持原狀。', false); render(); });
  }


  /* ---------- ECP 本機中繼登入（帳密不送雲端） ---------- */
  var ECP_RELAY = 'http://127.0.0.1:8765';
  var ecpRelayTimer = null;
  function ecpRelayStyle() {
    if (document.getElementById('helm-ecp-local-login-style')) return;
    var st = document.createElement('style'); st.id = 'helm-ecp-local-login-style';
    st.textContent = [
      '.hs-ecp-login{box-sizing:border-box;max-width:100%;margin-top:20px;padding-top:18px;border-top:1px solid var(--border,#38383a);color:var(--text-primary,#f5f5f7);font-family:inherit}',
      '.hs-ecp-login *{box-sizing:border-box}',
      '.hs-ecp-login .el-head{display:flex;align-items:center;gap:10px;min-height:44px}',
      '.hs-ecp-login .el-icon{display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;border-radius:11px;background:var(--accent-soft,rgba(10,132,255,.18));color:var(--accent,#0a84ff)}',
      '.hs-ecp-login .el-icon svg{width:19px;height:19px}',
      '.hs-ecp-login .el-heading{min-width:0;flex:1}.hs-ecp-login .el-title{font-size:16px;font-weight:700;line-height:1.25;letter-spacing:-.01em}',
      '.hs-ecp-login .el-sub{margin-top:2px;color:var(--text-tertiary,#98989d);font-size:12.5px;line-height:1.4}',
      '.hs-ecp-login .el-status{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;max-width:46%;padding:6px 10px;border:1px solid var(--border,#38383a);border-radius:999px;background:var(--surface-muted,#1c1c1e);color:var(--text-tertiary,#98989d);font-size:12px;font-weight:600;line-height:1.25;text-align:left}',
      '.hs-ecp-login .el-status:before{content:"";width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:var(--warning,#ffd60a)}',
      '.hs-ecp-login .el-status.on{color:var(--success,#30d158);border-color:color-mix(in srgb,var(--success,#30d158) 42%,transparent);background:color-mix(in srgb,var(--success,#30d158) 11%,transparent)}',
      '.hs-ecp-login .el-status.on:before{background:var(--success,#30d158)}',
      '.hs-ecp-login form{margin-top:14px}',
      '.hs-ecp-login .el-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}',
      '.hs-ecp-login .el-field{display:block;min-width:0}.hs-ecp-login .el-field>span{display:block;margin:0 0 6px 2px;color:var(--text-tertiary,#98989d);font-size:12.5px;font-weight:600}',
      '.hs-ecp-login input[type=text],.hs-ecp-login input[type=password],.hs-ecp-login select{width:100%;height:44px;margin:0;padding:0 12px;border:1px solid var(--border,#38383a);border-radius:12px;background:var(--surface-muted,#1c1c1e);color:var(--text-primary,#f5f5f7);font:inherit;font-size:14.5px;outline:none;transition:border-color .15s,box-shadow .15s,background .15s}',
      '.hs-ecp-login input::placeholder{color:var(--text-quaternary,#636366)}',
      '.hs-ecp-login input:focus,.hs-ecp-login select:focus{border-color:var(--accent,#0a84ff);box-shadow:0 0 0 3px var(--accent-soft,rgba(10,132,255,.2))}',
      '.hs-ecp-login .el-pw{position:relative}.hs-ecp-login .el-pw input{padding-right:44px}',
      '.hs-ecp-login .el-eye{position:absolute;right:0;top:0;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:11px;background:transparent;color:var(--text-tertiary,#98989d);cursor:pointer;font-size:16px}',
      '.hs-ecp-login .el-eye:hover{background:var(--surface-hover,#2c2c2e);color:var(--text-primary,#f5f5f7)}',
      '.hs-ecp-login .el-bottom{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:12px;margin-top:12px}',
      '.hs-ecp-login .el-rem{display:flex;align-items:center;gap:8px;min-height:44px;color:var(--text-secondary,#ebebf5);font-size:13.5px;cursor:pointer;white-space:nowrap}',
      '.hs-ecp-login .el-rem input{appearance:none;-webkit-appearance:none;width:44px;height:44px;margin:0 0 0 -13px;display:grid;place-items:center;background:transparent;border:0;cursor:pointer}.hs-ecp-login .el-rem input:before{content:"";width:18px;height:18px;border:1.5px solid var(--border,#38383a);border-radius:5px;background:var(--surface-muted,#1c1c1e)}.hs-ecp-login .el-rem input:checked:before{background:var(--accent,#0a84ff);border-color:var(--accent,#0a84ff);box-shadow:inset 0 0 0 3px var(--surface-muted,#1c1c1e)}',
      '.hs-ecp-login .el-actions{display:flex;align-items:center;gap:12px;margin-top:14px}',
      '.hs-ecp-login .el-note{display:flex;align-items:flex-start;gap:7px;flex:1;min-width:0;margin:0;color:var(--text-tertiary,#98989d);font-size:12.5px;line-height:1.5}',
      '.hs-ecp-login .el-note svg{width:15px;height:15px;flex:0 0 15px;margin-top:2px;color:var(--success,#30d158)}',
      '.hs-ecp-login .el-go{min-width:112px;height:44px;padding:0 24px;border:0;border-radius:12px;background:var(--accent,#0a84ff);color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer;transition:filter .15s,transform .15s}',
      'html[data-helm-theme="christmas"] .hs-ecp-login .el-go{color:#241a05}',
      '.hs-ecp-login .el-go:hover:not(:disabled){filter:brightness(1.08)}.hs-ecp-login .el-go:active:not(:disabled){transform:scale(.98)}',
      '.hs-ecp-login :disabled{opacity:.48;cursor:not-allowed}.hs-ecp-login .el-eye:disabled{opacity:.35}',
      '.hs-ecp-login .el-msg{min-height:0;margin:0;color:var(--danger,#ff453a);font-size:13px;line-height:1.5}',
      '.hs-ecp-login .el-msg:not(:empty){margin-top:10px}',
      '@media(max-width:560px){.hs-ecp-login .el-head{align-items:flex-start;flex-wrap:wrap}.hs-ecp-login .el-status{max-width:calc(100% - 46px);margin-left:46px}.hs-ecp-login .el-grid{grid-template-columns:minmax(0,1fr)}.hs-ecp-login .el-actions{align-items:stretch;flex-direction:column}.hs-ecp-login .el-go{width:100%}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function ecpRelayFetch(path, opts) {
    opts = opts || {};
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, opts.timeout || 1800) : null;
    var init = {
      method: opts.method || 'GET',
      headers: { 'X-HELM-ECP-Relay': '1' },
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: ctl ? ctl.signal : undefined
    };
    if (opts.body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    /* Chrome Private Network Access：明示只連本機，不連區網其他裝置。 */
    try { init.targetAddressSpace = 'local'; } catch (e) {}
    return fetch(ECP_RELAY + path, init).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok || !j) throw new Error((j && j.message) || ('本機中繼回應 ' + r.status));
        return j;
      });
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function ecpLoginPanel() {
    ecpRelayStyle();
    var status = h('div', { cls: 'el-status', text: '偵測中' });
    status.setAttribute('role', 'status');
    var user = h('input', { type: 'text', autocomplete: 'username', placeholder: 'ECP 登入名稱' });
    var pass = h('input', { type: 'password', autocomplete: 'current-password' });
    var eye = h('button', { cls: 'el-eye', type: 'button', text: '👁' });
    eye.setAttribute('aria-label', '顯示密碼');
    eye.addEventListener('click', function () { pass.type = pass.type === 'password' ? 'text' : 'password'; });
    var remember = h('input', { type: 'checkbox' });
    try {
      var saved = localStorage.getItem('helm-ecp-username');
      if (saved) { user.value = saved; remember.checked = true; }
    } catch (e) {}
    var go = h('button', { cls: 'el-go', type: 'submit', text: '登入 ECP' });
    var msg = h('p', { cls: 'el-msg' });
    var fields = [user, pass, remember, eye, go];
    var busy = false;
    function setState(on, text, ok) {
      fields.forEach(function (f) { f.disabled = !on || busy; });
      status.className = 'el-status' + (ok ? ' on' : '');
      status.textContent = text;
    }
    function check() {
      if (busy) return;
      ecpRelayFetch('/status').then(function (s) {
        if (s.intranet) setState(true, s.has_credential
          ? '公司內網 · 已保存登入'
          : '公司內網 · 可登入', true);
        else setState(false, '不在公司內網', false);
      }).catch(function () {
        setState(false, '未連上本機中繼', false);
      });
    }
    var form = h('form', { autocomplete: 'off' },
      h('div', { cls: 'el-grid' },
        h('label', { cls: 'el-field' }, h('span', { text: '登入名稱' }), user),
        h('label', { cls: 'el-field' }, h('span', { text: '密碼' }), h('div', { cls: 'el-pw' }, pass, eye))),
      h('div', { cls: 'el-bottom' },
        h('label', { cls: 'el-rem' }, remember, '記住登入名')),
      h('div', { cls: 'el-actions' },
        h('p', { cls: 'el-note', innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>帳密只存這台電腦的鑰匙圈，不送雲端、不進 Supabase／GitHub；不在公司內網不登入、不同步。</span>' }),
        go), msg);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy || go.disabled) return;
      var u = user.value.trim(), pw = pass.value;
      if (!u || !pw) { msg.textContent = '登入名稱與密碼都要填。'; return; }
      try {
        if (remember.checked) localStorage.setItem('helm-ecp-username', u);
        else localStorage.removeItem('helm-ecp-username');
      } catch (err) {}
      busy = true; setState(true, '登入本機中繼中…', true); msg.textContent = '';
      /* 帳密只 POST 到這台電腦的 127.0.0.1 中繼，不經 Supabase／GitHub。 */
      ecpRelayFetch('/login', { method: 'POST', timeout: 15000, body: { u: u, p: pw } })
        .then(function (s) { msg.style.color = 'var(--success,#30d158)'; msg.textContent = s.message || '登入完成。'; })
        .catch(function (err) {
          msg.style.color = 'var(--danger,#ff453a)';
          msg.textContent = '登入未完成：' + String(err && err.message || err) + '。已停止，不會自動重試。';
        })
        .then(function () { busy = false; pass.value = ''; check(); });
    });
    var panel = h('div', { cls: 'hs-ecp-login' },
      h('div', { cls: 'el-head' },
        h('div', { cls: 'el-icon', innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="M9.5 12l2 2 3.5-4"/></svg>' }),
        h('div', { cls: 'el-heading' },
          h('div', { cls: 'el-title', text: 'ECP 登入' }),
          h('div', { cls: 'el-sub', text: '本機中繼 · 公司內網才同步' })),
        status),
      form);
    setState(false, '偵測中', false);
    check();
    if (ecpRelayTimer) clearInterval(ecpRelayTimer);
    ecpRelayTimer = setInterval(function () {
      if (!panel.isConnected) { clearInterval(ecpRelayTimer); ecpRelayTimer = null; return; }
      check();
    }, 5000);
    return panel;
  }

  function ecpCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: copy.exportSettings }),
      h('p', { cls: 'hs-desc', text: 'ECP 匯出的負責人、負責部門與任務清單。任務為通則，不綁定個人。' }));
    var owner = (S.profile && S.profile.ecp_responsible_person) || (S.exp && S.exp.ecp_owner) || '';
    var dept = (S.profile && S.profile.ecp_department) || (S.exp && S.exp.ecp_department) || '';
    var fo = h('input', { type: 'text', value: owner, maxLength: 60 }), fd = h('input', { type: 'text', value: dept, maxLength: 60 });
    var manual = h('div', null,
      h('div', { cls: 'hs-fields' }, h('label', { text: 'ECP 負責人' }, fld(fo)), h('label', { text: 'ECP 負責部門' }, fld(fd))),
      h('div', { cls: 'hs-add' }, h('button', { cls: 'hs-btn hs-sub', text: '儲存負責人與部門', on: { click: function () { saveIdentity(fo.value.trim(), fd.value.trim()); } } }), msgEl('ident')));
    card.appendChild(manual);
    card.appendChild(h('p', { cls: 'hs-desc', text: 'ECP 任務（共 ' + S.tasks.filter(function (t) { return t.is_active; }).length + ' 個' + '）' }));
    var cur = thisMonth(), shown = 0;
    S.tasks.filter(function (t) { return t.is_active; }).forEach(function (t) {
      var m = monthly(t.name); /* 全部任務顯示，含多個月份/臨時任務 */
      shown++;
      var on = m ? autoOn(m.suffix) : false;
      var sw = h('input', { type: 'checkbox', checked: on, disabled: !m, title: m ? '' : '名稱以 YYYYMM 開頭的任務才能每月自動產生' });
      sw.addEventListener('change', function () { saveAuto(m.suffix, sw.checked); });
      var row = h('div', { cls: 'hs-row' },
        h('div', { cls: 'hs-grow' }, h('b', { text: t.name })),
        h('div', { cls: 'hs-ctl' }, h('label', { cls: 'hs-sw' }, '每月自動產生', sw),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { iosAlert('移除「' + t.name + '」？', '移除', function () { removeTask(t); }); } } })));
      card.appendChild(row);
    });
    var inp = h('input', { type: 'text', placeholder: '新增 ECP 任務，例如：採購案件處理', maxLength: 80 });
    var add = function () { var v = inp.value.trim(); if (v) addTask(v); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, fld(inp), h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增 ECP 任務', on: { click: add } })));
    var tm = S.msg.tasks; if (tm && !tm.ok) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: tm.t }));
    card.appendChild(ecpLoginPanel());
    return card;
  }
  function saveIdentity(owner, dept) {
    var u = me();
    if (!owner || !dept) { setMsg('ident', '負責人與負責部門都要填', false); render(); return; }
    setMsg('ident', '儲存中…', true); render();
    var now = new Date().toISOString();
    api('user_work_profiles?user_uuid=eq.' + u, { method: 'PATCH', prefer: 'return=representation', body: { ecp_responsible_person: owner, ecp_department: dept, updated_at: now } })
      .then(function (a) {
        if (!a || a.length !== 1 || a[0].ecp_responsible_person !== owner || a[0].ecp_department !== dept) throw new Error('工作身分讀回不符');
        return api('user_export_settings?user_uuid=eq.' + u + '&export_profile=eq.ecp', { method: 'PATCH', prefer: 'return=representation', body: { ecp_owner: owner, ecp_department: dept, updated_at: now } });
      })
      .then(function (b) {
        if (!b || b.length !== 1 || b[0].ecp_owner !== owner || b[0].ecp_department !== dept) throw new Error('匯出設定讀回不符');
        return loadAll();
      })
      .then(function () { setMsg('ident', '已儲存（工作身分與 ECP 匯出設定都已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('ident', '儲存失敗：' + String(e.message || e) + '。請重新整理後確認目前值。', false); return loadAll().then(render); });
  }
  function saveAuto(suffix, on) {
    var cur = S.auto && S.auto.suffixes ? S.auto.suffixes : {};
    var next = {}; Object.keys(cur).forEach(function (k) { next[k] = cur[k]; });
    /* record every monthly suffix currently shown so defaults stay stable after the first save */
    S.tasks.forEach(function (t) { var m = monthly(t.name); if (m && t.is_active && !Object.prototype.hasOwnProperty.call(next, m.suffix)) next[m.suffix] = true; });
    next[suffix] = !!on;
    setMsg('tasks', '儲存中…', true); render();
    setPref('settings-ecp-auto', { suffixes: next }).then(function (back) { S.auto = back; setMsg('tasks', on ? '已開啟每月自動產生' : '已關閉每月自動產生，這個任務變成臨時任務', true); render(); })
      .catch(function (e) { setMsg('tasks', '儲存失敗：' + String(e.message || e), false); loadAll().then(render); });
  }
  function addTask(name) {
    var u = me();
    if (S.tasks.some(function (t) { return t.name === name && t.is_active; })) { setMsg('tasks', '已有同名任務', false); render(); return; }
    setMsg('tasks', '儲存中…', true); render();
    var ex = S.tasks.filter(function (t) { return t.name === name; })[0];
    var p = ex ? api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + ex.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: true, updated_at: new Date().toISOString() } })
      : api('user_ecp_tasks', { method: 'POST', prefer: 'return=representation', body: { user_uuid: u, name: name, is_active: true, sort_order: 0 } });
    p.then(function (a) { if (!a || a.length !== 1 || a[0].name !== name || !a[0].is_active) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已新增任務「' + name + '」（已讀回確認）', true); render(); })
      .catch(function (e) { setMsg('tasks', '新增失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }
  function removeTask(t) {
    var u = me();
    setMsg('tasks', '儲存中…', true); render();
    api('user_ecp_tasks?user_uuid=eq.' + u + '&id=eq.' + t.id, { method: 'PATCH', prefer: 'return=representation', body: { is_active: false, updated_at: new Date().toISOString() } })
      .then(function (a) { if (!a || a.length !== 1 || a[0].is_active !== false) throw new Error('讀回不符'); return loadAll(); })
      .then(function () { setMsg('tasks', '已移除任務「' + t.name + '」（停用，不再出現在清單）；歷史工時紀錄不動', true); render(); })
      .catch(function (e) { setMsg('tasks', '移除失敗：' + String(e.message || e), false); return loadAll().then(render); });
  }


  /* ---------- Google 日曆連結（航行日誌雙向同步） ---------- */
  var GCAL_FN = SUPA + '/functions/v1/worklog-google-sync';
  var GCAL_CB = 'https://qqweasdzxc.github.io/HELM/google-calendar-connect.html';
  function fmtWhen(x) {
    try { return new Date(x).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return x; }
  }
  var GCAL_INTENT = 'helm-google-calendar-intent-v2';
  var GCAL_MEMBER_SCOPE = 'https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events.owned';
  function gcalRequest(s, action) {
    return fetch(GCAL_FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: action }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (!r.ok || !j) throw new Error((j && j.code) || ('HTTP ' + r.status)); return j; }); });
  }
  function loadGcal() {
    var s = session(true);
    if (!s) { S.gcal = { loaded: true, err: '登入已過期' }; return Promise.resolve(); }
    return gcalRequest(s, 'status')
      .then(function (j) { if (j.owner !== s.u) throw new Error('OWNER_MISMATCH'); S.gcal = { loaded: true, owner: j.owner, mode: j.calendarMode || '', status: j.status || 'disconnected', calendarName: j.calendarName || '', lastSyncedAt: j.lastSyncedAt || '', error: j.error || '' }; })
      .catch(function (e) { S.gcal = { loaded: true, err: String(e.message || e) }; });
  }
  function gcalConnect() {
    var s = session(true), g = S.gcal || {};
    if (!s || g.owner !== s.u || (g.mode !== 'captain' && g.mode !== 'member')) return;
    try { sessionStorage.setItem(GCAL_INTENT, JSON.stringify({ kind: 'calendar', owner: s.u, mode: g.mode, at: Date.now() })); }
    catch (_) { setMsg('gcal', '此瀏覽器無法保留連結狀態，請在一般分頁重開 HELM。', false); render(); return; }
    var url = SUPA + '/auth/v1/authorize?provider=google'
      + '&redirect_to=' + encodeURIComponent(GCAL_CB)
      + '&scopes=' + encodeURIComponent(g.mode === 'member' ? GCAL_MEMBER_SCOPE : 'https://www.googleapis.com/auth/calendar')
      + '&access_type=offline&prompt=consent' + (g.mode === 'member' ? '&include_granted_scopes=false' : '');
    window.location.assign(url);
  }
  var gcalDisconnecting = false;
  function gcalDisconnect() {
    var s = session(true), g = S.gcal || {};
    if (!s || s.u !== g.owner || g.mode !== 'member' || g.status !== 'connected' || gcalDisconnecting) return;
    if (!window.confirm('要停止 HELM 與你選的日曆同步嗎？Google 日曆與既有行程會保留。')) return;
    gcalDisconnecting = true; render();
    gcalRequest(s, 'disconnect').then(function (j) {
      if (j.status !== 'disconnected' || j.owner !== s.u) throw new Error('DISCONNECT_UNCONFIRMED');
      return loadGcal();
    }).then(function () { setMsg('gcal', '已停止同步，Google 日曆與既有行程保留。', true); })
      .catch(function (e) { setMsg('gcal', e.message === 'CONNECTION_BUSY' ? '正在同步，請稍後再解除連結。' : '無法確認是否已解除，請重開航行設定確認。', false); return loadGcal(); })
      .finally(function () { gcalDisconnecting = false; render(); });
  }
  function gcalCard() {
    var g = S.gcal || {};
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: 'Google 日曆連結' }),
      h('p', { cls: 'hs-desc', text: g.mode === 'member' ? '授權後，請選一本你擁有的日曆（例如先在 Google 新增「HELM 航行日誌」），HELM 只同步你選的這一本，不碰其他日曆。主日曆和別人分享的日曆不能選。' : '連結後，航行日誌的工時會雙向同步到 Google 日曆：卡片上的日期會排成有時段的事件，事前 10 分鐘提醒；同步在背景進行。' }));
    if (!g.loaded) card.appendChild(h('p', { cls: 'hs-desc', text: '讀取連結狀態中…' }));
    else if (g.err) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: '狀態讀取失敗：' + g.err }));
    else if (g.status === 'connected') {
      card.appendChild(h('p', { cls: 'hs-desc', text: '已連結' + (g.calendarName ? '：' + g.calendarName : '') + (g.lastSyncedAt ? '，最近同步 ' + fmtWhen(g.lastSyncedAt) : '') }));
      if (g.error) card.appendChild(h('p', { cls: 'hs-msg hs-err', text: g.error }));
    } else card.appendChild(h('p', { cls: 'hs-desc', text: '尚未連結。' }));
    if (g.mode === 'member' || g.mode === 'captain') {
      card.appendChild(h('div', { cls: 'hs-add' },
        h('button', { cls: 'hs-btn hs-go hw-primary', disabled: gcalDisconnecting, text: g.status === 'connected' ? '重新連結 Google 日曆' : '連結 Google 日曆', on: { click: gcalConnect } }),
        g.mode === 'member' && g.status === 'connected' ? h('button', { cls: 'hs-btn', disabled: gcalDisconnecting, text: gcalDisconnecting ? '正在解除…' : '解除連結', on: { click: gcalDisconnect } }) : null));
    } else if (g.loaded && !g.err) card.appendChild(h('p', { cls: 'hs-note', text: '此帳號尚未開放 Google 日曆連結。' }));
    var m = S.msg.gcal;
    if (m) { var note = h('p', { cls: m.ok ? 'hs-msg' : 'hs-msg hs-err', text: m.t }); note.setAttribute('role','status'); card.appendChild(note); }
    return card;
  }

  var DRIVE_FN = SUPA + '/functions/v1/helm-member-drive?operation=';
  var DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  function driveRequest(s, op, body) {
    return fetch(DRIVE_FN + op, {method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+s.t,'Content-Type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body||{}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
      .then(function(res){return res.json().then(function(j){if(!res.ok)throw Object.assign(new Error('DRIVE_STATUS_UNAVAILABLE'),{code:j&&j.code});return j;});});
  }
  function loadDrive() {
    var s = session(true);
    if(!s || S.gcal.mode !== 'member') return Promise.resolve();
    return driveRequest(s,'drive-status').then(function(data){S.drive={owner:s.u,status:data.status};}).catch(function(){S.drive={owner:s.u,status:'unavailable'};});
  }
  function connectDrive(){
    var s=session(true), d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status==='unavailable')return;
    try {sessionStorage.setItem(GCAL_INTENT,JSON.stringify({kind:'drive',owner:s.u,mode:'member',at:Date.now()}));}
    catch (_) {setMsg('drive','請在一般瀏覽器分頁重開 HELM 再試。',false);render();return;}
    window.location.assign(SUPA+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(GCAL_CB)+'&scopes='+encodeURIComponent(DRIVE_SCOPE)+'&access_type=offline&prompt=consent&include_granted_scopes=false');
  }
  var driveBusy=false;
  function disconnectDrive(){
    var s=session(true),d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status!=='connected'||driveBusy||!window.confirm('解除後不會刪除雲端硬碟原檔；之後可重新連結以選取新文件。要解除嗎？'))return;
    driveBusy=true; render();
    driveRequest(s,'drive-disconnect').then(function(data){if(data.status!=='disconnected')throw new Error('DRIVE_STATUS_UNCONFIRMED');return loadDrive();})
      .then(function(){setMsg('drive','已解除連結，Google Drive 檔案保留。',true);})
      .catch(function(){setMsg('drive','無法確認是否解除，請重開航行設定確認。',false);return loadDrive();})
      .finally(function(){driveBusy=false;render();});
  }
  function driveCard(){
    var d=S.drive||{},card=h('section',{cls:'hs-card'},h('h2',{text:'Google 雲端硬碟'}),h('p',{cls:'hs-desc',text:'連結後可從自己的雲端硬碟選擇文件加入知識庫。這次不會變更任務與留言附件的存放位置。'}));
    if(d.status==='unavailable'){card.appendChild(h('p',{cls:'hs-note',text:'目前無法讀取連結狀態。'}));return card;}
    if(!d.status){card.appendChild(h('p',{cls:'hs-note',text:'正在讀取連結狀態…'}));return card;}
    if(d.status==='connected')card.appendChild(h('p',{cls:'hs-desc',text:'已連結，可選擇文件加入知識庫'}));
    if(d.status==='pending')card.appendChild(h('p',{cls:'hs-note',text:'先前未完成，請重新連結。'}));
    card.appendChild(h('div',{cls:'hs-add'},h('button',{cls:'hs-btn hs-go hw-primary',disabled:driveBusy,text:d.status==='connected'?'重新連結 Google 雲端硬碟':'連結 Google 雲端硬碟',on:{click:connectDrive}}),d.status==='connected'?h('button',{cls:'hs-btn',disabled:driveBusy,text:'解除雲端硬碟連結',on:{click:disconnectDrive}}):null));
    var m=S.msg.drive;
    if(m){var p=h('p',{cls:m.ok?'hs-msg':'hs-msg hs-err',text:m.t});p.setAttribute('role','status');card.appendChild(p);}
    return card;
  }
  var pickerBusy=false, gapiPromise=null;
  function loadGapi(){
    if(gapiPromise)return gapiPromise;
    gapiPromise=new Promise(function(resolve,reject){
      var el=document.createElement('script'); el.src='https://apis.google.com/js/api.js'; el.async=true;
      el.onload=function(){try{gapi.load('picker',{callback:resolve,onerror:function(){reject(new Error('GAPI_UNAVAILABLE'));},timeout:10000,ontimeout:function(){reject(new Error('GAPI_TIMEOUT'));}});}catch(e){gapiPromise=null;reject(e);}};
      el.onerror=function(){gapiPromise=null;reject(new Error('GAPI_UNAVAILABLE'));};
      document.head.appendChild(el);
    });
    return gapiPromise;
  }
  function pickKnowledge(){
    var s=session(true), d=S.drive;
    if(!s||!d||d.owner!==s.u||d.status!=='connected'||pickerBusy)return;
    pickerBusy=true; setMsg('kb','正在開啟 Google 檔案選擇…',true); render();
    var cfg=null;
    driveRequest(s,'drive-picker-token').then(function(j){ if(!j||!j.developerKey||!j.appId||!j.accessToken)throw Object.assign(new Error('cfg'),{code:'PICKER_NOT_CONFIGURED'}); cfg=j; return loadGapi(); }).then(function(){
      return new Promise(function(resolve,reject){
        var view=new google.picker.DocsView(google.picker.ViewId.DOCS); view.setSelectFolderEnabled(false);
        var picker=new google.picker.PickerBuilder().setAppId(cfg.appId).setDeveloperKey(cfg.developerKey).setOAuthToken(cfg.accessToken).addView(view).setOrigin(location.origin).enableFeature(google.picker.Feature.MULTISELECT_ENABLED).setMaxItems(5).setCallback(function(data){
          if(data.action===google.picker.Action.PICKED)resolve(data.docs.map(function(x){return x.id;}));
          else if(data.action===google.picker.Action.CANCEL)reject(Object.assign(new Error('cancel'),{code:'PICK_CANCELLED'}));
        }).build();
        picker.setVisible(true);
      });
    }).then(function(ids){
      if(!ids.length||ids.length>5)throw Object.assign(new Error('bad'),{code:'BAD_PICK'});
      setMsg('kb','正在加入選取的文件…',true); render();
      return driveRequest(s,'drive-pick-register',{fileIds:ids}).then(function(j){
        if(j&&j.status==='saved')setMsg('kb','已加入 '+j.imported+' 份文件'+(j.existing?'（'+j.existing+' 份之前已加入）':'')+'。',true);
        else throw new Error('PICK_SAVE_UNCONFIRMED');
      });
    }).catch(function(e){
      var c=e&&e.code;
      setMsg('kb', c==='PICK_CANCELLED' ? '已取消選擇。' : c==='BAD_PICK' ? '一次最多選 5 份文件，這批未加入。' : c==='PICK_UNSUPPORTED_TYPE' ? '目前只支援 Google 文件、純文字或 Markdown；這批未加入，請重新選擇。' : c==='PICK_TOO_LARGE' ? '文件超過大小上限（384KB 文字），這批未加入。' : c==='PICKER_NOT_CONFIGURED' ? '雲端硬碟選擇器尚未完成設定。' : '無法加入文件，請稍後再試。', false);
    }).finally(function(){pickerBusy=false; render();});
  }
  function kbCard() {
    if (S.gcal && S.gcal.mode === 'member') {
      var card=h('section',{cls:'hs-card'},h('h2',{text:'知識庫'}),h('p',{cls:'hs-desc',text:'手動選擇自己的 Google 文件、純文字或 Markdown。HELM 將文字存入你的個人知識庫，不更動原檔，不會自動產生工時建議。'}));
      if(S.drive && S.drive.status==='connected')card.appendChild(h('div',{cls:'hs-add'},h('button',{cls:'hs-btn hs-go hw-primary',disabled:pickerBusy,text:'從 Google Drive 選擇文件',on:{click:pickKnowledge}}),h('span',{cls:'hs-note',text:'一次最多 5 份；只讀你選的檔，不掃整碟。'})));
      else card.appendChild(h('p',{cls:'hs-note',text:'先連結 Google 雲端硬碟，再選擇要加入的文件。'}));
      var m=S.msg.kb;if(m){var status=h('p',{cls:m.ok?'hs-msg':'hs-msg hs-err',text:m.t});status.setAttribute('role','status');card.appendChild(status);}
      return card;
    }
    return h('section', { cls: 'hs-card' }, h('h2', { text: '知識庫' }),
      h('p', { cls: 'hs-desc', text: '文件放在你的 Google Drive，系統讀取後列出這個職務的工作；跨文件合併重複的工作，成為航行日誌的工時建議卡。' }),
      h('div', { cls: 'hs-steps' }, h('span', { text: '1 文件放在 Google Drive（原檔不動）' }), h('span', { text: '2 系統讀取列出工作' }), h('span', { text: '3 跨文件合併去重' }), h('span', { text: '4 成為工時建議卡' })),
      h('div', { cls: 'hs-note', text: '知識庫這一塊尚未接上資料，會在下一階段完成（先確認 Google Drive 授權）。目前不顯示任何示範資料。' }));
  }


  function render() {
    if (!root) return;
    /* 正在設定頁輸入時不整區重繪，延後到閒置，避免清掉未存的輸入。 */
    var ae = document.activeElement;
    if (ae && root.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && window.HelmRefresh) {
      window.HelmRefresh.whenIdle('voyage-settings', render);
      return;
    }
    var main = root.querySelector('main'); if (!main) return;
    var keepScroll = root.scrollTop;
    while (main.children.length > 1) main.removeChild(main.lastChild);
    if (!S.loaded) return;
    if (S.err) main.appendChild(h('p', { cls: 'hs-msg hs-err', text: S.err }));
    var left = h('div', { cls: 'hs-col' }), right = h('div', { cls: 'hs-col' });
    if (!S.err || S.profile || S.tasks.length) { left.appendChild(rolesCard()); left.appendChild(ecpCard()); }
    right.appendChild(gcalCard());
    if (S.gcal && S.gcal.mode === 'member') right.appendChild(driveCard());
    right.appendChild(kbCard());
    right.appendChild(h('section', { cls: 'hs-card' }, h('h2', { text: '背景重新整理間隔' }), h('p', { cls: 'hs-desc', text: '這是全站設定，已搬到「艦長大小事 → 全站設定」。' }))); 
    main.appendChild(h('div', { cls: 'hs-cols' }, left, right));
    root.scrollTop = keepScroll;
    updateExportCard();
  }

  /* ---------- page + nav wiring ---------- */
  function ensureRoot() {
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return null;
    if (!root || !root.isConnected) {
      root = h('section', { id: 'helm-settings', cls: 'tf-board' },
        h('main', { cls: 'hw-page' }, h('header', { cls: 'hw-heading' }, h('div', null, h('h1', { text: '航行設定' })))));
      board.parentElement.insertBefore(root, board.nextSibling);
      if (document.documentElement.classList.contains('helm-settings-open')) render();
    }
    return root;
  }
  function openSettings() {
    if (!ensureRoot()) return;
    document.documentElement.classList.add('helm-settings-open');
    if (navBtn) navBtn.setAttribute('aria-current', 'page');
    setExpanded(true);
    render();
    S.loaded = false; render();
    var pMain = loadAll().then(function () { return generate(); });
    S.drive=null;
    var pGcal = loadGcal().then(loadDrive);
    Promise.all([pMain, pGcal]).then(render);
    /* on phones the nav is a drawer: close it the way the app does (tap its backdrop) */
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function closeSettings() {
    if (!document.documentElement.classList.contains('helm-settings-open')) return;
    document.documentElement.classList.remove('helm-settings-open');
    if (navBtn) navBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    /* ▸/▾ 點點:只展開/收合航行設定,不進航行日誌頁 */
    var chev = e.target && e.target.closest ? e.target.closest('.helm-voyage-chevron') : null;
    if (chev) { e.preventDefault(); e.stopPropagation(); setExpanded(!expanded); return; }
    var t = e.target && e.target.closest ? e.target.closest('aside.tf-nav button, aside.tf-nav a, .helm-topbar button.tf-nav-toggle') : null;
    if (!t || t === navBtn || (navBtn && navBtn.contains(t))) return;
    if (t.classList.contains('tf-nav-toggle')) return;
    closeSettings();
    var cal = calBtn();
    /* 點航行日誌本體:進頁並展開子項;其他導航不自動收合,展開狀態記住 */
    if (cal && (t === cal || cal.contains(t))) setExpanded(true);
  }, true);
  document.addEventListener('keydown', function (e) {
    var cal = calBtn();
    if (!cal || document.activeElement !== cal) return;
    if (e.key === 'ArrowRight' && !expanded) { e.preventDefault(); setExpanded(true); }
    else if (e.key === 'ArrowLeft' && expanded) { e.preventDefault(); setExpanded(false); }
  }, true);

  function rename() {
    var a = document.querySelector('aside.tf-nav');
    if (a) {
      var w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), n, list = [];
      while ((n = w.nextNode())) if (n.data.indexOf(OLD) >= 0) list.push(n);
      list.forEach(function (x) { x.data = x.data.replace(OLD, NEW); });
    }
    var hs = document.querySelectorAll('.hw-heading h1');
    [].forEach.call(hs, function (x) { if (x.textContent === OLD) x.textContent = NEW; });
    /* 「航行設定」 sub item, directly under 「航行日誌」;▸/▾ 展開收合,狀態依帳號記住 */
    var cal = calBtn();
    if (a && cal) {
      if (!expandedLoaded) { expandedLoaded = true; expanded = loadExpanded(); }
      var chev = cal.querySelector(':scope > .helm-voyage-chevron');
      if (!chev) {
        chev = document.createElement('span');
        chev.className = 'helm-voyage-chevron';
        chev.setAttribute('aria-hidden', 'true');
        cal.appendChild(chev);
      }
      chev.title = expanded ? '收合航行設定' : '展開航行設定';
      cal.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      if (!subWrap || !subWrap.isConnected || !navBtn) {
        navBtn = cal.cloneNode(true);
        navBtn.className = cal.className.replace(/\bhelm-fn\b/g, '').trim() + ' helm-nav-settings';
        navBtn.removeAttribute('aria-current'); navBtn.removeAttribute('style');
        navBtn.textContent = copy.settings;
        navBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openSettings(); });
        subWrap = h('div', { cls: 'helm-sub-wrap' + (expanded ? ' hs-exp' : '') }, navBtn);
      }
      if (cal.nextSibling !== subWrap) cal.parentNode.insertBefore(subWrap, cal.nextSibling);
      /* same flex order as 航行日誌 (ties keep DOM order, so it stays right below it, also after drag reorder) */
      if (subWrap.style.order !== cal.style.order) subWrap.style.order = cal.style.order;
    }
  }
  var subWrap = null, expanded = false, expandedLoaded = false;
  function expandedKey() {
    var s = session(true);
    return 'helm.voyage-nav-expanded.v1:' + (s && s.u ? s.u : 'anon');
  }
  function loadExpanded() {
    try { return localStorage.getItem(expandedKey()) === '1'; } catch (e) { return false; }
  }
  function calBtn() {
    var a = document.querySelector('aside.tf-nav'); if (!a) return null;
    return [].filter.call(a.children, function (b) { return b.tagName === 'BUTTON' && b.textContent.indexOf(NEW) >= 0 && !b.classList.contains('helm-nav-settings'); })[0] || null;
  }
  function setExpanded(v) {
    expanded = !!v; expandedLoaded = true;
    try { localStorage.setItem(expandedKey(), expanded ? '1' : '0'); } catch (e) {}
    if (subWrap) subWrap.classList.toggle('hs-exp', expanded);
    var cal = calBtn();
    if (cal) {
      cal.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      var chev = cal.querySelector(':scope > .helm-voyage-chevron');
      if (chev) { chev.title = expanded ? '收合航行設定' : '展開航行設定'; }
    }
  }

  /* monthly generation also runs once when the app opens (bounded wait for login, max 20 tries) */
  var bootTries = 0;
  function boot() {
    if (!me()) { if (bootTries++ < 20) setTimeout(boot, 1500); return; }
    loadAll().then(generate).then(function () { if (document.documentElement.classList.contains('helm-settings-open')) render(); });
  }
  setTimeout(boot, 2500);

  // Worklog dialogs
  var CLS = 'helm-endtime-85';
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function updateEndTime(d) {
    var timeInput = d.querySelector('input[type="time"]');
    var tag = d.querySelector('.' + CLS);
    if (!timeInput) { if (tag) tag.remove(); return; }
    var hoursInput = null;
    d.querySelectorAll('label').forEach(function (l) {
      if (!hoursInput && l.textContent.indexOf('時數') === 0) hoursInput = l.querySelector('input[type="number"]');
    });
    var label = timeInput.closest('label');
    if (!label || !hoursInput) { if (tag) tag.remove(); return; }
    var m = /^(\d{2}):(\d{2})$/.exec(timeInput.value || '');
    var h = parseFloat(hoursInput.value);
    var text = '';
    if (m && isFinite(h) && h > 0) {
      var total = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Math.round(h * 60);
      var day = Math.floor(total / 1440), mins = total % 1440;
      text = copy.endTime + (day > 0 ? copy.nextDay : '') + two(Math.floor(mins / 60)) + ':' + two(mins % 60);
    }
    if (!text) { if (tag) tag.remove(); return; }
    if (!tag) {
      tag = document.createElement('small');
      tag.className = CLS;
      tag.style.cssText = 'display:block;margin:-4px 0 8px;opacity:.85';
      label.insertAdjacentElement('afterend', tag);
    } else if (tag.previousElementSibling !== label) {
      label.insertAdjacentElement('afterend', tag);
    }
    if (tag.textContent !== text) tag.textContent = text;
  }
  function updateLeaveFields(d) {
    var h2 = d.querySelector('header h2');
    var leaveNew = !!h2 && h2.textContent.trim() === copy.leave;
    d.querySelectorAll('label').forEach(function (l) {
      var t = l.textContent.trim();
      var target = t.indexOf(copy.leaveName) === 0 || t.indexOf(copy.recordType) === 0;
      l.classList.toggle('helm-hide-86', leaveNew && target);
    });
  }

  // Calendar status and export
  var cache = null, at = 0, inflight = null;
  function load() {
    if (cache && Date.now() - at < 60000) return Promise.resolve(cache);
    if (inflight) return inflight;
    var s = session(false);
    if (!s) return Promise.resolve(null);
    inflight = fetch(GCAL_FN, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status' }), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (j) { cache = j || {}; at = Date.now(); inflight = null; return cache; })
      .catch(function () { inflight = null; return null; });
    return inflight;
  }
  function textFor(j) {
    if (!j) return null;
    if (j.status === 'connected') {
      var s = 'Google 日曆已連結' + (j.calendarName ? '：' + j.calendarName : '') + (j.lastSyncedAt ? '，最近同步 ' + fmtWhen(j.lastSyncedAt) : '') + '。';
      if (j.error) s += '最近一次同步有問題：' + j.error;
      return s;
    }
    return 'Google 日曆尚未連結，請到「設定」的 Google 日曆連結卡連結。';
  }
  var busy = false;
  function updateSyncStatus() {
    if (busy) return;
    var p = document.querySelector('.hw-page .hw-sync + p');
    if (!p || p.getAttribute('data-hig89') === '1') return;
    if (p.textContent.indexOf('同步診斷中') < 0) return;
    busy = true;
    load().then(function (j) {
      busy = false;
      var s = textFor(j);
      var q = document.querySelector('.hw-page .hw-sync + p');
      if (s && q && q.textContent.indexOf('同步診斷中') >= 0) { q.setAttribute('data-hig89', '1'); q.textContent = s; }
    });
  }
  function origBtn() {
    var bs = document.querySelectorAll('.hw-page .hw-monthline button');
    for (var i = 0; i < bs.length; i++) if ((bs[i].textContent || '').indexOf('下載 ECP') >= 0) return bs[i];
    return null;
  }
  function statText() {
    var m = document.querySelector('.hw-page .hw-monthline > span');
    return m ? m.textContent.trim() : '';
  }
  function setLine(card) {
    var s = statText();
    var line = card.querySelector('.hig91-stat');
    var value = s ? copy.exportMonth + s : copy.visitLog;
    if (line.textContent !== value) line.textContent = value;
  }
  /* 提醒（不擋下載、不改資料）：本次匯出的月份裡，任務欄（ECP 任務名稱快照）是空的工時。 */
  function monthOf() {
    var m = /(\d{4})-(\d{2})/.exec(statText());
    return m ? [m[1], m[2]] : null;
  }
  function emptyEcp(ym) {
    var s = session(true);
    if (!s || !ym) return Promise.resolve(null);
    var y = +ym[0], mo = +ym[1];
    var from = ym[0] + '-' + ym[1] + '-01';
    var ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1;
    var to = ny + '-' + (nm < 10 ? '0' : '') + nm + '-01';
    var url = SUPA + '/rest/v1/work_entries?user_uuid=eq.' + s.u + '&work_date=gte.' + from + '&work_date=lt.' + to +
      '&status=neq.deleted&deleted_at=is.null&select=work_date,title,ecp_task_name_snapshot,event_type,started_at&order=work_date.asc,started_at.asc,id.asc';
    return fetch(url, { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t }, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows)) return null;
        return rows.filter(function (e) { return String(e.event_type || '').toUpperCase() !== 'LEAVE' && !String(e.ecp_task_name_snapshot || '').trim(); })
          .map(function (e) { return e.work_date.slice(5).replace('-', '/') + ' ' + (e.title || '（無名稱）'); });
      })
      .catch(function () { return null; });
  }
  function buildCard() {
    var card = document.createElement('section');
    card.className = 'hs-card'; card.id = 'hig91-ecp';
    var h2 = document.createElement('h2'); h2.textContent = copy.exportTitle;
    var d = document.createElement('p'); d.className = 'hs-desc';
    d.textContent = '下載航行日誌的 ECP 匯入檔（原格式）。月份跟著航行日誌上選的日期走，一個月用一次即可。';
    var stat = document.createElement('p'); stat.className = 'hs-desc hig91-stat';
    var row = document.createElement('div'); row.className = 'hs-add';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'hs-btn hs-go hw-primary'; b.textContent = copy.exportDownload;
    var msg = document.createElement('p'); msg.className = 'hs-msg hig91-msg';
    var warn = document.createElement('p'); warn.className = 'hs-msg hs-err hig91-warn'; warn.style.display = 'none';
    row.appendChild(b); row.appendChild(msg);
    card.appendChild(h2); card.appendChild(d); card.appendChild(stat); card.appendChild(row); card.appendChild(warn);
    b.addEventListener('click', function () {
      var o = origBtn();
      setLine(card);
      if (!o) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = copy.visitLog; return; }
      if (o.disabled) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = '資料讀取中或處理中，請稍後再按。'; return; }
      msg.className = 'hs-msg hig91-msg'; msg.textContent = '產生中…'; b.disabled = true;
      warn.style.display = 'none'; warn.textContent = '';
      emptyEcp(monthOf()).then(function (list) {
        if (list && list.length) {
          warn.textContent = '提醒：這個月有 ' + list.length + ' 筆工時的「任務」欄是空的：' + list.join('、') + '。檔案照常下載，匯入 ECP 前記得補上。';
          warn.style.display = '';
        }
      });
      o.click();
      var t0 = Date.now(), seenBusy = false;
      (function poll() {
        var oo = origBtn();
        if (oo && oo.disabled) seenBusy = true;
        if ((seenBusy && oo && !oo.disabled) || Date.now() - t0 > 20000 || !oo) {
          b.disabled = false;
          var er = document.querySelector('.hw-page .hw-error'), nt = document.querySelector('.hw-page .hw-notice');
          if (er && er.textContent.trim()) { msg.className = 'hs-msg hs-err hig91-msg'; msg.textContent = er.textContent.trim(); }
          else { msg.className = 'hs-msg hig91-msg'; msg.textContent = (nt && exportNotice(nt.textContent.trim())) || '已送出下載。'; }
          return;
        }
        setTimeout(poll, 300);
      })();
    });
    return card;
  }
  function updateExportCard() {
    var r = document.getElementById('helm-settings');
    if (!r) return;
    var ex = r.querySelector('#hig91-ecp');
    if (ex) { if (!ex.querySelector('.hig91-msg').textContent) setLine(ex); return; }
    var hs = r.querySelectorAll('h2'), ecp = null;
    for (var i = 0; i < hs.length; i++) if (hs[i].textContent.trim() === copy.exportSettings) { ecp = hs[i].closest('section'); break; }
    if (!ecp || !ecp.parentElement) return;
    var c = buildCard(); setLine(c);
    ecp.parentElement.insertBefore(c, ecp.nextSibling);
  }

  var worklogSelector = '.hw-page';
  var dialogSelector = 'dialog.hw-dialog';
  var navSelector = 'aside.tf-nav, .hw-heading';
  var targets = worklogSelector + ', ' + dialogSelector + ', ' + navSelector;
  var options = {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['open', 'value', 'style']
  };
  var frame = 0;
  var navDirty = false;
  var worklogDirty = false;
  var dialogs = new Set();

  function mark(element) {
    if (!element || element.closest('#helm-settings, [data-hig89], .helm-endtime-85, .helm-sub-wrap')) return;
    if (element.closest(navSelector)) navDirty = true;
    if (element.closest(worklogSelector)) worklogDirty = true;
    var dialog = element.closest(dialogSelector);
    if (dialog) dialogs.add(dialog);
  }

  function collect(records) {
    records.forEach(function (record) {
      var target = record.target;
      mark(target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement);
      if (record.type !== 'childList') return;
      record.addedNodes.forEach(function (node) {
        if (node.nodeType !== Node.ELEMENT_NODE || node.closest('#helm-settings')) return;
        mark(node);
        if (!node.closest(targets)) node.querySelectorAll(targets).forEach(mark);
        else node.querySelectorAll(dialogSelector).forEach(mark);
      });
      // The export card follows the original month's text, including unmounts.
      record.removedNodes.forEach(function (node) {
        if (node.nodeType === Node.ELEMENT_NODE &&
            (node.matches(worklogSelector) || node.querySelector(worklogSelector))) worklogDirty = true;
      });
    });
  }

  function updateText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    var formal = '正式工時';
    while ((node = walker.nextNode())) {
      var pe = node.parentElement;
      if (pe && (pe.isContentEditable || (pe.closest && pe.closest('.ProseMirror,[contenteditable=true],textarea')))) continue;
      var old = node.nodeValue;
      var next = old;
      if (old.indexOf(formal) !== -1) next = old.split(formal).join(copy.replacements[formal]);
      if (node.parentElement.closest('.hw-notice')) next = exportNotice(next);
      if (next !== old) node.nodeValue = next;
    }
    root.querySelectorAll('label:not([data-hig90-hide])').forEach(function (label) {
      var first = label.firstChild;
      if (first && first.nodeType === Node.TEXT_NODE && first.nodeValue === copy.relatedTask &&
          label.querySelector('select')) label.setAttribute('data-hig90-hide', '1');
    });
  }

  function flush() {
    frame = 0;
    collect(observer.takeRecords());
    observer.disconnect();
    try {
      if (navDirty || worklogDirty) rename();
      if (worklogDirty) {
        document.querySelectorAll(worklogSelector).forEach(function (page) {
          if (!page.closest('#helm-settings')) updateText(page);
        });
        updateSyncStatus();
        updateExportCard();
      }
      dialogs.forEach(function (dialog) {
        if (!dialog.isConnected || !dialog.open) return;
        if (!worklogDirty || !dialog.closest(worklogSelector)) updateText(dialog);
        updateLeaveFields(dialog);
        updateEndTime(dialog);
      });
    } finally {
      navDirty = false;
      worklogDirty = false;
      dialogs.clear();
      observer.observe(document.documentElement, options);
    }
  }

  function schedule() {
    if (!frame && (navDirty || worklogDirty || dialogs.size)) frame = requestAnimationFrame(flush);
  }

  var observer = new MutationObserver(function (records) {
    collect(records);
    schedule();
  });
  function dialogEvent(event) {
    var dialog = event.target.closest && event.target.closest(dialogSelector);
    if (dialog) dialogs.add(dialog);
    schedule();
  }
  function start() {
    observer.observe(document.documentElement, options);
    document.addEventListener('input', dialogEvent, true);
    document.addEventListener('change', dialogEvent, true);
    document.addEventListener('click', dialogEvent, true);
    navDirty = true;
    worklogDirty = true;
    document.querySelectorAll(dialogSelector).forEach(function (dialog) { dialogs.add(dialog); });
    schedule();
  }
  function stop() {
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    navDirty = false;
    worklogDirty = false;
    dialogs.clear();
    document.removeEventListener('input', dialogEvent, true);
    document.removeEventListener('change', dialogEvent, true);
    document.removeEventListener('click', dialogEvent, true);
  }
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', function (event) { if (event.persisted) start(); });
  start();
})();
