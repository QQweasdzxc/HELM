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
