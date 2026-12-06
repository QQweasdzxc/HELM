// Install playwright-core, then run with CHROMIUM_PATH pointing to Chromium.
// PLAYWRIGHT_MODULE may point to an installation outside the checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const repo = fileURLToPath(new URL('..', import.meta.url));
const base = process.env.VOYAGE_BASE || '86e63c9607210369bf55c46bee928aa87d7aead9';
const origin = 'http://helm.test';
const fixture = await readFile(new URL('voyage-fixture.js', import.meta.url));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const voyageObserverPattern = /\/(?:helm-voyage|15-82-settings-card|helm-(?:endtime-stage85|form-polish-stage86|gcal-status-stage89|worklog-text-stage90|worklog-move-stage91))\.js$/;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });

async function capture(version, width, touch, theme) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch });
  page.setDefaultTimeout(6000);
  const requests = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const profile = { id: 'profile', ecp_responsible_person: '值班員', ecp_department: '航務' };
  const exportSettings = { id: 'settings', ecp_owner: '值班員', ecp_department: '航務' };
  await page.addInitScript(({ theme, observerMatcher }) => {
    localStorage.setItem('helm.theme.v2', theme);
    localStorage.setItem('zhuge_ai_os_google_auth_session_v1', JSON.stringify({
      access_token: 'mock.' + btoa(JSON.stringify({ sub: 'mock-user', exp: 2147483647 })) + '.mock'
    }));
    window.voyageObservers = 0;
    const Observer = MutationObserver;
    window.MutationObserver = class extends Observer {
      constructor(callback) {
        super(callback);
        const src = document.currentScript?.src;
        if (src && new RegExp(observerMatcher).test(new URL(src).pathname)) window.voyageObservers++;
      }
    };
  }, { theme, observerMatcher: voyageObserverPattern.source });
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname.startsWith('/rest/v1/rpc/')) return route.fulfill({ status: 404 });
      const method = request.method();
      const resource = url.pathname.split('/').at(-1);
      if (resource === 'tw-holidays') return route.fulfill({ json: [] });
      const body = request.postDataJSON();
      requests.push({ method, path: url.pathname + url.search, body });
      let json;
      if (resource === 'worklog-google-sync') {
        assert.deepEqual(body, { action: 'status' });
        json = { status: 'connected', calendarName: '航務測試日曆' };
      } else if (resource === 'user_work_profiles') {
        if (method === 'PATCH') Object.assign(profile, body);
        json = [method === 'GET' && profile.ecp_responsible_person === '回讀測試員'
          ? { ...profile, ecp_responsible_person: '回讀確認員' } : profile];
      } else if (resource === 'user_export_settings') {
        if (method === 'PATCH') Object.assign(exportSettings, body);
        json = [exportSettings];
      } else if (resource === 'work_entries') {
        json = [{ work_date: '2026-12-06', title: '測試任務', ecp_task_name_snapshot: '' }];
      } else if (resource === 'helm_ui_prefs') {
        json = url.searchParams.get('pref_key') === 'eq.settings-roles'
          ? [{ value: { roles: [{ id: 'role', name: '航務', task: '測試任務' }] } }] : [];
      } else {
        assert.equal(resource, 'user_ecp_tasks');
        json = [{ id: 'task', name: '測試任務', is_active: true, sort_order: 0 }];
      }
      return route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } });
    }
    if (url.origin !== origin) return route.abort();
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    let data;
    if (file === 'assets/1-1-8-helm-docs-cards-order.js') {
      data = fixture;
    } else if (version === 'before') {
      try {
        data = execFileSync('git', ['show', base + ':' + file], { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch {
        return route.fulfill({ status: 404 });
      }
    } else {
      try {
        data = await readFile(resolve(repo, file));
      } catch {
        return route.fulfill({ status: 404 });
      }
    }
    const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' };
    return route.fulfill({ body: data, contentType: (mime[file.split('.').at(-1)] ?? 'application/octet-stream') });
  });

  const states = {};
  const snapshot = async (label, selector) => {
    states[label] = await page.locator(selector).evaluateAll((roots) => {
      function describe(node, hidden) {
        const style = getComputedStyle(node);
        const invisible = hidden || style.display === 'none' || style.visibility === 'hidden';
        const children = [...node.childNodes].flatMap((child) => {
          if (child.nodeType === Node.ELEMENT_NODE) return [describe(child, invisible)];
          if (child.nodeType === Node.TEXT_NODE && child.data.trim()) return [{ text: child.data.trim(), invisible }];
          return [];
        });
        return {
          tag: node.localName, display: style.display, minHeight: style.minHeight,
          fontSize: style.fontSize, paddingBottom: style.paddingBottom,
          value: node.matches('input,select') ? node.value : undefined, children
        };
      }
      return roots.map((node) => describe(node, !!node.closest('[hidden]')));
    });
    assert.ok(states[label].length, label);
  };

  try {
    await page.goto(origin);
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), touch);
    await page.locator('.hw-heading h1', { hasText: '航行日誌' }).waitFor();
    await page.locator('.hw-sync + p[data-hig89]').waitFor({ state: 'attached' });
    await snapshot('航行日誌', 'aside.tf-nav, .tf-board');
    await page.locator('#month').dispatchEvent('click');
    await snapshot('切換月份', '.tf-board');

    for (const title of ['新增工時', '編輯工時', '記錄請假', '批次工時']) {
      await page.evaluate((value) => window.mockWorklogDialog(value), title);
      const dialog = page.locator('dialog.hw-dialog');
      await dialog.locator('.helm-endtime-85', { hasText: '結束 隔天 01:30' }).waitFor();
      const relatedTask = dialog.locator('[data-hig90-hide]');
      await relatedTask.waitFor({ state: 'attached' });
      assert.equal(await relatedTask.isVisible(), false);
      await dialog.getByRole('button', { name: '儲存工時', exact: true }).waitFor();
      assert.equal(await dialog.locator('label.helm-hide-86').count(), title === '記錄請假' ? 2 : 0);
      await snapshot(title, 'dialog.hw-dialog');
      await dialog.locator('input[type=time]').fill('10:30');
      await dialog.locator('.helm-endtime-85', { hasText: '結束 12:30' }).waitFor();
    }

    await page.locator('dialog.hw-dialog').evaluate((d) => d.remove());
    await page.getByRole('button', { name: '航行日誌', exact: true }).dispatchEvent('click');
    await page.getByRole('button', { name: '航行設定' }).dispatchEvent('click');
    await page.locator('#hig91-ecp').waitFor();
    assert.match(await page.locator('.hig91-stat').textContent(), /2026-12/);
    for (const title of ['職務', 'ECP 設定', 'ECP 匯入檔', 'Google 日曆連結', '知識庫']) {
      assert.equal(await page.locator('#helm-settings h2').filter({ hasText: title }).count(), 1, title);
    }
    await snapshot('航行設定', '#helm-settings');

    const [download] = await Promise.all([
      page.waitForEvent('download'), page.locator('#hig91-ecp button').dispatchEvent('click')
    ]);
    const filename = download.suggestedFilename();
    const fileHash = sha(await readFile(await download.path()));
    assert.equal(filename, 'ECP-2026-12.csv');
    assert.equal(fileHash, sha('date,task\n2026-12-06,\n'));
    await page.locator('.hig91-warn', { hasText: '12/06 測試任務' }).waitFor();
    await page.locator('.hig91-msg', { hasText: /已產生 1 筆原格式ECP(?:月報|匯入檔)。/ }).waitFor();
    await snapshot('下載結果與提醒', '#helm-settings');
    // Also capture the compiled notice in its visible container after leaving settings.
    await page.getByRole('button', { name: '航行日誌', exact: true }).dispatchEvent('click');
    await snapshot('日誌下載提示', '.hw-notice');
    await page.getByRole('button', { name: '航行日誌', exact: true }).dispatchEvent('click');

    await page.getByRole('button', { name: '航行設定' }).dispatchEvent('click');
    await page.locator('#hig91-ecp').waitFor();
    await page.locator('#helm-settings .hs-fields input').first().fill('回讀測試員');
    await page.getByRole('button', { name: '儲存負責人與部門' }).dispatchEvent('click');
    await page.waitForFunction(() =>
      document.querySelector('#helm-settings .hs-fields input')?.value === '回讀確認員'
    );
    const writes = requests.filter(({ method }) => method === 'PATCH');
    assert.equal(writes.length, 2);
    const finalWrite = requests.indexOf(writes.at(-1));
    assert.ok(requests.slice(finalWrite + 1).some(({ method, path }) => method === 'GET' && path.includes('/user_work_profiles?')));
    assert.ok(requests.slice(finalWrite + 1).some(({ method, path }) => method === 'GET' && path.includes('/user_export_settings?')));
    await snapshot('設定儲存讀回', '#helm-settings');
    const observers = await page.evaluate(() => window.voyageObservers);
    assert.equal(observers, version === 'before' ? 6 : 1);
    assert.deepEqual(errors, []);
    return { states, observers, filename, fileHash, requests };
  } finally {
    await page.close();
  }
}

const results = [];
try {
  for (const width of [390, 1440]) {
    for (const touch of [false, true]) {
      for (const theme of ['native', 'tron']) {
        const before = await capture('before', width, touch, theme);
        const after = await capture('after', width, touch, theme);
        assert.equal(after.filename, before.filename);
        assert.equal(after.fileHash, before.fileHash);
        const normalizeRequests = (requests) => requests.map(({ method, path, body }) => {
          if (body?.updated_at) body = { ...body, updated_at: '<timestamp>' };
          return JSON.stringify({ method, path, body });
        }).sort();
        assert.deepEqual(normalizeRequests(after.requests), normalizeRequests(before.requests));
        const differences = [];
        const snapshotHashes = {};
        for (const [label, state] of Object.entries(after.states)) {
          const old = JSON.stringify(before.states[label]);
          const current = JSON.stringify(state);
          if (old !== current) {
            if (!['下載結果與提醒', '日誌下載提示'].includes(label)) assert.deepEqual(state, before.states[label], label);
            assert.equal(old.replace('已產生 1 筆原格式ECP月報。', '已產生 1 筆原格式ECP匯入檔。'), current, label);
            differences.push(label);
          }
          assert.doesNotMatch(current, /"text":"[^"]*(?:正式|月報)[^"]*","invisible":false/);
          snapshotHashes[label] = { before: sha(old), after: sha(current) };
        }
        assert.deepEqual(differences, ['下載結果與提醒', '日誌下載提示']);
        results.push({
          width, pointer: touch ? 'coarse' : 'fine', theme, differences,
          observers: [before.observers, after.observers], snapshotHashes,
          download: { filename: after.filename, sha256: after.fileHash }
        });
        console.log(width, touch ? 'coarse' : 'fine', theme, 'PASS');
      }
    }
  }
  const output = { base, chromium: browser.version(), results };
  if (process.env.VOYAGE_RESULTS) await writeFile(process.env.VOYAGE_RESULTS, JSON.stringify(output, null, 2) + '\n');
} finally {
  await browser.close();
}
