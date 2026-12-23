/* HELM 同舟名錄(獨立模組,2026-12-21 自 helm-access.js 收斂搬出,畫面不動)。
   全艦共用通訊錄:唯一來源是艦長匯入的原始分機表 xls,整批取代不混舊資料。
   權限:入口與資料都照功能開關,伺服器端 helm_directory_* 函式再擋一次。
   與權限模組的介面只有 window.__helmAccessBridge(rpc/isAdmin/featureEnabled)。 */
(function () {
  if (window.__helmDirectory) return;
  function bridge() { return window.__helmAccessBridge || null; }
  function bridgeRpc(name, body) {
    var b = bridge();
    if (!b) return Promise.reject(new Error('directory unavailable'));
    return b.rpc(name, body);
  }
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'style') n.style.cssText = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function dirEnsureNav() {
    var aside = document.querySelector('aside.tf-nav');
    if (!aside) return;
    var btn = document.getElementById('helm-directory-nav');
    if (!btn) {
      btn = el('button', { id: 'helm-directory-nav', class: 'helm-fn', type: 'button', 'data-helm-feature': 'directory', text: '\u2693\u3000同舟名錄' });
      btn.addEventListener('click', function (e) {
        var b = bridge();
        if (b && b.featureEnabled('directory') === false) return;
        e.preventDefault(); e.stopPropagation();
        dirOpen();
      });
      var foot = aside.querySelector('.helm-nav-footer');
      aside.insertBefore(btn, foot || null);
    }
  }
  /* ---------- shared directory (同舟名錄): one page for all approved members; captain manages via import ---------- */
  var dirRoot = null, dirStyleEl = null, dirNavBtn = null;
  var dirState = { entries: null, status: '', notice: '', sourceDate: '' };
  var dirSearchOpen = false, dirSearchQuery = '';
  function dirEnsureStyle() {
    if (dirStyleEl && dirStyleEl.isConnected) return;
    dirStyleEl = document.createElement('style');
    dirStyleEl.id = 'helm-directory-css';
    dirStyleEl.textContent =
      'html.helm-directory-open section.tf-board:not(#helm-directory){display:none !important;}' +
      '#helm-directory{display:none;}' +
      'html.helm-directory-open #helm-directory{display:block;}' +
      '#helm-directory .dir-msg{color:var(--text-secondary,#5d5d5f);min-height:20px;margin:8px 0;}' +
      '#helm-directory .dir-msg:empty{display:none;}' +
      '#helm-directory .dir-heading{display:grid;grid-template-columns:auto minmax(0,1fr) 44px;align-items:center;column-gap:8px;margin:0 0 12px;}' +
      '#helm-directory .dir-heading h1{grid-area:1/1;margin:0;white-space:nowrap;}' +
      '#helm-directory .dir-search{grid-area:1/2;justify-self:end;width:100%;min-width:0;max-width:260px;margin:0;}' +
      '#helm-directory .dir-search-toggle{grid-area:1/3;}' +
      '#helm-directory .dir-search[hidden]{display:none;}' +
      '#helm-directory .dir-search input{box-sizing:border-box;display:block;width:100%;max-width:none;min-height:44px;padding:8px 14px;font-size:16px;border:1px solid var(--border,#e1e1e1);border-radius:12px;background:var(--surface-muted,#f3f3f4);color:inherit;}' +
      '#helm-directory .dir-footer{display:flex;justify-content:flex-end;margin-top:12px;}' +
      '@media (max-width:680px), (hover:none) and (pointer:coarse) and (max-width:950px){#helm-directory .dir-footer{display:none;}}' +
      '#helm-directory .dir-meta{display:flex;flex-direction:column;align-items:center;gap:3px;}' +
      '#helm-directory .dir-date.dir-note{margin:0;font-size:12px;line-height:1.25;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
      '#helm-directory .dir-table{width:100%;border-collapse:separate;border-spacing:0;background:var(--surface,#fff);border:1px solid var(--border,#e1e1e1);border-radius:14px;overflow:hidden;}' +
      '#helm-directory .dir-table th{background:var(--surface-muted,#f3f3f4);color:var(--text-primary,#1b1b1b);font-weight:600;padding:12px 14px;text-align:left;border-bottom:1px solid var(--border,#e1e1e1);}' +
      '#helm-directory .dir-table td{padding:12px 14px;text-align:left;border-bottom:1px solid var(--border,#e1e1e1);}' +
      '#helm-directory .dir-table tr:last-child td{border-bottom:none;}' +
      '#helm-directory .dir-table tr:nth-child(even) td{background:var(--surface-muted,#f3f3f4);}' +
      '#helm-directory .dir-list{display:none;list-style:none;padding:0;margin:0;}' +
      '#helm-directory .dir-import{position:relative;flex:none;}' +
      '#helm-directory .dir-search-toggle,#helm-directory .dir-import button{display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid var(--border,#d2d2d7);border-radius:10px;background:var(--surface-muted,#f5f5f7);color:var(--text-primary,#1d1d1f);touch-action:manipulation;flex:0 0 44px;cursor:pointer;}' +
      '#helm-directory .dir-search-toggle:focus-visible,#helm-directory .dir-import button:focus-visible{outline:2px solid currentColor;outline-offset:2px;}' +
      /* 網頁版小卡片（2026-12-24 使用者：同舟改跟千帆一樣小卡片，手機不動）：
         >680px 隱藏表格，改千帆式 auto-fill 340px 小卡；<=680px 維持原手機卡。 */
      '@media (min-width:681px){' +
      '#helm-directory .dir-table{display:none;}' +
      '#helm-directory .dir-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:10px;align-items:start;padding-bottom:16px;}' +
      '#helm-directory .dir-person{box-sizing:border-box;display:flex;align-items:center;gap:12px;min-width:0;min-height:68px;padding:12px 14px;border:1px solid var(--border,#e1e1e1);border-radius:16px;background:var(--surface,#fff);color:var(--text-primary,#1d1d1f);}' +
      '#helm-directory .dir-avatar{flex:0 0 44px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:18px;font-weight:700;line-height:1;}' +
      '#helm-directory .dir-main{flex:1 1 auto;min-width:0;}' +
      '#helm-directory .dir-name-row{display:flex;align-items:baseline;gap:8px;min-width:0;}' +
      '#helm-directory .dir-person h2{flex:0 0 auto;margin:0;font-size:1.0625rem;line-height:1.3;font-weight:700;white-space:nowrap;}' +
      '#helm-directory .dir-person .dir-title{flex:0 100 auto;min-width:0;margin:0;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '#helm-directory .dir-sub{display:flex;align-items:center;gap:8px;min-width:0;margin-top:2px;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '#helm-directory .dir-ext,#helm-directory .dir-mobile{flex:none;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
      '#helm-directory .dir-en{flex:0 1 auto;min-width:0;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '#helm-directory .dir-call{flex:0 0 44px;width:44px;height:44px;margin-left:auto;display:grid;place-items:center;border-radius:50%;background:rgba(48,209,88,.16);color:#30d158;text-decoration:none;}' +
      '#helm-directory .dir-call:focus-visible{outline:2px solid currentColor;outline-offset:2px;}' +
      '#helm-directory .dir-call svg{display:block;}' +
      '}' +
      '@media (max-width:680px){' +
      '#helm-directory{overflow:auto;min-width:0;background:var(--bg,#f5f5f7);}' +
      '#helm-directory .hw-page{box-sizing:border-box;width:100%;min-width:0;padding:16px 16px max(24px,env(safe-area-inset-bottom));}' +
      '#helm-directory .dir-search{width:calc(100% - 12px);max-width:160px;}' +
      '#helm-directory .dir-heading h1{font-size:clamp(20px,6.5vw,28px);line-height:1.2;}' +
      '#helm-directory .dir-search input{padding-inline:8px;}' +
      '#helm-directory .dir-table{display:none;}' +
      '#helm-directory .dir-list{display:grid;gap:10px;}' +
      '#helm-directory .dir-person{box-sizing:border-box;display:flex;align-items:center;gap:12px;min-width:0;padding:12px 14px;border:1px solid var(--border,#e1e1e1);border-radius:16px;background:var(--surface,#fff);color:var(--text-primary,#1d1d1f);}' +
      '#helm-directory .dir-avatar{flex:0 0 44px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:18px;font-weight:700;line-height:1;}' +
      '#helm-directory .dir-main{flex:1 1 auto;min-width:0;}' +
      '#helm-directory .dir-name-row{display:flex;align-items:baseline;gap:8px;min-width:0;}' +
      '#helm-directory .dir-person h2{flex:0 0 auto;margin:0;font-size:1.0625rem;line-height:1.3;font-weight:700;white-space:nowrap;}' +
      '#helm-directory .dir-person .dir-title{flex:0 100 auto;min-width:0;margin:0;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '#helm-directory .dir-sub{display:flex;align-items:center;gap:8px;min-width:0;margin-top:2px;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;}' +
      '#helm-directory .dir-ext{flex:none;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
      '#helm-directory .dir-mobile{display:none;}' +
      '#helm-directory .dir-en{flex:0 1 auto;min-width:0;color:var(--text-secondary,#555);font-size:.8125rem;line-height:1.35;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '#helm-directory .dir-call{flex:0 0 44px;width:44px;height:44px;margin-left:auto;display:grid;place-items:center;border-radius:50%;background:rgba(48,209,88,.16);color:#30d158;text-decoration:none;touch-action:manipulation;}' +
      '#helm-directory .dir-call:focus-visible{outline:2px solid currentColor;outline-offset:2px;}' +
      '#helm-directory .dir-call svg{display:block;}' +
      '}' +
      '#helm-directory .dir-note{color:var(--text-secondary,#5d5d5f);font-size:13px;}';
    (document.head || document.documentElement).appendChild(dirStyleEl);
  }
  function dirClean(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max || 200); }
  /* 解析分機表(純函式,smoke 可測):唯一來源是上傳的 xls,不混舊資料。 */
  function dirParseRows(rows) {
    var head = (rows[0] || []).map(function (h) { return String(h); });
    var out = [], i, r;
    var groupStarts = [];
    for (i = 0; i < head.length - 1; i++) { if (head[i].indexOf('職') !== -1 && head[i + 1].indexOf('姓名') !== -1) groupStarts.push(i); }
    if (groupStarts.length) {
      groupStarts.forEach(function (g) {
        var dept = '';
        for (r = 1; r < rows.length; r++) {
          var row = rows[r] || [], cell = function (k) { return dirClean(g + k < row.length ? row[g + k] : ''); };
          var title = cell(0), name = cell(1), en = cell(2), ext = cell(3), mobile = cell(4);
          if (title && !name && !ext && !mobile) { dept = title.split(/\s+/).join(' '); continue; }
          if (!name) continue;
          out.push({ name: name, title: title, department: dept, phone: ext + (mobile ? ' · ' + mobile : ''), email: '', note: en });
        }
      });
    } else {
      function col(names) { for (var i2 = 0; i2 < head.length; i2++) { for (var j2 = 0; j2 < names.length; j2++) { if (head[i2].indexOf(names[j2]) !== -1) return i2; } } return -1; }
      var ci = { name: col(['姓名', '名稱', 'name']), title: col(['職稱', 'title']), department: col(['部門', 'department']), phone: col(['電話', '分機', 'phone']), email: col(['信箱', '郵件', 'email']), note: col(['備註', 'note']) };
      if (ci.name < 0) return { rows: [], recognized: false };
      for (r = 1; r < rows.length; r++) {
        var rw = rows[r] || [], nm = dirClean(rw[ci.name]);
        if (!nm) continue;
        out.push({ name: nm, title: ci.title >= 0 ? dirClean(rw[ci.title]) : '', department: ci.department >= 0 ? dirClean(rw[ci.department]) : '', phone: ci.phone >= 0 ? dirClean(rw[ci.phone], 60) : '', email: ci.email >= 0 ? dirClean(rw[ci.email]) : '', note: ci.note >= 0 ? dirClean(rw[ci.note]) : '' });
      }
    }
    var seenKey = {};
    out = out.filter(function (e) {
      var k = e.name + '|' + (e.note || '') + '|' + (e.phone || '');
      if (seenKey[k]) return false;
      seenKey[k] = true;
      return true;
    });
    return { rows: out, recognized: true };
  }
  /* 匯入防呆:空檔、認不出格式、或筆數不到現有一半(多半選錯檔)都不覆蓋現有名錄。 */
  function dirValidateImport(parsed, existingCount) {
    if (!parsed || !parsed.recognized) return '這個檔案看起來不是分機表，保留現有名錄。';
    if (!parsed.rows.length) return '檔案沒有可匯入的分機表資料，保留現有名錄。';
    if (existingCount > 0 && parsed.rows.length * 2 < existingCount) return '檔案只有 ' + parsed.rows.length + ' 筆，現有名錄有 ' + existingCount + ' 筆，怕選錯檔，先保留現有名錄。';
    var withPhone = parsed.rows.filter(function (e) { return e.phone; }).length;
    if (withPhone * 2 < parsed.rows.length) return '檔案裡大半沒有分機或手機，怕欄位對不上，先保留現有名錄。';
    return '';
  }
  var dirImporting = false;
  function dirImport(file) {
    if (dirImporting) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) { dirState.status = '請選分機表檔案（xls／xlsx／csv），保留現有名錄。'; dirRender(); return; }
    if (file.size > 20 * 1024 * 1024) { dirState.status = '檔案太大了，保留現有名錄。'; dirRender(); return; }
    dirImporting = true;
    dirState.status = '匯入中…';
    dirRender();
    var fail = function (msg) { dirImporting = false; dirState.status = msg; dirRender(); };
    var done = function (wb) {
      try {
        var ws = wb.Sheets[wb.SheetNames[0]];
        var rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        var parsed = dirParseRows(rows);
        var existing = (dirState.entries || []).length;
        var problem = dirValidateImport(parsed, existing);
        if (problem) { fail(problem); return; }
        var out = parsed.rows;
        var srcDate = '';
        for (var dr = 0; dr < rows.length && !srcDate; dr++) {
          for (var dc = 0; dc < (rows[dr] || []).length; dc++) {
            var m = String(rows[dr][dc] || '').match(/更新日期[：:]\s*(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/);
            if (m) { srcDate = m[1]; break; }
          }
        }
        if (!srcDate) { var fm = (file.name || '').match(/(20\d{2})[.\-_]?(\d{2})[.\-_]?(\d{2})/); if (fm) srcDate = fm[1] + '.' + fm[2] + '.' + fm[3]; }
        bridgeRpc('helm_directory_import_v1', { p_rows: out, p_source_date: srcDate }).then(function (res) {
          dirImporting = false;
          var imported = res && typeof res.imported === 'number' ? res.imported : null;
          dirState.notice = imported === out.length
            ? '匯入完成，共 ' + imported + ' 筆。'
            : '匯入結果筆數對不上（送出 ' + out.length + ' 筆，伺服器回 ' + (imported == null ? '不明' : imported) + ' 筆），請確認名錄內容。';
          dirLoad();
        }).catch(function () { fail('匯入失敗，保留現有名錄，請稍後再試。'); });
      } catch (e) { fail('檔案讀不懂，保留現有名錄。'); }
    };
    var read = function (buf) {
      try { done(XLSX.read(buf, { type: 'array' })); } catch (e) { fail('檔案讀不懂，保留現有名錄。'); }
    };
    var fr = new FileReader();
    fr.onload = function () {
      if (window.XLSX) { read(fr.result); return; }
      var sc = document.createElement('script');
      sc.src = './assets/xlsx.full.min.js';
      sc.onload = function () { read(fr.result); };
      sc.onerror = function () { fail('匯入元件載入失敗，保留現有名錄。'); };
      document.head.appendChild(sc);
    };
    fr.onerror = function () { fail('檔案讀取失敗，保留現有名錄。'); };
    fr.readAsArrayBuffer(file);
  }
  function dirLoad() {
    dirState.status = '讀取中…';
    dirRender();
    bridgeRpc('helm_directory_read_v1', {}).then(function (r) {
      dirState.entries = (r && r.entries) || [];
      dirState.sourceDate = (r && r.source_date) || '';
      dirState.status = dirState.notice || '';
      dirRender();
    }).catch(function () {
      dirState.entries = [];
      dirState.status = '同舟名錄目前無法使用，請稍後再試。';
      dirRender();
    });
  }
  function dirRender() {
    if (!dirRoot || !dirRoot.isConnected) return;
    var oldFocus = dirRoot.contains(document.activeElement) ? document.activeElement : null;
    var refocusSearch = oldFocus && oldFocus.matches('.dir-search input');
    var refocusToggle = oldFocus && oldFocus.matches('.dir-search-toggle');
    dirRoot.textContent = '';
    var msg = el('p', { class: 'dir-msg', role: 'status', text: dirState.status });
    var importRow = null;
    var isAdmin = window.__helmAccessIsAdmin && window.__helmAccessIsAdmin();
    var searchInput = el('input', { type: 'search', placeholder: '搜尋名錄', 'aria-label': '搜尋同舟名錄', 'aria-description': '可搜尋姓名、分機或手機號碼' });
    var searchRegion = el('div', { class: 'dir-search', id: 'helm-directory-search', hidden: '' }, [searchInput]);
    var iconNS = 'http://www.w3.org/2000/svg';
    var searchIcon = document.createElementNS(iconNS, 'svg');
    Object.entries({'viewBox':'0 0 24 24',width:'21',height:'21','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round'}).forEach(function (entry) { searchIcon.setAttribute(entry[0], entry[1]); });
    var searchPath = document.createElementNS(iconNS, 'path');
    var magnifier = 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.75 4.25L20 20';
    searchPath.setAttribute('d', magnifier);
    searchIcon.appendChild(searchPath);
    var searchToggle = el('button', { class: 'dir-search-toggle', type: 'button', 'aria-label': '展開搜尋', 'aria-expanded': 'false', 'aria-controls': searchRegion.id }, [searchIcon]);
    function paintSearch(open) {
      searchRegion.hidden = !open;
      searchToggle.setAttribute('aria-expanded', String(open));
      searchToggle.setAttribute('aria-label', open ? '收起搜尋' : '展開搜尋');
      searchPath.setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : magnifier);
    }
    function setSearchOpen(open) {
      dirSearchOpen = open;
      paintSearch(open);
      if (open) { searchInput.focus({ preventScroll: true }); }
      else { dirSearchQuery = searchInput.value = ''; renderRows(''); searchToggle.focus({ preventScroll: true }); }
    }
    searchToggle.addEventListener('click', function () { setSearchOpen(searchRegion.hidden); });
    function escapeSearch(e) {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229 || searchRegion.hidden) return;
      e.preventDefault(); e.stopPropagation(); setSearchOpen(false);
    }

    var table = el('table', { class: 'dir-table' });
    var thead = el('thead', {});
    var headRow = el('tr', {});
    ['職稱', '姓名', '英文名', '分機', '手機號碼'].forEach(function (h) { headRow.appendChild(el('th', { text: h })); });
    thead.appendChild(headRow);
    var tbody = el('tbody', {});
    var cards = el('ul', { class: 'dir-list', role: 'list', 'aria-label': '同舟名錄' });
    function phones(x) {
      var p = String(x.phone || '').split(' · ');
      var ext = (p[0] || '').trim(), mobile = (p[1] || '').trim();
      if (!mobile && /^09[0-9]{8}$/.test(ext.replace(/[()\s-]/g, ''))) { mobile = ext; ext = ''; }
      return [ext, mobile];
    }
    function rowCells(x, parts) {
      var tr = el('tr', {}, [x.title, x.name, x.note, parts[0], parts[1]].map(function (v) { return el('td', { text: v || '' }); }));
      return tr;
    }
    var dirAvatarGradients = [
      'linear-gradient(135deg,#0a84ff,#5e5ce6)',
      'linear-gradient(135deg,#30d158,#0a84ff)',
      'linear-gradient(135deg,#ff9f0a,#ff375f)',
      'linear-gradient(135deg,#bf5af2,#ff375f)',
      'linear-gradient(135deg,#64d2ff,#30d158)',
      'linear-gradient(135deg,#ffd60a,#ff9f0a)'
    ];
    function personCard(x, parts) {
      var name = x.name || '未命名';
      var hash = 0;
      for (var ci = 0; ci < name.length; ci++) hash = (hash * 31 + name.charCodeAt(ci)) >>> 0;
      // !important: helm-ui-extras avatars() recolors every [class*=avatar] and
      // would overwrite this per-person gradient with a single flat color.
      var avatar = el('div', { class: 'dir-avatar', 'aria-hidden': 'true', style: 'background:' + dirAvatarGradients[hash % dirAvatarGradients.length] + ' !important;', text: Array.from(name)[0] || '?' });
      var nameRow = el('div', { class: 'dir-name-row' }, [el('h2', { text: name })]);
      if (x.title) {
        /* 長職稱簡短顯示不擋名字:只秀第一段(暨/兼之後省略),完整職稱放 title 提示。 */
        var shortTitle = String(x.title).split(/暨|兼|、|，|,/)[0].trim() || String(x.title);
        nameRow.appendChild(el('p', { class: 'dir-title', text: shortTitle, title: x.title }));
      }
      if (x.note) nameRow.appendChild(el('span', { class: 'dir-en', text: x.note }));
      var main = el('div', { class: 'dir-main' }, [nameRow]);
      var sub = el('div', { class: 'dir-sub' });
      if (parts[0]) sub.appendChild(el('span', { class: 'dir-ext', text: '\u260e 分機 ' + parts[0] }));
      if (parts[1]) sub.appendChild(el('span', { class: 'dir-mobile', text: parts[1] }));
      if (sub.childNodes.length) main.appendChild(sub);
      var card = el('li', { class: 'dir-person' }, [avatar, main]);
      var dial = String(parts[1] || '').replace(/[()\s.-]/g, '');
      if (/^\+?[0-9]{7,15}$/.test(dial)) {
        var callIcon = document.createElementNS(iconNS, 'svg');
        Object.entries({'viewBox':'0 0 24 24',width:'22',height:'22','aria-hidden':'true',fill:'currentColor'}).forEach(function (entry) { callIcon.setAttribute(entry[0], entry[1]); });
        var callPath = document.createElementNS(iconNS, 'path');
        callPath.setAttribute('d', 'M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z');
        callIcon.appendChild(callPath);
        card.appendChild(el('a', { class: 'dir-call', href: 'tel:' + dial, 'aria-label': '撥打' + name + '的手機' }, [callIcon]));
      }
      return card;
    }
    function renderRows(filter) {
      tbody.textContent = ''; cards.textContent = '';
      var q = (filter || '').trim().toLowerCase(), digits = /^[0-9+().\s-]+$/.test(q) ? q.replace(/[^0-9]/g, '') : '';
      var tr = document.createDocumentFragment(), list = document.createDocumentFragment();
      (dirState.entries || []).forEach(function (x) {
        var parts = phones(x);
        /* 顯示層隱藏沒分機且沒手機的列(列表與搜尋都不顯示);資料保留,匯入整批取代自動套用 */
        if (!parts[0] && !parts[1]) return;
        var hay = [x.name, x.phone, x.note, x.title].join(' ').toLowerCase();
        if (q && hay.indexOf(q) === -1 && !(digits && parts.some(function (part) { return part.replace(/[^0-9]/g, '').indexOf(digits) !== -1; }))) return;
        tr.appendChild(rowCells(x, parts)); list.appendChild(personCard(x, parts));
      });
      if (!tr.childNodes.length && !dirState.status) {
        var empty = (dirState.entries && dirState.entries.length) ? '沒有符合的資料。' : '名錄尚未建立，等待艦長匯入。';
        tr.appendChild(el('tr', {}, [el('td', { colspan: '5', class: 'dir-note', text: empty })]));
        list.appendChild(el('li', { class: 'dir-note', text: empty }));
      }
      tbody.appendChild(tr); cards.appendChild(list);
    }
    searchInput.addEventListener('input', function () { dirSearchQuery = searchInput.value; renderRows(dirSearchQuery); });
    table.appendChild(thead); table.appendChild(tbody);
    if (isAdmin) {
      var fi = el('input', { type: 'file', accept: '.xlsx,.xls,.csv', style: 'display:none;' });
      fi.addEventListener('change', function () { var f = fi.files && fi.files[0]; fi.value = ''; if (f) dirImport(f); });
      var importLabel = '匯入 xls 更新名錄';
      var icon = document.createElementNS(iconNS, 'svg');
      Object.entries({'viewBox':'0 0 24 24',width:'21',height:'21','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round'}).forEach(function (entry) { icon.setAttribute(entry[0], entry[1]); });
      var arcs = document.createElementNS(iconNS, 'path');
      arcs.setAttribute('d', 'M20.2 10a8.3 8.3 0 0 0-14-4.1L3 9m0-5v5h5m-4.2 5a8.3 8.3 0 0 0 14 4.1L21 15m0 5v-5h-5');
      icon.appendChild(arcs);
      var importButton = el('button', { type: 'button', 'aria-label': importLabel, onclick: function () { fi.click(); } }, [icon]);
      importRow = el('div', { class: 'dir-import' }, [importButton, fi]);
    }
    searchInput.value = dirSearchQuery;
    paintSearch(dirSearchOpen);
    renderRows(dirSearchQuery);
    var dateNote = dirState.sourceDate ? el('time', { class: 'dir-note dir-date', 'aria-label': '資料更新日期：' + dirState.sourceDate, text: dirState.sourceDate }) : null;
    var main = el('main', { class: 'hw-page' }, [
      el('header', { class: 'hw-heading dir-heading' }, [el('h1', { text: '同舟名錄' }), searchRegion, searchToggle]),
      msg
    ]);
    main.addEventListener('keydown', escapeSearch);
    main.appendChild(table); main.appendChild(cards);
    if (dateNote || importRow) main.appendChild(el('footer', { class: 'dir-footer' }, [el('div', { class: 'dir-meta' }, [importRow, dateNote])]));
    dirRoot.appendChild(main);
    if (refocusSearch && dirSearchOpen) searchInput.focus({ preventScroll: true });
    else if (refocusToggle) searchToggle.focus({ preventScroll: true });
  }
  function dirOpen() {
    dirEnsureStyle();
    var board = document.querySelector('section.tf-board');
    if (!board || !board.parentElement) return;
    if (!dirRoot || !dirRoot.isConnected) {
      dirRoot = el('section', { id: 'helm-directory', class: 'tf-board' });
      board.parentElement.insertBefore(dirRoot, board.nextSibling);
    }
    document.documentElement.classList.add('helm-directory-open');
    dirNavBtn = document.getElementById('helm-directory-nav');
    if (dirNavBtn) dirNavBtn.setAttribute('aria-current', 'page');
    dirLoad();
    var bd = document.querySelector('button.helm-backdrop'); if (bd && bd.getBoundingClientRect().width > 0) bd.click();
  }
  function dirClose() {
    if (!document.documentElement.classList.contains('helm-directory-open')) return;
    document.documentElement.classList.remove('helm-directory-open');
    dirSearchOpen = false; dirSearchQuery = '';
    if (dirNavBtn) dirNavBtn.removeAttribute('aria-current');
  }
  document.addEventListener('click', function (e) {
    var other = e.target.closest && e.target.closest('aside.tf-nav > button, aside.tf-nav > a');
    if (other && other.id !== 'helm-directory-nav') dirClose();
  }, true);
  window.__helmDirectory = {
    ensureNav: dirEnsureNav,
    open: dirOpen,
    close: dirClose,
    parseRows: dirParseRows,
    validateImport: dirValidateImport
  };
  dirEnsureNav();
})();
