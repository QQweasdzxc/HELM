import assert from 'node:assert/strict';

const APP_ROOT = '/';
async function openSkyeye(page) {
  const entry = page.locator('.helm-erpnext-entry');
  await entry.waitFor({state:'attached'});
  await entry.evaluate(e=>e.click());
  await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
}
const BRIDGE = 'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge';
const ZONE = 'A 區・5F';
const SESSION = '5f3c8d31-2a9b-4f7e-9c11-88a4120b7d90';
const ACCOUNT = 'inventory-smoke@example.test';

const ASSET_HEADER = ['資產編號', '名稱', '型號', '序號', '據點', '區域', '保管人', '專案', '狀態', '品牌', '產地', '類型', '製造年份', 'PO編號', '採購日期', '啟用日期', '保固到期', '來源', '建立時間', '建立人', '最後異動時間', '使用部門', '舊帳記錄鍵', '舊帳出處', '舊帳快照', '資料補入時間'];
const SESSION_HEADER = ['場次鍵', '據點', '區域', '定位方式', '緯度', '經度', '定位精度', '專案範圍', '經手人', '開始時間', '狀態', '結束時間', '使用部門', '共同盤點識別'];
const RECORD_HEADER = ['場次鍵', '資產編號', '判定', '現場據點', '現場區域', '時間', '次數', '處置', '使用部門', '本次專案', '經手人'];
const SEAT_HEADER = ['事件鍵', '類型', '圖版本', '據點', '區域', '座位編號', '資產編號', '內容JSON', '時間', '經手人'];
const OBSERVATION_HEADER = ['觀察鍵', '場次鍵', '據點', '區域', '圖版本', '座位編號', '標籤狀態', '掃碼原文', '設備序號', '型號', '備註', '掃描時間', '保存時間', '經手人', '核對狀態', '位置盤點鍵'];
const MOVEMENT_HEADER = ['事件鍵', '日期', '事件類型', '資產編號', '來自地點', '至地點', '數量', '經手人', '備註', '出處'];
const SITE_HEADER = ['據點', '區域', 'QR內容', '緯度', '經度'];

function assetRow(site) {
  return ['EQ-SMOKE-01', '測試話機', 'T54W', 'SN-SMOKE-01', site, ZONE, '測試保管人', '測試專案', '使用中', 'Yealink', '台灣', '話機', '', '', '', '', '', '來源', '', '測試帳號', '', '測試部門', '', '', '', ''];
}

function labelAssetRow(site) {
  return ['EQ-SMOKE-02', '力霸飲水機', 'RB-1', 'QR-SMOKE-OBS-01', site, ZONE, '測試保管人', '測試專案', '使用中', '力霸', '台灣', '飲水機', '', '', '', '', '', '來源', '', '測試帳號', '', '測試部門', '', '', '', ''];
}

function mapRows(site, mapId) {
  const map = {
    schema: 1,
    sourceFilename: '測試攔截資料',
    sourceSheet: 'A區',
    width: 100,
    height: 60,
    cells: [
      { ref: 'A1', x: 0, y: 0, w: 80, h: 24, fill: '#e1f5ed', ink: '#182337', text: 'A-01' },
      { ref: 'A2', x: 0, y: 30, w: 80, h: 24, fill: '#e1f5ed', ink: '#182337', text: 'A-02' },
    ],
    seats: [
      { number: 1, code: 'A-01', rawLabel: 'A-01', ref: 'A1', x: 0, y: 0, w: 80, h: 24, sourceText: '', sourceOccupant: '', occupantRef: '', nearbySource: [] },
      { number: 2, code: 'A-02', rawLabel: 'A-02', ref: 'A2', x: 0, y: 30, w: 80, h: 24, sourceText: '', sourceOccupant: '', occupantRef: '', nearbySource: [] },
    ],
  };
  return [['map-smoke-01', 'map', mapId, site, ZONE, '', '', JSON.stringify(map), '', '測試帳號']];
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,x-zg-erp-protocol',
  };
}

export async function registerErpNextScanSaveTests({ test, browser, origin }) {
  await test('erp-next 未登入時不送出任何 bridge 請求', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const bridgeRequests = [];
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(origin).origin) return route.continue();
      if (url.pathname === new URL(BRIDGE).pathname) bridgeRequests.push({ method: route.request().method(), url: route.request().url() });
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    try {
      await page.goto(origin + '/erp-next/?old=1#inventory');
      await page.waitForURL(origin + APP_ROOT);
      await page.getByText('使用 Google 登入', { exact:true }).waitFor();
      assert.equal(await page.locator('#helm-erpnext').count(),0);
      assert.deepEqual(bridgeRequests, [], '未登入時不讀取，也不送出任何操作');
      assert.equal(await page.locator('[data-action="scan-manual-submit"]').count(), 0);
    } finally {
      await context.close();
    }
  });

  for (const castle of [true, false]) await test(castle ? 'erp-next 航空城堡手機掃描沿用受控 bridge 動作、資料列與去重回讀' : 'erp-next 非航空城堡手機掃描沿用受控 bridge 動作、資料列與去重回讀', async () => {
    const SITE = castle ? '桃園蘆竹' : '測試倉庫';
    const MAP = 'source-map-a-5f';
    const sheetId = 326214544;
    const inputPlace = (seat = 1) => ({ map: MAP, site: SITE, zone: ZONE, seat, sessionId: SESSION });
    const inventoryView = (current = null, place = inputPlace()) => ({ place, current, latestFinalized: null, legacySource: null, rounds: current ? [current] : [], issues: [], comparison: null });

    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const requests = [];
    const observations = [];
    const observationPosts = [];
    const statusLookups = [];
    let failNextObservation = true;
    let busyNextObservation = false;
    let mismatchNextObservation = false;
    let rejectNextObservation = false;
    let failNextPositionOpen = false;
    let holdNextSeatRead = null;
    let inventoryReadCount = 0;
    let holdNextObservationStatus = null;
    const cancelledPositionOpens = new Set();
    const positionStatusLookups = [];
    const historicalIds = new Set();
    let sessionRows = [];
    let seatRows = mapRows(SITE, MAP);
    let records = [];
    const reads = {
      '資產': { header: ASSET_HEADER, rows: [assetRow(SITE), labelAssetRow(SITE)] },
      '盤點場次': { header: SESSION_HEADER, rows: sessionRows },
      '盤點紀錄': { header: RECORD_HEADER, rows: records },
      '座位圖': { header: SEAT_HEADER, rows: seatRows },
      '現場觀察': { header: OBSERVATION_HEADER, rows: observations },
      '位置表': { header: SITE_HEADER, rows: [[SITE, ZONE, '', '', '']] },
      '流轉紀錄': { header: MOVEMENT_HEADER, rows: [] },
    };
    const pageErrors = [];

    function makeObservationRow(payload) {
      return [payload.observationId, payload.sessionId, payload.seatTarget.site, payload.zone, payload.seatTarget.map, payload.seatTarget.seat,
        payload.labelStatus, payload.scanRaw, payload.serial, payload.model, payload.note, payload.capturedAt, new Date().toISOString(), ACCOUNT, '待核實', payload.inputEpoch];
    }

    await context.addInitScript(({ sessionKey, account }) => {
      localStorage.setItem(sessionKey, JSON.stringify({ access_token: 'mock.'+btoa(JSON.stringify({sub:account,session_id:'fixture-session',exp:Math.floor(Date.now()/1000)+3600})).replace(/=+$/,'')+'.sig', user: { id: account, email: account } }));
    }, { sessionKey: 'zhuge_ai_os_google_auth_session_v1', account: ACCOUNT });
    await context.addInitScript(() => {
      const nativeSetInterval = window.setInterval;
      window.__erpNextThirtySecondTimers = [];
      window.setInterval = function (callback, delay, ...args) {
        if (delay === 30000) window.__erpNextThirtySecondTimers.push(callback);
        return nativeSetInterval.call(this, callback, delay, ...args);
      };
    });
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === new URL(origin).origin) return route.continue();
      if (url.origin !== new URL(BRIDGE).origin) return route.abort();
      const shell = json=>route.fulfill({json,headers:corsHeaders()});
      if(url.pathname.endsWith('/auth/v1/user'))return shell({id:ACCOUNT,email:ACCOUNT});
      if(url.pathname.endsWith('/rpc/resolve_app_access'))return shell({status:'APPROVED',effective_allowed:true});
      if(url.pathname.endsWith('/rpc/helm_feature_allowed_v1'))return shell(true);
      if(url.pathname.endsWith('/rpc/resolve_creator_capability'))return shell({is_creator:false});
      if(url.pathname.includes('ownboard_owner_display_config'))return shell({workspace_id:'ws-test',projects:[],statuses:[]});
      if(url.pathname.includes('owner_issue_read')||url.pathname.includes('helm_owner_media_read'))return shell({prefix:'TF',issues:[]});
      if(!url.pathname.includes('/functions/v1/zg-ledger-bridge'))return shell([]);
      const method = request.method();
      const action = url.searchParams.get('action') || '';
      const tab = url.searchParams.get('tab') || '';
      const headers = request.headers();
      requests.push({ method, action, tab, url: request.url(), headers, body: method === 'POST' ? request.postDataJSON() : null });
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders() });
      if (method === 'GET' && action === 'read') {
        const result = reads[tab];
        assert.ok(result, `收到非預期 read 分頁：${tab}`);
        if (holdNextSeatRead) {
          const hold = holdNextSeatRead;
          holdNextSeatRead = null;
          hold.started();
          await hold.wait;
        }
        return route.fulfill({ json: result, headers: corsHeaders() });
      }
      if (method === 'GET' && action.startsWith('map-')) {
        assert.equal(castle, true, '非航空城堡不讀正式圖資');
        assert.equal(tab, '座位圖');
        if (action === 'map-catalog') return route.fulfill({ json:{sheets:[{sheetId,title:'圖資-桃園 航空城堡',siteKey:SITE,hidden:false,state:'ready'}]}, headers:corsHeaders() });
        if (action === 'map-layout') {
          assert.equal(url.searchParams.get('sheetId'), String(sheetId));
          const cells = [1, 2].map(number => ({ref:`A${number}`,x:0,y:(number-1)*30,w:80,h:24,text:`A-0${number}`,isSeatLabel:true,seat:{mapId:MAP,number}}));
          return route.fulfill({ json:{sheetId,revision:'a'.repeat(64),width:100,height:60,cells}, headers:corsHeaders() });
        }
        assert.equal(action, 'map-position');
        assert.equal(url.searchParams.get('mapId'), MAP);
        const seat = url.searchParams.get('seat');
        assert.ok(seat === '1' || seat === '2');
        return route.fulfill({ json:{id:`${MAP}-${seat}`,assigned:[],items:[],state:'尚無紀錄'}, headers:corsHeaders() });
      }
      if (method === 'GET' && action === 'inventory-read') {
        inventoryReadCount += 1;
        const place = inputPlace(Number(url.searchParams.get('seat') || 1));
        return route.fulfill({ json: { ok: true, view: inventoryView(null, place) }, headers: corsHeaders() });
      }
      if (method === 'GET' && action === 'inventory-status') {
        const eventId = url.searchParams.get('eventId');
        positionStatusLookups.push(eventId);
        if (cancelledPositionOpens.has(eventId)) return route.fulfill({ json: { ok: true, found: false, cancelled: true }, headers: corsHeaders() });
        const row = seatRows.find(item => item[0] === eventId);
        return route.fulfill({ json: { ok: true, found: !!row, row: row || null, view: null }, headers: corsHeaders() });
      }
      if (method === 'GET' && action === 'observation-status' && tab === '現場觀察') {
        const observationId = url.searchParams.get('observationId');
        statusLookups.push({ observationId, url: request.url() });
        const row = observations.find(item => item[0] === observationId);
        if (holdNextObservationStatus?.id === observationId) {
          const hold = holdNextObservationStatus;
          holdNextObservationStatus = null;
          hold.started();
          await hold.wait;
        }
        return route.fulfill({ json: { ok: true, found: !!row, duplicate: false, historical: historicalIds.has(observationId), row: row || null }, headers: corsHeaders() });
      }
      if (method === 'POST' && action === 'shared-session' && tab === '盤點場次') {
        const body = request.postDataJSON();
        assert.equal(body.site, SITE);
        const row = [SESSION, SITE, ZONE, '手機盤點', '', '', '', '測試專案', ACCOUNT, new Date().toISOString(), '進行中', '', '測試部門', 'erp-shared-round-v1'];
        sessionRows = [row];
        reads['盤點場次'].rows = sessionRows;
        return route.fulfill({ json: { ok: true, row, joined: false }, headers: corsHeaders() });
      }
      if (method === 'POST' && action === 'position-inventory' && tab === '座位圖') {
        const body = request.postDataJSON();
        if (body.action === 'open' && failNextPositionOpen) {
          failNextPositionOpen = false;
          return route.abort('failed');
        }
        if (body.action === 'cancel') {
          cancelledPositionOpens.add(body.originalId);
          return route.fulfill({ json: { ok: true, row: [body.eventId, 'inventory-cancel', body.map, body.site, body.zone, body.seat, '', JSON.stringify({ schema: 1, originalId: body.originalId }), new Date().toISOString(), ACCOUNT] }, headers: corsHeaders() });
        }
        const stamp = new Date().toISOString();
        const row = [body.eventId, 'inventory-open', body.map, body.site, body.zone, body.seat, '', JSON.stringify({ schema: 1, epoch: body.eventId, sessionId: body.sessionId, confirmed: true, previous: '' }), stamp, ACCOUNT];
        seatRows = [...seatRows, row];
        reads['座位圖'].rows = seatRows;
        const place = inputPlace(Number(body.seat));
        return route.fulfill({ json: { ok: true, row, view: inventoryView({ id: body.eventId, sealed: false, items: [], revision: 1, baselineId: '' }, place) }, headers: corsHeaders() });
      }
      if (method === 'POST' && action === 'field-observation' && tab === '現場觀察') {
        const body = request.postDataJSON();
        observationPosts.push(body);
        if (failNextObservation) {
          failNextObservation = false;
          return route.abort('failed');
        }
        if (busyNextObservation) {
          busyNextObservation = false;
          return route.fulfill({ status: 409, json: { ok: false, error: { code: 'RECORD_BUSY', message: '攔截測試暫時忙碌', details: { observationWriteState: 'not-started' } } }, headers: corsHeaders() });
        }
        if (mismatchNextObservation) {
          mismatchNextObservation = false;
          const wrongRow = makeObservationRow(body);
          wrongRow[7] = body.scanRaw + '-回讀不同';
          return route.fulfill({ json: { ok: true, duplicate: false, row: wrongRow, warnings: [] }, headers: corsHeaders() });
        }
        if (rejectNextObservation) {
          rejectNextObservation = false;
          return route.fulfill({ status: 422, json: { ok: false, error: { code: 'INVALID_OBSERVATION', message: '攔截測試明確拒絕' } }, headers: corsHeaders() });
        }
        const existing = observations.find(row => row[1] === body.sessionId && row[4] === body.seatTarget.map && Number(row[5]) === Number(body.seatTarget.seat) && row[7] === body.scanRaw && row[15] === body.inputEpoch);
        if (existing) return route.fulfill({ json: { ok: true, duplicate: true, row: existing }, headers: corsHeaders() });
        const row = makeObservationRow(body);
        observations.unshift(row);
        reads['現場觀察'].rows = observations;
        return route.fulfill({ json: { ok: true, duplicate: false, row, warnings: [] }, headers: corsHeaders() });
      }
      if (method === 'POST' && action === 'scan-intent' && tab === '資產') {
        const body = request.postDataJSON();
        const asset = assetRow(SITE);
        const record = [body.sessionId, body.code, '已掃到', SITE, body.zone, new Date().toISOString(), 1, '', '測試部門', '測試專案', ACCOUNT];
        records = [...records, record];
        reads['盤點紀錄'].rows = records;
        return route.fulfill({ json: { ok: true, asset, record, assetRow: 2, recordRow: records.length + 1, binding: null }, headers: corsHeaders() });
      }
      return route.fulfill({ status: 400, json: { ok: false, error: { message: `未允許的攔截動作 ${method} ${action} ${tab}` } }, headers: corsHeaders() });
    });

    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('websocket', socket => requests.push({ method: 'WEBSOCKET', url: socket.url() }));
    async function selectSeat(number) {
      if (!castle) return page.locator(`[data-select-seat="1"][data-seat-no="${number}"]`).click();
      await page.locator('.hm-seats').getByRole('button', { name: `A-0${number}`, exact:true }).click();
      await page.getByRole('button', { name: '前往這個座位掃描', exact:true }).click();
    }

    try {
      await page.goto(origin + APP_ROOT);
      await openSkyeye(page);
      await page.locator('.source-note.connected').waitFor();
      await page.locator('[data-mnav="inventory"]').click();
      await page.locator(`[data-site="${SITE}"]`).click();
      await page.locator('[data-action="mobile-start-session"]').click();
      await page.getByText('已加入', { exact: true }).waitFor();
      await selectSeat(1);
      await page.locator('[data-action="open-seat-inventory"]').waitFor();
      page.once('dialog', dialog => dialog.accept());
      await page.locator('[data-action="open-seat-inventory"]').click();
      await page.locator('[data-action="scan-manual-submit"]').waitFor();

      await page.locator('[data-action="mobile-back-seats"]').click();
      await selectSeat(2);
      await page.locator('[data-action="open-seat-inventory"]').waitFor();
      failNextPositionOpen = true;
      page.once('dialog', dialog => dialog.accept());
      await page.locator('[data-action="open-seat-inventory"]').click();
      await page.locator('[data-position-input="status"]').waitFor();
      assert.equal(await page.locator('[data-position-input="status"], [data-position-input="cancel"]').count(), 2, '位置開始回應遺失時顯示既有查詢與封鎖恢復動作');
      assert.equal(await page.locator('[data-action="open-seat-inventory"]').isDisabled(), true, '待查時不會重送位置開始操作');
      page.once('dialog', dialog => dialog.accept());
      await page.locator('[data-position-input="cancel"]').click();
      for (let attempt = 0; attempt < 100 && (await page.locator('[data-position-input="status"]').count()); attempt += 1) await page.waitForTimeout(50);
      assert.ok(positionStatusLookups.length, '封鎖前先查詢原位置操作結果');
      await page.locator('[data-action="open-seat-inventory"]').waitFor();
      page.once('dialog', dialog => dialog.accept());
      await page.locator('[data-action="open-seat-inventory"]').click();
      await page.locator('[data-action="scan-manual-submit"]').waitFor();
      await page.locator('[data-action="mobile-back-seats"]').click();
      await selectSeat(1);
      await page.locator('[data-action="scan-manual-submit"]').waitFor();

      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('#mobileScreen').getByText('掃描槍／手動輸入', { exact: true }).waitFor();
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-01');
      await page.locator('#manualScanCode').press('Enter');
      await page.locator('#mobileScreen').getByText('已辨識：力霸飲水機 · RB-1', { exact: false }).waitFor();
      assert.equal(await page.locator('#manualScanCode').inputValue(), '', '掃描槍送出後清空可連續嗶');
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      assert.equal(await page.locator('#mobileScreen').getByText(/未送出草稿|待核實草稿|結果待查|查保存結果|開啟原草稿/).count(), 0, '使用者看不到可管理的傳送草稿或待查按鈕');
      for (let attempt = 0; attempt < 100 && observationPosts.length < 1; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 1, '首次不確定請求只嘗試一次');
      const firstUnknown = observationPosts[0];
      assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('zg_erp_draft_v1|') && key.split('|')[2] === 'field-observation').length), 1, '傳送中的觀察只留一份內部緩衝');
      await page.goto(origin + '/erp-next/?legacy=1#draft');
      await page.waitForURL(origin + APP_ROOT);
      await openSkyeye(page);
      await page.locator('.source-note.connected').waitFor();
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      for (let attempt = 0; attempt < 120 && observationPosts.length < 2; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 2, '網路恢復後未自動補送');
      for (let attempt = 0; attempt < 80 && !(await page.locator('#mobileScreen').innerText()).includes('已保存'); attempt += 1) await page.waitForTimeout(100);
      assert.match(await page.locator('#mobileScreen').innerText(), /已保存/, '重整後回讀保存狀態：');
      assert.equal(observationPosts.length, 2, '網路恢復後查明未保存，自動以原鍵補送');
      assert.deepEqual(observationPosts[1], firstUnknown, '自動補送沿用完整相同 payload、觀察鍵及傳輸識別');
      assert.ok(statusLookups.some(item => item.observationId === firstUnknown.observationId), '補送前先呼叫唯讀 observation-status');
      assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('zg_erp_draft_v1|') && key.split('|')[2] === 'field-observation').length), 0, '回讀保存後清除內部緩衝');
      await page.locator('#mobileScreen').getByText('1號座位 · 力霸飲水機 · RB-1 · 已保存', { exact: false }).waitFor();
      assert.ok(requests.some(item => item.method === 'GET' && item.action === 'read' && item.tab === '盤點場次'));
      assert.ok(requests.some(item => item.method === 'GET' && item.action === 'read' && item.tab === '座位圖'));
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-01');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('已辨識：力霸飲水機 · RB-1', { exact: false }).waitFor();
      assert.equal(observationPosts.length, 2, '重新掃描已保存 QR 不增加寫入');

      failNextObservation = true;
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-SEAT-SWITCH');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 3; attempt += 1) await page.waitForTimeout(50);
      const seatSwitchBody = observationPosts.at(-1);
      await page.locator('[data-action="mobile-back-seats"]').click();
      await selectSeat(2);
      await page.locator('[data-action="scan-manual-submit"]').waitFor();
      await page.locator('#mobileScreen .step-head').getByText('A-02', { exact: true }).waitFor();
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      for (let attempt = 0; attempt < 120 && observationPosts.length < 4; attempt += 1) await page.waitForTimeout(50);
      assert.ok(statusLookups.some(item => item.observationId === seatSwitchBody.observationId), '切換座位後仍以原觀察鍵自動對帳');
      assert.equal(observationPosts.filter(body => body.observationId === seatSwitchBody.observationId).length, 2, '切換座位後對帳確認未保存，再用同一鍵補送');
      assert.deepEqual(observationPosts.at(-1), seatSwitchBody, '背景補送沿用原完整 payload');
      await page.locator('#mobileScreen').getByText('已保存', { exact: true }).waitFor();
      assert.equal(await page.locator('#mobileScreen .step-head').getByText('A-02', { exact: true }).count(), 1, '背景對帳完成後仍留在使用者目前選取的座位');
      const inventoryReadsBeforeReturn = inventoryReadCount;
      await page.locator('[data-action="mobile-back-seats"]').click();
      await selectSeat(1);
      await page.locator('[data-action="scan-manual-submit"]').waitFor();
      await page.locator('#mobileScreen .step-head').getByText('A-01', { exact: true }).waitFor();
      // 回座位後 panel 會 async 載入並整頁重繪，未等結算就填值會被重繪清空（城堡版因多一步讀取時序不同未中招）。
      for (let attempt = 0; attempt < 40 && inventoryReadCount === inventoryReadsBeforeReturn; attempt += 1) await page.waitForTimeout(50);
      await page.waitForTimeout(300);

      let signalPrecheck, releasePrecheck;
      const precheckStarted = new Promise(resolve => { signalPrecheck = resolve; });
      const precheckGate = new Promise(resolve => { releasePrecheck = resolve; });
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-DESKTOP-GUARD');
      for (let attempt = 0; attempt < 10 && (await page.locator('#manualScanCode').inputValue()) !== 'QR-SMOKE-OBS-DESKTOP-GUARD'; attempt += 1) {
        await page.waitForTimeout(150);
        await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-DESKTOP-GUARD');
      }
      assert.equal(await page.locator('#manualScanCode').inputValue(), 'QR-SMOKE-OBS-DESKTOP-GUARD', '送出前手動輸入值未被重繪清空');
      holdNextSeatRead = { started: signalPrecheck, wait: precheckGate };
      await page.locator('[data-action="scan-manual-submit"]').click();
      await Promise.race([precheckStarted,new Promise((_,reject)=>setTimeout(()=>reject(Error('Fixture stalled: precheckStarted')),7000))]);
      await page.setViewportSize({width:1440,height:900});
      await page.locator('[data-mode="desktop"]').evaluate(e=>e.click());
      releasePrecheck();
      await page.waitForTimeout(250);
      assert.equal(observationPosts.filter(body => body.scanRaw === 'QR-SMOKE-OBS-DESKTOP-GUARD').length, 0, '讀取場次與位置途中切至電腦預覽後不送出');
      await page.setViewportSize({width:1440,height:900});
      await page.locator('[data-mode="mobile"]').evaluate(e=>e.click());
      for (let attempt = 0; attempt < 100 && observationPosts.length < 5; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.filter(body => body.scanRaw === 'QR-SMOKE-OBS-DESKTOP-GUARD').length, 1, '回到手機掃描頁後自動接續佇列');
      await page.locator('#mobileScreen').getByText('已保存', { exact: true }).waitFor();

      failNextObservation = true;
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-ELIGIBILITY-RECHECK');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 6; attempt += 1) await page.waitForTimeout(50);
      const eligibilityBody = observationPosts.at(-1);
      let signalStatus, releaseStatus;
      const statusStarted = new Promise(resolve => { signalStatus = resolve; });
      const statusGate = new Promise(resolve => { releaseStatus = resolve; });
      holdNextObservationStatus = { id: eligibilityBody.observationId, started: signalStatus, wait: statusGate };
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      await Promise.race([statusStarted,new Promise((_,reject)=>setTimeout(()=>reject(Error('Fixture stalled: statusStarted')),7000))]);
      await page.setViewportSize({width:1440,height:900});
      await page.locator('[data-mode="desktop"]').evaluate(e=>e.click());
      releaseStatus();
      await page.waitForTimeout(250);
      assert.equal(observationPosts.filter(body => body.observationId === eligibilityBody.observationId).length, 1, '狀態查詢途中切到電腦後不補送');
      const pausedEligibility = await page.evaluate(id => Object.keys(localStorage).filter(key => key.startsWith('zg_erp_draft_v1|') && key.split('|')[2] === 'field-observation').map(key => JSON.parse(localStorage.getItem(key)).payload.values).find(value => value.observationId === id), eligibilityBody.observationId);
      assert.doesNotMatch(pausedEligibility.lastError, /僅自動查詢|原輪已結束|位置已定案/, '畫面不合資格僅暫停，保留後續自動補送資格');
      await page.setViewportSize({width:1440,height:900});
      await page.locator('[data-mode="mobile"]').evaluate(e=>e.click());
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      for (let attempt = 0; attempt < 120 && observationPosts.filter(body => body.observationId === eligibilityBody.observationId).length < 2; attempt += 1) await page.waitForTimeout(50);
      const eligibilityPosts = observationPosts.filter(body => body.observationId === eligibilityBody.observationId);
      assert.equal(eligibilityPosts.length, 2, '回到手機掃描頁後重新對帳並續送');
      assert.deepEqual(eligibilityPosts[0], eligibilityPosts[1], '暫時失去畫面資格不改 observationId 或 payload');

      mismatchNextObservation = true;
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-MISMATCH');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('已辨識：QR-SMOKE-OBS-MISMATCH', { exact: false }).waitFor();
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      assert.equal(await page.locator('#mobileScreen').getByText(/結果待查|查保存結果|開啟原草稿/).count(), 0, '回讀不符時也不要求使用者逐筆查詢');
      for (let attempt = 0; attempt < 100 && observationPosts.length < 8; attempt += 1) await page.waitForTimeout(50);
      const mismatchBody = observationPosts.at(-1);
      assert.equal(mismatchBody.scanRaw, 'QR-SMOKE-OBS-MISMATCH');
      await page.waitForTimeout(1100);
      // 計時器可能尚未註冊或 [0] 是舊輪的:等註冊後觸發全部,直到查到為止。
      for (let attempt = 0; attempt < 200 && !statusLookups.some(item => item.observationId === mismatchBody.observationId); attempt += 1) {
        await page.evaluate(() => { (window.__erpNextThirtySecondTimers || []).forEach(cb => { try { cb(); } catch (e) {} }); });
        await page.waitForTimeout(50);
      }
      assert.ok(statusLookups.some(item => item.observationId === mismatchBody.observationId), '30 秒掃描頁計時器會自動查詢待查結果');
      assert.equal(observationPosts.filter(body => body.observationId === mismatchBody.observationId).length, 1, '成功但回讀不符只自動查詢，不自動補送');

      failNextObservation = true;
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-HISTORICAL');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('已辨識：QR-SMOKE-OBS-HISTORICAL', { exact: false }).waitFor();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 9; attempt += 1) await page.waitForTimeout(50);
      const historicalBody = observationPosts.at(-1);
      historicalIds.add(historicalBody.observationId);
      await page.waitForTimeout(1100);
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      for (let attempt = 0; attempt < 100 && !statusLookups.some(item => item.observationId === historicalBody.observationId); attempt += 1) await page.waitForTimeout(50);
      assert.ok(statusLookups.some(item => item.observationId === historicalBody.observationId), '舊輪待查只讀取狀態');
      assert.equal(observationPosts.filter(body => body.observationId === historicalBody.observationId).length, 1, '舊輪待查不自動補送');

      failNextObservation = true;
      const outboxBeforeNoQrForm = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('zg_erp_draft_v1|') && key.split('|')[2] === 'field-observation').length);
      await page.locator('.field-observation [data-observation-action="new"]').click();
      assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('zg_erp_draft_v1|') && key.split('|')[2] === 'field-observation').length), outboxBeforeNoQrForm, '尚未提交的無 QR 表單不留在本機');
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('.field-observation [data-observation-action="save"]').click();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 10; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 10, '沒有 QR 的現場觀察也只先送一次');
      const noQrBody = observationPosts.at(-1);
      assert.equal(noQrBody.labelStatus, '沒有QR');
      await page.locator('#mobileScreen').getByText('傳送中（自動重試中）', { exact: true }).waitFor();
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      for (let attempt = 0; attempt < 120 && observationPosts.length < 11; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 11, `網路恢復後沒有 QR 的待查也自動補送 ${JSON.stringify({statusLookups:statusLookups.filter(item=>item.observationId===noQrBody.observationId), posts:observationPosts.filter(body=>body.observationId===noQrBody.observationId).length})}`);
      assert.deepEqual(observationPosts.at(-1), noQrBody, '沒有 QR 的重送沿用同一觀察鍵與原始 payload');
      assert.ok(statusLookups.some(item => item.observationId === noQrBody.observationId));
      await page.locator('#mobileScreen').getByText('已保存', { exact: true }).waitFor();

      failNextObservation = true;
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('.field-observation [data-observation-action="new"]').click();
      await page.locator('.field-observation [data-observation-action="save"]').click();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 12; attempt += 1) await page.waitForTimeout(50);
      const busyNoQrFirst = observationPosts.at(-1);
      assert.equal(busyNoQrFirst.labelStatus, '沒有QR');
      busyNextObservation = true;
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      for (let attempt = 0; attempt < 120 && observationPosts.filter(body => body.observationId === busyNoQrFirst.observationId).length < 3; attempt += 1) await page.waitForTimeout(50);
      const busyNoQrPosts = observationPosts.filter(body => body.observationId === busyNoQrFirst.observationId);
      assert.equal(busyNoQrPosts.length, 3, `伺服器明確回覆未開始後，無 QR 觀察可自動接續重試 ${JSON.stringify({posts:busyNoQrPosts,buffer:await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('zg_erp_draft_v1|')&&key.split('|')[2]==='field-observation').map(key=>JSON.parse(localStorage.getItem(key)).payload.values))})}`);
      assert.deepEqual(
        Object.fromEntries(Object.entries(busyNoQrPosts[0]).filter(([key]) => !['operationId', 'reservationToken'].includes(key))),
        Object.fromEntries(Object.entries(busyNoQrPosts[1]).filter(([key]) => !['operationId', 'reservationToken'].includes(key))),
        '對帳確認未保存後的第一次補送保留原 payload'
      );
      assert.deepEqual(
        Object.fromEntries(Object.entries(busyNoQrPosts[1]).filter(([key]) => !['operationId', 'reservationToken'].includes(key))),
        Object.fromEntries(Object.entries(busyNoQrPosts[2]).filter(([key]) => !['operationId', 'reservationToken'].includes(key))),
        '確定未開始的重試保留同 observationId 與原資料欄位'
      );
      assert.notEqual(busyNoQrPosts[1].operationId, busyNoQrPosts[2].operationId);
      assert.notEqual(busyNoQrPosts[1].reservationToken, busyNoQrPosts[2].reservationToken);
      for (let attempt = 0; attempt < 80 && !(await page.locator('#mobileScreen').innerText()).includes('已保存'); attempt += 1) await page.waitForTimeout(100);
      assert.ok((await page.locator('#mobileScreen').innerText()).includes('已保存'), `未顯示保存狀態 ${JSON.stringify({text:await page.locator('#mobileScreen').innerText(),buffer:await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('zg_erp_draft_v1|')&&key.split('|')[2]==='field-observation').map(key=>JSON.parse(localStorage.getItem(key)).payload.values))})}`);

      rejectNextObservation = true;
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-REJECT');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('#mobileScreen').getByText('需處理', { exact: true }).waitFor();
      const rejectedBody = observationPosts.at(-1);
      assert.equal(await page.locator('#mobileScreen [data-observation-action="status"], #mobileScreen [data-observation-action="retry-precheck"], #mobileScreen [data-observation-action="retry-transmission"], #mobileScreen [data-observation-action="return-seats"]').count(), 1, '明確拒絕時只提供一個處理動作');
      assert.equal(await page.locator('#mobileScreen').getByText(/結果待查|未送出草稿|待核實草稿|開啟原草稿/).count(), 0, '拒絕狀態使用簡短文案');
      await page.locator('#mobileScreen [data-observation-action="retry-transmission"]').click();
      for (let attempt = 0; attempt < 100 && !statusLookups.some(item => item.observationId === rejectedBody.observationId); attempt += 1) await page.waitForTimeout(50);
      for (let attempt = 0; attempt < 100 && observationPosts.filter(body => body.observationId === rejectedBody.observationId).length < 2; attempt += 1) await page.waitForTimeout(50);
      assert.ok(statusLookups.some(item => item.observationId === rejectedBody.observationId), '使用者要求重試時，先只讀確認保存狀態');
      assert.equal(observationPosts.filter(body => body.observationId === rejectedBody.observationId).length, 2, '明確動作才會用同一鍵重試');
      assert.deepEqual(observationPosts.filter(body => body.observationId === rejectedBody.observationId)[1], rejectedBody, '明確動作沿用相同 payload');

      await page.evaluate(() => window.__helmLoadSkyeyeDecoder());
      await page.evaluate(() => {
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => new MediaStream() });
        Object.defineProperty(HTMLVideoElement.prototype, 'readyState', { configurable: true, get() { return this.id === 'scanCameraVideo' ? 4 : 0; } });
        Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get() { return this.id === 'scanCameraVideo' ? 320 : 0; } });
        Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get() { return this.id === 'scanCameraVideo' ? 200 : 0; } });
        HTMLVideoElement.prototype.play = function () { return Promise.resolve(); };
        HTMLCanvasElement.prototype.getContext = function (type) {
          if (type === '2d') return { drawImage() {}, getImageData() { return { data: new Uint8ClampedArray(4), width: 1, height: 1 }; } };
          return null;
        };
        window.__syntheticBarcodes = ['SN-SMOKE-01', 'SN-SMOKE-01'];
        const zxing = window.ZXingWASM;
        zxing.readBarcodes = async () => {
          const text = window.__syntheticBarcodes.shift();
          return text ? [{ isValid: true, text, format: 'Code128' }] : [];
        };
      });
      await page.locator('[data-action="scan-camera-start"]').click();
      await page.getByText('已保存：測試話機 · T54W（EQ-SMOKE-01）。', { exact: true }).waitFor();
      await page.locator('[data-action="scan-camera-stop"]').click();

      await page.evaluate(() => {
        window.__decoderStarted = false;
        window.__resolveStaleDecode = null;
        window.ZXingWASM.readBarcodes = () => new Promise(resolve => {
          window.__decoderStarted = true;
          window.__resolveStaleDecode = resolve;
        });
      });
      await page.locator('[data-action="scan-camera-start"]').click();
      await page.waitForFunction(() => window.__decoderStarted === true);
      await page.locator('[data-action="mobile-back-seats"]').click();
      await selectSeat(2);
      await page.locator('[data-action="scan-manual-submit"]').waitFor();
      await page.evaluate(() => window.__resolveStaleDecode([{ isValid: true, text: 'QR-SMOKE-STALE-SEAT', format: 'QRCode' }]));
      await page.waitForTimeout(150);
      assert.equal(observationPosts.length, 16, '相機在舊座位解碼中的結果於切換座位後丟棄');
      assert.equal(await page.locator('#mobileScreen').getByText('QR-SMOKE-STALE-SEAT', { exact: false }).count(), 0, '舊座位相機結果不顯示在新座位');

      const posts = requests.filter(item => item.method === 'POST');
      const actionTabs = posts.map(({ action, tab }) => `${action}:${tab}`).sort();
      assert.deepEqual([...new Set(actionTabs)], ['field-observation:現場觀察', 'position-inventory:座位圖', 'scan-intent:資產', 'shared-session:盤點場次'].sort());
      assert.equal(posts.filter(item => item.action === 'field-observation').length, 16, 'QR重掃不重複；不確定結果只按規則用原鍵補送');
      assert.equal(posts.filter(item => item.action === 'scan-intent').length, 1, '相機重複掃描同一序號只保存一次');
      assert.equal(posts.some(item => ['append', 'update', 'delete', 'position-input', 'seat-event'].includes(item.action)), false);
      const statusRequests = requests.filter(item => item.action === 'observation-status');
      assert.ok(statusRequests.length >= 4, '待查筆透過 observation-status 自動查詢');
      for (const status of statusRequests) {
        assert.equal(status.method, 'GET');
        assert.equal(status.tab, '現場觀察');
        assert.match(status.url, /[?&]observationId=/);
        assert.match(status.headers.authorization, /^Bearer mock\.[^.]+\.sig$/);
        assert.equal(status.headers['x-zg-erp-protocol'], 'shared-round-v1');
        assert.equal(status.headers.apikey, undefined);
        assert.equal(status.body, null);
      }
      for (const post of posts) {
        assert.match(post.headers.authorization, /^Bearer mock\.[^.]+\.sig$/);
        assert.equal(post.headers['x-zg-erp-protocol'], 'shared-round-v1');
        assert.equal(post.headers.apikey, undefined);
        assert.equal(typeof post.body.operationId, 'string');
        assert.match(post.body.reservationToken, /^[a-f0-9-]{36}$/i);
      }
      const observed = posts.find(item => item.action === 'field-observation' && item.body.scanRaw === 'QR-SMOKE-OBS-01');
      assert.deepEqual(Object.keys(observed.body).sort(), ['observationId', 'inputEpoch', 'sessionId', 'zone', 'seatTarget', 'labelStatus', 'scanRaw', 'serial', 'model', 'note', 'capturedAt', 'state', 'localAccount', 'autoCapture', 'operationId', 'reservationToken'].sort());
      assert.equal(observed.body.labelStatus, '有QR');
      assert.equal(observed.body.state, 'sending');
      assert.equal(observed.body.localAccount, ACCOUNT);
      assert.equal(observed.body.seatTarget.map, MAP);
      assert.equal(observed.body.seatTarget.seat, 1);
      assert.equal(observed.body.scanRaw, 'QR-SMOKE-OBS-01', '名稱顯示不改掃描原文 payload');
      assert.equal(observed.body.serial, '', '名稱顯示不把清冊欄位寫進觀察 payload');
      assert.equal(observed.body.model, '', '名稱顯示不改觀察型號欄位');
      const savedRow = observations.find(row => row[0] === observed.body.observationId);
      assert.equal(savedRow.length, 16, '現場觀察回讀列沿用 16 欄既有格式');
      assert.equal(savedRow[0], observed.body.observationId);
      assert.equal(savedRow[1], SESSION);
      assert.equal(savedRow[3], ZONE);
      assert.equal(savedRow[4], MAP);
      assert.equal(savedRow[6], '有QR');
      assert.equal(savedRow[7], 'QR-SMOKE-OBS-01');
      assert.equal(savedRow[14], '待核實');
      assert.equal(savedRow[15], observed.body.inputEpoch);
      const intent = posts.find(item => item.action === 'scan-intent');
      assert.deepEqual(Object.keys(intent.body).sort(), ['sessionId', 'code', 'zone', 'seatTarget', 'scanSource', 'scanRaw', 'scanFormat', 'operationId', 'reservationToken'].sort());
      assert.equal(intent.body.code, 'EQ-SMOKE-01');
      assert.equal(intent.body.scanSource, 'vendor');
      assert.equal(intent.body.scanFormat, 'Code128');
      assert.equal(intent.body.seatTarget.map, MAP);
      assert.equal(posts.filter(item => item.action === 'shared-session')[0].body.site, SITE);
      assert.equal(posts.filter(item => item.action === 'position-inventory')[0].body.action, 'open');
      assert.ok(requests.filter(item => item.method === 'GET').every(item => item.url.startsWith(BRIDGE)), '讀取只走 bridge GET');
      assert.ok(requests.every(item => item.method === 'GET' || item.method === 'POST' || item.method === 'OPTIONS'), '沒有 PATCH、PUT、DELETE 或 realtime');
      assert.deepEqual(pageErrors, []);
    } finally {
      await context.close();
    }
  });
}
