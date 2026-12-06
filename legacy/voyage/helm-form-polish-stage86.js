/* 工時表單微調：1) iOS 的日期／時間欄寬度與其他欄位一致；2) 從請假卡開的表單隱藏「假別／請假名稱」與「記錄類型」（值不變）。只改顯示。 */
(function () {
  var s = document.createElement('style');
  s.textContent =
    '.hw-dialog input[type="date"],.hw-dialog input[type="time"]{-webkit-appearance:none;appearance:none;display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;min-height:44px;margin-top:6px;text-align:left}' +
    '.hw-dialog input[type="date"]::-webkit-date-and-time-value,.hw-dialog input[type="time"]::-webkit-date-and-time-value{text-align:left;margin:0;min-height:1.4em}' +
    '.hw-dialog label.helm-hide-86{display:none!important}';
  document.head.appendChild(s);
  function apply(d) {
    var h2 = d.querySelector('header h2');
    var leaveNew = !!h2 && h2.textContent.trim() === '記錄請假';
    d.querySelectorAll('label').forEach(function (l) {
      var t = l.textContent.trim();
      var target = t.indexOf('假別／請假名稱') === 0 || t.indexOf('記錄類型') === 0;
      l.classList.toggle('helm-hide-86', leaveNew && target);
    });
  }
  function run() { document.querySelectorAll('dialog.hw-dialog[open]').forEach(apply); }
  var pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(function () { pending = 0; run(); }, 20); }
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['open'] });
  document.addEventListener('click', schedule, true);
})();
