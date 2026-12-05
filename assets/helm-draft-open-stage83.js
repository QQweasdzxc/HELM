/* 航行日誌「一句話草稿」固定展開，不可收合 */
(function () {
  var s = document.createElement('style');
  s.textContent = '.hw-draft-disclosure>summary{pointer-events:none;cursor:default;list-style:none}.hw-draft-disclosure>summary::-webkit-details-marker{display:none}.hw-draft-disclosure>summary::marker{content:""}';
  document.head.appendChild(s);
  function open() {
    document.querySelectorAll('details.hw-draft-disclosure').forEach(function (d) { if (!d.open) d.open = true; });
  }
  new MutationObserver(open).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('.hw-draft-disclosure>summary');
    if (t) e.preventDefault();
  }, true);
  open();
})();
