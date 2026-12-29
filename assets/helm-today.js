/* HELM 今日甲板（2026-12-28 備齊）：不新增第 10 箱，左欄最上 extra 入口、內建頁面。
   一眼看今天：打卡／工時／逾期／待驗收／公司還欠多少／待拍板，資料全部來自原 9 箱與
   共同大腦（helm_today_v1 一支聚合 RPC，逐區查功能開關，關掉的區不回資料），不另存一份。
   提醒只出現真的要處理的事；搜尋找任務／同舟／大腦條目；快速新增開原生任務卡一張。
   背景不自動重繪打斷輸入，只在開啟／手動重新整理／快速新增後讀回。
   功能開關 today 預設開，艦長可在艦長大小事逐人關閉；關閉入口隱藏且後端 RPC 擋。 */
(function () {
  if (window.__helmToday) return;
  var root = null, styleEl = null, mountObserver = null, mountFrame = null;
  var data = null, loading = false, notice = '', searchTimer = null, searchSeq = 0;
  var quickDraft = '', quickBusy = false;
  function bridge() { return window.__helmAccessBridge || null; }
  function enabled() { var b = bridge(); return !b || b.featureEnabled('today') !== false; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
  function tpeToday() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function money(n) { return 'NT$ ' + Math.round(Number(n) || 0).toLocaleString('zh-TW'); }
  function ensureStyle() {
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'helm-today-css';
    styleEl.textContent =
      '#helm-today-page{background:var(--helm-bg);color:var(--helm-text);overflow:auto;font-family:var(--helm-font);box-sizing:border-box;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}'
      + '[data-helm-today-open] > main.workspace{display:none}'
      + '#helm-today-page{position:relative;flex:1;min-width:0;min-height:0;max-width:100%}'
      + '.ht-wrap{max-width:1100px;margin:0 auto;display:flex;flex-direction:column;gap:16px}'
      + '.ht-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.ht-head h2{margin:0;font-size:26px;flex:1}'
      + '.ht-sub{font-size:13px;color:var(--helm-text-3)}'
      + '.ht-btn{min-height:44px;border:1px solid var(--helm-border);background:var(--helm-surface);color:inherit;border-radius:12px;padding:8px 14px;cursor:pointer;font:inherit}'
      + '.ht-primary{background:var(--helm-accent)!important;color:var(--helm-on-accent)!important;border-color:transparent!important}'
      + '.ht-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}'
      + '.ht-stat{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:16px;padding:14px;text-align:left;cursor:pointer;font:inherit;color:inherit;box-shadow:var(--helm-card-shadow);min-height:88px}'
      + '.ht-stat .ht-k{font-size:13px;color:var(--helm-text-3)}'
      + '.ht-stat .ht-v{font-size:24px;font-weight:700;margin-top:4px;line-height:1.2;white-space:nowrap}'
      + '.ht-stat .ht-d{font-size:12px;color:var(--helm-text-3);margin-top:2px}'
      + '.ht-stat.ht-alert{border-color:var(--helm-warning)}.ht-stat.ht-alert .ht-v{color:var(--helm-warning)}'
      + '.ht-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}'
      + '.ht-card{background:var(--helm-surface);border:1px solid var(--helm-border);border-radius:16px;padding:16px;box-shadow:var(--helm-card-shadow)}'
      + '.ht-card h3{margin:0 0 10px;font-size:17px;display:flex;justify-content:space-between;align-items:center;gap:8px}'
      + '.ht-card h3 .ht-n{color:var(--helm-text-3);font-size:13px;font-weight:400}'
      + '.ht-row{display:flex;gap:8px;align-items:center;padding:8px 0;border-top:1px solid var(--helm-border);min-height:44px;box-sizing:border-box}'
      + '.ht-row:first-of-type{border-top:0}.ht-row .ht-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.ht-pill{border:1px solid var(--helm-border);border-radius:999px;padding:2px 8px;font-size:12px;color:var(--helm-text-3);white-space:nowrap}'
      + '.ht-pill.ht-warn{border-color:var(--helm-warning);color:var(--helm-warning)}'
      + '.ht-empty{color:var(--helm-text-3);padding:12px 0;text-align:center}'
      + '.ht-notice{border:1px solid var(--helm-border);border-radius:12px;padding:12px;background:var(--helm-surface-muted)}'
      + '.ht-bar{display:flex;gap:8px;flex-wrap:wrap}.ht-bar input{flex:1;min-width:180px;min-height:44px;border:1px solid var(--helm-border);border-radius:12px;background:var(--helm-surface);color:inherit;padding:8px 12px;font:inherit;box-sizing:border-box}'
      + '.ht-group{font-size:13px;color:var(--helm-text-3);margin:12px 0 2px}'
      + '@media (max-width:980px){.ht-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}'
      + '@media (max-width:760px){.ht-grid{grid-template-columns:1fr}.ht-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.ht-stat .ht-v{font-size:20px}}';
    document.head.appendChild(styleEl);
  }
  function mountPage() {
    if (!root) return false;
    var main = document.querySelector('main.workspace');
    var shell = main ? main.parentElement : (document.querySelector('.app-shell,.tf-sb-root') || (document.querySelector('aside.tf-nav')||{}).parentElement || document.body);
    if (!shell) return false;
    if (main) { if (root.parentElement !== shell || root.previousElementSibling !== main) main.after(root); }
    else if (root.parentElement !== shell) shell.appendChild(root);
    shell.setAttribute('data-helm-today-open', '');
    return true;
  }
  function watchMount() {
    if (mountObserver) return;
    mountObserver = observeBox('today-mount', document.documentElement, function () {
      if (!root || mountFrame !== null) return;
      mountFrame = requestAnimationFrame(function () {
        mountFrame = null;
        if (!root) return;
        var main = document.querySelector('main.workspace');
        if (!root.isConnected || root.parentElement === document.body || (main && root.previousElementSibling !== main)) mountPage();
      });
    }, { childList: true, subtree: true });
  }
  function close() {
    if (mountObserver) { mountObserver(); mountObserver = null; }
    document.querySelectorAll('[data-helm-today-open]').forEach(function (s) { s.removeAttribute('data-helm-today-open'); });
    if (root) { root.remove(); root = null; }
    document.removeEventListener('click', closeOnNav, true);
  }
  function closeOnNav(e) {
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && item.id !== 'helm-today-nav') close();
  }
  /* 跳到原箱子：點左欄原入口，不另開頁、不複製功能。 */
  function goNav(label, id) {
    var btn = id ? document.getElementById(id) : null;
    if (!btn) {
      var items = document.querySelectorAll('aside.tf-nav :is(button, a)');
      for (var i = 0; i < items.length; i++) {
        if ((items[i].textContent || '').indexOf(label) >= 0) { btn = items[i]; break; }
      }
    }
    if (btn) btn.click();
  }
  function stat(key, label, value, detail, alert, go) {
    return '<button type="button" class="ht-stat' + (alert ? ' ht-alert' : '') + '" data-ht-go="' + go + '" aria-label="' + esc(label) + '：' + esc(value) + '，前往查看">'
      + '<div class="ht-k">' + esc(label) + '</div><div class="ht-v">' + esc(value) + '</div>'
      + (detail ? '<div class="ht-d">' + esc(detail) + '</div>' : '') + '</button>';
  }
  function taskRows(items, emptyText, pillFn) {
    if (!items || !items.length) return '<div class="ht-empty">' + esc(emptyText) + '</div>';
    return items.map(function (i) {
      return '<div class="ht-row"><span class="ht-t">' + esc(i.title) + '</span>'
        + (i.number ? '<span class="ht-pill">TQ-' + esc(i.number) + '</span>' : '')
        + pillFn(i) + '</div>';
    }).join('');
  }
  function section(title, count, inner, go, goLabel) {
    return '<section class="ht-card"><h3>' + esc(title)
      + '<span class="ht-n">' + esc(count) + '</span></h3>' + inner
      + '<div style="margin-top:10px"><button type="button" class="ht-btn" data-ht-go="' + go + '">' + esc(goLabel) + '</button></div></section>';
  }
  function render() {
    if (!root) return;
    var d = data || {};
    var stats = '', sections = '';
    if (d.punch) {
      stats += stat('punch', '上班卡', d.punch.morning_at ? '⚓ ' + d.punch.morning_at : '未查到',
        d.punch.morning_at ? '已打卡' : '平日 08:28 查卡', false, 'worklog');
    }
    if (d.hours) {
      var h = Number(d.hours.total) || 0, remain = Math.max(8 - h, 0);
      stats += stat('hours', '今日工時', h + ' 小時', remain > 0 ? '還差 ' + remain + ' 小時滿 8' : '已滿 8 小時', remain > 0, 'worklog');
    }
    if (d.overdue) stats += stat('overdue', '逾期任務', d.overdue.count + ' 件', d.overdue.count ? '到期日已過' : '沒有逾期', d.overdue.count > 0, 'projects');
    if (d.review) stats += stat('review', '待驗收', d.review.count + ' 件', d.review.count ? '等你驗收' : '沒有待驗收', false, 'projects');
    if (d.owed) stats += stat('owed', '公司還欠', money(d.owed.total), d.owed.count + ' 筆未收', Number(d.owed.total) > 0, 'sea');
    if (d.pending) stats += stat('pending', '待你拍板', d.pending.count + ' 件', d.pending.count ? 'AI 交成果等你' : '沒有待拍板', d.pending.count > 0, 'brain');
    if (d.overdue) sections += section('逾期任務', d.overdue.count + ' 件',
      taskRows(d.overdue.items, '沒有逾期，讚。', function (i) { return '<span class="ht-pill ht-warn">到期 ' + esc(i.due_date) + '</span>'; }),
      'projects', '去專案處理');
    if (d.review) sections += section('待驗收', d.review.count + ' 件',
      taskRows(d.review.items, '沒有待驗收。', function () { return '<span class="ht-pill">驗收中</span>'; }),
      'projects', '去專案驗收');
    if (d.owed) sections += section('公司還欠多少', money(d.owed.total),
      taskRows(d.owed.items, '沒有未收代墊。', function (i) { return '<span class="ht-pill">' + esc(money(i.owed)) + '</span>'; }),
      'sea', '去海門望潮');
    if (d.pending) sections += section('待你拍板', d.pending.count + ' 件',
      taskRows(d.pending.items, '沒有待拍板。', function (i) {
        return '<span class="ht-pill ht-warn">' + esc({ zhuge: '諸葛亮', gpt: 'GPT', codex: 'Codex', gemini: 'Gemini' }[i.assignee] || '待拍板') + '</span>';
      }), 'brain', '去共同大腦拍板');
    var searchVal = '';
    var oldSearch = root.querySelector('[data-ht-search]');
    if (oldSearch) searchVal = oldSearch.value;
    root.innerHTML = '<div class="ht-wrap">'
      + '<div class="ht-head"><div><div class="ht-sub">人生總部 · 今天先看這裡</div><h2>今日甲板</h2></div>'
      + '<div class="ht-sub">' + esc(d.date || tpeToday()) + '（台北）</div>'
      + '<button type="button" class="ht-btn" data-ht-refresh>重新整理</button></div>'
      + (notice ? '<div class="ht-notice" role="status">' + esc(notice) + '</div>' : '')
      + (loading && !data ? '<div class="ht-card ht-empty">讀取中…</div>'
        : stats ? '<div class="ht-stats">' + stats + '</div>'
        : '<div class="ht-card ht-empty">今天沒有要處理的提醒，或相關功能尚未開啟。</div>')
      + '<section class="ht-card"><h3>快速新增</h3><div class="ht-bar">'
      + '<input data-ht-quick maxlength="120" placeholder="開一張任務卡：輸入標題按新增" aria-label="快速新增任務卡標題" value="' + esc(quickDraft) + '">'
      + '<button type="button" class="ht-btn ht-primary" data-ht-quick-add' + (quickBusy ? ' disabled' : '') + '>＋ 新增任務卡</button>'
      + '<button type="button" class="ht-btn" data-ht-go="worklog">記工時</button>'
      + '<button type="button" class="ht-btn" data-ht-go="brain">開卡派工</button>'
      + '</div><div class="ht-sub" style="margin-top:8px">任務卡只有原生看板一張，新增後在專案看得到。</div></section>'
      + '<section class="ht-card"><h3>全站搜尋</h3><div class="ht-bar">'
      + '<input data-ht-search maxlength="60" placeholder="找任務、同舟、大腦條目…" aria-label="全站搜尋" value="' + esc(searchVal) + '">'
      + '</div><div data-ht-results><div class="ht-empty">輸入關鍵字開始找。</div></div></section>'
      + (sections ? '<div class="ht-grid">' + sections + '</div>' : '')
      + '</div>';
    root.querySelector('[data-ht-refresh]').addEventListener('click', load);
    root.querySelectorAll('[data-ht-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var go = b.getAttribute('data-ht-go');
        if (go === 'brain') goNav('共同大腦', 'helm-brain-nav');
        else if (go === 'worklog') goNav('航行日誌');
        else if (go === 'sea') goNav('海門望潮');
        else goNav('全部任務');
      });
    });
    var quick = root.querySelector('[data-ht-quick]');
    quick.addEventListener('input', function () { quickDraft = quick.value; });
    root.querySelector('[data-ht-quick-add]').addEventListener('click', quickAdd);
    quick.addEventListener('keydown', function (e) { if (e.key === 'Enter') quickAdd(); });
    var search = root.querySelector('[data-ht-search]');
    search.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { runSearch(search.value); }, 300);
    });
    if (searchVal.trim()) runSearch(searchVal);
  }
  async function load() {
    var b = bridge(); if (!b || loading) return;
    loading = true; if (!data) render();
    try {
      data = await b.rpc('helm_today_v1', { p_date: tpeToday() });
      notice = '';
    } catch (e) {
      notice = '讀不到今日甲板：' + (e && e.message ? e.message : '請稍後再試') + '。沒有更動任何資料。';
    }
    loading = false; render();
  }
  async function quickAdd() {
    var b = bridge(); if (!b || !root || quickBusy) return;
    var input = root.querySelector('[data-ht-quick]');
    var title = (input.value || '').trim();
    quickDraft = input.value || '';
    if (!title) { notice = '先輸入任務標題再新增。'; render(); return; }
    quickBusy = true; render();
    try {
      var r = await b.rpc('helm_today_quick_task_v1', { p_title: title });
      quickDraft = '';
      await load();
      notice = '已新增任務卡 TQ-' + (r && r.number) + '「' + title + '」，在專案看得到。';
      render();
    } catch (e) {
      notice = '新增未完成：' + (e && e.message ? e.message : '請稍後再試') + '。沒有建立卡片。';
    }
    quickBusy = false; render();
  }
  async function runSearch(q) {
    var box = root && root.querySelector('[data-ht-results]');
    var b = bridge(); if (!box || !b) return;
    q = (q || '').trim();
    if (!q) { box.innerHTML = '<div class="ht-empty">輸入關鍵字開始找。</div>'; return; }
    var seq = ++searchSeq;
    box.innerHTML = '<div class="ht-empty">搜尋中…</div>';
    try {
      var r = await b.rpc('helm_today_search_v1', { p_q: q });
      if (seq !== searchSeq || !root) return;
      box = root.querySelector('[data-ht-results]'); if (!box) return;
      var html = '';
      if (r && r.tasks && r.tasks.length) html += '<div class="ht-group">任務</div>' + taskRows(r.tasks, '', function (i) {
        return '<span class="ht-pill">' + esc(i.status_label || i.status || '') + '</span>';
      });
      if (r && r.people && r.people.length) html += '<div class="ht-group">同舟名錄</div>' + r.people.map(function (p) {
        return '<div class="ht-row"><span class="ht-t">' + esc(p.name) + (p.department ? ' · ' + esc(p.department) : '') + '</span>'
          + (p.phone ? '<a class="ht-btn" style="text-decoration:none;display:inline-flex;align-items:center" href="tel:' + esc(p.phone) + '">撥 ' + esc(p.phone) + '</a>' : '') + '</div>';
      }).join('');
      if (r && r.brain && r.brain.length) html += '<div class="ht-group">共同大腦</div>' + r.brain.map(function (e) {
        return '<div class="ht-row"><span class="ht-t">' + esc(e.title) + '</span><span class="ht-pill">' + esc(e.zone_label || e.zone || '') + '</span></div>';
      }).join('');
      box.innerHTML = html || '<div class="ht-empty">找不到「' + esc(q) + '」。千帆廠商請在千帆名錄搜尋。</div>';
    } catch (e) {
      if (seq !== searchSeq || !root) return;
      box = root.querySelector('[data-ht-results]');
      if (box) box.innerHTML = '<div class="ht-empty">搜尋未完成：' + esc(e && e.message ? e.message : '請稍後再試') + '</div>';
    }
  }
  function open() {
    if (!enabled()) return;
    ensureStyle();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (root && root.isConnected) return;
    root = document.createElement('div');
    root.id = 'helm-today-page';
    if (!mountPage()) { root.remove(); root = null; return; }
    watchMount();
    var toggle = document.querySelector('button.tf-nav-toggle');
    if (window.innerWidth > 980 && toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    document.addEventListener('click', closeOnNav, true);
    render(); load();
  }
  function ensureNav() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-today-nav');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'helm-today-nav';
      btn.className = 'helm-fn';
      btn.type = 'button';
      btn.setAttribute('data-helm-feature', 'today');
      btn.textContent = '今日甲板';
      btn.dataset.helmNavKey = 'today';
      btn.addEventListener('click', function (e) {
        if (!enabled()) return;
        e.preventDefault(); e.stopPropagation();
        open();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
    btn.style.display = enabled() ? '' : 'none';
    if (!enabled() && root) close();
  }
  var navFrame = null;
  observeBox('today-nav', document.documentElement, function () {
    if (navFrame !== null) return;
    navFrame = requestAnimationFrame(function () { navFrame = null; ensureNav(); });
  }, { childList: true, subtree: true });
  window.addEventListener('helm-explicit-feature-gate', ensureNav);
  window.__helmToday = { ensureNav: ensureNav, close: close, open: open };
})();
