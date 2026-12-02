/* HELM stage61: 任務「對話」按鈕接到該任務的留言討論串(前端)。
   原按鈕為停用狀態並顯示「對話尚未接入」。改為:啟用、改標籤、點下去捲到留言區並對焦輸入框。 */
(function () {
  var LABEL = '前往任務討論';
  var TIP = '跳到這個任務的留言討論串';
  function patch(btn) {
    if (!btn || btn.dataset.helmThreadLink === '1') return;
    btn.dataset.helmThreadLink = '1';
  }
  function apply() {
    var btns = document.querySelectorAll('.detail-open-thread-action');
    btns.forEach(function (btn) {
      patch(btn);
      if (btn.disabled) btn.disabled = false;
      btn.removeAttribute('disabled');
      btn.title = TIP;
      var span = btn.querySelector('span');
      if (span && span.firstChild && span.firstChild.nodeType === 3) { if (span.firstChild.nodeValue !== LABEL) span.firstChild.nodeValue = LABEL; }
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest && e.target.closest('.detail-open-thread-action');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var box = document.querySelector('.comment-inline-media [contenteditable="true"], .comment-inline-media textarea, .comment-inline-media');
    var host = document.querySelector('.comment-inline-media');
    var target = host ? (host.closest('form') || host) : null;
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () {
      var ed = host.querySelector('[contenteditable="true"]') || host.querySelector('textarea') || host;
      try { ed.focus({ preventScroll: true }); } catch (_) {}
    }, 350);
  }, true);
  var t = null;
  new MutationObserver(function () {
    if (t) return;
    t = setTimeout(function () { t = null; apply(); }, 60);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  apply();
})();
