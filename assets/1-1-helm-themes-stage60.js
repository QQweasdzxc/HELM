/* HELM theme system (stage60). Loads before helm-tron-stage48a.
   - Applies the per-device theme (localStorage "helm.theme.v2": native | hig-dark | christmas; default native).
     2026-12 收斂為三種外觀：原生（白）、Apple 深色、節慶-聖誕（12/1–26 才出現）；已移除主題的舊設定自動對應。
   - Non-tron themes neutralize the TRON skin by pre-setting window.__helmTron (stage48a exits early).
   - Pins <html lang="zh-Hant"> (the app bundle resets it to its UI language).
   - Marks decorative images (missing alt) as alt="" for screen readers.
   - Adds the theme switcher (bottom-left). Visual only; no data changes. */
(function () {
  var KEY = 'helm.theme';
  /* ---- Seasonal theme schedule ----
     The four base themes are always listed. A seasonal theme is listed only inside its window ("期間限定").
     Default window for every festival: the 14 days before the festival day, through the festival day itself.
     Christmas is the exception: 12/1 to 12/26 inclusive.
     Only "christmas" has a theme implemented; the others have theme:null and are hooks for later.
     Test: add ?helmdate=YYYY-MM-DD to the URL to simulate another date (visual only). */
  /* 2026-12 主題收斂：只保留 原生（白）、Apple 深色、節慶-聖誕（期間限定）。
     已移除主題（Apple HIG 淺色、TRON 霓虹、晨霧港灣、夜航艙、艦橋白）的舊值對應到最接近的保留主題。 */
  var BASE_THEMES = ['native', 'hig-dark'];
  var HOLIDAY_LEAD_DAYS = 14;
  var lunarCache = {};
  /* Gregorian date of a lunar month/day (non-leap month) in the given Gregorian year. Reusable for any year. */
  function lunarToGregorian(year, lm, ld) {
    var key = year + '-' + lm + '-' + ld;
    if (lunarCache[key]) return lunarCache[key];
    var out = null;
    try {
      var f = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' });
      for (var t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 86400000) {
        var parts = f.formatToParts(new Date(t + 43200000)), m = '', d = '';
        for (var i = 0; i < parts.length; i++) { if (parts[i].type === 'month') m = parts[i].value; if (parts[i].type === 'day') d = parts[i].value; }
        if (m === String(lm) && d === String(ld)) { var dt = new Date(t); out = [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()]; break; }
      }
    } catch (e) {}
    lunarCache[key] = out;
    return out;
  }
  function nthWeekday(year, month, weekday, n) { /* month 1-12, weekday 0=Sun */
    var first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    return [year, month, 1 + ((weekday - first + 7) % 7) + 7 * (n - 1)];
  }
  var HOLIDAYS = [
    { id: 'springfestival', name: '春節', theme: 'cny', date: function (y) { return lunarToGregorian(y, 1, 1); },
      /* 新春期間:農曆年前 21 天(備年貨起)到正月十五後;2027 為 1/16–2/20 */
      window: function (y) { var d = lunarToGregorian(y, 1, 1); if (!d) return [[y,1,1],[y,1,1]];
        var a = new Date(Date.UTC(d[0], d[1]-1, d[2]-21)), b = new Date(Date.UTC(d[0], d[1]-1, d[2]+14));
        return [[a.getUTCFullYear(), a.getUTCMonth()+1, a.getUTCDate()],[b.getUTCFullYear(), b.getUTCMonth()+1, b.getUTCDate()]]; } },
    { id: 'valentine', name: '情人節', theme: null, date: function (y) { return [y, 2, 14]; } },
    { id: 'mothersday', name: '母親節', theme: null, date: function (y) { return nthWeekday(y, 5, 0, 2); } },
    { id: 'dragonboat', name: '端午', theme: null, date: function (y) { return lunarToGregorian(y, 5, 5); } },
    { id: 'ghostfestival', name: '中元', theme: null, date: function (y) { return lunarToGregorian(y, 7, 15); } },
    { id: 'fathersday', name: '父親節', theme: null, date: function (y) { return [y, 8, 8]; } },
    { id: 'doubleten', name: '雙十', theme: null, date: function (y) { return [y, 10, 10]; } },
    { id: 'halloween', name: '萬聖', theme: null, date: function (y) { return [y, 10, 31]; } },
    { id: 'christmas', name: '聖誕', theme: 'christmas', date: function (y) { return [y, 12, 25]; },
      window: function (y) { return [[y, 12, 1], [y, 12, 26]]; } }
  ];
  function utc(a) { return Date.UTC(a[0], a[1] - 1, a[2]); }
  function today() {
    var m = /[?&]helmdate=(\d{4})-(\d{1,2})-(\d{1,2})/.exec(location.search);
    if (m) return [+m[1], +m[2], +m[3]];
    var n = new Date(); return [n.getFullYear(), n.getMonth() + 1, n.getDate()]; /* device local date */
  }
  function activeSeasonalThemes() {
    var t = today(), tu = utc(t), res = [];
    HOLIDAYS.forEach(function (h) {
      if (!h.theme) return;
      for (var y = t[0] - 1; y <= t[0] + 1; y++) {
        var w;
        if (h.window) w = h.window(y);
        else { var d = h.date(y); if (!d) continue; w = [[d[0], d[1], d[2] - HOLIDAY_LEAD_DAYS], d]; }
        var s = new Date(utc(w[0])), sd = [s.getUTCFullYear(), s.getUTCMonth() + 1, s.getUTCDate()];
        if (tu >= utc(sd) && tu <= utc(w[1])) { if (res.indexOf(h.theme) === -1) res.push(h.theme); }
      }
    });
    return res;
  }
  var SEASONAL = activeSeasonalThemes();
  var THEMES = BASE_THEMES.concat(SEASONAL);
  /* Festival auto-switch (stage67): inside a festival window every device gets the festival
     theme by default. A manual pick in the panel during the same period is recorded per device
     (localStorage "helm.theme.festival") and respected until the period ends. The underlying
     "helm.theme" is left untouched, so after the period everyone falls back to their own saved
     theme (or tron). Per device only; no DB. */
  var MKEY = 'helm.theme.festival';
  /* stage85: 聖誕期間不再自動預設聖誕;預設改為「原生」,聖誕仍可在選單手動選。 */
  var FPID = null;
  var NKEY = 'helm.theme.v2'; /* 每台裝置各自存(localStorage);沒存過 = 原生 */
  var LEGACY_THEME_MAP = { 'hig-light': 'native', 'harbor': 'native', 'bridge': 'native', 'tron': 'hig-dark', 'night': 'hig-dark' };
  function resolveTheme() {
    try {
      var saved = localStorage.getItem(NKEY);
      if (saved && Object.prototype.hasOwnProperty.call(LEGACY_THEME_MAP, saved)) saved = LEGACY_THEME_MAP[saved];
      if (saved && THEMES.indexOf(saved) !== -1) return saved;
    } catch (e) {}
    return 'native';
  }
  var theme = resolveTheme();

  var html = document.documentElement;
  html.setAttribute('data-helm-theme', theme);

  /* ---- Icon follows theme (2026-12-24) ----
     Browser-tab favicon (SVG) + theme-color swap with the theme, applied in
     <head> before first paint; theme switching already reloads the page.
     Deliberately NOT swapped: apple-touch-icon and the web app manifest.
     iOS/Android home-screen icons are snapshotted at install/Add-to-Home-
     Screen time and cannot be changed live by the page (no web API; native
     alternate-icon APIs do not exist for a PWA), and swapping the manifest
     URL would break Chrome's installed-app update chain. The installed icon
     stays the stable brand icon; only the tab follows the appearance. */
  var THEME_ICONS = {
    'native':    { icon: './assets/helm-icon-native.svg?v=1',    color: '#f5f5f7' },
    'hig-dark':  { icon: './assets/helm-icon-dark.svg?v=1',      color: '#161618' },
    'christmas': { icon: './assets/helm-icon-christmas.svg?v=1', color: '#123524' },
    'cny':       { icon: './assets/helm-icon-cny.svg?v=1',       color: '#2b0e12' }
  };
  (function applyThemeIcon() {
    var spec = THEME_ICONS[theme] || THEME_ICONS.native;
    try {
      var svgIcon = document.querySelector('link[rel~="icon"][type="image/svg+xml"]');
      if (!svgIcon) {
        svgIcon = document.createElement('link');
        svgIcon.rel = 'icon'; svgIcon.type = 'image/svg+xml';
        document.head.appendChild(svgIcon);
      }
      svgIcon.href = spec.icon;
      /* Drop the static PNG favicon: browsers may prefer it over the SVG and
         the tab would keep the old seasonal icon. It stays in the static HTML
         as the no-JS / old-browser fallback. */
      var pngIcons = document.querySelectorAll('link[rel~="icon"][type="image/png"]');
      for (var i = 0; i < pngIcons.length; i++) pngIcons[i].parentNode.removeChild(pngIcons[i]);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', spec.color);
    } catch (e) {}
  })();

  if (theme !== 'tron') {
    /* Pre-set the guard so the TRON skin script exits without patching anything. */
    window.__helmTron = 1;
    /* Give JS-side light/dark logic a deterministic answer per theme. */
    try {
      var wantDark = theme === 'christmas' || theme === 'cny' || theme === 'hig-dark';
      var mm = window.matchMedia.bind(window);
      window.matchMedia = function (q) {
        var r = mm(q);
        if (typeof q === 'string' && /prefers-color-scheme/.test(q)) {
          var isDarkQ = /dark/.test(q);
          var matches = wantDark ? isDarkQ : !isDarkQ;
          return new Proxy(r, { get: function (t, k) { if (k === 'matches') return matches; var v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
        }
        return r;
      };
    } catch (e) {}
    html.style.colorScheme = (theme === 'christmas' || theme === 'cny' || theme === 'hig-dark') ? 'dark' : 'light';
  }

  /* The app bundle sets <html lang> to its own UI language ("en"); the UI is Traditional Chinese. */
  function pinLang() { if (html.lang !== 'zh-Hant') html.lang = 'zh-Hant'; }
  pinLang();
  try { new MutationObserver(pinLang).observe(html, { attributes: true, attributeFilter: ['lang'] }); } catch (e) {}

  /* Decorative images without alt become explicitly decorative for screen readers. */
  function fixAlts(root) {
    var imgs = (root || document).querySelectorAll('img:not([alt])');
    for (var i = 0; i < imgs.length; i++) imgs[i].setAttribute('alt', '');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { fixAlts(); });
  } else { fixAlts(); }
  try {
    new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var nodes = recs[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) {
          if (nodes[j].nodeType === 1) {
            if (nodes[j].tagName === 'IMG' && !nodes[j].hasAttribute('alt')) nodes[j].setAttribute('alt', '');
            else fixAlts(nodes[j]);
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}


  /* ---- Christmas v2 decoration (only when theme = christmas): warm string lights, slow snow, candle vignette.
     All motion is switchable (panel button) and off by default under prefers-reduced-motion. Purely visual, pointer-events none. ---- */
  var FXKEY = 'helm.xmas.fx';
  function fxOn() {
    try {
      var v = localStorage.getItem(FXKEY);
      if (v === 'on') return true;
      if (v === 'off') return false;
    } catch (e) {}
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    return true;
  }
  function applyFx() { html.setAttribute('data-helm-fx', fxOn() ? 'on' : 'off'); }
  var snowRAF = 0;
  function startSnow(cv) {
    var ctx = cv.getContext('2d');
    var w = 0, h = 0, flakes = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size() {
      w = window.innerWidth; h = window.innerHeight;
      cv.width = Math.floor(w * dpr); cv.height = Math.floor(h * dpr);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = w < 700 ? 22 : 42;
      while (flakes.length < n) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 1.9, v: 8 + Math.random() * 14, d: Math.random() * 6.28, s: 0.3 + Math.random() * 0.5 });
      flakes.length = n;
    }
    size();
    window.addEventListener('resize', size);
    var last = 0;
    function frame(t) {
      snowRAF = requestAnimationFrame(frame);
      if (html.getAttribute('data-helm-fx') !== 'on' || document.hidden) { last = 0; ctx.clearRect(0, 0, w, h); return; }
      var dt = last ? Math.min((t - last) / 1000, 0.1) : 0.016; last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(244,240,226,0.5)';
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v * dt; f.d += f.s * dt;
        f.x += Math.sin(f.d) * 10 * dt;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
      }
    }
    snowRAF = requestAnimationFrame(frame);
  }
  function buildXmas() {
    if ((theme !== 'christmas' && theme !== 'cny') || document.getElementById('helm-xmas-vignette')) return;
    applyFx();
    var vg = document.createElement('div');
    vg.id = 'helm-xmas-vignette'; vg.className = 'helm-xmas-vignette'; vg.setAttribute('aria-hidden', 'true');
    var lights = document.createElement('div');
    lights.id = 'helm-xmas-lights'; lights.className = 'helm-xmas-lights'; lights.setAttribute('aria-hidden', 'true');
    var cols = ['gold', 'red', 'warm', 'gold', 'red', 'warm'];
    var count = window.innerWidth < 700 ? 14 : 34;
    for (var i = 0; i < count; i++) {
      var b = document.createElement('i');
      b.className = 'helm-bulb helm-bulb-' + cols[i % cols.length];
      b.style.left = (i + 0.5) * (100 / count) + '%';
      b.style.animationDelay = (-(i * 0.9) % 6).toFixed(2) + 's';
      b.style.setProperty('--sag', (Math.sin((i + 0.5) / count * Math.PI) * 6).toFixed(1) + 'px');
      lights.appendChild(b);
    }
    document.body.appendChild(vg); document.body.appendChild(lights);
    if (theme === 'christmas') { /* 新春不下雪:只留燈串與暖暈 */
      var cv = document.createElement('canvas');
      cv.id = 'helm-xmas-snow'; cv.className = 'helm-xmas-snow'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv);
      startSnow(cv);
    }
  }
  if (theme === 'christmas' || theme === 'cny') {
    applyFx();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildXmas);
    else buildXmas();
  }


  /* ---- Christmas v3 symbols (christmas theme only): tree, santa hat, poinsettia, holly, sleigh. Decorative, pointer-events none. ---- */
  var SVG = {
    tree: '<svg viewBox="0 0 48 66" width="48" height="66"><path d="M18 66 L18 57 Q18 52 23 52 L25 52 Q30 52 30 57 L30 66 Z" fill="#8a5a33" stroke="#5a3a22" stroke-width="1" stroke-linejoin="round"/><path d="M24 10 Q26 13 28.5 16.5 L39 31 Q41.5 34 38 34 Q35.5 37 32 34.5 Q28.5 37 24 34.5 Q19.5 37 16 34.5 Q12.5 37 10 34 Q6.5 34 9 31 L19.5 16.5 Q22 13 24 10 Z" fill="#2c7a4f" stroke="#a8e0b8" stroke-width="1.4" stroke-linejoin="round"/><path d="M24 22 Q26.5 25.5 29.5 29.5 L41 44 Q43.5 47 40 47 Q37.5 50 34 47.5 Q30.5 50 24 47.5 Q17.5 50 14 47.5 Q10.5 50 8 47 Q4.5 47 7 44 L18.5 29.5 Q21.5 25.5 24 22 Z" fill="#26694a" stroke="#a8e0b8" stroke-width="1.4" stroke-linejoin="round"/><path d="M24 34 Q26.5 37.5 29.5 41.5 L43 55 Q45.5 58 42 58.5 Q39.5 61.5 36 59 Q32.5 61.5 24 59 Q15.5 61.5 12 59 Q8.5 61.5 6 58.5 Q2.5 58 5 55 L16.5 41.5 Q21.5 37.5 24 34 Z" fill="#205a40" stroke="#a8e0b8" stroke-width="1.4" stroke-linejoin="round"/><path d="M14 30 Q24 37 34 29 M11 43 Q24 51 37 42 M9 54 Q24 61 39 53" fill="none" stroke="#f0c96a" stroke-width="1" stroke-dasharray="1 3" stroke-linecap="round"/><path d="M24 2 l2.3 5 5.4.6-4 3.7 1.1 5.3L24 14l-4.8 2.6 1.1-5.3-4-3.7 5.4-.6z" fill="#f0c96a" stroke="#fff3c4" stroke-width=".6" stroke-linejoin="round"/><circle class="hx-l hx-l1" cx="17" cy="29" r="2.1" fill="#f5dfa8"/><circle class="hx-l hx-l2" cx="31" cy="26" r="2.1" fill="#ff7b8e"/><circle class="hx-l hx-l3" cx="14" cy="45" r="2.1" fill="#f0c96a"/><circle class="hx-l hx-l1" cx="33" cy="43" r="2.1" fill="#f5dfa8"/><circle class="hx-l hx-l2" cx="24" cy="40" r="2.1" fill="#ff7b8e"/><circle class="hx-l hx-l3" cx="12" cy="55" r="2.1" fill="#f5dfa8"/><circle class="hx-l hx-l1" cx="36" cy="54" r="2.1" fill="#f0c96a"/><circle class="hx-l hx-l2" cx="24" cy="55" r="2.1" fill="#ff7b8e"/></svg>',
    hat: '<svg viewBox="0 0 44 36" width="44" height="36"><path d="M5 27 Q8 4 28 5 Q35 6 40 20 L36 27 Z" fill="#d4465e" stroke="#7a1e30" stroke-width="1"/><path d="M12 14 Q20 9 30 12" fill="none" stroke="#ff9aaa" stroke-width="1.2" stroke-linecap="round" opacity=".7"/><rect x="2" y="24" width="38" height="8" rx="4" fill="#fbf6e8" stroke="#d9cfae" stroke-width="1"/><circle cx="40" cy="20" r="4.6" fill="#fbf6e8" stroke="#d9cfae" stroke-width="1"/></svg>',
    flower: '<svg viewBox="0 0 40 40" width="40" height="40"><g transform="translate(20 20)"><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#a82442" transform="rotate(25)"/><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#a82442" transform="rotate(145)"/><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#a82442" transform="rotate(265)"/><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#d4465e" transform="rotate(-25)"/><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#d4465e" transform="rotate(95)"/><path d="M0 0 C-7 -6 -6 -17 0 -18 C6 -17 7 -6 0 0Z" fill="#e8627a" transform="rotate(215)"/><circle r="3.2" fill="#f0c96a"/><circle cx="-1" cy="-1" r="1" fill="#fff3c4"/></g></svg>',
    holly: '<svg viewBox="0 0 54 34" width="54" height="34"><path d="M27 20 Q18 6 6 10 Q9 14 7 18 Q11 19 11 24 Q18 24 27 20Z" fill="#2c7a4f" stroke="#a8e0b8" stroke-width="1"/><path d="M27 20 Q36 4 48 8 Q45 13 47 17 Q43 18 43 23 Q36 24 27 20Z" fill="#26694a" stroke="#a8e0b8" stroke-width="1"/><circle cx="24" cy="23" r="4.2" fill="#d4465e"/><circle cx="31" cy="24" r="4.2" fill="#e8627a"/><circle cx="27.5" cy="28" r="4.2" fill="#d4465e"/><circle cx="23" cy="21.8" r="1.1" fill="#fff"/></svg>',
    sleigh: '<svg viewBox="0 0 150 54" width="150" height="54"><g fill="#f4e3b0" stroke="#f4e3b0" stroke-linejoin="round"><path d="M74 34 Q74 20 86 20 L112 20 Q122 20 124 14 Q126 28 118 36 L78 36Z"/><path d="M70 44 Q100 48 126 40" fill="none" stroke-width="2.4" stroke-linecap="round"/><path d="M82 44 L82 36 M112 42 L112 36" stroke-width="2"/><circle cx="92" cy="14" r="5"/><path d="M86 22 Q86 12 96 12 L98 22Z"/><circle cx="102" cy="15" r="7"/><path d="M96 10 L112 4 L108 12Z" fill="#d4465e" stroke="#d4465e"/><path d="M68 32 L40 30" fill="none" stroke-width="1.2"/><ellipse cx="34" cy="28" rx="13" ry="6"/><path d="M44 26 L50 14 L54 14 L50 26Z"/><circle cx="52" cy="11" r="4.5"/><path d="M52 7 L47 0 M52 7 L58 1 M48 3 L44 3 M57 3 L61 4" fill="none" stroke-width="1.2" stroke-linecap="round"/><path d="M24 33 L22 46 M32 34 L30 46 M40 33 L42 45 M44 32 L48 44" fill="none" stroke-width="2" stroke-linecap="round"/></g><circle cx="57" cy="12" r="1.6" fill="#d4465e"/></svg>'
  };
  var hatTargets = [];
  function placeHats() {
    /* the hat lives INSIDE the logo's container (absolute), so it scrolls and scales together with the logo.
       The logo itself is an <img>, which cannot hold children, so the hat goes in its parent. */
    for (var i = 0; i < hatTargets.length; i++) {
      var t = hatTargets[i], el = document.querySelector(t.sel);
      if (!el) { t.node.style.display = 'none'; continue; }
      var isLogo = t.sel === '.helm-nav-logo', host = isLogo ? el.parentElement : el, W = el.offsetWidth || 0;
      if (!host || W < 4) { t.node.style.display = 'none'; continue; }
      if (t.node.parentNode !== host) host.appendChild(t.node);
      /* stage68: hat sized ~60% of the disc, brim resting on the top of the disc,
         tilted -14deg around the brim center (CSS class does the transform). */
      var w = isLogo ? Math.round(W * 0.6) : 20, h = Math.round(w * 36 / 44);
      t.node.style.display = 'block';
      t.node.style.width = w + 'px'; t.node.style.height = h + 'px';
      if (isLogo) {
        t.node.style.left = (el.offsetLeft + W * 0.5) + 'px';
        t.node.style.top = (el.offsetTop + el.offsetHeight * 0.10 - h * 0.88) + 'px';
      } else {
        t.node.style.left = '-4px';
        t.node.style.top = '-12px';
      }
    }
  }
  function buildSymbols() {
    if (theme !== 'christmas' || document.getElementById('helm-xmas-tree')) return;
    function mk(id, cls, svg) { var d = document.createElement('div'); d.id = id; d.className = 'helm-xmas-sym ' + cls; d.setAttribute('aria-hidden', 'true'); d.innerHTML = svg; document.body.appendChild(d); return d; }
    mk('helm-xmas-tree', 'hx-tree', SVG.tree);
    mk('helm-xmas-flower', 'hx-flower', SVG.flower);
    mk('helm-xmas-holly', 'hx-holly', SVG.holly);
    mk('helm-xmas-sleigh', 'hx-sleigh', SVG.sleigh);
    mk('helm-xmas-gnome', 'hx-gnome', '<svg viewBox="0 0 60 70" width="60" height="70"><g class="hx-g-body"><path d="M22 64 L22 50 Q30 46 38 50 L38 64Z" fill="#3d6aa8" stroke="#1d3a66"/><ellipse cx="30" cy="66" rx="12" ry="3" fill="#1a1a1a" opacity=".5"/><rect x="21" y="62" width="8" height="5" rx="2" fill="#5a3a22"/><rect x="31" y="62" width="8" height="5" rx="2" fill="#5a3a22"/><path d="M30 24 Q24 30 22 40 Q30 56 38 40 Q36 30 30 24Z" fill="#fbf6e8" stroke="#d9cfae"/><circle cx="30" cy="31" r="3.2" fill="#e8a88c"/><path d="M17 32 Q22 6 32 2 Q40 12 43 32 Z" fill="#d4465e" stroke="#7a1e30"/><path d="M15 32 Q30 38 45 32" fill="none" stroke="#fbf6e8" stroke-width="3" stroke-linecap="round"/></g><g class="hx-g-shovel"><path d="M38 44 L52 30" stroke="#8b5e34" stroke-width="2.4" stroke-linecap="round"/><path d="M50 26 L58 34 L53 38 L46 31Z" fill="#9fb4c8" stroke="#5a6f84"/><circle class="hx-g-flake" cx="55" cy="24" r="1.8" fill="#fff"/><circle class="hx-g-flake hx-g-f2" cx="49" cy="20" r="1.4" fill="#fff"/></g></svg>');

    ['.helm-nav-logo', '.helm-topbar > span'].forEach(function (sel) {
      var n = mk('helm-xmas-hat-' + hatTargets.length, 'hx-hat', SVG.hat);
      n.classList.add(sel === '.helm-nav-logo' ? 'hx-hat-logo' : 'hx-hat-brand');
      hatTargets.push({ sel: sel, node: n });
    });
    placeHats();
    window.addEventListener('resize', placeHats);
    setInterval(placeHats, 900);
  }
  if (theme === 'christmas') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildSymbols);
    else buildSymbols();
  }

  /* ---- Theme switcher ---- */
  var LABELS = {
    native: ['原生（白）', '原版白底介面、尺寸與比例，不疊 HELM 外觀層。'],
    'hig-dark': ['Apple 深色', 'Apple HIG 深色：純黑底、高對比文字與柔和層次，夜間舒適。'],
    christmas: ['節慶-聖誕', '12/1–12/26 期間限定。深常青綠底、燭金色強調，節慶感但維持看板可讀性。'],
    cny: ['節慶-新春', '農曆年前三週到正月十五期間限定。深紅底、金箔強調、燈籠祥雲，喜氣但維持看板可讀性。']
  };

  function current() { return resolveTheme(); }

  function build() {
    if (document.getElementById('helm-theme-fab')) return;
    var fab = document.createElement('button');
    fab.id = 'helm-theme-fab';
    fab.className = 'helm-theme-fab';
    fab.type = 'button';
    fab.setAttribute('aria-haspopup', 'true');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', '切換外觀主題');
    fab.textContent = '外觀';
    var panel = null;

    function closePanel() {
      if (panel) { panel.remove(); panel = null; fab.setAttribute('aria-expanded', 'false'); }
    }
    function openPanel() {
      if (panel) { closePanel(); return; }
      panel = document.createElement('div');
      panel.className = 'helm-theme-panel';
      panel.setAttribute('role', 'menu');
      var h = document.createElement('h2');
      h.textContent = '外觀主題（儲存在此裝置）';
      panel.appendChild(h);
      if (SEASONAL.indexOf('cny') !== -1) {
        var note2 = document.createElement('p');
        note2.className = 'helm-theme-festival-note';
        note2.style.cssText = 'margin:0 0 8px;font-size:12px;opacity:.75;line-height:1.6;';
        note2.textContent = '節慶-新春只在農曆年前三週到正月十五出現；手動選擇會保留到期間結束，之後回到你原本的主題。';
        panel.appendChild(note2);
      }
      if (SEASONAL.indexOf('christmas') !== -1) {
        var note = document.createElement('p');
        note.className = 'helm-theme-festival-note';
        note.style.cssText = 'margin:0 0 8px;font-size:12px;opacity:.75;line-height:1.6;';
        note.textContent = '節慶-聖誕只在 12/1–12/26 出現；手動選擇會保留到 12/26，之後回到你原本的主題。';
        panel.appendChild(note);
      }
      THEMES.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'helm-theme-option';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-checked', t === current() ? 'true' : 'false');
        b.setAttribute('aria-pressed', t === current() ? 'true' : 'false');
        var name = document.createElement('b');
        name.textContent = LABELS[t][0] + (BASE_THEMES.indexOf(t) === -1 ? ' · 期間限定' : '') + (t === current() ? ' · 使用中' : '');
        var desc = document.createElement('span');
        desc.textContent = LABELS[t][1];
        b.appendChild(name); b.appendChild(desc);
        b.addEventListener('click', function () {
          try {
            localStorage.setItem(NKEY, t);
          } catch (e) {}
          location.reload();
        });
        panel.appendChild(b);
      });

      if (current() === 'christmas' || current() === 'cny') {
        var fxb = document.createElement('button');
        fxb.type = 'button';
        fxb.className = 'helm-theme-option helm-fx-toggle';
        fxb.setAttribute('aria-pressed', fxOn() ? 'true' : 'false');
        var fxn = document.createElement('b');
        fxn.textContent = '節慶動效：' + (fxOn() ? '開' : '關');
        var fxd = document.createElement('span');
        fxd.textContent = current() === 'cny' ? '燈籠燈串呼吸與暖暈。關閉後畫面完全靜止，設定存在此裝置。' : '小燈泡呼吸、飄雪、聖誕樹燈與雪橇飛過。關閉後畫面完全靜止，設定存在此裝置。';
        fxb.appendChild(fxn); fxb.appendChild(fxd);
        fxb.addEventListener('click', function () {
          try { localStorage.setItem(FXKEY, fxOn() ? 'off' : 'on'); } catch (e) {}
          applyFx();
          fxn.textContent = '節慶動效：' + (fxOn() ? '開' : '關');
          fxb.setAttribute('aria-pressed', fxOn() ? 'true' : 'false');
        });
        panel.appendChild(fxb);
      }
      document.body.appendChild(panel);
      fab.setAttribute('aria-expanded', 'true');
      setTimeout(function () {
        document.addEventListener('click', function onDoc(ev) {
          if (panel && !panel.contains(ev.target) && ev.target !== fab) {
            closePanel(); document.removeEventListener('click', onDoc);
          }
        });
        document.addEventListener('keydown', function onKey(ev) {
          if (ev.key === 'Escape') { closePanel(); document.removeEventListener('keydown', onKey); fab.focus(); }
        });
      }, 0);
    }
    fab.addEventListener('click', function (ev) { ev.stopPropagation(); openPanel(); });
    document.body.appendChild(fab);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else { build(); }
})();
