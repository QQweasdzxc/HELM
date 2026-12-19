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
  var NAV_PREFIX = 'trqn.helm.personal-navigation.v1.';
  var VIEW_PREFIX = 'trqn.helm.personal-board-view.v1.';
  var KINDS = [
    { name: 'proj', pref: 'project-order-v1', field: 'orders', prefix: NAV_PREFIX },
    { name: 'view', pref: 'board-view-v1', field: 'views', prefix: VIEW_PREFIX }
  ];

  function sess() { return window.HelmPrefs ? window.HelmPrefs.session() : null; }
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
    if (window.__helmDragState) return window.__helmDragState.isBusy();
    var el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return true;
    if (document.querySelector('dialog[open], .helm-nav-dragging, .helm-col-dragging, [data-helm-dragging]')) return true;
    return false;
  }

  var state = {}; // kind.name -> {hash, ts, pushing, pendingApply}
  var startedFor = null;

  function push(kind, session, data, ts) {
    var st = state[kind.name];
    if (st.pushing) { st.dirty = true; return Promise.resolve(); }
    st.pushing = true;
    var value = { v: 1, ts: ts };
    value[kind.field] = data;
    return window.HelmPrefs.set(kind.pref, value, { session: session, label: '順序同步' })
      .then(function (back) {
        if (!back || back.ts !== ts) throw new Error('order-sync readback mismatch');
        st.hash = hash(JSON.stringify(data)); st.ts = ts;
        var meta = loadMeta(session.u);
        meta[kind.name] = { hash: st.hash, ts: ts };
        saveMeta(session.u, meta);
      })
      .catch(function () { /* 離線/失敗:本機保留,退避後再推,不連環重試 */ st.nextRetry = Date.now() + 30000; })
      .then(function () { st.pushing = false; });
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
    return window.HelmPrefs.get(kind.pref, { session: session, label: '順序同步' }).then(function (value) {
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
    if (st.nextRetry && Date.now() < st.nextRetry) return;
    var data = localData(kind, session.u);
    var h = hash(JSON.stringify(data));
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
