/* HELM sidebar entry: 天眼鑑庫（新版） link into the nav. */
(function () {
  if (window.__helmErpNextEntry) return; window.__helmErpNextEntry = 1;
  var TARGET = './erp-next/';
  function relabel(nav) {
    nav.querySelectorAll('a,button').forEach(function (el) {
      var t = el.textContent || '';
      if (t.indexOf('ERP 庫存設備') >= 0 && t.indexOf('舊版') < 0) el.textContent = t.replace('ERP 庫存設備', 'ERP 庫存設備（舊版）');
    });
  }
  function ensure() {
    var nav = document.querySelector('.tf-nav');
    if (!nav) return false;
    relabel(nav);
    if (nav.querySelector('.helm-erpnext-entry')) return true;
    var a = document.createElement('a');
    a.className = 'helm-fn helm-erpnext-entry';
    a.href = TARGET;
    a.textContent = '天眼鑑庫（新版）';
    a.style.textDecoration = 'none';
    nav.appendChild(a);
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
