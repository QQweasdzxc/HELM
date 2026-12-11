/* HELM sidebar entry: 天眼鑑庫 link into the nav. */
(function () {
  if (window.__helmErpNextEntry) return; window.__helmErpNextEntry = 1;
  var TARGET = './erp-next/';
  var LABEL = '▣　天眼鑑庫';
  var BASE = './assets/erp-native/';
  var SCRIPTS = ['8-scan-core.js', '5-location-seed.js', '10-seat-core.js', '6-position-input-core.js', '2-skyeye-seal-position.js', '4-field-observation.js', '11-session.js', '10-skyeye-inventory-flow.js', '5-skyeye-county-app.js'];
  var VER = '?v=5';
  var OPEN = 'helm-erpnext-open';
  var mount, activeEntry, built = null, loaded = false;
  function stopCamera() {
    var r = window.__erpR;
    var b = r && r.querySelector && r.querySelector('[data-action="scan-camera-stop"]');
    if (b) b.click();
  }
  var clean = function () {
    if (mount) { stopCamera(); mount.remove(); }
    document.documentElement.classList.remove(OPEN);
    if (activeEntry) activeEntry.removeAttribute('aria-current');
    mount = activeEntry = null;
  };
  function loadScript(name) {
    return new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = BASE + name + VER;
      s.onload = ok;
      s.onerror = function () { fail(new Error(name)); };
      document.head.appendChild(s);
    });
  }
  function build() {
    if (built) return built;
    built = Promise.all([fetch(BASE + '6-skyeye-inventory.html' + VER).then(function (r) { return r.text(); })]).then(function (res) {
      var host = document.createElement('section');
      host.id = 'helm-erpnext';
      host.className = 'tf-board';
      host.setAttribute('aria-label', '天眼鑑庫');
      var root = host.attachShadow({ mode: 'open' });
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = BASE + '6-skyeye-county.css' + VER;
      var app = document.createElement('div');
      app.className = 'erp-app helm-erp-embedded';
      app.innerHTML = res[0];
      root.appendChild(link);
      root.appendChild(app);
      window.__erpR = root;
      host.__erpApp = app;
      return host;
    });
    return built;
  }
  function open(entry) {
    if (!document.querySelector('section.tf-board')) return false;
    if (mount && mount.isConnected) return true;
    clean();
    if (!document.getElementById('helm-erpnext-layout')) {
      var style = document.createElement('style');
      style.id = 'helm-erpnext-layout';
      style.textContent = 'html.helm-erpnext-open section.tf-board:not(#helm-erpnext){display:none !important}html.helm-erpnext-open #helm-erpnext{display:flex;flex:1 1 auto;min-width:0;min-height:0;overflow:auto}#helm-erpnext{display:none}html.helm-erpnext-open .tf-nav button[aria-current="page"]{background:transparent;color:inherit;font-weight:inherit}html.helm-erpnext-open .tf-nav .helm-erpnext-entry[aria-current="page"]{background:var(--accent-soft,rgba(40,118,240,.12));font-weight:600}';
      document.head.appendChild(style);
    }
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    activeEntry = entry;
    var mine = entry;
    entry.setAttribute('aria-current', 'page');
    build().then(function (host) {
      if (activeEntry !== mine || mount) return;
      var board = document.querySelector('section.tf-board:not(#helm-erpnext)');
      if (!board) return;
      mount = host;
      board.parentElement.insertBefore(mount, board.nextSibling);
      document.documentElement.classList.add(OPEN);
      if (loaded) return;
      loaded = true;
      SCRIPTS.reduce(function (p, n) { return p.then(function () { return loadScript(n); }); }, Promise.resolve()).catch(function () { loaded = false; });
    });
    return true;
  }
  document.addEventListener('click', function (event) {
    if (mount && event.target.closest && event.target.closest('aside.tf-nav button, aside.tf-nav a, aside.tf-nav summary') && !event.target.closest('.helm-erpnext-entry, .helm-nav-handle')) clean();
  }, true);
  function wipe() { var was = loaded; clean(); if (was) location.reload(); }
  window.addEventListener('tf-auth-ended', wipe);
  window.addEventListener('storage', function (event) { if (event.key === null || event.key === 'trqn_helm_signed_out_v1') wipe(); });

  function styleEntry(a, nav) {
    var ref = [].slice.call(nav.querySelectorAll('button.helm-fn')).find(function (b) { return (b.textContent || '').indexOf('ERP 庫存設備') >= 0; }) || nav.querySelector('button.helm-fn');
    if (ref) {
      var cs = getComputedStyle(ref);
      ['padding', 'paddingRight', 'minHeight', 'fontSize', 'fontWeight', 'borderRadius', 'textAlign', 'lineHeight'].forEach(function (p) { a.style[p] = cs[p]; });
    }
    var colorRef = [].slice.call(nav.querySelectorAll('button.helm-fn')).find(function (b) { return !b.classList.contains('active') && b.getAttribute('aria-current') !== 'page'; }) || ref;
    if (colorRef) a.style.color = getComputedStyle(colorRef).color;
    a.style.display = 'block';
    a.style.cursor = 'pointer';
    a.style.textDecoration = 'none';
    a.style.boxSizing = 'border-box';
    a.style.width = '100%';
  }
  function ensure() {
    var nav = document.querySelector('.tf-nav');
    if (!nav) return false;
    var a = nav.querySelector('.helm-erpnext-entry');
    if (!a) {
      a = document.createElement('a');
      a.className = 'helm-fn helm-erpnext-entry';
      a.href = TARGET;
      var anchor = nav.querySelector('.helm-project-search') || nav.querySelector('details.helm-projects') || null;
      if (anchor) nav.insertBefore(a, anchor); else nav.appendChild(a);
    }
    if (a.textContent !== LABEL) a.textContent = LABEL;
    if (!a.__erpnextClick) { a.__erpnextClick = 1; a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.target.closest('.helm-nav-handle')) return; if (window.matchMedia('(max-width: 760px)').matches) { var back = document.querySelector('button.helm-backdrop'); if (back && back.getBoundingClientRect().width > 0) back.click(); window.open(new URL(TARGET, location.href).href, '_blank'); } else open(a); }); }
    styleEntry(a, nav);
    return true;
  }
  function boot() {
    if (ensure()) { watch(); return; }
    var tries = 0, t = setInterval(function () {
      tries++;
      if (ensure() || tries > 40) { clearInterval(t); watch(); }
    }, 250);
  }
  function watch() {
    new MutationObserver(function () { if (mount && (!mount.isConnected || !document.querySelector('section.tf-board:not(#helm-erpnext)'))) clean(); ensure(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
