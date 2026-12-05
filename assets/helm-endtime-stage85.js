/* 工時表單：在「開始時間」旁即時顯示結束時間（開始＋時數，跨日標示隔天）。只改顯示，不動資料。 */
(function () {
  var CLS = 'helm-endtime-85';
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function update(d) {
    var timeInput = d.querySelector('input[type="time"]');
    var tag = d.querySelector('.' + CLS);
    if (!timeInput) { if (tag) tag.remove(); return; }
    var hoursInput = null;
    d.querySelectorAll('label').forEach(function (l) {
      if (!hoursInput && l.textContent.indexOf('時數') === 0) hoursInput = l.querySelector('input[type="number"]');
    });
    var label = timeInput.closest('label');
    if (!label || !hoursInput) { if (tag) tag.remove(); return; }
    var m = /^(\d{2}):(\d{2})$/.exec(timeInput.value || '');
    var h = parseFloat(hoursInput.value);
    var text = '';
    if (m && isFinite(h) && h > 0) {
      var total = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Math.round(h * 60);
      var day = Math.floor(total / 1440), mins = total % 1440;
      text = '結束 ' + (day > 0 ? '隔天 ' : '') + two(Math.floor(mins / 60)) + ':' + two(mins % 60);
    }
    if (!text) { if (tag) tag.remove(); return; }
    if (!tag) {
      tag = document.createElement('small');
      tag.className = CLS;
      tag.style.cssText = 'display:block;margin:-4px 0 8px;opacity:.85';
      label.insertAdjacentElement('afterend', tag);
    } else if (tag.previousElementSibling !== label) {
      label.insertAdjacentElement('afterend', tag);
    }
    if (tag.textContent !== text) tag.textContent = text;
  }
  function run() { document.querySelectorAll('dialog.hw-dialog[open]').forEach(update); }
  var pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(function () { pending = 0; run(); }, 30); }
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'value'] });
  document.addEventListener('input', schedule, true);
  document.addEventListener('change', schedule, true);
})();
