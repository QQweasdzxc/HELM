import assert from 'node:assert/strict';

const BRIDGE = 'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge';
const SITE = '桃園蘆竹';
const ZONE = 'A 區・5F';
const MAP = 'source-map-A-5F';
const SESSION = '5f3c8d31-2a9b-4f7e-9c11-88a4120b7d90';
const ACCOUNT = 'inventory-smoke@example.test';

const ASSET_HEADER = ['資產編號', '名稱', '型號', '序號', '據點', '區域', '保管人', '專案', '狀態', '品牌', '產地', '類型', '製造年份', 'PO編號', '採購日期', '啟用日期', '保固到期', '來源', '建立時間', '建立人', '最後異動時間', '使用部門', '舊帳記錄鍵', '舊帳出處', '舊帳快照', '資料補入時間'];
const SESSION_HEADER = ['場次鍵', '據點', '區域', '定位方式', '緯度', '經度', '定位精度', '專案範圍', '經手人', '開始時間', '狀態', '結束時間', '使用部門', '共同場次標記'];
const RECORD_HEADER = ['場次鍵', '資產編號', '判定', '現場據點', '現場區域', '時間', '次數', '處置', '使用部門', '本次專案', '經手人'];
const SEAT_HEADER = ['事件鍵', '類型', '圖版本', '據點', '區域', '座位編號', '資產編號', '內容JSON', '時間', '經手人'];
const OBSERVATION_HEADER = ['觀察鍵', '場次鍵', '據點', '區域', '圖版本', '座位編號', '標籤狀態', '掃碼原文', '設備序號', '型號', '備註', '掃描時間', '保存時間', '經手人', '核對狀態', '位置盤點鍵'];
const MOVEMENT_HEADER = ['事件鍵', '日期', '事件類型', '資產編號', '來自地點', '至地點', '數量', '經手人', '備註', '出處'];
const SITE_HEADER = ['據點', '區域', 'QR內容', '緯度', '經度'];

function assetRow() {
  return ['EQ-SMOKE-01', '測試話機', 'T54W', 'SN-SMOKE-01', SITE, ZONE, '測試保管人', '測試專案', '使用中', 'Yealink', '台灣', '話機', '', '', '', '', '', '來源', '', '測試帳號', '', '測試部門', '', '', '', ''];
}

function mapRows() {
  const map = {
    schema: 1,
    sourceFilename: '測試攔截資料',
    sourceSheet: 'A區',
    width: 100,
    height: 60,
    cells: [{ ref: 'A1', x: 0, y: 0, w: 80, h: 48, fill: '#e1f5ed', ink: '#182337', text: 'A-01' }],
    seats: [{ number: 1, code: 'A-01', rawLabel: 'A-01', ref: 'A1', x: 0, y: 0, w: 80, h: 48, sourceText: '', sourceOccupant: '', occupantRef: '', nearbySource: [] }],
  };
  return [['map-smoke-01', 'map', MAP, SITE, ZONE, '', '', JSON.stringify(map), '', '測試帳號']];
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,x-zg-erp-protocol',
  };
}

function inputPlace() {
  return { map: MAP, site: SITE, zone: ZONE, seat: 1, sessionId: SESSION };
}

function inventoryView(current = null) {
  return { place: inputPlace(), current, latestFinalized: null, legacySource: null, rounds: current ? [current] : [], issues: [], comparison: null };
}

export async function registerErpNextScanSaveTests({ test, browser, origin }) {
  await test('erp-next 未登入時不送出任何 bridge 請求', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const bridgeRequests = [];
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === new URL(origin).origin) return route.continue();
      if (url.origin === new URL(BRIDGE).origin) bridgeRequests.push({ method: route.request().method(), url: route.request().url() });
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    try {
      await page.goto(origin + '/erp-next/');
      await page.locator('#sourceMessage strong').getByText('請先登入 TRQN', { exact: true }).waitFor();
      await page.locator('[data-mnav="inventory"]').click();
      await page.locator('#mobileScreen').getByText('尚未載入據點', { exact: true }).waitFor();
      assert.deepEqual(bridgeRequests, [], '未登入時不讀取，也不送出任何操作');
      assert.equal(await page.locator('[data-action="scan-manual-submit"]').count(), 0);
    } finally {
      await context.close();
    }
  });

  await test('erp-next 手機掃描沿用受控 bridge 動作、資料列與去重回讀', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const requests = [];
    const observations = [];
    const observationPosts = [];
    const statusLookups = [];
    let failNextObservation = true;
    let mismatchNextObservation = false;
    const historicalIds = new Set();
    let sessionRows = [];
    let seatRows = mapRows();
    let records = [];
    const reads = {
      '資產': { header: ASSET_HEADER, rows: [assetRow()] },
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
      localStorage.setItem(sessionKey, JSON.stringify({ access_token: 'mock-access-token', user: { id: account, email: account } }));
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
      const method = request.method();
      const action = url.searchParams.get('action') || '';
      const tab = url.searchParams.get('tab') || '';
      const headers = request.headers();
      requests.push({ method, action, tab, url: request.url(), headers, body: method === 'POST' ? request.postDataJSON() : null });
      if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders() });
      if (method === 'GET' && action === 'read') {
        const result = reads[tab];
        assert.ok(result, `收到非預期 read 分頁：${tab}`);
        return route.fulfill({ json: result, headers: corsHeaders() });
      }
      if (method === 'GET' && action === 'inventory-read') return route.fulfill({ json: { ok: true, view: inventoryView() }, headers: corsHeaders() });
      if (method === 'GET' && action === 'observation-status' && tab === '現場觀察') {
        const observationId = url.searchParams.get('observationId');
        statusLookups.push({ observationId, url: request.url() });
        const row = observations.find(item => item[0] === observationId);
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
        const stamp = new Date().toISOString();
        const row = [body.eventId, 'inventory-open', body.map, body.site, body.zone, body.seat, '', JSON.stringify({ schema: 1, epoch: body.eventId, sessionId: body.sessionId, confirmed: true, previous: '' }), stamp, ACCOUNT];
        seatRows = [...seatRows, row];
        reads['座位圖'].rows = seatRows;
        return route.fulfill({ json: { ok: true, row, view: inventoryView({ id: body.eventId, sealed: false, items: [], revision: 1, baselineId: '' }) }, headers: corsHeaders() });
      }
      if (method === 'POST' && action === 'field-observation' && tab === '現場觀察') {
        const body = request.postDataJSON();
        observationPosts.push(body);
        if (failNextObservation) {
          failNextObservation = false;
          return route.abort('failed');
        }
        if (mismatchNextObservation) {
          mismatchNextObservation = false;
          const wrongRow = makeObservationRow(body);
          wrongRow[7] = body.scanRaw + '-回讀不同';
          return route.fulfill({ json: { ok: true, duplicate: false, row: wrongRow, warnings: [] }, headers: corsHeaders() });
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
        const asset = assetRow();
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
    try {
      await page.goto(origin + '/erp-next/');
      await page.locator('.source-note.connected').waitFor();
      await page.locator('[data-mnav="inventory"]').click();
      await page.locator('[data-site="桃園蘆竹"]').click();
      await page.locator('[data-action="mobile-start-session"]').click();
      await page.getByText('已加入', { exact: true }).waitFor();
      await page.locator('[data-select-seat="1"][data-seat-no="1"]').click();
      await page.locator('[data-action="open-seat-inventory"]').waitFor();
      page.once('dialog', dialog => dialog.accept());
      await page.locator('[data-action="open-seat-inventory"]').click();
      await page.locator('[data-action="scan-manual-submit"]').waitFor();

      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-01');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.getByText('結果待查・自動對帳中，原觀察鍵保留', { exact: false }).waitFor();
      assert.equal(observationPosts.length, 1, '首次不確定請求只嘗試一次');
      const firstUnknown = observationPosts[0];
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      for (let attempt = 0; attempt < 120 && observationPosts.length < 2; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 2, '網路恢復後未自動補送');
      await page.getByText('已保存原位置的現場觀察，待核實，不算舊帳已盤。', { exact: false }).waitFor();
      assert.equal(observationPosts.length, 2, '網路恢復後查明未保存，自動以原鍵補送');
      assert.deepEqual(observationPosts[1], firstUnknown, '自動補送沿用完整相同 payload、觀察鍵及傳輸識別');
      assert.ok(statusLookups.some(item => item.observationId === firstUnknown.observationId), '補送前先呼叫唯讀 observation-status');
      assert.ok(requests.some(item => item.method === 'GET' && item.action === 'read' && item.tab === '盤點場次'));
      assert.ok(requests.some(item => item.method === 'GET' && item.action === 'read' && item.tab === '座位圖'));
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-01');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.getByText('這台已掃過，不重複新增。', { exact: true }).waitFor();

      mismatchNextObservation = true;
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-MISMATCH');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.getByText('回讀不符，僅自動查詢', { exact: false }).first().waitFor();
      const mismatchBody = observationPosts.at(-1);
      assert.equal(mismatchBody.scanRaw, 'QR-SMOKE-OBS-MISMATCH');
      await page.waitForTimeout(1100);
      await page.evaluate(() => window.__erpNextThirtySecondTimers[0]?.());
      for (let attempt = 0; attempt < 100 && !statusLookups.some(item => item.observationId === mismatchBody.observationId); attempt += 1) await page.waitForTimeout(50);
      assert.ok(statusLookups.some(item => item.observationId === mismatchBody.observationId), '30 秒掃描頁計時器會自動查詢待查結果');
      assert.equal(observationPosts.filter(body => body.observationId === mismatchBody.observationId).length, 1, '成功但回讀不符只自動查詢，不自動補送');

      failNextObservation = true;
      await page.locator('#manualScanCode').fill('QR-SMOKE-OBS-HISTORICAL');
      await page.locator('[data-action="scan-manual-submit"]').click();
      await page.locator('.field-observation').getByText('QR-SMOKE-OBS-HISTORICAL', { exact: false }).waitFor();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 4; attempt += 1) await page.waitForTimeout(50);
      const historicalBody = observationPosts.at(-1);
      historicalIds.add(historicalBody.observationId);
      await page.waitForTimeout(1100);
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      for (let attempt = 0; attempt < 100 && !statusLookups.some(item => item.observationId === historicalBody.observationId); attempt += 1) await page.waitForTimeout(50);
      assert.ok(statusLookups.some(item => item.observationId === historicalBody.observationId), '舊輪待查只讀取狀態');
      assert.equal(observationPosts.filter(body => body.observationId === historicalBody.observationId).length, 1, '舊輪待查不自動補送');

      failNextObservation = true;
      await page.locator('.field-observation [data-observation-action="new"]').click();
      await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }));
      await page.locator('.field-observation [data-observation-action="save"]').click();
      for (let attempt = 0; attempt < 100 && observationPosts.length < 5; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 5, '沒有 QR 的現場觀察也只先送一次');
      const noQrBody = observationPosts.at(-1);
      assert.equal(noQrBody.labelStatus, '沒有QR');
      await page.locator('.field-observation').getByText('尚未確認保存，原座位與觀察鍵已保留', { exact: false }).waitFor();
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
        window.dispatchEvent(new Event('online'));
      });
      for (let attempt = 0; attempt < 120 && observationPosts.length < 6; attempt += 1) await page.waitForTimeout(50);
      assert.equal(observationPosts.length, 6, '網路恢復後沒有 QR 的待查也自動補送');
      assert.deepEqual(observationPosts.at(-1), noQrBody, '沒有 QR 的重送沿用同一觀察鍵與原始 payload');
      assert.ok(statusLookups.some(item => item.observationId === noQrBody.observationId));
      await page.getByText('已保存原位置的現場觀察，待核實，不算舊帳已盤。', { exact: false }).waitFor();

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
      await page.getByText('已讀回保存 EQ-SMOKE-01。', { exact: true }).waitFor();
      await page.locator('[data-action="scan-camera-stop"]').click();

      const posts = requests.filter(item => item.method === 'POST');
      const actionTabs = posts.map(({ action, tab }) => `${action}:${tab}`).sort();
      assert.deepEqual([...new Set(actionTabs)], ['field-observation:現場觀察', 'position-inventory:座位圖', 'scan-intent:資產', 'shared-session:盤點場次'].sort());
      assert.equal(posts.filter(item => item.action === 'field-observation').length, 6, 'QR重掃不重複；不確定結果只按規則用原鍵補送');
      assert.equal(posts.filter(item => item.action === 'scan-intent').length, 1, '相機重複掃描同一序號只保存一次');
      assert.equal(posts.some(item => ['append', 'update', 'delete', 'position-input', 'seat-event'].includes(item.action)), false);
      const statusRequests = requests.filter(item => item.action === 'observation-status');
      assert.ok(statusRequests.length >= 4, '待查筆透過 observation-status 自動查詢');
      for (const status of statusRequests) {
        assert.equal(status.method, 'GET');
        assert.equal(status.tab, '現場觀察');
        assert.match(status.url, /[?&]observationId=/);
        assert.equal(status.headers.authorization, 'Bearer mock-access-token');
        assert.equal(status.headers['x-zg-erp-protocol'], 'shared-round-v1');
        assert.equal(status.headers.apikey, undefined);
        assert.equal(status.body, null);
      }
      for (const post of posts) {
        assert.equal(post.headers.authorization, 'Bearer mock-access-token');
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
