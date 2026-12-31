// 天眼鑑庫借還(TQ-372)：手機掃碼/手動編號借出與歸還、逾期提醒、桌機詳細管理、migration 權限斷言。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const SITE = '桃園蘆竹';
const ZONE = '航空城堡 / A 1F大門口';
const ASSET_HEADER = ['資產編號', '名稱', '型號', '序號', '據點', '區域', '保管人', '專案', '狀態', '品牌', '產地', '類型', '製造年份', 'PO編號', '採購日期', '啟用日期', '保固到期', '來源', '建立時間', '建立人', '最後異動時間', '使用部門', '舊帳記錄鍵', '舊帳出處', '舊帳快照', '資料補入時間'];
const SESSION_HEADER = ['場次鍵', '據點', '區域', '定位方式', '緯度', '經度', '定位精度', '專案範圍', '經手人', '開始時間', '狀態', '結束時間', '使用部門', '共同盤點識別'];
const RECORD_HEADER = ['場次鍵', '資產編號', '判定', '現場據點', '現場區域', '時間', '次數', '處置', '使用部門', '本次專案', '經手人'];
const SEAT_HEADER = ['事件鍵', '類型', '圖版本', '據點', '區域', '座位編號', '資產編號', '內容JSON', '時間', '經手人'];
const OBSERVATION_HEADER = ['觀察鍵', '場次鍵', '據點', '區域', '圖版本', '座位編號', '標籤狀態', '掃碼原文', '設備序號', '型號', '備註', '掃描時間', '保存時間', '經手人', '核對狀態', '位置盤點鍵'];
const MOVEMENT_HEADER = ['事件鍵', '日期', '事件類型', '資產編號', '來自地點', '至地點', '數量', '經手人', '備註', '出處'];
const SITE_HEADER = ['據點', '區域', 'QR內容', '緯度', '經度'];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'access-control-allow-headers': 'authorization,content-type,apikey,prefer,x-zg-erp-protocol' };
const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function makeContext(browser, origin, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', hasTouch: width === 390, isMobile: width === 390 });
  const payload = Buffer.from(JSON.stringify({ sub: '00000000-0000-0000-0000-0000000000aa', session_id: 'loan-session', exp: 4102444800, email: 'loan-smoke@example.test' })).toString('base64url');
  await context.addInitScript(token => {
    localStorage.setItem('zhuge_ai_os_google_auth_session_v1', JSON.stringify({ refresh_token: 'r', access_token: token }));
  }, 'mock.' + payload + '.mock');
  const reads = {
    '資產': { header: ASSET_HEADER, rows: [
      ['EQ-LOAN-01', '測試筆電', 'X1', 'SN-LOAN-1', SITE, ZONE, '保管人', '', '使用中', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
      ['EQ-LOAN-02', '測試投影機', 'P2', 'SN-LOAN-2', SITE, ZONE, '保管人', '', '閑置', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    ] },
    '盤點場次': { header: SESSION_HEADER, rows: [['loan-session-1', SITE, ZONE, '手機盤點', '', '', '', '測試專案', 'loan-smoke@example.test', new Date().toISOString(), '進行中', '', '測試部門', 'erp-shared-round-v1']] },
    '盤點紀錄': { header: RECORD_HEADER, rows: [] },
    '座位圖': { header: SEAT_HEADER, rows: [] },
    '現場觀察': { header: OBSERVATION_HEADER, rows: [] },
    '流轉紀錄': { header: MOVEMENT_HEADER, rows: [] },
    '位置表': { header: SITE_HEADER, rows: [[SITE, ZONE, '', '', '']] },
  };
  // 借還表 mock:一筆逾期未還(EQ-LOAN-02),其餘由畫面借出/歸還寫入。
  const loans = [{
    id: 'loan-overdue-1', asset_code: 'EQ-LOAN-02', asset_name: '測試投影機', asset_serial: 'SN-LOAN-2',
    borrower_name: '逾期借用人', borrowed_at: new Date(Date.now() - 10 * 864e5).toISOString(), due_date: day(-3),
    returned_at: null, returned_by: null, note: '', created_by: 'x', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }];
  const writes = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === new URL(origin).origin) return route.continue();
    if (url.hostname !== 'lenpbbhwxyyfwgvjcozf.supabase.co') return route.abort();
    const shell = json => route.fulfill({ json, headers: cors });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/rest/v1/helm_asset_loans')) {
      if (request.method() === 'GET') return shell(loans);
      const body = JSON.parse(request.postData() || '{}');
      writes.push({ method: request.method(), search: url.search, body });
      if (request.method() === 'POST') {
        if (loans.some(l => l.asset_code === body.asset_code && !l.returned_at)) return route.fulfill({ status: 409, json: { message: 'duplicate key' }, headers: cors });
        const row = { id: 'loan-new-' + loans.length, borrowed_at: new Date().toISOString(), returned_at: null, returned_by: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body };
        loans.unshift(row);
        return shell([row]);
      }
      if (request.method() === 'PATCH') {
        const id = decodeURIComponent((url.searchParams.get('id') || '').replace(/^eq\./, ''));
        const row = loans.find(l => l.id === id && (!url.searchParams.get('returned_at') || !l.returned_at));
        if (!row) return shell([]);
        Object.assign(row, body);
        return shell([row]);
      }
      return shell([]);
    }
    if (url.pathname.endsWith('/rpc/resolve_app_access')) return shell({ status: 'APPROVED', effective_allowed: true });
    if (url.pathname.endsWith('/rpc/helm_feature_allowed_v1')) return shell(true);
    if (url.pathname.endsWith('/rpc/resolve_creator_capability')) return shell({ is_creator: false });
    if (url.pathname.includes('ownboard_owner_display_config')) return shell({ workspace_id: 'ws-test', projects: [], statuses: [] });
    if (url.pathname.includes('owner_issue_read') || url.pathname.includes('helm_owner_media_read')) return shell({ prefix: 'TF', issues: [] });
    if (url.pathname.includes('/functions/v1/zg-ledger-bridge')) {
      const result = reads[url.searchParams.get('tab')];
      return shell(result || { ok: true });
    }
    return shell([]);
  });
  return { context, loans, writes };
}

export async function registerSkyeyeLoanTests({ test, browser, origin }) {
  await test('天眼借還 migration：skyeye 開關 RLS、select/insert/update 可、delete 不給、防改 trigger', async () => {
    const mig = await readFile(join(repo, 'supabase/migrations/20261231_skyeye_asset_loans.sql'), 'utf8');
    assert.match(mig, /create table if not exists public\.helm_asset_loans/);
    assert.equal(mig.split("private.helm_feature_allowed(auth.uid(), 'skyeye')").length - 1, 4, 'select/insert/update 都要 gate skyeye');
    assert.match(mig, /grant select, insert, update on public\.helm_asset_loans to authenticated/);
    assert.ok(!/grant[^;]*delete/i.test(mig), '不給 delete grant');
    assert.ok(!/for delete/i.test(mig), '不建 delete policy');
    assert.match(mig, /created_by = auth\.uid\(\)/, '新增只能記自己經手');
    assert.match(mig, /where returned_at is null/, '同一台同時只能一筆未歸還');
    assert.match(mig, /LOAN_IMMUTABLE/, '設備/借用人不可改');
    const app = await readFile(join(repo, 'assets/erp-native/skyeye-app.js'), 'utf8');
    assert.ok(app.includes('/rest/v1/helm_asset_loans'), '前端走借還表 REST');
    assert.ok(app.includes('逾期未還') && app.includes('確認借出') && app.includes('確認歸還'), '借出/歸還/逾期文案齊全');
    const css = await readFile(join(repo, 'assets/erp-native/skyeye-app.css'), 'utf8');
    assert.match(css, /\.sk-overdue\{color:var\(--helm-danger/, '逾期色走主題 token');
    assert.ok(!/\.sk-(loan|field|overdue)[^{]*\{[^}]*#[0-9a-f]{3,6}/i.test(css.replace(/var\(--helm-danger,#ff453a\)/g, '')), '借還樣式不寫死顏色');
  });

  await test('天眼借還手機 390：逾期提醒、手動編號借出、掃序號歸還、不溢出、相鄰盤點不影響', async () => {
    const { context, loans, writes } = await makeContext(browser, origin, 390);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    try {
      await page.goto(origin + '/HELM/ERP/');
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      // 首頁逾期提醒(只在天眼內,不推播)
      await page.locator('#skyeyeApp').getByText(/有 1 台逾期未還/).first().waitFor();
      await page.locator('[data-action="go-loans"]').first().click();
      await page.locator('#skyeyeApp').getByText('借還', { exact: true }).waitFor();
      await page.locator('#skyeyeApp').getByText(/逾期未還（預計/).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '390 借還頁不橫向溢出');
      if (process.env.HELM_LOAN_SCREENSHOTS) await page.screenshot({ path: process.env.HELM_LOAN_SCREENSHOTS + '/loans-390.png', fullPage: true });
      // 手動輸入編號借出
      await page.locator('#loanCode').fill('EQ-LOAN-01');
      await page.locator('[data-action="loan-lookup"]').click();
      await page.locator('#skyeyeApp').getByText(/測試筆電 · EQ-LOAN-01/).waitFor();
      await page.locator('#loanBorrower').fill('借用人甲');
      await page.locator('#loanDue').fill(day(5));
      await page.locator('[data-action="loan-borrow"]').click();
      await page.locator('#skyeyeApp').getByText(/已借出：測試筆電/).waitFor();
      assert.equal(writes.filter(w => w.method === 'POST').length, 1, '借出只寫一筆');
      assert.equal(writes[0].body.borrower_name, '借用人甲');
      assert.equal(writes[0].body.due_date, day(5));
      // 重複借出被擋(畫面先擋,不再送出)
      await page.locator('#loanCode').fill('EQ-LOAN-01');
      await page.locator('[data-action="loan-lookup"]').click();
      await page.locator('#skyeyeApp').getByText(/借用人 借用人甲|借用人甲/).first().waitFor();
      assert.equal(await page.locator('[data-action="loan-borrow"]').count(), 0, '已借出不再顯示借出鈕');
      // 用序號查詢並歸還
      await page.locator('#loanCode').fill('SN-LOAN-1');
      await page.locator('[data-action="loan-lookup"]').click();
      await page.locator('[data-action="loan-return"]').first().click();
      await page.locator('#skyeyeApp').getByText(/已歸還：測試筆電/).waitFor();
      assert.ok(loans.find(l => l.asset_code === 'EQ-LOAN-01').returned_at, '歸還已寫入');
      // 查不到編號給白話訊息、不寫入
      await page.locator('#loanCode').fill('NOPE-404');
      await page.locator('[data-action="loan-lookup"]').click();
      await page.locator('#skyeyeApp').getByText(/清冊中找不到/).waitFor();
      // 相鄰功能:回首頁進盤點座位圖仍正常
      await page.locator('[data-action="go-sites"]').click();
      await page.locator('[data-action="go-seats"]').click();
      await page.locator('#skyeyeApp').getByText(/點一個位子|先按下面大按鈕/).waitFor();
      await page.locator('[data-action="go-sites"]').click();
      await page.locator('[data-action="go-loans"]').first().click();
      await page.locator('#skyeyeApp').getByText(/借出中（1 台）/).waitFor();
    } finally { await context.close(); }
  });

  await test('天眼借還桌機：詳細管理改預計歸還日與備註、歸還紀錄、不溢出', async () => {
    const { context, loans } = await makeContext(browser, origin, 1280);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    try {
      await page.goto(origin + '/HELM/ERP/');
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      await page.locator('[data-action="go-loans"]').first().click();
      await page.locator('#skyeyeApp').getByText(/借出中（1 台）/).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '桌機借還頁不橫向溢出');
      if (process.env.HELM_LOAN_SCREENSHOTS) await page.screenshot({ path: process.env.HELM_LOAN_SCREENSHOTS + '/loans-desktop.png', fullPage: true });
      // 桌機改逾期那筆的預計歸還日+備註
      await page.locator('#loanDue-loan-overdue-1').fill(day(2));
      await page.locator('#loanNote-loan-overdue-1').fill('已聯絡借用人');
      await page.locator('[data-action="loan-edit"][data-loan-id="loan-overdue-1"]').click();
      await page.locator('#skyeyeApp').getByText(/已更新預計歸還日/).waitFor();
      assert.equal(loans[0].due_date, day(2));
      assert.equal(loans[0].note, '已聯絡借用人');
      assert.equal(await page.locator('#skyeyeApp').getByText(/逾期未還（預計/).count(), 0, '改期後不再逾期');
      // 歸還後進歸還紀錄
      await page.locator('[data-action="loan-return"][data-loan-id="loan-overdue-1"]').click();
      await page.locator('#skyeyeApp').getByText(/已歸還：測試投影機/).waitFor();
      await page.locator('[data-action="loan-history"]').click();
      await page.locator('#skyeyeApp').getByText(/已歸還 \d{4}-\d{2}-\d{2}/).waitFor();
    } finally { await context.close(); }
  });
}
