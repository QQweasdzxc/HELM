(function (root) {
  'use strict';
  const core = root.HelmMapSheetCore;
  const label = (seat) => seat.code || seat.rawLabel || String(seat.number);
  const id = /^[a-z0-9-]{1,44}$/;
  function mount(host, api) {
    let site = api.fixedSite || '', selectedSheet = api.fixedSheet ?? null, selectedMap = '', selectedSeat = 0;
    let catalog = [], diagram, selectedCell, request = 0;
    let started = false, seatGeneration = 0;
    let sheetZoom = false, autoPickSheet = false, stopFit = () => {};
    let error = '', status = '', disposed = false;
    const heading = el('h2', '天眼鑑庫儀表板');
    const controls = el('div', '', 'hm-controls');
    const content = el('div', '', 'hm-content');
    const feedback = el('p', '', 'hm-feedback');
    feedback.setAttribute('role', 'status');
    host.replaceChildren(heading, controls, feedback, content);

    function el(tag, text, cls) {
      const n = document.createElement(tag);
      if (text) n.textContent = text;
      if (cls) n.className = cls;
      return n;
    }
    function button(text, action) {
      const b = el('button', text);
      b.type = 'button'; b.onclick = action;
      return b;
    }
    function select(title, options, value, change) {
      const field = el('label', title);
      const input = el('select'); input.setAttribute('aria-label', title);
      for (const [key, name] of [['', '請選擇'], ...options]) {
        const option = el('option', name); option.value = key; input.append(option);
      }
      input.value = value || ''; input.onchange = () => change(input.value); field.append(input); return field;
    }
    let evidenceCache = null;
    function clearSelection() { ++seatGeneration; selectedMap = ''; selectedSeat = 0; selectedCell = null; }
    function choose(map, seat, cell) {
      ++seatGeneration; selectedMap = map.id; selectedSeat = Number(seat.number); selectedCell = cell || null;
      render();
      const summary = content.querySelector('.hm-detail h3');
      summary?.focus({preventScroll:true});
      if (root.matchMedia('(max-width: 760px)').matches) summary?.scrollIntoView({block:'start'});
    }
    function announce() { feedback.textContent = [error, status].filter(Boolean).join('　'); }
    async function reload() {
      if (disposed || !api.current()) return;
      const seq = ++request;
      const current = () => !disposed && seq === request && api.current();
      const previous = selectedCell; evidenceCache = null;
      status = '正在讀取正式圖資…'; error = ''; announce();
      try {
        const sheets = await api.read('map-catalog');
        if (!current()) return;
        if (!Array.isArray(sheets?.sheets)) throw Error('format');
        catalog = core.catalog(sheets.sheets);
        if (autoPickSheet && selectedSheet === null) {
          const options = catalog.filter(item => !item.ambiguous && item.siteKey === site && item.state === 'ready');
          if (options.length === 1) selectedSheet = options[0].sheetId;
        }
        autoPickSheet = false;
        const found = catalog.find(item => !item.ambiguous && item.sheetId === selectedSheet && item.siteKey === site && item.state === 'ready');
        if (selectedSheet !== null && !found) { selectedSheet = api.fixedSheet ?? null; diagram = null; clearSelection(); if(api.fixedSheet)throw Error('sheet not ready'); }
        if (found) {
          const data = await api.read('map-layout', { sheetId: found.sheetId });
          if (!current()) return;
          if (!core.validLayout(data, found.sheetId)) throw Error('format');
          diagram = data;
          if (previous && selectedCell === previous) {
            selectedCell = verifiedCells().find(c => c.target?.map.id === selectedMap && c.target.number === selectedSeat) || null;
            if (!selectedCell) clearSelection();
          }
        }
      } catch (e) {
        if (!current()) return;
        diagram = null;
        if (selectedSheet !== null) clearSelection();
        if (e.status === 401 || e.status === 403) { catalog = []; error = '目前無權讀取正式圖資。'; }
        else { error = '正式圖資目前無法讀取，請重新讀取。'; }
      }
      status = ''; render();
    }
    function verifiedCells() { return diagram ? core.layoutSeats(diagram.cells, api.model().maps, site) : []; }
    function drawDiagram(cells) {
      const scroller = el('div', '', 'hm-sheet-scroll');
      scroller.tabIndex = 0; scroller.setAttribute('role', 'region'); scroller.setAttribute('aria-label', '正式工作簿圖資');
      const canvas = el('div', '', 'hm-sheet');
      const frame = el('div', '', 'hm-sheet-frame');
      const viewport = el('div', '', 'hm-sheet-viewport');
      const tools = el('div', '', 'hm-sheet-tools');
      const fitButton = button('整張圖', () => mode(false));
      const zoomButton = button('放大看座位', () => mode(true));
      tools.append(fitButton, zoomButton);
      canvas.style.width = diagram.width + 'px'; canvas.style.height = diagram.height + 'px';
      function fit() {
        if (!scroller.isConnected || !diagram) return;
        const scale = sheetZoom ? Math.min(1, Math.max(.72, scroller.clientWidth / diagram.width)) : Math.min(1, scroller.clientWidth / diagram.width);
        canvas.style.transform = `scale(${scale})`;
        viewport.style.width = Math.ceil(diagram.width * scale) + 'px';
        viewport.style.height = Math.ceil(diagram.height * scale) + 'px';
      }
      function mode(zoom) {
        sheetZoom = zoom;
        fitButton.setAttribute('aria-pressed', String(!zoom));
        zoomButton.setAttribute('aria-pressed', String(zoom));
        scroller.classList.toggle('hm-sheet-zoomed', zoom);
        fit();
      }
      mode(sheetZoom);

      for (const c of cells) {
        const n = c.target ? button(c.text, () => choose(c.target.map, c.target.seat, c)) : el('div', c.text);
        n.className = 'hm-cell'; n.style.left = c.x + 'px'; n.style.top = c.y + 'px'; n.style.width = c.w + 'px'; n.style.height = c.h + 'px';
        for (const [property, key] of [['backgroundColor', 'fill'], ['color', 'ink']]) if (/^#[\da-f]{6}$/i.test(c[key])) n.style[property] = c[key];
        if (c.borders) ['top', 'right', 'bottom', 'left'].forEach((side, i) => { if (c.borders[i]) n.style.setProperty('border-' + side, '1px solid currentColor'); });
        if (c.bold) n.style.fontWeight = '700';
        if (c.target) {
          const active = selectedMap === c.target.map.id && selectedSeat === c.target.number;
          n.setAttribute('aria-pressed', active);
          // Small spreadsheet cells retain the original geometry. The companion list supplies large keyboard/touch targets.
          if (c.w < 44 || c.h < 44) n.tabIndex = -1;
        }
        canvas.append(n);
      }
      viewport.append(canvas); scroller.append(viewport); frame.append(tools, scroller);
      const observer = new ResizeObserver(fit); observer.observe(scroller);
      stopFit = () => observer.disconnect(); return frame;
    }
    function detail(model) {
      const section = el('section', '', 'hm-detail');
      const target = core.registeredSeat(model.maps, site, selectedMap, selectedSeat);
      if (!target) { section.append(el('h3', '設備與盤點紀錄'), el('p', '選擇座位後顯示明細。')); return section; }
      const { map, seat, number } = target;
      const header = el('div', '', 'hm-detail-head');
      const identity = el('div', '', 'hm-seat-identity');
      const title = el('h3', label(seat));
      const countSummary = el('span', '', 'hm-seat-count');
      countSummary.setAttribute('aria-live', 'polite');
      title.tabIndex = -1;
      const summary = el('div', '', 'hm-seat-summary');
      summary.append(title, countSummary);
      identity.append(el('p', '目前座位', 'hm-detail-kicker'), summary,
        el('p', api.siteLabel(map.site) + '／' + map.zone.replace(/^航空城堡\s*\/\s*/, ''), 'hm-seat-location'));
      header.append(identity);
      const assets = el('section', '', 'hm-detail-group');
      const evidence = el('section', '', 'hm-detail-group');
      const assignedContent = el('div', '正在讀取正式配座…');
      const evidenceContent = el('div', '正在讀取這個座位的盤點證據…');
      const assignedHeading = el('h4', '正式配座');
      assets.append(assignedHeading, assignedContent);
      evidence.append(el('h4', '盤點狀態與紀錄'), evidenceContent);
      section.append(header, assets, evidence);
      const key = map.id + '-' + number;
      let start, verified = false;
      void (async () => {
        try {
          if (evidenceCache?.key !== key) evidenceCache = {key, result:api.read('map-position', { mapId:map.id, seat:number })};
          const result = await evidenceCache.result;
          if (!section.isConnected || !model.loaded || !api.current()) return;
          if (result.id !== key || !Array.isArray(result.items) || !Array.isArray(result.assigned)) throw Error('format');
          assignedContent.replaceChildren();
          if (Array.isArray(result.assigned)) {
            countSummary.textContent = '設備 ' + result.assigned.length + ' 件';
            assignedHeading.textContent = '正式配座 · ' + result.assigned.length + ' 件';
            assignedContent.append(result.assigned.length ? rows(result.assigned, a => {
              const row = el('span', '', 'hm-equipment-row');
              row.append(el('strong', a.name || a.code || '未提供設備名稱'));
              const extra = [a.model, a.name ? a.code : ''].filter(Boolean).join(' · ');
              if (extra) row.append(el('small', extra));
              return row;
            }, 'hm-equipment-list') : el('p', '正式資產表未登記設備在此座。'));
          } else assignedContent.append(el('p','暫無正式配座明細，不能判定設備件數。'));
          const bins = { saved: [], review: [], unknown: [] };
          for (const item of result.items) {
            const kind = item.state === '已掃描（盤點中）' ? 'review' : ['已掃描','掃描紀錄（舊版流程）'].includes(item.state) ? 'saved' : 'unknown';
            bins[kind].push(item);
          }
          evidenceContent.replaceChildren();
          const state = ['盤點中','有盤點紀錄','尚無紀錄','帳面有設備，尚未盤點'].includes(result.state) ? result.state : '狀態未確認';
          evidenceContent.append(el('p', state, 'hm-inventory-state'));
          for (const [labelText, items] of [['已保存的盤點／掃描',bins.saved],['待核對／未封存',bins.review],['來源未分類的紀錄',bins.unknown]]) {
            if (!items.length) continue;
            evidenceContent.append(el('h5', labelText), rows(items, item => [item.name,item.state,item.at].filter(Boolean).join(' · ')));
          }
          if (!result.items.length && ['尚無紀錄','帳面有設備，尚未盤點'].includes(result.state)) evidenceContent.append(el('p', '目前未見此座位的盤點證據；不代表設備不存在。'));
          verified = true; if (start) start.disabled = false;
        } catch { if (section.isConnected) { evidenceContent.textContent = '無法讀取盤點證據。這不代表沒有紀錄。'; assignedContent.textContent = '無法確認正式配座。'; } }
      })();
      if (api.openLabel && selectedCell) {
        const generation = seatGeneration;
        start = button(api.openLabel, async () => {
          if (!verified || !api.current()) return;
          start.disabled = true;
          try { await api.scan(map.id, number, selectedCell ? { sheetId: selectedSheet, revision: diagram.revision, ref: selectedCell.ref } : null, () => !disposed && generation === seatGeneration && section.isConnected); }
          catch { if(section.isConnected){error='圖資已更新或登入有變更，請重新讀取後再試。';announce();} } finally { start.disabled = false; }
        });
        start.className = 'hm-scan-action'; start.disabled = true; header.append(start);
      }
      return section;
    }
    function rows(items, display, cls) {
      const list = el('ul', '', cls);
      for (const item of items) { const li = el('li'); li.append(display(item)); list.append(li); }
      return list;
    }
    function chooseSite(value) {
      sheetZoom = false; autoPickSheet = Boolean(value); site = value; selectedSheet = null; diagram = null; evidenceCache = null; clearSelection(); ++request;
      render(); void reload();
      if(value) controls.querySelector('select')?.focus();
    }
    function render() {
      if (disposed) return;
      const model = api.model();
      announce();
      if (api.fixedSite) controls.replaceChildren(button('重新讀取正式圖資', reload));
      else controls.replaceChildren(select('據點', model.sites.map(key => [key, api.siteLabel(key)]), site, chooseSite), button('重新讀取', reload));
      heading.textContent=api.fixedSite?'完整航空城堡座位圖與樓層表':site?'盤點查詢':'天眼鑑庫儀表板';
      if (site && !api.fixedSite) controls.append(button('返回儀表板',()=>chooseSite('')));
      else if (model.loaded && api.continueInventory) controls.append(button('前往盤點',api.continueInventory));
      const priorScroll = content.querySelector('.hm-sheet-scroll');
      const previousScroll = sheetZoom && priorScroll ? [priorScroll.scrollLeft, priorScroll.scrollTop] : null;
      stopFit(); stopFit = () => {};
      content.replaceChildren();
      if (model.loaded && !started) { started = true; queueMicrotask(reload); }
      if (!model.loaded) { content.append(el('p', '正式盤點資料尚未載入。')); return; }
      if (!site) {
        const map = el('div', '', 'hm-dashboard-map');
        content.append(el('p', '從台灣地圖選縣市，或直接選據點，再查看座位與盤點紀錄。'), map);
        api.dashboardMap?.(map, chooseSite); return;
      }
      const maps = model.maps.filter(m => m.site === site && id.test(m.id));
      const entries = catalog.filter(s => s.siteKey === site);
      const available = entries.filter(s => !s.ambiguous && s.state === 'ready');
      const nav = el('section', '', 'hm-nav');
      nav.append(el('h3', '區域與座位'));
      if (available.length && !api.fixedSite) {
        const source = select('正式圖資分頁', available.map(s => [String(s.sheetId), [s.parts.region, s.parts.site, s.parts.floor || s.parts.building].filter(Boolean).join('／')]), selectedSheet, value => {
          sheetZoom = false; autoPickSheet = false; selectedSheet = value ? Number(value) : null; diagram = null; clearSelection(); void reload(); render();
        });
        source.querySelector('option').textContent = '既有座位清單'; nav.append(source);
      }
      if (entries.some(s => s.ambiguous || s.state !== 'ready')) nav.append(el('p', '空白、名稱重複或尚未對應的分頁不會開放掃描。'));
      if (selectedSheet !== null && !diagram) nav.append(el('p', api.fixedSite?'正式分頁尚未載入。':'正式分頁尚未載入。要查既有座位，請切換到既有座位清單。'));
      else if (diagram) {
        const cells = verifiedCells();
        nav.append(el('p', '整張圖包含座位區與右側樓層表。可放大瀏覽，也可直接用下方座位按鈕。'), drawDiagram(cells));
        const verified = cells.filter(c => c.target);
        const unmatched = [...new Set(cells.filter(c => c.isSeatLabel && !c.target).map(c => c.text))];
        if (unmatched.length) nav.append(el('p', '未對應，不能掃描：' + unmatched.slice(0, 8).join('、') + (unmatched.length > 8 ? ' 等 ' + unmatched.length + ' 個' : '') + '。'));
        nav.append(el('h4', '可操作座位'));
        const seatButtons = el('div', '', 'hm-seats');
        for (const c of verified.sort((a,b)=>a.target.map.zone.localeCompare(b.target.map.zone,'zh-Hant')||a.target.number-b.target.number)) {
          const b = button(c.text, () => choose(c.target.map, c.target.seat, c));
          b.setAttribute('aria-pressed', selectedMap === c.target.map.id && selectedSeat === c.target.number); seatButtons.append(b);
        }
        nav.append(seatButtons);
      } else {
        const mapControl = select('區域', maps.map(map => [map.id, map.zone]), selectedMap, value => { clearSelection(); selectedMap = value; render(); navFocus(); });
        nav.append(mapControl);
        const map = maps.find(m => m.id === selectedMap);
        const seatButtons = el('div', '', 'hm-seats');
        for (const seat of map?.seats || []) {
          const b = button(label(seat), () => choose(map, seat));
          b.setAttribute('aria-pressed', selectedSeat === Number(seat.number)); seatButtons.append(b);
        }
        nav.append(seatButtons);
        if (!maps.length) nav.append(el('p', '此據點沒有已登記的座位圖。'));
      }
      if(api.registeredReadback&&diagram){
        const drawn=new Set(verifiedCells().filter(c=>c.target).map(c=>c.target.map.id+':'+c.target.number));
        const additional=maps.flatMap(map=>map.seats.filter(s=>!drawn.has(map.id+':'+s.number)).map(s=>({map,s}))).filter(x=>core.registeredSeat(model.maps,site,x.map.id,x.s.number));
        if(additional.length){const list=el('details','','hm-extra-seats'),summary=el('summary','其他已登記座位（'+additional.length+'）');
         const targets=el('div','','hm-seats');for(const {map,s} of additional)targets.append(button(label(s),()=>api.registeredReadback(map.id,s.number)));
         list.append(summary,el('p','這些座位已正式登記，但沒有可核對的圖上位置；可看紀錄，不開放從這裡掃描。'),targets);nav.insertBefore(list,nav.querySelector('.hm-sheet-frame'));
        }
      }
      content.append(nav, detail(model));
      if (previousScroll) root.requestAnimationFrame(() => content.querySelector('.hm-sheet-scroll')?.scrollTo(...previousScroll));
    }
    function navFocus() { content.querySelector('.hm-seats button')?.focus(); }
    let lastForeground = 0;
    function foreground() {
      /* 回前景不立刻重抓：依「背景重新整理間隔」節流，正在操作時也不打斷。 */
      var cadence = root.HelmRefresh ? root.HelmRefresh.cadenceMs : 180000;
      if (document.hidden || !host.isConnected || !api.model().loaded || Date.now()-lastForeground<cadence) return;
      if (root.HelmRefresh && root.HelmRefresh.busy()) return;
      lastForeground=Date.now(); if (!status) void reload();
    }
    document.addEventListener('visibilitychange', foreground);
    root.addEventListener('focus', foreground);
    render();
    return { render, reset() { sheetZoom = false; autoPickSheet = false; ++request; evidenceCache = null; started = false; catalog = []; diagram = null; site = ''; selectedSheet = null; clearSelection(); status = ''; error = ''; render(); }, dispose() { stopFit(); disposed = true; ++request; host.replaceChildren(); document.removeEventListener('visibilitychange', foreground); root.removeEventListener('focus', foreground); } };
  }
  root.HelmMapSheetView = Object.freeze({ mount });
})(globalThis);
