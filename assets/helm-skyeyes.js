/* HELM 光明之眼(2026-12-25):手機定位看周邊路況/天氣/地震/飛機等公開資料。
   使用者 2026-12-25 定名「光明之眼」,icon 三角形中間一隻眼。
   內建頁面:進 .app-shell 內容區、左欄保留、點其他功能離開(原則第12條)。
   資料全是公開 API(經 skyeye-nearby Worker),不碰 HELM 私人資料;
   入口照功能開關 skyeyes(艦長大小事),關閉入口隱藏。 */
(function () {
  if (window.__helmSkyeyes) return;
  var root = null, styleEl = null, mountObserver = null, mountFrame = null;
  var SKYEYES_ORIGIN = 'https://skyeye-nearby.qq1025.workers.dev';
  var ssoListening = false;
  /* SSO(批A,同海門投資做法):把 HELM 已登入的 Supabase token 以 postMessage 送給
     內嵌的光明之眼(精確 targetOrigin,絕不用 '*',不進 URL/storage/log),
     Worker 驗 token + skyeyes 開關後才給 /api 資料。 */
  function sendSso(frame) {
    if (!frame || !frame.isConnected || !frame.contentWindow) return;
    var get = window.__helmAccessToken;
    if (typeof get !== 'function') return;
    Promise.resolve().then(get).then(function (tok) {
      if (!tok || !frame.isConnected || !frame.contentWindow) return;
      frame.contentWindow.postMessage({ type: 'helm-skyeyes-sso', access_token: tok }, SKYEYES_ORIGIN);
    }).catch(function () {});
  }
  function sendSsoSoon(frame) {
    sendSso(frame); sendTheme(frame);
    [600, 1800, 4000].forEach(function (ms) { setTimeout(function () { sendSso(frame); sendTheme(frame); }, ms); });
  }
  /* 三主題同步進 iframe(淺/深/節慶):光明之眼自帶變數,外殼換外觀時即時跟上 */
  function sendTheme(frame) {
    if (!frame || !frame.isConnected || !frame.contentWindow) return;
    var theme = document.documentElement.getAttribute('data-helm-theme') || '';
    try { frame.contentWindow.postMessage({ type: 'helm-skyeyes-theme', theme: theme }, SKYEYES_ORIGIN); } catch (e) {}
  }
  var themeObserver = null;
  function watchTheme() {
    if (themeObserver) return;
    themeObserver = new MutationObserver(function () {
      var frame = root && root.querySelector('iframe');
      if (frame) sendTheme(frame);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-helm-theme'] });
  }
  function ensureSsoListener() {
    if (ssoListening) return;
    ssoListening = true;
    window.addEventListener('message', function (event) {
      if (event.origin !== SKYEYES_ORIGIN) return;
      var frame = root && root.querySelector('iframe');
      if (!frame || !frame.contentWindow || event.source !== frame.contentWindow) return;
      if (!event.data || event.data.type !== 'helm-skyeyes-sso-request') return;
      sendSso(frame); sendTheme(frame);
    });
  }
  function bridge(){ return window.__helmAccessBridge || null; }
  function enabled(){ var b = bridge(); return !b || b.featureEnabled('skyeyes') !== false; }
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  function ensureStyle(){
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'helm-skyeyes-css';
    /* 三主題:用 HELM 主題變數(原生白/Apple深色/聖誕由全站變數切換),不寫死顏色 */
    styleEl.textContent =
      '#helm-skyeyes-page{background:var(--helm-bg);color:var(--helm-text);overflow:hidden;font-family:inherit;box-sizing:border-box;display:flex;flex-direction:column}'
      + '[data-helm-skyeyes-open] > main.workspace{display:none}'
      + '#helm-skyeyes-page{position:relative;flex:1;min-width:0;min-height:0;max-width:100%}'
      + '.hse-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--helm-border);background:var(--helm-bg)}'
      + '.hse-head h2{margin:0;font-size:26px;flex:1;white-space:nowrap}'
      + '.hse-sub{font-size:12px;opacity:.6}'
      + '.hse-head button{min-height:44px;min-width:44px;border:1px solid var(--helm-border);background:var(--helm-surface);color:inherit;border-radius:12px;padding:8px 14px;cursor:pointer;font:inherit}'
      + '#helm-skyeyes-page iframe{flex:1;width:100%;border:0;min-height:0;background:var(--helm-bg)}';
    document.head.appendChild(styleEl);
  }
  function mountPage(){
    if (!root) return false;
    var main = document.querySelector('main.workspace');
    var shell = main ? main.parentElement : (document.querySelector('.app-shell,.tf-sb-root') || (document.querySelector('aside.tf-nav')||{}).parentElement || document.body);
    if (!shell) return false;
    if (main) { if (root.parentElement !== shell || root.previousElementSibling !== main) main.after(root); }
    else if (root.parentElement !== shell) shell.appendChild(root);
    shell.setAttribute('data-helm-skyeyes-open','');
    return true;
  }
  function watchMount(){
    if (mountObserver) return;
    mountObserver = observeBox('skyeyes-mount', document.documentElement, function(){
      if (!root || mountFrame !== null) return;
      mountFrame = requestAnimationFrame(function(){
        mountFrame = null;
        if (!root) return;
        var main = document.querySelector('main.workspace');
        if (!root.isConnected || root.parentElement === document.body ||
            (main && root.previousElementSibling !== main)) mountPage();
      });
    }, { childList: true, subtree: true });
  }
  function close(){
    if (mountObserver) { mountObserver(); mountObserver = null; }
    document.querySelectorAll('[data-helm-skyeyes-open]').forEach(function(s){ s.removeAttribute('data-helm-skyeyes-open'); });
    if (root) { root.remove(); root = null; }
    document.removeEventListener('click', closeOnNav, true);
  }
  function closeOnNav(e){
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && item.id !== 'helm-skyeyes-nav') close();
  }
  function open(){
    if (!enabled()) return;
    ensureStyle();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (root && root.isConnected) return;
    root = document.createElement('div');
    root.id = 'helm-skyeyes-page';
    root.innerHTML = '<div class="hse-head"><div><div class="hse-sub">周邊即時</div><h2><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M10 2.5 17.5 16.5H2.5ZM6 12.5C7.5 10.8 8.7 10 10 10s2.5.8 4 2.5c-1.5 1.7-2.7 2.5-4 2.5s-2.5-.8-4-2.5ZM10 11.3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round"/></svg>光明之眼</h2></div>'
      + '<button type="button" data-hse-refresh aria-label="重新整理">↻</button></div>'
      + '<iframe title="光明之眼" src="' + SKYEYES_ORIGIN + '/" allow="geolocation; picture-in-picture; autoplay"></iframe>';
    if (!mountPage()) { root.remove(); root = null; return; }
    ensureSsoListener(); watchTheme();
    var frame = root.querySelector('iframe');
    if (frame) { frame.addEventListener('load', function () { sendSsoSoon(frame); }); sendSsoSoon(frame); }
    watchMount();
    var toggle = document.querySelector('button.tf-nav-toggle');
    if (window.innerWidth > 980 && toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    document.addEventListener('click', closeOnNav, true);
    root.querySelector('[data-hse-refresh]').addEventListener('click', function(){
      var f = root.querySelector('iframe'); if (f) f.src = f.src;
    });
  }
  function ensureNav(){
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-skyeyes-nav');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'helm-skyeyes-nav';
      btn.className = 'helm-fn';
      btn.type = 'button';
      btn.setAttribute('data-helm-feature', 'skyeyes');
      btn.textContent = '光明之眼'; /* icon 由左欄統一線條圖示(skyeyes 三角眼)補上,同其他功能 */ btn.dataset.helmNavKey = 'skyeyes';
      btn.addEventListener('click', function(e){
        if (!enabled()) return;
        e.preventDefault(); e.stopPropagation();
        open();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
    btn.style.display = enabled() ? '' : 'none';
    if (!enabled() && root) close();
  }
  var navFrame = null;
  observeBox('skyeyes-nav', document.documentElement, function(){
    if (navFrame !== null) return;
    navFrame = requestAnimationFrame(function(){ navFrame = null; ensureNav(); });
  }, { childList: true, subtree: true });
  window.addEventListener('helm-explicit-feature-gate', ensureNav);
  window.__helmSkyeyes = { ensureNav: ensureNav, close: close, open: open };
})();
