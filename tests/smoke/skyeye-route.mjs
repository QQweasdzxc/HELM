// 天眼鑑庫專用網址 /ERP 的路由測試：直接開啟、重整停留、權限門檻、離開與返回。
import assert from 'node:assert/strict';

const BRIDGE = 'https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge';
const ACCOUNT = 'route-smoke@example.test';
const SESSION = 'route-session-0001-0000-0000-000000000001';
const SITE = '桃園蘆竹';
const ZONE = '航空城堡 / A 1F大門口';

const ASSET_HEADER = ['資產編號', '名稱', '型號', '序號', '據點', '區域', '保管人', '專案', '狀態', '品牌', '產地', '類型', '製造年份', 'PO編號', '採購日期', '啟用日期', '保固到期', '來源', '建立時間', '建立人', '最後異動時間', '使用部門', '舊帳記錄鍵', '舊帳出處', '舊帳快照', '資料補入時間'];
const SESSION_HEADER = ['場次鍵', '據點', '區域', '定位方式', '緯度', '經度', '定位精度', '專案範圍', '經手人', '開始時間', '狀態', '結束時間', '使用部門', '共同盤點識別'];
const RECORD_HEADER = ['場次鍵', '資產編號', '判定', '現場據點', '現場區域', '時間', '次數', '處置', '使用部門', '本次專案', '經手人'];
const SEAT_HEADER = ['事件鍵', '類型', '圖版本', '據點', '區域', '座位編號', '資產編號', '內容JSON', '時間', '經手人'];
const OBSERVATION_HEADER = ['觀察鍵', '場次鍵', '據點', '區域', '圖版本', '座位編號', '標籤狀態', '掃碼原文', '設備序號', '型號', '備註', '掃描時間', '保存時間', '經手人', '核對狀態', '位置盤點鍵'];
const MOVEMENT_HEADER = ['事件鍵', '日期', '事件類型', '資產編號', '來自地點', '至地點', '數量', '經手人', '備註', '出處'];
const SITE_HEADER = ['據點', '區域', 'QR內容', '緯度', '經度'];

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,x-zg-erp-protocol',
  };
}

async function makeContext(browser, origin, { signedIn = true, gate = () => true, appAllowed = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1375, height: 900 }, serviceWorkers: 'block' });
  const bridgeRequests = [];
  if (signedIn) {
    await context.addInitScript(({ sessionKey, account }) => {
      localStorage.setItem(sessionKey, JSON.stringify({ access_token: 'mock.' + btoa(JSON.stringify({ sub: account, session_id: 'fixture-session', exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=+$/, '') + '.sig', user: { id: account, email: account } }));
    }, { sessionKey: 'zhuge_ai_os_google_auth_session_v1', account: ACCOUNT });
  }
  const reads = {
    '資產': { header: ASSET_HEADER, rows: [['EQ-ROUTE-01', '測試話機', 'T54W', 'SN-1', SITE, ZONE, '保管人', '', '使用中', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']] },
    '盤點場次': { header: SESSION_HEADER, rows: [[SESSION, SITE, ZONE, '手機盤點', '', '', '', '測試專案', ACCOUNT, new Date().toISOString(), '進行中', '', '測試部門', 'erp-shared-round-v1']] },
    '盤點紀錄': { header: RECORD_HEADER, rows: [] },
    '座位圖': { header: SEAT_HEADER, rows: [] },
    '現場觀察': { header: OBSERVATION_HEADER, rows: [] },
    '流轉紀錄': { header: MOVEMENT_HEADER, rows: [] },
    '位置表': { header: SITE_HEADER, rows: [[SITE, ZONE, '', '', '']] },
  };
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === new URL(origin).origin) return route.continue();
    if (url.origin !== new URL(BRIDGE).origin) return route.abort();
    const shell = json => route.fulfill({ json, headers: corsHeaders() });
    if (url.pathname.endsWith('/auth/v1/user')) return shell({ id: ACCOUNT, email: ACCOUNT });
    if (url.pathname.endsWith('/rpc/resolve_app_access')) return shell({ status: appAllowed?'APPROVED':'REJECTED', effective_allowed: appAllowed });
    if (url.pathname.endsWith('/rpc/helm_feature_allowed_v1')) {
      const g = gate();
      if (g instanceof Error) return route.abort('failed');
      return shell(g);
    }
    if (url.pathname.endsWith('/rpc/resolve_creator_capability')) return shell({ is_creator: false });
    if (url.pathname.includes('ownboard_owner_display_config')) return shell({ workspace_id: 'ws-test', projects: [], statuses: [] });
    if (url.pathname.includes('owner_issue_read') || url.pathname.includes('helm_owner_media_read')) return shell({ prefix: 'TF', issues: [] });
    if (!url.pathname.includes('/functions/v1/zg-ledger-bridge')) return shell([]);
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders() });
    if (url.searchParams.get('action') === 'read') bridgeRequests.push(url.searchParams.get('tab'));
    const result = reads[url.searchParams.get('tab')];
    if (result) return route.fulfill({ json: result, headers: corsHeaders() });
    return shell({ ok: true });
  });
  return { context, bridgeRequests };
}

const isErpPath = (page) => new URL(page.url()).pathname.replace(/\/+$/, '').endsWith('/ERP');

export async function registerSkyeyeRouteTests({ test, browser, origin }) {
  await test('鑑庫網址 /ERP 直接開啟自動進鑑庫，重整後停留', async () => {
    const { context } = await makeContext(browser, origin);
    const page = await context.newPage();
    const requested=[];page.on('request',r=>requested.push(r.url()));
    page.setDefaultTimeout(12000);
    try {
      await page.goto(origin + '/HELM/ERP/');
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      assert.ok(isErpPath(page), '進入鑑庫後網址維持 /ERP');
      await page.locator('#skyeyeApp').getByText('總覽：老闆問，直接念這頁', { exact: true }).waitFor();
      await page.locator('[data-site="桃園蘆竹"]').waitFor();
      await page.locator('[data-action="go-seats"]').waitFor();
      await page.locator('[data-action="go-result"]').waitFor();
      await page.locator('[data-action="go-query"]').waitFor();
      assert.equal(await page.locator('aside.tf-nav,#root,section.tf-board:not(#helm-erpnext)').count(),0);
      assert.ok(!requested.some(u=>/4-helm-board-native-start-name|owner_issue_read|ownboard_owner_display_config/.test(u)));
      if(process.env.HELM_ROUTE_SCREENSHOTS)await page.screenshot({path:process.env.HELM_ROUTE_SCREENSHOTS+'/helm-standalone-desktop.png',fullPage:true});
      for(const width of [390,320]){await page.setViewportSize({width,height:850});await page.locator('#skyeyeApp').getByText('總覽：老闆問，直接念這頁', { exact: true }).waitFor();assert.equal(await page.locator('aside.tf-nav,#root').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.HELM_ROUTE_SCREENSHOTS)await page.screenshot({path:`${process.env.HELM_ROUTE_SCREENSHOTS}/helm-standalone-${width}.png`,fullPage:true});}
      await page.setViewportSize({width:1280,height:900});
      await page.reload();
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      await page.locator('#skyeyeApp').getByText('總覽：老闆問，直接念這頁', { exact: true }).waitFor();
      assert.ok(isErpPath(page), '整頁重整後仍停留在鑑庫');
    } finally { await context.close(); }
  });

  await test('鑑庫網址與 HELM 內入口共用同版模組、正式資料與顯示', async () => {
    const {context}=await makeContext(browser,origin);
    async function inspect(path,embedded){
      const page=await context.newPage(); const local=[]; const bridge=[]; const gates=[]; const writes=[];
      page.on('request',r=>{const u=new URL(r.url());if((u.pathname.includes('/erp-native/')&&!u.pathname.endsWith('/15-skyeye-standalone.css'))||u.pathname.endsWith('/helm-refresh-controller.js'))local.push(u.pathname+u.search);
        if(u.pathname.endsWith('/rpc/resolve_app_access')||u.pathname.endsWith('/rpc/helm_feature_allowed_v1'))gates.push(u.pathname.split('/').pop());
        if(u.pathname.includes('/zg-ledger-bridge')&&r.method()==='GET')bridge.push(u.search);
        if(u.pathname.includes('/zg-ledger-bridge')&&r.method()==='POST')writes.push(u.search);});
      await page.goto(origin+path);if(embedded)await page.locator('.helm-erpnext-entry').click();
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      await page.locator('#skyeyeApp').getByText('總覽：老闆問，直接念這頁', { exact: true }).waitFor();
      const scope=await page.locator('#skyeyeApp').innerText();
      assert.match(scope,/桃園・蘆竹・航空城堡/);
      assert.match(scope,/0／1 已掃到/);
      await page.locator('[data-action="go-result"]').click();
      await page.locator('#skyeyeApp').getByText('盤點結果', { exact: true }).waitFor();
      assert.match(await page.locator('#skyeyeApp').innerText(),/還沒掃到/);
      await page.locator('[data-action="go-seats"]').click();
      await page.locator('[data-action="go-sites"]').click();
      await page.locator('[data-action="go-query"]').click();
      await page.locator('#skyeyeApp').getByText('查設備', { exact: true }).waitFor();
      const result=await page.locator('#skyeyeApp').innerText(); assert.match(result,/EQ-ROUTE-01/);
      assert.equal(await page.locator('aside.tf-nav').count(),embedded?1:0);
      await page.close();return {scope,result,local:[...new Set(local)].sort(),bridge:[...new Set(bridge)].sort(),gates:[...new Set(gates)].sort(),writes};
    }
    try {const direct=await inspect('/HELM/ERP/',false),embedded=await inspect('/HELM/',true);assert.deepEqual(direct,embedded);assert.equal(direct.writes.length,0);assert.equal(direct.bridge.filter(q=>q.includes('action=read')).length,7);assert.deepEqual(direct.gates,['helm_feature_allowed_v1','resolve_app_access']);}
    finally {await context.close();}
  });

  await test('HELM 內鑑庫切換外觀後保持內嵌', async () => {
    for (const width of [1375,390]) {
      const {context}=await makeContext(browser,origin);
      const page=await context.newPage(); page.setDefaultTimeout(12000);
      await page.setViewportSize({width,height:900});
      try {
        await page.goto(origin+'/HELM/');
        await page.locator('aside.tf-nav').waitFor({state:'attached'});
        if(width===390) await page.locator('button.tf-nav-toggle').click();
        await page.locator('.helm-erpnext-entry').click();
        await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
        assert.ok(isErpPath(page));
        const before=await page.evaluate(()=>localStorage.getItem('helm.theme.v2'));
        await page.getByRole('button',{name:'切換外觀主題'}).click();
        const choices=page.locator('.helm-theme-panel button[role="menuitemradio"][aria-pressed="false"]');
        await choices.first().click();
        await page.locator('aside.tf-nav').waitFor({state:'attached'});
        await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
        assert.ok(isErpPath(page));
        assert.notEqual(await page.evaluate(()=>localStorage.getItem('helm.theme.v2')),before);
        assert.equal(await page.locator('#skyeye-standalone').count(),0);
        assert.equal(await page.locator('.helm-erpnext-entry[aria-current="page"]').count(),1);
        if(process.env.HELM_ROUTE_SCREENSHOTS) await page.screenshot({path:process.env.HELM_ROUTE_SCREENSHOTS+'/helm-erp-theme-stays-embedded-'+width+'.png'});
        await page.goto(origin+'/HELM/ERP/');
        await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
        assert.equal(await page.locator('aside.tf-nav').count(),0);
      } finally {await context.close();}
    }
  });

  await test('鑑庫網址無權限時留在獨立頁、不讀資料', async () => {
    const {context,bridgeRequests}=await makeContext(browser,origin,{gate:()=>false});
    try {const page=await context.newPage();await page.goto(origin+'/HELM/ERP/');await page.getByText('目前帳號沒有天眼鑑庫權限。',{exact:true}).waitFor();assert.ok(isErpPath(page));assert.equal(await page.locator('aside.tf-nav,#helm-erpnext,#root').count(),0);assert.deepEqual(bridgeRequests,[]);}
    finally {await context.close();}
  });

  await test('鑑庫網址未獲 HELM 核准時不讀取鑑庫', async () => {
    const {context,bridgeRequests}=await makeContext(browser,origin,{appAllowed:false});
    try {const page=await context.newPage();await page.goto(origin+'/HELM/ERP/');await page.getByText('目前帳號沒有 HELM 使用權限。',{exact:true}).waitFor();assert.ok(isErpPath(page));assert.deepEqual(bridgeRequests,[]);}
    finally {await context.close();}
  });

  await test('鑑庫網址暫時查不到權限時顯示重新確認，恢復後進入', async () => {
    let fail = true;
    const { context, bridgeRequests } = await makeContext(browser, origin, { gate: () => (fail ? new Error('down') : true) });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    try {
      await page.goto(origin + '/HELM/ERP/');
      await page.getByText('重新確認權限', { exact: true }).waitFor();
      assert.deepEqual(bridgeRequests, [], '確認權限前不讀取鑑庫資料');
      assert.ok(isErpPath(page), '等待確認時網址維持 /ERP');
      fail = false;
      await page.getByRole('button', { name: '重新確認權限' }).click();
      await page.locator('#helm-erpnext .erp-app[data-skyeye-ready]').waitFor();
      assert.ok(isErpPath(page), '權限恢復後進入鑑庫且網址維持 /ERP');
    } finally { await context.close(); }
  });

  await test('鑑庫網址未登入時不送出任何鑑庫讀取', async () => {
    const { context, bridgeRequests } = await makeContext(browser, origin, { signedIn: false });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    try {
      await page.goto(origin + '/HELM/ERP/');
      await page.getByText('使用 Google 登入', { exact: true }).waitFor();
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('#helm-erpnext').count(), 0, '未登入不開鑑庫畫面');
      assert.deepEqual(bridgeRequests, [], '未登入時不讀取鑑庫資料');
    } finally { await context.close(); }
  });
}
