/* HELM 順序跨裝置同步:左欄專案順序 + 看板欄位顯示順序(personal-board-view)。
   存伺服器端 public.helm_ui_prefs(本人列,RLS owner only),資料跟帳號:
     pref_key "project-order-v1" value {v:1, ts, orders:{<workspace>: [projectId...]}}
     pref_key "board-view-v1"    value {v:1, ts, views:{<workspace>.<projectId>: view}}
   本機 localStorage 是快取/離線備援(主 bundle 讀寫的原鍵不變)。
   衝突:最後寫入者勝(LWW,以 value.ts 為準);寫入後讀回核對。
   背景套用不打斷前台(原則第 11 條):輸入中/彈窗開著/拖曳中不套用,延後到閒置;
   套用需重新載入才會被主 bundle 讀到,只在閒置且同版本只重載一次。 */
(function () {
  'use strict';
  if (window.__helmOrderSync) return; window.__helmOrderSync = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var NAV_PREFIX = 'trqn.helm.personal-navigation.v1.';
  var VIEW_PREFIX = 'trqn.helm.personal-board-view.v1.';
  var KINDS = [
    { name: 'proj', pref: 'project-order-v1', field: 'orders', prefix: NAV_PREFIX },
    { name: 'view', pref: 'board-view-v1', field: 'views', prefix: VIEW_PREFIX }
  ];

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof p.sub !== 'string' || !p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36) + ':' + str.length;
  }
  function metaKey(u) { return 'helm.order-sync.v1:' + u; }
  function loadMeta(u) {
    try { return JSON.parse(localStorage.getItem(metaKey(u)) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveMeta(u, meta) {
    try { localStorage.setItem(metaKey(u), JSON.stringify(meta)); } catch (e) {}
  }
  /* 本機現況:{<workspace 或 workspace.projectId>: 解析後的值} */
  function localData(kind, u) {
    var head = kind.prefix + encodeURIComponent(u) + '.';
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf(head) !== 0) continue;
        var suffix = k.slice(head.length);
        if (!suffix || suffix.length > 220) continue;
        try {
          var v = JSON.parse(localStorage.getItem(k) || 'null');
          if (kind.name === 'proj') {
            if (Array.isArray(v) && v.every(function (x) { return typeof x === 'string'; })) out[suffix] = v;
          } else if (v && typeof v === 'object' && Array.isArray(v.mainStatuses)) out[suffix] = v;
        } catch (e) {}
      }
    } catch (e) {}
    return out;
  }
  function applyLocal(kind, u, data) {
    var head = kind.prefix + encodeURIComponent(u) + '.';
    var changed = false;
    Object.keys(data || {}).forEach(function (suffix) {
      if (!suffix || suffix.length > 220 || /[\s]/.test(suffix)) return;
      var key = head + suffix;
      var next = JSON.stringify(data[suffix]);
      try {
        if (localStorage.getItem(key) !== next) { localStorage.setItem(key, next); changed = true; }
      } catch (e) {}
    });
    return changed;
  }
  function busy() {
    var el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return true;
    if (document.querySelector('dialog[open], .helm-nav-dragging, .helm-col-dragging, [data-helm-dragging]')) return true;
    return false;
  }

  function api(session, method, prefKey, value) {
    var url = SUPA + '/rest/v1/helm_ui_prefs';
    var headers = { apikey: ANON, Authorization: 'Bearer ' + session.t };
    var opts = { method: method, headers: headers };
    if (method === 'GET') {
      url += '?pref_key=eq.' + encodeURIComponent(prefKey) + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value';
    } else {
      headers['Content-Type'] = 'application/json';
      headers.Prefer = 'resolution=merge-duplicates,return=minimal';
      opts.body = JSON.stringify({ user_id: session.u, pref_key: prefKey, value: value, updated_at: new Date().toISOString() });
    }
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error('order-sync http ' + r.status);
      return method === 'GET' ? r.json() : null;
    });
  }

  var state = {}; // kind.name -> {hash, ts, pushing, pendingApply}
  var startedFor = null;

  function push(kind, session, data, ts) {
    var st = state[kind.name];
    if (st.pushing) { st.dirty = true; return Promise.resolve(); }
    st.pushing = true;
    var value = { v: 1, ts: ts };
    value[kind.field] = data;
    return api(session, 'POST', kind.pref, value)
      .then(function () { return api(session, 'GET', kind.pref); }) // 寫後讀回核對
      .then(function (rows) {
        var back = rows && rows[0] && rows[0].value;
        if (!back || back.ts !== ts) throw new Error('order-sync readback mismatch');
        st.hash = hash(JSON.stringify(data)); st.ts = ts;
        var meta = loadMeta(session.u);
        meta[kind.name] = { hash: st.hash, ts: ts };
        saveMeta(session.u, meta);
      })
      .catch(function () { /* 離線/失敗:本機保留,下輪再推 */ st.dirty = true; })
      .then(function () {
        st.pushing = false;
        if (st.dirty) { st.dirty = false; checkLocal(kind, session, true); }
      });
  }

  function maybeApply(kind, session, serverValue) {
    var st = state[kind.name];
    var data = serverValue[kind.field] || {};
    var serverHash = hash(JSON.stringify(data));
    if (serverHash === st.hash) { st.ts = Math.max(st.ts || 0, serverValue.ts || 0); return; }
    if (busy()) { st.pendingApply = serverValue; return; }
    st.pendingApply = null;
    var changed = applyLocal(kind, session.u, data);
    st.hash = serverHash; st.ts = serverValue.ts || 0;
    var meta = loadMeta(session.u);
    meta[kind.name] = { hash: st.hash, ts: st.ts };
    saveMeta(session.u, meta);
    if (changed) {
      /* 主 bundle 只在載入/重繪時讀本機鍵;閒置時重載一次套用,同 ts 不重複 */
      var guard = 'helm.order-sync.applied:' + kind.name + ':' + st.ts;
      try {
        if (!sessionStorage.getItem(guard)) {
          sessionStorage.setItem(guard, '1');
          location.reload();
        }
      } catch (e) {}
    }
  }

  function pull(kind, session) {
    return api(session, 'GET', kind.pref).then(function (rows) {
      var value = rows && rows[0] && rows[0].value;
      var st = state[kind.name];
      if (!value || value.v !== 1 || typeof value.ts !== 'number') {
        /* 伺服器還沒有:把本機現況上傳(首次遷移),本機也空就不寫 */
        var data = localData(kind, session.u);
        if (Object.keys(data).length) return push(kind, session, data, Date.now());
        return null;
      }
      if (value.ts > (st.ts || 0)) maybeApply(kind, session, value);
      else if (value.ts < (st.ts || 0)) {
        /* 本機較新(離線期間改的):推上去 */
        return push(kind, session, localData(kind, session.u), st.ts);
      }
      return null;
    }).catch(function () { /* 離線:用本機快取 */ });
  }

  function checkLocal(kind, session, force) {
    var st = state[kind.name];
    if (st.pendingApply && !busy()) { maybeApply(kind, session, st.pendingApply); return; }
    var data = localData(kind, session.u);
    var h = hash(JSON.stringify(data));
    if (!force && h === st.hash) return;
    if (h === st.hash) return;
    /* 本機被拖曳改了:蓋新時間戳推伺服器 */
    push(kind, session, data, Date.now());
  }

  function start(session) {
    if (startedFor === session.u) return;
    startedFor = session.u;
    var meta = loadMeta(session.u);
    KINDS.forEach(function (kind) {
      var data = localData(kind, session.u);
      state[kind.name] = {
        hash: hash(JSON.stringify(data)),
        ts: (meta[kind.name] && meta[kind.name].ts) || 0,
        pushing: false, dirty: false, pendingApply: null
      };
      /* meta 記的 hash 與現況不同 = 離線期間本機改過,時間戳視為現在,先推再拉 */
      if (meta[kind.name] && meta[kind.name].hash && meta[kind.name].hash !== state[kind.name].hash) {
        state[kind.name].ts = Date.now();
        push(kind, session, data, state[kind.name].ts);
      } else {
        pull(kind, session);
      }
    });
  }

  function tick() {
    var session = sess();
    if (!session) { startedFor = null; return; }
    if (startedFor !== session.u) { start(session); return; }
    KINDS.forEach(function (kind) { checkLocal(kind, session, false); });
  }
  setInterval(tick, 1500);
  tick();

  /* 回前景/跨分頁:拉最新(套用仍受 busy 保護);間隔跟背景刷新設定走 */
  var lastPull = Date.now();
  setInterval(function () {
    var session = sess();
    if (!session || startedFor !== session.u || document.hidden) return;
    var min = 3;
    try { min = Math.min(60, Math.max(1, parseInt(localStorage.getItem('helm_sync_interval_min') || '3', 10) || 3)); } catch (e) {}
    if (Date.now() - lastPull < min * 60000) return;
    lastPull = Date.now();
    KINDS.forEach(function (kind) { pull(kind, session); });
  }, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    var session = sess();
    if (!session || startedFor !== session.u) return;
    lastPull = Date.now();
    KINDS.forEach(function (kind) { pull(kind, session); });
  });
  window.addEventListener('storage', function (e) {
    if (e.key && (e.key.indexOf(NAV_PREFIX) === 0 || e.key.indexOf(VIEW_PREFIX) === 0)) tick();
  });
})();
