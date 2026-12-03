/* HELM stage80 (UIUX 第1批): ①篩選彈窗 Esc/點外面只關彈窗、不穿透、不觸發側欄收合
   ②手機版面(分段分頁列、看板欄位切換列、裝飾與浮鈕避開內容) ③甘特圖預設置中今天+未排程提示
   ④建卡樂觀顯示+完成提示。純前端 DOM 補丁,不改資料與後端。 */
(function () {
  if (window.__helmUiux80) return; window.__helmUiux80 = 1;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var css = ''
    /* ② 手機 */
    + '@media (max-width:700px){'
    + '.board-toolbar{flex-wrap:wrap !important;gap:6px !important;flex:0 0 auto !important;height:auto !important;min-height:0 !important;max-height:none !important;overflow:visible !important;padding-bottom:6px !important;}'
    + '.board-toolbar .view-tabs{flex:1 1 100% !important;display:grid !important;grid-template-columns:repeat(4,1fr) !important;gap:2px !important;padding:2px !important;border-radius:10px !important;background:rgba(127,163,178,.12) !important;overflow:hidden !important;}'
    + '.board-toolbar .view-tabs .view-tab{flex:1 1 auto !important;min-width:0 !important;padding:7px 2px !important;font-size:12px !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;text-align:center !important;min-height:34px !important;}'
    + '.board-toolbar .toolbar-tools{flex:1 1 100% !important;justify-content:flex-end !important;}'
    + '.helm-xmas-sym:not(.hx-hat){display:none !important;}'
    + '#helm-ai-summary-btn{bottom:10px !important;right:10px !important;opacity:.85;}'
    + '.workspace{padding-bottom:52px !important;}'
    + '.helm-colbar{display:flex !important;}'
    + '.icon-button,.view-tab,.add-task-button{min-width:34px;min-height:34px;}'
    + '}'
    + '.helm-colbar{display:none;gap:6px;overflow-x:auto;padding:4px 2px 8px;position:sticky;top:0;z-index:5;-webkit-overflow-scrolling:touch;scrollbar-width:none;}'
    + '.helm-colbar::-webkit-scrollbar{display:none;}'
    + '.helm-colbar button{flex:0 0 auto;border:1px solid rgba(127,163,178,.35);background:rgba(127,163,178,.1);color:inherit;border-radius:999px;padding:5px 11px;font-size:12px;cursor:pointer;white-space:nowrap;min-height:32px;}'
    + '.helm-colbar button.on{background:rgba(94,231,255,.18);border-color:rgba(94,231,255,.7);font-weight:600;}'
    /* ④ 樂觀卡與提示 */
    + '.helm-optimistic{opacity:.72;border:1px dashed rgba(94,231,255,.6) !important;position:relative;}'
    + '.helm-optimistic .helm-opt-tag{display:inline-block;margin-top:6px;font-size:11px;color:#5ee7ff;}'
    + '.helm-toast80{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:100000;background:#0a3547;color:#e8fbff;border:1px solid #1a5a72;border-radius:10px;padding:8px 16px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:90vw;}'
    + '.helm-dialog-hidden80{opacity:0 !important;pointer-events:none !important;}'
    /* ③ 甘特 */
    + '.helm-unsched{margin:6px 0 8px;padding:8px 12px;border:1px solid rgba(255,190,90,.45);background:rgba(255,190,90,.08);border-radius:10px;font-size:12.5px;line-height:1.6;}'
    + '.helm-unsched b{color:#ffc46b;}'
    + '.helm-unsched .helm-unsched-list{display:none;margin-top:6px;max-height:160px;overflow:auto;}'
    + '.helm-unsched.open .helm-unsched-list{display:block;}'
    + '.helm-unsched button.tgl{background:none;border:none;color:#5ee7ff;cursor:pointer;font-size:12.5px;padding:0 4px;text-decoration:underline;}'
    + '.helm-unsched .chip{display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;border-radius:999px;border:1px solid rgba(127,163,178,.4);background:rgba(127,163,178,.12);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle;}'
    + '.gantt_row.helm-unscheduled-row .gantt_tree_content::after{content:" · 未排程";color:#ffc46b;font-size:11px;margin-left:6px;}';
  var st = document.createElement('style'); st.id = 'helm-uiux80-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function toast(msg, ms) {
    var t = document.createElement('div'); t.className = 'helm-toast80'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 2600);
  }

  /* ① 篩選彈窗 */
  function menuEl() { return $('.task-filter-menu'); }
  function inFilterUI(n) { return !!(n && n.closest && n.closest('.task-filter-menu,.task-filter-trigger,[class*="task-filter"]')); }
  function closeFilter() {
    var tr = $('.task-filter-trigger');
    if (tr && menuEl()) tr.click();
  }
  var swallow = false;
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (!menuEl()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    closeFilter();
  }, true);
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (!menuEl()) { swallow = false; return; }
      if (inFilterUI(e.target)) return;
      swallow = true; e.stopPropagation(); e.preventDefault();
    }, true);
  });
  ['pointerup', 'mouseup', 'touchend', 'click'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (!swallow) return;
      e.stopPropagation(); e.preventDefault();
      if (ev === 'click') { swallow = false; closeFilter(); }
    }, true);
  });

  /* ② 手機:看板欄位切換列 */
  var colTimer = 0;
  function buildColbar() {
    var board = $('.board'); if (!board) { $$('.helm-colbar').forEach(function (n) { n.remove(); }); return; }
    var cols = $$('.board-column', board);
    var sig = cols.map(function (c) { var h = $('h2', c); return (h ? h.textContent : '') + (c.querySelectorAll('.task-card').length); }).join('|');
    var bar = $('.helm-colbar');
    if (bar && bar.__sig === sig && bar.nextElementSibling === board) return;
    if (bar) bar.remove();
    bar = document.createElement('div'); bar.className = 'helm-colbar'; bar.__sig = sig; bar.setAttribute('role', 'tablist');
    cols.forEach(function (c, i) {
      var h = $('h2', c); var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.textContent = (h ? h.textContent.trim() : '欄' + (i + 1)).replace(/\s+/g, ' ');
      b.addEventListener('click', function () {
        c.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
        $$('.helm-colbar button', bar.parentNode).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on');
      });
      bar.appendChild(b);
    });
    board.parentNode.insertBefore(bar, board);
    markActiveCol();
  }
  function markActiveCol() {
    var board = $('.board'), bar = $('.helm-colbar'); if (!board || !bar) return;
    var cols = $$('.board-column', board), br = board.getBoundingClientRect(), best = 0, bd = 1e9;
    cols.forEach(function (c, i) { var d = Math.abs(c.getBoundingClientRect().left - br.left); if (d < bd) { bd = d; best = i; } });
    $$('button', bar).forEach(function (b, i) { b.classList.toggle('on', i === best); });
  }
  document.addEventListener('scroll', function (e) { if (e.target && e.target.classList && e.target.classList.contains('board')) markActiveCol(); }, true);

  /* ④ 建卡樂觀顯示 */
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest && e.target.closest('dialog.task-dialog form.task-form button[type=submit]');
    if (!btn) return;
    var form = btn.closest('form'), dlg = btn.closest('dialog');
    var titleEl = $('textarea', form); var title = titleEl ? titleEl.value.trim() : ''; if (!title) return;
    var statusBtn = $$('button', form).filter(function (b) { return /待|執行|規劃|進行|驗收|阻礙|完成|Backlog|To do|In progress|In review|Blocked|Done/i.test(b.textContent) && b.textContent.length < 30; })[0];
    var colName = statusBtn ? statusBtn.textContent.trim() : '';
    var cols = $$('.board-column'); var target = null;
    cols.forEach(function (c) { var h = $('h2', c); if (h && colName && h.textContent.trim().toLowerCase().indexOf(colName.toLowerCase()) === 0 && !target) target = c; });
    var ph = null;
    if (target) {
      var list = $('.column-list', target); var empty = $('.column-empty', list);
      if (empty) empty.style.display = 'none';
      ph = document.createElement('article'); ph.className = 'task-card task-card-main helm-optimistic';
      ph.innerHTML = '<div style="padding:10px 12px"></div>';
      var d = ph.firstChild; var t = document.createElement('div'); t.textContent = title; t.style.fontWeight = '600';
      var tag = document.createElement('span'); tag.className = 'helm-opt-tag'; tag.textContent = '⏳ 儲存中…';
      d.appendChild(t); d.appendChild(tag); list.insertBefore(ph, list.firstChild);
    }
    var t0 = Date.now(), done = false;
    function finish(ok) {
      if (done) return; done = true; clearInterval(iv);
      if (ph) ph.remove(); var emp = target && $('.column-empty', $('.column-list', target)); if (emp) emp.style.display = '';
      dlg.classList.remove('helm-dialog-hidden80');
      if (ok) toast('✓ 已建立「' + (title.length > 20 ? title.slice(0, 20) + '…' : title) + '」');
    }
    var iv = setInterval(function () {
      var real = $$('.task-card:not(.helm-optimistic)').some(function (c) { return c.textContent.indexOf(title) > -1; });
      if (real) return finish(true);
      if (Date.now() - t0 > 30000) { finish(false); toast('建立可能未完成,請重新確認看板', 5000); }
    }, 400);
    /* 對話框立即視覺隱藏(資料仍照原流程送出);若 12 秒仍未成功就還原對話框,讓錯誤訊息可見 */
    var moreLab = $$('span', form).filter(function (x) { return x.textContent.trim() === 'Create more'; })[0];
    var moreToggle = moreLab && moreLab.parentElement.querySelector('button,input,[role=switch]');
    var keepOpen = !!moreToggle && (moreToggle.checked === true || ['aria-checked', 'aria-pressed', 'data-checked', 'data-state'].some(function (a) { var v = moreToggle.getAttribute(a); return v === 'true' || v === 'checked' || v === 'on'; }) || /\b(on|checked|active)\b/.test(moreToggle.className));
    if (ph && !keepOpen) {
      setTimeout(function () { dlg.classList.add('helm-dialog-hidden80'); }, 60);
      setTimeout(function () { if (!done && dlg.isConnected && dlg.open) dlg.classList.remove('helm-dialog-hidden80'); }, 12000);
    }
  }, true);

  /* ③ 甘特圖 */
  function ganttTick() {
    var gv = $('.gantt-view'); if (!gv) { window.__helmGanttDone = 0; $$('.helm-unsched').forEach(function (n) { n.remove(); }); return; }
    var rows = $$('.gantt_row.gantt_row_task', gv).filter(function (r) { return r.getAttribute('aria-level') !== '1'; }); if (!rows.length) return;
    var hasBar = !!$('.gantt_task_line', gv);
    var un = rows.filter(function (r) { var id = r.getAttribute('task_id'); return !$('.gantt_task_line[task_id="' + id + '"]', gv); });
    if (!hasBar) { rows.forEach(function (r) { r.classList.add('helm-unscheduled-row'); }); }
    var n = hasBar ? un.length : rows.length;
    var box = $('.helm-unsched');
    if (!n) { if (box) box.remove(); }
    else {
      var names = (hasBar ? un : rows).map(function (r) { var c = $('.gantt_tree_content', r); return c ? c.textContent.trim() : ''; });
      var key = n + names.join('|');
      if (!box || box.__key !== key) {
        if (box) box.remove();
        box = document.createElement('div'); box.className = 'helm-unsched'; box.__key = key;
        box.innerHTML = '<b>' + n + ' 張任務還沒排程</b>（沒有起訖日，所以沒有長條）。 <button type="button" class="tgl">顯示清單</button><div class="helm-unsched-list"></div>';
        var lst = $('.helm-unsched-list', box);
        names.forEach(function (nm) { var s = document.createElement('span'); s.className = 'chip'; s.textContent = nm; lst.appendChild(s); });
        $('.tgl', box).addEventListener('click', function () { var o = box.classList.toggle('open'); this.textContent = o ? '收起清單' : '顯示清單'; });
        gv.parentNode.insertBefore(box, gv);
      }
    }
    if (!window.__helmGanttDone) {
      window.__helmGanttDone = 1;
      var tb = $('.gantt-today-button', gv.parentNode) || $('.gantt-today-button');
      if (tb) { tb.click(); setTimeout(centerToday, 500); }
    }
  }
  function centerToday() {
    var hs = $('.gantt_hor_scroll'); if (!hs) return;
    var tl = $('.timeline_cell'); if (!tl) return;
    var mk = $('.gantt-today-marker'); if (!mk) return;
    var mr = mk.getBoundingClientRect(), tr = tl.getBoundingClientRect();
    var delta = (mr.left + mr.width / 2) - (tr.left + tr.width / 2);
    hs.scrollLeft = hs.scrollLeft + delta; hs.dispatchEvent(new Event('scroll'));
  }

  var mo = new MutationObserver(function () {
    clearTimeout(colTimer); colTimer = setTimeout(function () { buildColbar(); ganttTick(); }, 250);
  });
  function start() { mo.observe(document.body, { childList: true, subtree: true }); buildColbar(); ganttTick(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
