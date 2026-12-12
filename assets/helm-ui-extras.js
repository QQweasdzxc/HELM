/* HELM UI extras: former helm-skin-switch, helm-zh-polish-stage62, helm-tour-stage66 and 14-81-uiux-card, folded in their original load order. Originals are kept in legacy/extras/. */

/* ===== helm-skin-switch ===== */
/* HELM「原生」外觀(stage85)。
   外觀選單(外觀鈕)新增一個「原生」,選了就只吃原版 taskboard 底層樣式(index css),不疊 HELM 外觀層。
   目前預設就是原生;選擇存在每台裝置的 localStorage「helm.theme.v2」(沒存過=原生),在外觀選單可切回 TRON 等。
   原生時被停用的:主題 stage60 css、手機 focus css、uiux80/81/82 樣式、stage83/84 尺寸樣式;
   隱藏手機欄位切換列。只是停用樣式,程式與功能(JS)照常、不動資料。 */
(function () {
  var theme = 'native';
  try { var v = localStorage.getItem('helm.theme.v2'); if (v) theme = v; } catch (e) {}
  window.__helmSkin = theme;
  /* 全外觀共用(不限原生):頂欄不顯示節慶鈕與字樣;看板隱藏沒有卡片的狀態欄(有卡片自動出現)。只限頂欄與看板。 */
  var cs = document.createElement('style'); cs.id = 'helm-common-ui';
  cs.textContent = 'html .helm-topbar .helm-deco82, html .helm-topbar > span{display:none !important}'
    + 'html .board .board-column:has(> .column-list > .column-empty){display:none !important}'
    + '.project-automation-trigger{display:none !important}';
  document.documentElement.appendChild(cs);
  /* 全頁面一致:「全部專案」頁補一顆與單一專案頁相同的灰色停用「自動化」鈕(不可點、無功能;單一專案頁已有原生鈕時不加)。 */
  (function(){
    var ICON = "data:image/svg+xml,%3csvg%20preserveAspectRatio='none'%20overflow='visible'%20style='display:%20block;'%20width='16'%20height='16'%20viewBox='0%200%2016%2016'%20fill='none'%20xmlns='http://www.w3.org/2000/svg'%3e%3cg%20id='Iconly/Curved/Outline/Play'%3e%3cpath%20id='Stroke%20341'%20fill-rule='evenodd'%20clip-rule='evenodd'%20d='M12.5%207.99272C12.5%206.77602%205.8476%202.88368%205.09297%203.58354C4.33978%204.28341%204.26577%2011.6361%205.09297%2012.4019C5.92161%2013.1704%2012.5%209.20941%2012.5%207.99272Z'%20stroke='%235D5D5F'%20stroke-width='1.5'%20stroke-linecap='round'%20stroke-linejoin='round'/%3e%3c/g%3e%3c/svg%3e", tk = 0;
    function ensure(){
      tk = 0;
      var a = document.querySelector('.workspace-header .header-actions');
      if (!a) return;
      var real = a.querySelector('.project-automation-trigger:not([data-helm-stub])');
      var stub = a.querySelector('.project-automation-trigger[data-helm-stub]');
      if (real) { if (stub) stub.remove(); return; }
      if (stub) return;
      var c = a.querySelector('.header-create-button');
      var t = document.querySelector('.view-tab');
      var zh = t ? /[\u4e00-\u9fff]/.test(t.dataset.originalLabel ?? t.textContent) : /^zh/i.test(navigator.language || '');
      var label = zh ? '自動化' : 'Automation';
      var b = document.createElement('button');
      b.type = 'button'; b.disabled = true; b.setAttribute('data-helm-stub', '1');
      b.className = 'project-automation-trigger no-drag is-paused helm-paused81';
      b.setAttribute('aria-label', label); b.title = label;
      var im = document.createElement('img');
      im.className = 'taskboard-icon taskboard-icon-monochrome'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.draggable = false; im.src = ICON;
      var sp = document.createElement('span'); sp.textContent = label;
      b.appendChild(im); b.appendChild(sp);
      a.insertBefore(b, c || null);
    }
    function sched(){ if (!tk) tk = requestAnimationFrame(ensure); }
    new MutationObserver(sched).observe(document.documentElement, {childList: true, subtree: true});
    sched();
  })();
  if (theme !== 'native') return;
  document.documentElement.setAttribute('data-helm-skin', 'native');
  var IDS = { 'helm-uiux80-css': 1, 'helm-uiux81-css': 1, 'helm-uiux82-css': 1, 'helm-board-size83': 1, 'helm-board-size84': 1 };
  var HREFS = ['helm-themes-stage60.css', 'helm-mobile-focus2006.css'];
  function off(n) {
    if (!n || n.nodeType !== 1) return;
    var t = n.tagName;
    if (t === 'LINK' && /stylesheet/i.test(n.rel || '')) {
      var h = n.getAttribute('href') || '';
      for (var i = 0; i < HREFS.length; i++) if (h.indexOf(HREFS[i]) >= 0) { n.media = 'not all'; n.disabled = true; }
    } else if (t === 'STYLE' && IDS[n.id]) { n.media = 'not all'; }
  }
  function scan(root) { var l = root.querySelectorAll ? root.querySelectorAll('style,link[rel=stylesheet]') : []; for (var i = 0; i < l.length; i++) off(l[i]); }
  scan(document);
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; off(n); if (n.nodeType === 1) scan(n); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  var st = document.createElement('style'); st.id = 'helm-native-skin';
  st.textContent = '.helm-mobtabs82,.helm-colbar{display:none !important}'
    + '.helm-theme-fab{background:#fff;color:#374151;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:13px;cursor:pointer}'
    + '.helm-theme-panel{position:fixed;width:300px;max-width:calc(100vw - 24px);max-height:70vh;overflow:auto;background:#fff;color:#111827;border:1px solid #d1d5db;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:8px}'
    + '.helm-theme-panel h2{margin:4px 8px 8px;font-size:13px;font-weight:600;color:#4b5563}'
    + '.helm-theme-option{display:block;width:100%;text-align:left;background:transparent;color:#111827;border:0;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}'
    + '.helm-theme-option:hover{background:#f3f4f6}'
    + '.helm-theme-option b{display:block;font-size:13px;font-weight:600}'
    + '.helm-theme-option span{display:block;font-size:12px;color:#6b7280;margin-top:2px;line-height:1.45}'
    + '.helm-theme-option[aria-pressed=true]{background:#eef2ff;box-shadow:inset 0 0 0 1px #6366f1}'
    + '';
  document.documentElement.appendChild(st);
  var lt = document.createElement('style'); lt.id = 'helm-native-light';
  lt.textContent = "html[data-helm-skin=\"native\"] .helm-topbar{background:#fff !important;color:#1b1b1b !important;border-bottom:1px solid #e5e7eb !important;box-shadow:none !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar > span, html[data-helm-skin=\"native\"] .helm-topbar .tf-nav-toggle{color:#1b1b1b !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar .helm-theme-fab, html[data-helm-skin=\"native\"] .helm-topbar .helm-deco82{background:#fff !important;color:#374151 !important;border:1px solid #d1d5db !important}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay{background:#fcfcfd;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-head{border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-head h2, html[data-helm-skin=\"native\"] #hv-form-wrap h3{color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-close, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters button, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-cols summary, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-edit, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fbar button{background:#fff;border-color:#d1d5db;color:#374151}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-close:hover, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-edit:hover{background:#f3f4f6}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters input[type=search], html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters select, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl input, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl select{background:#fff;border-color:#d1d5db;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-cols-menu{background:#fff;border-color:#e5e7eb;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table-wrap{border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table th{background:#f3f4f6;color:#374151;border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table td{border-bottom-color:#f0f0f2}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table tr:hover td{background:#f9fafb}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap{background:rgba(0,0,0,.35)}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-form{background:#fff;border-color:#e5e7eb;color:#1b1b1b;box-shadow:0 12px 40px rgba(0,0,0,.18)}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl{color:#4b5563}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fstatus{color:#b45309}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fbar [data-hvf-save]{background:#eef2ff}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay{background:#fcfcfd;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-head{border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-head h2, html[data-helm-skin=\"native\"] #helm-invest-overlay h3, html[data-helm-skin=\"native\"] #helm-invest-overlay .hi-card b, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form h4, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-bal b{color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-tabs button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-toolbar button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-acts button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form-acts button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-acts button{background:#fff;border-color:#d1d5db;color:#374151}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-tabs button.on{background:#eef2ff;border-color:#6366f1;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-card, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form{background:#fff;border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table-wrap{border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table th{background:#f3f4f6;color:#374151;border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table td{border-bottom-color:#f0f0f2}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table tr:hover td{background:#f9fafb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-grid input, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-grid select, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-acts input{background:#fff;border-color:#d1d5db;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-red b{color:#dc2626}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-orange b{color:#b45309}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-green b{color:#15803d}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-red{background:#fee2e2;color:#b91c1c}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-orange{background:#fef3c7;color:#92400e}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-green{background:#dcfce7;color:#166534}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-warn{color:#b45309}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-card{background:#fff !important;box-shadow:0 0 0 1px #e5e7eb inset !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-row+.hs-row, html[data-helm-skin=\"native\"] #helm-settings .hs-role2+.hs-role2, html[data-helm-skin=\"native\"] #helm-settings .hs-desc+.hs-row{border-top-color:#e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-desc, html[data-helm-skin=\"native\"] #helm-settings .hs-role2 .hs-l1 span{color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-steps span{background:#f3f4f6 !important;color:#4b5563 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-note{border-color:#d1d5db !important;color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-menu{background:#fff !important;color:#1b1b1b !important;box-shadow:0 12px 32px rgba(0,0,0,.18),0 0 0 1px #e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it{color:#1b1b1b !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it:hover, html[data-helm-skin=\"native\"] #helm-settings .hs-pk-it:focus-visible{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it+.hs-pk-it{box-shadow:0 -1px 0 #e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-fld input[type=text]{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-fld input[type=text]::placeholder{color:#9ca3af}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-clr{background:#d1d5db !important;color:#374151 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-btn{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar > span small{color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#ff6b6b\"]{color:#dc2626 !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#3ddc97\"]{color:#15803d !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#cfeff5\"]{color:#374151 !important}\nhtml[data-helm-skin=\"native\"] .helm-unsched{margin:6px 0 8px;padding:8px 12px;border:1px solid #fcd34d;background:#fffbeb;border-radius:10px;font-size:12.5px;line-height:1.6;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] .helm-unsched b{color:#92400e}\nhtml[data-helm-skin=\"native\"] .helm-unsched .helm-unsched-list{display:none;margin-top:6px;max-height:160px;overflow:auto}\nhtml[data-helm-skin=\"native\"] .helm-unsched.open .helm-unsched-list{display:block}\nhtml[data-helm-skin=\"native\"] .helm-unsched button.tgl{background:none;border:none;color:#1d4ed8;cursor:pointer;font-size:12.5px;padding:0 4px;text-decoration:underline}\nhtml[data-helm-skin=\"native\"] .helm-unsched .chip{display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;border-radius:999px;border:1px solid #d1d5db;background:#f3f4f6;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}\nhtml[data-helm-skin=\"native\"] .hw-summary strong, html[data-helm-skin=\"native\"] .hw-entry strong, html[data-helm-skin=\"native\"] .hw-notice{color:#8a5a00}\nhtml[data-helm-skin=\"native\"] .hw-holiday, html[data-helm-skin=\"native\"] .hw-holiday b, html[data-helm-skin=\"native\"] .hw-holiday small{color:#b91c1c}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-progress .dashboard-metric-value b{color:#8a6500}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-review .dashboard-metric-value b{color:#15803d}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-blocked .dashboard-metric-value b, html[data-helm-skin=\"native\"] .dashboard-metric.tone-overdue .dashboard-metric-value b{color:#c62828}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-backlog .dashboard-metric-value b{color:#c2410c}\nhtml[data-helm-skin=\"native\"] .dashboard-priority-row.priority-urgent .dashboard-priority-name, html[data-helm-skin=\"native\"] .dashboard-priority-row.priority-high .dashboard-priority-name{color:#c2410c}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-started{color:#4338ca}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-completed{color:#047857}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-scope{color:#6b7280}\nhtml[data-helm-skin=\"native\"] .dashboard-role-share.tone-1{color:#b91c1c}\nhtml[data-helm-skin=\"native\"] .dashboard-role-share.tone-2{color:#0e7490}\nhtml[data-helm-skin=\"native\"] .dashboard-role-row .actor-avatar{color:#1f2937}\nhtml[data-helm-skin=\"native\"] .hs-al{background:#fff;color:#1b1b1b;box-shadow:0 12px 40px rgba(0,0,0,.25),0 0 0 1px #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-r{border-top:1px solid #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-b+.hs-al-b{border-left:1px solid #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-b{color:#0b63ce}\nhtml[data-helm-skin=\"native\"] .hs-al-b.hs-al-d{color:#c62828}\nhtml[data-helm-skin=\"native\"] .hs-al-b:active, html[data-helm-skin=\"native\"] .hs-al-b:focus-visible{background:#f3f4f6}";
  document.documentElement.appendChild(lt);
})();
;

/* ===== helm-zh-polish-stage62 ===== */
/* helm-zh-polish-stage62: Traditional Chinese wording polish (Taiwan usage).
   Only rewrites exact UI strings of the zh locale; English locale and user content are untouched. */
(function(){
'use strict';
var EX={"重置為預設": "重設為預設", "Codex 正在整理當前專案的進展、風險和下一步重點…": "Codex 正在整理目前專案的進展、風險和下一步重點…", "當前沒有需要關注的任務": "目前沒有需要關注的任務", "當前沒有執行中的對話": "當前沒有執行中的對話", "當前沒有角色資料": "目前沒有角色資料", "當前沒有標籤資料": "目前沒有標籤資料", "無法渲染 Mermaid 圖，下面顯示圖表原始碼。": "無法顯示 Mermaid 圖，下面顯示圖表原始碼。", "沒有匹配的可選項": "沒有符合的可選項", "當前篩選下沒有匹配任務": "目前篩選下沒有符合的任務", "Jira 地址": "Jira 網址", "HTTP 會在內網中以可讀取形式傳輸賬號密碼。": "HTTP 會在內部網路中以可讀取形式傳輸帳號密碼。", "當前賬號：": "目前帳號：", "當前篩選下無匹配任務": "目前篩選下沒有符合的任務", "當前額度可用": "目前額度可用", "當前賬戶無法讀取額度": "目前帳戶無法讀取額度", "當前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。": "目前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。", "沒有匹配的任務": "沒有符合的任務", "被阻擋於": "被以下任務阻擋", "新建子任務": "新增子任務", "複製終端命令": "複製終端機指令", "釋出中…": "發布中…", "新建任務": "新增任務", "自定義…": "自訂…", "當前檢視中無匹配": "目前檢視中沒有符合的項目", "沒有匹配的篩選值": "沒有符合的篩選值", "沒有匹配的篩選項": "沒有符合的篩選項", "已儲存的 SSH 遠端專案或主機當前不可用": "已儲存的 SSH 遠端專案或主機目前不可用", "請先在 Codex 中新增並對映該專案目錄": "請先在 Codex 中新增並對應此專案目錄", "撤回": "復原", "該任務已在其他位置更新，看板已重新同步。": "此任務已在其他位置更新，看板已重新同步。", "該對話繫結的 SSH 遠端專案或主機當前不可用。": "此對話綁定的 SSH 遠端專案或主機目前不可用。", "已儲存的 SSH 遠端專案或主機當前不可用。": "已儲存的 SSH 遠端專案或主機目前不可用。", "目標 SSH worktree 未在儲存的主機中新增或對映。": "目標 SSH worktree 未在儲存的主機中新增或對應。", "SSH 遠端專案缺少精確工作目錄對映。": "SSH 遠端專案缺少精確工作目錄對應。", "沒有匹配專案": "沒有符合的專案", "新建任務 (C)": "新增任務 (C)", "當前專案還沒有任務": "目前專案還沒有任務", "讓 Codex 檢查當前專案目錄對應的對話，並整理任務狀態。": "讓 Codex 檢查目前專案目錄對應的對話，並整理任務狀態。", "只檢查當前專案目錄對應的 Codex 對話。請將其中已完成、進行中和待執行的任務整理並匯入當前專案的 Taskboard。": "只檢查目前專案目錄對應的 Codex 對話。請將其中已完成、進行中和待執行的任務整理並匯入目前專案的 Taskboard。", "匯入當前專案任務狀態": "匯入目前專案任務狀態", "知道了": "我知道了"};
var DY={"${a} ${t.title}，按退格鍵或刪除鍵移除": "${a} ${t.title}，按 Backspace 鍵或刪除鍵移除", "${a}，按退格鍵或刪除鍵移除": "${a}，按 Backspace 鍵或刪除鍵移除", "${i} ${e.label}，按退格鍵或刪除鍵移除": "${i} ${e.label}，按 Backspace 鍵或刪除鍵移除", "在${P}中新建任務": "在${P}中新增任務", "無法撤回這次操作：${Ln(e)}": "無法復原這次操作：${Ln(e)}", "該專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。": "此專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。"};
var RX=[];
Object.keys(DY).forEach(function(k){
  var re='^'+k.split(/\$\{[^}]*\}/g).map(function(x){return x.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');}).join('(.+?)')+'$';
  var out=DY[k].split(/\$\{[^}]*\}/g);
  RX.push({re:new RegExp(re),out:out});
});
function fix(s){
  if(!s)return s;
  var t=s.trim(); if(!t)return s;
  if(Object.prototype.hasOwnProperty.call(EX,t))return s.replace(t,EX[t]);
  for(var i=0;i<RX.length;i++){var m=RX[i].re.exec(t);if(m){var o=RX[i].out[0];for(var j=1;j<RX[i].out.length;j++)o+=m[j]+RX[i].out[j];return s.replace(t,o);}}
  return s;
}
var ATTRS=['title','aria-label','placeholder'];
function walk(root){
  if(!root)return;
  if(root.nodeType===3){var n=fix(root.nodeValue);if(n!==root.nodeValue)root.nodeValue=n;return;}
  if(root.nodeType!==1)return;
  var tag=root.tagName;if(tag==='SCRIPT'||tag==='STYLE'||tag==='TEXTAREA')return;
  if(root.isContentEditable||(root.closest&&root.closest('.ProseMirror,[contenteditable=true]')))return;
  ATTRS.forEach(function(a){var v=root.getAttribute&&root.getAttribute(a);if(v){var n=fix(v);if(n!==v)root.setAttribute(a,n);}});
  for(var c=root.firstChild;c;c=c.nextSibling)walk(c);
}
var pending=false,queue=[];
function flush(){pending=false;var q=queue;queue=[];q.forEach(walk);}
function schedule(n){queue.push(n);if(!pending){pending=true;setTimeout(flush,50);}}
function start(){
  walk(document.body);
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      if(m.type==='childList'){m.addedNodes.forEach(schedule);}
      else if(m.type==='characterData'){schedule(m.target);}
      else if(m.type==='attributes'){schedule(m.target);}
    });
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
;

/* ===== helm-tour-stage66 ===== */
/* HELM onboarding tour (stage66). First-login interactive tutorial, 7 steps with a
   spotlight overlay. Step 3-4 create a real sample card through the normal UI.
   Completion (done or skipped) is recorded per user in public.helm_ui_prefs
   (pref_key "onboarding_v1", same write-on-change pattern as stage64 nav-order),
   with localStorage "helm_tour_done_v1" as a fast cache. Auto-starts once on load
   when neither store has a record. Cloud onboarding state controls replay-button
   visibility, with the local record used as a cache until the cloud read returns.
   No timers beyond the lightweight tour observer; no polling of the network.
   Cloud failures fall back to local only. */
(function () {
  if (window.__helmTour) return; window.__helmTour = 1;
  var LKEY = 'helm_tour_done_v1', PKEY = 'onboarding_v1';
  /* Ignore in-flight cloud reads after the local record changes. */
  var replayCloudRequested = false, replayCloudPending = false, localRecordRevision = 0;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  /* ---------- record (local cache + cloud) ---------- */
  function localGet() { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } }
  function localSet(o) {
    try { localStorage.setItem(LKEY, JSON.stringify(o)); } catch (e) {}
    localRecordRevision++;
  }
  function localClear() {
    var hadRecord = !!localGet();
    try { localStorage.removeItem(LKEY); } catch (e) {}
    if (hadRecord) localRecordRevision++;
  }
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function cloudPull(cb) {
    var s = sess(), called = false, requestRevision = localRecordRevision;
    function done(v, resolved) { if (called) return; called = true; cb(v, resolved, requestRevision); }
    if (!s || !window.fetch) { done(null, false); return; }
    fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + PKEY + '&select=value', { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t } })
      .then(function (r) {
        if (!r.ok) { done(null, false); return null; }
        return r.json().then(function (j) {
          done(j && j[0] && j[0].value && typeof j[0].value === 'object' ? j[0].value : null, true);
        });
      })
      .catch(function () { done(null, false); });
  }
  function cloudPush(rec) {
    var s = sess(); if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.u, pref_key: PKEY, value: rec, updated_at: new Date().toISOString() })
    }).catch(function () {});
  }
  function record(status) {
    var cur = localGet();
    if (cur && cur.status === status) { removeReplay(); return; } /* write-on-change */
    var rec = { status: status, ts: new Date().toISOString(), v: 1 };
    localSet(rec);
    cloudPush(rec);
    removeReplay();
  }

  /* ---------- DOM anchors ---------- */
  function btnByText(re, root) {
    var bs = (root || document).querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = ((bs[i].textContent || '') + (bs[i].getAttribute('aria-label') || '')).replace(/\s+/g, '');
      if (re.test(t) && bs[i].getClientRects().length > 0) return bs[i];
    }
    return null;
  }
  function createDialog() {
    var ds = document.querySelectorAll('[role=dialog], dialog');
    for (var i = 0; i < ds.length; i++) {
      if (btnByText(/^建立任務$/, ds[i])) return ds[i];
    }
    return null;
  }
  function detailDialog() { return document.querySelector('.issue-title-input'); }
  function codexButton() {
    var p = document.querySelector('.detail-primary-actions');
    return p ? btnByText(/交給Codex/, p) : null;
  }
  function hoursPageButton() { return btnByText(/新增工時/); }
  function newTaskButton() {
    if (createDialog()) return null;
    var b = btnByText(/^新增任務$/);
    return (b && !b.closest('[role=dialog],dialog')) ? b : null;
  }

  /* ---------- styles ---------- */
  var css = ''
    + '.helm-tour-dim{position:fixed;inset:0;z-index:99990;pointer-events:none;}'
    + '.helm-tour-ring{position:fixed;z-index:99991;pointer-events:none;border:2px solid #6fd3e7;border-radius:10px;box-shadow:0 0 0 9999px rgba(4,12,18,.62),0 0 18px rgba(111,211,231,.5);transition:top .25s,left .25s,width .25s,height .25s;}'
    + '.helm-tour-tip{position:fixed;z-index:99992;width:min(340px,92vw);background:#0d2229;border:1px solid rgba(111,211,231,.45);border-radius:12px;padding:14px 16px;color:#dff3f8;font-size:14px;line-height:1.65;box-shadow:0 8px 30px rgba(0,0,0,.5);}'
    + '.helm-tour-tip h4{margin:0 0 6px;font-size:15px;color:#8fe3f5;font-weight:600;}'
    + '.helm-tour-tip p{margin:0 0 10px;white-space:pre-line;}'
    + '.helm-tour-tip .helm-tour-nav{display:flex;gap:8px;align-items:center;}'
    + '.helm-tour-tip .helm-tour-nav .prog{margin-right:auto;font-size:12px;opacity:.7;}'
    + '.helm-tour-tip button{cursor:pointer;border-radius:8px;border:1px solid rgba(111,211,231,.4);background:transparent;color:#cfeef7;padding:5px 12px;font-size:13px;}'
    + '.helm-tour-tip button.helm-tour-primary{background:#1f6d80;border-color:#6fd3e7;color:#fff;}'
    + '.helm-tour-tip button:disabled{opacity:.4;cursor:default;}'
    + '.helm-tour-replay{cursor:pointer;}'
    + '@media (max-width:640px){.helm-tour-tip{left:4vw !important;right:4vw;width:92vw;top:auto !important;bottom:12px !important;}}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* ---------- steps ---------- */
  var STEPS = [
    { title: '歡迎來到 HELM 舵台', center: true,
      body: '這是你的工作指揮台：任務看板、工時日曆、ERP 庫存都在這裡。\n接下來用 7 個小步驟帶你實際操作一遍，大約 2 分鐘。' },
    { title: '左邊是功能導航', target: function () { return document.querySelector('aside.tf-nav'); },
      body: '所有功能都在左邊這一列：全部任務、航行日誌、ERP 庫存設備、廠商清單等。\n看到 ⠿ 符號的項目可以直接拖曳，排出你順手的順序。' },
    { title: '建立你的第一張任務卡', target: newTaskButton, waitFor: function () { return createDialog(); },
      body: '請點一下「新增任務」按鈕。\n（教學會在你點了之後自動繼續）' },
    { title: '填標題，建立任務', target: createDialog, waitGone: function () { return createDialog(); },
      body: '在「標題」輸入一個練習用的任務名稱，例如「熟悉 HELM 操作」，然後按右下角的「建立任務」。\n這會真的建立一張卡片，不用擔心，之後可以刪掉。' },
    { title: '卡片詳情與「交給 Codex」', target: function () { return codexButton() || detailDialog(); },
      waitFor: function () { return detailDialog(); }, manualAfterWait: true,
      body: '點開任何一張卡片（例如剛建立那張），就能看到完整內容：描述、留言、子任務、屬性。\n右上區塊的「⇢ 交給 Codex」會把這張卡整理成任務包，貼給 Codex 就能請 AI 開工，PR 連結還會自動寫回卡片。' },
    { title: '航行日誌', target: function () { return hoursPageButton() || btnByText(/航行日誌/, document.querySelector('aside.tf-nav') || document); },
      waitFor: function () { return hoursPageButton(); }, manualAfterWait: true,
      body: '請從左邊導航點「▦　航行日誌」。\n這裡用「＋ 新增工時」記每天的工作時間，也能看月曆、請假。要下載 ECP 匯入檔，請到「航行設定」下載。' },
    { title: '教學完成，隨時可重看', center: true,
      body: '「? 教學」按鈕在畫面下方：手機在左下角，電腦在右下角大副旁邊，任何時候想重看都可以點它。\n開始使用吧！' }
  ];

  /* ---------- tour engine ---------- */
  var ui = null, idx = 0, timer = null, running = false;

  function buildUI() {
    var ring = document.createElement('div'); ring.className = 'helm-tour-ring'; ring.style.display = 'none';
    var dim = document.createElement('div'); dim.className = 'helm-tour-dim';
    var tip = document.createElement('div'); tip.className = 'helm-tour-tip';
    document.body.appendChild(dim); document.body.appendChild(ring); document.body.appendChild(tip);
    return { ring: ring, dim: dim, tip: tip };
  }
  function place(tip, target) {
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    if (!target) { tip.style.left = Math.max(12, (innerWidth - tw) / 2) + 'px'; tip.style.top = Math.max(24, (innerHeight - th) / 3) + 'px'; return; }
    var r = target.getBoundingClientRect();
    var left = Math.min(Math.max(12, r.left), Math.max(12, innerWidth - tw - 12));
    var top = r.bottom + 14;
    if (top + th > innerHeight - 12) top = Math.max(12, r.top - th - 14);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function resetStep(s) { s._waited = false; s._seen = false; }
  function go(n) { resetStep(STEPS[n]); idx = n; render(); }
  function render() {
    if (!running) return;
    var s = STEPS[idx];
    /* auto-advance conditions */
    if (s.waitGone) {
      if (s.waitGone()) { s._seen = true; }
      else if (s._seen) { go(idx + 1); return; }
    }
    if (s.waitFor && !s._waited && s.waitFor()) {
      s._waited = true;
      if (!s.manualAfterWait) { go(idx + 1); return; }
    }
    var target = s.center ? null : (s.target ? s.target() : null);
    /* ring */
    if (target) {
      var r = target.getBoundingClientRect();
      ui.ring.style.display = 'block';
      ui.ring.style.left = (r.left - 6) + 'px'; ui.ring.style.top = (r.top - 6) + 'px';
      ui.ring.style.width = (r.width + 12) + 'px'; ui.ring.style.height = (r.height + 12) + 'px';
    } else { ui.ring.style.display = 'none'; }
    /* tooltip */
    var nextLabel = (idx === STEPS.length - 1) ? '完成' : '下一步';
    var showNext = !s.waitFor || (s.manualAfterWait && s._waited);
    ui.tip.innerHTML = '';
    var h = document.createElement('h4'); h.textContent = s.title; ui.tip.appendChild(h);
    var p = document.createElement('p'); p.textContent = s.body; ui.tip.appendChild(p);
    var nav = document.createElement('div'); nav.className = 'helm-tour-nav';
    var prog = document.createElement('span'); prog.className = 'prog'; prog.textContent = (idx + 1) + ' / ' + STEPS.length; nav.appendChild(prog);
    if (idx > 0) {
      var back = document.createElement('button'); back.type = 'button'; back.textContent = '上一步';
      back.onclick = function () { go(idx - 1); };
      nav.appendChild(back);
    }
    var skip = document.createElement('button'); skip.type = 'button'; skip.textContent = '跳過教學';
    skip.onclick = function () { stop(); record('skipped'); };
    nav.appendChild(skip);
    if (showNext) {
      var next = document.createElement('button'); next.type = 'button'; next.className = 'helm-tour-primary'; next.textContent = nextLabel;
      next.onclick = function () {
        if (idx === STEPS.length - 1) { stop(); record('done'); }
        else { go(idx + 1); }
      };
      nav.appendChild(next);
    }
    ui.tip.appendChild(nav);
    place(ui.tip, target);
  }
  function start() {
    if (running) return;
    running = true; idx = 0;
    for (var i = 0; i < STEPS.length; i++) resetStep(STEPS[i]);
    ui = buildUI();
    timer = setInterval(render, 400);
    render();
  }
  function stop() {
    running = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ui) { ui.ring.remove(); ui.dim.remove(); ui.tip.remove(); ui = null; }
  }

  /* ---------- replay button ---------- */
  function removeReplay() {
    var b = document.querySelector('.helm-tour-replay');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }
  function ensureReplay() {
    if (document.querySelector('.helm-tour-replay')) return true;
    var ai = document.getElementById('helm-ai-summary-btn');
    if (!ai || !ai.parentElement || !ai.getClientRects().length) return false;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'helm-tour-replay ' + ai.className;
    b.textContent = '? 教學';
    b.style.marginRight = '8px';
    b.onclick = function () { start(); };
    ai.parentElement.insertBefore(b, ai);
    return true;
  }
  function checkReplayCloud() {
    if (replayCloudRequested) return;
    replayCloudRequested = true;
    replayCloudPending = true;
    cloudPull(function (v, resolved, requestRevision) {
      replayCloudPending = false;
      if (requestRevision !== localRecordRevision) return;
      if (!resolved) return;
      if (v && v.status) { localSet(v); removeReplay(); return; }
      localClear();
      ensureReplay();
    });
  }
  function addReplay() {
    var rec = localGet();
    if (rec && rec.status) removeReplay();
    else if (!ensureReplay()) { checkReplayCloud(); return false; }
    checkReplayCloud();
    if (rec && rec.status) return !replayCloudPending;
    return !!document.querySelector('.helm-tour-replay');
  }

  /* ---------- boot ---------- */
  function boardReady() { return !!document.querySelector('aside.tf-nav') && !!btnByText(/^新增任務$/); }
  function boot() {
    var tries = 0, started = false;
    var t = setInterval(function () {
      tries++;
      var replayDone = addReplay();
      var ready = boardReady();
      if ((ready && replayDone) || tries > 60) clearInterval(t);
      if (!ready || started) return;
      started = true;
      if (localGet()) return; /* done or skipped before: no auto-show */
      cloudPull(function (v, resolved, requestRevision) {
        if (requestRevision !== localRecordRevision) return;
        if (v && v.status) { localSet(v); removeReplay(); return; }
        setTimeout(function () { if (!localGet()) start(); }, 1200);
      });
    }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
;

/* ===== 14-81-uiux-card ===== */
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
  /* ①b Esc 一律不收側欄（報告#1 後半「Esc 不觸發側欄收合」）：
     無彈層時直接吞掉 Esc；有彈層/詳情頁時放行（讓選單關閉、詳情返回），
     之後若側欄被 App 的 window Esc 監聽收掉，60ms 內自動點回展開。 */
  var navOpen83 = function () { var a = document.querySelector('aside.tf-nav'); return !!(a && a.offsetWidth > 0); };
  var layerOpen83 = function () {
    var sel = 'dialog[open], [role="menu"], [role="dialog"], [role="listbox"], .composer-popover, .header-project-menu, .task-filter-menu, .task-context-menu, [data-project-context-menu], .label-popover, .project-automation-menu';
    var els = document.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) { if (els[i].offsetParent || els[i].tagName === 'DIALOG') return true; }
    return false;
  };
  var detailOpen83 = function () {
    return /[?&]issue=/.test(location.search) || !!document.querySelector('[aria-label="返回任務看板"], [aria-label="Back to issue board"]');
  };
  var needRestore83 = false;
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (!navOpen83()) return;
    if ((e.target.closest && e.target.closest('#helm-invest-overlay, #helm-vendor-overlay')) || layerOpen83() || detailOpen83()) {
      needRestore83 = true;
      return;
    }
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (!needRestore83) return;
    needRestore83 = false;
    setTimeout(function () {
      if (!navOpen83()) { var t = document.querySelector('.tf-nav-toggle'); if (t) t.click(); }
    }, 60);
  });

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
    /* 已由三-2 mobtabs82 取代：停用舊欄位列，避免手機雙列 */
    $$('.helm-colbar').forEach(function (n) { n.remove(); }); return;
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
    var statusKey = dlg.dataset.statusKey;
    var heading = statusKey && document.getElementById('column-' + statusKey);
    var target = heading && heading.closest('.board-column');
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

/* ============ HELM UIUX 第2批（報告第1節 5-13 項 + 空態/暫停中標示） ============ */
(function () {
  if (window.__helmUiux81) return; window.__helmUiux81 = 1;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var css = ''
    /* 5/13 骨架屏：讀取中容器加 shimmer */
    + '.helm-skel81{position:relative;overflow:hidden;color:transparent !important;border-radius:10px;min-height:14px;background:linear-gradient(100deg,rgba(127,163,178,.14) 30%,rgba(127,163,178,.3) 50%,rgba(127,163,178,.14) 70%) !important;background-size:200% 100% !important;animation:helmSkel81 1.2s linear infinite;}'
    + '@keyframes helmSkel81{from{background-position:180% 0}to{background-position:-20% 0}}'
    /* 9 搜尋結果列 */
    + '.helm-searchbar81{display:flex;align-items:center;gap:8px;margin:2px 2px 8px;padding:5px 12px;border:1px solid rgba(94,231,255,.4);background:rgba(94,231,255,.08);border-radius:999px;font-size:12.5px;width:max-content;max-width:92vw;}'
    + '.helm-searchbar81 b{color:#5ee7ff;}'
    + '.helm-searchbar81 button{background:none;border:none;color:#9fb6c3;cursor:pointer;font-size:13px;padding:0 2px;}'
    + '.helm-searchbar81 button:hover{color:#fff;}'
    /* 7 工具列排序鈕 */
    + '.helm-sortbtn81{display:inline-flex;align-items:center;gap:4px;border:1px solid rgba(127,163,178,.35);background:rgba(127,163,178,.1);color:inherit;border-radius:8px;padding:6px 10px;font-size:12.5px;cursor:pointer;min-height:34px;}'
    + '.helm-sortbtn81:hover{background:rgba(94,231,255,.15);border-color:rgba(94,231,255,.6);}'
    /* 暫停中徽章 */
    + '.helm-paused81{position:relative !important;}'
    + '.helm-paused81::after{content:"暫停中";position:absolute;top:-7px;right:-7px;background:#5a6b76;color:#eef4f8;font-size:10px;line-height:1;padding:2px 5px;border-radius:999px;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.4);}'
    /* 13 頭像上色 */
    + '.helm-ava81{display:inline-flex;align-items:center;justify-content:center;font-weight:600;color:#0a1c26;border-radius:50%;}'
    + '.column-empty.helm-nomatch81::after{content:none !important;}'
    + '.helm-toast81{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:100000;background:#0a3547;color:#e8fbff;border:1px solid #1a5a72;border-radius:10px;padding:8px 16px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:90vw;}';
  var st = document.createElement('style'); st.id = 'helm-uiux81-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function toast81(msg, ms) {
    var t = document.createElement('div'); t.className = 'helm-toast81'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 3200);
  }

  /* ---- 全域文字白話化（5/6/8/12）：只動小文字節點 ---- */
  var RULES = [
    [/[\(（]\s*來源未提供變更前後值\s*[\)）]/g, ''],
    [/來源未提供變更前後值/g, ''],
    [/changed\s+(\S+)\s+from\s+(.+?)\s+to\s+(.+)$/gi, '變更了 $1：$2 → $3'],
    [/\bNot set\b/g, '未設定'],
    [/變更了 project/g, '變更了 專案'],
    [/變更了 status/g, '變更了 狀態'],
    [/變更了 priority/g, '變更了 優先順序'],
    [/變更了 assignee/g, '變更了 負責人'],
    [/改變狀態為\s*[-–—]\s*/g, '留言後同時改狀態：'],
    [/(\d+)\s*筆學習事件來源已變或不符[，,]未計入/g, '$1 筆學習紀錄因來源變動或不符合條件，未列入這裡的統計'],
    [/（預設隱藏）/g, ''],
    [/待收應收 0 筆/g, '待收應收 0 筆（目前沒有待收款項，有應收時會列在這裡）']
  ];
  var DATE_RE = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  function fixText(root) {
    var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement; if (!p) return NodeFilter.FILTER_REJECT;
        var tn = p.tagName; if (tn === 'SCRIPT' || tn === 'STYLE' || tn === 'TEXTAREA' || tn === 'INPUT') return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('.gantt-view')) return NodeFilter.FILTER_REJECT;
        var v = n.nodeValue; if (!v || v.length > 300) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n; while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (nd) {
      var v = nd.nodeValue, o = v;
      RULES.forEach(function (r) { v = v.replace(r[0], r[1]); });
      v = v.replace(DATE_RE, function (m, a, b, c) { return c + ' 年 ' + a + ' 月 ' + b + ' 日'; });
      if (/建立了|新增了|更新了|刪除了|變更了/.test(v)) v = v.replace(/[\(（]\s*[\)）]/g, '');
      if (v !== o) nd.nodeValue = v;
    });
  }

  /* ---- 5/13 骨架屏 class ---- */
  function skelPass() {
    $$('.helm-skel81').forEach(function (el) {
      var t = (el.textContent || '').trim();
      if (el.children.length > 0 || !(t === '讀取中…' || t === '讀取中...' || t.indexOf('正在恢復工作空間') === 0)) { el.classList.remove('helm-skel81'); el.__skel81 = 0; }
    });
    $$('div,span,p,section').forEach(function (el) {
      if (el.__skel81 || el.children.length > 0) return;
      var t = (el.textContent || '').trim();
      if ((t === '讀取中…' || t === '讀取中...' || t.indexOf('正在恢復工作空間') === 0) && t.length < 40) {
        el.__skel81 = 1; el.classList.add('helm-skel81');
        el.setAttribute('aria-label', t);
      }
    });
  }

  /* ---- 6 合併重複「新增子任務」鈕 ---- */
  function mergeSubtask() {
    var btns = $$('button').filter(function (b) { return b.offsetParent && /新增子任務|sub-issue/i.test(b.textContent) && b.textContent.length < 20; });
    if (btns.length > 1) btns.slice(1).forEach(function (b) { b.style.display = 'none'; });
  }

  /* ---- 7 工具列獨立「排序」鈕（排序藏在篩選彈窗） ---- */
  function sortBtn() {
    if ($('.helm-sortbtn81')) return;
    var disp = $$('button').filter(function (b) { return /Display settings|顯示設定|顯示/.test(b.getAttribute('aria-label') || '') || (b.textContent || '').trim() === '顯示'; })[0];
    if (!disp) return;
    var host = disp.parentElement; if (!host || host.querySelector('.helm-sortbtn81')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'helm-sortbtn81';
    b.innerHTML = '⇅ 排序'; b.title = '排序（開啟篩選彈窗中的排序區）';
    b.addEventListener('click', function () {
      var tr = $('.task-filter-trigger'); if (!tr) return;
      if (!$('.task-filter-menu')) tr.click();
      setTimeout(function () {
        var m = $('.task-filter-menu'); if (!m) return;
        var tgt = $$('*', m).filter(function (x) { return x.children.length < 3 && /排序/.test(x.textContent) && x.textContent.length < 12; })[0];
        if (tgt && tgt.scrollIntoView) tgt.scrollIntoView({ block: 'nearest' });
      }, 200);
    });
    host.insertBefore(b, disp.nextSibling);
  }

  /* ---- 9 搜尋筆數列＋清除鈕；空狀態只留一則 ---- */
  var sbState = { inp: null, bar: null, q: '', t: 0 };
  function sbRefresh() {
    if (window.__helmFb82) return;
    var inp = sbState.inp, bar = sbState.bar, q = sbState.q;
    if (!inp || !q) return;
    if (!inp.isConnected) { if (bar) bar.remove(); sbState.inp = null; sbState.bar = null; sbState.q = ''; return; }
    var n = $$('.task-card').filter(function (c) { return c.offsetParent; }).length;
    var s = bar.querySelector('span'); if (s) s.innerHTML = '<b>' + n + '</b> 筆符合「' + q.replace(/[<>&]/g, '') + '」';
  }
  function searchBar() {
    if (window.__helmFb82) return;
    var inp = document.querySelector('input[placeholder*="Search issues" i]') || $$('input[type=search],[role=searchbox]').filter(function (i) { return !/搜尋專案/.test(i.placeholder || ''); })[0];
    if (!inp || inp.__sb81) return; inp.__sb81 = 1;
    function update() {
      var q = (inp.value || '').trim(); sbState.q = q;
      if (!q) { if (sbState.bar) { sbState.bar.remove(); sbState.bar = null; } return; }
      if (!sbState.bar) {
        var bar = document.createElement('div'); bar.className = 'helm-searchbar81';
        var s = document.createElement('span');
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕ 清除';
        x.addEventListener('click', function () {
          inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.focus();
        });
        bar.appendChild(s); bar.appendChild(x);
        var tb = inp.closest('.board-toolbar');
        if (tb && tb.parentNode) tb.parentNode.insertBefore(bar, tb.nextSibling);
        else { var host = inp.closest('div') || inp.parentElement; host.parentNode.insertBefore(bar, host.nextSibling); }
        sbState.bar = bar;
      }
      sbRefresh();
      clearTimeout(sbState.t); sbState.t = setTimeout(sbRefresh, 500); setTimeout(sbRefresh, 1300);
    }
    inp.addEventListener('input', update);
    sbState.inp = inp;
    if ((inp.value || '').trim()) update();
  }
  function emptyDedup() {
    $$('.column-empty').forEach(function (e) {
      var noMatch = /No issues match|沒有符合|找不到符合/.test(e.textContent);
      e.classList.toggle('helm-nomatch81', noMatch);
      if (!noMatch) return;
      Array.prototype.slice.call(e.childNodes).forEach(function (cn) {
        if (cn.nodeType === 3 && /按上方|新增任務/.test(cn.nodeValue || '')) cn.nodeValue = '';
      });
      $$('*', e).forEach(function (c) {
        if (c.children.length === 0 && /按上方.*新增任務/.test(c.textContent)) c.style.display = 'none';
      });
    });
  }

  /* ---- 11 拖入「遇到阻礙」給提示（以欄位卡片集合差異偵測，避免重繪後參照失效） ---- */
  var blockedSeen = null;
  function blockedToast() {
    var cur = {};
    $$('.board-column').forEach(function (col) {
      var h = col.querySelector('h2');
      if (!h) return;
      var original = (h.dataset.columnLabel || '').trim();
      if (!/阻礙|Blocked/i.test((h.textContent || '') + ' ' + original)) return;
      $$('.task-card', col).forEach(function (c) {
        var m = (c.textContent || '').match(/TQ-\d+/);
        if (m) cur[m[0]] = 1;
      });
    });
    if (blockedSeen === null) { blockedSeen = cur; return; }
    var added = Object.keys(cur).filter(function (k) { return !blockedSeen[k]; });
    blockedSeen = cur;
    if (added.length) toast81('已移到「遇到阻礙」。方便的話打開卡片補一句原因，之後更好接手。', 4200);
  }

  /* ---- 6 返回後還原側欄 ---- */
  var detailWasOpen = false;
  function sidebarGuard() {
    var open = !!(document.querySelector('dialog[open]:not(.hw-dialog):not(.hw-date-picker):not(.hw-batch-review)') || document.querySelector('.detail-open-thread-action'));
    if (detailWasOpen && !open) {
      var nav = document.querySelector('aside.tf-nav,nav,[role=complementary],aside');
      if (nav && nav.offsetWidth < 100) {
        var tog = $$('button').filter(function (b) { return /展開|收起選單|選單/.test(b.getAttribute('aria-label') || b.textContent || ''); })[0];
        if (tog) tog.click();
      }
    }
    detailWasOpen = open;
  }

  /* ---- 暫停中徽章（封存城殘留灰態） ---- */
  function pausedBadges() {
    $$('button,[role=menuitem],[role=button],a').forEach(function (b) {
      if (b.__paused81) return;
      var t = (b.textContent || '').trim();
      var hit = /自動化|Automation/i.test(t) || t === '🎁' || /在新對話開啟/.test(t);
      if (!hit) return;
      var off = b.disabled || b.getAttribute('aria-disabled') === 'true' || /\b(disabled|is-disabled|opacity-50|cursor-not-allowed)\b/.test(b.className || '') || getComputedStyle(b).pointerEvents === 'none' || /在新對話開啟|Codex|自動化|Automation|前往任務討論/i.test(t);
      if (!off) return;
      b.__paused81 = 1; b.classList.add('helm-paused81');
      if (!b.title) b.title = '此功能暫停中，之後才會開放';
    });
  }

  /* ---- 13 頭像上色（無圖頭像用名字首字＋固定色） ---- */
  var AVA_COLORS = ['#7fd4a8', '#f2b66d', '#8fb8ff', '#e89bb0', '#b7a4f0', '#6fd0d8'];
  function avatars() {
    $$('[class*=avatar],[class*=Avatar]').forEach(function (a) {
      if (a.__ava81 || a.querySelector('img') || !a.offsetParent) return;
      a.__ava81 = 1;
      var card = a.closest('.task-card,[class*=row],[class*=Row]');
      var nm = '';
      if (card) { var m = (card.textContent || '').match(/[\u4e00-\u9fffA-Za-z]{2,4}(?=\s|$)/); nm = m ? m[0] : ''; }
      var h = 0; for (var i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) >>> 0;
      a.style.background = AVA_COLORS[h % AVA_COLORS.length];
      if (nm && a.children.length === 0 && !a.textContent.trim()) { a.textContent = nm.charAt(0); a.classList.add('helm-ava81'); }
    });
  }

  var t = 0;
  var ACT_FIELD = { status: '狀態', priority: '優先順序', project: '專案', assignee: '負責人', title: '標題', labels: '標籤', label: '標籤', description: '描述', parent: '上層任務' };
  /* 活動句框中文化：句子被拆成「 changed X from 」「值」「 to 」「值」多個文字節點，逐節點處理 */
  function actFrame() {
    document.querySelectorAll('article.activity-entry p').forEach(function (p) {
      p.childNodes.forEach(function (n) {
        if (n.nodeType !== 3) return;
        var v = n.nodeValue, o = v;
        v = v.replace(/^(\s*)changed\s+(\S+)\s+from\s*$/i, function (m, a, f) { return a + '變更了 ' + (ACT_FIELD[f] || f) + '：從 '; });
        v = v.replace(/^(\s*)to(\s*)$/, '$1改為$2');
        if (v !== o) n.nodeValue = v;
      });
    });
  }
  function tick81() { fixText(); actFrame(); skelPass(); mergeSubtask(); sortBtn(); searchBar(); emptyDedup(); sidebarGuard(); blockedToast(); pausedBadges(); avatars(); if (sbState.bar) sbRefresh(); }
  var mo = new MutationObserver(function () { clearTimeout(t); t = setTimeout(tick81, 300); });
  function start() { mo.observe(document.body, { childList: true, subtree: true }); tick81(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* ================= stage82：第 3 批（常駐篩選條／手機單欄切換／裝飾開關） ================= */
(function () {
  if (window.__helmUiux82) return; window.__helmUiux82 = 1; window.__helmFb82 = 1;
  var css82 = ''
    + 'body.helm-nodeco82 [class*=helm-xmas]{display:none!important}'
    + '.helm-deco82{background:none;border:none;cursor:pointer;font-size:16px;padding:4px 6px;opacity:.9}'
    + '.helm-filterbar82{display:flex;align-items:center;gap:10px;margin:4px 8px 8px;padding:5px 10px;'
    + 'background:rgba(127,180,255,.08);border:1px solid rgba(127,180,255,.25);border-radius:8px;font-size:13px}'
    + '.helm-filterbar82-clear{background:none;border:1px solid rgba(255,255,255,.25);border-radius:6px;'
    + 'color:inherit;cursor:pointer;font-size:12px;padding:2px 8px}'
    + '@media (min-width:769px){.helm-mobtabs82{display:none}}'
    + '@media (max-width:768px){'
    + '.helm-mobtabs82{display:flex;gap:6px;overflow-x:auto;padding:4px 8px;-webkit-overflow-scrolling:touch}'
    + '.helm-mobtab82{flex:0 0 auto;border:1px solid rgba(255,255,255,.25);border-radius:14px;background:none;'
    + 'color:inherit;font-size:12px;padding:3px 10px;cursor:pointer;white-space:nowrap}'
    + '.helm-mobtab82.on{background:rgba(127,180,255,.2);border-color:rgba(127,180,255,.6)}'
    + '.board .board-column{display:none!important}'
    + '.board .board-column.helm-mobcol82{display:flex!important;width:100%!important;min-width:0!important}'
    + '}';
  var st82 = document.createElement('style'); st82.id = 'helm-uiux82-css'; st82.textContent = css82;
  (document.head || document.documentElement).appendChild(st82);
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---- 6 裝飾一鍵關閉（手機預設關） ---- */
  var DECO_KEY = 'helm-deco82';
  function decoApply() {
    var v = null; try { v = localStorage.getItem(DECO_KEY); } catch (e) {}
    var off = v === 'off' || (v === null && matchMedia('(max-width:768px)').matches);
    document.body.classList.toggle('helm-nodeco82', off);
    var btn = document.querySelector('.helm-deco82');
    if (btn) { btn.textContent = '\u2744\uFE0F'; btn.style.opacity = off ? '.45' : '.95'; var t = off ? '開啟節慶裝飾' : '關閉節慶裝飾'; btn.title = t; btn.setAttribute('aria-label', t); }
  }
  function decoBtn() {
    var theme = document.querySelector('button[aria-label="切換外觀主題"]');
    var ex = document.querySelector('.helm-deco82');
    if (document.documentElement.getAttribute('data-helm-theme') !== 'christmas') { if (ex) ex.remove(); return; }
    if (ex) {
      if (theme && theme.parentElement && ex.parentElement !== theme.parentElement) theme.parentElement.insertBefore(ex, theme.nextSibling);
      decoApply(); return;
    }
    if (!theme || !theme.parentElement) return;
    var b = document.createElement('button');
    b.className = 'helm-deco82'; b.type = 'button';
    b.addEventListener('click', function () {
      var off = !document.body.classList.contains('helm-nodeco82');
      try { localStorage.setItem(DECO_KEY, off ? 'off' : 'on'); } catch (e) {}
      decoApply();
    });
    theme.parentElement.insertBefore(b, theme.nextSibling);
    decoApply();
  }

  /* ---- 1 常駐篩選條（條件＋筆數＋清除） ---- */
  var fbBar = null;
  function filterBar82() {
    var toolbar = document.querySelector('.board-toolbar');
    if (!toolbar) { if (fbBar) { fbBar.remove(); fbBar = null; } return; }
    var conds = [];
    var menu = document.querySelector('.task-filter-menu');
    if (menu) {
      var cur = null;
      $$('.task-filter-category, .filter-value-item', menu).forEach(function (el) {
        if (/task-filter-category/.test(el.className)) {
          cur = { name: (el.textContent || '').trim(), vals: [] };
          conds.push(cur);
        } else if (cur && /is-se/.test(el.className)) {
          cur.vals.push((el.textContent || '').replace(/\d+$/, '').trim());
        }
      });
      for (var ci = conds.length - 1; ci >= 0; ci--) {
        var c = conds[ci];
        if (!c.vals.length) { conds.splice(ci, 1); continue; }
        var name = c.name;
        c.vals.forEach(function (v) { name = name.split(v).join(''); });
        c.text = name.replace(/\d+$/, '').trim() + '＝' + c.vals.join('、');
      }
    }
    var si = document.querySelector('input[placeholder*="Search issues" i]');
    var q = si && (si.value || '').trim();
    if (!conds.length && !q) { if (fbBar) { fbBar.remove(); fbBar = null; } return; }
    if (!fbBar || !fbBar.isConnected) {
      fbBar = document.createElement('div'); fbBar.className = 'helm-filterbar82';
      toolbar.insertAdjacentElement('afterend', fbBar);
    }
    var n = $$('.board-column .task-card').filter(function (c) { return !!c.offsetParent; }).length;
    var parts = [];
    if (q) parts.push('搜尋「' + q.replace(/[<>&]/g, '') + '」');
    parts = parts.concat(conds.map(function (c) { return c.text; }));
    fbBar.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = '篩選中：' + parts.join(' ＋ ') + ' ・ ' + n + ' 筆';
    fbBar.appendChild(span);
    var clr = document.createElement('button');
    clr.type = 'button'; clr.className = 'helm-filterbar82-clear'; clr.textContent = '✕ 清除';
    clr.addEventListener('click', function () {
      if (si && si.value) {
        var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(si, ''); si.dispatchEvent(new Event('input', { bubbles: true })); si.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var ca = document.querySelector('.task-filter-clear-all');
      if (ca) ca.click();
    });
    fbBar.appendChild(clr);
  }

  /* ---- 2 手機單欄＋欄位切換 ---- */
  var mobTabs = null;
  function mobileCols82() {
    var board = document.querySelector('.board');
    if (!board) return;
    if (!matchMedia('(max-width:768px)').matches) {
      if (mobTabs) { mobTabs.remove(); mobTabs = null; }
      $$('.board-column').forEach(function (c) { c.classList.remove('helm-mobcol82'); });
      return;
    }
    var cols = $$('.board-column');
    if (!cols.length) return;
    if (!cols.some(function (c) { return c.classList.contains('helm-mobcol82'); })) cols[0].classList.add('helm-mobcol82');
    if (!mobTabs || !mobTabs.isConnected) {
      mobTabs = document.createElement('div'); mobTabs.className = 'helm-mobtabs82';
      board.insertAdjacentElement('beforebegin', mobTabs);
    }
    mobTabs.innerHTML = '';
    cols.forEach(function (c) {
      var h = c.querySelector('h2'); var name = h ? (h.textContent || '').trim() : '?';
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = name;
      b.className = 'helm-mobtab82' + (c.classList.contains('helm-mobcol82') ? ' on' : '');
      b.addEventListener('click', function () {
        cols.forEach(function (x) { x.classList.remove('helm-mobcol82'); });
        c.classList.add('helm-mobcol82'); mobileCols82();
      });
      mobTabs.appendChild(b);
    });
  }

  var t82 = 0;
  function tick82() { decoBtn(); filterBar82(); mobileCols82(); }
  var mo82 = new MutationObserver(function () { clearTimeout(t82); t82 = setTimeout(tick82, 300); });
  function start82() { mo82.observe(document.body, { childList: true, subtree: true }); tick82(); }
  if (document.body) start82(); else document.addEventListener('DOMContentLoaded', start82);
  matchMedia('(max-width:768px)').addEventListener('change', function () { decoApply(); tick82(); });
})();
;

/* ===== helm-nav-recv-merged (stage93) =====
   「應收」併入金銀島（投資總覽 › 應收款 › 任務卡金額）：移除左欄「＄ 應收」入口。
   nav-order 以按鈕文字為排序鍵，找不到對應按鈕的舊鍵會自動略過，本人拖過的順序不受影響。 */
(function () {
  if (window.__helmNavRecvMerged) return; window.__helmNavRecvMerged = 1;
  function strip() {
    var a = document.querySelector('aside.tf-nav');
    if (!a) return;
    Array.prototype.forEach.call(a.querySelectorAll('button'), function (b) {
      var t = (b.textContent || '').replace(/\s+/g, '');
      if (t === '＄應收' || t === '$應收') b.remove();
    });
  }
  var pend = 0;
  function sched() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; strip(); }); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
  sched();
})();
      b.setAttribute('aria-label', label); b.title = label;
      var im = document.createElement('img');
      im.className = 'taskboard-icon taskboard-icon-monochrome'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.draggable = false; im.src = ICON;
      var sp = document.createElement('span'); sp.textContent = label;
      b.appendChild(im); b.appendChild(sp);
      a.insertBefore(b, c || null);
    }
    function sched(){ if (!tk) tk = requestAnimationFrame(ensure); }
    new MutationObserver(sched).observe(document.documentElement, {childList: true, subtree: true});
    sched();
  })();
  if (theme !== 'native') return;
  document.documentElement.setAttribute('data-helm-skin', 'native');
  var IDS = { 'helm-uiux80-css': 1, 'helm-uiux81-css': 1, 'helm-uiux82-css': 1, 'helm-board-size83': 1, 'helm-board-size84': 1 };
  var HREFS = ['helm-themes-stage60.css', 'helm-mobile-focus2006.css'];
  function off(n) {
    if (!n || n.nodeType !== 1) return;
    var t = n.tagName;
    if (t === 'LINK' && /stylesheet/i.test(n.rel || '')) {
      var h = n.getAttribute('href') || '';
      for (var i = 0; i < HREFS.length; i++) if (h.indexOf(HREFS[i]) >= 0) { n.media = 'not all'; n.disabled = true; }
    } else if (t === 'STYLE' && IDS[n.id]) { n.media = 'not all'; }
  }
  function scan(root) { var l = root.querySelectorAll ? root.querySelectorAll('style,link[rel=stylesheet]') : []; for (var i = 0; i < l.length; i++) off(l[i]); }
  scan(document);
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; off(n); if (n.nodeType === 1) scan(n); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  var st = document.createElement('style'); st.id = 'helm-native-skin';
  st.textContent = '.helm-mobtabs82,.helm-colbar{display:none !important}'
    + '.helm-theme-fab{background:#fff;color:#374151;border:1px solid #d1d5db;border-radius:8px;font:inherit;font-size:13px;cursor:pointer}'
    + '.helm-theme-panel{position:fixed;width:300px;max-width:calc(100vw - 24px);max-height:70vh;overflow:auto;background:#fff;color:#111827;border:1px solid #d1d5db;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:8px}'
    + '.helm-theme-panel h2{margin:4px 8px 8px;font-size:13px;font-weight:600;color:#4b5563}'
    + '.helm-theme-option{display:block;width:100%;text-align:left;background:transparent;color:#111827;border:0;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}'
    + '.helm-theme-option:hover{background:#f3f4f6}'
    + '.helm-theme-option b{display:block;font-size:13px;font-weight:600}'
    + '.helm-theme-option span{display:block;font-size:12px;color:#6b7280;margin-top:2px;line-height:1.45}'
    + '.helm-theme-option[aria-pressed=true]{background:#eef2ff;box-shadow:inset 0 0 0 1px #6366f1}'
    + '';
  document.documentElement.appendChild(st);
  var lt = document.createElement('style'); lt.id = 'helm-native-light';
  lt.textContent = "html[data-helm-skin=\"native\"] .helm-topbar{background:#fff !important;color:#1b1b1b !important;border-bottom:1px solid #e5e7eb !important;box-shadow:none !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar > span, html[data-helm-skin=\"native\"] .helm-topbar .tf-nav-toggle{color:#1b1b1b !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar .helm-theme-fab, html[data-helm-skin=\"native\"] .helm-topbar .helm-deco82{background:#fff !important;color:#374151 !important;border:1px solid #d1d5db !important}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay{background:#fcfcfd;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-head{border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-head h2, html[data-helm-skin=\"native\"] #hv-form-wrap h3{color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-close, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters button, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-cols summary, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-edit, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fbar button{background:#fff;border-color:#d1d5db;color:#374151}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-close:hover, html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-edit:hover{background:#f3f4f6}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters input[type=search], html[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-filters select, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl input, html[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl select{background:#fff;border-color:#d1d5db;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-cols-menu{background:#fff;border-color:#e5e7eb;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table-wrap{border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table th{background:#f3f4f6;color:#374151;border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table td{border-bottom-color:#f0f0f2}\nhtml[data-helm-skin=\"native\"] #helm-vendor-overlay .hv-table tr:hover td{background:#f9fafb}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap{background:rgba(0,0,0,.35)}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-form{background:#fff;border-color:#e5e7eb;color:#1b1b1b;box-shadow:0 12px 40px rgba(0,0,0,.18)}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fl{color:#4b5563}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fstatus{color:#b45309}\nhtml[data-helm-skin=\"native\"] #hv-form-wrap .hv-fbar [data-hvf-save]{background:#eef2ff}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay{background:#fcfcfd;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-head{border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-head h2, html[data-helm-skin=\"native\"] #helm-invest-overlay h3, html[data-helm-skin=\"native\"] #helm-invest-overlay .hi-card b, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form h4, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-bal b{color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-tabs button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-toolbar button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-acts button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form-acts button, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-acts button{background:#fff;border-color:#d1d5db;color:#374151}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-tabs button.on{background:#eef2ff;border-color:#6366f1;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-card, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-form{background:#fff;border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table-wrap{border-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table th{background:#f3f4f6;color:#374151;border-bottom-color:#e5e7eb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table td{border-bottom-color:#f0f0f2}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .hi-table tr:hover td{background:#f9fafb}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-grid input, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-grid select, html[data-helm-skin=\"native\"] #helm-invest-overlay .sz-card-acts input{background:#fff;border-color:#d1d5db;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-red b{color:#dc2626}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-orange b{color:#b45309}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-t-green b{color:#15803d}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-red{background:#fee2e2;color:#b91c1c}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-orange{background:#fef3c7;color:#92400e}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-green{background:#dcfce7;color:#166534}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay .sz-warn{color:#b45309}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-card{background:#fff !important;box-shadow:0 0 0 1px #e5e7eb inset !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-row+.hs-row, html[data-helm-skin=\"native\"] #helm-settings .hs-role2+.hs-role2, html[data-helm-skin=\"native\"] #helm-settings .hs-desc+.hs-row{border-top-color:#e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-desc, html[data-helm-skin=\"native\"] #helm-settings .hs-role2 .hs-l1 span{color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-steps span{background:#f3f4f6 !important;color:#4b5563 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-note{border-color:#d1d5db !important;color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-menu{background:#fff !important;color:#1b1b1b !important;box-shadow:0 12px 32px rgba(0,0,0,.18),0 0 0 1px #e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it{color:#1b1b1b !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it:hover, html[data-helm-skin=\"native\"] #helm-settings .hs-pk-it:focus-visible{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-it+.hs-pk-it{box-shadow:0 -1px 0 #e5e7eb !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-fld input[type=text]{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-fld input[type=text]::placeholder{color:#9ca3af}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-clr{background:#d1d5db !important;color:#374151 !important}\nhtml[data-helm-skin=\"native\"] #helm-settings .hs-pk-btn{background:#f3f4f6 !important}\nhtml[data-helm-skin=\"native\"] .helm-topbar > span small{color:#6b7280 !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#ff6b6b\"]{color:#dc2626 !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#3ddc97\"]{color:#15803d !important}\nhtml[data-helm-skin=\"native\"] #helm-invest-overlay [style*=\"#cfeff5\"]{color:#374151 !important}\nhtml[data-helm-skin=\"native\"] .helm-unsched{margin:6px 0 8px;padding:8px 12px;border:1px solid #fcd34d;background:#fffbeb;border-radius:10px;font-size:12.5px;line-height:1.6;color:#1b1b1b}\nhtml[data-helm-skin=\"native\"] .helm-unsched b{color:#92400e}\nhtml[data-helm-skin=\"native\"] .helm-unsched .helm-unsched-list{display:none;margin-top:6px;max-height:160px;overflow:auto}\nhtml[data-helm-skin=\"native\"] .helm-unsched.open .helm-unsched-list{display:block}\nhtml[data-helm-skin=\"native\"] .helm-unsched button.tgl{background:none;border:none;color:#1d4ed8;cursor:pointer;font-size:12.5px;padding:0 4px;text-decoration:underline}\nhtml[data-helm-skin=\"native\"] .helm-unsched .chip{display:inline-block;margin:2px 4px 2px 0;padding:2px 8px;border-radius:999px;border:1px solid #d1d5db;background:#f3f4f6;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}\nhtml[data-helm-skin=\"native\"] .hw-summary strong, html[data-helm-skin=\"native\"] .hw-entry strong, html[data-helm-skin=\"native\"] .hw-notice{color:#8a5a00}\nhtml[data-helm-skin=\"native\"] .hw-holiday, html[data-helm-skin=\"native\"] .hw-holiday b, html[data-helm-skin=\"native\"] .hw-holiday small{color:#b91c1c}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-progress .dashboard-metric-value b{color:#8a6500}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-review .dashboard-metric-value b{color:#15803d}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-blocked .dashboard-metric-value b, html[data-helm-skin=\"native\"] .dashboard-metric.tone-overdue .dashboard-metric-value b{color:#c62828}\nhtml[data-helm-skin=\"native\"] .dashboard-metric.tone-backlog .dashboard-metric-value b{color:#c2410c}\nhtml[data-helm-skin=\"native\"] .dashboard-priority-row.priority-urgent .dashboard-priority-name, html[data-helm-skin=\"native\"] .dashboard-priority-row.priority-high .dashboard-priority-name{color:#c2410c}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-started{color:#4338ca}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-completed{color:#047857}\nhtml[data-helm-skin=\"native\"] .dashboard-progress-legend .tone-scope{color:#6b7280}\nhtml[data-helm-skin=\"native\"] .dashboard-role-share.tone-1{color:#b91c1c}\nhtml[data-helm-skin=\"native\"] .dashboard-role-share.tone-2{color:#0e7490}\nhtml[data-helm-skin=\"native\"] .dashboard-role-row .actor-avatar{color:#1f2937}\nhtml[data-helm-skin=\"native\"] .hs-al{background:#fff;color:#1b1b1b;box-shadow:0 12px 40px rgba(0,0,0,.25),0 0 0 1px #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-r{border-top:1px solid #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-b+.hs-al-b{border-left:1px solid #e5e7eb}\nhtml[data-helm-skin=\"native\"] .hs-al-b{color:#0b63ce}\nhtml[data-helm-skin=\"native\"] .hs-al-b.hs-al-d{color:#c62828}\nhtml[data-helm-skin=\"native\"] .hs-al-b:active, html[data-helm-skin=\"native\"] .hs-al-b:focus-visible{background:#f3f4f6}";
  document.documentElement.appendChild(lt);
})();
;

/* ===== helm-zh-polish-stage62 ===== */
/* helm-zh-polish-stage62: Traditional Chinese wording polish (Taiwan usage).
   Only rewrites exact UI strings of the zh locale; English locale and user content are untouched. */
(function(){
'use strict';
var EX={"重置為預設": "重設為預設", "Codex 正在整理當前專案的進展、風險和下一步重點…": "Codex 正在整理目前專案的進展、風險和下一步重點…", "當前沒有需要關注的任務": "目前沒有需要關注的任務", "當前沒有執行中的對話": "當前沒有執行中的對話", "當前沒有角色資料": "目前沒有角色資料", "當前沒有標籤資料": "目前沒有標籤資料", "無法渲染 Mermaid 圖，下面顯示圖表原始碼。": "無法顯示 Mermaid 圖，下面顯示圖表原始碼。", "沒有匹配的可選項": "沒有符合的可選項", "當前篩選下沒有匹配任務": "目前篩選下沒有符合的任務", "Jira 地址": "Jira 網址", "HTTP 會在內網中以可讀取形式傳輸賬號密碼。": "HTTP 會在內部網路中以可讀取形式傳輸帳號密碼。", "當前賬號：": "目前帳號：", "當前篩選下無匹配任務": "目前篩選下沒有符合的任務", "當前額度可用": "目前額度可用", "當前賬戶無法讀取額度": "目前帳戶無法讀取額度", "當前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。": "目前待辦任務都需要等待，已暫停本輪自動認領。新增可執行任務，或更新任務說明、最新留言後，將自動重新判斷。", "沒有匹配的任務": "沒有符合的任務", "被阻擋於": "被以下任務阻擋", "新建子任務": "新增子任務", "複製終端命令": "複製終端機指令", "釋出中…": "發布中…", "新建任務": "新增任務", "自定義…": "自訂…", "當前檢視中無匹配": "目前檢視中沒有符合的項目", "沒有匹配的篩選值": "沒有符合的篩選值", "沒有匹配的篩選項": "沒有符合的篩選項", "已儲存的 SSH 遠端專案或主機當前不可用": "已儲存的 SSH 遠端專案或主機目前不可用", "請先在 Codex 中新增並對映該專案目錄": "請先在 Codex 中新增並對應此專案目錄", "撤回": "復原", "該任務已在其他位置更新，看板已重新同步。": "此任務已在其他位置更新，看板已重新同步。", "該對話繫結的 SSH 遠端專案或主機當前不可用。": "此對話綁定的 SSH 遠端專案或主機目前不可用。", "已儲存的 SSH 遠端專案或主機當前不可用。": "已儲存的 SSH 遠端專案或主機目前不可用。", "目標 SSH worktree 未在儲存的主機中新增或對映。": "目標 SSH worktree 未在儲存的主機中新增或對應。", "SSH 遠端專案缺少精確工作目錄對映。": "SSH 遠端專案缺少精確工作目錄對應。", "沒有匹配專案": "沒有符合的專案", "新建任務 (C)": "新增任務 (C)", "當前專案還沒有任務": "目前專案還沒有任務", "讓 Codex 檢查當前專案目錄對應的對話，並整理任務狀態。": "讓 Codex 檢查目前專案目錄對應的對話，並整理任務狀態。", "只檢查當前專案目錄對應的 Codex 對話。請將其中已完成、進行中和待執行的任務整理並匯入當前專案的 Taskboard。": "只檢查目前專案目錄對應的 Codex 對話。請將其中已完成、進行中和待執行的任務整理並匯入目前專案的 Taskboard。", "匯入當前專案任務狀態": "匯入目前專案任務狀態", "知道了": "我知道了"};
var DY={"${a} ${t.title}，按退格鍵或刪除鍵移除": "${a} ${t.title}，按 Backspace 鍵或刪除鍵移除", "${a}，按退格鍵或刪除鍵移除": "${a}，按 Backspace 鍵或刪除鍵移除", "${i} ${e.label}，按退格鍵或刪除鍵移除": "${i} ${e.label}，按 Backspace 鍵或刪除鍵移除", "在${P}中新建任務": "在${P}中新增任務", "無法撤回這次操作：${Ln(e)}": "無法復原這次操作：${Ln(e)}", "該專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。": "此專案還有 ${Zt} 個任務（包含已封存任務）。請先移動或刪除這些任務。"};
var RX=[];
Object.keys(DY).forEach(function(k){
  var re='^'+k.split(/\$\{[^}]*\}/g).map(function(x){return x.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');}).join('(.+?)')+'$';
  var out=DY[k].split(/\$\{[^}]*\}/g);
  RX.push({re:new RegExp(re),out:out});
});
function fix(s){
  if(!s)return s;
  var t=s.trim(); if(!t)return s;
  if(Object.prototype.hasOwnProperty.call(EX,t))return s.replace(t,EX[t]);
  for(var i=0;i<RX.length;i++){var m=RX[i].re.exec(t);if(m){var o=RX[i].out[0];for(var j=1;j<RX[i].out.length;j++)o+=m[j]+RX[i].out[j];return s.replace(t,o);}}
  return s;
}
var ATTRS=['title','aria-label','placeholder'];
function walk(root){
  if(!root)return;
  if(root.nodeType===3){var n=fix(root.nodeValue);if(n!==root.nodeValue)root.nodeValue=n;return;}
  if(root.nodeType!==1)return;
  var tag=root.tagName;if(tag==='SCRIPT'||tag==='STYLE'||tag==='TEXTAREA')return;
  if(root.isContentEditable||(root.closest&&root.closest('.ProseMirror,[contenteditable=true]')))return;
  ATTRS.forEach(function(a){var v=root.getAttribute&&root.getAttribute(a);if(v){var n=fix(v);if(n!==v)root.setAttribute(a,n);}});
  for(var c=root.firstChild;c;c=c.nextSibling)walk(c);
}
var pending=false,queue=[];
function flush(){pending=false;var q=queue;queue=[];q.forEach(walk);}
function schedule(n){queue.push(n);if(!pending){pending=true;setTimeout(flush,50);}}
function start(){
  walk(document.body);
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      if(m.type==='childList'){m.addedNodes.forEach(schedule);}
      else if(m.type==='characterData'){schedule(m.target);}
      else if(m.type==='attributes'){schedule(m.target);}
    });
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
;

/* ===== helm-tour-stage66 ===== */
/* HELM onboarding tour (stage66). First-login interactive tutorial, 7 steps with a
   spotlight overlay. Step 3-4 create a real sample card through the normal UI.
   Completion (done or skipped) is recorded per user in public.helm_ui_prefs
   (pref_key "onboarding_v1", same write-on-change pattern as stage64 nav-order),
   with localStorage "helm_tour_done_v1" as a fast cache. Auto-starts once on load
   when neither store has a record. Cloud onboarding state controls replay-button
   visibility, with the local record used as a cache until the cloud read returns.
   No timers beyond the lightweight tour observer; no polling of the network.
   Cloud failures fall back to local only. */
(function () {
  if (window.__helmTour) return; window.__helmTour = 1;
  var LKEY = 'helm_tour_done_v1', PKEY = 'onboarding_v1';
  /* Ignore in-flight cloud reads after the local record changes. */
  var replayCloudRequested = false, replayCloudPending = false, localRecordRevision = 0;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';

  /* ---------- record (local cache + cloud) ---------- */
  function localGet() { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } }
  function localSet(o) {
    try { localStorage.setItem(LKEY, JSON.stringify(o)); } catch (e) {}
    localRecordRevision++;
  }
  function localClear() {
    var hadRecord = !!localGet();
    try { localStorage.removeItem(LKEY); } catch (e) {}
    if (hadRecord) localRecordRevision++;
  }
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function cloudPull(cb) {
    var s = sess(), called = false, requestRevision = localRecordRevision;
    function done(v, resolved) { if (called) return; called = true; cb(v, resolved, requestRevision); }
    if (!s || !window.fetch) { done(null, false); return; }
    fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + PKEY + '&select=value', { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t } })
      .then(function (r) {
        if (!r.ok) { done(null, false); return null; }
        return r.json().then(function (j) {
          done(j && j[0] && j[0].value && typeof j[0].value === 'object' ? j[0].value : null, true);
        });
      })
      .catch(function () { done(null, false); });
  }
  function cloudPush(rec) {
    var s = sess(); if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.u, pref_key: PKEY, value: rec, updated_at: new Date().toISOString() })
    }).catch(function () {});
  }
  function record(status) {
    var cur = localGet();
    if (cur && cur.status === status) { removeReplay(); return; } /* write-on-change */
    var rec = { status: status, ts: new Date().toISOString(), v: 1 };
    localSet(rec);
    cloudPush(rec);
    removeReplay();
  }

  /* ---------- DOM anchors ---------- */
  function btnByText(re, root) {
    var bs = (root || document).querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      var t = ((bs[i].textContent || '') + (bs[i].getAttribute('aria-label') || '')).replace(/\s+/g, '');
      if (re.test(t) && bs[i].getClientRects().length > 0) return bs[i];
    }
    return null;
  }
  function createDialog() {
    var ds = document.querySelectorAll('[role=dialog], dialog');
    for (var i = 0; i < ds.length; i++) {
      if (btnByText(/^建立任務$/, ds[i])) return ds[i];
    }
    return null;
  }
  function detailDialog() { return document.querySelector('.issue-title-input'); }
  function codexButton() {
    var p = document.querySelector('.detail-primary-actions');
    return p ? btnByText(/交給Codex/, p) : null;
  }
  function hoursPageButton() { return btnByText(/新增工時/); }
  function newTaskButton() {
    if (createDialog()) return null;
    var b = btnByText(/^新增任務$/);
    return (b && !b.closest('[role=dialog],dialog')) ? b : null;
  }

  /* ---------- styles ---------- */
  var css = ''
    + '.helm-tour-dim{position:fixed;inset:0;z-index:99990;pointer-events:none;}'
    + '.helm-tour-ring{position:fixed;z-index:99991;pointer-events:none;border:2px solid #6fd3e7;border-radius:10px;box-shadow:0 0 0 9999px rgba(4,12,18,.62),0 0 18px rgba(111,211,231,.5);transition:top .25s,left .25s,width .25s,height .25s;}'
    + '.helm-tour-tip{position:fixed;z-index:99992;width:min(340px,92vw);background:#0d2229;border:1px solid rgba(111,211,231,.45);border-radius:12px;padding:14px 16px;color:#dff3f8;font-size:14px;line-height:1.65;box-shadow:0 8px 30px rgba(0,0,0,.5);}'
    + '.helm-tour-tip h4{margin:0 0 6px;font-size:15px;color:#8fe3f5;font-weight:600;}'
    + '.helm-tour-tip p{margin:0 0 10px;white-space:pre-line;}'
    + '.helm-tour-tip .helm-tour-nav{display:flex;gap:8px;align-items:center;}'
    + '.helm-tour-tip .helm-tour-nav .prog{margin-right:auto;font-size:12px;opacity:.7;}'
    + '.helm-tour-tip button{cursor:pointer;border-radius:8px;border:1px solid rgba(111,211,231,.4);background:transparent;color:#cfeef7;padding:5px 12px;font-size:13px;}'
    + '.helm-tour-tip button.helm-tour-primary{background:#1f6d80;border-color:#6fd3e7;color:#fff;}'
    + '.helm-tour-tip button:disabled{opacity:.4;cursor:default;}'
    + '.helm-tour-replay{cursor:pointer;}'
    + '@media (max-width:640px){.helm-tour-tip{left:4vw !important;right:4vw;width:92vw;top:auto !important;bottom:12px !important;}}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* ---------- steps ---------- */
  var STEPS = [
    { title: '歡迎來到 HELM 舵台', center: true,
      body: '這是你的工作指揮台：任務看板、工時日曆、ERP 庫存都在這裡。\n接下來用 7 個小步驟帶你實際操作一遍，大約 2 分鐘。' },
    { title: '左邊是功能導航', target: function () { return document.querySelector('aside.tf-nav'); },
      body: '所有功能都在左邊這一列：全部任務、航行日誌、ERP 庫存設備、廠商清單等。\n看到 ⠿ 符號的項目可以直接拖曳，排出你順手的順序。' },
    { title: '建立你的第一張任務卡', target: newTaskButton, waitFor: function () { return createDialog(); },
      body: '請點一下「新增任務」按鈕。\n（教學會在你點了之後自動繼續）' },
    { title: '填標題，建立任務', target: createDialog, waitGone: function () { return createDialog(); },
      body: '在「標題」輸入一個練習用的任務名稱，例如「熟悉 HELM 操作」，然後按右下角的「建立任務」。\n這會真的建立一張卡片，不用擔心，之後可以刪掉。' },
    { title: '卡片詳情與「交給 Codex」', target: function () { return codexButton() || detailDialog(); },
      waitFor: function () { return detailDialog(); }, manualAfterWait: true,
      body: '點開任何一張卡片（例如剛建立那張），就能看到完整內容：描述、留言、子任務、屬性。\n右上區塊的「⇢ 交給 Codex」會把這張卡整理成任務包，貼給 Codex 就能請 AI 開工，PR 連結還會自動寫回卡片。' },
    { title: '航行日誌', target: function () { return hoursPageButton() || btnByText(/航行日誌/, document.querySelector('aside.tf-nav') || document); },
      waitFor: function () { return hoursPageButton(); }, manualAfterWait: true,
      body: '請從左邊導航點「▦　航行日誌」。\n這裡用「＋ 新增工時」記每天的工作時間，也能看月曆、請假。要下載 ECP 匯入檔，請到「航行設定」下載。' },
    { title: '教學完成，隨時可重看', center: true,
      body: '「? 教學」按鈕在畫面下方：手機在左下角，電腦在右下角大副旁邊，任何時候想重看都可以點它。\n開始使用吧！' }
  ];

  /* ---------- tour engine ---------- */
  var ui = null, idx = 0, timer = null, running = false;

  function buildUI() {
    var ring = document.createElement('div'); ring.className = 'helm-tour-ring'; ring.style.display = 'none';
    var dim = document.createElement('div'); dim.className = 'helm-tour-dim';
    var tip = document.createElement('div'); tip.className = 'helm-tour-tip';
    document.body.appendChild(dim); document.body.appendChild(ring); document.body.appendChild(tip);
    return { ring: ring, dim: dim, tip: tip };
  }
  function place(tip, target) {
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    if (!target) { tip.style.left = Math.max(12, (innerWidth - tw) / 2) + 'px'; tip.style.top = Math.max(24, (innerHeight - th) / 3) + 'px'; return; }
    var r = target.getBoundingClientRect();
    var left = Math.min(Math.max(12, r.left), Math.max(12, innerWidth - tw - 12));
    var top = r.bottom + 14;
    if (top + th > innerHeight - 12) top = Math.max(12, r.top - th - 14);
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  function resetStep(s) { s._waited = false; s._seen = false; }
  function go(n) { resetStep(STEPS[n]); idx = n; render(); }
  function render() {
    if (!running) return;
    var s = STEPS[idx];
    /* auto-advance conditions */
    if (s.waitGone) {
      if (s.waitGone()) { s._seen = true; }
      else if (s._seen) { go(idx + 1); return; }
    }
    if (s.waitFor && !s._waited && s.waitFor()) {
      s._waited = true;
      if (!s.manualAfterWait) { go(idx + 1); return; }
    }
    var target = s.center ? null : (s.target ? s.target() : null);
    /* ring */
    if (target) {
      var r = target.getBoundingClientRect();
      ui.ring.style.display = 'block';
      ui.ring.style.left = (r.left - 6) + 'px'; ui.ring.style.top = (r.top - 6) + 'px';
      ui.ring.style.width = (r.width + 12) + 'px'; ui.ring.style.height = (r.height + 12) + 'px';
    } else { ui.ring.style.display = 'none'; }
    /* tooltip */
    var nextLabel = (idx === STEPS.length - 1) ? '完成' : '下一步';
    var showNext = !s.waitFor || (s.manualAfterWait && s._waited);
    ui.tip.innerHTML = '';
    var h = document.createElement('h4'); h.textContent = s.title; ui.tip.appendChild(h);
    var p = document.createElement('p'); p.textContent = s.body; ui.tip.appendChild(p);
    var nav = document.createElement('div'); nav.className = 'helm-tour-nav';
    var prog = document.createElement('span'); prog.className = 'prog'; prog.textContent = (idx + 1) + ' / ' + STEPS.length; nav.appendChild(prog);
    if (idx > 0) {
      var back = document.createElement('button'); back.type = 'button'; back.textContent = '上一步';
      back.onclick = function () { go(idx - 1); };
      nav.appendChild(back);
    }
    var skip = document.createElement('button'); skip.type = 'button'; skip.textContent = '跳過教學';
    skip.onclick = function () { stop(); record('skipped'); };
    nav.appendChild(skip);
    if (showNext) {
      var next = document.createElement('button'); next.type = 'button'; next.className = 'helm-tour-primary'; next.textContent = nextLabel;
      next.onclick = function () {
        if (idx === STEPS.length - 1) { stop(); record('done'); }
        else { go(idx + 1); }
      };
      nav.appendChild(next);
    }
    ui.tip.appendChild(nav);
    place(ui.tip, target);
  }
  function start() {
    if (running) return;
    running = true; idx = 0;
    for (var i = 0; i < STEPS.length; i++) resetStep(STEPS[i]);
    ui = buildUI();
    timer = setInterval(render, 400);
    render();
  }
  function stop() {
    running = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (ui) { ui.ring.remove(); ui.dim.remove(); ui.tip.remove(); ui = null; }
  }

  /* ---------- replay button ---------- */
  function removeReplay() {
    var b = document.querySelector('.helm-tour-replay');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }
  function ensureReplay() {
    if (document.querySelector('.helm-tour-replay')) return true;
    var ai = document.getElementById('helm-ai-summary-btn');
    if (!ai || !ai.parentElement || !ai.getClientRects().length) return false;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'helm-tour-replay ' + ai.className;
    b.textContent = '? 教學';
    b.style.marginRight = '8px';
    b.onclick = function () { start(); };
    ai.parentElement.insertBefore(b, ai);
    return true;
  }
  function checkReplayCloud() {
    if (replayCloudRequested) return;
    replayCloudRequested = true;
    replayCloudPending = true;
    cloudPull(function (v, resolved, requestRevision) {
      replayCloudPending = false;
      if (requestRevision !== localRecordRevision) return;
      if (!resolved) return;
      if (v && v.status) { localSet(v); removeReplay(); return; }
      localClear();
      ensureReplay();
    });
  }
  function addReplay() {
    var rec = localGet();
    if (rec && rec.status) removeReplay();
    else if (!ensureReplay()) { checkReplayCloud(); return false; }
    checkReplayCloud();
    if (rec && rec.status) return !replayCloudPending;
    return !!document.querySelector('.helm-tour-replay');
  }

  /* ---------- boot ---------- */
  function boardReady() { return !!document.querySelector('aside.tf-nav') && !!btnByText(/^新增任務$/); }
  function boot() {
    var tries = 0, started = false;
    var t = setInterval(function () {
      tries++;
      var replayDone = addReplay();
      var ready = boardReady();
      if ((ready && replayDone) || tries > 60) clearInterval(t);
      if (!ready || started) return;
      started = true;
      if (localGet()) return; /* done or skipped before: no auto-show */
      cloudPull(function (v, resolved, requestRevision) {
        if (requestRevision !== localRecordRevision) return;
        if (v && v.status) { localSet(v); removeReplay(); return; }
        setTimeout(function () { if (!localGet()) start(); }, 1200);
      });
    }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
;

/* ===== 14-81-uiux-card ===== */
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
  /* ①b Esc 一律不收側欄（報告#1 後半「Esc 不觸發側欄收合」）：
     無彈層時直接吞掉 Esc；有彈層/詳情頁時放行（讓選單關閉、詳情返回），
     之後若側欄被 App 的 window Esc 監聽收掉，60ms 內自動點回展開。 */
  var navOpen83 = function () { var a = document.querySelector('aside.tf-nav'); return !!(a && a.offsetWidth > 0); };
  var layerOpen83 = function () {
    var sel = 'dialog[open], [role="menu"], [role="dialog"], [role="listbox"], .composer-popover, .header-project-menu, .task-filter-menu, .task-context-menu, [data-project-context-menu], .label-popover, .project-automation-menu';
    var els = document.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) { if (els[i].offsetParent || els[i].tagName === 'DIALOG') return true; }
    return false;
  };
  var detailOpen83 = function () {
    return /[?&]issue=/.test(location.search) || !!document.querySelector('[aria-label="返回任務看板"], [aria-label="Back to issue board"]');
  };
  var needRestore83 = false;
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (!navOpen83()) return;
    if ((e.target.closest && e.target.closest('#helm-invest-overlay, #helm-vendor-overlay')) || layerOpen83() || detailOpen83()) {
      needRestore83 = true;
      return;
    }
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    if (!needRestore83) return;
    needRestore83 = false;
    setTimeout(function () {
      if (!navOpen83()) { var t = document.querySelector('.tf-nav-toggle'); if (t) t.click(); }
    }, 60);
  });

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
    /* 已由三-2 mobtabs82 取代：停用舊欄位列，避免手機雙列 */
    $$('.helm-colbar').forEach(function (n) { n.remove(); }); return;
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
    var statusKey = dlg.dataset.statusKey;
    var heading = statusKey && document.getElementById('column-' + statusKey);
    var target = heading && heading.closest('.board-column');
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

/* ============ HELM UIUX 第2批（報告第1節 5-13 項 + 空態/暫停中標示） ============ */
(function () {
  if (window.__helmUiux81) return; window.__helmUiux81 = 1;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var css = ''
    /* 5/13 骨架屏：讀取中容器加 shimmer */
    + '.helm-skel81{position:relative;overflow:hidden;color:transparent !important;border-radius:10px;min-height:14px;background:linear-gradient(100deg,rgba(127,163,178,.14) 30%,rgba(127,163,178,.3) 50%,rgba(127,163,178,.14) 70%) !important;background-size:200% 100% !important;animation:helmSkel81 1.2s linear infinite;}'
    + '@keyframes helmSkel81{from{background-position:180% 0}to{background-position:-20% 0}}'
    /* 9 搜尋結果列 */
    + '.helm-searchbar81{display:flex;align-items:center;gap:8px;margin:2px 2px 8px;padding:5px 12px;border:1px solid rgba(94,231,255,.4);background:rgba(94,231,255,.08);border-radius:999px;font-size:12.5px;width:max-content;max-width:92vw;}'
    + '.helm-searchbar81 b{color:#5ee7ff;}'
    + '.helm-searchbar81 button{background:none;border:none;color:#9fb6c3;cursor:pointer;font-size:13px;padding:0 2px;}'
    + '.helm-searchbar81 button:hover{color:#fff;}'
    /* 7 工具列排序鈕 */
    + '.helm-sortbtn81{display:inline-flex;align-items:center;gap:4px;border:1px solid rgba(127,163,178,.35);background:rgba(127,163,178,.1);color:inherit;border-radius:8px;padding:6px 10px;font-size:12.5px;cursor:pointer;min-height:34px;}'
    + '.helm-sortbtn81:hover{background:rgba(94,231,255,.15);border-color:rgba(94,231,255,.6);}'
    /* 暫停中徽章 */
    + '.helm-paused81{position:relative !important;}'
    + '.helm-paused81::after{content:"暫停中";position:absolute;top:-7px;right:-7px;background:#5a6b76;color:#eef4f8;font-size:10px;line-height:1;padding:2px 5px;border-radius:999px;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.4);}'
    /* 13 頭像上色 */
    + '.helm-ava81{display:inline-flex;align-items:center;justify-content:center;font-weight:600;color:#0a1c26;border-radius:50%;}'
    + '.column-empty.helm-nomatch81::after{content:none !important;}'
    + '.helm-toast81{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:100000;background:#0a3547;color:#e8fbff;border:1px solid #1a5a72;border-radius:10px;padding:8px 16px;font-size:13px;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:90vw;}';
  var st = document.createElement('style'); st.id = 'helm-uiux81-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function toast81(msg, ms) {
    var t = document.createElement('div'); t.className = 'helm-toast81'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 3200);
  }

  /* ---- 全域文字白話化（5/6/8/12）：只動小文字節點 ---- */
  var RULES = [
    [/[\(（]\s*來源未提供變更前後值\s*[\)）]/g, ''],
    [/來源未提供變更前後值/g, ''],
    [/changed\s+(\S+)\s+from\s+(.+?)\s+to\s+(.+)$/gi, '變更了 $1：$2 → $3'],
    [/\bNot set\b/g, '未設定'],
    [/變更了 project/g, '變更了 專案'],
    [/變更了 status/g, '變更了 狀態'],
    [/變更了 priority/g, '變更了 優先順序'],
    [/變更了 assignee/g, '變更了 負責人'],
    [/改變狀態為\s*[-–—]\s*/g, '留言後同時改狀態：'],
    [/(\d+)\s*筆學習事件來源已變或不符[，,]未計入/g, '$1 筆學習紀錄因來源變動或不符合條件，未列入這裡的統計'],
    [/（預設隱藏）/g, ''],
    [/待收應收 0 筆/g, '待收應收 0 筆（目前沒有待收款項，有應收時會列在這裡）']
  ];
  var DATE_RE = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  function fixText(root) {
    var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement; if (!p) return NodeFilter.FILTER_REJECT;
        var tn = p.tagName; if (tn === 'SCRIPT' || tn === 'STYLE' || tn === 'TEXTAREA' || tn === 'INPUT') return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('.gantt-view')) return NodeFilter.FILTER_REJECT;
        var v = n.nodeValue; if (!v || v.length > 300) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n; while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (nd) {
      var v = nd.nodeValue, o = v;
      RULES.forEach(function (r) { v = v.replace(r[0], r[1]); });
      v = v.replace(DATE_RE, function (m, a, b, c) { return c + ' 年 ' + a + ' 月 ' + b + ' 日'; });
      if (/建立了|新增了|更新了|刪除了|變更了/.test(v)) v = v.replace(/[\(（]\s*[\)）]/g, '');
      if (v !== o) nd.nodeValue = v;
    });
  }

  /* ---- 5/13 骨架屏 class ---- */
  function skelPass() {
    $$('.helm-skel81').forEach(function (el) {
      var t = (el.textContent || '').trim();
      if (el.children.length > 0 || !(t === '讀取中…' || t === '讀取中...' || t.indexOf('正在恢復工作空間') === 0)) { el.classList.remove('helm-skel81'); el.__skel81 = 0; }
    });
    $$('div,span,p,section').forEach(function (el) {
      if (el.__skel81 || el.children.length > 0) return;
      var t = (el.textContent || '').trim();
      if ((t === '讀取中…' || t === '讀取中...' || t.indexOf('正在恢復工作空間') === 0) && t.length < 40) {
        el.__skel81 = 1; el.classList.add('helm-skel81');
        el.setAttribute('aria-label', t);
      }
    });
  }

  /* ---- 6 合併重複「新增子任務」鈕 ---- */
  function mergeSubtask() {
    var btns = $$('button').filter(function (b) { return b.offsetParent && /新增子任務|sub-issue/i.test(b.textContent) && b.textContent.length < 20; });
    if (btns.length > 1) btns.slice(1).forEach(function (b) { b.style.display = 'none'; });
  }

  /* ---- 7 工具列獨立「排序」鈕（排序藏在篩選彈窗） ---- */
  function sortBtn() {
    if ($('.helm-sortbtn81')) return;
    var disp = $$('button').filter(function (b) { return /Display settings|顯示設定|顯示/.test(b.getAttribute('aria-label') || '') || (b.textContent || '').trim() === '顯示'; })[0];
    if (!disp) return;
    var host = disp.parentElement; if (!host || host.querySelector('.helm-sortbtn81')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'helm-sortbtn81';
    b.innerHTML = '⇅ 排序'; b.title = '排序（開啟篩選彈窗中的排序區）';
    b.addEventListener('click', function () {
      var tr = $('.task-filter-trigger'); if (!tr) return;
      if (!$('.task-filter-menu')) tr.click();
      setTimeout(function () {
        var m = $('.task-filter-menu'); if (!m) return;
        var tgt = $$('*', m).filter(function (x) { return x.children.length < 3 && /排序/.test(x.textContent) && x.textContent.length < 12; })[0];
        if (tgt && tgt.scrollIntoView) tgt.scrollIntoView({ block: 'nearest' });
      }, 200);
    });
    host.insertBefore(b, disp.nextSibling);
  }

  /* ---- 9 搜尋筆數列＋清除鈕；空狀態只留一則 ---- */
  var sbState = { inp: null, bar: null, q: '', t: 0 };
  function sbRefresh() {
    if (window.__helmFb82) return;
    var inp = sbState.inp, bar = sbState.bar, q = sbState.q;
    if (!inp || !q) return;
    if (!inp.isConnected) { if (bar) bar.remove(); sbState.inp = null; sbState.bar = null; sbState.q = ''; return; }
    var n = $$('.task-card').filter(function (c) { return c.offsetParent; }).length;
    var s = bar.querySelector('span'); if (s) s.innerHTML = '<b>' + n + '</b> 筆符合「' + q.replace(/[<>&]/g, '') + '」';
  }
  function searchBar() {
    if (window.__helmFb82) return;
    var inp = document.querySelector('input[placeholder*="Search issues" i]') || $$('input[type=search],[role=searchbox]').filter(function (i) { return !/搜尋專案/.test(i.placeholder || ''); })[0];
    if (!inp || inp.__sb81) return; inp.__sb81 = 1;
    function update() {
      var q = (inp.value || '').trim(); sbState.q = q;
      if (!q) { if (sbState.bar) { sbState.bar.remove(); sbState.bar = null; } return; }
      if (!sbState.bar) {
        var bar = document.createElement('div'); bar.className = 'helm-searchbar81';
        var s = document.createElement('span');
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕ 清除';
        x.addEventListener('click', function () {
          inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.focus();
        });
        bar.appendChild(s); bar.appendChild(x);
        var tb = inp.closest('.board-toolbar');
        if (tb && tb.parentNode) tb.parentNode.insertBefore(bar, tb.nextSibling);
        else { var host = inp.closest('div') || inp.parentElement; host.parentNode.insertBefore(bar, host.nextSibling); }
        sbState.bar = bar;
      }
      sbRefresh();
      clearTimeout(sbState.t); sbState.t = setTimeout(sbRefresh, 500); setTimeout(sbRefresh, 1300);
    }
    inp.addEventListener('input', update);
    sbState.inp = inp;
    if ((inp.value || '').trim()) update();
  }
  function emptyDedup() {
    $$('.column-empty').forEach(function (e) {
      var noMatch = /No issues match|沒有符合|找不到符合/.test(e.textContent);
      e.classList.toggle('helm-nomatch81', noMatch);
      if (!noMatch) return;
      Array.prototype.slice.call(e.childNodes).forEach(function (cn) {
        if (cn.nodeType === 3 && /按上方|新增任務/.test(cn.nodeValue || '')) cn.nodeValue = '';
      });
      $$('*', e).forEach(function (c) {
        if (c.children.length === 0 && /按上方.*新增任務/.test(c.textContent)) c.style.display = 'none';
      });
    });
  }

  /* ---- 11 拖入「遇到阻礙」給提示（以欄位卡片集合差異偵測，避免重繪後參照失效） ---- */
  var blockedSeen = null;
  function blockedToast() {
    var cur = {};
    $$('.board-column').forEach(function (col) {
      var h = col.querySelector('h2');
      if (!h) return;
      var original = (h.dataset.columnLabel || '').trim();
      if (!/阻礙|Blocked/i.test((h.textContent || '') + ' ' + original)) return;
      $$('.task-card', col).forEach(function (c) {
        var m = (c.textContent || '').match(/TQ-\d+/);
        if (m) cur[m[0]] = 1;
      });
    });
    if (blockedSeen === null) { blockedSeen = cur; return; }
    var added = Object.keys(cur).filter(function (k) { return !blockedSeen[k]; });
    blockedSeen = cur;
    if (added.length) toast81('已移到「遇到阻礙」。方便的話打開卡片補一句原因，之後更好接手。', 4200);
  }

  /* ---- 6 返回後還原側欄 ---- */
  var detailWasOpen = false;
  function sidebarGuard() {
    var open = !!(document.querySelector('dialog[open]:not(.hw-dialog):not(.hw-date-picker):not(.hw-batch-review)') || document.querySelector('.detail-open-thread-action'));
    if (detailWasOpen && !open) {
      var nav = document.querySelector('aside.tf-nav,nav,[role=complementary],aside');
      if (nav && nav.offsetWidth < 100) {
        var tog = $$('button').filter(function (b) { return /展開|收起選單|選單/.test(b.getAttribute('aria-label') || b.textContent || ''); })[0];
        if (tog) tog.click();
      }
    }
    detailWasOpen = open;
  }

  /* ---- 暫停中徽章（封存城殘留灰態） ---- */
  function pausedBadges() {
    $$('button,[role=menuitem],[role=button],a').forEach(function (b) {
      if (b.__paused81) return;
      var t = (b.textContent || '').trim();
      var hit = /自動化|Automation/i.test(t) || t === '🎁' || /在新對話開啟/.test(t);
      if (!hit) return;
      var off = b.disabled || b.getAttribute('aria-disabled') === 'true' || /\b(disabled|is-disabled|opacity-50|cursor-not-allowed)\b/.test(b.className || '') || getComputedStyle(b).pointerEvents === 'none' || /在新對話開啟|Codex|自動化|Automation|前往任務討論/i.test(t);
      if (!off) return;
      b.__paused81 = 1; b.classList.add('helm-paused81');
      if (!b.title) b.title = '此功能暫停中，之後才會開放';
    });
  }

  /* ---- 13 頭像上色（無圖頭像用名字首字＋固定色） ---- */
  var AVA_COLORS = ['#7fd4a8', '#f2b66d', '#8fb8ff', '#e89bb0', '#b7a4f0', '#6fd0d8'];
  function avatars() {
    $$('[class*=avatar],[class*=Avatar]').forEach(function (a) {
      if (a.__ava81 || a.querySelector('img') || !a.offsetParent) return;
      a.__ava81 = 1;
      var card = a.closest('.task-card,[class*=row],[class*=Row]');
      var nm = '';
      if (card) { var m = (card.textContent || '').match(/[\u4e00-\u9fffA-Za-z]{2,4}(?=\s|$)/); nm = m ? m[0] : ''; }
      var h = 0; for (var i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) >>> 0;
      a.style.background = AVA_COLORS[h % AVA_COLORS.length];
      if (nm && a.children.length === 0 && !a.textContent.trim()) { a.textContent = nm.charAt(0); a.classList.add('helm-ava81'); }
    });
  }

  var t = 0;
  var ACT_FIELD = { status: '狀態', priority: '優先順序', project: '專案', assignee: '負責人', title: '標題', labels: '標籤', label: '標籤', description: '描述', parent: '上層任務' };
  /* 活動句框中文化：句子被拆成「 changed X from 」「值」「 to 」「值」多個文字節點，逐節點處理 */
  function actFrame() {
    document.querySelectorAll('article.activity-entry p').forEach(function (p) {
      p.childNodes.forEach(function (n) {
        if (n.nodeType !== 3) return;
        var v = n.nodeValue, o = v;
        v = v.replace(/^(\s*)changed\s+(\S+)\s+from\s*$/i, function (m, a, f) { return a + '變更了 ' + (ACT_FIELD[f] || f) + '：從 '; });
        v = v.replace(/^(\s*)to(\s*)$/, '$1改為$2');
        if (v !== o) n.nodeValue = v;
      });
    });
  }
  function tick81() { fixText(); actFrame(); skelPass(); mergeSubtask(); sortBtn(); searchBar(); emptyDedup(); sidebarGuard(); blockedToast(); pausedBadges(); avatars(); if (sbState.bar) sbRefresh(); }
  var mo = new MutationObserver(function () { clearTimeout(t); t = setTimeout(tick81, 300); });
  function start() { mo.observe(document.body, { childList: true, subtree: true }); tick81(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* ================= stage82：第 3 批（常駐篩選條／手機單欄切換／裝飾開關） ================= */
(function () {
  if (window.__helmUiux82) return; window.__helmUiux82 = 1; window.__helmFb82 = 1;
  var css82 = ''
    + 'body.helm-nodeco82 [class*=helm-xmas]{display:none!important}'
    + '.helm-deco82{background:none;border:none;cursor:pointer;font-size:16px;padding:4px 6px;opacity:.9}'
    + '.helm-filterbar82{display:flex;align-items:center;gap:10px;margin:4px 8px 8px;padding:5px 10px;'
    + 'background:rgba(127,180,255,.08);border:1px solid rgba(127,180,255,.25);border-radius:8px;font-size:13px}'
    + '.helm-filterbar82-clear{background:none;border:1px solid rgba(255,255,255,.25);border-radius:6px;'
    + 'color:inherit;cursor:pointer;font-size:12px;padding:2px 8px}'
    + '@media (min-width:769px){.helm-mobtabs82{display:none}}'
    + '@media (max-width:768px){'
    + '.helm-mobtabs82{display:flex;gap:6px;overflow-x:auto;padding:4px 8px;-webkit-overflow-scrolling:touch}'
    + '.helm-mobtab82{flex:0 0 auto;border:1px solid rgba(255,255,255,.25);border-radius:14px;background:none;'
    + 'color:inherit;font-size:12px;padding:3px 10px;cursor:pointer;white-space:nowrap}'
    + '.helm-mobtab82.on{background:rgba(127,180,255,.2);border-color:rgba(127,180,255,.6)}'
    + '.board .board-column{display:none!important}'
    + '.board .board-column.helm-mobcol82{display:flex!important;width:100%!important;min-width:0!important}'
    + '}';
  var st82 = document.createElement('style'); st82.id = 'helm-uiux82-css'; st82.textContent = css82;
  (document.head || document.documentElement).appendChild(st82);
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---- 6 裝飾一鍵關閉（手機預設關） ---- */
  var DECO_KEY = 'helm-deco82';
  function decoApply() {
    var v = null; try { v = localStorage.getItem(DECO_KEY); } catch (e) {}
    var off = v === 'off' || (v === null && matchMedia('(max-width:768px)').matches);
    document.body.classList.toggle('helm-nodeco82', off);
    var btn = document.querySelector('.helm-deco82');
    if (btn) { btn.textContent = off ? '\u{1F6AB}' : '\u{1F384}'; var t = off ? '開啟節慶裝飾' : '關閉節慶裝飾'; btn.title = t; btn.setAttribute('aria-label', t); }
  }
  function decoBtn() {
    var theme = document.querySelector('button[aria-label="切換外觀主題"]');
    var ex = document.querySelector('.helm-deco82');
    if (ex) {
      if (theme && theme.parentElement && ex.parentElement !== theme.parentElement) theme.parentElement.insertBefore(ex, theme.nextSibling);
      decoApply(); return;
    }
    if (!theme || !theme.parentElement) return;
    var b = document.createElement('button');
    b.className = 'helm-deco82'; b.type = 'button';
    b.addEventListener('click', function () {
      var off = !document.body.classList.contains('helm-nodeco82');
      try { localStorage.setItem(DECO_KEY, off ? 'off' : 'on'); } catch (e) {}
      decoApply();
    });
    theme.parentElement.insertBefore(b, theme.nextSibling);
    decoApply();
  }

  /* ---- 1 常駐篩選條（條件＋筆數＋清除） ---- */
  var fbBar = null;
  function filterBar82() {
    var toolbar = document.querySelector('.board-toolbar');
    if (!toolbar) { if (fbBar) { fbBar.remove(); fbBar = null; } return; }
    var conds = [];
    var menu = document.querySelector('.task-filter-menu');
    if (menu) {
      var cur = null;
      $$('.task-filter-category, .filter-value-item', menu).forEach(function (el) {
        if (/task-filter-category/.test(el.className)) {
          cur = { name: (el.textContent || '').trim(), vals: [] };
          conds.push(cur);
        } else if (cur && /is-se/.test(el.className)) {
          cur.vals.push((el.textContent || '').replace(/\d+$/, '').trim());
        }
      });
      for (var ci = conds.length - 1; ci >= 0; ci--) {
        var c = conds[ci];
        if (!c.vals.length) { conds.splice(ci, 1); continue; }
        var name = c.name;
        c.vals.forEach(function (v) { name = name.split(v).join(''); });
        c.text = name.replace(/\d+$/, '').trim() + '＝' + c.vals.join('、');
      }
    }
    var si = document.querySelector('input[placeholder*="Search issues" i]');
    var q = si && (si.value || '').trim();
    if (!conds.length && !q) { if (fbBar) { fbBar.remove(); fbBar = null; } return; }
    if (!fbBar || !fbBar.isConnected) {
      fbBar = document.createElement('div'); fbBar.className = 'helm-filterbar82';
      toolbar.insertAdjacentElement('afterend', fbBar);
    }
    var n = $$('.board-column .task-card').filter(function (c) { return !!c.offsetParent; }).length;
    var parts = [];
    if (q) parts.push('搜尋「' + q.replace(/[<>&]/g, '') + '」');
    parts = parts.concat(conds.map(function (c) { return c.text; }));
    fbBar.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = '篩選中：' + parts.join(' ＋ ') + ' ・ ' + n + ' 筆';
    fbBar.appendChild(span);
    var clr = document.createElement('button');
    clr.type = 'button'; clr.className = 'helm-filterbar82-clear'; clr.textContent = '✕ 清除';
    clr.addEventListener('click', function () {
      if (si && si.value) {
        var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(si, ''); si.dispatchEvent(new Event('input', { bubbles: true })); si.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var ca = document.querySelector('.task-filter-clear-all');
      if (ca) ca.click();
    });
    fbBar.appendChild(clr);
  }

  /* ---- 2 手機單欄＋欄位切換 ---- */
  var mobTabs = null;
  function mobileCols82() {
    var board = document.querySelector('.board');
    if (!board) return;
    if (!matchMedia('(max-width:768px)').matches) {
      if (mobTabs) { mobTabs.remove(); mobTabs = null; }
      $$('.board-column').forEach(function (c) { c.classList.remove('helm-mobcol82'); });
      return;
    }
    var cols = $$('.board-column');
    if (!cols.length) return;
    if (!cols.some(function (c) { return c.classList.contains('helm-mobcol82'); })) cols[0].classList.add('helm-mobcol82');
    if (!mobTabs || !mobTabs.isConnected) {
      mobTabs = document.createElement('div'); mobTabs.className = 'helm-mobtabs82';
      board.insertAdjacentElement('beforebegin', mobTabs);
    }
    mobTabs.innerHTML = '';
    cols.forEach(function (c) {
      var h = c.querySelector('h2'); var name = h ? (h.textContent || '').trim() : '?';
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = name;
      b.className = 'helm-mobtab82' + (c.classList.contains('helm-mobcol82') ? ' on' : '');
      b.addEventListener('click', function () {
        cols.forEach(function (x) { x.classList.remove('helm-mobcol82'); });
        c.classList.add('helm-mobcol82'); mobileCols82();
      });
      mobTabs.appendChild(b);
    });
  }

  var t82 = 0;
  function tick82() { decoBtn(); filterBar82(); mobileCols82(); }
  var mo82 = new MutationObserver(function () { clearTimeout(t82); t82 = setTimeout(tick82, 300); });
  function start82() { mo82.observe(document.body, { childList: true, subtree: true }); tick82(); }
  if (document.body) start82(); else document.addEventListener('DOMContentLoaded', start82);
  matchMedia('(max-width:768px)').addEventListener('change', function () { decoApply(); tick82(); });
})();
;

/* ===== helm-nav-recv-merged (stage93) =====
   「應收」併入金銀島（投資總覽 › 應收款 › 任務卡金額）：移除左欄「＄ 應收」入口。
   nav-order 以按鈕文字為排序鍵，找不到對應按鈕的舊鍵會自動略過，本人拖過的順序不受影響。 */
(function () {
  if (window.__helmNavRecvMerged) return; window.__helmNavRecvMerged = 1;
  function strip() {
    var a = document.querySelector('aside.tf-nav');
    if (!a) return;
    Array.prototype.forEach.call(a.querySelectorAll('button'), function (b) {
      var t = (b.textContent || '').replace(/\s+/g, '');
      if (t === '＄應收' || t === '$應收') b.remove();
    });
  }
  var pend = 0;
  function sched() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; strip(); }); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
  sched();
})();
