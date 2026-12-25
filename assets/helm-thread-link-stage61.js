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
  /* 融合第6批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('thread-link', document.documentElement, function () { apply(); }, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  apply();
})();

/* stage61: 多裝置同步(方案 A 補強):分頁回到前景/取得焦點時,若離開超過「背景重新整理間隔」
   (航行設定,預設 3 分鐘)且畫面沒有在編輯、剛回來還沒開始操作,才重新讀取一次。
   背景更新不得打斷前台:正在輸入/開彈窗/剛捲動閱讀都不重讀,交給定時同步。 */
(function () {
  if (window.__helmFocusRefresh) return;
  window.__helmFocusRefresh = 1;
  var away = 0, lastRun = 0, lastInteract = 0;
  ['pointerdown','keydown','wheel','touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () { lastInteract = Date.now(); }, { passive: true, capture: true });
  });
  function cadence() { return window.HelmRefresh ? window.HelmRefresh.cadenceMs : 180000; }
  function safe() {
    if (document.visibilityState !== 'visible') return false;
    if (window.HelmRefresh && window.HelmRefresh.busy()) return false;
    if (document.querySelector('[role=dialog],[aria-modal=true],[role=menu],.context-menu,.tf-read-notice,.cm-focused')) return false;
    var a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return false;
    if (Date.now() - lastInteract < 3000) return false; /* 剛回來就開始操作/閱讀,不打斷 */
    return true;
  }
  function back() {
    if (!away || Date.now() - away < cadence() || Date.now() - lastRun < cadence()) { away = 0; return; }
    away = 0;
    setTimeout(function () {
      try {
        if (!safe()) return;
        var b = Array.prototype.slice.call(document.querySelectorAll('.helm-nav-footer button')).filter(function (x) { return x.textContent.indexOf('重新讀取') >= 0; })[0];
        if (b) { lastRun = Date.now(); b.click(); }
      } catch (_) {}
    }, 400);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') away = Date.now(); else back();
  });
  window.addEventListener('blur', function () { if (!away) away = Date.now(); });
  window.addEventListener('focus', back);
})();
