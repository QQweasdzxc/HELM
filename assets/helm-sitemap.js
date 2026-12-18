/* HELM 舵台輿圖:Ai Board 專案頁上方全站完成度總覽(改名前後皆辨識,專案改名由本人處理)。完成度為評估值,維護方式:只改下方 DATA 的 pct/status/note,
   不用改程式邏輯。點卡片會去點左欄對應入口(功能清單以左欄實際入口為準,找不到就提示)。 */
(function () {
  'use strict';
  if (window.__helmSitemap) return; window.__helmSitemap = 1;

  var DATA = [
    { name: '全部任務', icon: '▤', pct: 90, status: '已上線', note: '聚合看板與狀態欄位管理', match: ['全部任務'] },
    { name: '任務看板', icon: '▤', pct: 90, status: '已上線', note: '專案看板、新增狀態、拖曳排序', match: ['全部任務'] },
    { name: '航行日誌', icon: '▦', pct: 85, status: '待驗收', note: '工時與日曆,日曆連結待查', match: ['航行日誌', '工時與日曆'] },
    { name: '航行設定', icon: '⚙', pct: 85, status: '已上線', note: '航行日誌下一層,▸ 展開', match: ['航行設定'] },
    { name: '同舟名錄', icon: '⚓', pct: 90, status: '待實機確認', note: '分機表卡片新版已上線', match: ['同舟名錄'] },
    { name: '千帆名錄', icon: '⛵', pct: 80, status: '待驗收', note: '通訊錄分帳與欄位已上線待驗', match: ['千帆名錄'] },
    { name: '海門望潮', icon: '◈', pct: 55, status: '待決策', note: '投資功能遷移待本人決策', match: ['海門望潮'] },
    { name: '天眼鑑庫', icon: '▣', pct: 50, status: '重新規劃', note: '盤點範圍與借還流程未定案', match: ['天眼鑑庫'] },
    { name: '司庫總賬', icon: '＄', pct: 65, status: '待驗收', note: '關係人交易報表工具化中', match: ['司庫總賬'] },
    { name: '捷徑', icon: '⧉', pct: 85, status: '待驗收', note: '內建頁與跨裝置保留待驗', match: ['捷徑'] },
    { name: '艦長大小事', icon: '⚙', pct: 80, status: '已上線', note: '功能開關與成員核准,權限待實測', match: ['艦長大小事'] },
    { name: '專案', icon: '◇', pct: 90, status: '已上線', note: '左欄專案拖曳排序', match: [] }
  ];

  var css = ''
    + '#helm-sitemap{margin:10px 14px 4px;border:1px solid var(--border-strong,rgba(127,163,178,.35));border-radius:14px;padding:10px 14px 14px;background:var(--surface-raised,rgba(127,163,178,.06));}'
    + '#helm-sitemap summary{cursor:pointer;font-size:16px;font-weight:700;min-height:44px;display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-sub{font-size:12.5px;opacity:.7;margin:0 0 12px;}'
    + '#helm-sitemap .hsm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;}'
    + '#helm-sitemap .hsm-card{display:flex;flex-direction:column;gap:6px;min-height:44px;padding:12px;border-radius:12px;border:1px solid var(--border-strong,rgba(127,163,178,.35));background:var(--surface-raised,rgba(127,163,178,.08));color:inherit;text-align:left;cursor:pointer;font:inherit;}'
    + '#helm-sitemap .hsm-card:hover{background:rgba(127,163,178,.14);}'
    + '#helm-sitemap .hsm-top{display:flex;align-items:center;gap:8px;}'
    + '#helm-sitemap .hsm-icon{font-size:17px;line-height:1;}'
    + '#helm-sitemap .hsm-name{font-size:15px;font-weight:600;flex:1 1 auto;min-width:0;}'
    + '#helm-sitemap .hsm-pct{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;}'
    + '#helm-sitemap .hsm-bar{height:6px;border-radius:3px;background:rgba(127,163,178,.22);overflow:hidden;}'
    + '#helm-sitemap .hsm-fill{height:100%;border-radius:3px;background:var(--accent,#30a46c);}'
    + '#helm-sitemap .hsm-meta{display:flex;align-items:center;gap:8px;font-size:12px;opacity:.85;}'
    + '#helm-sitemap .hsm-tag{padding:1px 8px;border-radius:999px;border:1px solid var(--border-strong,rgba(127,163,178,.4));white-space:nowrap;}'
    + '#helm-sitemap .hsm-note{font-size:12px;opacity:.65;}'
    + '@media (max-width:700px){#helm-sitemap{margin:8px;}#helm-sitemap .hsm-grid{grid-template-columns:1fr 1fr;}}';
  var st = document.createElement('style'); st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var PROJECT_ID = '4ec9b2ba-91cc-4de8-92de-50b7030f49e0';
  var panel = null;
  function isSitemapProject() {
    try {
      var q = new URLSearchParams(location.search).get('project');
      if (q === PROJECT_ID) return true;
    } catch (e) {}
    var sel = document.querySelector('.helm-project-link[aria-current="page"]');
    var row = sel && sel.closest('[data-project-row]');
    if (!row) return false;
    if (row.getAttribute('data-project-row') === PROJECT_ID) return true;
    var t = (sel.textContent || '').trim();
    return t === 'Ai Board' || t === '舵台輿圖';
  }
  function findNav(match) {
    var nav = document.querySelector('aside.tf-nav'); if (!nav) return null;
    var els = nav.querySelectorAll('button, a');
    for (var i = 0; i < match.length; i++) {
      for (var j = 0; j < els.length; j++) {
        if ((els[j].textContent || '').indexOf(match[i]) >= 0) return els[j];
      }
    }
    return null;
  }
  function go(d) {
    if (!d.match.length) return;
    var target = findNav(d.match);
    if (!target) { alert('左欄找不到「' + d.name + '」入口,可能被功能開關關閉。'); return; }
    if (target.classList.contains('helm-nav-settings') && target.getClientRects().length === 0) {
      var chev = document.querySelector('aside.tf-nav .helm-voyage-chevron');
      if (chev) chev.click();
    }
    target.click();
  }
  function buildPanel() {
    panel = document.createElement('details');
    panel.id = 'helm-sitemap'; panel.open = true;
    var sum = document.createElement('summary');
    sum.textContent = '✦ 舵台輿圖 · 全站完成度';
    var sub = document.createElement('p'); sub.className = 'hsm-sub';
    sub.textContent = '完成度為評估值(依上線/待驗收/待決策狀態估計),點卡片前往該功能;下方卡片看板照常推進。';
    var grid = document.createElement('div'); grid.className = 'hsm-grid';
    DATA.forEach(function (d) {
      var card = document.createElement('button');
      card.type = 'button'; card.className = 'hsm-card';
      card.dataset.sitemapName = d.name;
      var top = document.createElement('span'); top.className = 'hsm-top';
      var ic = document.createElement('span'); ic.className = 'hsm-icon'; ic.textContent = d.icon;
      var nm = document.createElement('span'); nm.className = 'hsm-name'; nm.textContent = d.name;
      var pct = document.createElement('span'); pct.className = 'hsm-pct'; pct.textContent = d.pct + '%';
      top.append(ic, nm, pct);
      var bar = document.createElement('span'); bar.className = 'hsm-bar';
      var fill = document.createElement('span'); fill.className = 'hsm-fill';
      fill.style.width = Math.max(0, Math.min(100, d.pct)) + '%';
      fill.style.display = 'block';
      bar.appendChild(fill);
      var meta = document.createElement('span'); meta.className = 'hsm-meta';
      var tag = document.createElement('span'); tag.className = 'hsm-tag'; tag.textContent = d.status;
      meta.appendChild(tag);
      var note = document.createElement('span'); note.className = 'hsm-note'; note.textContent = d.note;
      card.append(top, bar, meta, note);
      card.addEventListener('click', function () { go(d); });
      grid.appendChild(card);
    });
    panel.append(sum, sub, grid);
    return panel;
  }
  function ensure() {
    var board = document.querySelector('section.tf-board');
    if (!board) return;
    if (!isSitemapProject()) {
      if (panel && panel.isConnected) panel.remove();
      return;
    }
    if (panel && panel.isConnected && board.contains(panel)) return;
    if (!panel) buildPanel();
    var scroll = board.querySelector('.board-scroll');
    if (scroll) board.insertBefore(panel, scroll); else board.appendChild(panel);
  }
  new MutationObserver(ensure).observe(document.documentElement, { childList: true, subtree: true });
  ensure();
})();
