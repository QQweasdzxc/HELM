/* HELM 空橋整盒(2026-12-21):Chrome 首頁式圓圖示+名稱+新增捷徑。
   同步逐筆化:每筆 id/updatedAt/deleted 墓碑/order,雲端與本機逐筆合併,
   離線改的不被雲端舊版整份蓋掉(12/19 連結遺失根因)。舊格式自動遷移補 id。
   後端:helm_ui_prefs shortcuts-v1,開關關閉後端拒讀寫(PR #148 同一套)。 */
(function () {
  if (window.__helmShortcuts) return; window.__helmShortcuts = 1;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function sess(){
    try {
      var g = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!g || !g.access_token) return null;
      var pl = JSON.parse(atob(g.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!pl.sub || !pl.exp || pl.exp * 1e3 <= Date.now()) return null;
      return { t: g.access_token, u: pl.sub };
    } catch (e) { return null; }
  }
  function userKey(){ var s = sess(); return 'helm.shortcuts.v1:' + (s ? s.u : 'anon'); }
  function uid(){ return 'sc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9); }
  /* 舊格式遷移:無 id 的舊筆以 url+name 產生穩定 id,兩台裝置遷移同一筆不會變兩筆。 */
  function stableId(name, url){
    var h = 5381, s = name + '|' + url;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'sc-legacy-' + h.toString(36);
  }
  function normItem(x, idx){
    if (!x || typeof x.name !== 'string' || typeof x.url !== 'string' || !x.name.trim() || !x.url.trim()) return null;
    return {
      id: typeof x.id === 'string' && x.id ? x.id : stableId(x.name, x.url),
      name: x.name, url: x.url,
      order: typeof x.order === 'number' ? x.order : idx,
      updatedAt: typeof x.updatedAt === 'number' ? x.updatedAt : 0,
      deleted: x.deleted === true
    };
  }
  function normList(v){
    if (!Array.isArray(v)) return null;
    var out = [], seen = {};
    v.forEach(function (x, i) { var n = normItem(x, i); if (n && !seen[n.id]) { seen[n.id] = 1; out.push(n); } });
    return out;
  }
  /* 逐筆合併:同 id 取 updatedAt 較新者;刪除墓碑一樣參與比較,不會被舊版復活。 */
  function merge(a, b){
    var map = {};
    (a || []).concat(b || []).forEach(function (x) {
      var cur = map[x.id];
      if (!cur || x.updatedAt > cur.updatedAt) map[x.id] = x;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (x, y) { return (x.order - y.order) || (x.updatedAt - y.updatedAt); });
  }
  function loadAll(){
    try {
      var v = JSON.parse(localStorage.getItem(userKey()) || 'null');
      if (Array.isArray(v)) return normList(v) || [];           /* 舊本機格式 */
      if (v && v.v === 2) return normList(v.items) || [];
      return [];
    } catch (e) { return []; }
  }
  function visible(list){ return list.filter(function (x) { return !x.deleted; }); }
  function store(list){
    try { localStorage.setItem(userKey(), JSON.stringify({ v: 2, items: list })); } catch (e) {}
  }
  function api(method, value){
    var ss = sess(); if (!ss) return Promise.reject(new Error('no session'));
    var url = SUPA + '/rest/v1/helm_ui_prefs';
    var headers = { apikey: ANON, Authorization: 'Bearer ' + ss.t };
    var opts = { method: method, headers: headers };
    if (method === 'GET') url += '?pref_key=eq.shortcuts-v1&user_id=eq.' + encodeURIComponent(ss.u) + '&select=value';
    else {
      headers['Content-Type'] = 'application/json';
      headers.Prefer = 'resolution=merge-duplicates,return=minimal';
      opts.body = JSON.stringify({ user_id: ss.u, pref_key: 'shortcuts-v1', value: value, updated_at: new Date().toISOString() });
    }
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return method === 'GET' ? r.json() : null;
    });
  }
  var syncState = '', pushing = false, pushQueued = false;
  function refreshNote(){
    var n = overlay && overlay.querySelector('.helm-shortcuts-note');
    if (n && syncState) n.textContent = syncState;
  }
  /* 推送:先拉雲端逐筆合併再寫回,寫後讀回核對;推送中再編輯排隊補推,不漏最後一版。 */
  function pushSync(){
    if (pushing) { pushQueued = true; return; }
    pushing = true;
    api('GET').then(function (rows) {
      var value = rows && rows[0] && rows[0].value;
      var cloud = value ? normList(value.items) : null;
      var merged = merge(loadAll(), cloud || []);
      store(merged);
      return api('POST', { v: 2, ts: Date.now(), items: merged }).then(function () { return merged; });
    }).then(function (merged) {
      return api('GET').then(function (rows) {
        var back = rows && rows[0] && rows[0].value;
        var backList = back ? normList(back.items) : null;
        var ok = backList && visible(backList).length === visible(merged).length;
        syncState = ok ? '已同步到帳號，換裝置也看得到。' : '同步核對未完成，本機已保存。';
        if (ok) store(merge(loadAll(), backList));
      });
    }).catch(function () {
      syncState = '目前離線或未登入，先存本機，連上後再同步。';
    }).then(function () {
      pushing = false; refreshNote();
      if (pushQueued) { pushQueued = false; pushSync(); }
    });
  }
  function pullSync(done){
    api('GET').then(function (rows) {
      var value = rows && rows[0] && rows[0].value;
      var cloud = value ? normList(value.items) : null;
      if (!cloud) { if (loadAll().length) pushSync(); }
      else {
        var merged = merge(loadAll(), cloud);
        store(merged);
        /* 本機有雲端沒有的(離線新增/刪除)就推上去合併,不整份覆蓋。 */
        if (JSON.stringify(merged) !== JSON.stringify(cloud)) pushSync();
      }
      syncState = '已同步到帳號，換裝置也看得到。';
      if (done) done();
    }).catch(function () {
      syncState = '目前離線或未登入，先用本機清單。';
      if (done) done();
    });
  }
  function save(list){ store(list); pushSync(); }
  function normUrl(u){
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) u = 'https://' + u;
    if (!/^https?:\/\//i.test(u)) return '';   /* 擋 javascript: 等危險開頭 */
    return u;
  }
  function favicon(url){
    try { return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(new URL(url).hostname) + '&sz=64'; }
    catch (e) { return ''; }
  }

  var overlay = null, editing = false, formState = null; /* formState: {id|null} 編輯/新增表單開啟中 */

  var CSS = ''
    + '.helm-shortcuts-panel{color:var(--helm-text);max-width:960px;width:100%;min-width:0;margin:0 auto;overflow-x:hidden;padding:28px 22px;font-family:inherit;box-sizing:border-box;background:none;border:none;border-radius:0;box-shadow:none;max-height:none}'
    + '[data-helm-shortcuts-open] > main.workspace{display:none}'
    + '#helm-shortcuts-overlay{position:relative;flex:1;min-width:0;min-height:0;overflow-y:auto;overflow-x:hidden;background:var(--helm-bg)}'
    + '.helm-shortcuts-empty{color:var(--helm-text-2);font-size:14px;margin:0 0 14px;overflow-wrap:anywhere}'
    + '.helm-shortcut-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:12px;margin-bottom:12px}'
    + '.helm-shortcut-tile{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 6px 10px;border-radius:12px;min-width:0}'
    + '.helm-shortcut-tile:hover{background:var(--helm-surface-hover)}'
    + '.helm-shortcut-tile a{display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit;width:100%;min-height:44px}'
    + '.helm-shortcut-icon{width:48px;height:48px;border-radius:50%;background:var(--helm-surface-raised);border:1px solid var(--helm-border);display:flex;align-items:center;justify-content:center;font-size:20px;color:var(--helm-accent);overflow:hidden;flex:none}'
    + '.helm-shortcut-icon img{width:24px;height:24px}'
    + '.helm-shortcut-name{font-size:13px;text-align:center;line-height:1.3;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.helm-shortcut-add{cursor:pointer;background:none;border:none;color:inherit;font:inherit}'
    + '.helm-shortcut-ops{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}'
    + '.helm-shortcut-ops button{min-height:44px;min-width:44px;padding:6px 10px;border-radius:8px;border:1px solid var(--helm-border);background:var(--helm-surface-raised);color:var(--helm-text-2);font-size:13px;cursor:pointer}'
    + '.helm-shortcut-form{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}'
    + '.helm-shortcut-form input{min-height:44px;background:var(--helm-bg);border:1px solid var(--helm-border);border-radius:8px;color:inherit;padding:8px 12px;font-size:16px;box-sizing:border-box;width:100%}'
    + '.helm-shortcut-form .row{display:flex;gap:8px}'
    + '.helm-shortcut-form button{min-height:44px;border-radius:8px;font-size:14px;font-weight:600;padding:8px 18px;cursor:pointer;border:1px solid var(--helm-border);background:var(--helm-surface-raised);color:inherit}'
    + '.helm-shortcut-form button.primary{background:var(--helm-accent);border:none;color:var(--helm-on-accent)}'
    + '.helm-shortcuts-note{color:var(--helm-text-3);font-size:12px;border-top:1px solid var(--helm-border);padding-top:10px}'
    + '.helm-shortcuts-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}'
    + '.helm-shortcuts-head button{min-height:44px;min-width:44px;border-radius:8px;border:1px solid var(--helm-border);background:var(--helm-surface-raised);color:inherit;font-size:14px;cursor:pointer;padding:6px 12px}';

  function tile(item, rerender){
    var el = document.createElement('div');
    el.className = 'helm-shortcut-tile';
    var initial = (item.name || '?').trim().charAt(0) || '?';
    var fav = favicon(item.url);
    el.innerHTML =
      '<a href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="helm-shortcut-icon">' + (fav ? '<img alt="" style="display:none" src="' + esc(fav) + '">' : '') + '<span>' + esc(initial) + '</span></span>' +
        '<span class="helm-shortcut-name">' + esc(item.name) + '</span>' +
      '</a>' +
      (editing
        ? '<span class="helm-shortcut-ops">' +
            '<button type="button" data-act="left" aria-label="往前移">←</button>' +
            '<button type="button" data-act="right" aria-label="往後移">→</button>' +
            '<button type="button" data-act="edit">編輯</button>' +
            '<button type="button" data-act="del">刪除</button>' +
          '</span>'
        : '');
    var favImg = el.querySelector('.helm-shortcut-icon img');
    if (favImg) {
      favImg.addEventListener('load', function () {
        favImg.style.display = 'block';
        if (favImg.nextElementSibling) favImg.nextElementSibling.style.display = 'none';
      });
      favImg.addEventListener('error', function () { favImg.remove(); });
      if (favImg.complete && favImg.naturalWidth > 0) favImg.dispatchEvent(new Event('load'));
    }
    if (editing) {
      el.querySelector('[data-act=edit]').addEventListener('click', function () { formState = { id: item.id }; rerender(); });
      el.querySelector('[data-act=del]').addEventListener('click', function () {
        formState = { delId: item.id }; rerender();
      });
      function move(dir){
        var list = loadAll(), vis = visible(list);
        var i = vis.findIndex(function (x) { return x.id === item.id; });
        var j = i + dir;
        if (i < 0 || j < 0 || j >= vis.length) return;
        var a = vis[i], b = vis[j], now = Date.now();
        list.forEach(function (x) {
          if (x.id === a.id) { x.order = b.order; x.updatedAt = now; }
          if (x.id === b.id) { x.order = a.order; x.updatedAt = now; }
        });
        save(list); rerender();
      }
      el.querySelector('[data-act=left]').addEventListener('click', function () { move(-1); });
      el.querySelector('[data-act=right]').addEventListener('click', function () { move(1); });
    }
    return el;
  }

  function render(body){
    var list = loadAll(), vis = visible(list);
    body.innerHTML = '';
    var grid = document.createElement('div');
    grid.className = 'helm-shortcut-grid';
    vis.forEach(function (item) { grid.appendChild(tile(item, function () { render(body); })); });
    var add = document.createElement('button');
    add.type = 'button';
    add.className = 'helm-shortcut-tile helm-shortcut-add';
    add.innerHTML = '<span class="helm-shortcut-icon">＋</span><span class="helm-shortcut-name">新增捷徑</span>';
    add.addEventListener('click', function () { formState = { id: null }; render(body); });
    grid.appendChild(add);
    body.appendChild(grid);
    if (!vis.length && !formState) {
      var empty = document.createElement('p');
      empty.className = 'helm-shortcuts-empty';
      empty.textContent = '還沒有捷徑，點「新增捷徑」加入常用網站。';
      body.appendChild(empty);
    }

    if (formState && formState.delId) {
      var target = vis.find(function (x) { return x.id === formState.delId; });
      var confirmBox = document.createElement('div');
      confirmBox.className = 'helm-shortcut-form';
      confirmBox.innerHTML = '<div>刪除「' + esc(target ? target.name : '') + '」？</div>' +
        '<div class="row"><button type="button" class="primary" data-yes>刪除</button>' +
        '<button type="button" data-no>取消</button></div>';
      confirmBox.querySelector('[data-yes]').addEventListener('click', function () {
        var l = loadAll();
        l.forEach(function (x) { if (x.id === formState.delId) { x.deleted = true; x.updatedAt = Date.now(); } });
        formState = null; save(l); render(body);
      });
      confirmBox.querySelector('[data-no]').addEventListener('click', function () { formState = null; render(body); });
      body.appendChild(confirmBox);
    } else if (formState) {
      var cur = formState.id ? vis.find(function (x) { return x.id === formState.id; }) : null;
      var form = document.createElement('div');
      form.className = 'helm-shortcut-form';
      form.innerHTML =
        '<input type="text" placeholder="名稱" value="' + esc(cur ? cur.name : '') + '">' +
        '<input type="text" placeholder="網址 (例如 example.com)" value="' + esc(cur ? cur.url : '') + '">' +
        '<div class="row"><button type="button" class="primary" data-save>' + (cur ? '儲存' : '加入') + '</button>' +
        '<button type="button" data-cancel>取消</button></div>' +
        '<div data-err style="color:#c0392b;font-size:13px;"></div>';
      var nameIn = form.querySelectorAll('input')[0], urlIn = form.querySelectorAll('input')[1];
      function submit(){
        var name = nameIn.value.trim(), url = normUrl(urlIn.value);
        if (!name) { nameIn.focus(); return; }
        if (!url) { form.querySelector('[data-err]').textContent = '網址不正確，請確認後再儲存。'; urlIn.focus(); return; }
        var l = loadAll(), now = Date.now();
        if (cur) {
          l.forEach(function (x) { if (x.id === cur.id) { x.name = name; x.url = url; x.updatedAt = now; x.deleted = false; } });
        } else {
          var maxOrder = l.reduce(function (m, x) { return Math.max(m, x.order); }, -1);
          l.push({ id: uid(), name: name, url: url, order: maxOrder + 1, updatedAt: now, deleted: false });
        }
        formState = null; save(l); render(body);
      }
      form.querySelector('[data-save]').addEventListener('click', submit);
      form.querySelector('[data-cancel]').addEventListener('click', function () { formState = null; render(body); });
      [nameIn, urlIn].forEach(function (inp) {
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      });
      body.appendChild(form);
      nameIn.focus();
    }

    var note = document.createElement('div');
    note.className = 'helm-shortcuts-note';
    note.textContent = syncState || '空橋跟著帳號同步，換裝置也看得到；本機保留快取，離線也能看。';
    body.appendChild(note);
  }

  /* 內建頁面掛載:一律進 .app-shell 內容區、左欄保留。
     主內容區還沒掛載(新帳號/載入中)時先掛 shell 並等它出現再搬正,
     絕不退回 body 全屏覆蓋(2026-12-22 空資料左欄消失根因)。 */
  /* 融合第3批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  var mountObserver = null;
  function mountOverlay(){
    if (!overlay) return false;
    var main = document.querySelector('main.workspace');
    var shell = main ? main.parentElement : (document.querySelector('.app-shell,.tf-sb-root') || (document.querySelector('aside.tf-nav')||{}).parentElement || document.body);
    if (!shell) return false;
    if (main) { if (overlay.parentElement !== shell || overlay.previousElementSibling !== main) main.after(overlay); }
    else if (overlay.parentElement !== shell) shell.appendChild(overlay);
    shell.setAttribute('data-helm-shortcuts-open','');
    return true;
  }
  function watchMount(){
    if (mountObserver) return;
    var shell0 = (document.querySelector('.app-shell,.tf-sb-root') || (document.querySelector('aside.tf-nav')||{}).parentElement || document.body);
    mountObserver = observeBox('shortcuts-mount', [document.body, shell0], function(){
      if (!overlay || overlay.style.display === 'none') return;
      var main = document.querySelector('main.workspace');
      if (main && (overlay.parentElement !== main.parentElement || !overlay.isConnected)) mountOverlay();
      else if (!overlay.isConnected) mountOverlay();
    }, { childList: true });
  }
  function closePage(){
    document.querySelectorAll('[data-helm-shortcuts-open]').forEach(function(s){ s.removeAttribute('data-helm-shortcuts-open'); });
    if (overlay) overlay.style.display = 'none';
    if (mountObserver) { mountObserver(); mountObserver = null; }
  }
  document.addEventListener('click', function(e){
    if (!overlay || overlay.style.display === 'none') return;
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && !/空橋/.test(item.textContent)) closePage();
  }, true);
  window.__helmShortcutsOpen = function () {
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (overlay) {
      overlay.style.display = '';
      mountOverlay(); watchMount();
      pullSync(function () {
        var body = overlay.querySelector('[data-helm-shortcut-body]');
        if (body && !formState) render(body);
      });
      return;
    }
    if (!document.getElementById('helm-shortcuts-css')) {
      var st = document.createElement('style');
      st.id = 'helm-shortcuts-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    overlay = document.createElement('div');
    overlay.id = 'helm-shortcuts-overlay';
    var panel = document.createElement('div');
    panel.className = 'helm-shortcuts-panel';
    var head = document.createElement('div');
    head.className = 'helm-shortcuts-head';
    head.innerHTML = '<span style="font-size:22px;font-weight:700;">空橋</span>' +
      '<span style="display:flex;gap:8px;"><button type="button" data-edit-toggle>編輯</button></span>';
    var body = document.createElement('div');
    body.setAttribute('data-helm-shortcut-body', '');
    head.querySelector('[data-edit-toggle]').addEventListener('click', function () {
      editing = !editing;
      this.textContent = editing ? '完成' : '編輯';
      render(body);
    });
    panel.appendChild(head); panel.appendChild(body);
    overlay.appendChild(panel);
    if (!mountOverlay()) document.body.appendChild(overlay);
    watchMount();
    render(body);
    pullSync(function () { if (body.isConnected && !formState) render(body); });
    var lastSig = null;
    function quietRender(){
      if (!overlay || !overlay.isConnected || overlay.style.display === 'none') return false;
      var b = overlay.querySelector('[data-helm-shortcut-body]');
      if (!b || formState) return false;
      if (b.contains(document.activeElement)) return false;
      var sig = JSON.stringify(loadAll());
      if (sig === lastSig) return false;
      lastSig = sig;
      render(b);
      return true;
    }
    if (window.HelmRefresh) {
      window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function () {
        if (!overlay || overlay.style.display === 'none' || !overlay.isConnected) return;
        void window.HelmRefresh.run('shortcuts', 'background', quietRender, { current: function () { return overlay && overlay.isConnected && overlay.style.display !== 'none'; }, join: true });
      });
      window.HelmRefresh.onReturn(function (reason) {
        if (!overlay || overlay.style.display === 'none' || !overlay.isConnected) return;
        void window.HelmRefresh.run('shortcuts', reason, quietRender, { current: function () { return overlay && overlay.isConnected && overlay.style.display !== 'none'; }, join: true, maxAgeMs: window.HelmRefresh.cadenceMs });
      });
    }
  };
  /* smoke/單元驗證用:逐筆合併與遷移純函式 */
  window.__helmShortcutsMerge = merge;
  window.__helmShortcutsNorm = normList;
})();
