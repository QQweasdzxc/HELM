/* stage61: 語言偏好。使用者在「外觀」面板選過就用他的選擇(helm.lang = zh-TW 或 en),沒選過就跟瀏覽器語系。 */
var HELM_NATIVE_LANG = (navigator.language || 'en');
var HELM_LANG_PREF = null;
try { HELM_LANG_PREF = localStorage.getItem('helm.lang'); } catch (_) {}
if (HELM_LANG_PREF !== 'zh-TW' && HELM_LANG_PREF !== 'en') HELM_LANG_PREF = null;
if (HELM_LANG_PREF) {
  try {
    Object.defineProperty(navigator, 'language', { get: function () { return HELM_LANG_PREF; }, configurable: true });
    Object.defineProperty(navigator, 'languages', { get: function () { return HELM_LANG_PREF === 'zh-TW' ? ['zh-TW', 'zh'] : ['en']; }, configurable: true });
  } catch (_) {}
}
/* HELM theme system (stage60). Loads before helm-tron-stage48a.
   - Applies the per-device theme (localStorage "helm.theme": tron | harbor | night | bridge; default tron).
   - Non-tron themes neutralize the TRON skin by pre-setting window.__helmTron (stage48a exits early).
   - Pins <html lang="zh-Hant"> (the app bundle resets it to its UI language).
   - Marks decorative images (missing alt) as alt="" for screen readers.
   - Adds the theme switcher (bottom-left). Visual only; no data changes. */
(function () {
  var KEY = 'helm.theme';
  var THEMES = ['tron', 'harbor', 'night', 'bridge', 'christmas'];
  var theme = 'tron';
  try {
    var saved = localStorage.getItem(KEY);
    if (saved && THEMES.indexOf(saved) !== -1) theme = saved;
  } catch (e) {}

  var html = document.documentElement;
  html.setAttribute('data-helm-theme', theme);

  if (theme !== 'tron') {
    /* Pre-set the guard so the TRON skin script exits without patching anything. */
    window.__helmTron = 1;
    /* Give JS-side light/dark logic a deterministic answer per theme. */
    try {
      var wantDark = theme === 'night' || theme === 'christmas';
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
    html.style.colorScheme = (theme === 'night' || theme === 'christmas') ? 'dark' : 'light';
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
    if (theme !== 'christmas' || document.getElementById('helm-xmas-vignette')) return;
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
    var cv = document.createElement('canvas');
    cv.id = 'helm-xmas-snow'; cv.className = 'helm-xmas-snow'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(vg); document.body.appendChild(lights); document.body.appendChild(cv);
    startSnow(cv);
  }
  if (theme === 'christmas') {
    applyFx();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildXmas);
    else buildXmas();
  }

  /* ---- Theme switcher ---- */
  var LABELS = {
    tron:   ['TRON 霓虹', '現行經典外觀。近黑青底、霓虹青與橘光效，夜航駕駛艙氣氛。'],
    harbor: ['晨霧港灣', '淺灰綠中性底、低刺激，欄位交替微色調幫助眼睛在密集看板上定位。適合白天長時間使用。'],
    night:  ['夜航艙', '暖炭底加琥珀光，依航空夜航照明原理去藍光、去光暈，保護夜間暗適應。適合低光環境。'],
    bridge: ['艦橋白', '白底最高對比、色盲安全狀態色。適合明亮辦公室與需要清晰閱讀的使用者。'],
    christmas: ['聖誕雪夜', '十二月季節限定。深常青綠底、燭金色強調與蔓越莓紅，節慶感但維持看板可讀性。']
  };

  function current() {
    try { var s = localStorage.getItem(KEY); if (s && THEMES.indexOf(s) !== -1) return s; } catch (e) {}
    return 'tron';
  }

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
      THEMES.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'helm-theme-option';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-pressed', t === current() ? 'true' : 'false');
        var name = document.createElement('b');
        name.textContent = LABELS[t][0] + (t === current() ? ' · 使用中' : '');
        var desc = document.createElement('span');
        desc.textContent = LABELS[t][1];
        b.appendChild(name); b.appendChild(desc);
        b.addEventListener('click', function () {
          try { localStorage.setItem(KEY, t); } catch (e) {}
          location.reload();
        });
        panel.appendChild(b);
      });


      var effZh = /^zh/i.test(HELM_LANG_PREF || HELM_NATIVE_LANG);
      var lh = document.createElement('h2');
      lh.textContent = '語言 Language';
      panel.appendChild(lh);
      [['zh-TW', '繁體中文', '固定使用繁體中文'], ['en', 'English', 'Always use English'], [null, '跟隨瀏覽器 Auto', '依這台裝置的瀏覽器語言決定']].forEach(function (o) {
        var lb = document.createElement('button');
        lb.type = 'button';
        lb.className = 'helm-theme-option helm-lang-option';
        lb.setAttribute('role', 'menuitemradio');
        var on = (o[0] === HELM_LANG_PREF);
        lb.setAttribute('aria-pressed', on ? 'true' : 'false');
        var ln = document.createElement('b');
        ln.textContent = o[1] + (on ? ' · 使用中' : (o[0] === null ? '' : ''));
        var ld = document.createElement('span');
        ld.textContent = o[2] + (o[0] === null ? '(目前:' + (/^zh/i.test(HELM_NATIVE_LANG) ? '繁體中文' : 'English') + ')' : '');
        lb.appendChild(ln); lb.appendChild(ld);
        lb.addEventListener('click', function () {
          try { if (o[0]) localStorage.setItem('helm.lang', o[0]); else localStorage.removeItem('helm.lang'); } catch (e) {}
          location.reload();
        });
        panel.appendChild(lb);
      });

      if (current() === 'christmas') {
        var fxb = document.createElement('button');
        fxb.type = 'button';
        fxb.className = 'helm-theme-option helm-fx-toggle';
        fxb.setAttribute('aria-pressed', fxOn() ? 'true' : 'false');
        var fxn = document.createElement('b');
        fxn.textContent = '節慶動效：' + (fxOn() ? '開' : '關');
        var fxd = document.createElement('span');
        fxd.textContent = '小燈泡呼吸、飄雪與燭光暈。關閉後畫面完全靜止，設定存在此裝置。';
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
