/* HELM settings page (stage82).
   - Renames the nav item and page title 「工時與日曆」 to 「航行日誌」 (display only).
   - Adds a 「航行設定」 sub item under 「航行日誌」 (opens when 航行日誌 is clicked) that opens the settings page in the content area.
   - 職務: saved in public.helm_ui_prefs (pref_key "settings-roles"), owner row only.
   - ECP 設定: 負責人/負責部門 -> user_work_profiles + user_export_settings; 任務 -> user_ecp_tasks;
     「每月自動產生」 switches -> helm_ui_prefs (pref_key "settings-ecp-auto").
   - 知識庫: block shell only in this stage (no data yet).
   Every write is read back from the database before the screen is updated. No polling. */
(function () {
  if (window.__helmSettings) return; window.__helmSettings = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var OLD = '工時與日曆', NEW = '航行日誌';
  var MONTHLY = /^(20\d{2})(0[1-9]|1[0-2])(.+)$/;

  var css = ''
    + 'html.helm-settings-open section.tf-board:not(#helm-settings){display:none !important;}'
    + '#helm-settings{display:none;flex-direction:column;overflow:auto;}'
    + 'html.helm-settings-open #helm-settings{display:flex;flex:1 1 auto;min-width:0;}'
    + '#helm-settings .hs-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;}'
    + '#helm-settings .hs-cols{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:12px;align-items:start;margin-top:12px;}'
    + '#helm-settings .hs-col{display:flex;flex-direction:column;gap:12px;min-width:0;}'
    + '@media (max-width:900px){#helm-settings .hs-cols{grid-template-columns:minmax(0,1fr);}}'
    + '#helm-settings .hs-card{border:1px solid color-mix(in srgb,currentColor 28%,transparent);border-radius:8px;padding:11px 12px;min-width:0;}'
    + '#helm-settings h2{margin:0 0 3px;font-size:15px;font-weight:700;}'
    + '#helm-settings .hs-desc{margin:0 0 7px;font-size:11.5px;opacity:.75;line-height:1.45;}'
    + '#helm-settings .hs-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:7px;padding:7px 9px;margin-bottom:6px;}'
    + '#helm-settings .hs-row .hs-grow{flex:1 1 180px;min-width:0;}'
    + '#helm-settings .hs-row b{font-size:13px;}'
    + '#helm-settings .hs-row small{display:block;font-size:11px;opacity:.7;margin-top:2px;}'
    + '#helm-settings .hs-cur{border-color:#f5bd62;}'
    + '#helm-settings .hs-add{display:flex;gap:8px;margin-top:4px;align-items:center;flex-wrap:wrap;}'
    + '#helm-settings .hs-role2{display:block;margin-bottom:6px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:7px;padding:7px 9px;}'
    + '#helm-settings .hs-role2 .hs-l1{display:flex;align-items:center;gap:8px;margin-bottom:6px;}'
    + '#helm-settings .hs-role2 .hs-l1 b{flex:0 0 auto;font-size:13px;}'
    + '#helm-settings .hs-role2 .hs-l1 span{flex:1 1 auto;font-size:11px;opacity:.7;}'
    + '#helm-settings .hs-role2 select{width:100%;}'
    + '#helm-settings .hs-add .hs-msg{margin:0;font-size:11px;flex:1 1 auto;}'
    + '#helm-settings .hs-fields{gap:8px;margin-bottom:6px;}'
    + '#helm-settings .hs-add input[type=text]{flex:1 1 120px;min-width:0;}'
    + '#helm-settings input[type=text],#helm-settings select{font:inherit;font-size:13px;padding:6px 8px;border-radius:6px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);background:transparent;color:inherit;min-width:0;}'
    + '#helm-settings select option{color:#111;background:#fff;}'
    + '#helm-settings button{font:inherit;font-size:12px;cursor:pointer;}'
    + '#helm-settings .hs-btn{padding:6px 11px;border-radius:7px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);background:transparent;color:inherit;}'
    + '#helm-settings .hs-btn.hs-go{background:#f5bd62;border-color:#f5bd62;color:#1a1611;font-weight:700;}'
    + '#helm-settings .hs-btn.hs-del{color:#e5736b;border-color:#e5736b66;}'
    + '#helm-settings .hs-btn[disabled]{opacity:.45;cursor:default;}'
    + '#helm-settings .hs-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;}'
    + '#helm-settings .hs-fields label{display:flex;flex-direction:column;gap:4px;font-size:12px;}'
    + '#helm-settings .hs-sw{display:inline-flex;align-items:center;gap:7px;font-size:12px;}'
    + '#helm-settings .hs-sw input{appearance:none;-webkit-appearance:none;width:34px;height:19px;border-radius:10px;background:color-mix(in srgb,currentColor 25%,transparent);position:relative;cursor:pointer;margin:0;transition:background .15s;}'
    + '#helm-settings .hs-sw input::after{content:"";position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;transition:left .15s;}'
    + '#helm-settings .hs-sw input:checked{background:#f5bd62;}'
    + '#helm-settings .hs-sw input:checked::after{left:17px;}'
    + '#helm-settings .hs-sw input[disabled]{opacity:.45;cursor:default;}'
    + '#helm-settings .hs-msg{font-size:12px;margin:8px 0 0;min-height:16px;}'
    + '#helm-settings .hs-msg.hs-err{color:#e5736b;}'
    + '#helm-settings .hs-msg.hs-ok{color:#4fb98a;}'
    + '#helm-settings .hs-steps{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px;font-size:11px;}'
    + '#helm-settings .hs-steps span{border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:14px;padding:3px 9px;opacity:.85;}'
    + '#helm-settings .hs-note{border:1px dashed color-mix(in srgb,currentColor 35%,transparent);border-radius:7px;padding:12px;font-size:12px;line-height:1.6;}'
    + '#helm-settings .hs-card{background:color-mix(in srgb,currentColor 5%,transparent);border-radius:14px;border-color:color-mix(in srgb,currentColor 16%,transparent);padding:16px 18px;box-shadow:0 1px 0 rgba(255,255,255,.03) inset;}'
    + '#helm-settings .hs-col{gap:14px;}'
    + '#helm-settings .hs-cols{gap:14px;}'
    + '#helm-settings h2{font-size:17px;margin:0 0 5px;letter-spacing:.2px;}'
    + '#helm-settings .hs-desc{font-size:12.5px;line-height:1.55;margin:0 0 10px;opacity:.7;}'
    + '#helm-settings .hs-row,#helm-settings .hs-role2{background:color-mix(in srgb,#000 22%,transparent);border-radius:10px;border-color:color-mix(in srgb,currentColor 16%,transparent);padding:10px 12px;margin-bottom:8px;}'
    + '#helm-settings .hs-row.hs-cur{border-color:#f5bd62;box-shadow:0 0 0 1px #f5bd6233 inset;}'
    + '#helm-settings .hs-ym{color:#f5bd62;}'
    + '#helm-settings input[type=text],#helm-settings select{height:38px !important;min-height:0 !important;box-sizing:border-box !important;padding:0 12px !important;font-size:14px !important;line-height:1.2 !important;border-radius:9px !important;background:color-mix(in srgb,#000 30%,transparent) !important;border:1px solid color-mix(in srgb,currentColor 18%,transparent) !important;margin:0 !important;width:auto;}'
    + '#helm-settings .hs-role2 select{width:100% !important;}'
    + '#helm-settings .hs-fields input[type=text]{width:100% !important;}'
    + '#helm-settings .hs-btn{height:36px !important;min-height:0 !important;box-sizing:border-box !important;padding:0 16px !important;font-size:13px !important;line-height:1 !important;border-radius:9px !important;display:inline-flex;align-items:center;justify-content:center;width:auto !important;margin:0 !important;white-space:nowrap;}'
    + '#helm-settings .hs-btn.hs-del{height:30px !important;padding:0 12px !important;background:#e5736b1a !important;font-size:12px !important;}'
    + '#helm-settings .hs-btn.hs-go{box-shadow:none !important;}'
    + '#helm-settings .hs-sw{gap:9px !important;font-size:13px !important;}'
    + '#helm-settings .hs-sw input{appearance:none !important;-webkit-appearance:none !important;width:52px !important;height:32px !important;min-width:52px !important;min-height:0 !important;padding:0 !important;margin:0 !important;border:0 !important;border-radius:16px !important;background:#c7ccd3 !important;flex:0 0 52px;display:inline-block;box-sizing:border-box !important;position:relative;cursor:pointer;transition:background-color .3s cubic-bezier(.4,0,.2,1);box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);}'
    + '#helm-settings .hs-sw input::after{content:"";position:absolute;top:2px;left:2px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.28),0 1px 1px rgba(0,0,0,.16);transition:transform .3s cubic-bezier(.4,0,.2,1);}'
    + '#helm-settings .hs-sw input:active::after{width:32px;}'
    + '#helm-settings .hs-sw input:checked{background:#34c759 !important;}'
    + '#helm-settings .hs-sw input:checked::after{left:2px;transform:translateX(20px);}'
    + '#helm-settings .hs-sw input:checked:active::after{left:2px;transform:translateX(16px);}'
    + '#helm-settings .hs-sw input:focus-visible{outline:2px solid #f5bd62;outline-offset:3px;}'
    + '#helm-settings .hs-sw input[disabled]{opacity:.5;cursor:not-allowed;}'
    + '#helm-settings .hs-st{font-size:13px;font-weight:700;min-width:1.2em;color:#c7ccd3;}'
    + '#helm-settings .hs-st::before{content:"關";}'
    + '#helm-settings .hs-sw input:checked + .hs-st{color:#4cd472;}'
    + '#helm-settings .hs-sw input:checked + .hs-st::before{content:"開";}'
    + '#helm-settings .hs-row .hs-ctl{display:flex;align-items:center;gap:10px 12px;flex:1 1 auto;flex-wrap:wrap;}'
    + '#helm-settings .hs-cf{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#f0a39d;flex:1 1 100%;order:3;}'
    + '#helm-settings .hs-msg{font-size:12px;margin:0;min-height:0;}'
    + '#helm-settings .hs-add{gap:10px;margin-top:6px;}'
    + '#helm-settings .hs-fields label{font-size:12.5px;gap:5px;opacity:.9;}'
    + '.tf-nav .helm-sub-wrap{display:none;}'
    + '.tf-nav .helm-sub-wrap.hs-exp{display:block;}'
    + '.tf-nav .helm-sub-wrap button.helm-nav-settings{width:100%;text-align:left;padding-left:34px;font-size:.95em;}'
    + 'html.helm-settings-open .tf-nav button[aria-current="page"]:not(.helm-nav-settings){background:transparent;color:var(--text-secondary,inherit);font-weight:inherit;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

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
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now() + 15e3) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function api(path, opts) {
    var s = sess();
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
  function me() { var s = sess(); return s ? s.u : null; }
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
  function persist(key) {
    if (key === 'roles') return S.roles && S.roles.length ? '職務對應已儲存（讀自資料庫）' : '';
    if (key === 'ident') { var o = (S.profile && S.profile.ecp_responsible_person) || '', d = (S.profile && S.profile.ecp_department) || ''; return o && d ? '已儲存（讀自資料庫）' : ''; }
    return '';
  }
  function msgEl(key) { var m = S.msg[key]; if (!m && persist(key)) m = { t: persist(key), ok: true }; if (m && m.ok && m.t.indexOf('✓') !== 0 && m.t !== '儲存中…') m = { t: '✓ ' + m.t, ok: true }; return h('p', { cls: 'hs-msg' + (m ? (m.ok ? ' hs-ok' : ' hs-err') : ''), text: m ? m.t : '' }); }

  function taskChoices() {
    var cur = thisMonth(), seen = {}, out = [];
    S.tasks.forEach(function (t) {
      if (!t.is_active) return;
      var m = monthly(t.name);
      if (m && m.ym !== cur) return;
      var key = m ? m.suffix : t.name;
      if (seen[key]) return; seen[key] = 1; out.push({ key: key, label: m ? cur + m.suffix : t.name });
    });
    return out;
  }

  function rolesCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: '職務' }),
      h('p', { cls: 'hs-desc', text: '每人填寫自己的職務，一人可有多個；每個職務各自對應 ECP 任務，職務與任務不必一對一。' }));
    var choices = taskChoices();
    if (!S.roles.length) card.appendChild(h('p', { cls: 'hs-desc', text: '還沒有職務。在下方輸入職務名稱後按「新增」。' }));
    S.roles.forEach(function (r) {
      var sel = h('select', { 'aria-label': '對應 ECP 任務' }, h('option', { value: '', text: '未對應 ECP 任務' }));
      choices.forEach(function (c) { sel.appendChild(h('option', { value: c.key, text: c.label })); });
      if (r.task && !choices.some(function (c) { return c.key === r.task; })) sel.appendChild(h('option', { value: r.task, text: r.task + '（目前不在清單）' }));
      sel.value = r.task || '';
      sel.addEventListener('change', function () { saveRoles(S.roles.map(function (x) { return x.id === r.id ? { id: x.id, name: x.name, task: sel.value } : x; }), '職務對應已儲存'); });
      card.appendChild(h('div', { cls: 'hs-role2' },
        h('div', { cls: 'hs-l1' }, h('b', { text: r.name }), h('span', { text: '對應 ECP 任務' }),
          h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { saveRoles(S.roles.filter(function (x) { return x.id !== r.id; }), '已移除職務'); } } })),
        sel));
    });
    var inp = h('input', { type: 'text', placeholder: '新增職務，例如：倉管', maxLength: 40 });
    var add = function () {
      var v = inp.value.trim(); if (!v) return;
      if (S.roles.some(function (x) { return x.name === v; })) { setMsg('roles', '已有同名職務', false); render(); return; }
      saveRoles(S.roles.concat([{ id: 'r' + Date.now().toString(36), name: v, task: '' }]), '已新增職務');
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, inp, h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增', on: { click: add } }), msgEl('roles')));
    return card;
  }
  function saveRoles(next, okText) {
    setMsg('roles', '儲存中…', true); render();
    setPref('settings-roles', { roles: next }).then(function (back) { S.roles = back.roles; setMsg('roles', okText + '（已從資料庫讀回確認）', true); render(); })
      .catch(function (e) { setMsg('roles', '儲存失敗：' + String(e.message || e) + '。畫面維持原狀。', false); render(); });
  }

  function ecpCard() {
    var card = h('section', { cls: 'hs-card' }, h('h2', { text: 'ECP 設定' }),
      h('p', { cls: 'hs-desc', text: 'ECP 匯出的負責人、負責部門與任務清單。任務為通則，不綁定個人。' }));
    var owner = (S.profile && S.profile.ecp_responsible_person) || (S.exp && S.exp.ecp_owner) || '';
    var dept = (S.profile && S.profile.ecp_department) || (S.exp && S.exp.ecp_department) || '';
    var fo = h('input', { type: 'text', value: owner, maxLength: 60 }), fd = h('input', { type: 'text', value: dept, maxLength: 60 });
    card.appendChild(h('div', { cls: 'hs-fields' }, h('label', { text: 'ECP 負責人' }, fo), h('label', { text: 'ECP 負責部門' }, fd)));
    card.appendChild(h('div', { cls: 'hs-add' }, h('button', { cls: 'hs-btn hs-go hw-primary', text: '儲存負責人與部門', on: { click: function () { saveIdentity(fo.value.trim(), fd.value.trim()); } } }), msgEl('ident')));
    card.appendChild(h('p', { cls: 'hs-desc', text: 'ECP 任務' }));
    var cur = thisMonth(), shown = 0;
    S.tasks.filter(function (t) { return t.is_active; }).forEach(function (t) {
      var m = monthly(t.name);
      if (m && m.ym !== cur) return; /* old months leave the list; records stay in the calendar and worklogs */
      shown++;
      var on = m ? autoOn(m.suffix) : false;
      var sw = h('input', { type: 'checkbox', checked: on, disabled: !m, title: m ? '' : '名稱以 YYYYMM 開頭的任務才能每月自動產生' });
      sw.addEventListener('change', function () { saveAuto(m.suffix, sw.checked); });
      var row = h('div', { cls: 'hs-row' + (m && on ? ' hs-cur' : '') },
        h('div', { cls: 'hs-grow' }, (m ? h('b', {}, h('span', { cls: 'hs-ym', text: m.ym }), document.createTextNode(t.name.slice(6))) : h('b', { text: t.name })),
          h('small', { text: m ? (on ? '每月自動產生：系統自動換新月份（' + m.ym + ' → ' + nextYm(m.ym) + '）' : '臨時任務：手動新增 / 移除') : '臨時任務：手動新增 / 移除' })),
        h('div', { cls: 'hs-ctl' }, h('label', { cls: 'hs-sw' }, '每月自動產生', sw, h('span', { cls: 'hs-st' })),
          (S.confirmId === t.id ? h('span', { cls: 'hs-cf' }, (m && on ? '確定移除？移除後不再每月自動產生，歷史工時不動' : '確定移除？歷史工時不動'),
              h('button', { cls: 'hs-btn hs-del', text: '確定移除', on: { click: function () { S.confirmId = null; removeTask(t); } } }),
              h('button', { cls: 'hs-btn', text: '取消', on: { click: function () { S.confirmId = null; render(); } } }))
            : h('button', { cls: 'hs-btn hs-del', text: '移除', on: { click: function () { S.confirmId = t.id; render(); } } }))));
      card.appendChild(row);
    });
    if (!shown) card.appendChild(h('p', { cls: 'hs-desc', text: '目前沒有啟用中的 ECP 任務。' }));
    var inp = h('input', { type: 'text', placeholder: '新增 ECP 任務，例如：採購案件處理', maxLength: 80 });
    var add = function () { var v = inp.value.trim(); if (v) addTask(v); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    card.appendChild(h('div', { cls: 'hs-add' }, inp, h('button', { cls: 'hs-btn hs-go hw-primary', text: '＋ 新增 ECP 任務', on: { click: add } })));
    var tm = S.msg.tasks; if (!tm && S.tasks.some(function (t) { var mm = monthly(t.name); return t.is_active && mm && mm.ym === cur && autoOn(mm.suffix); })) tm = { t: '已開啟每月自動產生', ok: true }; if (tm && tm.ok && tm.t.indexOf('✓') !== 0) tm = { t: '✓ ' + tm.t, ok: true };
    card.appendChild(h('p', { cls: 'hs-desc' }, tm ? h('span', { cls: 'hs-msg ' + (tm.ok ? 'hs-ok' : 'hs-err'), text: tm.t + '　｜　' }) : null, '開：系統每月自動換新月份；關：臨時任務，手動新增 / 移除。舊月份自動從清單移除，歷史紀錄仍保留在日曆與工時紀錄。'));
    return card;
  }
  function nextYm(ym) { var y = +ym.slice(0, 4), m = +ym.slice(4); m++; if (m > 12) { m = 1; y++; } return '' + y + (m < 10 ? '0' : '') + m; }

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

  function kbCard() {
    return h('section', { cls: 'hs-card' }, h('h2', { text: '知識庫' }),
      h('p', { cls: 'hs-desc', text: '文件放在你的 Google Drive，系統讀取後列出這個職務的工作；跨文件合併重複的工作，成為航行日誌的工作建議卡。' }),
      h('div', { cls: 'hs-steps' }, h('span', { text: '1 文件放在 Google Drive（原檔不動）' }), h('span', { text: '2 系統讀取列出工作' }), h('span', { text: '3 跨文件合併去重' }), h('span', { text: '4 成為工作建議卡' })),
      h('div', { cls: 'hs-note', text: '知識庫這一塊尚未接上資料，會在下一階段完成（先確認 Google Drive 授權）。目前不顯示任何示範資料。' }));
  }

  function render() {
    if (!root) return;
    var main = root.querySelector('main'); if (!main) return;
    var keepScroll = root.scrollTop;
    while (main.children.length > 1) main.removeChild(main.lastChild);
    if (!S.loaded) { main.appendChild(h('p', { cls: 'hs-desc', text: '正在讀取設定…' })); return; }
    if (S.err) main.appendChild(h('p', { cls: 'hs-msg hs-err', text: S.err }));
    var left = h('div', { cls: 'hs-col' }), right = h('div', { cls: 'hs-col' });
    if (!S.err || S.profile || S.tasks.length) { left.appendChild(rolesCard()); left.appendChild(ecpCard()); }
    right.appendChild(kbCard());
    main.appendChild(h('div', { cls: 'hs-cols' }, left, right));
    root.scrollTop = keepScroll;
  }

  /* ---------- page + nav wiring ---------- */
  function ensureRoot() {
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return null;
    if (!root || !root.isConnected) {
      root = h('section', { id: 'helm-settings', cls: 'tf-board' },
        h('main', { cls: 'hw-page' }, h('header', { cls: 'hw-heading' }, h('div', null, h('p', { text: 'HELM · SETTINGS' }), h('h1', { text: '設定' })))));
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
    loadAll().then(function () { return generate(); }).then(render);
    /* on phones the nav is a drawer: close it the way the app does (tap its backdrop) */
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function closeSettings() {
    if (!document.documentElement.classList.contains('helm-settings-open')) return;
    document.documentElement.classList.remove('helm-settings-open');
    if (navBtn) navBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('aside.tf-nav button, aside.tf-nav a, .helm-topbar button.tf-nav-toggle') : null;
    if (!t || t === navBtn || (navBtn && navBtn.contains(t))) return;
    if (t.classList.contains('tf-nav-toggle')) return;
    closeSettings();
    var cal = calBtn();
    if (cal && (t === cal || cal.contains(t))) setExpanded(!expanded); else if (t.tagName === 'BUTTON' && t.closest('aside.tf-nav')) setExpanded(false);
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
    /* 「航行設定」 sub item, directly under 「航行日誌」, collapsed until 航行日誌 is clicked */
    var cal = calBtn();
    if (a && cal) {
      if (!subWrap || !subWrap.isConnected || !navBtn) {
        navBtn = cal.cloneNode(true);
        navBtn.className = cal.className.replace(/\bhelm-fn\b/g, '').trim() + ' helm-nav-settings';
        navBtn.removeAttribute('aria-current'); navBtn.removeAttribute('style');
        navBtn.textContent = '⚙　航行設定';
        navBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openSettings(); });
        subWrap = h('div', { cls: 'helm-sub-wrap' + (expanded ? ' hs-exp' : '') }, navBtn);
      }
      if (cal.nextSibling !== subWrap) cal.parentNode.insertBefore(subWrap, cal.nextSibling);
      /* same flex order as 航行日誌 (ties keep DOM order, so it stays right below it, also after drag reorder) */
      if (subWrap.style.order !== cal.style.order) subWrap.style.order = cal.style.order;
    }
  }
  var subWrap = null, expanded = false;
  function calBtn() {
    var a = document.querySelector('aside.tf-nav'); if (!a) return null;
    return [].filter.call(a.children, function (b) { return b.tagName === 'BUTTON' && b.textContent.indexOf(NEW) >= 0 && !b.classList.contains('helm-nav-settings'); })[0] || null;
  }
  function setExpanded(v) { expanded = !!v; if (subWrap) subWrap.classList.toggle('hs-exp', expanded); }
  var pend = 0;
  function sched() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; rename(); }); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'] });
  sched();

  /* monthly generation also runs once when the app opens (bounded wait for login, max 20 tries) */
  var bootTries = 0;
  function boot() {
    if (!me()) { if (bootTries++ < 20) setTimeout(boot, 1500); return; }
    loadAll().then(generate).then(function () { if (document.documentElement.classList.contains('helm-settings-open')) render(); });
  }
  setTimeout(boot, 2500);
})();
