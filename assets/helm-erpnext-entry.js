/* HELM sidebar entry: 天眼鑑庫 link into the nav. */
(function () {
  if (window.__helmErpNextEntry) return; window.__helmErpNextEntry = 1;
  var TARGET = './erp-next/';
  var LABEL = '▣　天眼鑑庫';
  function relabel(nav) {
    nav.querySelectorAll('a,button').forEach(function (el) {
      if (el.classList.contains('helm-erpnext-entry')) return;
      var t = el.textContent || '';
      if (t.indexOf('ERP 庫存設備') >= 0 && t.indexOf('舊版') < 0) el.textContent = t.replace('ERP 庫存設備', 'ERP 庫存設備（舊版）');
    });
  }
  function styleEntry(a, nav) {
    var ref = [].slice.call(nav.querySelectorAll('button.helm-fn')).find(function (b) { return (b.textContent || '').indexOf('ERP 庫存設備') >= 0; }) || nav.querySelector('button.helm-fn');
    if (ref) {
      var cs = getComputedStyle(ref);
      ['padding', 'paddingRight', 'minHeight', 'fontSize', 'fontWeight', 'color', 'borderRadius', 'textAlign', 'lineHeight'].forEach(function (p) { a.style[p] = cs[p]; });
    }
    a.style.display = 'block';
    a.style.cursor = 'pointer';
    a.style.textDecoration = 'none';
    a.style.boxSizing = 'border-box';
    a.style.width = '100%';
  }
  function ensure() {
    var nav = document.querySelector('.tf-nav');
    if (!nav) return false;
    relabel(nav);
    var a = nav.querySelector('.helm-erpnext-entry');
    if (!a) {
      a = document.createElement('a');
      a.className = 'helm-fn helm-erpnext-entry';
      a.href = TARGET;
      var anchor = nav.querySelector('.helm-project-search') || nav.querySelector('details.helm-projects') || null;
      if (anchor) nav.insertBefore(a, anchor); else nav.appendChild(a);
    }
    if (a.textContent !== LABEL) a.textContent = LABEL;
    if (!a.__erpnextClick) { a.__erpnextClick = 1; a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); window.location.href = TARGET; }); }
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
    new MutationObserver(function () { ensure(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
