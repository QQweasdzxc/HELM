/* HELM sidebar order. CSS flex order leaves the sidebar DOM order intact.
   Legacy preferences are read in memory. Only a changed drag writes v2. */
(function () {
  if (window.__helmNavOrder) return; window.__helmNavOrder = 1;
  var KEY = 'helm.nav-order.v2', OLD_KEY = 'helm.nav-order.v1';
  var css = '.tf-nav>button.helm-fn{position:relative;}'
    + '.tf-nav>button.helm-fn{padding-right:40px;}'
    + '.tf-nav>a.helm-erpnext-entry{position:relative;padding-right:40px;margin-top:0;margin-bottom:0;}'
    + '.tf-nav .helm-ic{display:inline-grid;place-items:center;width:20px;flex:0 0 20px;vertical-align:middle;color:inherit;}.tf-nav .helm-ic>svg{display:block;pointer-events:none;}.tf-nav .helm-ic>span{display:none;}'
    + '.tf-nav details.helm-projects[data-project-group=human]>summary{position:relative;padding-right:34px;}'
    + '.tf-nav .helm-nav-handle{position:absolute;inset:0 0 0 auto;width:52px;cursor:grab;touch-action:none;color:currentColor;}'
    + '.tf-nav .helm-nav-handle::after{content:"\\283F";position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:.35;font-size:17px;line-height:1;transition:opacity .15s;}'
    + '@media (hover:hover){.tf-nav .helm-nav-handle:hover::after{opacity:.8;}}'
    + '@media (hover:none){.tf-nav .helm-nav-handle{width:44px;}.tf-nav .helm-nav-handle::after{opacity:.4;}}'
    + '.tf-nav .helm-nav-dragging>.helm-nav-handle{cursor:grabbing;}'
    + '.tf-nav .helm-nav-dragging>.helm-nav-handle::after{opacity:.8;}'
    + '.tf-nav .helm-nav-dragging{outline:2px dashed currentColor;outline-offset:-2px;}'
    + 'details.helm-projects[data-project-group=ai]{display:none !important;}'
    + '.tf-nav .helm-project-link span,.tf-nav .helm-project-link{white-space:nowrap;}'
    + '.tf-nav .helm-project-link span{overflow:hidden;text-overflow:ellipsis;min-width:0;}'
    + '.board-column .column-empty{flex:0 0 auto !important;align-self:stretch !important;height:auto !important;min-height:0 !important;margin:10px 6px;padding:22px 12px;border:1px dashed rgba(157,201,212,.35);border-radius:10px;text-align:center;font-size:13px !important;color:var(--helm-board-empty) !important;opacity:.85;}'
    + '.board-column .column-empty::after{content:"按上方 + 新增任務";display:block;margin-top:6px;font-size:11px;opacity:.65;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function sess() { return window.HelmPrefs ? window.HelmPrefs.session() : null; }
  function cloudPush(s, value) {
    if (!s || !window.HelmPrefs) return;
    /* 經單一入口寫入並讀回確認;失敗由入口顯示繁中常駐提示,本機順序已保留 */
    window.HelmPrefs.set('nav-order-v2', value, { session: s, label: '導航順序' }).catch(function () {});
  }
  function aside() { return document.querySelector('aside.tf-nav'); }
  function label(b) { return (b.textContent || '').replace(/^[^一-龥A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim().replace('航行日誌', '工時與日曆').replace('ERP 庫存設備（舊版）', 'ERP 庫存設備'); }
  function parts(a) {
    var kids = [].slice.call(a.children), si = -1, i;
    for (i = 0; i < kids.length; i++) if (kids[i].classList.contains('helm-project-search')) { si = i; break; }
    if (si < 0) return null;
    var btns = kids.filter(function (k, idx) { return k.id === 'helm-directory-nav' || k.id === 'helm-sailor-nav' || k.id === 'helm-skyeyes-nav' || k.id === 'helm-brain-nav' || k.id === 'helm-today-nav' || k.id === 'helm-atlas-nav' || k.id === 'helm-access-open' || (idx < si && (k.tagName === 'BUTTON' || k.classList.contains('helm-erpnext-entry'))); });
    var proj = kids.filter(function (k, idx) { return idx === si || (idx > si && k.matches('.helm-project-navigation, details.helm-projects')); });
    var brand = kids.filter(function (k) { return k.classList.contains('helm-brand'); });
    var foot = kids.filter(function (k) { return k.classList.contains('helm-nav-footer'); });
    return { btns: btns, proj: proj, brand: brand, foot: foot };
  }
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function validV2(value) {
    return value && value.v === 2 && Array.isArray(value.units) && value.units.every(function (key) {
      return typeof key === 'string';
    });
  }
  function validV1(value) {
    return value && typeof value === 'object' && !Array.isArray(value)
      && (value.blocks == null || (Array.isArray(value.blocks) && value.blocks.length === 2
        && value.blocks.includes('F') && value.blocks.includes('P')))
      && (value.fn == null || (Array.isArray(value.fn) && value.fn.every(function (name) { return typeof name === 'string'; })));
  }

  var scope, cloudKey, drag = null, suppressUntil = 0, suppressedRow = null;
  function localKey(session) { return session ? KEY + ':' + session.u : KEY; }
  function currentScope(session) {
    var key = localKey(session);
    if (scope && scope.key === key) return scope;
    var v2 = load(key);
    if (!validV2(v2)) v2 = null;
    var v1 = v2 ? null : load(OLD_KEY);
    scope = { key: key, v2: v2, v1: validV1(v1) ? v1 : null, changed: false };
    // A local change in another tab must not be replaced by a fresh cloud read.
    if (key !== cloudKey) {
      cloudKey = key;
      if (session && window.HelmPrefs) cloudPull(session, scope);
    }
    return scope;
  }
  async function cloudPull(session, active) {
    if (!window.HelmPrefs) return;
    try {
      var value = await window.HelmPrefs.get('nav-order-v2', { session: session, label: '導航順序' });
      if (active !== scope || active.changed || active.key !== localKey(sess())) return;
      if (value != null) {
        if (validV2(value) && JSON.stringify(value.units) !== JSON.stringify(active.v2 && active.v2.units)) {
          active.v2 = value;
          sched();
        }
      } else if (!active.v2) {
        var legacy = await window.HelmPrefs.get('nav-order', { session: session, label: '導航順序' });
        if (active !== scope || active.changed || active.key !== localKey(sess())) return;
        if (legacy && validV1(legacy)) {
          active.v1 = legacy;
          sched();
        }
      }
    } catch (e) {}
  }

  function unitMap(p) {
    var units = new Map();
    p.btns.forEach(function (button) {
      if ((button.textContent || '').indexOf('ERP 庫存設備') >= 0) { button.style.display = 'none'; return; }
      button.classList.add('helm-fn');
      units.set('fn:' + label(button), { children: [button], row: button });
    });
    var summarySelector = 'details.helm-projects[data-project-group=human] > summary';
    var summary = p.proj.map(function (el) {
      return el.matches('details.helm-projects[data-project-group=human]')
        ? el.querySelector(':scope > summary') : el.querySelector(summarySelector);
    }).find(Boolean);
    units.set('projects', { children: p.proj, row: summary });
    return units;
  }
  function currentNavKey(key) {
    if (key === 'fn:金銀島') return 'fn:海門望潮';
    if (key === 'fn:廠商清單') return 'fn:千帆名錄';
    if (key === 'fn:上帝之眼') return 'fn:光明之眼';
    return key;
  }
  function orderedKeys(units, active) {
    var fns = Array.from(units.keys()).filter(function (key) { return key.startsWith('fn:'); });
    if (!active.v2) {
      var legacy = active.v1;
      var saved = legacy && legacy.fn ? legacy.fn.map(function (name) { return currentNavKey('fn:' + name); }) : [];
      var functions = saved.concat(fns);
      var si2 = functions.indexOf('fn:小水手'), ai2 = functions.indexOf('fn:空橋');
      if (si2 >= 0 && ai2 >= 0 && si2 !== ai2 + 1) { functions.splice(si2, 1); functions.splice(functions.indexOf('fn:空橋') + 1, 0, 'fn:小水手'); }
      /* 靠港與船員第 9 箱:預設空橋後、extra(小水手/光明之眼/共同大腦)前(2026-12-28) */
      var ti2 = functions.indexOf('fn:今日甲板');
      if (ti2 > 0) { functions.splice(ti2, 1); functions.unshift('fn:今日甲板'); }
      var hi2 = functions.indexOf('fn:靠港與船員');
      if (hi2 >= 0 && ai2 >= 0) { functions.splice(hi2, 1); functions.splice(functions.indexOf('fn:空橋') + 1, 0, 'fn:靠港與船員'); }
      var legacyKeys = Array.from(new Set(legacy && legacy.blocks && legacy.blocks[0] === 'P'
        ? ['projects'].concat(functions) : functions.concat('projects'))).filter(function (key) { return units.has(key); });
      /* 今日甲板是每日入口:新功能預設左欄最上,之後可拖曳改位(2026-12-28) */
      var lt = legacyKeys.indexOf('fn:今日甲板');
      if (lt > 0) { legacyKeys.splice(lt, 1); legacyKeys.unshift('fn:今日甲板'); }
      return legacyKeys;
    }
    var keys = Array.from(new Set(active.v2.units.map(currentNavKey))).filter(function (key) { return units.has(key); });
    var fresh = fns.filter(function (key) { return !keys.includes(key); });
    // 新功能預設照左欄順序:靠港與船員(第9箱)排空橋後、extra 前;小水手同錨點;共同大腦排光明之眼後
    fresh.forEach(function (key) {
      var anchor = key === 'fn:靠港與船員' ? keys.indexOf('fn:空橋')
        : key === 'fn:小水手' ? Math.max(keys.indexOf('fn:靠港與船員'), keys.indexOf('fn:空橋'))
        : key === 'fn:共同大腦' ? Math.max(keys.indexOf('fn:光明之眼'), keys.indexOf('fn:靠港與船員'))
        : key === 'fn:山海圖閣' ? Math.max(keys.indexOf('fn:共同大腦'), keys.indexOf('fn:光明之眼'), keys.indexOf('fn:靠港與船員')) : -1;
      var lastFn = keys.reduce(function (last, k, i) { return k.startsWith('fn:') ? i : last; }, -1);
      if (key === 'fn:今日甲板') keys.splice(0, 0, key);
      else keys.splice((anchor >= 0 ? anchor : lastFn) + 1, 0, key);
    });
    if (!keys.includes('projects')) keys.push('projects');
    return keys;
  }
  function place(units, keys) {
    keys.forEach(function (key, index) {
      units.get(key).children.forEach(function (el, i) { el.style.order = String(index * 100 + i); });
    });
  }
  // Prefixes remain in textContent for legacy feature gating and navigation hooks.
  var navIcons = { '▤':'board', '▦':'log', '▩':'vendors', '⛵':'vendors', '◈':'investment', '⧉':'shortcuts', '↗':'shortcuts', '▣':'skyeye', '▥':'skyeye', '⚓':'directory', '⚙':'captain', '◇':'projects', '↻':'refresh', '＄':'finance', '🧒':'sailor' };
  function wrapIcons(a) {
    if (!window.__helmRenderLineIcon) return;
    [].slice.call(a.querySelectorAll('button.helm-fn, a.helm-erpnext-entry, .helm-nav-footer button, .helm-nav-footer a')).forEach(function (row) {
      var first = row.firstChild, raw = first && first.nodeType === 3 ? first.textContent : '', glyph = raw.charAt(0);
      var label = row.textContent.trim();
      var key = navIcons[glyph] || row.dataset.helmNavKey || (/登出/.test(label) ? 'logout' : /帳號/.test(label) && row.closest('.helm-nav-footer') ? 'account' : null);
      if (key && row.dataset.helmNavKey !== key) row.dataset.helmNavKey = key;
      if (row.querySelector(':scope > .helm-ic')) return;
      var svg = key && window.__helmRenderLineIcon(key);
      if (!svg) return;
      var ic = document.createElement('span');
      ic.className = 'helm-ic';
      ic.setAttribute('aria-hidden','true');
      if (navIcons[glyph]) {
        var text = document.createElement('span');
        text.textContent = glyph;
        ic.appendChild(text);
        /* 圖文間距靠 flex gap 統一(8px),文字前不留全形/半形空白,否則無前綴字元的列(小水手/專案)會比其他列貼圖示 */
        first.textContent = raw.slice(1).replace(/^[\s\u3000]+/, '');
      }
      ic.appendChild(svg);
      row.insertBefore(ic, first);
    });
    // 靠港與船員第一層標題:補同套線條圖示,不留無圖示第一層
    [].slice.call(a.querySelectorAll('.helm-nav-footer > .helm-eyebrow')).forEach(function (row) {
      if (!/靠港與船員/.test(row.textContent) || row.querySelector(':scope > .helm-ic')) return;
      var svg = window.__helmRenderLineIcon('account');
      if (!svg) return;
      var ic = document.createElement('span');
      ic.className = 'helm-ic'; ic.setAttribute('aria-hidden','true');
      ic.appendChild(svg);
      row.insertBefore(ic, row.firstChild);
      /* 靠港真入口存在時 footer 標題不重複顯示;eyebrow 被重建也照樣隱藏,不與 access 搶時序(2026-12-28) */
      if (a.querySelector('#helm-access-open')) row.style.setProperty('display', 'none', 'important'); else row.style.display = 'flex';
      row.style.alignItems = 'center'; row.style.gap = '8px';
    });
    // 「專案」第一層:補圖示與其他第一層對齊;子階層(航行設定等)不放圖示
    [].slice.call(a.querySelectorAll('.helm-nav-settings > .helm-ic')).forEach(function (ic) { ic.remove(); });
    [].slice.call(a.querySelectorAll('details.helm-projects > summary')).forEach(function (row) {
      if (row.querySelector(':scope > .helm-ic')) return;
      var svg = window.__helmRenderLineIcon('projects');
      if (!svg) return;
      var ic = document.createElement('span');
      ic.className = 'helm-ic';
      ic.setAttribute('aria-hidden', 'true');
      ic.appendChild(svg);
      row.insertBefore(ic, row.firstChild);
    });
  }
  function apply(a, active) {
    var p = parts(a);
    if (!p) return null;
    wrapIcons(a);
    var units = unitMap(p), keys = orderedKeys(units, active);
    p.brand.forEach(function (el) { el.style.order = '-1'; });
    p.foot.forEach(function (el) { el.style.order = '5000'; });
    units.forEach(function (unit, key) {
      var row = unit.row;
      if (!row) return;
      var handle = row.querySelector(':scope > .helm-nav-handle');
      if (handle) {
        if (handle.dataset.navUnit !== key) handle.dataset.navUnit = key;
        return;
      }
      handle = document.createElement('span');
      handle.className = 'helm-nav-handle';
      handle.dataset.navUnit = key;
      handle.title = '拖曳調整順序';
      handle.setAttribute('aria-hidden', 'true');
      row.appendChild(handle);
    });
    place(units, keys);
    return { units: units, keys: keys };
  }
  function applySched() {
    var a = aside(), active = currentScope(sess());
    if (a && !drag) apply(a, active);
  }
  var sched = window.__helmDomHub ? window.__helmDomHub.on(applySched) : (function () {
    var pend = 0;
    function localSched() {
      if (pend) return;
      pend = requestAnimationFrame(function () { pend = 0; applySched(); });
    }
  /* 融合第6批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
    observeBox('nav-order', document.documentElement, localSched, { childList: true, subtree: true });
    return localSched;
  })();
  window.addEventListener('storage', function (e) {
    if (e.storageArea === localStorage && (e.key === null || e.key.startsWith(KEY))) {
      if (drag) drag.refreshScope = true;
      else scope = null;
    }
    sched();
  });
  sched();

  function hit(e) { return e.target.closest && e.target.closest('aside.tf-nav .helm-nav-handle'); }
  document.addEventListener('touchstart', function (e) {
    if (hit(e)) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || drag) return;
    suppressUntil = 0;
    var handle = hit(e);
    if (!handle) return;
    var active = currentScope(sess());
    var layout = apply(aside(), active);
    if (!layout || !layout.units.has(handle.dataset.navUnit)) return;
    e.stopPropagation();
    drag = {
      active: active, layout: layout, key: handle.dataset.navUnit, row: handle.parentElement,
      id: e.pointerId, y0: e.clientY, keys: layout.keys, moved: false
    };
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
  }, true);
  function midpoint(unit) {
    var top = Infinity, bottom = -Infinity;
    unit.children.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (!rect.height) return;
      top = Math.min(top, rect.top);
      bottom = Math.max(bottom, rect.bottom);
    });
    return (top + bottom) / 2;
  }
  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.abs(e.clientY - drag.y0) <= 4) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.row.classList.add('helm-nav-dragging');
      if (window.__helmDragState) window.__helmDragState.begin('nav-group', drag.row);
    }
    e.preventDefault();
    var others = drag.keys.filter(function (key) { return key !== drag.key; });
    var index = others.filter(function (key) { return e.clientY > midpoint(drag.layout.units.get(key)); }).length;
    others.splice(index, 0, drag.key);
    drag.keys = others;
    place(drag.layout.units, others);
  }, true);
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var finished = drag, session = sess();
    drag = null;
    finished.row.classList.remove('helm-nav-dragging');
    if (window.__helmDragState) window.__helmDragState.end('nav-group', finished.row);
    if (finished.moved) {
      suppressedRow = finished.row;
      suppressUntil = Date.now() + 900;
    }
    if (e.type === 'pointerup' && finished.active === currentScope(session)) {
      if (!finished.refreshScope && finished.keys.some(function (key, i) { return key !== finished.layout.keys[i]; })) {
        var value = { v: 2, units: finished.keys };
        finished.active.v2 = value;
        finished.active.changed = true;
        try { localStorage.setItem(finished.active.key, JSON.stringify(value)); } catch (err) {}
        cloudPush(session, value);
      } else if (!finished.moved && e.pointerType === 'touch') {
        // The handle's touchstart cancels the browser's compatibility click.
        finished.row.click();
      }
    }
    if (finished.refreshScope) scope = null;
    sched();
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  document.addEventListener('click', function (e) {
    if (Date.now() < suppressUntil && suppressedRow.contains(e.target)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
})();
