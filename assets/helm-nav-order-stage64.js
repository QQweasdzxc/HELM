/* HELM sidebar order. CSS flex order leaves the sidebar DOM order intact.
   Legacy preferences are read in memory. Only a changed drag writes v2. */
(function () {
  if (window.__helmNavOrder) return; window.__helmNavOrder = 1;
  var KEY = 'helm.nav-order.v2', OLD_KEY = 'helm.nav-order.v1';
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var css = '.tf-nav>button.helm-fn{position:relative;}'
    + '.tf-nav>button.helm-fn{padding-right:40px;}'
    + '.tf-nav>a.helm-erpnext-entry{position:relative;padding-right:40px;margin-top:0;margin-bottom:0;}'
    + '.tf-nav .helm-ic{display:inline-block;width:20px;text-align:center;position:relative;}.tf-nav .helm-ic>svg{position:absolute;inset:50% auto auto 50%;width:14px;height:14px;transform:translate(-50%,-50%);pointer-events:none;overflow:visible;}.tf-nav .helm-ic>span{color:transparent;}'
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
    + '.board-column .column-empty{flex:0 0 auto !important;align-self:stretch !important;height:auto !important;min-height:0 !important;margin:10px 6px;padding:22px 12px;border:1px dashed rgba(157,201,212,.35);border-radius:10px;text-align:center;font-size:13px !important;color:#b7dbe4 !important;opacity:.85;}'
    + '.board-column .column-empty::after{content:"按上方 + 新增任務";display:block;margin-top:6px;font-size:11px;opacity:.65;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (typeof p.sub !== 'string' || !p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function cloudPush(s, value) {
    if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.u, pref_key: 'nav-order-v2', value: value, updated_at: new Date().toISOString() })
    }).catch(function () {});
  }
  function aside() { return document.querySelector('aside.tf-nav'); }
  function label(b) { return (b.textContent || '').replace(/^[^一-龥A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim().replace('航行日誌', '工時與日曆').replace('ERP 庫存設備（舊版）', 'ERP 庫存設備'); }
  function parts(a) {
    var kids = [].slice.call(a.children), si = -1, i;
    for (i = 0; i < kids.length; i++) if (kids[i].classList.contains('helm-project-search')) { si = i; break; }
    if (si < 0) return null;
    var btns = kids.filter(function (k, idx) { return idx < si && (k.tagName === 'BUTTON' || k.classList.contains('helm-erpnext-entry')); });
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

  var scope, cloudKey, drag = null, suppressUntil = 0, suppressedRow = null, pend = 0;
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
      if (session && window.fetch) cloudPull(session, scope);
    }
    return scope;
  }
  async function cloudPull(session, active) {
    async function read(prefKey) {
      var response = await fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.' + prefKey + '&user_id=eq.' + encodeURIComponent(session.u) + '&select=value', {
        headers: { apikey: ANON, Authorization: 'Bearer ' + session.t }
      });
      if (!response.ok) throw new Error('Sidebar preferences unavailable');
      return (await response.json())[0];
    }
    try {
      var row = await read('nav-order-v2');
      if (active !== scope || active.changed || active.key !== localKey(sess())) return;
      if (row) {
        if (validV2(row.value) && JSON.stringify(row.value.units) !== JSON.stringify(active.v2 && active.v2.units)) {
          active.v2 = row.value;
          sched();
        }
      } else if (!active.v2) {
        var legacy = await read('nav-order');
        if (active !== scope || active.changed || active.key !== localKey(sess())) return;
        if (legacy && validV1(legacy.value)) {
          active.v1 = legacy.value;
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
  function orderedKeys(units, active) {
    var fns = Array.from(units.keys()).filter(function (key) { return key.startsWith('fn:'); });
    if (!active.v2) {
      var legacy = active.v1;
      var saved = legacy && legacy.fn ? legacy.fn.map(function (name) { return 'fn:' + name; }) : [];
      var functions = saved.concat(fns);
      return Array.from(new Set(legacy && legacy.blocks && legacy.blocks[0] === 'P'
        ? ['projects'].concat(functions) : functions.concat('projects'))).filter(function (key) { return units.has(key); });
    }
    var keys = Array.from(new Set(active.v2.units)).filter(function (key) { return units.has(key); });
    var lastFn = keys.reduce(function (last, key, i) { return key.startsWith('fn:') ? i : last; }, -1);
    keys.splice(lastFn + 1, 0, ...fns.filter(function (key) { return !keys.includes(key); }));
    if (!keys.includes('projects')) keys.push('projects');
    return keys;
  }
  function place(units, keys) {
    keys.forEach(function (key, index) {
      units.get(key).children.forEach(function (el, i) { el.style.order = String(index * 100 + i); });
    });
  }
  var navIcons = {
    '▤': 'M.75 .75H15.25V15.25H.75ZM4 5H12M4 8H12M4 11H12',
    '▦': 'M.75 .75H15.25V15.25H.75ZM5.5 1V15M10.5 1V15M1 5.5H15M1 10.5H15',
    '▩': 'M.75 .75H15.25V15.25H.75ZM4 5L5 4M4 10L10 4M6 13L13 6M11 13L13 11',
    '◈': 'M8 .75L15.25 8 8 15.25 .75 8ZM8 4.7L11.3 8 8 11.3 4.7 8Z',
    '⧉': 'M.75 .75H10.75V10.75H.75ZM5.25 5.25H15.25V15.25H5.25Z',
    '▣': 'M.75 .75H15.25V15.25H.75ZM4.75 4.75H11.25V11.25H4.75Z',
    '⚙': 'M13.219 6.612L15.198 7.132L15.250 8.000L15.198 8.868L13.219 9.388L12.672 10.708L13.703 12.476L13.127 13.127L12.476 13.703L10.708 12.672L9.388 13.219L8.868 15.198L8.000 15.250L7.132 15.198L6.612 13.219L5.292 12.672L3.524 13.703L2.873 13.127L2.297 12.476L3.328 10.708L2.781 9.388L0.802 8.868L0.750 8.000L0.802 7.132L2.781 6.612L3.328 5.292L2.297 3.524L2.873 2.873L3.524 2.297L5.292 3.328L6.612 2.781L7.132 0.802L8.000 0.750L8.868 0.802L9.388 2.781L10.708 3.328L12.476 2.297L13.127 2.873L13.703 3.524L12.672 5.292ZM10 8a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z'
  };
  function wrapIcons(a) {
    [].slice.call(a.querySelectorAll('button.helm-fn, a.helm-erpnext-entry, .helm-nav-footer button')).forEach(function (row) {
      var first = row.firstChild;
      if (!first || first.nodeType !== 3 || !/^[^一-龥A-Za-z0-9]/.test(first.textContent)) return;
      var glyph = first.textContent.charAt(0), ic = document.createElement('span');
      ic.className = 'helm-ic';
      if (Object.prototype.hasOwnProperty.call(navIcons, glyph)) {
        var ns = 'http://www.w3.org/2000/svg';
        var text = document.createElement('span'), svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
        text.textContent = glyph;
        svg.setAttribute('viewBox', '0 0 16 16');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        path.setAttribute('d', navIcons[glyph]);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('stroke-linejoin', 'round');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);
        ic.append(text, svg);
      } else {
        ic.textContent = glyph;
      }
      first.textContent = first.textContent.slice(1);
      row.insertBefore(ic, first);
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
  function sched() {
    if (pend) return;
    pend = requestAnimationFrame(function () {
      pend = 0;
      var a = aside(), active = currentScope(sess());
      if (a && !drag) apply(a, active);
    });
  }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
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
    drag.moved = true;
    drag.row.classList.add('helm-nav-dragging');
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
