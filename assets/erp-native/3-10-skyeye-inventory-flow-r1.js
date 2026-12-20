(function (root) {
  'use strict';

  const PROTOCOL = 'shared-round-v1';
  const SHARED_MARKER = 'erp-shared-round-v1';
  const TAB_NAMES = Object.freeze({
    assets: '資產',
    sessions: '盤點場次',
    records: '盤點紀錄',
    seats: '座位圖',
    observations: '現場觀察',
  });

  function accountOf(session) {
    const user = session && (session.user || session);
    const id = user && (user.email || user.id || user.sub || user.uid);
    return id ? String(id).toLowerCase() : '';
  }

  function operationId() {
    const random = crypto.randomUUID().replace(/-/g, '');
    const time = Date.now().toString(16).padStart(12, '0');
    return time.slice(0, 8) + '-' + time.slice(8) + '-7' + random.slice(13, 16) + '-' + random.slice(16, 20) + '-' + random.slice(20);
  }

  function createDraftStore(storage) {
    const prefix = 'zg_erp_draft_v1';
    const encode = value => encodeURIComponent(String(value == null ? '' : value));
    const keyOf = (account, kind, entity) => prefix + '|' + encode(account) + '|' + encode(kind) + '|' + encode(entity);

    function put(account, kind, entity, payload) {
      if (!storage || !account || !kind || !entity) return { saved: false, reason: 'no-account' };
      try {
        storage.setItem(keyOf(account, kind, entity), JSON.stringify({
          v: 1,
          account: String(account),
          kind,
          entity: String(entity),
          savedAt: Date.now(),
          payload,
        }));
        return { saved: true };
      } catch {
        return { saved: false, reason: 'storage-failed' };
      }
    }

    function get(account, kind, entity) {
      if (!storage || !account) return null;
      let raw;
      try { raw = storage.getItem(keyOf(account, kind, entity)); } catch { return null; }
      if (!raw) return null;
      try {
        const value = JSON.parse(raw);
        if (!value || value.v !== 1 || value.account !== String(account) || value.kind !== kind || String(value.entity) !== String(entity)) return null;
        return value;
      } catch { return null; }
    }

    function discard(account, kind, entity) {
      if (!storage || !account) return;
      try { storage.removeItem(keyOf(account, kind, entity)); } catch {}
    }

    function list(account, kind) {
      const out = [];
      if (!storage || !account) return out;
      const prefixKey = prefix + '|' + encode(account) + '|' + (kind ? encode(kind) + '|' : '');
      let length = 0;
      try { length = storage.length; } catch { return out; }
      for (let index = 0; index < length; index += 1) {
        let key;
        try { key = storage.key(index); } catch { continue; }
        if (!key || !key.startsWith(prefixKey)) continue;
        const parts = key.split('|');
        try {
          const value = get(account, decodeURIComponent(parts[2]), decodeURIComponent(parts[3]));
          if (value) out.push(value);
        } catch {}
      }
      return out;
    }

    return Object.freeze({ put, get, discard, list });
  }

  function create(options) {
    const state = options.state;
    const drafts = createDraftStore(root.localStorage);
    let fieldObservation = null;
    let positionInput = null;
    let observationReadBusy = false;
    let lastObservationStamp = '';
    let cameraStream = null;
    let cameraTimer = null;
    let cameraCanvas = null;
    let cameraBusy = false;
    let cameraGeneration = 0;
    let cameraDeduper = null;
    let cameraError = '';
    let scanMessage = '';
    let loadingSeatMap = false;
    let bridgeActor = '';

    function currentAccount() {
      return state.authAccount || accountOf(state.authSession);
    }

    function currentAuthVersion() {
      return state.authVersion;
    }

    function tokenHeaders(base, token) {
      return Object.assign({}, base || {}, {
        'x-zg-erp-protocol': PROTOCOL,
        Authorization: 'Bearer ' + token,
      });
    }

    const store = {
      _scanIntents: new Map(),
      _writeGeneration: 0,
      _pendingCount: 0,
      newOperationId: operationId,
      get actor() { return bridgeActor || currentAccount(); },
      set actor(value) { bridgeActor = String(value || ''); },
      get seatReady() { return !!(state.loaded && Array.isArray(state.raw.seats)); },
      get seatRows() { return Array.isArray(state.raw.seats) ? state.raw.seats.slice(1).map(row => row.slice()) : []; },
      _authHeaders(base) {
        const headers = Object.assign({}, base || {}, { 'x-zg-erp-protocol': PROTOCOL });
        if (state.token) headers.Authorization = 'Bearer ' + state.token;
        return headers;
      },
      async uploadSkyeyePhoto(blob, filename) {
        const active = options.readAuth?.();
        if (!active?.token || !active.id) throw Error('登入失效，照片未上傳。');
        const path = active.id + '/' + filename;
        const res = await fetch('https://lenpbbhwxyyfwgvjcozf.supabase.co/storage/v1/object/skyeye-photos/' + path.split('/').map(encodeURIComponent).join('/'), {method:'POST',headers:{apikey:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ',Authorization:'Bearer '+active.token,'Content-Type':'image/jpeg','x-upsert':'true'},body:blob,credentials:'omit',cache:'no-store'});
        if (!res.ok) throw Error('照片上傳失敗（HTTP '+res.status+'），先存手機待補傳。');
        return 'skyeye-photos/' + path;
      },
      _url(action, tab) {
        const name = TAB_NAMES[tab] || tab;
        return options.bridgeUrl + '?action=' + action + '&tab=' + encodeURIComponent(name);
      },
      async _fetchAuth(url, init, canSend) {
        const authVersion = currentAuthVersion();
        const safe = () => state.loaded && state.sessionPresent && !state.sessionStale && state.authVersion === authVersion && (!canSend || canSend());
        if (!safe()) throw Error('登入資料已變更，沒有送出原操作。');

        let request = Object.assign({}, init || {});
        const method = String(request.method || 'GET').toUpperCase();
        request.headers = Object.assign({}, request.headers || {});
        if (method === 'POST') {
          let payload;
          try { payload = JSON.parse(request.body || '{}'); } catch { throw Error('保存內容格式不符，沒有送出。'); }
          payload.operationId = payload.operationId || operationId();
          payload.reservationToken = payload.reservationToken || crypto.randomUUID();
          request.body = JSON.stringify(payload);
        }

        const active = options.readAuth?.();
        if (!active?.token || !active.id || !active.sessionId || !safe()) throw Error('登入驗證資料已失效，沒有送出。');
        const headers = tokenHeaders(request.headers, active.token);
        const response = await fetch(url, Object.assign({}, request, { headers }));
        const after = options.readAuth?.();
        if (!safe() || !after || after.id !== active.id || after.sessionId !== active.sessionId || after.epoch !== active.epoch) {
          throw Error('登入資料已變更，請查詢原操作結果。');
        }
        return response;
      },
      async _readFull(tab) {
        const response = await this._fetchAuth(this._url('read', tab), { method: 'GET', headers: this._authHeaders() });
        if (!response || !response.ok) {
          const error = Error('現存資料庫讀取失敗（' + (TAB_NAMES[tab] || tab) + ' · HTTP ' + (response && response.status || 0) + '）');
          error.status = response && response.status;
          throw error;
        }
        const body = await response.json();
        if (!body || !Array.isArray(body.header) || !Array.isArray(body.rows)) throw Error('bridge 回應格式不符（' + (TAB_NAMES[tab] || tab) + '）');
        if (body.actor) this.actor = String(body.actor);
        options.applyRead(TAB_NAMES[tab] || tab, { header: body.header, rows: body.rows });
        return { header: body.header, rows: body.rows };
      },
      async loadSeatMap(canContinue) {
        if (loadingSeatMap) return;
        loadingSeatMap = true;
        try {
          const result = await this._readFull('seats');
          if (canContinue && !canContinue()) return;
          return result;
        } finally { loadingSeatMap = false; }
      },
      async joinSharedSession(site) {
        if (!state.loaded || !state.token || !site) throw Error('請先登入並選擇據點。');
        const response = await this._fetchAuth(this._url('shared-session', 'sessions'), {
          method: 'POST',
          headers: this._authHeaders({ 'content-type': 'application/json' }),
          body: JSON.stringify({ site }),
        });
        let body = await response.json();
        if (!response.ok || body.ok !== true) {
          if (response.status === 409 && body.error?.code === 'RECORD_BUSY') {
            const fresh = await this._readFull('sessions');
            const matches = fresh.rows.filter(row => row[1] === site && row[10] === '進行中' && row[13] === SHARED_MARKER);
            if (matches.length === 1) body = { ok: true, row: matches[0], joined: true };
            else throw Error('其他人正在開始共同盤點；尚未進入，請稍後再按開始。');
          } else throw Error(body.error?.message || '共同盤點尚未確認，請查詢後再進入。');
        }
        const row = body.row;
        if (!Array.isArray(row) || row.length < 14 || row[1] !== site || row[10] !== '進行中' || row[13] !== SHARED_MARKER) throw Error('共同盤點回讀不符，未進入掃描。');
        const session = {
          id: String(row[0] || ''), site: String(row[1] || ''), zone: String(row[2] || ''),
          project: String(row[7] || ''), operator: String(row[8] || ''), startedAt: String(row[9] || ''),
          status: String(row[10] || ''), shared: true, joined: body.joined === true,
          department: String(row[12] || ''), raw: Object.fromEntries((state.raw.sessions?.[0] || []).map((header, index) => [header, row[index]])),
        };
        options.afterSession(session, row);
        return session;
      },
      async scanIntentVerified(intent) {
        const key = intent.sessionId + ':' + intent.code;
        if (this._scanIntents.has(key)) {
          const previous = this._scanIntents.get(key);
          throw Object.assign(Error(previous.rejectedRound ? '原輪已拒絕保存，請重新進入共同盤點，勿重試舊輪' : '此筆掃描結果待查，輸入已保留，不可重送'), { rejectedRound: !!previous.rejectedRound });
        }
        const operation = operationId();
        this._scanIntents.set(key, Object.assign({}, intent, { operation }));
        this._writeGeneration += 1;
        this._pendingCount += 1;
        try {
          const response = await this._fetchAuth(this._url('scan-intent', 'assets'), {
            method: 'POST',
            headers: this._authHeaders({ 'content-type': 'application/json' }),
            body: JSON.stringify(Object.assign({}, intent, { operationId: operation })),
          });
          const body = await response.json();
          if (!response.ok || body.ok !== true) {
            const error = Error(body.error?.message || '掃描尚未保存，保留輸入');
            error.safeToRetry = body.error?.code === 'RECORD_BUSY';
            error.rejectedRound = response.status === 409 && body.error?.code === 'JOIN_CURRENT_SHARED_ROUND';
            if (error.rejectedRound) this._scanIntents.get(key).rejectedRound = true;
            if (error.safeToRetry) this._scanIntents.delete(key);
            throw error;
          }
          if (!Array.isArray(body.asset) || !Array.isArray(body.record) || body.asset[0] !== intent.code || body.record[0] !== intent.sessionId || body.record[1] !== intent.code || !Number.isInteger(body.assetRow) || !Number.isInteger(body.recordRow)) throw Error('掃描保存結果待查，保留輸入且不可重送');
          options.applyScanResult(body, intent);
          this._scanIntents.delete(key);
          return body;
        } finally { this._pendingCount -= 1; }
      },
    };

    function zoneFor(target) {
      if (target && target.zone) return target.zone;
      return options.getZone();
    }

    function account() { return currentAccount(); }

    function enrichedTarget() {
      const target = options.getTarget();
      if (!target) return null;
      if (target.kind === 'area') return Object.assign({}, target, { inputEpoch: '', inventoryRequired: false, inventoryClosed: false, inventoryReview: false });
      if (!positionInput) return Object.assign({}, target, { inventoryRequired: true });
      const zone = zoneFor(target);
      const place = { map: target.map, site: target.site, zone, seat: Number(target.seat), sessionId: state.inventorySession?.id || '' };
      const status = positionInput.state(place);
      return Object.assign({}, target, {
        inputEpoch: positionInput.epoch(place) || target.inputEpoch || '',
        inventoryRequired: !status?.inventory,
        inventoryClosed: !!status?.closed,
        inventoryReview: !!positionInput.isPreview(place),
      });
    }

    function context() {
      const target = enrichedTarget();
      return {
        sessionId: state.inventorySession?.id || '',
        zone: zoneFor(target),
        seatTarget: target,
        sessionWrite: Promise.resolve(),
        sessionUnsynced: () => false,
      };
    }

    function placeForCurrentTarget() {
      const target = options.getTarget();
      if (!target || target.kind === 'area') return null;
      return {
        map: target.map,
        site: target.site,
        zone: zoneFor(target),
        seat: Number(target.seat),
        sessionId: state.inventorySession?.id || '',
        savedStamp: fieldObservation?.savedStamp?.({ map: target.map, seat: target.seat }) || '',
      };
    }

    function currentTargetStamp() {
      const target = options.getTarget();
      return target && fieldObservation ? fieldObservation.savedStamp(target) : '';
    }

    function onObservationRender() {
      if (fieldObservation && !observationReadBusy && !fieldObservation.hasPending()) {
        const stamp = currentTargetStamp();
        if (stamp !== lastObservationStamp) {
          lastObservationStamp = stamp;
          queueMicrotask(() => { void loadObservations(); });
        }
      }
      options.render();
    }

    function restoreObservation(intent) {
      const row = (state.raw.sessions || []).slice(1).find(item => item[0] === intent.sessionId);
      const session = state.sessions.find(item => item.id === intent.sessionId);
      if (!row || row[13] !== SHARED_MARKER || row[10] === '已結束' || !session) throw Error('原場次尚未確認或已結束，草稿保留；可先查保存結果。');
      const area = root.ErpLocationSeed?.areaTargetForKey?.(intent.zone);
      const isArea = intent.seatTarget?.kind === 'area' && area?.site === row[1] && area?.map === intent.seatTarget.map && area?.seat === intent.seatTarget.seat;
      const map = root.ErpSeatCore?.reduce(store.seatRows || []).maps.find(item => item.id === intent.seatTarget?.map && item.site === row[1] && item.zone === intent.zone);
      if (!isArea && !map?.seats.some(item => Number(item.number) === Number(intent.seatTarget?.seat))) throw Error('原平面圖或座位尚未核實，草稿保留。');
      state.inventorySession = Object.assign({}, session, { shared: true });
      state.selectedSite = session.site;
      state.scanTargetOverride = isArea ? Object.assign({}, area) : null;
      state.selectedSeat = isArea ? null : { mapId: map.id, number: Number(intent.seatTarget.seat) };
      state.mobilePage = 'scan';
      options.render();
    }

    async function recoverSharedObservation(intent) {
      const area = root.ErpLocationSeed?.areaTargetForKey?.(intent.zone);
      const isArea = intent.seatTarget?.kind === 'area' && area?.map === intent.seatTarget.map && area?.seat === intent.seatTarget.seat;
      const map = root.ErpSeatCore?.reduce(store.seatRows || []).maps.find(item => item.id === intent.seatTarget?.map && item.zone === intent.zone);
      const site = isArea ? area.site : map?.site;
      if (!store.seatReady || !(isArea || map?.seats.some(item => Number(item.number) === Number(intent.seatTarget.seat)))) throw Error('原位置尚未核實，草稿保留');
      if (state.inventorySession && state.inventorySession.id !== intent.sessionId && state.inventorySession.site !== site) throw Error('目前另有其他據點盤點，保留草稿，未轉輪');
      const before = account();
      const session = await store.joinSharedSession(site);
      if (account() !== before) throw Error('帳號已切換，原稿保留，未接續畫面');
      state.inventorySession = session;
      state.selectedSite = site;
      state.scanTargetOverride = isArea ? Object.assign({}, area) : null;
      state.selectedSeat = isArea ? null : { mapId: map.id, number: Number(intent.seatTarget.seat) };
      state.mobilePage = 'scan';
      options.render();
      return { sessionId: session.id, zone: intent.zone, seatTarget: isArea ? Object.assign({}, area) : { map: map.id, seat: Number(intent.seatTarget.seat), inputEpoch: intent.seatTarget.inputEpoch || '' } };
    }

    fieldObservation = root.ErpFieldObservation.create({
      store,
      context,
      drafts,
      account,
      describeScannedAsset,
      render: onObservationRender,
      canReconcileUncertain: () => (state.mode === 'mobile' || state.desktopPage === 'inventory') && state.mobilePage === 'scan' && state.loaded && state.sessionPresent && !state.sessionStale && root.document.visibilityState === 'visible' && root.navigator.onLine !== false,
      canAutoReplayUncertain: () => (state.mode === 'mobile' || state.desktopPage === 'inventory') && state.mobilePage === 'scan' && state.loaded && state.sessionPresent && !state.sessionStale && root.document.visibilityState === 'visible' && root.navigator.onLine !== false,
      canTransmitObservation: () => (state.mode === 'mobile' || state.desktopPage === 'inventory') && state.mobilePage === 'scan' && state.loaded && state.sessionPresent && !state.sessionStale && root.document.visibilityState === 'visible',
      recover: restoreObservation,
      recoverShared: recoverSharedObservation,
    });

    positionInput = root.ErpPositionInput.create({
      store,
      account,
      drafts,
      changed: async changed => {
        if (changed?.reset) fieldObservation.positionReset();
        await loadObservations();
      },
      render: options.render,
      viewPlace: () => {},
    });

    async function loadObservations() {
      if (!fieldObservation || !state.loaded || !account()) return;
      observationReadBusy = true;
      try {
        await fieldObservation.load();
        lastObservationStamp = currentTargetStamp();
      } finally { observationReadBusy = false; }
    }

    async function ensureSession(site) {
      if(pendingClosure(site))throw Error('上一個共同場次的結束結果待查，請先到盤點結果查詢。');
      if (!state.loaded || !state.token || !site) throw Error('請先登入並選擇有效據點。');
      if (state.inventorySession?.site === site && state.inventorySession.status === '進行中') return state.inventorySession;
      const session = await store.joinSharedSession(site);
      state.inventorySession = session;
      scanMessage = session.joined ? '已接續目前共同盤點。' : '已加入目前共同盤點。';
      await loadObservations();
      options.render();
      return session;
    }

    let closingShared = false;
    function pendingClosure(site){return drafts.list(account(),'shared-round-close').map(x=>x.payload?.values).find(x=>x?.site===site&&x.sessionId)||null;}
    async function finishSharedRound(checkOnly) {
      if(closingShared)return;
      const pending=pendingClosure(state.selectedSite), joined=state.inventorySession, who=account(), version=currentAuthVersion();
      const round=checkOnly&&pending?{id:pending.sessionId,site:pending.site}:joined;
      if(!who||!round||round.site!==state.selectedSite||(!checkOnly&&(!round.shared||round.status!=='進行中')))throw Error('請先回到此據點目前的共同場次。');
      const safe=()=>account()===who&&currentAuthVersion()===version&&state.selectedSite===round.site&&(checkOnly?pendingClosure(round.site)?.sessionId===round.id:state.inventorySession?.id===round.id);
      const marker=drafts.get(who,'shared-round-close',round.id);
      if(!checkOnly && marker)throw Error('結束結果待查，請先查詢，不重送。');
      if(!checkOnly && (fieldObservation.hasPending()||store._pendingCount||drafts.list(who,'position-input').some(x=>x.payload?.values?.sessionId===round.id)))throw Error('還有未完成或待查的保存，請先核對，不能結束共同盤點。');
      if(!checkOnly && !root.confirm('確定這個據點所有人都已完成本輪盤點？結束後舊紀錄保留，下次會建立新一輪。'))return;
      const rowMatches=row=>Array.isArray(row)&&row[0]===round.id&&row[1]===round.site&&row[13]===SHARED_MARKER;
      const closed=row=>rowMatches(row)&&row[10]==='已結束'&&!!row[11];
      closingShared=true;stopCamera(false);options.render();
      try {
        let row;
        if(checkOnly){
          const result=await store._readFull('sessions');if(!safe())return;
          const hits=result.rows.filter(rowMatches);
          if(hits.length!==1)throw Error('尚未核實此場次，保留原操作，不重送。');
          row=hits[0];
          if(row[10]==='進行中'){throw Error('場次仍顯示進行中，尚未確認原結束操作。請保留畫面核對，不重送。');}
        } else {
          if(!drafts.put(who,'shared-round-close',round.id,{values:{site:round.site,sessionId:round.id}}).saved)throw Error('無法保存查詢依據，未送出結束操作。');
          const result=await store._fetchAuth(store._url('close-shared-session','sessions'),{method:'POST',headers:store._authHeaders({'content-type':'application/json'}),body:JSON.stringify({sessionId:round.id,site:round.site,confirmed:true})},safe);
          const body=await result.json();if(!safe())return;
          if(!result.ok||body.ok!==true)throw Error(body.error?.message||'結束結果待查，請先查詢原場次，不重送。');
          row=body.row;
        }
        if(!closed(row))throw Error('結束回讀與原場次不符，請查詢原場次，不重送。');
        drafts.discard(who,'shared-round-close',round.id);
        options.afterSession({...round,shared:true,status:'已結束'},row);
        scanMessage='本輪共同盤點已結束，舊紀錄保留。';
      } finally {closingShared=false;if(account()===who&&currentAuthVersion()===version)options.render();}
    }

    async function openCurrentPosition() {
      const place = placeForCurrentTarget();
      if (!place || !place.sessionId) throw Error('請先選擇座位並加入共同盤點。');
      await positionInput.act('open', place);
      options.render();
    }

    function alreadyRecorded(sessionId, code) {
      return state.records.some(item => item.sessionId === sessionId && item.code === code);
    }

    function describeScannedAsset(raw) {
      const value = String(raw || '');
      const matches = [...new Map((state.assets || []).filter(asset => asset.code === value || asset.serial === value).map(asset => [asset.code, asset])).values()];
      if (matches.length !== 1) return value;
      const asset = matches[0];
      return [asset.name || asset.code, asset.model].filter(Boolean).join(' · ') || value;
    }

    function cameraContextKey() {
      const target = options.getTarget();
      return JSON.stringify([
        currentAuthVersion(), currentAccount(), state.inventorySession?.id || '', zoneFor(target),
        target?.kind || 'seat', target?.map || '', target?.seat ?? '', target?.inputEpoch || '',
      ]);
    }

    function cameraContextIsCurrent(generation, contextKey) {
      return generation === cameraGeneration && !!cameraStream && state.mode === 'mobile' && state.mobilePage === 'scan' && !root.document.hidden && cameraContextKey() === contextKey;
    }

    async function scan(raw, format, source, photoNote) {
      if(closingShared||drafts.get(account(),'shared-round-close',state.inventorySession?.id))throw Error('本輪結束結果待查，不會再送出掃描。');
      const value = String(raw || '').trim();
      if (!value) return { ok: false, message: '請輸入掃描內容。' };
      const target = options.getTarget();
      const zone = zoneFor(target);
      const session = state.inventorySession;
      if (!state.loaded || !state.token || !session || session.status!=='進行中' || session.site !== state.selectedSite) throw Error('請先加入目前據點的共同盤點。');
      if (!target || !zone) throw Error('請先從真實座位圖選擇有效位置。');

      if (source === 'manual' || /^(qr_code|QRCode)$/i.test(format || '')) {
        const duplicate = fieldObservation.isDuplicate(value, { sessionId: session.id, zone, seatTarget: target });
        fieldObservation.capture(value, { sessionId: session.id, zone, seatTarget: target, note: photoNote||'' });
        const deviceLabel = describeScannedAsset(value);
        scanMessage = '已辨識：' + deviceLabel;
        options.render();
        return { ok: true, duplicate };
      }

      const matches = [...new Map(state.assets.filter(asset => asset.code === value || asset.serial === value).map(asset => [asset.code, asset])).values()];
      if (matches.length !== 1) {
        scanMessage = matches.length ? '同一條碼符合多台設備，尚未入帳。' : '清冊中找不到這組序號，尚未入帳。';
        options.render();
        return { ok: false, message: scanMessage };
      }
      const asset = matches[0];
      if (alreadyRecorded(session.id, asset.code)) {
        scanMessage = describeScannedAsset(value) + ' · 已保存';
        options.render();
        return { ok: true, duplicate: true };
      }
      try {
        const result = await store.scanIntentVerified({
          sessionId: session.id,
          code: asset.code,
          zone,
          seatTarget: target,
          scanSource: 'vendor',
          scanRaw: value,
          scanFormat: format || '未知碼別',
        });
        scanMessage = '已保存：' + describeScannedAsset(value) + '（' + asset.code + '）。';
        options.render();
        return { ok: true, result };
      } catch (error) {
        scanMessage = error.message + (error.safeToRetry ? '' : '；結果待查時不要重送。');
        options.render();
        throw error;
      }
    }

    async function startCamera() {
      const generation = ++cameraGeneration;
      const contextKey = cameraContextKey();
      cameraError = '';
      if (!state.loaded || !state.inventorySession) { cameraError = '請先加入共同盤點。'; options.render(); return; }
      if (!root.navigator?.mediaDevices?.getUserMedia) { cameraError = '此瀏覽器無法開啟相機，請改用手動輸入。'; options.render(); return; }
      try { await options.loadDecoder?.(); } catch {}
      if(generation!==cameraGeneration||cameraContextKey()!==contextKey)return;
      if (!root.ZXingWASM) { cameraError = '相機辨識元件未載入，請改用手動輸入。'; options.render(); return; }
      root.ZXingWASM.setZXingModuleOverrides?.({ locateFile: file => file.endsWith('.wasm') ? new URL('./erp-next/vendor/zxing_reader.wasm', root.location.href).href : file });
      try {
        const stream = await root.navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (generation !== cameraGeneration || cameraContextKey() !== contextKey || state.mode !== 'mobile' || state.mobilePage !== 'scan') {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        cameraStream = stream;
        cameraDeduper = root.ErpScanCore?.makePresenceDeduper(1500) || null;
        cameraCanvas = root.document.createElement('canvas');
        cameraError = '';
        options.render();
        attachCamera();
        if (cameraTimer) clearInterval(cameraTimer);
        cameraTimer = setInterval(() => { void readCameraFrame(); }, 700);
      } catch (error) {
        cameraError = error && error.name === 'NotAllowedError' ? '相機權限被拒絕，可改用手動輸入。' : error && error.name === 'NotFoundError' ? '找不到可用的相機鏡頭，可改用手動輸入。' : '相機開啟失敗，可改用手動輸入。';
        stopCamera(false);
        options.render();
      }
    }

    async function readCameraFrame() {
      const video = root.__erpR.getElementById('scanCameraVideo');
      if (!cameraStream || !video || root.document.hidden || cameraBusy || video.readyState < 2 || state.mode !== 'mobile' || state.mobilePage !== 'scan') return;
      const generation = cameraGeneration;
      const contextKey = cameraContextKey();
      cameraBusy = true;
      try {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (!width || !height) return;
        cameraCanvas.width = width;
        cameraCanvas.height = height;
        const context = cameraCanvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(video, 0, 0, width, height);
        const results = await root.ZXingWASM.readBarcodes(context.getImageData(0, 0, width, height), {
          formats: ['QRCode', 'Code128', 'Code39', 'EAN13', 'EAN8', 'ITF', 'DataMatrix', 'PDF417', 'Aztec'],
          tryHarder: true,
          maxNumberOfSymbols: 1,
        });
        if (!cameraContextIsCurrent(generation, contextKey)) return;
        const detected = results.find(item => item.isValid);
        if (detected && detected.text && (!cameraDeduper || cameraDeduper.accept(detected.text))) {
          scanMessage = '已辨識 ' + String(detected.format || '條碼') + '，正在處理。';
          options.render();
          let photoNote='';
          try{ if(localStorage.getItem('skyeye-auto-photo')==='1' && fieldObservation.autoPhoto){ scanMessage='掃到了，自動拍照上傳中…'; options.render(); photoNote=await fieldObservation.autoPhoto(cameraCanvas, detected.text); } }catch(e){ photoNote=''; }
          await scan(detected.text, detected.format, 'camera', photoNote);
        }
      } catch (error) {
        cameraError = '相機辨識暫時失敗，尚未保存；可重新開啟相機或手動輸入。';
        options.render();
      } finally { cameraBusy = false; }
    }

    function attachCamera() {
      reconcileUncertain(false);
      if (state.mode !== 'mobile' || state.mobilePage !== 'scan') { stopCamera(false); return; }
      const video = window.__erpR.getElementById('scanCameraVideo');
      if (!video || !cameraStream) return;
      if (video.srcObject !== cameraStream) video.srcObject = cameraStream;
      video.play().catch(() => {});
    }

    function stopCamera(update) {
      cameraGeneration += 1;
      if (cameraTimer) clearInterval(cameraTimer);
      cameraTimer = null;
      if (cameraStream) for (const track of cameraStream.getTracks()) track.stop();
      cameraStream = null;
      cameraDeduper = null;
      if (update) options.render();
    }

    let lastAutomaticReconcileAt = 0;
    function reconcileUncertain(force) {
      const now = Date.now();
      if (typeof fieldObservation.reconcileUncertain !== 'function') return;
      if (!force && now - lastAutomaticReconcileAt < 30000) return;
      lastAutomaticReconcileAt = now;
      fieldObservation.reconcileUncertain(!!force);
    }

    root.setInterval(() => reconcileUncertain(true), 30000);
    root.addEventListener('online', () => reconcileUncertain(true));
    root.document.addEventListener('visibilitychange', () => {
      if (root.document.visibilityState === 'visible') reconcileUncertain(true);
    });

    function authChanged() {
      stopCamera(false);
      state.inventorySession = null;
      state.scanTargetOverride = null;
      scanMessage = '';
      cameraError = '';
      lastObservationStamp = '';
    }

    function observationHtml() {
      return fieldObservation.scanHtml() + fieldObservation.html();
    }

    return Object.freeze({
      store,
      drafts,
      fieldObservation,
      positionInput,
      account,
      target: options.getTarget,
      targetForObservation: enrichedTarget,
      placeForCurrentTarget,
      positionNotice: () => {
        const place = placeForCurrentTarget();
        return place ? positionInput.notice(place) : null;
      },
      ensureSession,
      finishSharedRound,
      pendingClosure,
      closingShared: () => closingShared,
      openCurrentPosition,
      scan,
      loadObservations,
      observationHtml,
      observationAction: (action, id) => {
        const result = fieldObservation.action(action, id);
        if (action === 'return-seats' && result) { state.mobilePage = 'seats'; options.render(); }
        return result;
      },
      observationField: (name, value) => fieldObservation.field(name, value),
      observationPhoto: file => fieldObservation.photo(file),
      startCamera,
      stopCamera,
      attachCamera,
      authChanged,
      reconcileUncertain,
      cameraActive: () => !!cameraStream,
      cameraError: () => cameraError,
      scanMessage: () => scanMessage,
      setScanMessage: value => { scanMessage = value; },
    });
  }

  root.ErpNextScanFlow = Object.freeze({ create, accountOf, createDraftStore });
})(window);
