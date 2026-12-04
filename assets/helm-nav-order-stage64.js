/* HELM nav order (stage64). Drag handles for the sidebar function buttons and both sidebar blocks
   (function area and the "工作專案" projects area). Visual order only (CSS flex "order").
   Saved per device in localStorage "helm.nav-order.v1" AND synced to public.helm_ui_prefs
   (pref_key "nav-order"): written once when a drag ends, read once when the page loads.
   Cloud value wins when it differs; any cloud failure falls back to local only. No timers, no polling. */
(function () {
  if (window.__helmNavOrder) return; window.__helmNavOrder = 1;
  var KEY = 'helm.nav-order.v1', ZONE = 44;
  var SUPA = 'https://lenpbbhwxyyfwgvjcozf.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  var css = '.tf-nav>button.helm-fn,.tf-nav>p.helm-fn-eyebrow{position:relative;}'
    + '.tf-nav>button.helm-fn::after{content:"\\283F";position:absolute;right:12px;top:50%;transform:translateY(-50%);opacity:0;font-size:18px;line-height:1;transition:opacity .15s;}'
    + '.tf-nav>button.helm-fn:hover::after,.tf-nav>button.helm-fn.helm-nav-dragging::after{opacity:.5;}'
    + '.tf-nav>p.helm-fn-eyebrow::after{content:"\\283F";position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:0;font-size:17px;line-height:1;transition:opacity .15s;}'
    + '.tf-nav>p.helm-fn-eyebrow:hover::after,.tf-nav>p.helm-fn-eyebrow.helm-nav-dragging::after{opacity:.55;}'
    + 'details.helm-projects[data-project-group=human]>summary{position:relative;padding-right:34px;}'
    + 'details.helm-projects[data-project-group=human]>summary::after{content:"\\283F";position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:0;font-size:17px;line-height:1;transition:opacity .15s;}'
    + 'details.helm-projects[data-project-group=human]>summary:hover::after,details.helm-projects[data-project-group=human]>summary.helm-nav-dragging::after{opacity:.55;}'
    + '@media (hover:none){.tf-nav>button.helm-fn::after,.tf-nav>p.helm-fn-eyebrow::after,details.helm-projects[data-project-group=human]>summary::after{opacity:.4;}}'
    + '.tf-nav>.helm-nav-dragging,details.helm-projects>summary.helm-nav-dragging{opacity:.65;outline:2px dashed currentColor;outline-offset:-2px;}'
    + '.tf-nav>button.helm-fn{padding-right:40px;}'
    + 'details.helm-projects[data-project-group=ai]{display:none !important;}'
    + '.tf-nav .helm-project-link span,.tf-nav .helm-project-link{white-space:nowrap;}'
    + '.tf-nav .helm-project-link span{overflow:hidden;text-overflow:ellipsis;min-width:0;}'
    + '.board-column .column-empty{flex:0 0 auto !important;align-self:stretch !important;height:auto !important;min-height:0 !important;margin:10px 6px;padding:22px 12px;border:1px dashed rgba(157,201,212,.35);border-radius:10px;text-align:center;font-size:13px !important;color:#b7dbe4 !important;opacity:.85;}'
    + '.board-column .column-empty::after{content:"按上方 + 新增任務";display:block;margin-top:6px;font-size:11px;opacity:.65;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1') || 'null');
      if (!s || !s.access_token) return null;
      var p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!p.sub || !p.exp || p.exp * 1e3 <= Date.now()) return null;
      return { t: s.access_token, u: p.sub };
    } catch (e) { return null; }
  }
  function cloudPull() {
    var s = sess(); if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs?pref_key=eq.nav-order&select=value', { headers: { apikey: ANON, Authorization: 'Bearer ' + s.t } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var v = j && j[0] && j[0].value;
        if (!v || typeof v !== 'object' || !Array.isArray(v.blocks) || v.blocks.length !== 2) return;
        var cur = load();
        if (JSON.stringify(cur.fn || []) === JSON.stringify(v.fn || []) && JSON.stringify(cur.blocks) === JSON.stringify(v.blocks)) return;
        save({ fn: Array.isArray(v.fn) ? v.fn : [], blocks: v.blocks });
        sched();
      })
      .catch(function () {});
  }
  function cloudPush(st2) {
    var s = sess(); if (!s || !window.fetch) return;
    fetch(SUPA + '/rest/v1/helm_ui_prefs', {
      method: 'POST',
      headers: { apikey: ANON, Authorization: 'Bearer ' + s.t, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: s.u, pref_key: 'nav-order', value: { fn: st2.fn || [], blocks: st2.blocks }, updated_at: new Date().toISOString() })
    }).catch(function () {});
  }
  function aside() { return document.querySelector('aside.tf-nav'); }
  function label(b) { return (b.textContent || '').replace(/^[^一-龥A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim().replace('航行日誌', '工時與日曆'); }
  function parts(a) {
    var kids = [].slice.call(a.children), si = -1, i;
    for (i = 0; i < kids.length; i++) if (kids[i].classList.contains('helm-project-search')) { si = i; break; }
    if (si < 0) return null;
    var eyebrow = null; for (i = 0; i < si; i++) if (kids[i].classList.contains('helm-eyebrow')) { eyebrow = kids[i]; break; }
    var btns = kids.filter(function (k, idx) { return idx < si && k.tagName === 'BUTTON'; });
    var proj = kids.filter(function (k, idx) { return idx >= si && !k.classList.contains('helm-nav-footer'); });
    var brand = kids.filter(function (k) { return k.classList.contains('helm-brand'); });
    var foot = kids.filter(function (k) { return k.classList.contains('helm-nav-footer'); });
    return { eyebrow: eyebrow, btns: btns, proj: proj, brand: brand, foot: foot };
  }
  function orderedBtns(p, saved) {
    var fn = saved.fn || [];
    return p.btns.slice().sort(function (x, y) {
      var ix = fn.indexOf(label(x)), iy = fn.indexOf(label(y));
      if (ix < 0) ix = 999 + p.btns.indexOf(x); if (iy < 0) iy = 999 + p.btns.indexOf(y);
      return ix - iy;
    });
  }
  function apply(a, state) {
    var p = parts(a); if (!p) return null;
    var saved = state || load(), blocks = saved.blocks && saved.blocks.length === 2 ? saved.blocks : ['F', 'P'];
    var list = orderedBtns(p, saved), baseF = blocks.indexOf('F') * 1000 + 100, baseP = blocks.indexOf('P') * 1000 + 100;
    p.brand.forEach(function (e) { e.style.order = '-1'; });
    if (p.eyebrow) { p.eyebrow.style.order = String(baseF); p.eyebrow.classList.add('helm-fn-eyebrow'); }
    list.forEach(function (b, i) { b.style.order = String(baseF + 1 + i); b.classList.add('helm-fn'); });
    p.proj.forEach(function (e, i) { e.style.order = String(baseP + i); });
    p.foot.forEach(function (e) { e.style.order = '5000'; });
    return { p: p, list: list, blocks: blocks };
  }
  var drag = null, suppressUntil = 0, pend = 0;
  function sched() { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; var a = aside(); if (a && !drag) apply(a); }); }
  new MutationObserver(sched).observe(document.documentElement, { childList: true, subtree: true });
  sched();
  cloudPull();

  function inZone(el, x) { var r = el.getBoundingClientRect(); return r.width > 0 && x >= r.right - ZONE && x <= r.right; }
  function projSummary(t) {
    var sm = t && t.closest ? t.closest('details.helm-projects[data-project-group=human]>summary') : null;
    return sm;
  }
  function hit(e) {
    var a = aside(); if (!a || a.getBoundingClientRect().width === 0) return null;
    var sm = projSummary(e.target);
    if (sm && inZone(sm, e.clientX)) return { kind: 'block', el: sm };
    var t = e.target; while (t && t.parentElement !== a) t = t.parentElement;
    if (!t) return null;
    if (t.classList.contains('helm-fn') && inZone(t, e.clientX)) return { kind: 'item', el: t };
    if (t.classList.contains('helm-fn-eyebrow') && inZone(t, e.clientX)) return { kind: 'block', el: t };
    return null;
  }
  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0]; if (!t) return; var h = hit({ target: e.target, clientX: t.clientX }); if (h) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return;
    var h = hit(e); if (!h) return;
    e.preventDefault(); e.stopPropagation();
    suppressUntil = Date.now() + 600;
    var a = aside(), s = apply(a); if (!s) return;
    drag = { kind: h.kind, el: h.el, a: a, s: s, id: e.pointerId, moved: false, y0: e.clientY };
    h.el.classList.add('helm-nav-dragging');
    try { h.el.setPointerCapture(e.pointerId); } catch (x) {}
  }, true);
  function blockRect(els) {
    var t = 1e9, b = -1e9; els.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.height) { t = Math.min(t, r.top); b = Math.max(b, r.bottom); } });
    return { top: t, bottom: b, mid: (t + b) / 2 };
  }
  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (Math.abs(e.clientY - drag.y0) > 4) drag.moved = true;
    if (!drag.moved) return;
    e.preventDefault();
    var s = drag.s, saved = load();
    if (drag.kind === 'item') {
      var others = s.list.filter(function (b) { return b !== drag.el; }), y = e.clientY, idx = 0;
      others.forEach(function (b) { var r = b.getBoundingClientRect(); if (y > r.top + r.height / 2) idx++; });
      others.splice(idx, 0, drag.el);
      saved.fn = others.map(label); saved.blocks = s.blocks;
      drag.s = apply(drag.a, saved); drag.pending = saved;
    } else {
      var f = [s.p.eyebrow].concat(s.list), pr = s.p.proj, rf = blockRect(f), rp = blockRect(pr), y2 = e.clientY;
      var blocks;
      if (drag.el === s.p.eyebrow) blocks = (y2 > rp.mid) ? ['P', 'F'] : ['F', 'P'];
      else blocks = (y2 < rf.mid) ? ['P', 'F'] : ['F', 'P'];
      saved.blocks = blocks; saved.fn = saved.fn || s.list.map(label);
      drag.s = apply(drag.a, saved); drag.pending = saved;
    }
  }, true);
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var moved = drag.moved;
    drag.el.classList.remove('helm-nav-dragging');
    if (drag.pending) { save(drag.pending); cloudPush(drag.pending); }
    drag = null; suppressUntil = Date.now() + (moved ? 900 : 400); sched();
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  document.addEventListener('click', function (e) {
    if (Date.now() >= suppressUntil) return;
    var a = aside();
    if ((a && a.contains(e.target)) || hit(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
