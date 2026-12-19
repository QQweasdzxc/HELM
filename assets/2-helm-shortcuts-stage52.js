/* HELM 空橋 (stage52). Personal link overlay; server-synced per account via helm_ui_prefs
   (pref_key shortcuts-v1, LWW by ts), localStorage cache/offline fallback.
   Exposes window.__helmShortcutsOpen(). */
(function () {
  if (window.__helmShortcuts) return; window.__helmShortcuts = 1;

  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  function userKey(){
    try {
      var g = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      var id = JSON.parse(atob(g.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || 'anon';
      return 'helm.shortcuts.v1:' + id;
    } catch (e) { return 'helm.shortcuts.v1:anon'; }
  }
  function load(){
    try { var v = JSON.parse(localStorage.getItem(userKey()) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var syncTs = 0, pushing = false, syncState = '';
  function sess(){
    try {
      var g = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!g || !g.access_token) return null;
      var pl = JSON.parse(atob(g.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!pl.sub || !pl.exp || pl.exp * 1e3 <= Date.now()) return null;
      return { t: g.access_token, u: pl.sub };
    } catch (e) { return null; }
  }
  function api(method, value){
    var ss = sess(); if (!ss) return Promise.reject(new Error('no session'));
    var url = SUPA + '/rest/v1/helm_ui_prefs';
    var headers = { apikey: ANON, Authorization: 'Bearer ' + ss.t };
    var opts = { method: method, headers: headers };
    if (method === 'GET') url += '?pref_key=eq.shortcuts-v1&user_id=eq.' + encodeURIComponent(ss.u) + '&select=value';
    else { headers['Content-Type'] = 'application/json'; headers.Prefer = 'resolution=merge-duplicates,return=minimal';
      opts.body = JSON.stringify({ user_id: ss.u, pref_key: 'shortcuts-v1', value: value, updated_at: new Date().toISOString() }); }
    return fetch(url, opts).then(function(r){ if (!r.ok) throw new Error('http ' + r.status); return method === 'GET' ? r.json() : null; });
  }
  function validItems(v){ return Array.isArray(v) ? v.filter(function(x){ return x && typeof x.name === 'string' && typeof x.url === 'string'; }) : null; }
  function pushSync(list){
    if (pushing) return; pushing = true;
    var ts = Date.now(); syncTs = ts;
    api('POST', { v: 1, ts: ts, items: list })
      .then(function(){ return api('GET'); })
      .then(function(rows){ var back = rows && rows[0] && rows[0].value; syncState = (back && back.ts === ts) ? '已同步到帳號，換裝置也看得到。' : '同步核對未完成，本機已保存。'; })
      .catch(function(){ syncState = '目前離線或未登入，先存本機，連上後再同步。'; })
      .then(function(){ pushing = false; refreshNote(); });
  }
  function pullSync(done){
    api('GET').then(function(rows){
      var value = rows && rows[0] && rows[0].value;
      var items = value && value.v === 1 ? validItems(value.items) : null;
      if (!items) { var local = load(); if (local.length) pushSync(local); syncState = '已同步到帳號，換裝置也看得到。'; }
      else if ((value.ts || 0) >= syncTs) {
        syncTs = value.ts || 0;
        try { localStorage.setItem(userKey(), JSON.stringify(items)); } catch (e) {}
        syncState = '已同步到帳號，換裝置也看得到。';
      }
      if (done) done();
    }).catch(function(){ syncState = '目前離線或未登入，先用本機清單。'; if (done) done(); });
  }
  function refreshNote(){
    var n = overlay && overlay.querySelector('.helm-shortcuts-note');
    if (n && syncState) n.textContent = syncState;
  }
  function save(list){
    try { localStorage.setItem(userKey(), JSON.stringify(list)); } catch (e) {}
    pushSync(list);
  }
  function normUrl(u){
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(u)) u = 'https://' + u;
    return u;
  }

  var overlay = null;

  function tile(item, idx, rerender){
    var el = document.createElement('div');
    el.className = 'helm-shortcut-tile';
    el.style.cssText = 'position:relative;background:var(--surface-muted,#f3f3f4);border:1px solid rgba(24,224,255,.25);border-radius:10px;padding:14px 12px;min-width:120px;max-width:160px;flex:1 1 120px;display:flex;flex-direction:column;align-items:center;gap:8px;';
    var initial = (item.name || '?').trim().charAt(0) || '?';
    el.innerHTML =
      '<a href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:var(--text-primary,#1b1b1b);width:100%;">' +
        '<span style="width:40px;height:40px;border-radius:50%;background:rgba(24,224,255,.12);border:1px solid rgba(24,224,255,.5);display:flex;align-items:center;justify-content:center;font-size:18px;color:var(--accent,#317cff);">' + esc(initial) + '</span>' +
        '<span style="font-size:13px;text-align:center;word-break:break-all;line-height:1.3;">' + esc(item.name) + '</span>' +
      '</a>' +
      '<span style="display:flex;gap:6px;">' +
        '<button type="button" data-act="left" aria-label="往前移" style="background:none;border:1px solid rgba(24,224,255,.35);color:var(--text-secondary,#5d5d5f);border-radius:6px;font-size:11px;padding:2px 6px;cursor:pointer;">←</button>' +
        '<button type="button" data-act="right" aria-label="往後移" style="background:none;border:1px solid rgba(24,224,255,.35);color:var(--text-secondary,#5d5d5f);border-radius:6px;font-size:11px;padding:2px 6px;cursor:pointer;">→</button>' +
        '<button type="button" data-act="rename" style="background:none;border:1px solid rgba(24,224,255,.35);color:var(--text-secondary,#5d5d5f);border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer;">改名</button>' +
        '<button type="button" data-act="url" style="background:none;border:1px solid rgba(24,224,255,.35);color:var(--text-secondary,#5d5d5f);border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer;">改連結</button>' +
        '<button type="button" data-act="del" style="background:none;border:1px solid rgba(255,138,61,.45);color:var(--priority-urgent,#ff7236);border-radius:6px;font-size:11px;padding:2px 8px;cursor:pointer;">刪除</button>' +
      '</span>';
    el.querySelector('[data-act=rename]').addEventListener('click', function () {
      var nn = window.prompt('新的名稱', item.name);
      if (nn == null) return;
      nn = nn.trim(); if (!nn) return;
      var list = load(); if (!list[idx]) return;
      list[idx].name = nn; save(list); rerender();
    });
    el.querySelector('[data-act=url]').addEventListener('click', function () {
      var nu = window.prompt('新的連結網址', item.url);
      if (nu == null) return;
      nu = normUrl(nu); if (!nu) return;
      var list = load(); if (!list[idx]) return;
      list[idx].url = nu; save(list); rerender();
    });
    function move(dir){
      var list = load(); var j = idx + dir;
      if (!list[idx] || j < 0 || j >= list.length) return;
      var tmp = list[idx]; list[idx] = list[j]; list[j] = tmp;
      save(list); rerender();
    }
    el.querySelector('[data-act=left]').addEventListener('click', function () { move(-1); });
    el.querySelector('[data-act=right]').addEventListener('click', function () { move(1); });
    el.querySelector('[data-act=del]').addEventListener('click', function () {
      if (!window.confirm('刪除「' + item.name + '」?')) return;
      var list = load(); list.splice(idx, 1); save(list); rerender();
    });
    return el;
  }

  function render(body){
    var list = load();
    body.innerHTML = '';
    var grid = document.createElement('div');
    grid.className = 'helm-shortcut-grid';
    grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;margin-bottom:18px;';
    if (!list.length) {
      grid.innerHTML = '<div style="color:var(--text-tertiary,#747477);font-size:13px;padding:18px 4px;">還沒有空橋。在下面新增第一個。</div>';
    } else {
      list.forEach(function (item, idx) { grid.appendChild(tile(item, idx, function(){ render(body); })); });
    }
    body.appendChild(grid);

    var form = document.createElement('div');
    form.className = 'helm-shortcut-form';
    form.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;';
    form.innerHTML =
      '<input type="text" placeholder="名稱" style="flex:1 1 120px;background:var(--bg,#000000);border:1px solid rgba(24,224,255,.3);border-radius:8px;color:var(--text-primary,#1b1b1b);padding:8px 10px;font-size:13px;">' +
      '<input type="text" placeholder="網址 (例如 example.com)" style="flex:2 1 200px;background:var(--bg,#000000);border:1px solid rgba(24,224,255,.3);border-radius:8px;color:var(--text-primary,#1b1b1b);padding:8px 10px;font-size:13px;">' +
      '<button type="button" style="background:var(--priority-urgent,#ff7236);border:none;color:var(--surface-raised,#fff);border-radius:8px;font-size:13px;font-weight:600;padding:8px 16px;cursor:pointer;">加入</button>';
    var nameIn = form.querySelectorAll('input')[0], urlIn = form.querySelectorAll('input')[1];
    function add(){
      var name = nameIn.value.trim(), url = normUrl(urlIn.value);
      if (!name || !url) { if (!name) nameIn.focus(); else urlIn.focus(); return; }
      var list = load(); list.push({ name: name, url: url }); save(list); render(body);
    }
    form.querySelector('button').addEventListener('click', add);
    urlIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    nameIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    body.appendChild(form);

    var note = document.createElement('div');
    note.className = 'helm-shortcuts-note';
    note.style.cssText = 'color:var(--text-tertiary,#747477);font-size:12px;border-top:1px solid rgba(24,224,255,.12);padding-top:10px;';
    note.textContent = syncState || '空橋跟著帳號同步，換裝置也看得到；本機保留快取，離線也能看。';
    body.appendChild(note);
  }

  window.__helmShortcutsOpen = function () {
    if (overlay) { overlay.style.display = 'flex'; pullSync(function(){var body=overlay.querySelector('[data-helm-shortcut-body]');if(body&&!Array.from(body.querySelectorAll('input')).some(x=>x.value))render(body);}); return; }
    overlay = document.createElement('div');
    overlay.id = 'helm-shortcuts-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,8,12,.72);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;';
    var panel = document.createElement('div');
    panel.className = 'helm-shortcuts-panel';
    panel.style.cssText = 'background:var(--surface-muted,#f3f3f4);border:1px solid rgba(24,224,255,.4);border-radius:14px;max-width:640px;width:100%;max-height:80vh;overflow:auto;padding:20px 22px;box-shadow:0 0 40px rgba(24,224,255,.15);font-family:inherit;';
    var head = document.createElement('div');
    head.className = 'helm-shortcuts-head';
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;';
    head.innerHTML = '<span style="color:var(--accent,#317cff);font-size:16px;font-weight:600;letter-spacing:.08em;">⧉　空橋</span>' +
      '<button type="button" aria-label="關閉" style="background:none;border:none;color:var(--text-secondary,#5d5d5f);font-size:18px;cursor:pointer;">✕</button>';
    head.querySelector('button').addEventListener('click', function () { overlay.style.display = 'none'; });
    var body = document.createElement('div');body.setAttribute('data-helm-shortcut-body','');
    panel.appendChild(head); panel.appendChild(body);
    overlay.appendChild(panel);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) overlay.style.display = 'none'; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay) overlay.style.display = 'none'; });
    document.body.appendChild(overlay);
    render(body); pullSync(function(){ if (body.isConnected && !Array.from(body.querySelectorAll('input')).some(function(x){return x.value;})) render(body); });
    var lastSig = null;
    function quietRender(){
      if (!overlay || !overlay.isConnected || overlay.style.display === 'none') return false;
      var b = overlay.querySelector('[data-helm-shortcut-body]');
      if (!b || Array.from(b.querySelectorAll('input')).some(function(x){ return x.value; })) return false;
      if (b.contains(document.activeElement)) return false; /* 焦點在空橋區不重繪 */
      var sig = JSON.stringify(load());
      if (sig === lastSig) return false; /* 清單沒變完全不動畫面 */
      lastSig = sig;
      render(b);
      return true;
    }
    window.HelmRefresh.every(window.HelmRefresh.cadenceMs, function(){
      if (!overlay || overlay.style.display === 'none' || !overlay.isConnected) return;
      void window.HelmRefresh.run('shortcuts','background',quietRender,{current:function(){ return overlay && overlay.isConnected && overlay.style.display !== 'none'; }, join:true});
    });
    window.HelmRefresh.onReturn(function(reason){
      if (!overlay || overlay.style.display === 'none' || !overlay.isConnected) return;
      void window.HelmRefresh.run('shortcuts',reason,quietRender,{current:function(){ return overlay && overlay.isConnected && overlay.style.display !== 'none'; }, join:true, maxAgeMs:window.HelmRefresh.cadenceMs});
    });
  };
})();
