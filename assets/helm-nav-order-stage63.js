/* HELM nav order (stage63). Drag handles for the sidebar function buttons and the two sidebar blocks.
   Visual order only (CSS flex "order"), saved per device in localStorage "helm.nav-order.v1". No DOM nodes are moved. */
(function () {
  if (window.__helmNavOrder) return; window.__helmNavOrder = 1;
  var KEY = 'helm.nav-order.v1', ZONE = 44;
  var css = '.tf-nav>button.helm-fn,.tf-nav>p.helm-fn-eyebrow{position:relative;}'
    + '.tf-nav>button.helm-fn::after{content:"\\283F";position:absolute;right:12px;top:50%;transform:translateY(-50%);opacity:.45;font-size:18px;line-height:1;}'
    + '.tf-nav>p.helm-fn-eyebrow::after{content:"\\21C5  \\62D6\\66F3\\6574\\500B\\5340\\584A";position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:.55;font-size:12px;letter-spacing:0;text-transform:none;}'
    + '.tf-nav>.helm-nav-dragging{opacity:.65;outline:2px dashed currentColor;outline-offset:-2px;}'
    + '.tf-nav>button.helm-fn{padding-right:40px;}'
    + 'details.helm-projects[data-project-group=ai]{display:none !important;}'
    + '.tf-nav .helm-project-link span,.tf-nav .helm-project-link{white-space:nowrap;}'
    + '.tf-nav .helm-project-link span{overflow:hidden;text-overflow:ellipsis;min-width:0;}'
    + '.board-column .column-empty{flex:0 0 auto !important;align-self:stretch !important;height:auto !important;min-height:0 !important;margin:10px 6px;padding:22px 12px;border:1px dashed rgba(157,201,212,.35);border-radius:10px;text-align:center;font-size:13px !important;color:#b7dbe4 !important;opacity:.85;}'
    + '.board-column .column-empty::after{content:"按上方 + 新增任務";display:block;margin-top:6px;font-size:11px;opacity:.65;}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function aside() { return document.querySelector('aside.tf-nav'); }
  function label(b) { return (b.textContent || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim(); }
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

  function inZone(el, x) { var r = el.getBoundingClientRect(); return r.width > 0 && x >= r.right - ZONE && x <= r.right; }
  function hit(e) {
    var a = aside(); if (!a || a.getBoundingClientRect().width === 0) return null;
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
      var blocks = s.blocks.slice(), fFirst = blocks[0] === 'F';
      if (fFirst && y2 > rp.mid) blocks = ['P', 'F']; else if (!fFirst && y2 < rp.mid) blocks = ['F', 'P'];
      saved.blocks = blocks; saved.fn = saved.fn || s.list.map(label);
      drag.s = apply(drag.a, saved); drag.pending = saved;
    }
  }, true);
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    drag.el.classList.remove('helm-nav-dragging');
    if (drag.pending) save(drag.pending);
    drag = null; suppressUntil = Date.now() + 400; sched();
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  document.addEventListener('click', function (e) {
    if (Date.now() < suppressUntil && hit(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
