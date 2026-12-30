/* HELM 山海圖閣・調任單Plus(2026-12-29 使用者定案正式進 HELM)。
   一級專區可展開、子項調任單Plus;內建頁面左欄保留(原則第12條)。
   兩層開關 atlas+atlas_transfer(艦長大小事,預設關、艦長開啟後才出現);
   正式範本(公司全名/條款/Logo)只存雲端私有表,RPC 驗兩開關才給,不進公開 repo。
   薪資個資只在瀏覽器本機處理、不存雲端不存歷史、重新整理清除。 */
(function () {
  if (window.__helmAtlas) return;
  var root = null, styleEl = null, expanded = false, templatePromise = null;
  function explicitOn(f){ return typeof window.__helmExplicitFeatureOn === 'function' && window.__helmExplicitFeatureOn(f) === true; }
  function enabled(){ return explicitOn('atlas'); }
  function childEnabled(){ return explicitOn('atlas') && explicitOn('atlas_transfer'); }
  async function ensureTemplate(){
    if (TEMPLATE) return true;
    if (!templatePromise) {
      var bridge = window.__helmAccessBridge;
      if (!bridge || !bridge.rpc) { templatePromise = Promise.reject(new Error('no bridge')); }
      else templatePromise = bridge.rpc('helm_atlas_template_v1', {}).then(function (r) {
        TEMPLATE = (r && r.payload) || r;
        return TEMPLATE;
      });
    }
    try { await templatePromise; return !!TEMPLATE; }
    catch (e) {
      templatePromise = null;
      var st = root && root.querySelector('#atlas-bottomStatus');
      if (st) st.textContent = '正式範本取得失敗：請確認山海圖閣與調任單Plus開關已開啟，再試一次。';
      return false;
    }
  }
  function ensureStyle(){
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.id = 'helm-atlas-css';
    styleEl.textContent = "#helm-atlas-page{--bg:var(--helm-bg);--group:var(--helm-surface);--label:var(--helm-text);--secondary:var(--helm-text-muted,var(--helm-native-muted,#6e6e73));--sep:var(--helm-border);--fill:var(--helm-surface-muted);--seg:var(--helm-surface-muted);--accent:var(--helm-accent);--red:var(--helm-danger);--green:var(--helm-success);--bar:var(--helm-surface);background:var(--helm-bg);color:var(--helm-text);overflow:auto;flex:1;min-width:0;min-height:0;font-family:inherit;font-size:17px;line-height:1.4;box-sizing:border-box}.app-shell[data-helm-atlas-open] > main{display:none}.app-shell > #helm-atlas-page{position:relative;max-width:100%}#helm-atlas-page *{box-sizing:border-box}#helm-atlas-nav .helm-atlas-chev{margin-left:auto;opacity:.55}#helm-atlas-transfer-nav{padding-left:44px}#helm-atlas-transfer-nav .helm-atlas-sub{position:relative}#helm-atlas-transfer-nav .helm-atlas-sub::before{content:'';position:absolute;left:-18px;top:50%;width:10px;height:1px;background:currentColor;opacity:.35}#helm-atlas-transfer-nav .helm-atlas-sub::after{content:'';position:absolute;left:-18px;top:-14px;height:calc(50% + 14px);width:1px;background:currentColor;opacity:.35}\n#helm-atlas-page .wrap{max-width:760px;margin:0 auto;padding:20px 16px 110px}\n#helm-atlas-page h1{font-size:34px;font-weight:700;letter-spacing:.01em;margin:0 4px 2px}\n#helm-atlas-page .summary{color:var(--secondary);font-size:15px;margin:0 4px 18px;font-variant-numeric:tabular-nums}\n#helm-atlas-page .segmented{display:flex;background:var(--seg);border-radius:10px;padding:2px;margin:0 0 6px}\n#helm-atlas-page .segmented button{flex:1;border:0;background:transparent;color:var(--label);font:inherit;font-size:15px;\n  min-height:40px;border-radius:8px;cursor:pointer;padding:6px 4px}\n#helm-atlas-page .segmented button.active{background:var(--group);font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.14)}\n#helm-atlas-page h2{font-size:13px;font-weight:400;color:var(--secondary);margin:30px 4px 8px}\n#helm-atlas-page .group{background:var(--group);border-radius:12px;overflow:hidden}\n#helm-atlas-page .row{display:flex;align-items:center;gap:12px;padding:5px 16px;min-height:48px;position:relative}\n#helm-atlas-page .row+.row::before,#helm-atlas-page .row+.subrows::before{content:\"\";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--sep)}\n#helm-atlas-page .subrows{position:relative}\n#helm-atlas-page .lab{flex:none}\n#helm-atlas-page .val{margin-left:auto;color:var(--secondary);text-align:right;font-variant-numeric:tabular-nums}\n#helm-atlas-page input,#helm-atlas-page select,#helm-atlas-page textarea{font:inherit;color:var(--label);background:transparent;border:0;outline:none;min-height:44px}\n#helm-atlas-page .row input[type=text],#helm-atlas-page .row input:not([type]),#helm-atlas-page .row input[type=date]{margin-left:auto;text-align:right;width:55%}\n#helm-atlas-page .row input::placeholder{color:var(--secondary)}\n#helm-atlas-page select{margin-left:auto;text-align:right;appearance:none;-webkit-appearance:none;padding-right:20px;max-width:62%;\n  background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='14' viewBox='0 0 10 14'%3E%3Cpath d='M2 2l5 5-5 5' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E\");\n  background-repeat:no-repeat;background-position:right center;color:var(--secondary)}\n#helm-atlas-page .searchrow{display:flex;align-items:center;gap:12px;margin-bottom:10px}\n#helm-atlas-page .searchrow input[type=search]{flex:1;background:var(--fill) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Ccircle cx='7' cy='7' r='5' fill='none' stroke='%23888' stroke-width='1.8'/%3E%3Cpath d='M11 11l3.5 3.5' stroke='%23888' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E\") no-repeat 12px center;\n  border-radius:10px;padding:0 14px 0 36px;min-height:44px;width:100%}\n#helm-atlas-page .textbtn{border:0;background:none;color:var(--accent);font:inherit;font-size:16px;cursor:pointer;\n  min-height:44px;padding:0 2px;flex:none}\n#helm-atlas-page .person{cursor:pointer}\n#helm-atlas-page .circle{appearance:none;-webkit-appearance:none;width:26px;height:26px;flex:none;border-radius:50%;\n  border:1.5px solid var(--secondary);margin:0;cursor:pointer;min-height:26px}\n#helm-atlas-page .circle:checked{background:var(--accent) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14'%3E%3Cpath d='M2.5 7.5l3 3 6-6.5' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") no-repeat center;border-color:var(--accent)}\n#helm-atlas-page .circle:disabled{opacity:.3;cursor:default}\n#helm-atlas-page .pmain{flex:1;min-width:0;padding:4px 0}\n#helm-atlas-page .pname{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#helm-atlas-page .psub{font-size:13px;color:var(--secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#helm-atlas-page .psub.red,#helm-atlas-page .red{color:var(--red)}\n#helm-atlas-page .diff{margin-left:auto;color:var(--secondary);font-variant-numeric:tabular-nums;flex:none}\n#helm-atlas-page .diff.pos{color:var(--green)}\n#helm-atlas-page .diff.neg{color:var(--red)}\n#helm-atlas-page .chev{color:var(--secondary);flex:none;font-size:15px}\n#helm-atlas-page button.rowbtn{width:100%;border:0;background:var(--group);color:var(--label);font:inherit;text-align:left;cursor:pointer}\n#helm-atlas-page button.rowbtn .chev{margin-left:auto}\n#helm-atlas-page .mode-note{font-size:13px;color:var(--secondary)}\n#helm-atlas-page .seg-small{margin-left:auto;display:flex;background:var(--seg);border-radius:9px;padding:2px}\n#helm-atlas-page .seg-small button{border:0;background:transparent;color:var(--label);font:inherit;font-size:14px;\n  min-height:38px;padding:4px 12px;border-radius:7px;cursor:pointer}\n#helm-atlas-page .seg-small button.active{background:var(--group);font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.14)}\n#helm-atlas-page .amt{width:96px;min-width:0;flex:none;background:var(--fill);border-radius:9px;text-align:right;padding:0 10px;min-height:42px}\n#helm-atlas-page .row input.amt{width:96px;margin-left:0}\n#helm-atlas-page .amt-head{display:flex;gap:12px;padding:8px 16px 0;font-size:12px;color:var(--secondary)}\n#helm-atlas-page .amt-head span{width:96px;flex:none;text-align:right}\n#helm-atlas-page .amt-head .sp{flex:1;width:auto}\n#helm-atlas-page .salary-name{flex:1;min-width:0}\n#helm-atlas-page textarea{width:100%;min-height:52px;padding:10px 0;resize:vertical}\n#helm-atlas-page .ta-row{padding:5px 16px;position:relative}\n#helm-atlas-page .ta-row+.ta-row::before{content:\"\";position:absolute;top:0;left:16px;right:0;height:1px;background:var(--sep)}\n#helm-atlas-page .ta-row label{font-size:13px;color:var(--secondary)}\n#helm-atlas-page .footnote{color:var(--secondary);font-size:13px;text-align:center;margin:36px 0 0}\n#helm-atlas-page .bottombar{position:sticky;left:0;right:0;bottom:0;background:var(--bar);\n  -webkit-backdrop-filter:blur(20px) saturate(1.6);backdrop-filter:blur(20px) saturate(1.6);\n  border-top:1px solid var(--sep)}\n#helm-atlas-page .bottombar .inner{max-width:760px;margin:0 auto;display:flex;align-items:center;gap:14px;\n  padding:10px 16px calc(10px + env(safe-area-inset-bottom))}\n#helm-atlas-page .status{flex:1;color:var(--secondary);font-size:13px;min-width:0}\n#helm-atlas-page .primary{border:0;background:var(--accent);color:#fff;font:inherit;font-size:17px;font-weight:600;\n  border-radius:999px;padding:13px 26px;min-height:50px;cursor:pointer;flex:none}\n#helm-atlas-page .primary:disabled{opacity:.35;cursor:default}\n#helm-atlas-page .primary:active:not(:disabled){opacity:.75}\n#helm-atlas-page .doc{background:#fff;color:#1c1c1e;border-radius:10px;padding:22px;margin-top:14px;font-size:13.5px;overflow-x:auto}\n#helm-atlas-page .doc .doc-head{display:flex;justify-content:space-between;gap:8px;color:#6e6e73;font-size:12px;border-bottom:1.5px solid #1c1c1e;padding-bottom:8px}\n#helm-atlas-page .doc .logo{font-weight:700;color:#1c1c1e}\n#helm-atlas-page .doc h3{text-align:center;font-size:19px;letter-spacing:.35em;margin:14px 0 10px}\n#helm-atlas-page .doc table{width:100%;border-collapse:collapse;min-width:460px}\n#helm-atlas-page .doc th,#helm-atlas-page .doc td{border:1px solid #d2d2d7;padding:6px 8px;text-align:left}\n#helm-atlas-page .doc td.num,#helm-atlas-page .doc th.num{text-align:right}\n#helm-atlas-page .doc .blank{min-height:40px}\n#helm-atlas-page .doc .sign{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:20px}\n#helm-atlas-page .doc .sign div{border-top:1px solid #1c1c1e;padding-top:5px;min-height:48px;color:#6e6e73;font-size:12px}\n#helm-atlas-page .doc p{margin:8px 0}\n#helm-atlas-page [hidden]{display:none!important}\n#helm-atlas-page .upload-row{cursor:pointer}\n#helm-atlas-page .upload-row.dragover{background:var(--fill)}\n#helm-atlas-page .upload-row .val{color:var(--accent)}\n#helm-atlas-page .macro-note{padding:0 16px 12px;white-space:normal}\n#helm-atlas-page .macro-note.red{color:var(--red)}";
    document.head.appendChild(styleEl);
  }
  function findShell(){
    var shell = document.querySelector('.app-shell');
    if (shell) return shell;
    var aside = document.querySelector('aside.tf-nav');
    if (aside) return aside.closest('.app-shell') || aside.parentElement;
    return null;
  }
  function mountPage(){
    if (!root) return false;
    var shell = findShell();
    if (!shell) return false;
    var main = shell.querySelector(':scope > main.workspace') || shell.querySelector(':scope > main') || shell.querySelector('main');
    if (main && main.parentElement === shell) { if (root.parentElement !== shell || root.previousElementSibling !== main) main.after(root); }
    else if (root.parentElement !== shell) shell.appendChild(root);
    if (!shell.hasAttribute('data-helm-atlas-open')) shell.setAttribute('data-helm-atlas-open','');
    return root.isConnected;
  }
  var mountFrame = null;
  function watchMount(){
    var cb = function(){
      if (!root || mountFrame !== null) return;
      mountFrame = requestAnimationFrame(function(){
        mountFrame = null;
        if (root && !root.isConnected) mountPage();
      });
    };
    if (window.HelmCore) window.HelmCore.observe('atlas-mount', document.documentElement, cb, { childList: true, subtree: true });
  }
  function close(){
    if (window.HelmCore) window.HelmCore.unobserve('atlas-mount');
    document.querySelectorAll('.app-shell[data-helm-atlas-open]').forEach(function(s){ s.removeAttribute('data-helm-atlas-open'); });
    if (root) { root.remove(); root = null; }
    document.removeEventListener('click', closeOnNav, true);
  }
  function closeOnNav(e){
    var item = e.target.closest && e.target.closest('aside.tf-nav :is(button, a)');
    if (item && item.id !== 'helm-atlas-nav' && item.id !== 'helm-atlas-transfer-nav') close();
  }
  function open(){
    if (!childEnabled()) return;
    ensureStyle();
    var backdrop = document.querySelector('button.helm-backdrop');
    if (backdrop && backdrop.getBoundingClientRect().width > 0) backdrop.click();
    if (root && root.isConnected) return;
    root = document.createElement('div');
    root.id = 'helm-atlas-page';
    root.innerHTML = "\n<div class=\"wrap\">\n  <h1>\u8abf\u4efb\u55aePlus</h1>\n  <p class=\"summary\" id=\"atlas-topSummary\"></p>\n  <div class=\"segmented\" role=\"tablist\">\n    <button type=\"button\" id=\"atlas-modeBatch\" class=\"active\">\u6279\u6b21</button>\n    <button type=\"button\" id=\"atlas-modeSingle\">\u55ae\u4eba</button>\n  </div>\n\n  <div class=\"group\" style=\"margin:14px 0\">\n    <button type=\"button\" class=\"row rowbtn\" id=\"atlas-macroDownloadBtn\">\u4e0b\u8f09\u5de8\u96c6\u5de5\u5177 v8<span class=\"chev\">\u2193</span></button>\n    <div class=\"psub macro-note\">\u4e0b\u8f09\u5f8c\u555f\u7528\u5167\u5bb9\u3001\u586b\u540d\u55ae\u3001\u6309\u6309\u9215\u6bcf\u4eba\u4e00\u6a94</div>\n    <div class=\"psub macro-note\" id=\"atlas-macroStatus\" hidden></div>\n  </div>\n\n  <!-- \u6279\u6b21 -->\n  <div id=\"atlas-batchMode\">\n    <h2>\u4eba\u54e1</h2>\n    <div class=\"group\" style=\"margin-bottom:14px\">\n      <div class=\"row upload-row\" id=\"atlas-rosterRow\"><span class=\"lab\">\u8abf\u4efb\u540d\u518a</span><span class=\"val\" id=\"atlas-rosterStatus\">\u672a\u532f\u5165</span></div>\n      <div class=\"row upload-row\" id=\"atlas-salaryRow\"><span class=\"lab\">\u85aa\u8cc7\u4f86\u6e90</span><span class=\"val\" id=\"atlas-salaryStatus\">\u672a\u532f\u5165</span></div>\n      <div class=\"psub\" id=\"atlas-uploadMsg\" hidden></div><div class=\"psub\" id=\"atlas-pairMode\" hidden></div>\n      <div class=\"row\">\n        <button type=\"button\" class=\"textbtn\" id=\"atlas-downloadSamplesBtn\">\u4e0b\u8f09\u7bc4\u4f8b</button>\n        \n      </div>\n    </div>\n    <input type=\"file\" id=\"atlas-rosterFile\" accept=\".xlsx,.csv,.xls\" hidden>\n    <input type=\"file\" id=\"atlas-salaryFile\" accept=\".xlsx,.csv,.xls\" hidden>\n    <div class=\"searchrow\">\n      <input type=\"search\" id=\"atlas-batchSearch\" placeholder=\"\u641c\u5c0b\">\n      <button type=\"button\" class=\"textbtn\" id=\"atlas-batchSelectAll\">\u5168\u9078</button>\n    </div>\n    <div class=\"group\" id=\"atlas-batchRoster\"></div>\n\n    <div id=\"atlas-batchEditWrap\" hidden>\n      <h2>\u5fae\u8abf\u30fb<span id=\"atlas-batchEditName\"></span></h2>\n      <div class=\"group\">\n        <div class=\"row\"><span class=\"lab\">\u65b0\u8077\u7a31</span><input type=\"text\" id=\"atlas-eNewTitle\"></div>\n        <div class=\"row\"><span class=\"lab\">\u8077\u7b49\u8077\u7d1a</span><input type=\"text\" id=\"atlas-eNewGrade\"></div>\n        <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u7532\u65b9</span><select id=\"atlas-ePartyA\"></select></div>\n        <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u8d77\u85aa\u65e5</span><input type=\"date\" id=\"atlas-eSalaryStartDate\"></div>\n        <div class=\"row\"><span class=\"lab\">\u7c3d\u7f72\u65e5\u671f</span><input type=\"date\" id=\"atlas-eSignDate\"></div>\n        <div class=\"row\"><span class=\"lab\">\u5b78\u6b77\u7d44\u5225</span><select id=\"atlas-eEduGroup\"></select></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-eProjOrig\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-eProjNew\"></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-eAttendOrig\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-eAttendNew\"></div>\n      </div>\n      <h2>\u85aa\u8cc7</h2>\n      <div class=\"group\">\n        <div class=\"amt-head\"><span class=\"sp\"></span><span>\u539f\u91d1\u984d</span><span>\u65b0\u91d1\u984d</span></div>\n        <div id=\"atlas-eSalaryBody\"></div>\n      </div>\n      <h2>\u6587\u5b57</h2>\n      <div class=\"group\">\n        <div class=\"ta-row\"><label>\u8abf\u4efb\u7406\u7531</label><textarea id=\"atlas-eReason\"></textarea></div>\n        <div class=\"ta-row\"><label>\u73fe\u8077\u4e3b\u8981\u5de5\u4f5c</label><textarea id=\"atlas-eCurrentWork\"></textarea></div>\n        <div class=\"ta-row\"><label>\u8abf\u4efb\u5f8c\u4e3b\u8981\u5de5\u4f5c</label><textarea id=\"atlas-eNewWork\"></textarea></div>\n        <div class=\"ta-row\"><label>\u6703\u8fa6\u610f\u898b</label><textarea id=\"atlas-eOpinions\"></textarea></div>\n      </div>\n      <div class=\"group\" style=\"margin-top:14px\">\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-batchEditClose\">\u5b8c\u6210</button>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-batchEditClear\"><span class=\"red\">\u6e05\u9664\u5fae\u8abf</span></button>\n      </div>\n    </div>\n\n    <h2>\u5171\u540c\u8a2d\u5b9a <span id=\"atlas-applyNote\"></span></h2>\n    <div class=\"group\">\n      <div class=\"row\"><span class=\"lab\">\u8abf\u4efb\u65e5\u671f</span><input type=\"date\" id=\"atlas-bTransferDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u539f\u516c\u53f8</span><select id=\"atlas-bOrigCompany\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u516c\u53f8</span><select id=\"atlas-bNewCompany\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u90e8\u9580</span><input type=\"text\" id=\"atlas-bNewDept\"></div>\n      <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u7532\u65b9 <span class=\"mode-note\" id=\"atlas-bPartyAMode\"></span></span><select id=\"atlas-bPartyA\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u8d77\u85aa\u65e5 <span class=\"mode-note\" id=\"atlas-bSalaryStartMode\"></span></span><input type=\"date\" id=\"atlas-bSalaryStartDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u7c3d\u7f72\u65e5\u671f</span><input type=\"date\" id=\"atlas-bSignDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u85aa\u8cc7\u8abf\u6574 <span class=\"mode-note\" id=\"atlas-salaryApplyNote\"></span></span>\n        <div class=\"seg-small\" id=\"atlas-bSalaryRuleSeg\">\n          <button type=\"button\" data-rule=\"none\">\u4e0d\u8b8a</button>\n          <button type=\"button\" data-rule=\"add\">\uff0b\u91d1\u984d</button>\n          <button type=\"button\" data-rule=\"percent\">\uff0b%</button>\n        </div>\n      </div>\n      <div class=\"row\" id=\"atlas-bSalaryValueRow\"><span class=\"lab\" id=\"atlas-bSalaryValueLab\">\u91d1\u984d</span><input type=\"text\" id=\"atlas-bSalaryValue\" inputmode=\"decimal\"></div>\n      <button type=\"button\" class=\"row rowbtn\" id=\"atlas-pasteAdjustBtn\">\u8cbc\u4e0a\u6279\u6b21\u8abf\u6574<span class=\"chev\" id=\"atlas-pasteAdjustChev\">\u203a</span></button>\n      <div class=\"subrows\" id=\"atlas-pasteAdjustWrap\" hidden>\n        <div class=\"ta-row\"><label>\u5f9e Excel \u8907\u88fd\u8cbc\u4e0a\uff0c\u4e00\u5217\u4e00\u4eba\uff1a\u7de8\u865f\u6216\u59d3\u540d\u3001\u65b0\u85aa\u8cc7\u3001\u65b0\u8077\u7a31\u3001\u8077\u7b49\u8077\u7d1a\uff08Tab \u5206\u9694\uff09</label>\n        <textarea id=\"atlas-pasteAdjustText\" placeholder=\"DEMO001&#9;46000&#9;\u8cc7\u6df1\u5c08\u54e1&#9;\u516d\u8077\u7b49 2\u7d1a\"></textarea></div>\n        <div class=\"psub\" id=\"atlas-pasteAdjustMsg\" hidden></div>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-pasteAdjustApply\"><span style=\"color:var(--accent)\">\u5957\u7528\u5230\u9019\u4e9b\u4eba</span></button>\n      </div>\n      <button type=\"button\" class=\"row rowbtn\" id=\"atlas-batchMoreBtn\">\u66f4\u591a<span class=\"chev\" id=\"atlas-batchMoreChev\">\u203a</span></button>\n      <div class=\"subrows\" id=\"atlas-batchMore\" hidden>\n        <div class=\"row\"><span class=\"lab\">\u5c08\u6848</span><input type=\"text\" id=\"atlas-bProject\"></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u90e8\u9580</span><input type=\"text\" id=\"atlas-bOrigDept\" placeholder=\"\u5404\u4eba\u539f\u90e8\u9580\"></div>\n        <div class=\"row\"><span class=\"lab\">\u7533\u8acb\u55ae\uff0f\u8abf\u4efb\u55ae\u516c\u53f8 <span class=\"mode-note\" id=\"atlas-bDocMode\"></span></span><select id=\"atlas-bDocCompany\"></select></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-bProjOrig\" placeholder=\"\u5404\u4eba\u532f\u5165\u503c\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-bProjNew\" placeholder=\"\u5404\u4eba\u532f\u5165\u503c\"></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-bAttendOrig\" placeholder=\"\u5404\u4eba\u532f\u5165\u503c\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-bAttendNew\" placeholder=\"\u5404\u4eba\u532f\u5165\u503c\"></div>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-bPartyAReset\">\u7532\u65b9\u6062\u5fa9\u9810\u8a2d</button>\n      </div>\n    </div>\n\n    <h2>\u6838\u5c0d</h2>\n    <div class=\"group\">\n      <div class=\"row\"><span class=\"lab\">\u4eba\u6578</span><span class=\"val\" id=\"atlas-batchTotalCount\">\u2013</span></div>\n      <div class=\"row\"><span class=\"lab\">\u539f\u5408\u8a08</span><span class=\"val\" id=\"atlas-batchOrigSum\">\u2013</span></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u5408\u8a08</span><span class=\"val\" id=\"atlas-batchNewSum\">\u2013</span></div>\n      <div class=\"row\"><span class=\"lab\">\u5dee\u984d</span><span class=\"val\" id=\"atlas-batchDiffSum\">\u2013</span></div>\n      <div id=\"atlas-batchAnomalies\"></div>\n      <button type=\"button\" class=\"row rowbtn\" id=\"atlas-batchDetailBtn\">\u9010\u4eba\u660e\u7d30<span class=\"chev\" id=\"atlas-batchDetailChev\">\u203a</span></button>\n      <div class=\"subrows\" id=\"atlas-batchDetail\" hidden></div>\n    </div>\n  </div>\n\n  <!-- \u55ae\u4eba -->\n  <div id=\"atlas-singleMode\" hidden>\n    <h2>\u4eba\u54e1</h2>\n    <div class=\"group\">\n      <div class=\"row\"><span class=\"lab\">\u4eba\u54e1</span><select id=\"atlas-person\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u90e8\u9580\u30fb\u8077\u7a31</span><span class=\"val\" id=\"atlas-infoDept\"></span></div>\n      <div class=\"row\"><span class=\"lab\">\u6700\u9ad8\u5b78\u6b77</span><span class=\"val\" id=\"atlas-infoEdu\"></span></div>\n      <div class=\"row\"><span class=\"lab\">\u5e74\u9f61</span><span class=\"val\" id=\"atlas-infoAge\"></span></div>\n    </div>\n\n    <h2>\u8a2d\u5b9a</h2>\n    <div class=\"group\">\n      <div class=\"row\"><span class=\"lab\">\u8abf\u4efb\u65e5\u671f</span><input type=\"date\" id=\"atlas-transferDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u539f\u516c\u53f8</span><select id=\"atlas-origCompany\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u539f\u90e8\u9580</span><input type=\"text\" id=\"atlas-origDept\"></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u516c\u53f8</span><select id=\"atlas-newCompany\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u90e8\u9580</span><input type=\"text\" id=\"atlas-newDept\"></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u8077\u7a31</span><input type=\"text\" id=\"atlas-newTitle\"></div>\n      <div class=\"row\"><span class=\"lab\">\u8077\u7b49\u8077\u7d1a</span><input type=\"text\" id=\"atlas-newGrade\"></div>\n      <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u7532\u65b9 <span class=\"mode-note\" id=\"atlas-partyAMode\"></span></span><select id=\"atlas-partyA\"></select></div>\n      <div class=\"row\"><span class=\"lab\">\u6307\u5b9a\u8d77\u85aa\u65e5 <span class=\"mode-note\" id=\"atlas-salaryStartMode\"></span></span><input type=\"date\" id=\"atlas-salaryStartDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u7c3d\u7f72\u65e5\u671f</span><input type=\"date\" id=\"atlas-signDate\"></div>\n      <div class=\"row\"><span class=\"lab\">\u5b78\u6b77\u7d44\u5225</span><select id=\"atlas-eduGroup\"></select></div>\n      <button type=\"button\" class=\"row rowbtn\" id=\"atlas-singleMoreBtn\">\u66f4\u591a<span class=\"chev\" id=\"atlas-singleMoreChev\">\u203a</span></button>\n      <div class=\"subrows\" id=\"atlas-singleMore\" hidden>\n        <div class=\"row\"><span class=\"lab\">\u5c08\u6848</span><input type=\"text\" id=\"atlas-project\"></div>\n        <div class=\"row\"><span class=\"lab\">\u7533\u8acb\u55ae\u516c\u53f8 <span class=\"mode-note\" id=\"atlas-applyMode\"></span></span><select id=\"atlas-applyCompany\"></select></div>\n        <div class=\"row\"><span class=\"lab\">\u8abf\u4efb\u55ae\u516c\u53f8 <span class=\"mode-note\" id=\"atlas-transferMode\"></span></span><select id=\"atlas-transferCompany\"></select></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-projOrig\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5c08\u6848\u6d25\u8cbc</span><input type=\"text\" id=\"atlas-projNew\"></div>\n        <div class=\"row\"><span class=\"lab\">\u539f\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-attendOrig\"></div>\n        <div class=\"row\"><span class=\"lab\">\u65b0\u5168\u52e4\u734e\u91d1</span><input type=\"text\" id=\"atlas-attendNew\"></div>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-partyAReset\">\u7532\u65b9\u6062\u5fa9\u9810\u8a2d</button>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-applyReset\">\u7533\u8acb\u55ae\u516c\u53f8\u6062\u5fa9\u9810\u8a2d</button>\n        <button type=\"button\" class=\"row rowbtn\" id=\"atlas-transferReset\">\u8abf\u4efb\u55ae\u516c\u53f8\u6062\u5fa9\u9810\u8a2d</button>\n        <div class=\"ta-row\"><label>\u8abf\u4efb\u7406\u7531</label><textarea id=\"atlas-reason\"></textarea></div>\n        <div class=\"ta-row\"><label>\u73fe\u8077\u4e3b\u8981\u5de5\u4f5c</label><textarea id=\"atlas-currentWork\"></textarea></div>\n        <div class=\"ta-row\"><label>\u8abf\u4efb\u5f8c\u4e3b\u8981\u5de5\u4f5c</label><textarea id=\"atlas-newWork\"></textarea></div>\n        <div class=\"ta-row\"><label>\u6703\u8fa6\u610f\u898b</label><textarea id=\"atlas-opinions\"></textarea></div>\n      </div>\n    </div>\n\n    <h2>\u85aa\u8cc7</h2>\n    <div class=\"group\">\n      <div class=\"amt-head\"><span class=\"sp\"></span><span>\u539f\u91d1\u984d</span><span>\u65b0\u91d1\u984d</span></div>\n      <div id=\"atlas-salaryBody\"></div>\n      <div class=\"row\"><span class=\"lab\">\u539f\u5408\u8a08</span><span class=\"val\" id=\"atlas-origTotal\">\u2013</span></div>\n      <div class=\"row\"><span class=\"lab\">\u65b0\u5408\u8a08</span><span class=\"val\" id=\"atlas-newTotal\">\u2013</span></div>\n      <div class=\"row\"><span class=\"lab\">\u5dee\u984d</span><span class=\"val\" id=\"atlas-diffTotal\">\u2013</span></div>\n    </div>\n\n    <div id=\"atlas-checkWrap\" hidden>\n      <h2>\u5f85\u88dc</h2>\n      <div class=\"group\" id=\"atlas-checkList\"></div>\n    </div>\n\n    <div class=\"group\" style=\"margin-top:30px\">\n      <button type=\"button\" class=\"row rowbtn\" id=\"atlas-previewBtn\">\u9810\u89bd\u56db\u5f35\u55ae<span class=\"chev\" id=\"atlas-previewChev\">\u203a</span></button>\n    </div>\n    <div id=\"atlas-docs\" hidden></div>\n  </div>\n\n  <p class=\"footnote\">\u85aa\u8cc7\u500b\u8cc7\u53ea\u5728\u672c\u6a5f\u700f\u89bd\u5668\u8655\u7406\u30fb\u4e0d\u4e0a\u50b3\u96f2\u7aef\u30fb\u4e0d\u5b58\u6b77\u53f2\u30fb\u91cd\u65b0\u6574\u7406\u5373\u6e05\u7a7a</p>\n</div>\n\n<div class=\"bottombar\"><div class=\"inner\">\n  <div class=\"status\" id=\"atlas-bottomStatus\"></div>\n  <button type=\"button\" class=\"primary\" id=\"atlas-batchDownload\">\u7522\u51fa Word</button>\n  <button type=\"button\" class=\"primary\" id=\"atlas-download\" hidden>\u7522\u51fa Word</button>\n</div></div>\n\n";
    if (!mountPage()) { root.remove(); root = null; return; }
    initAtlasUI(root);
    watchMount();
    ensureTemplate();
    var toggle = document.querySelector('button.tf-nav-toggle');
    if (window.innerWidth > 980 && toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
    document.addEventListener('click', closeOnNav, true);
  }
  function ensureNav(){
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-atlas-nav');
    var child = document.getElementById('helm-atlas-transfer-nav');
    if (!enabled()) {
      if (btn) btn.style.display = 'none';
      if (child) child.style.display = 'none';
      if (root) close();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'helm-atlas-nav';
      btn.className = 'helm-fn';
      btn.type = 'button';
      btn.setAttribute('data-helm-feature', 'atlas');
      btn.dataset.helmNavKey = 'atlas';
      btn.innerHTML = '山海圖閣<span class="helm-atlas-chev" aria-hidden="true">›</span>';
      btn.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        expanded = !expanded;
        ensureNav();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
    if (btn.style.display !== '') btn.style.display = '';
    var chev = btn.querySelector('.helm-atlas-chev');
    var chevText = expanded ? '⌄' : '›';
    if (chev && chev.textContent !== chevText) chev.textContent = chevText;
    var exp = expanded ? 'true' : 'false';
    if (btn.getAttribute('aria-expanded') !== exp) btn.setAttribute('aria-expanded', exp);
    if (!child) {
      child = document.createElement('button');
      child.id = 'helm-atlas-transfer-nav';
      child.className = 'helm-fn';
      child.type = 'button';
      child.setAttribute('data-helm-feature', 'atlas_transfer');
      child.dataset.helmNavKey = 'atlas_transfer';
      child.innerHTML = '<span class="helm-atlas-sub">調任單Plus</span>';
      child.addEventListener('click', function(e){
        if (!childEnabled()) return;
        e.preventDefault(); e.stopPropagation();
        open();
      });
      btn.after(child);
    }
    if (child.previousElementSibling !== btn) btn.after(child);
    var po = parseInt(btn.style.order || '0', 10);
    var wantOrder = (!isNaN(po) && po > 0) ? String(po + 1) : '';
    if (child.style.order !== wantOrder) child.style.order = wantOrder;
    var wantDisplay = (expanded && childEnabled()) ? '' : 'none';
    if (child.style.display !== wantDisplay) child.style.display = wantDisplay;
    if (!childEnabled() && root) close();
  }
  var navFrame = null;
  function observeNav(){
    var cb = function(){
      if (navFrame !== null) return;
      navFrame = requestAnimationFrame(function(){ navFrame = null; ensureNav(); });
    };
    if (window.HelmCore) window.HelmCore.observe('atlas-nav', document.documentElement, cb, { childList: true, subtree: true });
    else new MutationObserver(cb).observe(document.documentElement, { childList: true, subtree: true });
  }
  observeNav();
  ensureNav();
  window.addEventListener('helm-explicit-feature-gate', ensureNav);
  window.__helmAtlas = { ensureNav: ensureNav, close: close, open: open };


"use strict";
const COMPANIES=["人工智能","程曦","程高","點鑽","錦華","程曦集團"];
const PARTY_A_OPTIONS=COMPANIES.concat(["勞保局"]);
let TEMPLATE=null;
let PEOPLE=[];

const EDU_RANK={"博士":6,"碩士":5,"學士":4,"專科":3,"高中":2,"高職":2,"國中":1};
function highestEducation(person){
  return person.education.slice().sort((a,b)=>(EDU_RANK[b.level]||0)-(EDU_RANK[a.level]||0))[0]||null;
}
/* v8(AF-AM)對齊:學歷組別 1/2/3 選學校科系組,空白依最高學歷推測、再不行取 1 */
function defaultEduGroup(person){
  const g=Number(person&&person.eduGroup);
  if(g>=1&&g<=3)return g;
  const edu=(person&&person.education)||[];
  const tagged=edu.find(e=>e.level);
  if(tagged)return tagged.group||(edu.indexOf(tagged)+1);
  return 1;
}
function selectedEducation(person,group){
  const edu=(person&&person.education)||[];
  if(!edu.length)return null;
  let g=Number(group);
  if(!(g>=1&&g<=3))g=defaultEduGroup(person);
  const e=edu.find(x=>x.group===g)||edu.find(x=>x.group===1)||edu[0];
  return {group:e.group||g,level:e.level||"",school:e.school||"",dept:e.dept||""};
}
/* v8 AF 指定甲方可填全名:含已知公司短名就對回短名(範本/Logo 用),其餘全名原樣當甲方 */
function normalizePartyA(v){
  const t=String(v==null?"":v).trim();
  if(!t)return "";
  if(PARTY_A_OPTIONS.includes(t))return t;
  const hit=PARTY_A_OPTIONS.slice().sort((a,b)=>b.length-a.length).find(c=>t.includes(c));
  return hit||t;
}
/* v8 專案津貼/全勤呈現:數字千分位(+元)、文字原樣(如 ---)、空白留白;不入合計 */
function extraAmountText(v,withUnit){
  const t=String(v==null?"":v).trim();
  if(!t)return "";
  if(/^-?[\d,]+(\.\d+)?$/.test(t))return fmt(parseAmount(t))+(withUnit?" 元":"");
  return t;
}
function buildExtraRows(s,person){
  const rows=[];
  const salary=person.salary||[];
  if(!salary.some(([n])=>n.includes("專案津貼"))&&(s.projOrig||s.projNew))
    rows.push({name:"專案津貼",orig:s.projOrig||"",nw:s.projNew||""});
  if(!salary.some(([n])=>n.includes("全勤獎金"))&&(s.attendOrig||s.attendNew))
    rows.push({name:"全勤獎金",orig:s.attendOrig||"",nw:s.attendNew||""});
  return rows;
}
function ageAt(birth,dateStr){
  if(!birth||!dateStr)return null;
  const b=new Date(birth+"T00:00:00"),d=new Date(dateStr+"T00:00:00");
  if(isNaN(b)||isNaN(d))return null;
  let age=d.getFullYear()-b.getFullYear();
  const m=d.getMonth()-b.getMonth();
  if(m<0||(m===0&&d.getDate()<b.getDate()))age--;
  return age;
}
function isIncluded(name){return name==="薪資"||name==="職務加給"||name==="伙食費"||name.includes("（含）")||name.includes("(含)");}
function parseAmount(v){const n=Number(String(v).replace(/[,\s]/g,""));return isFinite(n)?n:0;}
function computeTotals(items){
  // items: [{name, orig, newRaw}] newRaw "" = 維持原金額
  const rows=items.map(it=>{
    const orig=parseAmount(it.orig);
    const nw=(it.newRaw===""||it.newRaw==null)?orig:parseAmount(it.newRaw);
    return {name:it.name,orig:orig,nw:nw,included:isIncluded(it.name),visible:!(orig===0&&nw===0)};
  });
  const vis=rows.filter(r=>r.visible);
  const origTotal=vis.filter(r=>r.included).reduce((s,r)=>s+r.orig,0);
  const newTotal=vis.filter(r=>r.included).reduce((s,r)=>s+r.nw,0);
  return {rows:rows,visible:vis,included:vis.filter(r=>r.included),extras:vis.filter(r=>!r.included),
          origTotal:origTotal,newTotal:newTotal,diff:newTotal-origTotal};
}
function resolvePartyA(s){return s.manualPartyA!=null?s.manualPartyA:(s.newCompany||s.origCompany||"");}
function resolveDocCompany(manual,origCompany){return manual!=null?manual:(origCompany||"");}
function fmt(n){return Number(n).toLocaleString("en-US");}
function defaultState(){
  const p=PEOPLE.find(x=>x.matched)||{id:"",name:"",dept:"",title:"",grade:"",salary:[],presetNew:{}};
  return {personId:p.id,transferDate:"",project:"",
    origCompany:"程曦",origDept:p.dept||"",newCompany:"",newDept:"",
    newTitle:p.title||"",newGrade:p.grade||"",
    manualPartyA:p.designatedPartyA?normalizePartyA(p.designatedPartyA):null,manualApply:null,manualTransfer:null,
    salaryStartDate:p.salaryStartDate||"",signDate:p.signDate||"",
    projOrig:p.projOrig||"",projNew:p.projNew||"",attendOrig:p.attendOrig||"",attendNew:p.attendNew||"",
    eduGroup:p.eduGroup||null,
    reason:"",currentWork:"",newWork:"",opinions:"",
    salaryEdits:defaultEdits(p)};
}
function defaultEdits(p){
  const e={};
  p.salary.forEach(([name,amt])=>{e[name]={orig:String(amt),newRaw:(p.presetNew[name]!=null?p.presetNew[name]:"")};});
  return e;
}
function buildModel(s){
  const person=PEOPLE.find(p=>p.id===s.personId)||{id:"",name:"（尚未匯入）",birth:"",hire:"",dept:"",title:"",grade:"",education:[],salary:[]};
  const items=person.salary.map(([name])=>({name:name,orig:(s.salaryEdits[name]||{}).orig,newRaw:(s.salaryEdits[name]||{}).newRaw}));
  const totals=computeTotals(items);
  const eduGroup=(s.eduGroup!=null&&s.eduGroup!=="")?Number(s.eduGroup):defaultEduGroup(person);
  return {person:person,edu:selectedEducation(person,eduGroup),eduGroup:eduGroup,age:ageAt(person.birth,s.transferDate),
    salaryStartDate:s.salaryStartDate||s.transferDate,signDate:s.signDate||"",
    projOrig:s.projOrig||"",projNew:s.projNew||"",attendOrig:s.attendOrig||"",attendNew:s.attendNew||"",
    extraRows:buildExtraRows(s,person),
    transferDate:s.transferDate,project:s.project,origCompany:s.origCompany,origDept:s.origDept,
    newCompany:s.newCompany,newDept:s.newDept,newTitle:s.newTitle,newGrade:s.newGrade,
    partyA:resolvePartyA(s),applyCompany:resolveDocCompany(s.manualApply,s.origCompany),
    transferCompany:resolveDocCompany(s.manualTransfer,s.origCompany),
    reason:s.reason,currentWork:s.currentWork,newWork:s.newWork,opinions:s.opinions,totals:totals};
}
/* ---------- DOCX (ZIP store + CRC32 + document.xml) ---------- */
function esc(t){return String(t==null?"":t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function wp(text,opts){
  opts=opts||{};
  const jc=opts.center?'<w:jc w:val="center"/>':"";
  const sz=opts.size?'<w:sz w:val="'+opts.size+'"/>':"";
  const b=opts.bold?"<w:b/>":"";
  const lines=String(text==null?"":text).split("\n");
  const runs=lines.map((ln,i)=>(i?'<w:r><w:br/></w:r>':"")+'<w:r><w:rPr>'+b+sz+'</w:rPr><w:t xml:space="preserve">'+esc(ln)+"</w:t></w:r>").join("");
  return "<w:p><w:pPr>"+jc+"</w:pPr>"+runs+"</w:p>";
}
function wtable(rows){
  const trs=rows.map(r=>"<w:tr>"+r.map(c=>{
    const cell=(c&&typeof c==="object")?c:{t:c};
    const shd=cell.head?'<w:shd w:fill="EEF5F7"/>':"";
    return '<w:tc><w:tcPr>'+shd+'<w:tcBorders><w:top w:val="single" w:sz="4" w:color="B9C6CC"/><w:left w:val="single" w:sz="4" w:color="B9C6CC"/><w:bottom w:val="single" w:sz="4" w:color="B9C6CC"/><w:right w:val="single" w:sz="4" w:color="B9C6CC"/></w:tcBorders></w:tcPr>'+wp(cell.t,{bold:!!cell.head})+"</w:tc>";
  }).join("")+"</w:tr>").join("");
  return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>'+trs+"</w:tbl>";
}
function salaryRowsXml(m){
  const rows=[[{t:"薪資項目",head:1},{t:"原金額",head:1},{t:"新金額",head:1}]];
  m.totals.included.forEach(r=>rows.push([r.name,fmt(r.orig),fmt(r.nw)]));
  rows.push([{t:"合計",head:1},{t:fmt(m.totals.origTotal),head:1},{t:fmt(m.totals.newTotal),head:1}]);
  m.totals.extras.forEach(r=>rows.push([r.name+"（另計）",fmt(r.orig),fmt(r.nw)]));
  (m.extraRows||[]).forEach(r=>rows.push([r.name,extraAmountText(r.orig),extraAmountText(r.nw)]));
  return rows;
}
function docHeadXml(company,code,extra){
  return wp("【Logo 文字佔位："+(company||"（未選公司）")+"】　檔案編號："+code+(extra?"　"+extra:""),{size:18});
}
function blankOr(text){return text&&text.trim()?text:"\n\n";}
function buildDocumentXml(m){
  const p=m.person;
  const edu=m.edu?(m.edu.level+"／"+m.edu.school+"／"+m.edu.dept):"";
  const personRows=[
    [{t:"姓名",head:1},p.name,{t:"員工編號",head:1},p.id],
    [{t:"出生日期",head:1},p.birth,{t:"年齡（調任日）",head:1},m.age==null?"":String(m.age)+" 歲"],
    [{t:"最高學歷",head:1},edu,{t:"到職日期",head:1},p.hire],
    [{t:"原部門／職稱",head:1},m.origDept+"／"+p.title,{t:"原職等職級",head:1},p.grade],
    [{t:"新部門／職稱",head:1},m.newDept+"／"+m.newTitle,{t:"調整後職等職級",head:1},m.newGrade],
    [{t:"原公司別",head:1},m.origCompany||"",{t:"新公司別",head:1},m.newCompany||"（未換公司）"],
    [{t:"調任日期",head:1},m.transferDate,{t:"調任專案",head:1},m.project||""]
  ];
  const apply=docHeadXml(m.applyCompany,"CS-2803","版本 1")
    +wp("調任申請單",{center:1,bold:1,size:32})
    +wtable(personRows)
    +wp("調任理由："+blankOr(m.reason))
    +wp("現職主要工作："+blankOr(m.currentWork))
    +wp("調任後主要工作："+blankOr(m.newWork))
    +wp("會辦意見："+blankOr(m.opinions))
    +wtable([[{t:"申請人簽名",head:1},{t:"部門主管簽名",head:1},{t:"專案經理簽名",head:1},{t:"人資簽名",head:1}],["\n\n","\n\n","\n\n","\n\n"]]);
  const transfer=docHeadXml(m.transferCompany,"H4-09-018","機密・版本 1")
    +wp("調任單",{center:1,bold:1,size:32})
    +wtable(personRows)
    +wp("薪資項目（全帶）",{bold:1})
    +wtable(salaryRowsXml(m))
    +wp("合計差額："+fmt(m.totals.diff)+" 元（新合計－原合計）")
    +wtable([[{t:"核准簽名",head:1},{t:"人資簽名",head:1},{t:"員工簽名",head:1}],["\n\n","\n\n","\n\n"]]);
  function consent(copyLabel){
    return docHeadXml(m.partyA,"H4-09-030","機密・版本 2・"+copyLabel)
      +wp("敘薪同意書",{center:1,bold:1,size:32})
      +wp("甲方："+(m.partyA||"（未選公司）")+"（公司全名待正式範本確認）")
      +wp("乙方："+p.name+"（員工編號 "+p.id+"）")
      +wp("雙方同意自 "+m.transferDate+" 起，乙方職稱為「"+m.newTitle+"」、職等職級為「"+m.newGrade+"」，薪資項目如下：")
      +wtable(salaryRowsXml(m))
      +wp("合計差額："+fmt(m.totals.diff)+" 元。本同意書一式兩份，雙方各執一份。")
      +wtable([[{t:"甲方簽章",head:1},{t:"乙方簽名",head:1}],["\n\n","\n\n"]]);
  }
  const pageBreak='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const body=[apply,transfer,consent("第一份"),consent("第二份")].join(pageBreak);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    +'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    +body
    +'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:bottom="1134" w:left="1134" w:right="1134"/></w:sectPr>'
    +"</w:body></w:document>";
}
const CRC_TABLE=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=CRC_TABLE[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function zipStore(files){
  const enc=new TextEncoder();const chunks=[];const central=[];let offset=0;
  files.forEach(f=>{
    const name=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data,crc=crc32(data);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);
    lh.setUint16(8,0,true);lh.setUint32(14,crc,true);
    lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,name.length,true);
    chunks.push(new Uint8Array(lh.buffer),name,data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);
    ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint32(16,crc,true);
    ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,name.length,true);
    ch.setUint32(42,offset,true);
    central.push(new Uint8Array(ch.buffer),name);
    offset+=30+name.length+data.length;
  });
  const centralSize=central.reduce((s,c)=>s+c.length,0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
  end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
  const all=chunks.concat(central,[new Uint8Array(end.buffer)]);
  const total=all.reduce((s,c)=>s+c.length,0);const out=new Uint8Array(total);let pos=0;
  all.forEach(c=>{out.set(c,pos);pos+=c.length;});
  return out;
}
function buildDocxBytes(m){
  return zipStore([
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:"word/document.xml",data:buildDocumentXml(m)}
  ]);
}

/* ---------- v2 批次邏輯 ---------- */
function defaultBatchState(){
  return {selected:PEOPLE.filter(p=>p.matched).map(p=>p.id),search:"",
    transferDate:"",project:"",
    origCompany:"程曦",newCompany:"",origDept:"",newDept:"",
    manualPartyA:null,manualDoc:null,salaryRule:"none",salaryValue:"",overrides:{},
    salaryStartDate:"",signDate:"",projOrig:"",projNew:"",attendOrig:"",attendNew:""};
}
function ruleNewSalary(orig,rule,value){
  const v=parseAmount(value);
  if(rule==="add")return String(orig+v);
  if(rule==="percent")return String(Math.round(orig*(1+v/100)));
  return "";
}
function buildBatchModels(bs){
  return bs.selected.map(id=>{
    const person=PEOPLE.find(p=>p.id===id);
    const ov=bs.overrides[id]||{};
    const edits={};
    person.salary.forEach(([name,amt])=>{
      let newRaw="";
      if(ov.salary&&ov.salary[name]!=null&&ov.salary[name]!=="")newRaw=ov.salary[name];
      else if(name==="薪資")newRaw=ruleNewSalary(amt,bs.salaryRule,bs.salaryValue);
      edits[name]={orig:String(amt),newRaw:newRaw};
    });
    /* v8 優先序:微調 > 共同設定 > 名冊匯入(AF-AM) > 預設(甲方=新公司別、起薪日=調任日期) */
    const pick=(ovVal,commonVal,impVal)=>(ovVal!=null&&ovVal!=="")?ovVal:(commonVal?commonVal:(impVal||""));
    const partyA=ov.partyA?normalizePartyA(ov.partyA)
      :(bs.manualPartyA!=null?bs.manualPartyA
      :(person.designatedPartyA?normalizePartyA(person.designatedPartyA)
      :resolvePartyA({manualPartyA:null,newCompany:bs.newCompany,origCompany:bs.origCompany})));
    const docCompany=resolveDocCompany(bs.manualDoc,bs.origCompany);
    const m=buildModel({personId:id,transferDate:bs.transferDate,project:bs.project,
      origCompany:bs.origCompany,origDept:bs.origDept||person.dept,
      newCompany:bs.newCompany,newDept:bs.newDept,
      newTitle:ov.newTitle||person.title,newGrade:ov.newGrade||person.grade,
      manualPartyA:partyA,manualApply:docCompany,manualTransfer:docCompany,
      reason:ov.reason||"",currentWork:ov.currentWork||"",newWork:ov.newWork||"",opinions:ov.opinions||"",
      salaryStartDate:pick(ov.salaryStartDate,bs.salaryStartDate,person.salaryStartDate),
      signDate:pick(ov.signDate,bs.signDate,person.signDate),
      projOrig:pick(ov.projOrig,bs.projOrig,person.projOrig),
      projNew:pick(ov.projNew,bs.projNew,person.projNew),
      attendOrig:pick(ov.attendOrig,bs.attendOrig,person.attendOrig),
      attendNew:pick(ov.attendNew,bs.attendNew,person.attendNew),
      eduGroup:ov.eduGroup!=null?ov.eduGroup:(person.eduGroup||null),
      salaryEdits:edits});
    const errors=[];
    if(!person.matched)errors.push(person.unmatchedReason||"未配對");
    if(!bs.transferDate)errors.push("調任日期未填");
    if(!bs.origCompany)errors.push("原公司別未填");
    if(!partyA)errors.push("甲方未定");
    if(partyA&&["錦華","程曦集團"].includes(partyA))errors.push("甲方「"+partyA+"」尚無敘薪範本，請改選甲方");
    Object.keys(edits).forEach(n=>{const r=edits[n].newRaw;
      if(r!==""&&!/^-?\d+(\.\d+)?$/.test(String(r).replace(/[,\s]/g,"")))errors.push(n+"新金額不是數字");});
    m.errors=errors;m.edited=Object.keys(ov).length>0;
    m.fileName="調任單Plus_"+person.name+"_"+person.id+"_"+(bs.transferDate||"未填日期")+".docx";
    return m;
  });
}
function csvCell(v){const t=String(v==null?"":v);return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;}
function buildCheckCsv(models){
  const head=["員工編號","姓名","原合計","新合計","差額","指定甲方","調任日期","指定起薪日","簽署日期","原專案津貼","新專案津貼","原全勤獎金","新全勤獎金","學歷組別","檔名","狀態"];
  const lines=[head.join(",")].concat(models.map(m=>[
    m.person.id,m.person.name,m.totals.origTotal,m.totals.newTotal,m.totals.diff,
    m.partyA,m.transferDate,m.salaryStartDate,m.signDate,m.projOrig,m.projNew,m.attendOrig,m.attendNew,m.eduGroup,
    m.fileName,m.errors.length?("異常："+m.errors.join("；")):"可產出"
  ].map(csvCell).join(",")));
  return "\uFEFF"+lines.join("\r\n")+"\r\n";
}
function buildBatchZip(models){
  const files=models.map(m=>({name:m.fileName,data:buildDocxBytes(m)}));
  files.push({name:"產出核對.csv",data:buildCheckCsv(models)});
  return {bytes:zipStore(files),fileCount:files.length};
}

/* ---------- v4 Excel 匯入（本機解析，無外部函式庫） ---------- */
function parseCsv(text){
  text=String(text).replace(/^\uFEFF/,"");
  const rows=[];let row=[],cell="",inQ=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(inQ){
      if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else inQ=false;}
      else cell+=ch;
    }else if(ch==='"')inQ=true;
    else if(ch===","){row.push(cell);cell="";}
    else if(ch==="\n"||ch==="\r"){
      if(ch==="\r"&&text[i+1]==="\n")i++;
      row.push(cell);cell="";rows.push(row);row=[];
    }else cell+=ch;
  }
  if(cell!==""||row.length){row.push(cell);rows.push(row);}
  return rows.filter(r=>r.some(c=>String(c).trim()!==""));
}
function normHeader(h){return String(h==null?"":h).replace(/[\s　]/g,"").trim();}
function headerIndex(headers,aliases){
  const norm=headers.map(normHeader);
  for(const a of aliases){const i=norm.indexOf(normHeader(a));if(i>=0)return i;}
  return -1;
}
function excelSerialToDate(n){
  const d=new Date(Date.UTC(1899,11,30)+Math.round(n)*86400000);
  return d.toISOString().slice(0,10);
}
function normalizeDateCell(v){
  if(v==null||v==="")return "";
  if(typeof v==="number"||/^\d+(\.\d+)?$/.test(String(v).trim())){
    const n=Number(v);
    if(n>20000&&n<80000)return excelSerialToDate(n);
  }
  const t=String(v).trim().replace(/\//g,"-");
  const m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(m)return m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
  return t;
}
function cellText(v){return v==null?"":String(v).trim();}
function parseRosterRows(rows){
  if(!rows||rows.length<2)throw new Error("調任名冊沒有資料列，請確認檔案內容。");
  const head=rows[0];
  const idx={
    id:headerIndex(head,["員工編號","員工代號","編號","代號"]),
    name:headerIndex(head,["員工姓名","姓名"]),
    birth:headerIndex(head,["出生日期","生日","出生"]),
    hire:headerIndex(head,["到職日期","到職日","入職日期"]),
    dept:headerIndex(head,["部門名稱","部門","原部門"]),
    title:headerIndex(head,["職稱名稱","職稱"]),
    gradeCode:headerIndex(head,["職等代號","職等"]),
    levelCode:headerIndex(head,["職級代號","職級"]),
    eduLevel:headerIndex(head,["最高學歷名稱","最高學歷","教育程度","最高學歷名稱(教育程度)","最高學歷名稱（教育程度）"]),
    designatedPartyA:headerIndex(head,["指定甲方"]),
    salaryStartDate:headerIndex(head,["指定起薪日","起薪日","核定起薪日"]),
    signDate:headerIndex(head,["簽署日期"]),
    projOrig:headerIndex(head,["原專案津貼"]),
    projNew:headerIndex(head,["新專案津貼"]),
    attendOrig:headerIndex(head,["原全勤獎金"]),
    attendNew:headerIndex(head,["新全勤獎金"]),
    eduGroup:headerIndex(head,["學歷組別"])
  };
  const missing=[];
  if(idx.name<0)missing.push("員工姓名");
  if(missing.length)throw new Error("調任名冊缺少欄位："+missing.join("、")+"。請補上後再匯入。");
  const schools=[1,2,3].map(i=>({
    school:headerIndex(head,["學校名稱"+i,"學校名稱_"+i,"學校"+i,"學校_"+i]),
    dept:headerIndex(head,["科系名稱"+i,"科系名稱_"+i,"科系"+i,"科系_"+i])
  }));
  const list=[];
  rows.slice(1).forEach(r=>{
    const id=idx.id>=0?cellText(r[idx.id]):"",name=cellText(r[idx.name]);
    if(!id&&!name)return;
    if(!name)throw new Error("調任名冊有一列缺員工姓名，請補上後再匯入。");
    const edu=[];
    schools.forEach((s,i)=>{
      const school=s.school>=0?cellText(r[s.school]):"";
      const dept=s.dept>=0?cellText(r[s.dept]):"";
      if(school||dept)edu.push({group:i+1,level:"",school:school,dept:dept});
    });
    const eduLevel=idx.eduLevel>=0?cellText(r[idx.eduLevel]):"";
    if(edu.length&&eduLevel)edu[edu.length-1].level=eduLevel;
    else if(eduLevel)edu.push({group:1,level:eduLevel,school:"",dept:""});
    const eduGroupRaw=idx.eduGroup>=0?Number(cellText(r[idx.eduGroup])):NaN;
    const gradeCode=idx.gradeCode>=0?cellText(r[idx.gradeCode]):"";
    const levelCode=idx.levelCode>=0?cellText(r[idx.levelCode]):"";
    list.push({id:id,name:name,
      birth:idx.birth>=0?normalizeDateCell(r[idx.birth]):"",
      hire:idx.hire>=0?normalizeDateCell(r[idx.hire]):"",
      dept:idx.dept>=0?cellText(r[idx.dept]):"",
      title:idx.title>=0?cellText(r[idx.title]):"",
      grade:[gradeCode,levelCode].filter(Boolean).join(" "),
      gradeCode:[gradeCode,levelCode].filter(Boolean).join(" "),
      education:edu,eduLevel:eduLevel,
      designatedPartyA:idx.designatedPartyA>=0?cellText(r[idx.designatedPartyA]):"",
      salaryStartDate:idx.salaryStartDate>=0?normalizeDateCell(r[idx.salaryStartDate]):"",
      signDate:idx.signDate>=0?normalizeDateCell(r[idx.signDate]):"",
      projOrig:idx.projOrig>=0?cellText(r[idx.projOrig]):"",
      projNew:idx.projNew>=0?cellText(r[idx.projNew]):"",
      attendOrig:idx.attendOrig>=0?cellText(r[idx.attendOrig]):"",
      attendNew:idx.attendNew>=0?cellText(r[idx.attendNew]):"",
      eduGroup:(eduGroupRaw>=1&&eduGroupRaw<=3)?eduGroupRaw:null});
  });
  if(!list.length)throw new Error("調任名冊沒有讀到任何人員，請確認檔案內容。");
  return list;
}
function parseSalaryRows(rows){
  if(!rows||rows.length<2)throw new Error("薪資來源沒有資料列，請確認檔案內容。");
  const head=rows[0];
  const idx={
    dept:headerIndex(head,["部門名稱","部門"]),
    id:headerIndex(head,["員工代號","員工編號"]),
    name:headerIndex(head,["員工姓名","姓名"]),
    gradeName:headerIndex(head,["職等別名稱","職等名稱"]),
    levelName:headerIndex(head,["職級別名稱","職級名稱"]),
    titleName:headerIndex(head,["職稱別名稱","職稱名稱"])
  };
  const labels={dept:"部門名稱",id:"員工代號",name:"員工姓名",gradeName:"職等別名稱",levelName:"職級別名稱",titleName:"職稱別名稱"};
  const missing=Object.keys(idx).filter(k=>idx[k]<0).map(k=>labels[k]);
  if(missing.length)throw new Error("薪資來源缺少欄位："+missing.join("、")+"。前六欄要是部門名稱、員工代號、員工姓名、職等別名稱、職級別名稱、職稱別名稱。");
  const fixed=new Set(Object.values(idx));
  const itemCols=[];
  head.forEach((h,i)=>{const n=cellText(h);if(n&&!fixed.has(i))itemCols.push({i:i,name:n});});
  if(!itemCols.length)throw new Error("薪資來源前六欄之後沒有薪資項目欄位，請確認檔案內容。");
  const list=[];const seen=new Set();
  rows.slice(1).forEach(r=>{
    const id=cellText(r[idx.id]);
    if(!id&&!cellText(r[idx.name]))return;
    if(!id)throw new Error("薪資來源有一列缺員工代號，請補上後再匯入。");
    if(seen.has(id))throw new Error("薪資來源員工代號重複："+id+"，請修正後再匯入。");
    seen.add(id);
    list.push({id:id,name:cellText(r[idx.name]),dept:cellText(r[idx.dept]),
      grade:[cellText(r[idx.gradeName]),cellText(r[idx.levelName])].filter(Boolean).join(" "),
      title:cellText(r[idx.titleName]),
      salary:itemCols.map(c=>[c.name,parseAmount(r[c.i])])});
  });
  if(!list.length)throw new Error("薪資來源沒有讀到任何人員，請確認檔案內容。");
  return list;
}
function mergeImported(roster,salary){
  const salById={};salary.forEach(x=>salById[x.id]=x);
  const countBy=(list,key)=>{const m={};list.forEach(x=>{const k=key(x);if(k)m[k]=(m[k]||0)+1;});return m;};
  const rosterNameCount=countBy(roster,r=>r.name);
  const salaryNameCount=countBy(salary,x=>x.name);
  const salByName={};salary.forEach(x=>{if(x.name&&salaryNameCount[x.name]===1)salByName[x.name]=x;});
  const consumed=new Set();
  let idMode=0,nameMode=0;
  const people=roster.map((r,i)=>{
    let sal=null,reason="";
    if(r.id){
      idMode++;
      sal=salById[r.id]||null;
      if(!sal)reason="薪資來源找不到員工編號 "+r.id+"（名冊與薪資未配對）";
    }else{
      nameMode++;
      if(rosterNameCount[r.name]>1||salaryNameCount[r.name]>1)
        reason="姓名重複，無法用姓名配對，請補員工編號";
      else{
        sal=salByName[r.name]||null;
        if(!sal)reason="薪資來源找不到姓名 "+r.name+"（名冊與薪資未配對）";
      }
    }
    if(!sal)return Object.assign({},r,{id:r.id||("name:"+r.name+"#"+i),salary:[],presetNew:{},
      matched:false,unmatchedReason:reason,eduMulti:(r.education||[]).length>1});
    consumed.add(sal);
    return {id:sal.id,name:r.name||sal.name,birth:r.birth,hire:r.hire,
      dept:r.dept||sal.dept,title:r.title||sal.title,
      grade:sal.grade||r.grade,gradeCode:r.gradeCode||r.grade||"",
      education:r.education,eduLevel:r.eduLevel,salary:sal.salary,presetNew:{},matched:true,
      designatedPartyA:r.designatedPartyA||"",salaryStartDate:r.salaryStartDate||"",signDate:r.signDate||"",
      projOrig:r.projOrig||"",projNew:r.projNew||"",attendOrig:r.attendOrig||"",attendNew:r.attendNew||"",
      eduGroup:r.eduGroup||null,
      eduMulti:(r.education||[]).length>1};
  });
  const salaryOnly=salary.filter(x=>!consumed.has(x)).map(x=>({id:x.id,name:x.name}));
  const pairMode=idMode&&nameMode?"員工編號／姓名配對":(nameMode?"姓名配對":"員工編號配對");
  return {people:people,salaryOnly:salaryOnly,pairMode:pairMode,
    matchedCount:people.filter(x=>x.matched).length};
}
/* xlsx 讀取：ZIP 目錄解析＋sheet XML */
function parseZipEntries(bytes){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let eocd=-1;
  for(let i=bytes.length-22;i>=0;i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}}
  if(eocd<0)throw new Error("檔案格式不對，讀不到 Excel 內容。請確認是 .xlsx 檔。");
  const count=dv.getUint16(eocd+10,true);
  let off=dv.getUint32(eocd+16,true);
  const dec=new TextDecoder();const entries={};
  for(let n=0;n<count;n++){
    if(dv.getUint32(off,true)!==0x02014b50)break;
    const method=dv.getUint16(off+10,true);
    const compSize=dv.getUint32(off+20,true);
    const nameLen=dv.getUint16(off+28,true);
    const extraLen=dv.getUint16(off+30,true);
    const commentLen=dv.getUint16(off+32,true);
    const localOff=dv.getUint32(off+42,true);
    const name=dec.decode(bytes.subarray(off+46,off+46+nameLen));
    const lNameLen=dv.getUint16(localOff+26,true);
    const lExtraLen=dv.getUint16(localOff+28,true);
    const dataStart=localOff+30+lNameLen+lExtraLen;
    entries[name]={method:method,data:bytes.subarray(dataStart,dataStart+compSize)};
    off+=46+nameLen+extraLen+commentLen;
  }
  return entries;
}
async function inflateEntry(entry){
  if(entry.method===0)return entry.data;
  if(entry.method!==8)throw new Error("Excel 壓縮方式不支援，請另存新檔後再匯入。");
  if(typeof DecompressionStream==="undefined")throw new Error("這個瀏覽器不支援解壓 Excel，請改用 Chrome／Safari 最新版，或另存 .csv 匯入。");
  const stream=new Blob([entry.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function xmlDecode(t){
  return String(t).replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"')
    .replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(Number(n))).replace(/&amp;/g,"&");
}
function parseSharedStrings(xml){
  const out=[];const siRe=/<si>([\s\S]*?)<\/si>/g;let m;
  while((m=siRe.exec(xml))){
    const parts=[];const tRe=/<t[^>]*>([\s\S]*?)<\/t>/g;let tm;
    while((tm=tRe.exec(m[1])))parts.push(xmlDecode(tm[1]));
    out.push(parts.join(""));
  }
  return out;
}
function colLettersToIndex(letters){
  let n=0;for(const ch of letters)n=n*26+(ch.charCodeAt(0)-64);
  return n-1;
}
function parseSheetXml(xml,shared){
  shared=shared||[];
  const rows=[];const rowRe=/<row[^>]*>([\s\S]*?)<\/row>/g;let rm;
  while((rm=rowRe.exec(xml))){
    const cells=[];const cellRe=/<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;let cm;
    while((cm=cellRe.exec(rm[1]))){
      const attrs=cm[1],inner=cm[2]||"";
      const ref=(attrs.match(/\br="([A-Z]+)\d+"/)||[])[1];
      const type=(attrs.match(/\bt="([^"]+)"/)||[])[1]||"";
      let val="";
      if(type==="inlineStr"){
        const parts=[];const tRe=/<t[^>]*>([\s\S]*?)<\/t>/g;let tm;
        while((tm=tRe.exec(inner)))parts.push(xmlDecode(tm[1]));
        val=parts.join("");
      }else{
        const vm=inner.match(/<v>([\s\S]*?)<\/v>/);
        if(vm){
          if(type==="s")val=shared[Number(vm[1])]!=null?shared[Number(vm[1])]:"";
          else if(type==="str"||type==="e")val=xmlDecode(vm[1]);
          else val=Number(vm[1]);
        }
      }
      const idx=ref?colLettersToIndex(ref):cells.length;
      cells[idx]=val;
    }
    for(let i=0;i<cells.length;i++)if(cells[i]==null)cells[i]="";
    rows.push(cells);
  }
  return rows.filter(r=>r.some(c=>String(c).trim()!==""));
}
async function readXlsxRows(bytes){
  const entries=parseZipEntries(bytes);
  const dec=new TextDecoder();
  let shared=[];
  if(entries["xl/sharedStrings.xml"])
    shared=parseSharedStrings(dec.decode(await inflateEntry(entries["xl/sharedStrings.xml"])));
  const sheetName=entries["xl/worksheets/sheet1.xml"]?"xl/worksheets/sheet1.xml":
    Object.keys(entries).filter(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort()[0];
  if(!sheetName)throw new Error("Excel 裡找不到工作表，請確認檔案內容。");
  return parseSheetXml(dec.decode(await inflateEntry(entries[sheetName])),shared);
}
/* xls(BIFF8)本機解析:OLE2 容器+SST/LABELSST/NUMBER/RK/MULRK/LABEL,不引外部庫 */
function readXlsRows(bytes){
  const sig=[0xD0,0xCF,0x11,0xE0,0xA1,0xB1,0x1A,0xE1];
  if(bytes.length<512||sig.some((b,i)=>bytes[i]!==b))
    throw new Error("檔案格式不對，讀不到舊版 .xls 內容。請確認檔案沒壞，或另存 .xlsx 再匯入。");
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=o=>dv.getUint16(o,true),u32=o=>dv.getUint32(o,true);
  const sectorSize=1<<u16(30),miniSize=1<<u16(32),cutoff=u32(56);
  const sectorOff=id=>512+id*sectorSize;
  const fatSectors=[];
  for(let i=0;i<109;i++){const id=u32(76+i*4);if(id<0xFFFFFFFA)fatSectors.push(id);}
  let difat=u32(68),guard=0;
  while(difat<0xFFFFFFFA&&guard++<1000){
    const off=sectorOff(difat),per=sectorSize/4-1;
    for(let i=0;i<per;i++){const id=u32(off+i*4);if(id<0xFFFFFFFA)fatSectors.push(id);}
    difat=u32(off+per*4);
  }
  const fat=[];
  fatSectors.forEach(id=>{const off=sectorOff(id);
    for(let i=0;i<sectorSize/4;i++)fat.push(u32(off+i*4));});
  function chain(start,table,size){
    const parts=[];let id=start,g=0;
    while(id<0xFFFFFFFA&&g++<100000){
      const off=table===fat?sectorOff(id):id*miniSize;
      parts.push(table===fat?bytes.subarray(off,off+sectorSize):miniStream.subarray(off,off+miniSize));
      id=table[id];
    }
    const total=parts.reduce((a,x)=>a+x.length,0);
    const out=new Uint8Array(total);let pos=0;
    parts.forEach(x=>{out.set(x,pos);pos+=x.length;});
    return size!=null?out.subarray(0,size):out;
  }
  const dirBytes=chain(u32(48),fat);
  const ddv=new DataView(dirBytes.buffer,dirBytes.byteOffset,dirBytes.byteLength);
  let root=null,workbook=null;
  for(let o=0;o+128<=dirBytes.length;o+=128){
    const nameLen=ddv.getUint16(o+64,true);
    if(nameLen<2)continue;
    let name="";
    for(let i=0;i<nameLen-2;i+=2)name+=String.fromCharCode(ddv.getUint16(o+i,true));
    const type=dirBytes[o+66];
    const entry={name:name,type:type,start:ddv.getUint32(o+116,true),size:ddv.getUint32(o+120,true)};
    if(type===5)root=entry;
    if(type===2&&/^(Workbook|Book)$/i.test(name))workbook=entry;
  }
  if(!workbook)throw new Error("舊版 .xls 裡找不到工作表內容，請另存 .xlsx 再匯入。");
  let miniStream=new Uint8Array(0),miniFat=[];
  if(root&&root.size>0){
    miniStream=chain(root.start,fat,root.size);
    const mfBytes=chain(u32(60),fat);
    const mdv=new DataView(mfBytes.buffer,mfBytes.byteOffset,mfBytes.byteLength);
    for(let i=0;i+4<=mfBytes.length;i+=4)miniFat.push(mdv.getUint32(i,true));
  }
  const wb=(workbook.size<cutoff&&miniFat.length)
    ?chain(workbook.start,miniFat,workbook.size)
    :chain(workbook.start,fat,workbook.size);
  const wdv=new DataView(wb.buffer,wb.byteOffset,wb.byteLength);
  const sheets=[];let sstSegs=null;
  for(let o=0;o+4<=wb.length;){
    const id=wdv.getUint16(o,true),len=wdv.getUint16(o+2,true),data=o+4;
    if(id===0x0085&&len>=8)sheets.push({offset:wdv.getUint32(data,true),type:wb[data+5]});
    else if(id===0x00FC){sstSegs=[wb.subarray(data,data+len)];}
    else if(id===0x003C&&sstSegs)sstSegs.push(wb.subarray(data,data+len));
    else if(id===0x000A&&sheets.length)break;
    o=data+len;
  }
  const sst=[];
  if(sstSegs){
    let si=0,pos=0;
    const seg=()=>sstSegs[si];
    function readByte(){
      while(si<sstSegs.length&&pos>=seg().length){si++;pos=0;}
      return si<sstSegs.length?seg()[pos++]:0;
    }
    function readU16(){const a=readByte(),b=readByte();return a|(b<<8);}
    function readU32(){return (readU16()|(readU16()<<16))>>>0;}
    function skip(n){for(let i=0;i<n;i++)readByte();}
    function readChars(cch,is16){
      let out="",left=cch;
      while(left>0){
        if(si>=sstSegs.length)break;
        if(pos>=seg().length){si++;pos=0;if(si>=sstSegs.length)break;is16=(readByte()&1)===1;continue;}
        const avail=seg().length-pos;
        const take=Math.min(left,is16?Math.floor(avail/2):avail);
        if(take<=0){si++;pos=0;if(si<sstSegs.length)is16=(readByte()&1)===1;continue;}
        for(let i=0;i<take;i++){
          if(is16){out+=String.fromCharCode(seg()[pos]|(seg()[pos+1]<<8));pos+=2;}
          else{out+=String.fromCharCode(seg()[pos]);pos+=1;}
        }
        left-=take;
      }
      return out;
    }
    readU32();const unique=readU32();
    for(let i=0;i<unique;i++){
      const cch=readU16(),flags=readByte();
      const cRun=(flags&0x08)?readU16():0;
      const cbExt=(flags&0x04)?readU32():0;
      sst.push(readChars(cch,(flags&1)===1));
      skip(cRun*4+cbExt);
    }
  }
  const sheet=sheets.find(x=>x.type===0)||sheets[0];
  if(!sheet)throw new Error("舊版 .xls 裡找不到工作表，請另存 .xlsx 再匯入。");
  function rkValue(rk){
    let v;
    if(rk&2)v=(rk|0)>>2;
    else{
      const buf=new ArrayBuffer(8),bd=new DataView(buf);
      bd.setUint32(4,(rk&~3)>>>0,false);v=bd.getFloat64(0,false);
    }
    return (rk&1)?v/100:v;
  }
  function labelText(data,len){
    const cch=wdv.getUint16(data+6,true),flags=wb[data+8];
    let out="",pos=data+9;
    for(let i=0;i<cch&&pos<len;i++){
      if(flags&1){out+=String.fromCharCode(wdv.getUint16(pos,true));pos+=2;}
      else{out+=String.fromCharCode(wb[pos]);pos+=1;}
    }
    return out;
  }
  const rowsMap={};
  function setCell(r,c,v){
    if(!rowsMap[r])rowsMap[r]=[];
    rowsMap[r][c]=v;
  }
  let pendingFormula=null;
  for(let o=sheet.offset;o+4<=wb.length;){
    const id=wdv.getUint16(o,true),len=wdv.getUint16(o+2,true),data=o+4;
    if(id===0x000A)break;
    if(len>=6&&(id===0x00FD||id===0x0203||id===0x027E||id===0x0204||id===0x00D6||id===0x0006)){
      const r=wdv.getUint16(data,true),c=wdv.getUint16(data+2,true);
      if(id===0x00FD)setCell(r,c,sst[wdv.getUint32(data+6,true)]||"");
      else if(id===0x0203)setCell(r,c,wdv.getFloat64(data+6,true));
      else if(id===0x027E)setCell(r,c,rkValue(wdv.getUint32(data+6,true)));
      else if(id===0x0204||id===0x00D6)setCell(r,c,labelText(data,data+len));
      else if(id===0x0006){
        if(wb[data+12]===0xFF&&wb[data+13]===0xFF)pendingFormula={r:r,c:c};
        else setCell(r,c,wdv.getFloat64(data+6,true));
      }
    }else if(id===0x00BD&&len>=6){
      const r=wdv.getUint16(data,true),c0=wdv.getUint16(data+2,true);
      const c1=wdv.getUint16(data+len-2,true);
      for(let c=c0;c<=c1;c++){
        const off=data+4+(c-c0)*6;
        if(off+6<=data+len-2)setCell(r,c,rkValue(wdv.getUint32(off+2,true)));
      }
    }else if(id===0x0207&&pendingFormula){
      setCell(pendingFormula.r,pendingFormula.c,labelText(data-6,data+len));
      pendingFormula=null;
    }
    o=data+len;
  }
  const maxRow=Math.max(-1,...Object.keys(rowsMap).map(Number));
  const rows=[];
  for(let r=0;r<=maxRow;r++){
    const cells=rowsMap[r]||[];
    for(let i=0;i<cells.length;i++)if(cells[i]==null)cells[i]="";
    rows.push(cells);
  }
  return rows.filter(r=>r.some(c=>String(c).trim()!==""));
}
/* 範例 xlsx 產生（inlineStr） */
function colIndexToLetters(i){
  let s="";i++;
  while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}
  return s;
}
function buildXlsxBytes(rows){
  const sheetRows=rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((c,ci)=>{
    const ref=colIndexToLetters(ci)+(ri+1);
    if(typeof c==="number")return '<c r="'+ref+'"><v>'+c+"</v></c>";
    return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+esc(c)+"</t></is></c>";
  }).join("")+"</row>").join("");
  return zipStore([
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'},
    {name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'},
    {name:"xl/worksheets/sheet1.xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sheetRows+"</sheetData></worksheet>"}
  ]);
}
const SAMPLE_ROSTER_ROWS=[
  ["員工編號","員工姓名","出生日期","到職日期","部門名稱","職稱名稱","職等代號","職級代號","學校名稱1","科系名稱1","學校名稱2","科系名稱2","學校名稱3","科系名稱3","最高學歷名稱"],
  ["EX001","範例小帆","1990-05-12","2018-03-01","行政部","專員","五職等","3級","虛構市立第一高中","普通科","虛構大學","企業管理學系","虛構科技大學","經營管理研究所","碩士"],
  ["EX002","範例海青","1985-11-03","2012-07-16","專案部","專案經理","七職等","2級","虛構高工","資訊科","虛構專科學校","資訊管理科","虛構大學","資訊管理學系","學士"],
  ["EX003","範例山嵐","1996-02-29","2021-09-01","客服部","客服專員","四職等","5級","虛構市立第二高中","普通科","","","虛構大學","外國語文學系","學士"],
  ["EX004","範例長風","1988-08-20","2015-04-01","資訊部","工程師","六職等","1級","虛構高工","電子科","虛構大學","資訊工程學系","","","學士"],
  ["EX005","範例雲帆","1993-01-15","2019-10-01","財務部","會計專員","五職等","2級","虛構市立第一高中","普通科","虛構大學","會計學系","","","學士"]
];
const SAMPLE_SALARY_ROWS=[
  ["部門名稱","員工代號","員工姓名","職等別名稱","職級別名稱","職稱別名稱","薪資","職務加給","伙食費","專業加給（含）","全勤獎金","交通津貼"],
  ["行政部","EX001","範例小帆","五職等","3級","專員",42000,6000,3000,2000,2000,1200],
  ["專案部","EX002","範例海青","七職等","2級","專案經理",68000,12000,3000,5000,2000,1500],
  ["客服部","EX003","範例山嵐","四職等","5級","客服專員",36000,3000,3000,1500,2000,1000],
  ["資訊部","EX004","範例長風","六職等","1級","工程師",58000,8000,3000,3000,2000,1200],
  ["財務部","EX005","範例雲帆","五職等","2級","會計專員",45000,5000,3000,0,2000,1000]
];


/* 貼上批次調整：Excel 複製的 TSV，一列一人
   無表頭：編號或姓名 \t 新薪資 \t 新職稱 \t 職等職級
   有表頭：欄名可為員工編號/員工姓名/新職稱/職等職級/任一薪資項目名 */
function parsePasteAdjust(text,people){
  const lines=String(text||"").split(/\r?\n/).filter(l=>l.trim()!=="");
  if(!lines.length)return {applied:[],errors:["沒有貼上內容"]};
  const byKey={};
  people.forEach(p=>{byKey[p.id]=p;byKey[p.name]=p;});
  let header=null,start=0;
  const first=lines[0].split("\t").map(c=>c.trim());
  if(first.some(c=>["員工編號","員工代號","員工姓名","姓名","新職稱","職等職級","薪資"].includes(c))){
    header=first;start=1;
  }
  const applied=[],errors=[];
  for(let i=start;i<lines.length;i++){
    const cells=lines[i].split("\t").map(c=>c.trim());
    const key=cells[0];
    const person=byKey[key];
    if(!person){errors.push("找不到「"+key+"」");continue;}
    if(!person.matched){errors.push(person.name+"未配對，已略過");continue;}
    const ov={salary:{}};
    if(header){
      header.forEach((h,ci)=>{
        if(ci===0||cells[ci]==null||cells[ci]==="")return;
        if(h==="新職稱")ov.newTitle=cells[ci];
        else if(h==="職等職級")ov.newGrade=cells[ci];
        else if(person.salary.some(([n])=>n===h))ov.salary[h]=cells[ci].replace(/[,\s]/g,"");
      });
    }else{
      if(cells[1])ov.salary["薪資"]=cells[1].replace(/[,\s]/g,"");
      if(cells[2])ov.newTitle=cells[2];
      if(cells[3])ov.newGrade=cells[3];
    }
    if(!Object.keys(ov.salary).length)delete ov.salary;
    applied.push({id:person.id,name:person.name,override:ov});
  }
  return {applied:applied,errors:errors};
}
function applyPasteAdjust(bs,text,people){
  const res=parsePasteAdjust(text,people);
  res.applied.forEach(a=>{
    const cur=bs.overrides[a.id]=bs.overrides[a.id]||{};
    if(a.override.newTitle)cur.newTitle=a.override.newTitle;
    if(a.override.newGrade)cur.newGrade=a.override.newGrade;
    if(a.override.salary){cur.salary=cur.salary||{};Object.assign(cur.salary,a.override.salary);}
    if(!bs.selected.includes(a.id))bs.selected.push(a.id);
  });
  return res;
}

globalThis.__SHANHAI_ATLAS__={PEOPLE,COMPANIES,defaultState,defaultEdits,buildModel,resolvePartyA,resolveDocCompany,computeTotals,highestEducation,ageAt,buildDocxBytes,buildDocumentXml,fmt,defaultBatchState,buildBatchModels,buildBatchZip,buildCheckCsv,ruleNewSalary,zipStore,parseCsv,parseRosterRows,parseSalaryRows,mergeImported,parseZipEntries,parseSheetXml,parseSharedStrings,readXlsxRows,buildXlsxBytes,SAMPLE_ROSTER_ROWS,SAMPLE_SALARY_ROWS,normalizeDateCell,parsePasteAdjust,applyPasteAdjust,normalizePartyA,defaultEduGroup,selectedEducation,extraAmountText,buildExtraRows};



/* ---------- 正式範本（雲端私有表，開關驗證後才取得；不進公開 repo） ---------- */
function atlasFullName(short){
  if(TEMPLATE&&TEMPLATE.companies&&TEMPLATE.companies[short])return TEMPLATE.companies[short].full||short;
  return short||"";
}
function rocDate(ds){
  const m=String(ds||"").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(!m)return ds||"";
  return (Number(m[1])-1911)+"年"+Number(m[2])+"月"+Number(m[3])+"日";
}
function logoXml(short){
  const c=TEMPLATE&&TEMPLATE.companies&&TEMPLATE.companies[short];
  if(!c||!c.logo)return "";
  const cx=1371600, cy=Math.round(cx*(c.logo.h||300)/Math.max(c.logo.w||900,1));
  return '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">'
    +'<wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="1" name="logo"/>'
    +'<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
    +'<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="logo"/><pic:cNvPicPr/></pic:nvPicPr>'
    +'<pic:blipFill><a:blip r:embed="rIdLogo" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
    +'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic>'
    +'</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
}
function docHeadXml(company,code,extra){
  return logoXml(company)+wp(atlasFullName(company)+"　檔案編號："+code+(extra?"　"+extra:""),{size:18});
}
function consentXml(m,copyLabel){
  const p=m.person;
  const prof=(TEMPLATE&&TEMPLATE.profiles&&TEMPLATE.profiles[m.partyA])||{};
  const full=atlasFullName(m.partyA);
  const rows=[[{t:"",head:1},{t:"原任職務、薪資",head:1},{t:"新任職務、薪資",head:1}],
    ["職等職級",p.grade,m.newGrade],["職務",p.title,m.newTitle]];
  m.totals.included.forEach(r=>rows.push([r.name,fmt(r.orig)+" 元",fmt(r.nw)+" 元"]));
  rows.push([{t:"合計金額",head:1},{t:fmt(m.totals.origTotal)+" 元",head:1},{t:fmt(m.totals.newTotal)+" 元",head:1}]);
  m.totals.extras.forEach(r=>rows.push([r.name,fmt(r.orig)+" 元",fmt(r.nw)+" 元"]));
  (m.extraRows||[]).forEach(r=>rows.push([r.name,extraAmountText(r.orig,1),extraAmountText(r.nw,1)]));
  rows.push(["核定起薪日","",rocDate(m.salaryStartDate||m.transferDate)+" 生效"]);
  let notes=(prof.notes||[]).slice();
  const hasProject=m.totals.visible.some(r=>r.name.indexOf("專案津貼")>=0)
    ||(m.extraRows||[]).some(r=>r.name==="專案津貼");
  if(!hasProject)notes=notes.filter(n=>n.indexOf("專案異動")<0);
  const noteXml=notes.map((n,i)=>wp((i===0?"註：":"")+String(i+1)+"."+n)).join("");
  const intro=prof.intro
    ? prof.intro.replace("{姓名}",p.name).replace("{生效日}",rocDate(m.salaryStartDate||m.transferDate))
    : "立同意書人："+full+"（以下簡稱甲方）、"+p.name+"（以下簡稱乙方）。甲乙雙方同意自中華民國 "+rocDate(m.salaryStartDate||m.transferDate)+" 起，乙方月薪資結構如下所示。";
  return docHeadXml(m.partyA,prof.code||"H4-09-030","機密・版本 2・"+copyLabel)
    +wp("敘薪同意書",{center:1,bold:1,size:32})
    +wp(intro)
    +wtable(rows)
    +noteXml
    +wp("此致　"+(prof.to||full))
    +wp("立同意書人：________________（簽章）")
    +wp("身份證字號：________________")
    +wp(m.signDate?"中華民國"+rocDate(m.signDate):"中華民國______年______月______日");
}
function buildDocumentXml(m){
  const p=m.person;
  const edu=m.edu?(m.edu.level+"／"+m.edu.school+"／"+m.edu.dept):"";
  const personRows=[
    [{t:"姓名",head:1},p.name,{t:"員工編號",head:1},p.id],
    [{t:"出生日期",head:1},p.birth,{t:"年齡（調任日）",head:1},m.age==null?"":String(m.age)+" 歲"],
    [{t:"最高學歷",head:1},edu,{t:"到職日期",head:1},p.hire],
    [{t:"原部門／職稱",head:1},m.origDept+"／"+p.title,{t:"原職等職級",head:1},p.grade],
    [{t:"新部門／職稱",head:1},m.newDept+"／"+m.newTitle,{t:"調整後職等職級",head:1},m.newGrade],
    [{t:"原公司別",head:1},atlasFullName(m.origCompany),{t:"新公司別",head:1},m.newCompany?atlasFullName(m.newCompany):"（未換公司）"],
    [{t:"調任日期",head:1},m.transferDate,{t:"調任專案",head:1},m.project||""]
  ];
  const apply=docHeadXml(m.applyCompany,"CS-2803","版本 1")
    +wp("調任申請單",{center:1,bold:1,size:32})
    +wtable(personRows)
    +wp("調任理由："+blankOr(m.reason))
    +wp("現職主要工作："+blankOr(m.currentWork))
    +wp("調任後主要工作："+blankOr(m.newWork))
    +wp("會辦意見："+blankOr(m.opinions))
    +wtable([[{t:"申請人簽名",head:1},{t:"部門主管簽名",head:1},{t:"專案經理簽名",head:1},{t:"人事單位簽名",head:1}],["\n\n","\n\n","\n\n","\n\n"]]);
  const transfer=docHeadXml(m.transferCompany,"H4-09-018","機密・版本 1")
    +wp("調任單",{center:1,bold:1,size:32})
    +wtable(personRows)
    +wp("薪資項目（全帶）",{bold:1})
    +wtable(salaryRowsXml(m))
    +wp("合計差額："+fmt(m.totals.diff)+" 元（新合計－原合計）")
    +wtable([[{t:"核准簽名",head:1},{t:"人事單位簽名",head:1},{t:"員工簽名",head:1}],["\n\n","\n\n","\n\n"]]);
  const pageBreak='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const body=[apply,transfer,consentXml(m,"第一份"),consentXml(m,"第二份")].join(pageBreak);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    +'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    +body
    +'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:bottom="1134" w:left="1134" w:right="1134"/></w:sectPr>'
    +"</w:body></w:document>";
}
function buildDocxBytes(m){
  const files=[
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:"word/document.xml",data:buildDocumentXml(m)}
  ];
  const c=TEMPLATE&&TEMPLATE.companies&&TEMPLATE.companies[m.partyA];
  const c2=TEMPLATE&&TEMPLATE.companies&&TEMPLATE.companies[m.applyCompany];
  const logo=(c&&c.logo)||(c2&&c2.logo);
  if(logo&&logo.b64){
    const bin=atob(logo.b64),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const ext=logo.mime==="image/png"?"png":"jpeg";
    files.push({name:"word/media/logo."+ext,data:bytes});
    files.push({name:"word/_rels/document.xml.rels",data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.'+ext+'"/></Relationships>'});
  }
  return zipStore(files);
}

/* ---------- UI ---------- */
function initAtlasUI(rootEl){
  const $=id=>rootEl.querySelector("#atlas-"+id);
  let mode="batch";
  function fillCompanySelect(el,allowBlank){
    const opts=/partyA|PartyA/.test(el.id)?PARTY_A_OPTIONS:COMPANIES;
    el.innerHTML=(allowBlank?'<option value="">無</option>':"")+opts.map(c=>'<option value="'+c+'">'+c+"</option>").join("");
  }
  function signed(n){return (n>0?"+":"")+fmt(n);}
  function fillEduGroupSelect(el,person){
    const edu=(person&&person.education)||[];
    const def=defaultEduGroup(person||{});
    el.innerHTML='<option value="">預設（第'+def+'組）</option>'
      +[1,2,3].map(g=>{
        const e=edu.find(x=>x.group===g);
        return '<option value="'+g+'">第'+g+'組'+(e&&e.school?"・"+esc(e.school):"")+"</option>";
      }).join("");
  }
  function diffClass(n){return n>0?"diff pos":(n<0?"diff neg":"diff");}
  function toggle(btn,chev,panel){
    const open=panel.hidden;panel.hidden=!open;chev.textContent=open?"⌄":"›";
  }

  /* ===== 單人 ===== */
  let state=defaultState();
  function syncForm(){
    $("person").value=state.personId;$("transferDate").value=state.transferDate;$("project").value=state.project;
    $("origCompany").value=state.origCompany;$("origDept").value=state.origDept;
    $("newCompany").value=state.newCompany;$("newDept").value=state.newDept;
    $("newTitle").value=state.newTitle;$("newGrade").value=state.newGrade;
    $("salaryStartDate").value=state.salaryStartDate;$("signDate").value=state.signDate;
    $("projOrig").value=state.projOrig;$("projNew").value=state.projNew;
    $("attendOrig").value=state.attendOrig;$("attendNew").value=state.attendNew;
    fillEduGroupSelect($("eduGroup"),PEOPLE.find(x=>x.id===state.personId));
    $("eduGroup").value=state.eduGroup||"";
    $("reason").value=state.reason;$("currentWork").value=state.currentWork;
    $("newWork").value=state.newWork;$("opinions").value=state.opinions;
  }
  function renderSalary(){
    const person=PEOPLE.find(p=>p.id===state.personId)||{salary:[]};
    $("salaryBody").innerHTML=person.salary.map(([name])=>{
      const e=state.salaryEdits[name]||{orig:"",newRaw:""};
      const eff=e.newRaw===""?parseAmount(e.orig):parseAmount(e.newRaw);
      const hidden=parseAmount(e.orig)===0&&eff===0;
      return '<div class="row"'+(hidden?' style="opacity:.4"':"")+'>'
        +'<span class="salary-name">'+esc(name)+"</span>"
        +'<input class="amt" inputmode="numeric" data-salary-orig="'+esc(name)+'" value="'+esc(e.orig)+'">'
        +'<input class="amt" inputmode="numeric" placeholder="維持" data-salary-new="'+esc(name)+'" value="'+esc(e.newRaw)+'"></div>';
    }).join("");
    rootEl.querySelectorAll("[data-salary-orig]").forEach(inp=>inp.addEventListener("input",()=>{
      state.salaryEdits[inp.dataset.salaryOrig].orig=inp.value;renderSingle(false);
    }));
    rootEl.querySelectorAll("[data-salary-new]").forEach(inp=>inp.addEventListener("input",()=>{
      state.salaryEdits[inp.dataset.salaryNew].newRaw=inp.value;renderSingle(false);
    }));
  }
  function docPreview(m){
    const p=m.person,edu=m.edu?(m.edu.level+"／"+m.edu.school+"／"+m.edu.dept):"";
    const personTable="<table>"
      +"<tr><th>姓名</th><td>"+esc(p.name)+"</td><th>員工編號</th><td>"+esc(p.id)+"</td></tr>"
      +"<tr><th>出生日期</th><td>"+p.birth+"</td><th>年齡（調任日）</th><td>"+(m.age==null?"":m.age+" 歲")+"</td></tr>"
      +"<tr><th>最高學歷</th><td>"+esc(edu)+"</td><th>到職日期</th><td>"+p.hire+"</td></tr>"
      +"<tr><th>原部門／職稱</th><td>"+esc(m.origDept)+"／"+esc(p.title)+"</td><th>原職等職級</th><td>"+esc(p.grade)+"</td></tr>"
      +"<tr><th>新部門／職稱</th><td>"+esc(m.newDept)+"／"+esc(m.newTitle)+"</td><th>調整後職等職級</th><td>"+esc(m.newGrade)+"</td></tr>"
      +"<tr><th>原公司別</th><td>"+esc(m.origCompany||"")+"</td><th>新公司別</th><td>"+esc(m.newCompany||"（未換公司）")+"</td></tr>"
      +"<tr><th>調任日期</th><td>"+esc(m.transferDate)+"</td><th>調任專案</th><td>"+esc(m.project||"")+"</td></tr></table>";
    const salaryTable="<table><tr><th>薪資項目</th><th class='num'>原金額</th><th class='num'>新金額</th></tr>"
      +m.totals.included.map(r=>"<tr><td>"+esc(r.name)+"</td><td class='num'>"+fmt(r.orig)+"</td><td class='num'>"+fmt(r.nw)+"</td></tr>").join("")
      +"<tr><th>合計</th><th class='num'>"+fmt(m.totals.origTotal)+"</th><th class='num'>"+fmt(m.totals.newTotal)+"</th></tr>"
      +m.totals.extras.map(r=>"<tr><td>"+esc(r.name)+"（另計）</td><td class='num'>"+fmt(r.orig)+"</td><td class='num'>"+fmt(r.nw)+"</td></tr>").join("")
      +(m.extraRows||[]).map(r=>"<tr><td>"+esc(r.name)+"</td><td class='num'>"+esc(extraAmountText(r.orig))+"</td><td class='num'>"+esc(extraAmountText(r.nw))+"</td></tr>").join("")
      +"</table>";
    const head=(company,code,extra)=>'<div class="doc-head"><span class="logo">'+esc(company||"（未選公司）")+'</span><span>'+code+(extra?"・"+extra:"")+"</span></div>";
    const textBlock=(label,val)=>"<p><b>"+label+"：</b></p>"+(val&&val.trim()?"<p>"+esc(val).replace(/\n/g,"<br>")+"</p>":'<div class="blank"></div>');
    const apply='<div class="doc">'+head(m.applyCompany,"CS-2803","版本 1")+"<h3>調任申請單</h3>"+personTable
      +textBlock("調任理由",m.reason)+textBlock("現職主要工作",m.currentWork)
      +textBlock("調任後主要工作",m.newWork)+textBlock("會辦意見",m.opinions)
      +'<div class="sign"><div>申請人簽名</div><div>部門主管簽名</div><div>專案經理簽名</div><div>人資簽名</div></div></div>';
    const transfer='<div class="doc">'+head(m.transferCompany,"H4-09-018","機密・版本 1")+"<h3>調任單</h3>"+personTable
      +"<p><b>薪資項目（全帶）</b></p>"+salaryTable
      +"<p>合計差額：<b>"+fmt(m.totals.diff)+"</b> 元（新合計－原合計）</p>"
      +'<div class="sign"><div>核准簽名</div><div>人資簽名</div><div>員工簽名</div></div></div>';
    const consent=label=>'<div class="doc">'+head(m.partyA,"H4-09-030","機密・版本 2・"+label)+"<h3>敘薪同意書</h3>"
      +"<p>甲方：<b>"+esc(atlasFullName(m.partyA)||"（未選公司）")+"</b></p>"
      +"<p>乙方：<b>"+esc(p.name)+"</b>（員工編號 "+esc(p.id)+"）</p>"
      +"<p>雙方同意自 "+esc(m.salaryStartDate||m.transferDate)+" 起，乙方職稱為「"+esc(m.newTitle)+"」、職等職級為「"+esc(m.newGrade)+"」，薪資項目如下：</p>"
      +salaryTable+"<p>核定起薪日："+esc(m.salaryStartDate||m.transferDate)+" 生效。合計差額：<b>"+fmt(m.totals.diff)+"</b> 元。本同意書一式兩份，雙方各執一份。</p>"
      +(m.signDate?"<p>簽署日期："+esc(m.signDate)+"</p>":"")
      +'<div class="sign"><div>甲方簽章</div><div>乙方簽名</div></div></div>';
    return apply+transfer+consent("第一份")+consent("第二份");
  }
  function renderSingle(rebuildSalary){
    const m=buildModel(state),p=m.person;
    $("infoDept").textContent=p.dept+"・"+p.title+"・"+p.grade;
    $("infoEdu").textContent=m.edu?((m.edu.level?m.edu.level+"・":"")+m.edu.school+(m.edu.dept?"・"+m.edu.dept:"")):"–";
    $("salaryStartMode").textContent=state.salaryStartDate?"手動":"預設調任日期";
    $("infoAge").textContent=m.age==null?"–":m.age+" 歲";
    $("partyA").value=m.partyA;$("applyCompany").value=m.applyCompany;$("transferCompany").value=m.transferCompany;
    $("partyAMode").textContent=state.manualPartyA!=null?"手動":"預設";
    $("applyMode").textContent=state.manualApply!=null?"手動":"預設";
    $("transferMode").textContent=state.manualTransfer!=null?"手動":"預設";
    if(rebuildSalary)renderSalary();
    $("origTotal").textContent=fmt(m.totals.origTotal);
    $("newTotal").textContent=fmt(m.totals.newTotal);
    const d=$("diffTotal");d.textContent=signed(m.totals.diff);
    d.className="val"+(m.totals.diff>0?" diff pos":(m.totals.diff<0?" diff neg":""));
    const warnings=[];
    if(!state.transferDate)warnings.push("調任日期");
    if(!state.origCompany)warnings.push("原公司");
    if(!m.partyA)warnings.push("指定甲方");
    if(!state.newTitle)warnings.push("新職稱");
    if(!state.newGrade)warnings.push("職等職級");
    $("checkWrap").hidden=warnings.length===0;
    $("checkList").innerHTML=warnings.map(w=>'<div class="row"><span class="red">'+esc(w)+"未填</span></div>").join("");
    if(!$("docs").hidden)$("docs").innerHTML=docPreview(m);
    if(mode==="single")$("topSummary").textContent=p.name+"・差額 "+signed(m.totals.diff);
  }
  $("person").innerHTML=PEOPLE.filter(p=>p.matched).map(p=>'<option value="'+p.id+'">'+esc(p.name)+"</option>").join("");
  ["origCompany","newCompany","partyA","applyCompany","transferCompany"].forEach(id=>fillCompanySelect($(id),true));
  syncForm();
  $("person").addEventListener("change",e=>{
    state.personId=e.target.value;
    const p=PEOPLE.find(x=>x.id===state.personId)||{dept:"",salary:[],presetNew:{}};
    state.salaryEdits=defaultEdits(p);state.origDept=p.dept;$("origDept").value=p.dept;
    state.manualPartyA=p.designatedPartyA?normalizePartyA(p.designatedPartyA):null;
    state.salaryStartDate=p.salaryStartDate||"";state.signDate=p.signDate||"";
    state.projOrig=p.projOrig||"";state.projNew=p.projNew||"";
    state.attendOrig=p.attendOrig||"";state.attendNew=p.attendNew||"";
    state.eduGroup=p.eduGroup||null;
    syncForm();
    renderSingle(true);
  });
  [["transferDate","transferDate"],["project","project"],["origDept","origDept"],["newDept","newDept"],
   ["newTitle","newTitle"],["newGrade","newGrade"],["reason","reason"],["currentWork","currentWork"],
   ["newWork","newWork"],["opinions","opinions"],["salaryStartDate","salaryStartDate"],["signDate","signDate"],
   ["projOrig","projOrig"],["projNew","projNew"],["attendOrig","attendOrig"],["attendNew","attendNew"]].forEach(([id,key])=>{
    $(id).addEventListener("input",e=>{state[key]=e.target.value;renderSingle(false);});
  });
  $("origCompany").addEventListener("change",e=>{state.origCompany=e.target.value;renderSingle(false);});
  $("newCompany").addEventListener("change",e=>{state.newCompany=e.target.value;renderSingle(false);});
  $("partyA").addEventListener("change",e=>{state.manualPartyA=e.target.value;renderSingle(false);});
  $("applyCompany").addEventListener("change",e=>{state.manualApply=e.target.value;renderSingle(false);});
  $("transferCompany").addEventListener("change",e=>{state.manualTransfer=e.target.value;renderSingle(false);});
  $("eduGroup").addEventListener("change",e=>{state.eduGroup=e.target.value?Number(e.target.value):null;renderSingle(false);});
  $("partyAReset").addEventListener("click",()=>{state.manualPartyA=null;renderSingle(false);});
  $("applyReset").addEventListener("click",()=>{state.manualApply=null;renderSingle(false);});
  $("transferReset").addEventListener("click",()=>{state.manualTransfer=null;renderSingle(false);});
  $("singleMoreBtn").addEventListener("click",()=>toggle(null,$("singleMoreChev"),$("singleMore")));
  $("previewBtn").addEventListener("click",()=>{
    toggle(null,$("previewChev"),$("docs"));
    if(!$("docs").hidden)$("docs").innerHTML=docPreview(buildModel(state));
  });
  $("download").addEventListener("click",async()=>{ if(!await ensureTemplate())return;
    const m=buildModel(state);
    const blob=new Blob([buildDocxBytes(m)],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="調任單Plus_"+m.person.name+"_"+(state.transferDate||"未填日期")+".docx";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    $("bottomStatus").textContent="已產出 "+m.person.name+" 的 Word（四張單）";
  });

  /* ===== 批次 ===== */
  let bs=defaultBatchState(), editingId=null;
  let importState={roster:null,salary:null,salaryOnly:[],pairMode:""};
  ["bOrigCompany","bNewCompany","bPartyA","bDocCompany","ePartyA"].forEach(id=>fillCompanySelect($(id),true));
  $("bTransferDate").value=bs.transferDate;$("bProject").value=bs.project;
  $("bOrigCompany").value=bs.origCompany;$("bNewCompany").value=bs.newCompany;
  $("bNewDept").value=bs.newDept;$("bSalaryValue").value=bs.salaryValue;
  function renderBatch(){
    const allModels=buildBatchModels(Object.assign({},bs,{selected:PEOPLE.filter(p=>p.matched).map(p=>p.id)}));
    const diffById={};allModels.forEach(m=>diffById[m.person.id]=m.totals.diff);
    const q=bs.search.trim();
    const rows=PEOPLE.filter(p=>!q||(p.name+p.id+p.dept+p.title).includes(q));
    $("batchRoster").innerHTML=rows.map(p=>{
      const checked=bs.selected.includes(p.id);
      const edited=bs.overrides[p.id]&&Object.keys(bs.overrides[p.id]).length>0;
      if(!p.matched){
        return '<div class="row"><input type="checkbox" class="circle" disabled>'
          +'<div class="pmain"><div class="pname">'+esc(p.name)+'</div>'
          +'<div class="psub red">未配對・'+esc(p.unmatchedReason||"名冊與薪資未配對")+'</div></div></div>';
      }
      return '<div class="row person" data-person-row="'+p.id+'">'
        +'<input type="checkbox" class="circle" data-batch-check="'+p.id+'" '+(checked?"checked":"")+'>'
        +'<div class="pmain"><div class="pname">'+esc(p.name)+"</div>"
        +'<div class="psub">'+esc(p.dept)+"・"+esc(p.title)+(edited?"・已微調":"")+"</div></div>"
        +(checked?'<span class="'+diffClass(diffById[p.id])+'">'+signed(diffById[p.id])+"</span>":"")
        +'<button type="button" class="textbtn" data-batch-edit="'+p.id+'">微調</button></div>';
    }).join("")||'<div class="row"><span class="val" style="margin:0">查無人員</span></div>';
    rootEl.querySelectorAll("[data-batch-check]").forEach(cb=>cb.addEventListener("change",()=>{
      if(cb.checked){if(!bs.selected.includes(cb.dataset.batchCheck))bs.selected.push(cb.dataset.batchCheck);}
      else bs.selected=bs.selected.filter(x=>x!==cb.dataset.batchCheck);
      renderBatch();
    }));
    rootEl.querySelectorAll("[data-batch-edit]").forEach(b=>b.addEventListener("click",e=>{
      e.stopPropagation();openBatchEdit(b.dataset.batchEdit);
    }));
    rootEl.querySelectorAll("[data-person-row]").forEach(r=>r.addEventListener("click",e=>{
      if(e.target.matches("input,button"))return;
      const cb=r.querySelector("[data-batch-check]");cb.checked=!cb.checked;cb.dispatchEvent(new Event("change"));
    }));
    const matchedIds=PEOPLE.filter(p=>p.matched).map(p=>p.id);
    $("batchSelectAll").textContent=(matchedIds.length&&bs.selected.length===matchedIds.length)?"取消全選":"全選";
    const partyA=resolvePartyA({manualPartyA:bs.manualPartyA,newCompany:bs.newCompany,origCompany:bs.origCompany});
    const docC=resolveDocCompany(bs.manualDoc,bs.origCompany);
    $("bPartyA").value=partyA;$("bDocCompany").value=docC;
    $("bPartyAMode").textContent=bs.manualPartyA!=null?"手動":"預設";
    $("bSalaryStartMode").textContent=bs.salaryStartDate?"手動":"預設調任日期";
    $("bDocMode").textContent=bs.manualDoc!=null?"手動":"預設";
    rootEl.querySelectorAll("#bSalaryRuleSeg button").forEach(b=>
      b.classList.toggle("active",b.dataset.rule===bs.salaryRule));
    $("bSalaryValueRow").hidden=bs.salaryRule==="none";
    $("bSalaryValueLab").textContent=bs.salaryRule==="percent"?"百分比 %":"金額";
    const models=buildBatchModels(bs);
    const ok=models.filter(m=>!m.errors.length);
    const bad=models.filter(m=>m.errors.length);
    $("batchTotalCount").textContent=ok.length+" 人";
    $("batchOrigSum").textContent=fmt(ok.reduce((s,m)=>s+m.totals.origTotal,0));
    $("batchNewSum").textContent=fmt(ok.reduce((s,m)=>s+m.totals.newTotal,0));
    const diff=ok.reduce((s,m)=>s+m.totals.diff,0);
    const ds=$("batchDiffSum");ds.textContent=signed(diff);
    ds.className="val"+(diff>0?" diff pos":(diff<0?" diff neg":""));
    $("batchAnomalies").innerHTML=bad.map(m=>
      '<div class="row"><span class="red">'+esc(m.person.name)+"："+esc(m.errors.join("；"))+"</span></div>").join("")
      +(PEOPLE.some(p=>p.matched&&p.eduMulti)
        ?'<div class="row"><span class="psub">學歷學校請確認：'
          +esc(PEOPLE.filter(p=>p.matched&&p.eduMulti).map(p=>p.name).join("、"))
          +"（多組學校，產出用學歷組別，預設依最高學歷推測，可在微調改組別）</span></div>"
        :"")
      +(importState.salaryOnly.length
        ?'<div class="row"><span class="psub">薪資來源有 '+importState.salaryOnly.length+" 人不在名冊："
          +esc(importState.salaryOnly.map(x=>x.name+"（"+x.id+"）").join("、"))+"</span></div>"
        :"");
    $("batchDetail").innerHTML=models.map(m=>
      '<div class="row"><div class="pmain"><div class="pname">'+esc(m.person.name)+"</div>"
      +'<div class="psub'+(m.errors.length?" red":"")+'">'
      +(m.errors.length?esc(m.errors.join("；")):"甲方 "+esc(m.partyA||"未定")+"・"+fmt(m.totals.origTotal)+" → "+fmt(m.totals.newTotal)
        +(m.person.gradeCode&&m.person.gradeCode!==m.person.grade?"・名冊職等代號 "+esc(m.person.gradeCode):""))
      +'</div></div><span class="'+diffClass(m.totals.diff)+'">'+signed(m.totals.diff)+"</span></div>"
    ).join("")||'<div class="row"><span class="val" style="margin:0">尚未選人</span></div>';
    const btn=$("batchDownload");
    btn.disabled=ok.length===0||bad.length>0;
    btn.textContent=bad.length?"有異常，先修正":"產出 Word";
    $("applyNote").textContent="・套用到已選 "+bs.selected.length+" 人";
    $("salaryApplyNote").textContent="套用到已選 "+bs.selected.length+" 人";
    if(mode==="batch")$("topSummary").textContent="已選 "+bs.selected.length+" 人・差額合計 "+signed(diff);
  }
  function openBatchEdit(id){
    editingId=id;
    const p=PEOPLE.find(x=>x.id===id),ov=bs.overrides[id]||{};
    $("batchEditWrap").hidden=false;
    $("batchEditName").textContent=p.name;
    $("eNewTitle").value=ov.newTitle||"";$("eNewTitle").placeholder=p.title;
    $("eNewGrade").value=ov.newGrade||"";$("eNewGrade").placeholder=p.grade;
    $("ePartyA").value=ov.partyA||"";
    $("eSalaryStartDate").value=ov.salaryStartDate||"";$("eSignDate").value=ov.signDate||"";
    fillEduGroupSelect($("eEduGroup"),p);$("eEduGroup").value=ov.eduGroup||"";
    $("eProjOrig").value=ov.projOrig||"";$("eProjOrig").placeholder=p.projOrig||"空白";
    $("eProjNew").value=ov.projNew||"";$("eProjNew").placeholder=p.projNew||"空白";
    $("eAttendOrig").value=ov.attendOrig||"";$("eAttendOrig").placeholder=p.attendOrig||"空白";
    $("eAttendNew").value=ov.attendNew||"";$("eAttendNew").placeholder=p.attendNew||"空白";
    $("eReason").value=ov.reason||"";$("eCurrentWork").value=ov.currentWork||"";
    $("eNewWork").value=ov.newWork||"";$("eOpinions").value=ov.opinions||"";
    $("eSalaryBody").innerHTML=p.salary.map(([name,amt])=>{
      const v=(ov.salary&&ov.salary[name])||"";
      const ruleHint=name==="薪資"&&bs.salaryRule!=="none"?fmt(parseAmount(ruleNewSalary(amt,bs.salaryRule,bs.salaryValue))):"維持";
      return '<div class="row"><span class="salary-name">'+esc(name)+"</span>"
        +'<span class="amt" style="background:none;color:var(--secondary);display:flex;align-items:center;justify-content:flex-end">'+fmt(amt)+"</span>"
        +'<input class="amt" inputmode="numeric" placeholder="'+ruleHint+'" data-edit-salary="'+esc(name)+'" value="'+esc(v)+'"></div>';
    }).join("");
    rootEl.querySelectorAll("[data-edit-salary]").forEach(inp=>inp.addEventListener("input",()=>{
      const o=bs.overrides[editingId]=bs.overrides[editingId]||{};
      o.salary=o.salary||{};o.salary[inp.dataset.editSalary]=inp.value;renderBatch();
    }));
    $("batchEditWrap").scrollIntoView({behavior:"smooth",block:"start"});
  }
  [["eNewTitle","newTitle"],["eNewGrade","newGrade"],["eReason","reason"],["eCurrentWork","currentWork"],["eNewWork","newWork"],["eOpinions","opinions"],
   ["ePartyA","partyA"],["eSalaryStartDate","salaryStartDate"],["eSignDate","signDate"],
   ["eProjOrig","projOrig"],["eProjNew","projNew"],["eAttendOrig","attendOrig"],["eAttendNew","attendNew"]]
    .forEach(([id,key])=>$(id).addEventListener("input",e=>{
      if(!editingId)return;
      const o=bs.overrides[editingId]=bs.overrides[editingId]||{};
      o[key]=e.target.value;renderBatch();
    }));
  $("eEduGroup").addEventListener("change",e=>{
    if(!editingId)return;
    const o=bs.overrides[editingId]=bs.overrides[editingId]||{};
    o.eduGroup=e.target.value?Number(e.target.value):null;renderBatch();
  });
  $("batchEditClose").addEventListener("click",()=>{editingId=null;$("batchEditWrap").hidden=true;renderBatch();});
  $("batchEditClear").addEventListener("click",()=>{if(editingId)delete bs.overrides[editingId];editingId=null;$("batchEditWrap").hidden=true;renderBatch();});
  $("batchSearch").addEventListener("input",e=>{bs.search=e.target.value;renderBatch();});
  $("batchSelectAll").addEventListener("click",()=>{
    const matchedIds=PEOPLE.filter(p=>p.matched).map(p=>p.id);
    bs.selected=bs.selected.length===matchedIds.length?[]:matchedIds.slice();
    renderBatch();
  });
  [["bTransferDate","transferDate"],["bProject","project"],["bOrigDept","origDept"],["bNewDept","newDept"],["bSalaryValue","salaryValue"],
   ["bSalaryStartDate","salaryStartDate"],["bSignDate","signDate"],
   ["bProjOrig","projOrig"],["bProjNew","projNew"],["bAttendOrig","attendOrig"],["bAttendNew","attendNew"]]
    .forEach(([id,key])=>$(id).addEventListener("input",e=>{bs[key]=e.target.value;renderBatch();}));
  $("bOrigCompany").addEventListener("change",e=>{bs.origCompany=e.target.value;renderBatch();});
  $("bNewCompany").addEventListener("change",e=>{bs.newCompany=e.target.value;renderBatch();});
  $("bPartyA").addEventListener("change",e=>{bs.manualPartyA=e.target.value;renderBatch();});
  $("bDocCompany").addEventListener("change",e=>{bs.manualDoc=e.target.value;renderBatch();});
  $("bPartyAReset").addEventListener("click",()=>{bs.manualPartyA=null;renderBatch();});
  rootEl.querySelectorAll("#bSalaryRuleSeg button").forEach(b=>b.addEventListener("click",()=>{
    bs.salaryRule=b.dataset.rule;renderBatch();
  }));
  $("batchMoreBtn").addEventListener("click",()=>toggle(null,$("batchMoreChev"),$("batchMore")));
  $("batchDetailBtn").addEventListener("click",()=>toggle(null,$("batchDetailChev"),$("batchDetail")));
  $("batchDownload").addEventListener("click",async()=>{
    if(!await ensureTemplate())return;
    const models=buildBatchModels(bs).filter(m=>!m.errors.length);
    if(!models.length)return;
    const btn=$("batchDownload"),out=$("bottomStatus");
    btn.disabled=true;
    const t0=performance.now();const files=[];
    for(let i=0;i<models.length;i++){
      files.push({name:models[i].fileName,data:buildDocxBytes(models[i])});
      out.textContent="產出中 "+(i+1)+"／"+models.length;
      if(i%5===4)await new Promise(r=>setTimeout(r,0));
    }
    files.push({name:"產出核對.csv",data:buildCheckCsv(models)});
    const bytes=zipStore(files);
    const ms=performance.now()-t0;
    const blob=new Blob([bytes],{type:"application/zip"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="調任單Plus_批次"+models.length+"人_"+(bs.transferDate||"未填日期")+".zip";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    out.textContent=models.length+" 人・"+files.length+" 個檔案・"
      +(ms<1000?Math.round(ms)+" 毫秒":(ms/1000).toFixed(2)+" 秒");
    btn.disabled=false;renderBatch();
  });


  /* ===== v4 檔案上傳 ===== */
  function fillPersonOptions(){
    const matched=PEOPLE.filter(p=>p.matched);
    $("person").innerHTML=matched.length
      ?matched.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+"</option>").join("")
      :'<option value="">無配對人員</option>';
  }
  function syncBatchForm(){
    $("bTransferDate").value=bs.transferDate;$("bProject").value=bs.project;
    $("bOrigCompany").value=bs.origCompany;$("bNewCompany").value=bs.newCompany;
    $("bOrigDept").value=bs.origDept;$("bNewDept").value=bs.newDept;
    $("bSalaryValue").value=bs.salaryValue;$("batchSearch").value="";
    $("bSalaryStartDate").value=bs.salaryStartDate;$("bSignDate").value=bs.signDate;
    $("bProjOrig").value=bs.projOrig;$("bProjNew").value=bs.projNew;
    $("bAttendOrig").value=bs.attendOrig;$("bAttendNew").value=bs.attendNew;
  }
  function refreshAfterPeopleChange(){
    bs.selected=PEOPLE.filter(p=>p.matched).map(p=>p.id);
    bs.overrides={};bs.search="";editingId=null;$("batchEditWrap").hidden=true;
    state=defaultState();fillPersonOptions();syncForm();
    renderSingle(true);renderBatch();
  }
  function uploadMsg(text,isError){
    const el=$("uploadMsg");
    el.hidden=!text;el.textContent=text||"";
    el.className=isError?"psub red":"psub";
    el.style.padding="0 16px 12px";
  }
  async function handleUpload(kind,file){
    if(!file)return;
    const label=kind==="roster"?"調任名冊":"薪資來源";
    try{
      const ext=(file.name.split(".").pop()||"").toLowerCase();
      const bytes=new Uint8Array(await file.arrayBuffer());
      let rows;
      if(bytes[0]===0x50&&bytes[1]===0x4B)rows=await readXlsxRows(bytes);
      else if(bytes[0]===0xD0&&bytes[1]===0xCF&&bytes[2]===0x11&&bytes[3]===0xE0)rows=readXlsRows(bytes);
      else if(ext==="csv")rows=parseCsv(new TextDecoder().decode(bytes));
      else throw new Error(label+"只收 .xls、.xlsx 或 .csv 檔，你選的是 ."+ext+"。");
      const parsed=kind==="roster"?parseRosterRows(rows):parseSalaryRows(rows);
      importState[kind]=parsed;
      $(kind==="roster"?"rosterStatus":"salaryStatus").textContent="已匯入 "+parsed.length+" 人";
      if(importState.roster&&importState.salary){
        const merged=mergeImported(importState.roster,importState.salary);
        PEOPLE=merged.people;
        importState.salaryOnly=merged.salaryOnly;
        importState.pairMode=merged.pairMode;
        const pm=$("pairMode");
        pm.hidden=false;pm.textContent="配對方式："+merged.pairMode;
        pm.style.padding="0 16px 12px";
        refreshAfterPeopleChange();
        uploadMsg("已匯入 "+merged.people.length+" 人，配對成功 "+merged.matchedCount+" 人"+
          (merged.people.length>merged.matchedCount?"，未配對 "+(merged.people.length-merged.matchedCount)+" 人已擋下":"")+"。",false);
        $("bottomStatus").textContent="名冊已匯入";
      }else{
        uploadMsg("已匯入"+label+" "+parsed.length+" 人，還缺"+(kind==="roster"?"薪資來源":"調任名冊")+"，兩份都匯入後開始配對。",false);
      }
    }catch(err){
      uploadMsg(err&&err.message?err.message:"匯入失敗，請確認檔案內容。",true);
    }
  }
  [["roster","rosterFile","rosterRow"],["salary","salaryFile","salaryRow"]].forEach(([kind,inputId,rowId])=>{
    const input=$(inputId),row=$(rowId);
    row.addEventListener("click",()=>input.click());
    input.addEventListener("change",()=>{handleUpload(kind,input.files[0]);input.value="";});
    ["dragenter","dragover"].forEach(ev=>row.addEventListener(ev,e=>{e.preventDefault();row.classList.add("dragover");}));
    ["dragleave","drop"].forEach(ev=>row.addEventListener(ev,e=>{e.preventDefault();row.classList.remove("dragover");}));
    row.addEventListener("drop",e=>{
      const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
      if(f)handleUpload(kind,f);
    });
  });
  function downloadBytes(bytes,name,type){
    const blob=new Blob([bytes],{type:type});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download=name;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  $("downloadSamplesBtn").addEventListener("click",async()=>{
    downloadBytes(buildXlsxBytes(SAMPLE_ROSTER_ROWS),"調任名冊範例.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    await new Promise(r=>setTimeout(r,400));
    downloadBytes(buildXlsxBytes(SAMPLE_SALARY_ROWS),"薪資來源範例.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    uploadMsg("範例已下載：先匯入「調任名冊範例」，再匯入「薪資來源範例」試試。",false);
  });

  $("macroDownloadBtn").addEventListener("click",async()=>{
    const btn=$("macroDownloadBtn"),st=$("macroStatus");
    btn.disabled=true;st.hidden=false;st.className="psub macro-note";st.textContent="下載中…";
    try{
      const bridge=window.__helmAccessBridge;
      if(!bridge||!bridge.rpc)throw new Error("no bridge");
      const r=await bridge.rpc("helm_atlas_macro_tool",{});
      const d=(r&&r.payload)||r;
      if(!d||!d.base64)throw new Error("empty");
      const bin=atob(d.base64),bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      downloadBytes(bytes,d.filename||"調任單Plus巨集工具v8.xlsm",
        "application/vnd.ms-excel.sheet.macroEnabled.12");
      st.textContent="已下載"+(d.version?"（"+d.version+"）":"")+"：開啟後先按「啟用內容」。";
    }catch(e){
      st.className="psub red macro-note";
      st.textContent="下載失敗：請確認山海圖閣與調任單Plus開關已開啟，網路正常後再試一次。";
    }
    btn.disabled=false;
  });
  $("pasteAdjustBtn").addEventListener("click",()=>toggle(null,$("pasteAdjustChev"),$("pasteAdjustWrap")));
  $("pasteAdjustApply").addEventListener("click",()=>{
    const res=applyPasteAdjust(bs,$("pasteAdjustText").value,PEOPLE);
    const msg=$("pasteAdjustMsg");
    msg.hidden=false;
    msg.textContent="已套用到 "+res.applied.length+" 人"+
      (res.errors.length?"；"+res.errors.join("、"):"");
    msg.className=res.errors.length?"psub red":"psub";
    msg.style.padding="0 16px 12px";
    if(res.applied.length)$("pasteAdjustText").value="";
    renderBatch();
  });

  /* ===== 模式切換 ===== */
  function setMode(m){
    mode=m;
    $("batchMode").hidden=m!=="batch";
    $("singleMode").hidden=m!=="single";
    $("batchDownload").hidden=m!=="batch";
    $("download").hidden=m!=="single";
    $("modeBatch").classList.toggle("active",m==="batch");
    $("modeSingle").classList.toggle("active",m==="single");
    $("bottomStatus").textContent="";
    if(m==="batch")renderBatch();else renderSingle(true);
  }
  $("modeBatch").addEventListener("click",()=>setMode("batch"));
  $("modeSingle").addEventListener("click",()=>setMode("single"));
  renderSingle(true);
  renderBatch();
}

})();
