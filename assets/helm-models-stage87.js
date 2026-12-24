/* 手機版微調：1) 所有工時表單隱藏「記錄類型」（值不變）；2) 「我的工作模型」管理面板：關閉鈕固定在頂部、底部加關閉鈕、卡片式排版；3) 聖誕樹不遮擋按鈕。只改顯示。 */
(function () {
  var s = document.createElement('style');
  s.textContent =
    '.hw-dialog label.helm-rt-87{display:none!important}' +
    /* 聖誕樹：放到內容後面，不擋任何按鈕 */
    '#helm-xmas-tree,.helm-xmas-sym{pointer-events:none!important}' +
    '@media (max-width:820px){#helm-xmas-tree,.helm-xmas-sym{z-index:-1!important;opacity:.55!important}}' +
    /* 模型管理面板 */
    'dialog.helm-models-87[open]{display:flex!important;flex-direction:column;gap:10px;padding:0 14px 18px!important;box-sizing:border-box}' +
    'dialog.helm-models-87>*{order:10;margin:0!important;flex:none}' +
    'dialog.helm-models-87>.helm-close-top-87{order:-3;position:sticky;top:0;z-index:5;width:100%;min-height:44px;margin:0 -14px!important;width:calc(100% + 28px);border-radius:0!important;background:var(--helm-log-models-close);border-bottom:1px solid rgba(255,255,255,.14)!important;font-weight:700}' +
    'dialog.helm-models-87>h2{order:-2;font-size:20px;padding-top:14px}' +
    'dialog.helm-models-87>.helm-new-87{order:-1;width:100%;min-height:44px}' +
    'dialog.helm-models-87>p{order:0;font-size:13px;opacity:.75;line-height:1.5}' +
    'dialog.helm-models-87>label{order:1}' +
    'dialog.helm-models-87>label select{width:100%;min-height:44px;margin-top:6px;box-sizing:border-box}' +
    'dialog.helm-models-87>button:not(.helm-close-top-87):not(.helm-new-87):not(.helm-close-bottom-87){order:2;width:100%;min-height:44px}' +
    'dialog.helm-models-87>article{order:5;display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;padding:12px 14px;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:rgba(255,255,255,.04)}' +
    'dialog.helm-models-87>article>label{grid-column:1;display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;min-width:0}' +
    'dialog.helm-models-87>article>label input{width:22px;height:22px;flex:none;margin:0}' +
    'dialog.helm-models-87>article>p{grid-column:1/-1;grid-row:2;margin:0;font-size:13px;opacity:.72;line-height:1.5;padding-left:32px}' +
    'dialog.helm-models-87>article>button{grid-column:2;grid-row:1;min-height:40px;padding:0 14px;white-space:nowrap}' +
    'dialog.helm-models-87>details{order:8;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:4px 14px;background:rgba(255,255,255,.03)}' +
    'dialog.helm-models-87>details>summary{min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer}' +
    'dialog.helm-models-87>details>article{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.1)}' +
    'dialog.helm-models-87>details>article>b{font-weight:600;font-size:15px;opacity:.85;min-width:0}' +
    'dialog.helm-models-87>details>article>button{min-height:40px;padding:0 12px;white-space:nowrap}' +
    'dialog.helm-models-87>.helm-close-bottom-87{order:99;width:100%;min-height:48px;margin-top:6px!important;border:1px solid rgba(255,255,255,.2);border-radius:12px;background:rgba(255,255,255,.06);font-weight:700}';
  document.head.appendChild(s);

  function txt(e) { return (e.textContent || '').trim(); }
  function models(d) {
    var h2 = d.querySelector(':scope>h2');
    if (!h2 || txt(h2) !== '我的工作模型') { d.classList.remove('helm-models-87'); return; }
    d.classList.add('helm-models-87');
    var closeBtn = null;
    [].forEach.call(d.querySelectorAll(':scope>button'), function (b) {
      if (b.classList.contains('helm-close-bottom-87')) return;
      var t = txt(b);
      if (t === '關閉模型管理') { b.classList.add('helm-close-top-87'); closeBtn = b; }
      else if (t === '新增我的工作模型') b.classList.add('helm-new-87');
    });
    if (closeBtn && !d.querySelector(':scope>.helm-close-bottom-87')) {
      var nb = document.createElement('button');
      nb.type = 'button';
      nb.className = 'helm-close-bottom-87';
      nb.textContent = '關閉模型管理';
      nb.addEventListener('click', function (e) {
        e.preventDefault();
        var c = d.querySelector(':scope>.helm-close-top-87');
        if (c) c.click();
      });
      d.appendChild(nb);
    }
  }
  function apply(d) {
    var h2 = d.querySelector('header h2');
    var isNew = !!h2 && txt(h2) === '新增工時';
    d.querySelectorAll('label').forEach(function (l) {
      var t = txt(l);
      l.classList.toggle('helm-rt-87', t.indexOf('記錄類型') === 0 || (isNew && t.indexOf('關聯原任務') === 0));
    });
  }
  function run() {
    document.querySelectorAll('dialog.hw-dialog[open]').forEach(apply);
    document.querySelectorAll('dialog.hw-batch-review[open]').forEach(models);
  }
  var pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(function () { pending = 0; run(); }, 20); }
  /* 融合第5批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  observeBox('log-models', document.documentElement, schedule, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  document.addEventListener('click', schedule, true);
})();
