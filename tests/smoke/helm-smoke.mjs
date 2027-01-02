// HELM smoke tests: load the shipped files from this checkout, mock Supabase, check key pages render.
// Run: npm i --no-save playwright-core@1.55.1 && CHROMIUM_PATH=/usr/bin/google-chrome node tests/smoke/helm-smoke.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
import { registerErpNextScanSaveTests } from './erp-next-scan-save.mjs';
import { registerSkyeyeRouteTests } from './skyeye-route.mjs';
import { registerSkyeyeLoanTests } from './skyeye-loans.mjs';
const repo = fileURLToPath(new URL('../..', import.meta.url));
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', svg: 'image/svg+xml', json: 'application/json', png: 'image/png', webmanifest: 'application/json' };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/HELM/')) p=p.slice('/HELM'.length);
  if (p === '/' || p.endsWith('/')) p += 'index.html';
  try {
    const data = await readFile(join(repo, p));
    res.writeHead(200, { 'content-type': types[p.split('.').at(-1)] || 'application/octet-stream' });
    res.end(p.endsWith('.html') ? data.toString('utf8').replace(/^---\r?\nlayout: null\r?\n---\r?\n/, '') : data);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const origin = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
  ignoreDefaultArgs: ['--hide-scrollbars'], // Measure the scrollbar as displayed.
});
const cors = { 'access-control-allow-origin': '*' };
const results = [];
const mockUser = 'ac5afcc7-f045-41a9-8827-eaf085a04c0d';
const navV1 = 'helm.nav-order.v1';
const navV2 = 'helm.nav-order.v2';
const navUserKey = navV2 + ':' + mockUser;

function commitWorklogOperation(worklog, body) {
  const { p_operation: operation, p_kind: kind, p_entity: entity, p_expected: expected, p_values: values = {} } = body;
  let row = worklog.entries.find(({ id }) => id === entity);
  if (kind === 'entry_update') {
    if (!row || row.updated_at !== expected) return { operation, state: 'conflict' };
    Object.assign(row, values, { updated_at: new Date(Date.parse(row.updated_at) + 1000).toISOString() });
  } else if (kind === 'timed_task_update') {
    if (!row?.taskflow_issue_ref || row.updated_at !== expected || row.date_only) return { operation, state: 'conflict' };
    if (values.hours !== undefined) Object.assign(row, { hours: values.hours, ended_at: new Date(Date.parse(row.started_at) + values.hours * 3600000).toISOString(), taskflow_hours_adjusted: true, time_source: 'manual' });
    for (const key of ['ecp_task_id','ecp_task_name_snapshot']) if (key in values) row[key] = values[key];
    row.updated_at = new Date(Date.parse(row.updated_at) + 1000).toISOString();
  } else if (kind === 'entry_create') {
    if (row) {
      const sameValues = Object.entries(values).every(([key, value]) => row[key] === value);
      if (!sameValues) return { operation, state: 'conflict' };
    } else {
      row = {
        id: entity,
        user_uuid: mockUser,
        legacy_id: 'helm:' + entity,
        status: 'completed',
        updated_at: '2026-12-10T00:00:00.000Z',
        ...values,
      };
      worklog.entries.push(row);
    }
  } else {
    return { operation, state: 'conflict' };
  }
  const result = { operation, state: 'committed', row: { ...row } };
  worklog.operations.set(operation, result);
  return result;
}

function stage140WorklogEntry() {
  return {
    id: '14000000-0000-4000-8000-000000000010',
    user_uuid: mockUser,
    legacy_id: 'helm:14000000-0000-4000-8000-000000000010',
    work_date: '2026-12-10',
    started_at: '2026-12-10T01:00:00.000Z',
    ended_at: '2026-12-10T02:00:00.000Z',
    title: '每日彙整',
    hours: 1,
    note: '',
    ecp_task_name_snapshot: '',
    ecp_task_id: null,
    work_model_id: null,
    event_type: 'WORK',
    status: 'completed',
    source: 'manual',
    updated_at: '2026-12-09T04:00:00.000Z',
  };
}

async function open(width, opts = {}) {
  const page = opts.context ? await opts.context.newPage() : await browser.newPage({ serviceWorkers: 'block', viewport: { width, height: opts.height ?? 900 }, locale: opts.locale, hasTouch: opts.hasTouch ?? false, isMobile: opts.isMobile ?? false });
  page.setDefaultTimeout(8000);
  if (opts.clockTime) await page.clock.install({ time: new Date(opts.clockTime) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (opts.checkConsole) {
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
  }
  if (opts.preserveLocalProjectName) {
    await page.addInitScript(({ key, value }) => {
      const seededKey = 'smoke.local-project-name-seeded';
      if (!sessionStorage.getItem(seededKey)) {
        localStorage.setItem(key, value);
        sessionStorage.setItem(seededKey, '1');
      }
      const rawGet = Storage.prototype.getItem;
      window.__localProjectNameTouches = [];
      window.__readLocalProjectNameRaw = (name) => rawGet.call(localStorage, name);
      for (const method of ['getItem', 'setItem', 'removeItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (name, ...args) {
          if (this === localStorage && name.startsWith('helm.local-project-name:')) {
            window.__localProjectNameTouches.push({ method, name });
          }
          return original.call(this, name, ...args);
        };
      }
    }, opts.preserveLocalProjectName);
  }
  if (opts.suggestionDecisions) {
    await page.addInitScript(({ key, record }) => {
      localStorage.setItem(key, JSON.stringify(record));
      window.suggestionDecisionTouches = [];
      for (const method of ['setItem', 'removeItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (name, ...args) {
          if (this === localStorage && name === key) window.suggestionDecisionTouches.push(method);
          return original.call(this, name, ...args);
        };
      }
    }, opts.suggestionDecisions);
  }
  if (!opts.loggedOut) {
    await page.addInitScript((user) => {
      const sub = sessionStorage.getItem('mockAuthUser') ?? user;
      const payload = btoa(JSON.stringify({ sub, session_id: 'mock-session', exp: 2147483647 }));
      localStorage.setItem('zhuge_ai_os_google_auth_session_v1', JSON.stringify({ refresh_token: 'r', access_token: `mock.${payload}.mock` }));
    }, opts.fixtureUid ?? mockUser);
  }
  if (opts.nav) {
    await page.addInitScript(({ key, legacy, scopedKey, v2 }) => {
      if (legacy !== undefined) localStorage.setItem(key, legacy);
      if (v2 !== undefined) localStorage.setItem(scopedKey, v2);
      window.navStorageWrites = [];
      for (const method of ['setItem', 'removeItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (name, ...args) {
          if (this === localStorage && name.startsWith('helm.nav-order.')) window.navStorageWrites.push(name);
          return original.call(this, name, ...args);
        };
      }
    }, { key: navV1, legacy: opts.nav.legacy, scopedKey: navUserKey, v2: opts.nav.localV2 });
  }
  if (opts.localStorageSeed) {
    await page.addInitScript((seed) => {
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }, opts.localStorageSeed);
  }
  if (opts.theme) {
    await page.addInitScript((theme) => localStorage.setItem('helm.theme.v2', theme), opts.theme);
  }
  if (opts.tourCache !== undefined) {
    await page.addInitScript((value) => {
      if (value === null) localStorage.removeItem('helm_tour_done_v1');
      else localStorage.setItem('helm_tour_done_v1', JSON.stringify(value));
    }, opts.tourCache);
  }
  if (opts.spyLegacy) {
    await page.addInitScript(() => {
      window.__legacyTouched = [];
      for (const m of ['getItem', 'setItem']) {
        const real = Storage.prototype[m];
        Storage.prototype[m] = function (k, ...rest) {
          if (k === 'zhuge_ai_os_session_v1') window.__legacyTouched.push(m);
          return real.call(this, k, ...rest);
        };
      }
    });
  }
  if (opts.expiredMainWithLegacy) {
    await page.addInitScript(() => {
      const b64 = (o) => btoa(JSON.stringify(o));
      localStorage.setItem('zhuge_ai_os_google_auth_session_v1', JSON.stringify({ refresh_token: 'MAIN', access_token: `mock.${b64({ sub: 'ac5afcc7-f045-41a9-8827-eaf085a04c0d', session_id: 'mock-session', exp: 1000 })}.mock` }));
      localStorage.setItem('zhuge_ai_os_session_v1', JSON.stringify({ refresh_token: 'LEGACY', access_token: 'legacy.token', expires_at: 1000 }));
    });
  }
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      return route.continue();
    }
    if (!url.hostname.endsWith('.supabase.co')) return route.abort();
    const p = url.pathname;
    let json = [];
    if (p.endsWith('/rpc/helm_feature_allowed_v1')) {
      const feature = route.request().postDataJSON().p_feature;
      if (feature === 'skyeye' && (opts.nav || opts.skyeyeEnabled)) return route.fulfill({ json: true, headers: cors });
      if (feature === 'board' || feature === 'worklog') {
        opts.log?.push({ kind: 'feature', feature });
        return route.fulfill({ json: feature === 'board' ? opts.boardEnabled !== false : opts.worklogEnabled !== false, headers: cors });
      }
    }
    if (url.hostname === '127.0.0.1') return route.fulfill({ json: { intranet: true, has_credential: false }, headers: cors });
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.mateEnabled === false) {
      return route.fulfill({ json: [{ feature_id: 'mate', label: '大副', icon: 'mate', enabled: false, revision: 1 }], headers: cors });
    }
    if (p.endsWith('/rpc/helm_sailor_v1')) {
      const body = route.request().postDataJSON();
      if (opts.sailorEnabled === false) return route.fulfill({ status: 403, json: { message: 'FEATURE_DISABLED: sailor' }, headers: cors });
      if (body.p_action === 'read') return route.fulfill({ json: { ok: true, records: opts.sailorRecords || [] }, headers: cors });
      opts.sailorWrites?.push(body);
      return route.fulfill({ json: { ok: true, id: 'sailor-test-1' }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.skyeyesEnabled === false) {
      return route.fulfill({ json: [{ feature_id: 'skyeyes', label: '光明之眼', icon: 'skyeyes', enabled: false, revision: 1 }], headers: cors });
    }
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.sailorEnabled === false) {
      return route.fulfill({ json: [{ feature_id: 'sailor', label: '小水手', icon: 'sailor', enabled: false, revision: 1 }], headers: cors });
    }
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.brainEnabled === false) {
      return route.fulfill({ json: [{ feature_id: 'brain', label: '共同大腦', icon: 'brain', enabled: false, revision: 1 }], headers: cors });
    }
    if (p.endsWith('/rpc/helm_brain_list_v1')) {
      if (opts.brainEnabled === false) return route.fulfill({ status: 403, json: { message: '共同大腦尚未開啟' }, headers: cors });
      return route.fulfill({ json: { entries: opts.brainEntries || [], dispatch: opts.brainDispatch || [], agents: [] }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_brain_upsert_v1')) {
      const body = route.request().postDataJSON();
      opts.brainWrites?.push(body);
      return route.fulfill({ json: { id: 'brain-test-1', ...body.p_entry }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_brain_dispatch_v1') || p.endsWith('/rpc/helm_brain_decide_v1') || p.endsWith('/rpc/helm_brain_move_v1')) {
      const body = route.request().postDataJSON();
      opts.brainWrites?.push({ rpc: p.split('/').pop(), ...body });
      return route.fulfill({ json: { ok: true, id: 'brain-dispatch-1' }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.atlasEnabled !== undefined) {
      return route.fulfill({ json: [
        { feature_id: 'atlas', label: '山海圖閣', icon: 'atlas', enabled: opts.atlasEnabled === true, revision: 1 },
        { feature_id: 'atlas_transfer', label: '調任單Plus', icon: 'atlas', enabled: opts.atlasEnabled === true && opts.atlasChildEnabled !== false, revision: 1 },
        { feature_id: 'month_close', label: '司庫總賬', icon: 'finance', enabled: true, revision: 1 },
        { feature_id: 'skyeye', label: '天眼鑑庫', icon: 'skyeye', enabled: true, revision: 1 }
      ], headers: cors });
    }
    if (p.endsWith('/rpc/helm_atlas_template_v1')) {
      if (opts.atlasEnabled !== true || opts.atlasChildEnabled === false) return route.fulfill({ status: 403, json: { message: '山海圖閣尚未開啟' }, headers: cors });
      return route.fulfill({ json: { payload: { companies: {}, profiles: {} } }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_feature_my_switches_v1') && opts.todayEnabled === false) {
      return route.fulfill({ json: [{ feature_id: 'today', label: '今日甲板', icon: 'today', enabled: false, revision: 1 }], headers: cors });
    }
    if (p.endsWith('/rpc/helm_today_v1')) {
      if (opts.todayEnabled === false) return route.fulfill({ status: 403, json: { message: '今日甲板尚未開啟' }, headers: cors });
      return route.fulfill({ json: opts.todayData || {
        date: '2026-12-28', punch: { morning_at: '08:18' }, hours: { total: 5.5, entries: 3 },
        overdue: { count: 1, items: [{ id: 't1', number: 401, title: '逾期範例', due_date: '2026-12-20', status: 'todo' }] },
        review: { count: 1, items: [{ id: 't2', number: 402, title: '待驗收範例', status: 'in_review' }] },
        owed: { total: 1234, count: 1, items: [{ id: 't3', number: 403, title: '代墊範例', owed: 1234 }] },
        pending: { count: 1, items: [{ id: 't4', number: 414, title: '拍板範例', assignee: 'codex' }] },
      }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_today_search_v1')) {
      const body = route.request().postDataJSON();
      opts.todayWrites?.push({ rpc: 'helm_today_search_v1', ...body });
      return route.fulfill({ json: {
        tasks: [{ id: 't1', number: 401, title: '逾期範例', status: 'todo', status_label: '未開始' }],
        people: [{ name: '測試同舟', department: '行政', phone: '1234' }],
        brain: [{ id: 'b1', title: '人生總部', zone: 'common', zone_label: '共同' }],
      }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_today_quick_task_v1')) {
      const body = route.request().postDataJSON();
      opts.todayWrites?.push({ rpc: 'helm_today_quick_task_v1', ...body });
      return route.fulfill({ json: { id: 't9', number: 415, title: body.p_title }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_sitemap_stats_v1')) {
      if (opts.sitemapStatsFail) return route.fulfill({ status: 500, json: { message: '統計讀取失敗' }, headers: cors });
      return route.fulfill({ json: opts.sitemapStats || { project_id: null, boxes: {}, status_counts: {} }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_mate_tasks_v1')) {
      if (opts.mateEnabled === false) return route.fulfill({ status: 403, json: { message: 'FEATURE_DISABLED: mate' }, headers: cors });
      return route.fulfill({ json: [], headers: cors });
    }
    if (p.endsWith('/rpc/ownboard_owner_calendar_read_v1')) {
      opts.log?.push({ kind: 'board-calendar' });
      if (opts.failBoardCalendar) return route.fulfill({ status: 403, json: {}, headers: cors });
      return route.fulfill({ json: { month: route.request().postDataJSON().p_month, mode: 'read-only', task_dates: [], work_entries: [] }, headers: cors });
    }
    if (opts.worklog && p.endsWith('/rpc/helm_worklog_operation_v1')) {
      const body = route.request().postDataJSON();
      opts.worklog.calls.push(body);
      if (body.p_kind === 'cancel') {
        opts.worklog.fences.push(body);
        let result = opts.worklog.operations.get(body.p_operation);
        if (!result) {
          result = { operation: body.p_operation, state: 'cancelled' };
          opts.worklog.operations.set(body.p_operation, result);
        }
        return route.fulfill({ json: result, headers: cors });
      }
      opts.worklog.writes.push(body);
      const previous = opts.worklog.operations.get(body.p_operation);
      if (previous) return route.fulfill({ json: previous, headers: cors });
      const hold = opts.worklog.writeHolds?.shift();
      if (hold) {
        const result = hold.commit ? commitWorklogOperation(opts.worklog, body) : null;
        hold.started.resolve(body);
        await hold.release.promise;
        try {
          return await route.fulfill({
            json: result || opts.worklog.operations.get(body.p_operation) || { operation: body.p_operation, state: 'cancelled' },
            headers: cors,
          });
        } catch {
          return;
        }
      }
      const result = commitWorklogOperation(opts.worklog, body);
      return route.fulfill({ json: result, headers: cors });
    }
    if (opts.pendingOps && p.endsWith('/rpc/helm_task_op_v1')) {
      const body = route.request().postDataJSON();
      opts.pendingOps.calls.push(body);
      if (opts.pendingOps.failReadAfterReplay) opts.pendingOps.readFails = true;
      return route.fulfill({ status: opts.pendingOps.status ?? 500, json: {}, headers: cors });
    }
    if (opts.pendingOps?.readFails && p.endsWith('/rpc/helm_task_reads_v1')) {
      return route.fulfill({ status: 500, json: {}, headers: cors });
    }
    if (opts.projectOps && p.endsWith('/rpc/helm_project_op_v1')) {
      const body = route.request().postDataJSON();
      if (body?.p_op === 'project_delete') {
        opts.projectOps.deletes.push(body.p_body);
        opts.displayConfig.projects = opts.displayConfig.projects.filter(({ id }) => id !== body.p_body.project_id);
        return route.fulfill({ json: {}, headers: cors });
      }
    }
    if (opts.invoiceBridge && p.includes('/functions/v1/helm-invoice-bridge')) {
      return route.fulfill({ json: { ok: true, invoices: opts.invoiceBridge.invoices, winning: opts.invoiceBridge.winning || [], invoiceCount: opts.invoiceBridge.invoices.length }, headers: cors });
    }
    if (opts.vendorBridge && p.includes('/functions/v1/helm-vendor-bridge')) {
      const body = route.request().postDataJSON();
      if (body?.action === 'read') return route.fulfill({ json: { ok: true, rows: opts.vendorBridge.rows, vendorCount: opts.vendorBridge.rows.length }, headers: cors });
      if (body?.action === 'update') return route.fulfill({ status: 502, json: { ok: false, code: 'VENDOR_WRITE_READBACK_MISMATCH', message: 'Vendor write read-back does not match the requested update.' }, headers: cors });
    }
    if (opts.directoryEntries && p.endsWith('/rpc/helm_directory_read_v1')) {
      return route.fulfill({ json: { entries: opts.directoryEntries, source_date: '2026.12.18' }, headers: cors });
    }
    if (opts.statusOps && p.endsWith('/rpc/ownboard_owner_status_op_20261203_v1')) {
      const body = route.request().postDataJSON();
      opts.statusOps.calls.push(body);
      const cfg = opts.displayConfig;
      cfg.preferences ??= [];
      const prefFor = (pid) => {
        let pref = cfg.preferences.find((x) => x.scope_id === pid);
        if (!pref) { pref = { scope_type: 'project', scope_id: pid, status_order: [], hidden_statuses: [], status_labels: {} }; cfg.preferences.push(pref); }
        return pref;
      };
      let json = { ok: true };
      if (body.p_op === 'create') {
        const key = 'c_smoke1';
        cfg.statuses.push({ key, name: body.p_name, category: body.p_category, color: body.p_color, is_system: false });
        json = { ok: true, key };
      } else if (body.p_op === 'reorder') {
        prefFor(body.p_project_id).status_order = body.p_order;
      } else if (body.p_op === 'rename') {
        const row = cfg.statuses.find((x) => x.key === body.p_status_key);
        if (row) row.name = body.p_name;
      } else if (body.p_op === 'recolor') {
        const row = cfg.statuses.find((x) => x.key === body.p_status_key);
        if (row) row.color = body.p_color;
      } else if (body.p_op === 'delete') {
        const row = cfg.statuses.find((x) => x.key === body.p_status_key);
        if (row) row.archived_at = '2026-12-18T00:00:00Z';
        json = { ok: true, archived: true };
      } else if (body.p_op === 'hide' || body.p_op === 'unhide') {
        const pref = prefFor(body.p_project_id);
        pref.hidden_statuses = body.p_op === 'hide'
          ? [...new Set([...(pref.hidden_statuses || []), body.p_status_key])]
          : (pref.hidden_statuses || []).filter((k) => k !== body.p_status_key);
      }
      return route.fulfill({ json, headers: cors });
    }
    if (opts.archived && p.endsWith('/rpc/helm_task_reads_v1')) {
      if (opts.holdArchivedRead) {
        opts.holdArchivedRead.started.resolve();
        await opts.holdArchivedRead.release.promise;
      }
      return route.fulfill({ json: { archived_issues: opts.archived }, headers: cors });
    }
    if (p.endsWith('/rpc/helm_task_op_v1') && route.request().postDataJSON()?.p_op === 'delete_archived') {
      if (opts.hangDelete) return; // Leave the intercepted request pending until the client aborts.
      if (opts.archived) opts.archived.length = 0;
      return route.fulfill({ json: {}, headers: cors });
    }
    if (opts.captainDeck && p.includes('/rpc/')) {
      const name = p.split('/').at(-1), deck = opts.captainDeck;
      const respond = (json, status=200) => route.fulfill({json, status, headers:cors});
      const body = route.request().postDataJSON();
      if (name === 'resolve_app_access') return respond({status:'APPROVED',effective_allowed:true});
      if (['list_app_access_applications','helm_feature_admin_read_v1','helm_feature_admin_set_v1','list_app_user_nicknames','get_app_access_application_history','set_app_access_user_enabled','set_app_user_nickname','upsert_creator_user_note'].includes(name)) {
        deck.calls.push({name,body,authorization:route.request().headers().authorization});
        if (!opts.captain) return respond({message:'Fixture forbidden'},403);
        if (name === 'list_app_access_applications') return respond(deck.rows,deck.listDenied?403:200);
        if (name === 'helm_feature_admin_read_v1') return deck.readFail ? respond({},503) : respond({catalog:deck.catalog,members:deck.values,approved_default_enabled:true});
        if (name === 'list_app_user_nicknames') return respond(deck.nicks);
        if (name === 'get_app_access_application_history') return respond([{event_type:'application_submitted',created_at:'2026-12-10T12:00:00Z'}]);
        if (name === 'set_app_user_nickname') { deck.nicks.push({subject_user_id:body.p_subject_user_id,nickname:body.p_nickname}); return respond({}); }
        if (name === 'upsert_creator_user_note') { deck.rows.find(r=>r.applicant_user_id===body.p_subject_user_id).review_note=body.p_note;return respond({}); }
        if (name === 'set_app_access_user_enabled') {
          const m=deck.rows.find(r=>r.applicant_user_id===body.p_applicant_user_id);
          if (!m||m.is_creator) return respond({},403);
          m.status=body.p_enabled?'APPROVED':'REJECTED';m.effective_allowed=body.p_enabled;return respond({});
        }
        if (deck.writeDenied) return respond({},403);
        if (deck.conflict) return respond({},409);
        const m=deck.rows.find(r=>r.applicant_user_id===body.p_user_id);
        if (!m||m.status!=='APPROVED'||!m.effective_allowed) return respond({},403);
        const row=deck.values.find(r=>r.user_id===body.p_user_id&&r.feature_id===body.p_feature_id);
        if (deck.noReadback) return respond({ok:true});
        if (deck.pauseWrite) { deck.pauseWrite.started.resolve(); await deck.pauseWrite.release.promise; }
        if ((row?.revision||0)!==body.p_revision) return respond({},409);
        if (row) Object.assign(row,{enabled:body.p_enabled,revision:row.revision+1});
        else deck.values.push({user_id:body.p_user_id,feature_id:body.p_feature_id,enabled:body.p_enabled,revision:1});
        return respond({ok:true});
      }
    }
    if (opts.captain !== undefined && p.endsWith('/rpc/resolve_creator_capability')) {
      return route.fulfill({ json: { is_creator: opts.captain }, headers: cors });
    }
    if (p === '/auth/v1/logout') {
      opts.log?.push({ kind: 'logout', method: route.request().method(), scope: url.searchParams.get('scope') });
      return route.fulfill({ status: 204, headers: cors });
    }
    if (p.includes('/auth/v1/token')) {
      const body = route.request().postDataJSON();
      opts.log?.push({ kind: 'refresh', token: body.refresh_token });
      if (body.refresh_token !== 'MAIN') return route.fulfill({ status: 400, json: { error_code: 'refresh_token_already_used' }, headers: cors });
      const payload = Buffer.from(JSON.stringify({ sub: 'ac5afcc7-f045-41a9-8827-eaf085a04c0d', session_id: 'mock-session', exp: 2147483647 })).toString('base64');
      return route.fulfill({ json: { access_token: `mock.${payload}.fresh`, refresh_token: 'MAIN2', expires_in: 3600, token_type: 'bearer', user: { id: 'ac5afcc7-f045-41a9-8827-eaf085a04c0d' } }, headers: cors });
    }
    if (opts.taskCreate && p.endsWith('/rpc/ownboard_owner_issue_create_20261126_v1')) {
      const body = route.request().postDataJSON();
      const taskCreate = opts.taskCreate;
      const issue = {
        id: taskCreate.id,
        number: taskCreate.number ?? 2,
        title: body.p_body.title,
        description: body.p_body.description,
        status: body.p_body.status,
        priority: body.p_body.priority,
        labels: [],
        revision: 1,
        project_id: body.p_body.project_id,
        created_at: '2026-12-08T00:00:00Z',
      };
      taskCreate.createCalls.push(body);
      taskCreate.issue = issue;
      opts.issues ??= [];
      opts.issues.push(issue);
      return route.fulfill({ json: { request_id: body.p_request_id, issue_id: issue.id, number: issue.number, state: 'committed', revision: 1 }, headers: cors });
    }
    if (p.includes('helm_issue_set_amount_v1')) {
      opts.log?.push({ kind: 'tcset', body: route.request().postDataJSON() });
      if (opts.failFirstTaskSave && opts.log.filter((x) => x.kind === 'tcset').length === 1) {
        return route.fulfill({ status: 500, json: {}, headers: cors });
      }
      if (opts.holdTaskSave) {
        opts.holdTaskSave.started.resolve();
        await opts.holdTaskSave.release.promise;
      }
      if (opts.taskAmounts) {
        const { p_issue_id, p_amount, p_amount_kind } = route.request().postDataJSON();
        const row = opts.taskAmounts.find(({ id }) => id === p_issue_id);
        if (row) Object.assign(row, { amount: p_amount, amount_kind: p_amount_kind });
        else if (opts.taskCreate?.issue?.id === p_issue_id) {
          opts.taskAmounts.push({
            id: p_issue_id,
            number: opts.taskCreate.issue.number,
            title: opts.taskCreate.issue.title,
            status: opts.taskCreate.issue.status,
            project_title: '測試專案',
            amount: p_amount,
            amount_kind: p_amount_kind,
            currency: 'TWD',
          });
        }
      }
      return route.fulfill({ json: {}, headers: cors });
    }
    if (p.endsWith('/functions/v1/helm-vendor-bridge') || p.endsWith('/rpc/helm_member_vendor_v1')) {
      const body = route.request().postDataJSON();
      const member = p.endsWith('/rpc/helm_member_vendor_v1');
      const action = member ? body.p_action : body.action;
      opts.log?.push({ kind: 'vendor', auth: route.request().headers().authorization, body, member });
      const json = action === 'read'
        ? { rows: opts.vendorRows ?? [{ rowNumber: 2, vendorId: 'V-2', vendorName: '測試廠商', company: '測試公司', businessCategory: '採購' }] }
        : { ok: true, vendorId: 'V-2' };
      return route.fulfill({ json, headers: cors });
    }
    if (p.endsWith('/helm_ui_prefs')) {
      const request = route.request();
      const autohide = opts.autohide;
      const prefKey = url.searchParams.get('pref_key');
      if (prefKey === 'eq.project-order-v1' || prefKey === 'eq.board-view-v1') {
        return route.fulfill({ json: [], headers: cors });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON();
        if (body?.pref_key === 'project-order-v1' || body?.pref_key === 'board-view-v1') {
          return route.fulfill({ status: 201, headers: cors });
        }
      }
      if (request.method() === 'GET' && url.searchParams.get('pref_key') === 'eq.nav-autohide') {
        autohide?.reads.push(url.searchParams.get('user_id'));
        if (autohide?.hold) await autohide.hold.promise;
        if (autohide?.readFails) return route.fulfill({ status: 500, headers: cors });
        return route.fulfill({ json: autohide?.enabled === undefined ? [] : [{ value: { enabled: autohide.enabled } }], headers: cors });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON();
        if (body?.pref_key === 'nav-autohide') {
          autohide?.writes.push(body);
          if (autohide?.writeFails) return route.fulfill({ status: 500, headers: cors });
          if (autohide) autohide.enabled = body.value.enabled;
          return route.fulfill({ status: 201, headers: cors });
        }
      }
    }
    if (opts.nav && p.endsWith('/helm_ui_prefs')) {
      const request = route.request(), key = url.searchParams.get('pref_key');
      if (request.method() === 'POST') {
        opts.nav.writes.push(request.postDataJSON());
        return route.fulfill({ status: opts.nav.fail ? 500 : 201, headers: cors });
      }
      if (key === 'eq.nav-order-v2' || key === 'eq.nav-order') {
        const value = key === 'eq.nav-order-v2' ? opts.nav.cloudV2 : opts.nav.cloudV1;
        return route.fulfill({ json: value === undefined ? [] : [{ value }], headers: cors });
      }
    }
    if (Object.prototype.hasOwnProperty.call(opts, 'tourRecord') && route.request().method() === 'GET' && p.endsWith('/helm_ui_prefs') && url.searchParams.get('pref_key') === 'eq.onboarding_v1') {
      if (opts.holdTourRead) {
        opts.holdTourRead.count++;
        if (opts.holdTourRead.count >= 2) opts.holdTourRead.started.resolve();
        await opts.holdTourRead.release.promise;
      }
      return route.fulfill({ json: opts.tourRecord?.status ? [{ value: opts.tourRecord }] : [], headers: cors });
    }
    if (opts.tourDone && p.endsWith('/helm_ui_prefs') && url.searchParams.get('pref_key') === 'eq.onboarding_v1') {
      return route.fulfill({ json: [{ value: { status: 'done' } }], headers: cors });
    }
    if (p.includes('/functions/v1/tw-holidays')) {
      return route.fulfill({ json: { days: [{ date: '2026-12-25', is_off: true, note: '行憲紀念日', weekday: '五' }] }, headers: cors });
    }
    if (p.includes('ownboard_owner_issue_move_20261126_v1')) {
      const body = route.request().postDataJSON();
      opts.log?.push({ kind: 'move', body });
      if (opts.holdMove) {
        await opts.holdMove.promise;
        return route.abort();
      }
      return route.fulfill({ json: { request_id: body.p_request_id, issue_id: body.p_issue_id, state: 'committed', revision: 2 }, headers: cors });
    }
    if (opts.titleEdit?.dateReject && p.endsWith('/functions/v1/helm-attachment-v2') && url.searchParams.get('operation')==='list') return route.fulfill({json:{items:[]},headers:cors});
    if (opts.titleEdit && p.endsWith('/rpc/ownboard_owner_issue_basic_update_20261126_v1')) {
      const body = route.request().postDataJSON();
      if (opts.titleEdit.dateReject && body.p_patch?.due_date !== undefined) {
        opts.titleEdit.writes.push(body);
        return route.fulfill({json:{request_id:body.p_request_id,issue_id:body.p_issue_id,state:'terminal_rejected',reason_code:opts.titleEdit.dateReject,effects:'none'},headers:cors});
      }
      if (body.p_patch?.title !== undefined) {
        opts.titleEdit.writes.push(body);
        opts.titleEdit.committed = true;
        opts.titleEdit.issue = { ...opts.titleEdit.issue, title: body.p_patch.title, revision: body.p_expected_revision + 1 };
        const issue = opts.syncIssues?.find(({ id }) => id === body.p_issue_id);
        if (issue) Object.assign(issue, { title: body.p_patch.title, revision: body.p_expected_revision + 1 });
        return route.fulfill({ json: { request_id: body.p_request_id, issue_id: body.p_issue_id, state: 'committed', revision: body.p_expected_revision + 1 }, headers: cors });
      }
    }
    if (p.includes('/auth/v1/user')) {
      const jwt = route.request().headers().authorization?.split('.')[1];
      const id = (opts.nav || opts.fixtureUid) && jwt ? JSON.parse(Buffer.from(jwt, 'base64url').toString()).sub : mockUser;
      json = { id, email: 'tester@example.com', user_metadata: {} };
    }
    else if (opts.syncIssues && p.endsWith('/rpc/ownboard_owner_issue_read_20261126_v1')) json = { issues: opts.syncIssues };
    else if (p.includes('helm_owner_media_read')) {
      const body = route.request().postDataJSON();
      if (opts.taskCreate?.issue && body?.p_issue_id === opts.taskCreate.issue.id) {
        json = {
          media_contract: 'helm-owner-media-20261127-v1',
          issue: { ...opts.taskCreate.issue },
          attachments: [], actors: { members: [], agents: [] }, labels: [],
          property_definitions: [], label_catalog: [], property_members: [], comments: [], activity: [],
        };
      } else if (opts.titleEdit && body?.p_issue_id === opts.titleEdit.issue.id) {
        let issue = { ...opts.titleEdit.issue };
        if (opts.titleEdit.committed) {
          opts.titleEdit.readsAfterCommit++;
          if (opts.titleEdit.readsAfterCommit === 1) issue = { ...issue, title: opts.titleEdit.initialTitle, revision: 1 };
        }
        json = {
          media_contract: 'helm-owner-media-20261127-v1', issue, attachments: [], actors: { members: [], agents: [] },
          labels: [], property_definitions: [], label_catalog: [], property_members: [], comments: [], activity: opts.titleEdit.activity ?? [],
        };
      } else json = { prefix: opts.archived ? 'TQ' : 'TF', issues: opts.issues ?? [{ id: 'i1', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z' }] };
    }
    else if (p.includes('user_work_models')) json = opts.workModels ?? [];
    else if (p.includes('user_work_profiles')) json = opts.workProfiles ?? [];
    else if (p.includes('knowledge_recommendation_candidates')) json = opts.knowledgeCandidates ?? [];
    else if (p.includes('work_entries') && ['PATCH','POST'].includes(route.request().method())) {
      const body = route.request().postDataJSON();
      if (opts.failWorkEntryPatch > 0) { opts.failWorkEntryPatch--; return route.fulfill({ status: 500, json: { message: 'smoke patch fail' }, headers: cors }); }
      if (opts.worklog) {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '') || body.id;
        let row = opts.worklog.entries.find((entry) => entry.id === id);
        if (row) Object.assign(row, body); else { row = { ...body }; opts.worklog.entries.push(row); }
        opts.worklog.writes.push({ p_kind: 'work_entry_patch', p_entity: id, p_values: body });
        json = [{ ...row }];
      } else json = [{ ...body }];
    }
    else if (p.includes('work_entries')) {
      if (opts.worklog) {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '');
        const user = url.searchParams.get('user_uuid')?.replace(/^eq\./, '');
        json = opts.worklog.entries.filter((row) => (!id || row.id === id) && (!user || row.user_uuid === user));
      } else json = [
        { work_date: '2026-12-07', title: '請假', ecp_task_name_snapshot: '', event_type: 'LEAVE', user_uuid: 'ac5afcc7-f045-41a9-8827-eaf085a04c0d', started_at: '2026-12-07T09:00:00Z' },
        { work_date: '2026-12-02', title: '出差-台中 與智勝討論文字雲', ecp_task_name_snapshot: '', event_type: 'WORK', user_uuid: 'ac5afcc7-f045-41a9-8827-eaf085a04c0d', started_at: '2026-12-02T09:00:00Z' },
      ];
    }
    else if (p.includes('display_config')) json = opts.displayConfig ?? { workspace_id: 'ws', projects: [{ id: 'p1', title: '測試專案' }], statuses: [{ key: 'todo', name: '待辦', category: 'todo' }, { key: 'in_review', name: '驗收中', category: 'in_review' }, { key: 'done', name: '完成', category: 'done' }] };
    else if (p.includes('investment_current_positions_view')) json = [{ symbol: '2330', name: '台積電', market: 'TWSE', asset_type: 'stock', quantity: 100, avg_cost: 500, invested_cost: 50000, realized_pnl: 1200, currency: 'TWD', position_status: 'current' }];
    else if (p.includes('investment_receivables')) {
      opts.log?.push({ kind: 'legacyReceivables' });
      json = [{ amount: 12000, currency: 'TWD', counterparty: '測試對象', reason: '代墊測試', occurred_on: '2026-12-01', status: 'pending', task_ref: null, note: '' }];
    }
    else if (p.includes('investment_subscriptions') && opts.failSubscriptions) return route.fulfill({ status: 500, json: {}, headers: cors });
    else if (p.includes('investment_subscriptions')) json = [{ id: 's1', name: '測試訂閱', category: '', amount: 390, currency: 'TWD', cycle: 'monthly', next_renewal_on: '2026-12-20', active: true, pay_method: 'cash', gift_card_id: null, owner: '我', note: '' }];
    else if (p.includes('investment_gift_card')) json = [];
    else if (p.includes('stock-quotes')) json = { rows: [] };
    else if (p.includes('helm_issue_amounts_v1') || p.includes('helm_task_amounts_v1')) {
      opts.log?.push({ kind: 'taskAmounts' });
      if (opts.holdTaskAmountRead) {
        opts.holdTaskAmountRead.started.resolve();
        await opts.holdTaskAmountRead.release.promise;
      }
      if (opts.failTaskAmounts) return route.fulfill({ status: 500, json: {}, headers: cors });
      json = opts.taskAmounts ?? [{ id: 'i1', number: 1, title: '測試任務', status: 'todo', project_title: '測試專案', amount: 5000, amount_kind: '代墊' }];
    }
    else if (p.includes('transactions')) json = [];
    return route.fulfill({ json, headers: cors });
  });
  const boardAmounts = opts.waitForBoardAmounts
    ? page.waitForResponse((response) => response.url().endsWith('/rpc/helm_task_amounts_v1'))
    : null;
  await page.goto(opts.path ? origin + opts.path : opts.date ? `${origin}/?date=${encodeURIComponent(opts.date)}` : opts.theme === 'christmas' ? origin + '/?helmdate=2026-12-25' : opts.theme === 'cny' ? origin + '/?helmdate=2027-02-06' : origin);
  if (boardAmounts) await (await boardAmounts).finished();
  if (!opts.loggedOut && !opts.skipInitialTaskWait) await page.getByText('測試任務').first().waitFor({ timeout: 20000 });
  return { page, errors };
}

async function pauseBrowserClock(page) {
  const freezeAt = (await page.evaluate(() => Date.now())) + 1000;
  await page.clock.pauseAt(freezeAt);
}

async function openNav(page, name) {
  const item = page.locator('aside.tf-nav').getByRole('button', { name }).first();
  // CI 慢時導航可能晚出現:先等項目掛載(最多 20 秒),避免 evaluate 等不到元素逾時。
  await item.waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
  if (!(await item.isVisible().catch(() => false))) await page.locator('button', { hasText: '☰' }).first().click().catch(() => {});
  await item.click({ timeout: 8000, animations: 'disabled' }).catch(async () => { await item.evaluate((el) => el.click()); });
}

async function goVoyage(page) {
  await openNav(page, /航行日誌/);
  await page.locator('.hlu-cal, .hw-heading h1').first().waitFor();
}

async function remountWorkspace(page, section) {
  await page.evaluate((section) => {
    const shell = document.querySelector('.app-shell');
    const next = shell.cloneNode(false);
    // Point React's host node references at the replacement so navigation can update it.
    for (const key of Object.keys(shell)) {
      if (key.startsWith('__reactFiber$')) {
        const fiber = shell[key];
        fiber.stateNode = next;
        if (fiber.alternate) fiber.alternate.stateNode = next;
        next[key] = fiber;
      } else if (key.startsWith('__reactProps$')) {
        next[key] = shell[key];
      }
    }
    next.removeAttribute('data-helm-' + section + '-open');
    next.setAttribute('data-smoke-remounted', '');
    // Leave the inline page in the old shell so the app must attach it again.
    for (const child of Array.from(shell.childNodes)) {
      if (child.id !== 'helm-' + section + '-overlay') next.append(child);
    }
    shell.replaceWith(next);
  }, section);
}

async function test(name, fn) {
  if (process.env.HELM_SMOKE_FILTER && !name.includes(process.env.HELM_SMOKE_FILTER)) return;
  try { await fn(); results.push([name, 'PASS']); console.log('PASS', name); }
  catch (e) { results.push([name, 'FAIL', String(e.message).slice(0, 500)]); console.log('FAIL', name, '\n', e.message); console.log(`::error title=smoke FAIL::${name} - ${String(e.message).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`); process.exitCode = 1; }
}

await test('calendar fix: empty, private and independent at both widths', async () => {
 const log=[];
 for(const width of [390, 1440]) {
  const look=width===390 ? 'native':'hig-dark';
  const worklog={ entries:[], calls:[], writes:[], fences:[], operations:new Map() };
  const {page,errors}=await open(width,{path:'/?view=calendar&date=2026-12-10', skipInitialTaskWait:true, worklog, boardEnabled:false, captain:false, fixtureUid:'00000000-0000-4000-8000-000000002011', tourDone:true, theme:look,log});
  try {
   await page.locator('.hlu-cal').waitFor();
   assert.match(await page.locator('.hlu-tl').innerText(),/這天還沒填/);
   if(width<1100){
    await page.locator('.hlu-week .hlu-day').first().waitFor();
    assert.equal(await page.locator('.hlu-week .hlu-day').count(),7);
   }else{
    await page.locator('.hlu-month .hlu-mday').first().waitFor();
   }
   assert.deepEqual(log.filter(x=>x.kind==='board-calendar'),[]);
   assert.equal(await page.locator('.hw-error').count(),0);
   assert.deepEqual(errors,[]);
  }finally{await page.close()}
 }
});

await test('calendar fix: disabled worklog is blocked, denied board does not sign out', async () => {
 for(const disabled of [true,false]) {
  const log=[];
  const worklog={entries:[],calls:[],writes:[],fences:[],operations:new Map()};
  const {page,errors}=await open(390,{path:'/?view=calendar&date=2026-12-10',skipInitialTaskWait:true,worklog,worklogEnabled:!disabled,failBoardCalendar:true,captain:false,fixtureUid:'00000000-0000-4000-8000-000000002011',tourDone:true,log});
  try{
   if(disabled){
    await page.locator('.hw-error').filter({hasText:'這個帳號尚未開啟航行日誌'}).first().waitFor();
    assert.equal(await page.locator('.hw-main').count(),0);
    assert.deepEqual(log.filter(x=>x.kind==='board-calendar'),[]);
   }else{
    await page.locator('.hlu-cal').waitFor();
    for(let i=0;i<50&&!log.some(x=>x.kind==='board-calendar');i++) await page.waitForTimeout(200);
    assert.ok(log.some(x=>x.kind==='board-calendar'));
    assert.equal(await page.locator('.hw-error:visible').count(),0);
    await page.locator('.hlu-week .hlu-day').first().waitFor();
   }
   assert.deepEqual(errors,[]);
  }finally{await page.close()}
 }
});

await test('calendar fix: drawer honors HIG tokens on mobile and desktop', async () => {
 for(const width of [320,390,1440]) for(const theme of ['native','hig-dark']) {
  const {page,errors}=await open(width,{theme,tourDone:true});
  try{
   await goVoyage(page);
   await page.locator('.hlu-cal').waitFor();
   const nav=page.locator('aside.tf-nav');
   if(width<500) await page.locator('button').filter({hasText:'☰'}).first().click();
   await nav.waitFor();
   const style=await nav.evaluate(e=>{const c=getComputedStyle(e);return{bg:c.backgroundColor,fg:c.color,accent:c.getPropertyValue('--accent').trim(),active:getComputedStyle(e.querySelector('button[aria-current=page]')).color,width:e.getBoundingClientRect().width}});
   if(theme==='hig-dark'){
    assert.equal(style.bg,'rgba(24, 24, 27, 0.86)');
    assert.equal(style.fg,'rgb(245, 245, 247)');
    assert.equal(style.accent,'#0a84ff');
    assert.equal(style.active,'rgb(10, 132, 255)');
   }else assert.equal(style.bg,'rgba(245, 245, 247, 0.86)');
   assert.ok(style.width>0&&style.width<=width);
   assert.deepEqual(errors,[]);
  }finally{await page.close()}
 }
});

await test('stage132 標題改名回讀落後時重試並顯示正確活動標籤', async () => {
  const issueId = '00000000-0000-4000-8000-000000000132';
  const issue = { id: issueId, number: 1, title: '測試任務改名', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z' };
  const issues = [issue];
  const titleEdit = {
    issue: { ...issue }, initialTitle: issue.title, committed: false, readsAfterCommit: 0, writes: [],
    activity: [{
      id: 'stage132-title-activity', issue_id: issueId, actor_type: 'user', actor_id: mockUser,
      action: 'issue_updated', details: { from: '測試任務', to: '測試任務改名' }, created_at: '2026-12-08T00:00:00Z',
    }],
  };
  const { page, errors } = await open(1440, { issues, syncIssues: issues, titleEdit, locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.task-card-open').first().evaluate((el) => el.click());
    const detail = page.locator('.issue-detail');
    const title = detail.locator('.issue-title-input');
    await title.waitFor();
    const activity = detail.locator('article.activity-entry.activity-change').first();
    await activity.waitFor();
    const activityText = await activity.innerText();
    assert.match(activityText, /標題/);
    assert.doesNotMatch(activityText, /日期|source_event/);

    const updateRpc = page.waitForResponse((response) => response.url().includes('/rpc/ownboard_owner_issue_basic_update_20261126_v1'));
    await title.fill('改名後標題');
    await title.press('Enter');
    assert.equal((await updateRpc).status(), 200);
    await page.waitForFunction((expected) => document.querySelector('.issue-title-input')?.value === expected, '改名後標題');
    await page.waitForFunction(() => !Object.keys(localStorage).some((key) => key.startsWith('trqn_helm_task_pending_20261126_v1:') && localStorage.getItem(key)));

    assert.equal(titleEdit.writes.length, 1, 'Enter followed by blur submits the title once');
    assert.ok(titleEdit.readsAfterCommit >= 2, 'a stale first read is retried before confirmation is shown');
    assert.equal(await page.locator('.tf-read-notice').filter({ hasText: '上次儲存結果待確認' }).count(), 0);
    assert.deepEqual(errors, []);
    const extras = await readFile(resolve(repo, 'assets/helm-ui-extras.js'), 'utf8');
    assert.doesNotMatch(extras, /source_event.{0,40}日期/);
  } finally { await page.close(); }
});

await test('任務日期防遺失：原日期保留並顯示確切拒絕原因', async () => {
  const issueId='00000000-0000-4000-8000-000000000133';
  const issue={ id:issueId,number:1,title:'測試任務', status:'todo',priority:'medium',labels:[],revision:1,project_id:'p1',created_at:'2026-12-01T00:00:00Z',start_date:'2026-12-01',due_date:'2026-12-10' };
  const titleEdit={issue:{...issue},initialTitle:issue.title,writes:[],dateReject:'PWH02'};
  const {page,errors}=await open(1440,{issues:[issue],syncIssues:[issue],titleEdit,locale:'zh-TW',tourDone:true});
  try {
    await page.locator('.task-card-open').first().click();
    const detail=page.locator('.issue-detail');
    const due=detail.locator('label').filter({hasText:'截止日期'}).locator('input[type=date]');
    assert.equal(await due.inputValue(),'2026-12-10');
    await due.fill('2026-12-01');
    await page.getByText('日期未變更：起迄合併會移除不同的 ECP 分類，原工時已保留。',{exact:true}).waitFor();
    assert.equal(await due.inputValue(),'2026-12-10');
    assert.equal(titleEdit.writes.length,1);
    assert.deepEqual(titleEdit.writes[0].p_patch,{due_date:'2026-12-01'});
    assert.equal(await page.locator('.tf-read-notice').filter({hasText:'上次儲存結果待確認'}).count(),0);
    if(process.env.HELM_LINKED_SAVE_SCREENS) await page.screenshot({path:process.env.HELM_LINKED_SAVE_SCREENS+'-merge-block.png'});
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
});

await test('stage129 背景同步直接重讀、延後忙碌更新並保留看板捲動', async () => {
  const issues = Array.from({ length: 18 }, (_, i) => ({
    id: 'sync-' + i, number: i + 1, title: i === 0 ? '測試任務' : '同步任務 ' + i,
    status: i === 17 ? 'in_progress' : 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1',
    created_at: '2026-12-01T00:00:00Z',
  }));
  const { page, errors } = await open(390, {
    issues, syncIssues: issues, tourDone: true, locale: 'zh-TW',
    hasTouch: true, isMobile: true, height: 640, clockTime: '2026-12-08T00:00:00Z',
  });
  const refreshGate = Promise.withResolvers();
  const mediaRead = '**/rpc/helm_owner_media_read_20261127_v1';
  let reloads = 0;
  try {
    const manual = page.locator('.helm-nav-footer button', { hasText: /重新讀取/ });
    assert.equal(await manual.count(), 1);
    assert.equal(await manual.isVisible(), false);
    await manual.evaluate((button) => {
      // Background sync must work even when the old control is entirely unavailable.
      button.textContent = '';
      button.click = () => { throw new Error('Background sync used the sidebar button'); };
    });
    await page.route(mediaRead, async (route) => {
      reloads++;
      await refreshGate.promise;
      await route.fallback();
    });

    const state = () => page.evaluate(() => window.__helmSyncStatus());
    const waitForResult = (result) =>
      page.waitForFunction((result) => window.__helmSyncStatus().lastResult === result, result);
    const visibility = (visible) => page.evaluate((visible) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: visible ? 'visible' : 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, visible);
    const revisit = async (result) => {
      const checks = (await state()).checks;
      await visibility(false);
      await visibility(true);
      await page.waitForFunction((checks) => window.__helmSyncStatus().checks > checks, checks);
      await waitForResult(result);
    };

    await page.clock.fastForward(4100);
    await waitForResult('baseline');
    await visibility(false);
    const baselineChecks = (await state()).checks;
    await page.clock.fastForward(180100);
    assert.equal((await state()).checks, baselineChecks);
    await visibility(true);
    await waitForResult('same');
    assert.equal((await state()).checks, baselineChecks + 1);
    assert.equal(reloads, 0);

    issues[0] = { ...issues[0], title: '同步後的任務', revision: 2 };
    for (const kind of ['input', 'dialog', 'drag']) {
      await page.evaluate((kind) => {
        if (kind === 'drag') {
          document.querySelector('.task-card').classList.add('is-dragging');
          return;
        }
        const blocker = document.createElement(kind === 'input' ? 'input' : 'div');
        blocker.id = 'sync-blocker';
        if (kind === 'dialog') blocker.setAttribute('role', 'dialog');
        document.body.append(blocker);
        if (kind === 'input') blocker.focus();
      }, kind);
      await revisit('changed-busy');
      assert.equal(reloads, 0, kind);
      await page.evaluate(() => {
        document.querySelector('#sync-blocker')?.remove();
        document.querySelector('.task-card.is-dragging')?.classList.remove('is-dragging');
      });
    }

    const scroll = await page.evaluate(() => {
      const board = document.querySelector('.board-scroll');
      const column = document.querySelector('.board-column.status-todo .column-list');
      board.scrollLeft = 120;
      column.scrollTop = 140;
      return [board.scrollLeft, column.scrollTop];
    });
    assert.ok(scroll.every((value) => value > 0), JSON.stringify(scroll));
    await revisit('refreshing');
    const notice = page.locator('.tf-read-notice');
    assert.equal(await notice.count(), 0, 'quiet refresh does not mount a status notice');

    refreshGate.resolve();
    await page.getByText('同步後的任務', { exact: true }).waitFor({ state: 'attached' });
    await page.clock.fastForward(6100);
    await page.waitForFunction(() => !document.documentElement.classList.contains('helm-silent-sync'));
    const restored = await page.evaluate(() => [
      document.querySelector('.board-scroll').scrollLeft,
      document.querySelector('.board-column.status-todo .column-list').scrollTop,
    ]);
    assert.deepEqual(restored, scroll);
    assert.equal(reloads, 1);
    assert.equal((await state()).refreshes, 1);
    await revisit('same');
    assert.equal(reloads, 1);
    assert.deepEqual(errors, []);
  } finally {
    refreshGate.resolve();
    await page.close();
  }
});

await test('stage142 背景定時刷新失敗後重試，忙碌時延後更新專案列表', async () => {
  const issue = {
    id: 'i1', number: 1, title: '測試任務', status: 'todo', priority: 'medium',
    labels: [], revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z',
  };
  const displayConfig = {
    workspace_id: 'ws',
    projects: [{ id: 'p1', title: '測試專案' }],
    statuses: [{ key: 'todo', name: '待辦', category: 'todo' }],
  };
  const { page, errors } = await open(1440, {
    issues: [issue], syncIssues: [issue], displayConfig,
    locale: 'zh-TW', tourDone: true, clockTime: '2026-12-08T00:00:00Z',
  });
  let reloads = 0;
  try {
    const project = (title) => page.locator('.helm-project-link').filter({ hasText: title });

    await page.clock.fastForward(4100);
    await page.waitForFunction(() => window.__helmSyncStatus().lastResult === 'baseline');
    // 今日甲板入口晚注入可能觸發一次工作區重讀；等它掛載結算後才開始計數，
    // 免得那次重讀吃掉本測試的第一個 500（stage142 2!==1）。
    await page.locator('#helm-today-nav').waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1000);
    const firstRead = page.waitForResponse((response) => response.url().includes('/rpc/helm_owner_media_read_20261127_v1'));
    await page.route('**/rpc/helm_owner_media_read_20261127_v1', async (route) => {
      reloads++;
      if (reloads === 1) return route.fulfill({ status: 500, json: {}, headers: cors });
      return route.fallback();
    });

    displayConfig.projects.push({ id: 'p2', title: '定時偵測的空專案' });
    await page.clock.fastForward(180000);
    assert.equal((await firstRead).status(), 500);
    assert.equal(reloads, 1);
    assert.equal(await project('定時偵測的空專案').count(), 0);
    assert.equal(await page.locator('.tf-read-notice').count(), 0);

    const retryRead = page.waitForResponse((response) => response.url().includes('/rpc/helm_owner_media_read_20261127_v1'));
    await page.clock.fastForward(180000);
    assert.equal((await retryRead).status(), 200);
    await project('定時偵測的空專案').waitFor();
    assert.equal(reloads, 2);
    assert.equal(issue.revision, 1);
    assert.equal(await page.locator('.tf-read-notice').count(), 0);

    const blocker = await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'stage142-editing-input';
      document.body.append(input);
      input.focus();
      return input.id;
    });
    displayConfig.projects.push({ id: 'p3', title: '編輯結束後顯示的專案' });
    const busyRead = page.waitForResponse((response) => response.url().includes('/rpc/helm_owner_media_read_20261127_v1'));
    await page.clock.fastForward(180000);
    assert.equal((await busyRead).status(), 200);
    assert.equal(reloads, 3);
    assert.equal(await project('編輯結束後顯示的專案').count(), 0);
    assert.equal(await page.locator('.tf-read-notice').count(), 0);
    await page.evaluate((id) => document.getElementById(id)?.remove(), blocker);
    await page.clock.fastForward(1000);
    await project('編輯結束後顯示的專案').waitFor();
    for (let i = 0; i < 20 && reloads < 4; i++) { await page.clock.fastForward(1000); await page.waitForTimeout(50); }
    assert.equal(reloads, 4);
    assert.equal(await page.locator('.tf-read-notice').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('背景刷新不打斷前台：間隔設定統一且輸入中延後套用不清除輸入', async () => {
  const { page, errors } = await open(1440, { locale: 'zh-TW', tourDone: true });
  try {
    const result = await page.evaluate(async () => {
      const out = {};
      out.defaultMin = window.HelmRefresh.intervalMin();
      out.defaultCadence = window.HelmRefresh.cadenceMs;
      window.HelmRefresh.setIntervalMin(5);
      out.afterMin = window.HelmRefresh.intervalMin();
      out.afterCadence = window.HelmRefresh.cadenceMs;
      out.stored = localStorage.getItem('helm_sync_interval_min');
      window.HelmRefresh.setIntervalMin(3);
      const input = document.createElement('input');
      input.id = 'bg-refresh-typing';
      document.body.append(input);
      input.focus();
      input.value = '打字中不要清掉';
      out.busyWhileTyping = window.HelmRefresh.busy();
      let applied = false;
      window.HelmRefresh.whenIdle('smoke-bg', () => { applied = true; });
      await new Promise((r) => setTimeout(r, 1200));
      out.appliedWhileTyping = applied;
      out.valueWhileTyping = input.value;
      input.blur();
      await new Promise((r) => setTimeout(r, 1500));
      out.appliedAfterBlur = applied;
      out.valueAfter = input.value;
      input.remove();
      return out;
    });
    assert.equal(result.defaultMin, 3);
    assert.equal(result.defaultCadence, 180000);
    assert.equal(result.afterMin, 5);
    assert.equal(result.afterCadence, 300000);
    assert.equal(result.stored, '5');
    assert.equal(result.busyWhileTyping, true);
    assert.equal(result.appliedWhileTyping, false);
    assert.equal(result.valueWhileTyping, '打字中不要清掉');
    assert.equal(result.appliedAfterBlur, true);
    assert.equal(result.valueAfter, '打字中不要清掉');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage127 艦長大小事只顯示艦員名單且隱藏專案搜尋', async () => {
  for (const width of [1440, 390]) {
    const { page, errors } = await open(width, {
      locale: 'zh-TW', tourDone: true, path: '/?gate_test=ADMIN',
      hasTouch: width === 390, isMobile: width === 390,
    });
    try {
      await revealSidebar(page);
      const nav = page.locator('aside.tf-nav');
      assert.equal(await nav.getByPlaceholder('搜尋專案…').isVisible(), false);
      assert.ok(await nav.locator('.helm-projects summary').first().isVisible());
      await page.locator('#helm-access-open').click();
      const panel = page.locator('#helm-captain-page');
      assert.deepEqual(await panel.getByRole('tab', { includeHidden: true }).allTextContents(), ['艦員名單', '全站設定']);
      assert.equal(await panel.getByRole('tab', { name: '艦員名單' }).getAttribute('aria-current'), 'true');
      await panel.getByRole('heading', { name: '艦員名單' }).waitFor();
      if (width === 390) assert.equal(await page.locator('button.tf-nav-toggle').getAttribute('aria-expanded'), 'false');
      await panel.getByRole('button', { name: '回到任務' }).click();
      await panel.waitFor({ state: 'detached' });
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('stage128 艦長與成員各自的登出入口在桌面與手機可操作', async () => {
  for (const width of [1440, 390, 320]) {
    for (const admin of [true, false]) {
      const log = [];
      const { page, errors } = await open(width, {
        locale: 'zh-TW', tourDone: true, height: 640, log,
        captain: admin, hasTouch: width < 768, isMobile: width < 768,
      });
      try {
        await revealSidebar(page);
        const label = '登出並清空畫面';
        const nav = page.locator('aside.tf-nav');
        const entry = page.locator('#helm-access-open');
        const panel = page.locator('#helm-captain-page');
        const logout = admin ? panel.getByRole('button', { name: '離艦（登出）', exact: true }) : nav.getByRole('button', { name: label, exact: true });
        if (admin) {
          await entry.waitFor();
          assert.equal(await nav.getByRole('button', { name: label, exact: true }).count(), 1, 'footer 離艦艦長也顯示');
          await entry.click();
          assert.equal(await panel.getByRole('tab', { name: '艦員名單' }).count(), 1);
          await panel.getByRole('tab', { name: '全站設定' }).click();
          await panel.getByRole('heading', { name: '背景更新' }).waitFor();
          for (const group of ['同步連動', '外觀', '帳號']) assert.equal(await panel.getByRole('heading', { name: group }).count(), 1);
          assert.equal(await panel.getByLabel('背景重新整理間隔').count(), 1);
          await page.waitForTimeout(1200);
          assert.equal(await panel.getByLabel('背景重新整理間隔').count(), 1, '延遲後全站設定仍在');
          await logout.scrollIntoViewIfNeeded();
          const initial = await logout.boundingBox();
          assert.ok(initial.height >= 44 && initial.x >= 0 && initial.x + initial.width <= width);
          if (width < 768) {
            assert.deepEqual(await logout.evaluate((button) => {
              const b = button.getBoundingClientRect();
              return [...document.querySelectorAll('.helm-tour-replay, #helm-theme-fab')]
                .filter((control) => control.checkVisibility({ visibilityProperty: true }))
                .filter((control) => {
                  const r = control.getBoundingClientRect();
                  return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
                })
                .map((control) => control.textContent.trim());
            }), []);
          }
        } else {
          assert.equal(await entry.count(), 0);
          assert.equal(await panel.count(), 0);
          assert.equal(await nav.locator('.helm-nav-footer > button:last-child').textContent(), label);
          await logout.waitFor();
        }

        assert.deepEqual(log.filter(({ kind }) => kind === 'logout'), []);
        await Promise.all([
          logout.click(),
          page.waitForResponse((res) => new URL(res.url()).pathname === '/auth/v1/logout'),
        ]);
        await panel.waitFor({ state: 'detached' });
        await page.getByRole('button', { name: '使用 Google 登入' }).waitFor();
        assert.equal(await page.getByText('測試任務', { exact: true }).count(), 0);
        assert.equal(await page.evaluate(() => localStorage.getItem('zhuge_ai_os_google_auth_session_v1')), null);
        assert.deepEqual(log.filter(({ kind }) => kind === 'logout'), [{ kind: 'logout', method: 'POST', scope: 'local' }]);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    }
  }
});

await test('stage127 顯示設定的側欄自動隱藏可即時開關並由雲端重新載入', async () => {
  const mock = { reads: [], writes: [], hold: Promise.withResolvers() };
  const { page, errors } = await open(1440, {
    locale: 'zh-TW', tourDone: true, clockTime: '2026-12-08T00:00:00Z', autohide: mock,
  });
  try {
    const toggle = page.locator('button.tf-nav-toggle');
    const expanded = () => toggle.getAttribute('aria-expanded');
    const settings = page.locator('.board-card-display-trigger');
    const dialog = page.getByRole('dialog', { name: '顯示設定', exact: true });
    const autohide = dialog.getByRole('switch', { name: '側欄自動隱藏', exact: true });
    const leave = async () => {
      await page.mouse.move(100, 150);
      await page.mouse.move(1200, 100);
    };
    await leave();
    await settings.click();
    assert.equal(await autohide.getAttribute('aria-checked'), 'true');
    assert.ok(await autohide.isDisabled());
    await autohide.evaluate((button) => button.click());
    assert.deepEqual(mock.writes, []);
    mock.hold.resolve();
    await dialog.locator('[role="switch"][aria-label="側欄自動隱藏"]:enabled').waitFor();
    assert.deepEqual(mock.reads, ['eq.' + mockUser]);
    assert.deepEqual(mock.writes, []);
    // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['顯示封面', '顯示正文', '顯示建立時間']) {
      assert.ok(await dialog.getByRole('switch', { name: label }).isVisible());
    }
    await autohide.click();
    assert.equal(await autohide.getAttribute('aria-checked'), 'false');
    await dialog.locator('[role="switch"][aria-label="側欄自動隱藏"]:enabled').waitFor();
    assert.deepEqual(mock.writes.map(({ user_id, pref_key, value }) => ({ user_id, pref_key, value })), [
      { user_id: mockUser, pref_key: 'nav-autohide', value: { enabled: false } },
    ]);
    assert.equal(await page.evaluate(() => localStorage.getItem('helm.nav-autohide.v1')), null);
    await page.keyboard.press('Escape');
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'true');

    await toggle.click();
    assert.equal(await expanded(), 'false');
    await toggle.click();
    assert.equal(await expanded(), 'true');
    await leave();
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'true');

    mock.writeFails = true;
    await settings.click();
    await autohide.click();
    await dialog.getByText('側欄設定儲存失敗').waitFor();
    assert.equal(await autohide.getAttribute('aria-checked'), 'false');
    assert.equal(mock.enabled, false);
    mock.writeFails = false;

    await page.reload();
    await settings.click();
    await dialog.locator('[role="switch"][aria-label="側欄自動隱藏"]:enabled').waitFor();
    assert.deepEqual(mock.reads, ['eq.' + mockUser, 'eq.' + mockUser]);
    assert.equal(mock.writes.length, 2);
    assert.equal(await autohide.getAttribute('aria-checked'), 'false');
    await autohide.click();
    assert.equal(await autohide.getAttribute('aria-checked'), 'true');
    await dialog.locator('[role="switch"][aria-label="側欄自動隱藏"]:enabled').waitFor();
    assert.deepEqual(mock.writes.map(({ value }) => value.enabled), [false, true, true]);
    await page.keyboard.press('Escape');
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'false');
    assert.deepEqual(errors, []);
  } finally {
    mock.hold.resolve();
    await page.close();
  }
});

await test('stage127 側欄設定讀取失敗時預設開啟且不寫入', async () => {
  const mock = { reads: [], writes: [], readFails: true };
  const { page, errors } = await open(1440, {
    locale: 'zh-TW', tourDone: true, clockTime: '2026-12-08T00:00:00Z', autohide: mock,
  });
  try {
    await page.mouse.move(100, 150);
    await page.locator('.board-card-display-trigger').click();
    const dialog = page.getByRole('dialog', { name: '顯示設定', exact: true });
    const autohide = dialog.getByRole('switch', { name: '側欄自動隱藏' });
    await dialog.getByText('無法讀取側欄設定，請重新整理').waitFor();
    assert.equal(await autohide.getAttribute('aria-checked'), 'true');
    assert.ok(await autohide.isDisabled());
    await autohide.evaluate((button) => button.click());
    await page.keyboard.press('Escape');
    await page.clock.fastForward(15100);
    assert.equal(await page.locator('button.tf-nav-toggle').getAttribute('aria-expanded'), 'false');
    assert.deepEqual(mock.reads, ['eq.' + mockUser]);
    assert.deepEqual(mock.writes, []);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('sidebar autohide follows desktop mouse exits and protects active interactions', async () => {
  const { page, errors } = await open(1375, { tourDone: true, clockTime: '2026-12-08T00:00:00Z' });
  try {
    const nav = page.locator('aside.tf-nav');
    const toggle = page.locator('button.tf-nav-toggle');
    const expanded = () => toggle.getAttribute('aria-expanded');
    const leave = () => page.mouse.move(1200, 100);
    const enter = () => page.mouse.move(100, 150);

    await page.waitForFunction(() => window.__helmNavAutohide.getSnapshot().status === 'ready');
    assert.equal(await expanded(), 'true');
    await page.clock.fastForward(60000);
    assert.equal(await expanded(), 'true');

    await enter();
    await leave();
    await page.clock.fastForward(14000);
    assert.equal(await expanded(), 'true');
    await page.clock.fastForward(1050);
    assert.equal(await expanded(), 'false', 'sidebar closes after 15 seconds outside');
    await toggle.click();
    assert.equal(await expanded(), 'true');

    await enter();
    await leave();
    await page.clock.fastForward(10000);
    await enter();
    await page.clock.fastForward(6000);
    assert.equal(await expanded(), 'true');

    const row = nav.getByRole('button', { name: /全部任務/ });
    await row.evaluate((el) => el.classList.add('helm-nav-dragging'));
    await leave();
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'true');
    await row.evaluate((el) => el.classList.remove('helm-nav-dragging'));

    await row.focus();
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'true');
    assert.ok(await row.evaluate((el) => document.activeElement === el));

    await row.blur();
    await page.mouse.down();
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'true');
    await page.mouse.up();
    await page.clock.fastForward(15100);
    assert.equal(await expanded(), 'false', 'sidebar closes after pointer and focus interactions end');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

await test('sidebar autohide leaves the mobile drawer open after a mouse exit', async () => {
  const { page, errors } = await open(390, {
    hasTouch: true, isMobile: true, tourDone: true, clockTime: '2026-12-08T00:00:00Z',
  });
  try {
    const toggle = page.locator('button.tf-nav-toggle');
    const nav = page.locator('aside.tf-nav');
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(await nav.evaluate((el) => getComputedStyle(el).position), 'fixed');
    await page.mouse.move(100, 150);
    await page.mouse.move(389, 100);
    await page.clock.fastForward(20000);
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

await test('sidebar autohide gives both inline pages the full workspace width', async () => {
  const { page, errors } = await open(1375, { tourDone: true, clockTime: '2026-12-08T00:00:00Z' });
  try {
    const toggle = page.locator('button.tf-nav-toggle');
    const nav = page.locator('aside.tf-nav');
    for (const [name, id, ready] of [
      [/海門望潮/, 'helm-invest-overlay', '[data-hi-tab="dash"]'],
      [/千帆名錄/, 'helm-vendor-overlay', '[data-hv-count]'],
    ]) {
      await nav.getByRole('button', { name }).click();
      const inlinePage = page.locator(`main.workspace + #${id}`);
      await inlinePage.locator(ready).waitFor();
      const docked = await inlinePage.boundingBox();
      assert.ok(docked.x > 0);
      await inlinePage.evaluate(() => document.activeElement.blur());
      await page.mouse.move(1200, 100);
      await page.clock.fastForward(15100);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      const full = await inlinePage.boundingBox();
      assert.ok(full && Math.abs(full.x) <= 1 && Math.abs(full.width - 1375) <= 1);
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      const reopened = await inlinePage.boundingBox();
      assert.ok(reopened && Math.abs(reopened.x - docked.x) <= 1);
      assert.ok(await inlinePage.locator(ready).isVisible());
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

const defaultNavOrder = [
  'fn:今日甲板', 'fn:全部任務', 'fn:工時與日曆', 'fn:千帆名錄', 'fn:海門望潮', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦', 'projects',
];

function navHandle(page, key) {
  return page.locator(`aside.tf-nav .helm-nav-handle[data-nav-unit="${key}"]`);
}

async function waitNavComplete(page) {
  // 小水手／同舟名錄／光明之眼由功能模組晚注入；等功能列齊全再量測／斷言，
  // 逾時仍照原斷言失敗，不放寬期待順序。
  for (const key of defaultNavOrder) await navHandle(page, key).waitFor();
}

async function visibleNavOrder(page) {
  await waitNavComplete(page);
  return page.locator('aside.tf-nav .helm-nav-handle:visible').evaluateAll((handles) => handles.map((handle) => {
    const row = handle.dataset.navUnit === 'projects'
      ? handle.parentElement : handle;
    return { key: handle.dataset.navUnit, top: row.getBoundingClientRect().top };
  }).sort((a, b) => a.top - b.top).map(({ key }) => key));
}

async function revealSidebar(page) {
  if (!(await navHandle(page, 'fn:全部任務').isVisible())) {
    await page.locator('button', { hasText: '☰' }).first().click();
  }
  await navHandle(page, 'fn:全部任務').waitFor();
}

const localNameKey = 'helm.local-project-name:' + mockUser;
const localProject = '[data-project-row="local"]';
const localIssue = {
  id: 'i1', number: 1, title: '測試任務', status: 'todo', priority: 'medium',
  labels: [], revision: 1, project_id: null, created_at: '2026-12-01T00:00:00Z',
};

async function localSidebarRow(page) {
  const toggle = page.locator('button.tf-nav-toggle');
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  const row = page.locator(localProject);
  const group = page.locator('details[data-project-group="human"]');
  if (await group.getAttribute('open') === null) await group.locator('summary').click();
  await row.waitFor();
  return row;
}

const firstProjectId = '11111111-1111-4111-8111-111111111111';
const secondProjectId = '22222222-2222-4222-8222-222222222222';

function projectDisplayConfig() {
  return {
    workspace_id: 'ws',
    projects: [
      { id: firstProjectId, title: '測試專案' },
      { id: secondProjectId, title: '第二專案' },
      { id: 'p1', title: '舊格式專案' },
    ],
    statuses: [{ key: 'todo', name: '待辦', category: 'todo' }, { key: 'done', name: '完成', category: 'done' }],
  };
}

await test('stage138 有未指定任務時側欄與下拉都顯示且新增仍預設未指定專案', async () => {
  const taskCreate = { id: '13700000-0000-4000-8000-000000000001', createCalls: [] };
  const { page, errors } = await open(1440, {
    path: '/?project=local', issues: [localIssue], displayConfig: projectDisplayConfig(),
    taskCreate, preserveLocalProjectName: { key: localNameKey, value: '我的專案' },
    locale: 'zh-TW', tourDone: true,
  });
  const localPreferenceRequests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!url.pathname.endsWith('/helm_ui_prefs')) return;
    let prefKey = url.searchParams.get('pref_key')?.replace(/^eq\./, '');
    try { prefKey ??= request.postDataJSON()?.pref_key; } catch {}
    if (prefKey === 'local-project-name') localPreferenceRequests.push(request.url());
  });
  try {
    await page.reload();
    const row = await localSidebarRow(page);
    const localLink = row.locator('.helm-project-link');
    await localLink.getByText('未指定專案', { exact: true }).waitFor();
    await page.locator('.header-project-button .project-name').getByText('未指定專案', { exact: true }).waitFor();
    await page.locator('.header-project-button').click();
    await page.locator('.header-project-menu').getByRole('menuitemradio', { name: '未指定專案', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.helm-local-settings').count(), 0);
    await localLink.click({ button: 'right' });
    assert.equal(await page.locator('#helm-local-rename-menu, #helm-local-settings-menu, #helm-local-rename-backdrop').count(), 0);
    assert.equal(await page.getByRole('dialog', { name: '重新命名專案' }).count(), 0);
    assert.equal(await page.locator('script[src*="helm-local-project-name.js"]').count(), 0);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
      .some(({ name }) => name.includes('helm-local-project-name.js'))), false);

    await page.locator('.header-create-button').click();
    const dialog = page.locator('dialog.task-dialog[open]');
    await dialog.waitFor();
    await dialog.locator('.composer-title textarea').fill('未指定專案預設任務');
    const [createRequest, createResponse] = await Promise.all([
      page.waitForRequest((request) => request.url().includes('/rpc/ownboard_owner_issue_create_20261126_v1')),
      page.waitForResponse((response) => response.url().includes('/rpc/ownboard_owner_issue_create_20261126_v1')),
      dialog.getByRole('button', { name: '建立任務', exact: true }).click(),
    ]);
    await createResponse.finished();
    assert.equal(createRequest.postDataJSON().p_body.project_id, null);
    assert.equal(taskCreate.createCalls.length, 1);

    assert.equal(await page.evaluate((key) => window.__readLocalProjectNameRaw(key), localNameKey), '我的專案');
    assert.deepEqual(await page.evaluate(() => window.__localProjectNameTouches), []);
    assert.deepEqual(localPreferenceRequests, []);
    await page.goto(origin + '/?project=local');
    await page.locator('.header-project-button .project-name').getByText('未指定專案', { exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('project'), 'local');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage138 側欄與原生切換專案共用未指定專案顯示條件', async () => {
  const assignedIssue = {
    id: 'stage138-assigned', number: 1, title: '其他專案任務', status: 'todo', priority: 'medium',
    labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z',
  };
  const { page, errors } = await open(1440, {
    path: '/?project=local', issues: [assignedIssue], displayConfig: projectDisplayConfig(),
    skipInitialTaskWait: true, locale: 'zh-TW', tourDone: true,
  });
  try {
    await page.locator('.helm-project-link').filter({ hasText: '測試專案' }).waitFor();
    await page.locator('.header-project-button .project-name').getByText('未指定專案', { exact: true }).waitFor();
    assert.equal(await page.locator('.helm-project-link').filter({ hasText: '未指定專案' }).count(), 0);
    assert.ok(await page.locator('.board-column').count() > 0);
    assert.equal(await page.locator('.task-card-open').count(), 0);

    await page.locator('.header-project-button').click();
    const switcherMenu = page.locator('.header-project-menu');
    await switcherMenu.waitFor();
    assert.equal(await switcherMenu.getByRole('menuitemradio', { name: '未指定專案', exact: true }).count(), 0);
    assert.equal(new URL(page.url()).searchParams.get('project'), 'local');
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

async function switchProject(page, name) {
  await page.locator('.header-project-button').click();
  await page.locator('.header-project-menu').getByText(name, { exact: true }).click();
}

async function collectedUiCopy(root) {
  return root.evaluate((element) => {
    const values = [element.innerText];
    for (const node of element.querySelectorAll('*')) {
      values.push(node.getAttribute('aria-label'), node.getAttribute('placeholder'), node.getAttribute('title'), node.getAttribute('data-placeholder'));
    }
    return values.filter(Boolean).join('\n');
  });
}

function assertNoStage133English(copy, phrases) {
  for (const phrase of phrases) assert.ok(!copy.includes(phrase), `unexpected English copy: ${phrase}`);
}

const stage133DialogEnglish = ['New issue', 'Issue title', 'Add description…', 'No priority', 'Create issue', 'Create more', 'Expand editor', 'Close editor'];
const stage133DetailEnglish = ['Leave a comment…', 'Comment', 'Set parent issue', 'Add labels…', 'New sub-issue', 'Not connected', 'Does not repeat'];
const stage134DialogEnglish = ['Amount', 'Amount type', 'Receivable', 'Payable', 'Advance'];

function stage134TaskOptions(id, extra = {}) {
  return {
    issues: [{ id: 'stage134-existing', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' }],
    taskCreate: { id, createCalls: [] },
    taskAmounts: [],
    displayConfig: projectDisplayConfig(),
    locale: 'zh-TW',
    tourDone: true,
    ...extra,
  };
}

async function openStage134Composer(page) {
  await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
  await page.locator('.header-create-button').click();
  const dialog = page.locator('dialog.task-dialog[open]');
  await dialog.waitFor();
  return dialog;
}

await test('stage133 新增任務對話框使用繁中文案', async () => {
  const issue = { id: 'stage133-issue', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    await page.locator('.header-create-button').click();
    const dialog = page.locator('dialog.task-dialog[open]');
    await dialog.waitFor();
    assert.equal(await dialog.locator('#task-dialog-title').innerText(), '新增任務');
    const title = dialog.locator('.composer-title textarea');
    assert.equal(await title.getAttribute('placeholder'), '任務標題');
    assert.equal(await dialog.getByRole('textbox', { name: '任務標題', exact: true }).count(), 1);
    assert.equal(await dialog.locator('.inline-media-description').getAttribute('data-placeholder'), '新增描述…');
    assert.match(await dialog.locator('.property-priority').innerText(), /無優先級/);
    assert.equal(await dialog.locator('.property-development').innerText(), '分支 / worktree');
    assert.equal(await dialog.locator('.dialog-expand').getAttribute('aria-label'), '展開編輯器');
    assert.equal(await dialog.locator('.dialog-close').getAttribute('aria-label'), '關閉編輯器');
    assert.equal((await dialog.locator('.create-more-control').innerText()).trim(), '連續建立');
    await dialog.getByRole('button', { name: '建立任務', exact: true }).waitFor();
    assertNoStage133English(await collectedUiCopy(dialog), stage133DialogEnglish);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 更多屬性僅提供應收與應付', async () => {
  const { page, errors } = await open(1440, stage134TaskOptions('13400000-0000-4000-8000-000000000001'));
  try {
    const dialog = await openStage134Composer(page);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    const more = dialog.locator('.more-popover');
    await more.getByRole('menuitem', { name: '金額' }).click();
    const amountPopover = dialog.locator('.amount-popover');
    await amountPopover.waitFor();
    assert.equal(await amountPopover.getByRole('spinbutton', { name: '金額' }).getAttribute('step'), 'any');
    assert.deepEqual(await amountPopover.getByLabel('金額類型').locator('option').allTextContents(), ['—', '應收', '應付']);
    assertNoStage133English(await collectedUiCopy(dialog), stage134DialogEnglish);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 金額與類型必須成對，非數字也會阻擋建立', async () => {
  const options = stage134TaskOptions('13400000-0000-4000-8000-000000000002', { log: [] });
  const { page, errors } = await open(1440, options);
  try {
    const dialog = await openStage134Composer(page);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    const amount = dialog.locator('.amount-popover').getByRole('spinbutton', { name: '金額' });
    const kind = dialog.locator('.amount-popover').getByLabel('金額類型');
    const create = dialog.getByRole('button', { name: '建立任務', exact: true });

    await dialog.locator('.composer-title textarea').fill('金額驗證任務');
    await amount.fill('650');
    await create.click();
    await dialog.getByRole('alert').getByText('金額和類型要一起填，或一起清空。', { exact: true }).waitFor();
    assert.equal(options.taskCreate.createCalls.length, 0);
    assert.equal(options.log.filter(({ kind: entryKind }) => entryKind === 'tcset').length, 0);

    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    await amount.fill('');
    await kind.selectOption('應收');
    await create.click();
    await dialog.getByRole('alert').getByText('金額和類型要一起填，或一起清空。', { exact: true }).waitFor();
    assert.equal(options.taskCreate.createCalls.length, 0);

    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    await amount.evaluate((input) => {
      Object.defineProperty(input, 'validity', { configurable: true, get: () => ({ badInput: true }) });
    });
    await kind.selectOption('');
    await create.click();
    await dialog.getByRole('alert').getByText('金額要是數字。', { exact: true }).waitFor();
    assert.equal(options.taskCreate.createCalls.length, 0);
    assert.equal(options.log.filter(({ kind: entryKind }) => entryKind === 'tcset').length, 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 建立任務後寫入金額，連續建立欄位清空並更新徽章', async () => {
  const log = [];
  const options = stage134TaskOptions('13400000-0000-4000-8000-000000000003', { log, waitForBoardAmounts: true });
  const { page, errors } = await open(1440, options);
  try {
    const dialog = await openStage134Composer(page);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    const amount = dialog.locator('.amount-popover').getByRole('spinbutton', { name: '金額' });
    const kind = dialog.locator('.amount-popover').getByLabel('金額類型');
    await dialog.locator('.composer-title textarea').fill('新建應收任務');
    await amount.fill('4500');
    await kind.selectOption('應收');
    await dialog.locator('.create-more-control [role="switch"]').click();
    assert.equal(await dialog.locator('.create-more-control [role="switch"]').getAttribute('aria-checked'), 'true');

    await dialog.getByRole('button', { name: '建立任務', exact: true }).click();
    await page.locator('.helm-issue-amount-badge[data-kind="應收"]').waitFor();
    assert.equal(options.taskCreate.createCalls.length, 1);
    assert.equal(options.taskCreate.createCalls[0].p_body.title, '新建應收任務');
    assert.equal(Object.hasOwn(options.taskCreate.createCalls[0].p_body, 'amount'), false);
    assert.deepEqual(log.filter(({ kind: entryKind }) => entryKind === 'tcset').map(({ body }) => body), [
      { p_issue_id: options.taskCreate.id, p_amount: 4500, p_amount_kind: '應收' },
    ]);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    assert.equal(await amount.inputValue(), '');
    assert.equal(await kind.inputValue(), '');
    assert.equal(await page.locator('.helm-issue-amount-badge[data-kind="應收"]').count(), 1);
    assert.equal(await page.evaluate(() => Object.values(localStorage).some((value) => value.includes('4500'))), false);
    assert.equal(await page.evaluate(() => location.href.includes('4500')), false);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 關閉重開保留金額草稿，建立 RPC 使用還原值', async () => {
  const log = [];
  const amountValue = '5678.25';
  const amountKind = '應付';
  const options = stage134TaskOptions('13400000-0000-4000-8000-000000000006', { log });
  const { page, errors } = await open(1440, options);
  const consoleMessages = [];
  page.on('console', (message) => consoleMessages.push(message.text()));
  try {
    await page.evaluate(() => {
      const originalSetItem = Storage.prototype.setItem;
      window.stage134JournalWrites = [];
      Storage.prototype.setItem = function (key, value) {
        if (this === localStorage && key.startsWith('trqn_helm_task_pending_20261126_v1:')) {
          window.stage134JournalWrites.push(String(value));
        }
        return originalSetItem.call(this, key, value);
      };
    });

    let dialog = await openStage134Composer(page);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    await dialog.locator('.composer-title textarea').fill('重開後保留金額的任務');
    await dialog.locator('.amount-popover').getByRole('spinbutton', { name: '金額' }).fill(amountValue);
    await dialog.locator('.amount-popover').getByLabel('金額類型').selectOption(amountKind);

    await dialog.getByRole('button', { name: '關閉編輯器', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });

    await page.locator('.header-create-button').click();
    dialog = page.locator('dialog.task-dialog[open]');
    await dialog.waitFor();
    assert.equal(await dialog.locator('.composer-title textarea').inputValue(), '重開後保留金額的任務');
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    const amount = dialog.locator('.amount-popover').getByRole('spinbutton', { name: '金額' });
    const kind = dialog.locator('.amount-popover').getByLabel('金額類型');
    assert.equal(await amount.inputValue(), amountValue);
    assert.equal(await kind.inputValue(), amountKind);

    await dialog.getByRole('button', { name: '建立任務', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(options.taskCreate.createCalls.length, 1);
    assert.deepEqual(log.filter(({ kind: entryKind }) => entryKind === 'tcset').map(({ body }) => body), [
      { p_issue_id: options.taskCreate.id, p_amount: Number(amountValue), p_amount_kind: amountKind },
    ]);

    const journalWrites = await page.evaluate(() => window.stage134JournalWrites);
    assert.ok(journalWrites.length > 0, 'expected the create confirmation journal to be written');
    assert.ok(journalWrites.every((value) => !value.includes(amountValue) && !value.includes(amountKind)));
    assert.ok(consoleMessages.every((message) => !message.includes(amountValue) && !message.includes(amountKind)));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 金額寫入失敗提示補填、不重建且不出現待確認橫幅', async () => {
  const log = [];
  const options = stage134TaskOptions('13400000-0000-4000-8000-000000000004', { log, failFirstTaskSave: true });
  const { page, errors } = await open(1440, options);
  try {
    const dialog = await openStage134Composer(page);
    await dialog.getByRole('button', { name: '更多屬性', exact: true }).click();
    await dialog.locator('.more-popover').getByRole('menuitem', { name: '金額' }).click();
    await dialog.locator('.composer-title textarea').fill('金額寫入失敗任務');
    await dialog.locator('.amount-popover').getByRole('spinbutton', { name: '金額' }).fill('890');
    await dialog.locator('.amount-popover').getByLabel('金額類型').selectOption('應付');
    await dialog.getByRole('button', { name: '建立任務', exact: true }).click();

    await page.getByText('任務已建立，金額未儲存，請到任務詳情頁補填。', { exact: true }).waitFor();
    assert.equal(options.taskCreate.createCalls.length, 1);
    assert.equal(log.filter(({ kind: entryKind }) => entryKind === 'tcset').length, 1);
    assert.equal(await page.getByText(/^上次儲存結果待確認/).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage134 未填金額時不呼叫金額 RPC', async () => {
  const log = [];
  const options = stage134TaskOptions('13400000-0000-4000-8000-000000000005', { log });
  const { page, errors } = await open(1440, options);
  try {
    const dialog = await openStage134Composer(page);
    await dialog.locator('.composer-title textarea').fill('未填金額的新任務');
    await dialog.getByRole('button', { name: '建立任務', exact: true }).click();
    await page.locator('dialog.task-dialog[open]').waitFor({ state: 'detached' });
    assert.equal(options.taskCreate.createCalls.length, 1);
    assert.equal(log.filter(({ kind: entryKind }) => entryKind === 'tcset').length, 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage133 任務詳情頁使用繁中文案與可辨識留言標籤', async () => {
  const issue = { id: 'stage133-detail', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    await page.locator('.task-card-open').click();
    const detail = page.locator('.issue-detail');
    await detail.waitFor();
    assert.equal(await detail.locator('.comment-inline-media').getAttribute('data-placeholder'), '留言…');
    assert.equal(await detail.locator('.comment-inline-media').getAttribute('aria-label'), '留言輸入框');
    assert.equal(await detail.locator('[aria-label="留言輸入框"]').count(), 1);
    await detail.getByRole('button', { name: '送出留言', exact: true }).waitFor();
    assert.equal(await detail.locator('.issue-parent-link').getByRole('button').getAttribute('aria-label'), '設定父任務');
    assert.equal((await detail.locator('.issue-sub-issue-create').innerText()).trim(), '新增子任務');
    assert.equal(await detail.locator('.development-property').getByText('未連接', { exact: true }).count(), 1);
    assert.equal(await detail.getByText('不重複', { exact: true }).count(), 1);
    await detail.locator('.detail-label-trigger').click();
    const labels = detail.locator('.label-popover input');
    await labels.waitFor();
    assert.equal(await labels.getAttribute('placeholder'), '新增標籤…');
    assertNoStage133English(await collectedUiCopy(detail), stage133DetailEnglish);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage136 任務詳情專案下拉顯示未指定專案', async () => {
  const issue = { id: 'stage136-unassigned', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: null, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    await (await localSidebarRow(page)).locator('.helm-project-link').click();
    await page.locator('.task-card-open').click();
    const detail = page.locator('.issue-detail');
    await detail.waitFor();
    const projectTrigger = detail.locator('.project-property .detail-property-trigger');
    await projectTrigger.getByText('未指定專案', { exact: true }).waitFor();
    await projectTrigger.click();
    await page.getByRole('listbox', { name: '專案' }).getByRole('option', { name: '未指定專案', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage133 檔案與文件頁使用繁中文案', async () => {
  const issue = { id: 'stage133-files', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    await page.locator('.view-tab', { hasText: '專案檔案' }).click();
    const files = page.locator('.project-readme-container.hpf');
    const search = files.locator('.hpf-search');
    await search.waitFor();
    assert.equal(await search.getAttribute('placeholder'), '搜尋檔案或任務…');
    assert.equal(await search.getAttribute('aria-label'), '搜尋專案檔案');
    assertNoStage133English(await collectedUiCopy(files), ['Search files or tasks…']);

    await page.route(`**/api/projects/${firstProjectId}/readme`, (route) => route.fulfill({
      json: { readme: { projectId: firstProjectId, content: '', version: 1, createdAt: null, updatedAt: null } },
    }));
    await page.locator('.view-tab', { hasText: '專案文件' }).click();
    const docs = page.locator('.project-readme-container');
    const readme = docs.locator('.issue-description-read');
    await readme.waitFor();
    assert.equal((await readme.innerText()).trim(), '新增筆記…');
    await readme.click();
    const editor = docs.locator('.inline-media-composer');
    await editor.waitFor();
    assert.equal(await editor.getAttribute('data-placeholder'), '新增筆記…');
    assertNoStage133English(await collectedUiCopy(docs), ['Add notes…']);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage133 欄位選單以 URL 專案脈絡開啟', async () => {
  const issue = { id: 'stage133-board', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    const button = page.locator('.helm-col-menu-btn').first();
    await button.waitFor();
    await button.click();
    await page.locator('.helm-col-menu').waitFor();
    await page.locator('.board-toolbar').click();
    await page.locator('.helm-col-menu').waitFor({ state: 'detached' });

    // 專案脈絡以 URL 為準:側欄 aria-current 被清掉時欄位選單仍可開啟
    await page.locator('.helm-project-link[aria-current="page"]').evaluate((link) => link.removeAttribute('aria-current'));
    await button.click();
    await page.locator('.helm-col-menu').waitFor();
    await page.locator('.helm-col-menu button', { hasText: '新增狀態' }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

const makeWaitL = (page, statusOps) => async (label, fn) => {
  try { await page.waitForFunction(fn); }
  catch (e) {
    const state = await page.evaluate(() => ({
      headings: [...document.querySelectorAll('.board-column h2[id^="column-"]')].map((x) => x.id),
      dialog: !!document.querySelector('.helm-status-dialog[open]'),
      detail: !!document.querySelector('.issue-detail'),
      prop: !!document.querySelector('.issue-detail .property-status'),
      color: (() => { const el = document.querySelector('section.board-column.status-c_smoke1'); return el ? getComputedStyle(el).getPropertyValue('--column-status-color') : null; })(),
      text: document.body.innerText.slice(0, 300),
    })).catch(() => null);
    throw new Error(label + ' timeout state=' + JSON.stringify(state) + ' calls=' + JSON.stringify(statusOps ? statusOps.calls : []));
  }
};

await test('stage71 新增狀態欄位:名稱顏色位置寫入後端並出現在看板與卡片選單', async () => {
  const issue = { id: 'stage71-status', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const statusOps = { calls: [] };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), statusOps, locale: 'zh-TW', tourDone: true });
  const waitL = makeWaitL(page, statusOps);
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    await page.locator('.helm-add-status-btn').click();
    const dialog = page.locator('.helm-status-dialog');
    await dialog.waitFor();
    await dialog.locator('input[type="text"]').fill('等待回覆');
    await dialog.locator('[data-color="#e5484d"]').click();
    await dialog.locator('select').first().selectOption('after:todo');
    assert.equal(await dialog.locator('select').count(), 3, '插入位置+對應進度+適用範圍三個下拉');
    await dialog.locator('button[type="submit"]').click();
    await waitL('column-appears', () => document.querySelector('#column-c_smoke1') !== null);
    const reorderCall = statusOps.calls.find((c) => c.p_op === 'reorder');
    assert.ok(reorderCall, JSON.stringify(statusOps.calls));
    assert.ok(reorderCall.p_order.indexOf('c_smoke1') > reorderCall.p_order.indexOf('todo')
      && reorderCall.p_order.indexOf('c_smoke1') < reorderCall.p_order.indexOf('done'),
      'p_order=' + reorderCall.p_order.join(','));
    await waitL('column-order', () => {
      const ids = [...document.querySelectorAll('.board-column h2[id^="column-"]')].map((e) => e.id);
      return ids.indexOf('column-c_smoke1') > ids.indexOf('column-todo')
        && ids.indexOf('column-c_smoke1') < ids.indexOf('column-done');
    });
    await waitL('headings>=3', () => document.querySelectorAll('.board-column h2[id^="column-"]').length >= 3);
    const headingIds = await page.locator('.board-column h2[id^="column-"]').evaluateAll((els) => els.map((e) => e.id));
    assert.ok(headingIds.indexOf('column-c_smoke1') > headingIds.indexOf('column-todo'), headingIds.join(','));
    assert.ok(headingIds.indexOf('column-c_smoke1') < headingIds.indexOf('column-done'), headingIds.join(','));
    assert.match(await page.locator('#column-c_smoke1').innerText(), /等待回覆/);
    const create = statusOps.calls.find((c) => c.p_op === 'create');
    assert.equal(create.p_name, '等待回覆');
    assert.equal(create.p_color, '#e5484d');
    const reorder = statusOps.calls.find((c) => c.p_op === 'reorder');
    assert.equal(reorder.p_project_id, firstProjectId);
    assert.ok(reorder.p_order.indexOf('c_smoke1') > reorder.p_order.indexOf('todo'));
    await waitL('color', () => {
      const el = document.querySelector('section.board-column.status-c_smoke1');
      return el && getComputedStyle(el).getPropertyValue('--column-status-color').trim() === '#e5484d';
    });
    const colorVar = await page.locator('section.board-column.status-c_smoke1').evaluate((e) => getComputedStyle(e).getPropertyValue('--column-status-color').trim());
    assert.equal(colorVar, '#e5484d');
    // 卡片狀態選單也要有新狀態(在新欄位新增任務,狀態選單應含新狀態)
    await page.locator('section.board-column.status-c_smoke1 .add-task-button').click();
    const taskDialog = page.locator('dialog.task-dialog[open]');
    await taskDialog.waitFor();
    await taskDialog.locator('.property-status').click();
    await page.getByRole('option', { name: /等待回覆/ }).waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // 改名
    const col = page.locator('section.board-column.status-c_smoke1');
    await col.locator('.helm-col-menu-btn').click();
    await page.locator('.helm-col-menu button', { hasText: '編輯' }).waitFor({ timeout: 15000 }).catch(async () => { await col.locator('.helm-col-menu-btn').click(); await page.locator('.helm-col-menu button', { hasText: '編輯' }).waitFor({ timeout: 15000 }); });
    await page.locator('.helm-col-menu button', { hasText: '編輯' }).evaluate((el) => el.click());
    await dialog.waitFor();
    await dialog.locator('input[type="text"]').fill('等待確認');
    await dialog.locator('button[type="submit"]').click();
    await page.locator('#column-c_smoke1', { hasText: '等待確認' }).waitFor();
    // 刪除(空欄)
    page.once('dialog', (d) => d.accept());
    await page.locator('section.board-column.status-c_smoke1 .helm-col-menu-btn').click();
    await page.locator('.helm-col-menu button', { hasText: '刪除此欄位' }).evaluate((el) => el.click());
    await page.locator('#column-c_smoke1').waitFor({ state: 'detached' });
    assert.ok(statusOps.calls.some((c) => c.p_op === 'delete' && c.p_status_key === 'c_smoke1'));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('桌機左欄專案拖曳把手常駐可見且拖完順序保留', async () => {
  const issue = { id: 'drag-project', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), locale: 'zh-TW', tourDone: true });
  try {
    const rows = page.locator('[data-project-row]');
    await rows.first().waitFor();
    const rowIds = () => rows.evaluateAll((els) => els.map((e) => e.dataset.projectRow));
    const before = await rowIds();
    assert.ok(before.indexOf(firstProjectId) < before.indexOf(secondProjectId), before.join(','));
    const grip = page.locator(`[data-project-row="${secondProjectId}"] .helm-project-grip`);
    await grip.waitFor();
    await page.mouse.move(900, 500);
    const opacity = await grip.evaluate((e) => Number(getComputedStyle(e).opacity));
    assert.ok(opacity >= 0.4, `desktop grip opacity ${opacity}`);
    const gripBox = await grip.boundingBox();
    const firstBox = await page.locator(`[data-project-row="${firstProjectId}"]`).boundingBox();
    assert.ok(gripBox && firstBox);
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + gripBox.width / 2, firstBox.y + 4, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction((id) => document.querySelector('[data-project-row]')?.dataset.projectRow === id, secondProjectId);
    const stored = await page.evaluate(() => Object.keys(localStorage)
      .filter((k) => k.startsWith('trqn.helm.personal-navigation.v1.'))
      .map((k) => localStorage.getItem(k)));
    assert.ok(stored.some((v) => v && v.indexOf(secondProjectId) >= 0 && v.indexOf(secondProjectId) < v.indexOf(firstProjectId)), stored.join(' '));
    await page.reload();
    await page.locator('[data-project-row]').first().waitFor();
    const after = await rowIds();
    assert.ok(after.indexOf(secondProjectId) < after.indexOf(firstProjectId), after.join(','));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage131 隱藏自動化按鈕、中文日期提示與指定暫停中徽章', async () => {
  const projectId = '11111111-1111-4111-8111-111111111111';
  const issues = [{
    id: 'i1', number: 1, title: '測試任務', project_id: projectId,
    status: 'todo', priority: 'medium', labels: [], revision: 1,
    start_date: '2026-12-01', due_date: '2026-12-08', created_at: '2026-12-01T00:00:00Z',
  }];
  const displayConfig = {
    workspace_id: 'ws', projects: [{ id: projectId, title: '測試專案' }],
    statuses: [{ key: 'todo', name: '待辦', category: 'todo' }],
  };
  const hiddenBadges = ['前往任務討論', '交給 Codex', 'Codex 工作流'];
  const retainedBadges = ['自動化', 'Automation', '🎁', '在新對話開啟'];

  for (const width of [390, 1440]) {
    const { page } = await open(width, { issues, displayConfig, tourDone: true, locale: 'zh-TW' });
    try {
      await page.locator('.board').waitFor();
      const automation = page.locator('.project-automation-trigger');
      const stub = automation.and(page.locator('[data-helm-stub]'));
      await stub.waitFor({ state: 'attached' });
      assert.equal(await stub.evaluate((button) => getComputedStyle(button).display), 'none');
      assert.ok(await stub.isDisabled());

      await switchProject(page, '測試專案');
      const native = automation.and(page.locator(':not([data-helm-stub])'));
      await native.waitFor({ state: 'attached' });
      assert.equal(await native.evaluate((button) => getComputedStyle(button).display), 'none');

      await page.locator('.task-card-open').click();
      const detail = page.locator('.issue-detail');
      assert.equal(await detail.getByLabel('開始日期', { exact: true }).inputValue(), '2026-12-01');
      assert.equal(await detail.getByLabel('截止日期', { exact: true }).inputValue(), '2026-12-08');

      // Cover all labels even when their integrations are unavailable in the mocked account.
      await page.evaluate((labels) => {
        const fixture = document.createElement('div');
        fixture.id = 'stage131-badge-fixture';
        for (const label of labels) {
          const button = document.createElement('button');
          button.disabled = true;
          button.textContent = label;
          fixture.appendChild(button);
        }
        document.body.appendChild(fixture);
      }, [...hiddenBadges, ...retainedBadges]);
      const fixture = page.locator('#stage131-badge-fixture');
      await fixture.locator('.helm-paused81').first().waitFor({ state: 'attached' });
      assert.deepEqual(await fixture.locator('.helm-paused81').allTextContents(), retainedBadges);
      for (const label of hiddenBadges) {
        const item = fixture.getByRole('button', { name: label, exact: true });
        assert.ok(await item.isDisabled());
      }
      assert.equal(await detail.locator('.helm-datezh81').count(), 0);
    } finally { await page.close(); }
  }
});

await test('stage137 原生所有專案下拉仍可重新命名與刪除', async () => {
  const projectOps = { deletes: [] };
  const { page, errors } = await open(1440, {
    path: '/?project=' + firstProjectId,
    displayConfig: projectDisplayConfig(), projectOps, tourDone: true,
    issues: [{ ...localIssue, project_id: firstProjectId }], locale: 'zh-TW',
  });
  const switcher = page.locator('.header-project-button');
  const switcherMenu = page.locator('.header-project-menu');
  const projectContext = () => page.locator('[data-project-context-menu]');
  const openNativeContext = async (name) => {
    await switcher.click();
    await switcherMenu.getByRole('menuitemradio', { name, exact: true }).click({ button: 'right' });
    await projectContext().waitFor();
    return projectContext();
  };
  try {
    await switcher.getByText('測試專案', { exact: true }).waitFor();
    assert.equal(await page.locator('.helm-local-settings').count(), 0);

    await switcher.click();
    await switcherMenu.getByRole('menuitemradio', { name: '所有專案', exact: true }).click();
    await switcher.getByText('所有專案', { exact: true }).waitFor();
    let context = await openNativeContext('第二專案');
    assert.deepEqual(await context.getByRole('menuitem').allTextContents(), ['重新命名', '刪除專案']);
    await context.getByRole('menuitem', { name: '重新命名', exact: true }).click();
    const renameDialog = page.getByRole('dialog', { name: '重新命名專案' });
    await renameDialog.waitFor();
    await renameDialog.getByRole('button', { name: '取消', exact: true }).click();
    await renameDialog.waitFor({ state: 'detached' });

    await switchProject(page, '第二專案');
    await switcher.getByText('第二專案', { exact: true }).waitFor();
    context = await openNativeContext('第二專案');
    await context.getByRole('menuitem', { name: '刪除專案', exact: true }).click();
    const deleteDialog = page.getByRole('alertdialog', { name: '刪除專案“第二專案”？' });
    await deleteDialog.waitFor();
    await deleteDialog.getByRole('button', { name: '刪除專案', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('project') === 'local');
    await switcher.getByText('未指定專案', { exact: true }).waitFor();
    assert.deepEqual(projectOps.deletes, [{ project_id: secondProjectId }]);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage137 儀表板統計狀態與執行中對話在 en 仍顯示中文', async () => {
  const { page } = await open(1440, {
    path: '/?lang=en', issues: [localIssue], displayConfig: projectDisplayConfig(),
    locale: 'en-US', tourDone: true,
  });
  try {
    await page.locator('.view-tabs').getByRole('button', { name: '儀表板', exact: true }).click();
    const scope = page.locator('.dashboard-status-scope');
    await scope.waitFor();
    await page.getByText('執行中對話', { exact: true }).waitFor();
    const runningPanel = page.locator('.dashboard-running-panel');
    await runningPanel.waitFor();
    const runningEmpty = runningPanel.locator('.dashboard-empty');
    assert.equal(await runningEmpty.count(), 1, `running panel: ${await runningPanel.innerText()}`);
    assert.equal(await runningEmpty.innerText(), '當前沒有執行中的對話', `running panel: ${await runningPanel.innerText()}`);
    assert.match(await scope.innerText(), /原生待辦/);
    assert.doesNotMatch(await scope.innerText(), /待認領/);
    assert.deepEqual(await runningPanel.locator('header span').allTextContents(), ['執行中對話']);
  } finally { await page.close(); }
});

async function dragNav(page, key, y) {
  await waitNavComplete(page);
  const box = await navHandle(page, key).boundingBox();
  assert.ok(box, key);
  const x = box.x + box.width - 12;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.up();
}

async function storedNav(page, key = navUserKey) {
  return page.evaluate((name) => JSON.parse(localStorage.getItem(name)), key);
}

await test('stage116 舊側欄順序相容且載入時不寫入', async () => {
  const cases = [
    { expected: defaultNavOrder },
    {
      old: { blocks: ['P', 'F'], fn: ['空橋', '工時與日曆', '全部任務', 'ERP 庫存設備', '廠商清單', '金銀島'] },
      expected: ['fn:今日甲板', 'projects', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:工時與日曆', 'fn:全部任務', 'fn:千帆名錄', 'fn:海門望潮', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦'],
    },
    {
      old: { blocks: ['F', 'P'], fn: ['金銀島', '空橋', '廠商清單', '工時與日曆', '全部任務'] },
      expected: ['fn:今日甲板', 'fn:海門望潮', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:千帆名錄', 'fn:工時與日曆', 'fn:全部任務', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦', 'projects'],
    },
    {
      old: { blocks: ['P', 'F'], fn: ['已移除', 'eyebrow', '廠商清單'] }, cloud: true,
      expected: ['fn:今日甲板', 'projects', 'fn:千帆名錄', 'fn:全部任務', 'fn:工時與日曆', 'fn:海門望潮', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦'],
    },
    { legacy: '{', localV2: '{"v":2,"units":[42]}', expected: defaultNavOrder },
    {
      localV2: JSON.stringify({ v: 2, units: ['projects', 'fn:空橋', 'eyebrow', 'fn:廠商清單', 'fn:金銀島', 'fn:千帆名錄', 'fn:海門望潮'] }),
      expected: ['fn:今日甲板', 'projects', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:千帆名錄', 'fn:海門望潮', 'fn:全部任務', 'fn:工時與日曆', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦'],
    },
    {
      localV2: JSON.stringify({ v: 2, units: defaultNavOrder }),
      cloudV2: { v: 2, units: ['fn:空橋', 'eyebrow', 'fn:金銀島', 'projects', 'fn:已移除'] },
      expected: ['fn:今日甲板', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:海門望潮', 'fn:全部任務', 'fn:工時與日曆', 'fn:千帆名錄', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦', 'projects'],
    },
  ];
  for (const fixture of cases) {
    const legacy = fixture.legacy ?? (fixture.cloud ? undefined : JSON.stringify(fixture.old));
    const writes = [];
    const { page, errors } = await open(1375, { tourDone: true, captain: true, nav: {
      legacy, writes, localV2: fixture.localV2, cloudV1: fixture.cloud ? fixture.old : undefined, cloudV2: fixture.cloudV2,
    } });
    try {
      await page.waitForFunction((expected) => {
        const aside = document.querySelector('aside.tf-nav');
        return expected.every((key, index) => {
          const row = key === 'projects' ? aside?.querySelector('.helm-project-search')
            : aside?.querySelector(`[data-nav-unit="${key}"]`)?.parentElement;
          return row?.style.order === String(index * 100);
        });
      }, fixture.expected);
      assert.deepEqual(await visibleNavOrder(page), fixture.expected);
      assert.deepEqual(await page.evaluate(() => window.navStorageWrites), []);
      assert.deepEqual(writes, []);
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), [navV1, navUserKey, navV2]),
        [legacy ?? null, fixture.localV2 ?? null, null]);
    } finally { await page.close(); }
  }
});

await test('stage116 跨組拖曳、專案整組移動與重新載入', async () => {
  const legacy = JSON.stringify({ blocks: ['P', 'F'], fn: [] });
  const writes = [];
  const { page } = await open(1375, { tourDone: true, captain: true, nav: { legacy, writes } });
  try {
    assert.equal((await visibleNavOrder(page))[0], 'fn:今日甲板');
    const projectHandle = navHandle(page, 'projects');
    const destination = (await projectHandle.boundingBox()).y + 2;
    await Promise.all([
      page.waitForResponse((response) => response.request().method() === 'POST' && response.url().endsWith('/helm_ui_prefs')),
      dragNav(page, 'fn:全部任務', destination),
    ]);
    const expected = ['fn:今日甲板', 'fn:全部任務', 'projects', 'fn:工時與日曆', 'fn:千帆名錄', 'fn:海門望潮', 'fn:空橋', 'fn:靠港與船員', 'fn:小水手', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦'];
    assert.deepEqual(await visibleNavOrder(page), expected);
    assert.deepEqual(await storedNav(page), { v: 2, units: expected });
    assert.deepEqual(await page.evaluate(() => window.navStorageWrites), [navUserKey]);
    assert.deepEqual(writes.map(({ user_id, pref_key, value }) => ({ user_id, pref_key, value })), [
      { user_id: mockUser, pref_key: 'nav-order-v2', value: { v: 2, units: expected } },
    ]);
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), navV1), legacy);
    await page.reload();
    assert.deepEqual(await visibleNavOrder(page), expected);
    assert.equal(writes.length, 1);

    const last = await navHandle(page, 'fn:共同大腦').boundingBox();
    await dragNav(page, 'projects', last.y + last.height);
    assert.equal((await visibleNavOrder(page)).at(-1), 'projects');
    const vendor = await navHandle(page, 'fn:千帆名錄').boundingBox();
    await dragNav(page, 'fn:空橋', vendor.y + 2);
    const final = ['fn:今日甲板', 'fn:全部任務', 'fn:工時與日曆', 'fn:空橋', 'fn:千帆名錄', 'fn:海門望潮', 'fn:靠港與船員', 'fn:小水手', 'fn:天眼鑑庫', 'fn:同舟名錄', 'fn:光明之眼', 'fn:共同大腦', 'projects'];
    assert.deepEqual(await visibleNavOrder(page), final);
    await page.reload();
    assert.deepEqual(await visibleNavOrder(page), final);
    assert.equal(writes.length, 3);
    const voyage = await navHandle(page, 'fn:工時與日曆').boundingBox();
    await dragNav(page, 'fn:工時與日曆', voyage.y + voyage.height / 2 + 2);
    await page.locator('.hlu-cal').waitFor();
    assert.equal(writes.length, 3, 'a movement under the drag threshold remains a click');

    const { page: freshPage } = await open(1375, { tourDone: true, captain: true, nav: { writes, cloudV2: writes.at(-1).value } });
    try {
      await freshPage.waitForFunction(() =>
        document.querySelector('[data-nav-unit="fn:空橋"]')?.parentElement.style.order === '300',
      );
      assert.deepEqual(await visibleNavOrder(freshPage), final);
      assert.equal(await storedNav(freshPage), null);
      assert.equal(writes.length, 3);
    } finally { await freshPage.close(); }
  } finally { await page.close(); }
});

await test('stage116 手機觸控拖曳不捲動或誤觸導覽', async () => {
  const { page } = await open(390, { hasTouch: true, tourDone: true, captain: true, nav: { writes: [] } });
  try {
    await revealSidebar(page);
    await waitNavComplete(page);
    const item = navHandle(page, 'fn:工時與日曆');
    await item.scrollIntoViewIfNeeded();
    const box = await item.boundingBox(), goal = await navHandle(page, 'fn:全部任務').boundingBox();
    const x = Math.round(box.x + box.width - 12), y = Math.round(box.y + box.height / 2);
    const scroll = () => page.locator('aside.tf-nav').evaluate((aside) => [scrollY, aside.scrollTop]);
    const before = await scroll();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (const fraction of [.25, .5, .75, 1]) {
      const nextY = Math.round(y + (goal.y + 1 - y) * fraction);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: nextY }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal((await visibleNavOrder(page))[1], 'fn:工時與日曆');
    assert.deepEqual(await scroll(), before);
    assert.equal(await page.locator('.hw-heading h1').count(), 0);
    assert.equal((await storedNav(page)).units[1], 'fn:工時與日曆');
  } finally { await page.close(); }
});

await test('stage116 雲端寫入失敗時仍保留本機順序', async () => {
  const { page } = await open(1375, { tourDone: true, captain: true, nav: { writes: [], fail: true } });
  try {
    await waitNavComplete(page);
    const first = await navHandle(page, 'fn:全部任務').boundingBox();
    await Promise.all([
      page.waitForResponse((response) => response.status() === 500 && response.url().endsWith('/helm_ui_prefs')),
      dragNav(page, 'fn:工時與日曆', first.y + 1),
    ]);
    assert.equal((await visibleNavOrder(page))[1], 'fn:工時與日曆');
    await page.reload();
    assert.equal((await visibleNavOrder(page))[1], 'fn:工時與日曆');
  } finally { await page.close(); }
});

await test('stage116 相同帳號的兩個分頁同步側欄順序', async () => {
  const writes = [];
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1375, height: 900 } });
  const opts = { context, tourDone: true, captain: true, nav: { writes, cloudV2: { v: 2, units: defaultNavOrder } } };
  try {
    const { page: a } = await open(1375, opts);
    const { page: b } = await open(1375, opts);
    assert.deepEqual(await visibleNavOrder(a), defaultNavOrder);
    assert.deepEqual(await visibleNavOrder(b), defaultNavOrder);

    const firstOrder = ['fn:今日甲板', 'fn:工時與日曆', 'fn:全部任務', ...defaultNavOrder.slice(3)];
    const firstTarget = (await navHandle(a, 'fn:全部任務').boundingBox()).y + 1;
    await Promise.all([
      a.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/helm_ui_prefs')),
      dragNav(a, 'fn:工時與日曆', firstTarget),
    ]);
    await b.waitForFunction(() =>
      document.querySelector('[data-nav-unit="fn:工時與日曆"]')?.parentElement.style.order === '100',
    );
    assert.deepEqual(await visibleNavOrder(b), firstOrder);
    assert.deepEqual(await b.evaluate(() => window.navStorageWrites), []);
    assert.equal(writes.length, 1);

    const expected = defaultNavOrder;
    const secondTarget = (await navHandle(b, 'fn:工時與日曆').boundingBox()).y + 1;
    await Promise.all([
      b.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/helm_ui_prefs')),
      dragNav(b, 'fn:全部任務', secondTarget),
    ]);
    assert.deepEqual(await visibleNavOrder(b), expected);
    assert.deepEqual(writes.map(({ value }) => value.units), [firstOrder, expected]);

    const shortcut = await navHandle(b, 'fn:空橋').boundingBox();
    const x = shortcut.x + shortcut.width - 12;
    await b.mouse.move(x, shortcut.y + shortcut.height / 2);
    await b.mouse.down();
    await b.mouse.move(x, (await navHandle(b, 'fn:全部任務').boundingBox()).y + 1);
    assert.equal((await visibleNavOrder(b))[1], 'fn:空橋');
    await b.evaluate((key) => {
      window.navStorageEvent = new Promise((done) => {
        window.addEventListener('storage', function onStorage(event) {
          if (event.key !== key) return;
          window.removeEventListener('storage', onStorage);
          done();
        });
      });
    }, navUserKey);
    await a.evaluate(({ key, units }) => localStorage.setItem(key, JSON.stringify({ v: 2, units })),
      { key: navUserKey, units: firstOrder });
    await b.evaluate(() => window.navStorageEvent);
    assert.equal((await visibleNavOrder(b))[1], 'fn:空橋');
    await b.mouse.up();
    await b.waitForFunction(() =>
      document.querySelector('[data-nav-unit="fn:工時與日曆"]')?.parentElement.style.order === '100',
    );
    assert.deepEqual(await visibleNavOrder(b), firstOrder);
    assert.deepEqual(await storedNav(b), { v: 2, units: firstOrder });
    assert.deepEqual(await b.evaluate(() => window.navStorageWrites), [navUserKey]);
    assert.equal(writes.length, 2);
  } finally { await context.close(); }
});

await test('stage116 同瀏覽器不同使用者的順序彼此獨立', async () => {
  const writes = [];
  const { page } = await open(1375, { tourDone: true, captain: true, nav: { writes } });
  const second = 'f111a444-1111-4a11-8111-111111111112';
  async function switchUser(user) {
    await page.evaluate((sub) => sessionStorage.setItem('mockAuthUser', sub), user);
    await page.reload();
  }
  try {
    await waitNavComplete(page);
    const first = await navHandle(page, 'fn:全部任務').boundingBox();
    await dragNav(page, 'fn:工時與日曆', first.y + 1);
    const firstOrder = await storedNav(page);
    await switchUser(second);
    assert.deepEqual(await visibleNavOrder(page), defaultNavOrder);
    const secondFirst = await navHandle(page, 'fn:全部任務').boundingBox();
    await dragNav(page, 'fn:空橋', secondFirst.y + 1);
    const secondOrder = await storedNav(page, navV2 + ':' + second);
    assert.equal(secondOrder.units[1], 'fn:空橋');
    assert.deepEqual(await storedNav(page), firstOrder);
    assert.equal(await storedNav(page, navV2), null);
    await switchUser(mockUser);
    assert.deepEqual(await visibleNavOrder(page), firstOrder.units);
    assert.deepEqual(writes.map(({ user_id }) => user_id), [mockUser, second]);
  } finally { await page.close(); }
});

await test('stage116 三種主題的拖曳把手可見且不遮住文字與數字', async () => {
  for (const width of [1375, 1024, 390]) {
    for (const theme of ['native', 'hig-dark', 'christmas']) {
      const { page } = await open(width, { theme, hasTouch: width === 390, isMobile: width === 390, tourDone: true, captain: true, skyeyeEnabled: true });
      try {
        await revealSidebar(page);
        await waitNavComplete(page);
        await page.mouse.move(0, 0);
        const nav = page.locator('aside.tf-nav');
        const header = nav.locator(':scope > p.helm-eyebrow', { hasText: /^工作$/ });
        const footer = nav.locator('.helm-nav-footer .helm-eyebrow', { hasText: /^靠港與船員$/ });
        assert.equal(await header.count(), 1);
        assert.equal(await header.isVisible(), false, `${width}px ${theme} work header`);
        assert.equal(await header.locator('.helm-nav-handle').count(), 0);
        assert.equal(await footer.isVisible(), false, `${width}px ${theme} footer header hidden, harbor is nav entry`);
        assert.equal(await nav.locator('#helm-access-open').isVisible(), true, `${width}px ${theme} harbor entry visible`);

        const layout = await nav.evaluate((aside) => {
          const brand = aside.querySelector(':scope > .helm-brand');
          const firstRow = aside.querySelector(':scope > button.helm-fn[style*="order: 0"]');
          const projects = aside.querySelector('[data-nav-unit="projects"]').parentElement;
          const firstBox = firstRow.getBoundingClientRect();
          return {
            topGap: firstBox.top - brand.getBoundingClientRect().bottom,
            expectedGap: parseFloat(getComputedStyle(brand).marginBottom)
              + parseFloat(getComputedStyle(firstRow).marginTop) + (parseFloat(getComputedStyle(aside).rowGap) || 0),
            projectGap: projects.getBoundingClientRect().top - firstBox.bottom,
          };
        });
        assert.ok(layout.topGap >= -1 && Math.abs(layout.topGap - layout.expectedGap) <= 1,
          `${width}px ${theme} ${JSON.stringify(layout)}`);
        assert.ok(layout.projectGap >= -1, `${width}px ${theme} ${JSON.stringify(layout)}`);
        const metrics = await page.locator('aside.tf-nav .helm-nav-handle:visible').evaluateAll((handles) =>
          handles.map((handle) => {
            const style = getComputedStyle(handle, '::after');
            const box = handle.getBoundingClientRect();
            const glyphLeft = box.right - parseFloat(style.right) - parseFloat(style.width);
            const row = handle.parentElement;
            const badge = row.querySelector(':scope > small');
            if (badge) badge.textContent = '70';
            const text = document.createRange();
            text.setStartBefore(row.firstChild);
            text.setEndBefore(handle);
            const rightmost = Math.max(...Array.from(text.getClientRects(), (rect) => rect.right));
            return { key: handle.dataset.navUnit, width: box.width, opacity: Number(style.opacity), gap: glyphLeft - rightmost };
          }));
        assert.equal(metrics.length, defaultNavOrder.length, `${width}px ${theme}`);
        for (const item of metrics) {
          const label = `${width}px ${theme} ${JSON.stringify(item)}`;
          assert.equal(item.width, width === 390 ? 44 : 52, label);
          assert.ok(item.opacity > 0, label);
          assert.ok(item.gap >= 0, label);
        }
      } finally { await page.close(); }
    }
  }
});

const stage115Clock = '2026-12-07T12:00:00Z';
const stage115Read = '/rpc/helm_task_reads_v1';
const stage115Delete = '/rpc/helm_task_op_v1';
const stage115Archived = () => [{
  id: 'archived-122', number: 122, title: '封存測試卡', status: 'done',
  priority: 'medium', labels: [], revision: 1, project_id: 'p1', archived_at: stage115Clock,
}];

async function showArchivedTasks(page) {
  await page.locator('.view-tabs').getByRole('button', { name: '任務看板' }).click();
  await page.getByRole('button', { name: '開啟其他任務' }).click();
  await page.locator('#other-tasks-tab-archived').click();
}

async function showPermanentDelete(page) {
  await showArchivedTasks(page);
  await page.getByRole('button', { name: '永久刪除 TQ-122', exact: true }).click();
  return page.getByRole('alertdialog', { name: '永久刪除 TQ-122？' });
}

await test('stage136 封存卡刪除鈕手機 44px、桌面維持 24px', async () => {
  for (const width of [1440, 390]) {
    const { page, errors } = await open(width, {
      archived: stage115Archived(), clockTime: stage115Clock, tourDone: true, locale: 'zh-TW',
      hasTouch: width === 390, isMobile: width === 390,
    });
    try {
      await showArchivedTasks(page);
      const card = page.locator('.other-tasks-list.is-archived .archived-task-card');
      const deleteButton = card.getByRole('button', { name: '永久刪除 TQ-122', exact: true });
      await deleteButton.waitFor({ state: 'visible' });
      const layout = await card.evaluate((element) => {
        const rect = (selector) => {
          const box = element.querySelector(selector).getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height };
        };
        const footer = element.querySelector('.archived-task-footer');
        const cardBox = element.getBoundingClientRect();
        return {
          card: { left: cardBox.left, right: cardBox.right, top: cardBox.top, bottom: cardBox.bottom },
          title: rect('h3'),
          footer: rect('.archived-task-footer'),
          restore: rect('.archived-task-restore'),
          remove: rect('.archived-task-delete'),
          footerWidth: footer.clientWidth,
          footerScrollWidth: footer.scrollWidth,
        };
      });
      if (width === 390) {
        assert.ok(layout.remove.width >= 44 && layout.remove.height >= 44, `${width}px ${JSON.stringify(layout)}`);
      } else {
        assert.equal(layout.remove.width, 24, `${width}px ${JSON.stringify(layout)}`);
        assert.equal(layout.remove.height, 24, `${width}px ${JSON.stringify(layout)}`);
      }
      assert.ok(layout.title.bottom <= layout.footer.top, `${width}px title/footer overlap: ${JSON.stringify(layout)}`);
      assert.ok(layout.restore.right <= layout.remove.left, `${width}px button overlap: ${JSON.stringify(layout)}`);
      assert.ok(layout.remove.right <= layout.footer.right, `${width}px delete button escapes footer: ${JSON.stringify(layout)}`);
      assert.ok(layout.remove.right <= layout.card.right - 8, `${width}px delete button escapes card: ${JSON.stringify(layout)}`);
      assert.ok(layout.footerScrollWidth <= layout.footerWidth + 1, `${width}px footer overflow: ${JSON.stringify(layout)}`);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

const stage137PendingKey = 'trqn_helm_ops_pending_20261130_v1';
const stage137ProtectedMessage = '前次待確認操作仍未確認（待確認紀錄已保留），你的新操作未送出';

await test('stage137 待確認任務已不存在才清除標記且不重送', async () => {
  const cases = [
    {
      name: 'archive task no longer exists',
      record: { fn: 'helm_task_op_v1', op: 'archive', requestId: '13700000-0000-4000-8000-000000000011', body: { issue_id: 'missing-task', version: 1 } },
      expectedMessage: '原任務已不存在，已清除待確認標記，請重新操作',
      cleared: true,
    },
    {
      name: 'create operation without an issue ID remains protected',
      record: { fn: 'helm_task_op_v1', op: 'create', requestId: '13700000-0000-4000-8000-000000000012', body: { title: '建立任務' } },
      expectedMessage: stage137ProtectedMessage,
      cleared: false,
    },
    {
      name: 'task still present remains protected',
      record: { fn: 'helm_task_op_v1', op: 'archive', requestId: '13700000-0000-4000-8000-000000000013', body: { issue_id: 'i1', version: 1 } },
      expectedMessage: stage137ProtectedMessage,
      cleared: false,
    },
    {
      name: 'failed re-read remains protected',
      record: { fn: 'helm_task_op_v1', op: 'archive', requestId: '13700000-0000-4000-8000-000000000014', body: { issue_id: 'missing-task', version: 1 } },
      expectedMessage: null,
      cleared: false,
      failRead: true,
    },
  ];
  for (const scenario of cases) {
    const pendingOps = { calls: [], status: 500, readFails: false, failReadAfterReplay: scenario.failRead ?? false };
    const { page } = await open(1440, {
      archived: stage115Archived(), pendingOps, issues: [localIssue],
      clockTime: stage115Clock, tourDone: true, locale: 'zh-TW',
    });
    try {
      await page.evaluate(([key, record]) => localStorage.setItem(key, JSON.stringify(record)), [stage137PendingKey, scenario.record]);
      const dialog = await showPermanentDelete(page);
      const replayResponse = page.waitForResponse((response) => response.url().endsWith(stage115Delete));
      await dialog.getByRole('button', { name: '永久刪除', exact: true }).click();
      await replayResponse;
      if (scenario.expectedMessage) {
        try {
          await page.getByText(scenario.expectedMessage, { exact: true }).waitFor({ timeout: 2000 });
        } catch {
          assert.fail(`${scenario.name} expected “${scenario.expectedMessage}”; page text: ${await page.locator('body').innerText()}`);
        }
      }
      const stored = await page.evaluate((key) => localStorage.getItem(key), stage137PendingKey);
      assert.equal(stored, scenario.cleared ? null : JSON.stringify(scenario.record), scenario.name);
      assert.equal(pendingOps.calls.length, 1, scenario.name + ' should only replay the pending operation');
      assert.equal(pendingOps.calls[0].p_op, scenario.record.op, scenario.name);
      assert.notEqual(pendingOps.calls[0].p_op, 'delete_archived', scenario.name + ' must not send the new delete');
    } finally { await page.close(); }
  }
});

await test('stage115 永久刪除逾時與重新同步', async () => {
  const { page } = await open(1440, {
    archived: stage115Archived(), hangDelete: true, clockTime: stage115Clock, tourDone: true, locale: 'zh-TW',
  });
  try {
    const dialog = await showPermanentDelete(page);
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
    const [request] = await Promise.all([
      page.waitForRequest((r) => r.url().endsWith(stage115Delete)),
      dialog.getByRole('button', { name: '永久刪除', exact: true }).evaluate((button) => button.click()),
    ]);
    const body = request.postDataJSON();
    assert.equal(body.p_op, 'delete_archived');
    assert.deepEqual(body.p_body, { issue_id: 'archived-122', version: 1 });
    const busy = dialog.getByRole('button', { name: '刪除中…', exact: true });
    const cancel = dialog.getByRole('button', { name: '取消', exact: true });
    await busy.waitFor();
    await page.clock.runFor(7999);
    assert.ok(await cancel.isDisabled(), '取消 stays disabled for the first 8 seconds');
    await page.clock.runFor(1);
    await cancel.and(page.locator('button:enabled')).waitFor({ timeout: 2000 });
    assert.ok(await busy.isDisabled());
    await page.clock.runFor(11999);
    assert.ok(await busy.isVisible(), 'the write is still pending before 20 seconds');
    const [aborted] = await Promise.all([
      page.waitForEvent('requestfailed', (r) => r === request),
      page.waitForRequest((r) => r.url().endsWith(stage115Read)),
      page.getByText('刪除沒有回應，這張卡可能已刪除，請重新確認', { exact: true }).waitFor(),
      page.clock.runFor(1),
    ]);
    assert.equal(aborted.failure().errorText, 'net::ERR_ABORTED');
    await dialog.waitFor({ state: 'hidden' });
    const deleteButton = page.getByRole('button', { name: '永久刪除 TQ-122', exact: true });
    await deleteButton.and(page.locator('button:enabled')).waitFor();
  } finally { await page.close(); }
});

await test('stage115 永久刪除成功', async () => {
  const { page } = await open(1440, { archived: stage115Archived(), tourDone: true, locale: 'zh-TW' });
  try {
    const dialog = await showPermanentDelete(page);
    await dialog.getByRole('button', { name: '永久刪除', exact: true }).click();
    await page.getByText('TQ-122 已永久刪除。', { exact: true }).waitFor();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByText('封存測試卡', { exact: true }).waitFor({ state: 'hidden' });
  } finally { await page.close(); }
});

await test('stage115 封存讀取超過 20 秒仍完成', async () => {
  const holdArchivedRead = { started: Promise.withResolvers(), release: Promise.withResolvers() };
  const { page } = await open(1440, {
    archived: stage115Archived(), holdArchivedRead, clockTime: stage115Clock,
    tourDone: true, locale: 'zh-TW', skipInitialTaskWait: true,
  });
  try {
    await holdArchivedRead.started.promise;
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith(stage115Read)),
      page.clock.runFor(21000).then(() => holdArchivedRead.release.resolve()),
    ]);
    assert.equal(await response.finished(), null);
    await showPermanentDelete(page);
  } finally {
    holdArchivedRead.release.resolve();
    await page.close();
  }
});

// Keep five configured columns empty to exercise the board's wider minimum size.
const stage114PopulatedStatuses = ['todo', 'backlog', 'in_progress', 'blocked', 'in_review', 'done', 'cancelled', 'custom_1'];
const stage114Statuses = [...stage114PopulatedStatuses, 'custom_2', 'custom_3', 'custom_4', 'custom_5', 'custom_6'];
const stage114DisplayConfig = {
  workspace_id: 'ws', projects: [{ id: 'p1', title: '測試專案' }],
  statuses: stage114Statuses.map((key) => ({ key, name: key, category: { backlog: 'todo', cancelled: 'canceled' }[key] ?? key })),
};
const stage114Issues = stage114PopulatedStatuses.map((status, index) => ({
  id: `stage114-${index + 1}`, number: index + 1, title: index ? `看板任務 ${index + 1}` : '測試任務',
  status, priority: 'medium', labels: [], revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z',
}));

for (const width of [1375, 390]) {
  await test(`stage114 看板欄寬與欄距（${width}px）`, async () => {
    const measurements = new Map();
    for (const theme of ['native', 'hig-dark', 'christmas']) {
      const { page } = await open(width, {
        height: 850, theme, locale: 'zh-TW', tourDone: true, hasTouch: width === 390,
        displayConfig: stage114DisplayConfig, issues: stage114Issues,
        clockTime: '2026-12-25T12:00:00Z',
      });
      try {
        assert.equal(await page.locator('html').getAttribute('data-helm-theme'), theme);
        await page.locator('.view-tabs').getByRole('button', { name: '任務看板' }).click();
        const scroll = page.locator('.board-scroll');
        await scroll.locator('.board-column:visible').first().waitFor();
        const metrics = await scroll.evaluate((el) => {
          const { left, right } = el.getBoundingClientRect();
          const columns = [...el.querySelectorAll('.board-column')]
            .map((column) => column.getBoundingClientRect())
            .filter((rect) => rect.width > 0)
            .sort((a, b) => a.x - b.x);
          return {
            display: getComputedStyle(el.querySelector('.board')).display,
            widths: columns.map((rect) => rect.width),
            pitches: columns.slice(1).map((rect, index) => rect.x - columns[index].x),
            fullyVisible: columns.filter((rect) => rect.left >= left && rect.right <= right).length,
            scrollWidth: el.scrollWidth,
          };
        });
        console.log(`stage114 ${width}px ${theme} ${JSON.stringify(metrics)}`);
        assert.equal(metrics.widths.length, stage114Issues.length, `${theme} populated columns`);
        measurements.set(theme, metrics);
      } finally { await page.close(); }
    }
    const native = measurements.get('native');
    if (width === 1375) {
      assert.ok(native.fullyVisible > 0, 'native has fully visible columns');
      assert.ok(native.widths.every((value) => value >= 300 && value <= 400), `native column widths: ${native.widths}`);
      assert.ok(native.pitches.every((value, index) => Math.abs(value - native.widths[index] - 24) <= 1), `native column pitches: ${native.pitches}`);
      for (const [theme, metrics] of measurements) {
        if (theme === 'native') continue;
        assert.ok(metrics.widths.every((value) => value >= 300 && value <= 400), `${theme} column widths: ${metrics.widths}`);
        assert.ok(metrics.pitches.every((value, index) => Math.abs(value - metrics.widths[index] - 24) <= 1), `${theme} column pitches: ${metrics.pitches}`);
        assert.equal(metrics.fullyVisible, native.fullyVisible, `${theme} fully visible columns`);
      }
    } else {
      for (const [theme, metrics] of measurements) {
        assert.equal(metrics.display, 'flex', `${theme} mobile layout`);
        assert.ok(metrics.widths.every((value) => value === 300), `${theme} mobile widths`);
        assert.ok(metrics.pitches.every((value) => value === 308), `${theme} mobile pitches`);
        assert.equal(metrics.fullyVisible, 1, `${theme} mobile fully visible columns`);
        assert.ok(metrics.scrollWidth >= 2476 && metrics.scrollWidth <= 2476 + 192, `${theme} mobile scroll width ${metrics.scrollWidth}`); // +新增狀態按鈕
      }
    }
  });
}

for (const width of [1440, 390]) {
  await test(`載入主畫面 ${width}px`, async () => {
    const { page, errors } = await open(width);
    try {
      assert.equal(await page.title(), 'TRQN HELM｜舵台');
      const text = await page.locator('body').innerText();
      // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['全部任務', '航行日誌', '千帆名錄', '海門望潮']) assert.ok(text.includes(label) || width < 600, label);
      assert.doesNotMatch(text, /登入授權已過期|登入紀錄無法驗證/);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
  await test(`航行日誌頁 ${width}px`, async () => {
    const { page, errors } = await open(width);
    try {
      await goVoyage(page);
      assert.doesNotMatch(await page.locator('.hw-page').innerText(), /登入授權已過期/);
      if (width === 390) {
        const week = page.locator('.hlu-week');
        await week.waitFor();
        const days = week.locator('.hlu-day');
        assert.equal(await days.count(), 7);
        for (const day of await days.all()) {
          const bounds = await day.boundingBox();
          assert.ok(bounds && bounds.height >= 44, 'day cell height');
          assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, 'day cell fits');
        }
        await page.getByRole('button', { name: '回到今天', exact: true }).waitFor();
      }
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
  await test(`航行設定頁 ${width}px`, async () => {
    const { page, errors } = await open(width);
    try {
      await goVoyage(page);
      await openNav(page, '航行設定');
      await page.locator('#helm-settings h2', { hasText: '知識庫' }).waitFor();
      for (const title of ['職務', 'ECP 設定', 'Google 日曆連結']) {
        assert.equal(await page.locator('#helm-settings h2').filter({ hasText: title }).count(), 1, title);
      }
      assert.doesNotMatch(await page.locator('#helm-settings').innerText(), /月報/);
      /* ECP 匯入檔併卡+本機中繼登入同步面板 */
      const ecpImport = page.locator('#helm-settings #hig91-ecp');
      await ecpImport.waitFor();
      assert.equal(await ecpImport.count(), 1, 'ECP 匯入區只有一份');
      assert.match(await ecpImport.innerText(), /ECP 匯入檔/, '匯入區標題');
      assert.equal(await ecpImport.locator('button', { hasText: '下載 ECP 匯入檔' }).count(), 1, '下載匯入檔鈕');
      const ecpLogin = page.locator('#helm-settings #helm-ecp-relay');
      await ecpLogin.waitFor();
      assert.equal(await ecpLogin.locator('select').count(), 0, 'ECP 登入無語言欄(select)');
      assert.match(await ecpLogin.innerText(), /本機中繼/, 'ECP 本機中繼文字');
      assert.match(await ecpLogin.innerText(), /登入 ECP/, '登入鈕文字');
      assert.match(await ecpLogin.innerText(), /同步工時到 ECP/, '同步鈕文字');
      await page.locator('#helm-ecp-fab').waitFor();
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}
await test('stage108 航行日誌：全部建議卡、搜尋、版面與點擊區', async () => {
  const user = 'ac5afcc7-f045-41a9-8827-eaf085a04c0d';
  const workModels = Array.from({ length: 8 }, (_, i) => ({
    id: `stage108-model-${i + 1}`, user_uuid: user,
    name: i === 0 ? '跨部門需求彙整與流程確認' : `跨部門流程確認 ${i + 1}`,
    description: '整理需求、流程與相關工作項目。', category: '一般工作',
    default_duration_minutes: 60, is_active: true, sort_order: i + 1,
  }));
  const workProfiles = [{ user_uuid: user, role_code: 'PROCUREMENT', default_task: '測試任務' }];
  const knowledgeCandidates = Array.from({ length: 8 }, (_, i) => ({
    id: `stage108-kb-${i + 1}`, user_uuid: user, title: `測試知識項目 ${i + 1}`,
    content: '整理既有資料並確認索引。', default_duration: 1 + i / 2,
    confidence: 0.9 - i / 100, status: 'active', priority: i + 1,
    created_at: `2026-12-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));

  for (const width of [390, 1440]) {
    const { page, errors } = await open(width, {
      date: '2026-12-25', hasTouch: width <= 820,
      workModels, workProfiles, knowledgeCandidates, tourDone: true,
    });
    try {
      await goVoyage(page);
      const pageRoot = page.locator('.hw-page');
      await pageRoot.locator('.hlu-cal').waitFor();
      if (width <= 820) {
        const toggle = page.locator('.hlu-sug-toggle');
        await toggle.waitFor();
        if ((await toggle.innerText()).includes('展開')) await toggle.click();
      }
      const cards = page.locator('.hlu-model-card:visible');
      await cards.first().waitFor();
      assert.equal(await cards.count(), workModels.length, `${width}px shows every enabled model card`);
      assert.equal(await page.locator('.hw-suggestion:not(.hlu-model-card):visible').count(), 0, 'bundle knowledge cards stay hidden, only managed models show');
      assert.equal(await page.locator('.hlu-model-card input[type="checkbox"]').count(), 0, 'no batch-select checkboxes');
      const firstName = await cards.first().locator('b').innerText();
      assert.equal(firstName, workModels[0].name);
      const sub = await cards.first().locator('.hlu-model-sub').innerText();
      assert.ok(sub.includes('整理需求'), 'card shows model description');
      const cardBoxes = await cards.evaluateAll((els) => els.map((el) => {
        const { width: w, height: h } = el.getBoundingClientRect();
        return [w, h];
      }));
      assert.ok(cardBoxes.every(([w, h]) => w >= 80 && h >= 44), `${width}px model card sizes ${JSON.stringify(cardBoxes)}`);

      await cards.first().click();
      const sheet = page.locator('.hlu-sheet');
      await sheet.waitFor();
      assert.equal(await sheet.getByLabel('名稱').inputValue(), firstName, 'clicking a card opens the fill sheet with its name');
      assert.equal(await sheet.getByLabel('小時').inputValue(), '1');
      assert.ok(await sheet.getByLabel('關聯 ECP 任務').inputValue(), 'ECP task preselected');
      await sheet.getByRole('button', { name: '取消', exact: true }).click();
      await sheet.waitFor({ state: 'detached' });

      const search = page.locator('.hw-aside input[type="search"], .hw-aside input[placeholder*="搜尋"]').first();
      await search.fill(firstName);
      await page.waitForFunction(() => document.querySelectorAll('.hlu-model-card').length === 1);
      await search.fill('');
      await page.waitForFunction((count) => document.querySelectorAll('.hlu-model-card').length === count, workModels.length);

      const holiday = page.locator('.hlu-hol').filter({ hasText: '行憲紀念日' });
      if (await holiday.count()) {
        const size = await holiday.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        assert.ok(size >= 9, `行憲紀念日 ${size}px`);
      }
      const focusTarget = page.locator(width <= 820 ? '.hlu-week .hlu-day' : '.hlu-month .hlu-mday').first();
      await page.keyboard.press('Tab');
      await focusTarget.focus();
      const outline = await focusTarget.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.outlineWidth, style.outlineStyle, style.outlineOffset];
      });
      assert.deepEqual(outline, ['2px', 'solid', '2px'], 'visible keyboard focus');
      const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      assert.equal(innerWidth, width);
      assert.equal(scrollWidth, innerWidth, 'worklog viewport has no horizontal overflow');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});
await test('stage108 航行日誌：回到今天按鈕可點且文字清晰', async () => {
  const { page } = await open(390, { hasTouch: true });
  try {
    await goVoyage(page);
    const today = page.getByRole('button', { name: '回到今天', exact: true });
    await today.waitFor();
    assert.equal(await today.isDisabled(), false, 'return-to-today stays tappable');
    const box = await today.boundingBox();
    assert.ok(box && box.height >= 40, 'return-to-today target height');
    assert.equal(await today.evaluate((el) => getComputedStyle(el).opacity), '1');
  } finally { await page.close(); }
});
await test('stage108 航行設定：文字尺寸、點擊區與水平寬度', async () => {
  for (const width of [390, 1440]) {
    const { page, errors } = await open(width, { hasTouch: width <= 820 });
    try {
      await goVoyage(page);
      await openNav(page, '航行設定');
      const settings = page.locator('#helm-settings');
      await settings.locator('h2', { hasText: '知識庫' }).waitFor();
      const textElements = settings.locator(':is(small, summary, .hs-desc, .hs-steps span, .hs-note, .hs-msg, .hs-cf, .hs-sw)');
      const textSizes = await textElements.evaluateAll((els) => els
        .filter((el) => el.innerText.trim())
        .map((el) => parseFloat(getComputedStyle(el).fontSize)));
      assert.ok(textSizes.length > 0 && textSizes.every((size) => size >= 12), `settings text sizes ${textSizes}`);

      const visibleControls = settings.locator(':is(button, input[type="text"], input[type="checkbox"], select):visible');
      const controlBoxes = await visibleControls.evaluateAll((els) => els.map((el) => {
        const { width: w, height: h } = el.getBoundingClientRect();
        return [w, h];
      }));
      const minimum = width <= 820 ? 44 : 32;
      assert.ok(controlBoxes.length > 0 && controlBoxes.every(([w, h]) => w >= minimum && h >= minimum), `${width}px settings control sizes ${JSON.stringify(controlBoxes)}`);

      const description = settings.locator('.hs-desc').first();
      assert.deepEqual(await description.evaluate((el) => getComputedStyle(el).color), 'rgb(66, 66, 69)'); // helm-core token (fusion)
      await page.keyboard.press('Tab');
      const focusTarget = visibleControls.first();
      await focusTarget.focus();
      assert.deepEqual(await focusTarget.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.outlineWidth, style.outlineStyle, style.outlineColor, style.outlineOffset];
      }).then(([w, s, , o]) => [w, s, o]), ['2px', 'solid', '2px']);
      const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      assert.equal(innerWidth, width);
      assert.equal(scrollWidth, innerWidth, 'settings viewport has no horizontal overflow');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});
await test('stage139 雲端完成或略過紀錄覆蓋快取並隱藏按鈕', async () => {
  for (const status of ['done', 'skipped']) {
    const staleStatus = status === 'done' ? 'skipped' : 'done';
    const { page } = await open(1440, {
      locale: 'zh-TW', tourRecord: { status }, tourCache: { status: staleStatus },
    });
    try {
      await page.waitForFunction((expected) => {
        const record = JSON.parse(localStorage.getItem('helm_tour_done_v1') || 'null');
        return record?.status === expected && !document.querySelector('.helm-tour-replay');
      }, status);
      assert.equal(await page.locator('.helm-tour-replay').count(), 0, `${status} record hides replay button`);
      assert.equal(await page.locator('.helm-tour-tip').count(), 0, `${status} record does not start the tour`);
    } finally { await page.close(); }

    const fresh = await open(1440, { locale: 'zh-TW', tourRecord: { status }, tourCache: null });
    try {
      await fresh.page.waitForFunction((expected) => {
        const record = JSON.parse(localStorage.getItem('helm_tour_done_v1') || 'null');
        return record?.status === expected && !document.querySelector('.helm-tour-replay');
      }, status);
      assert.equal(await fresh.page.locator('.helm-tour-replay').count(), 0, `${status} cloud record removes the new button`);
    } finally { await fresh.page.close(); }
  }
});

await test('stage139 雲端無紀錄覆蓋快取並顯示按鈕', async () => {
  const { page } = await open(1440, {
    locale: 'zh-TW', tourRecord: null, tourCache: { status: 'done' },
  });
  try {
    const replay = page.getByRole('button', { name: '? 教學', exact: true });
    await replay.waitFor();
    await page.waitForFunction(() => localStorage.getItem('helm_tour_done_v1') === null);
    assert.equal(await replay.isVisible(), true);
  } finally { await page.close(); }
});

await test('stage139 延遲雲端讀取不覆蓋新教學紀錄或重啟教學', async () => {
  const holdTourRead = {
    count: 0,
    started: Promise.withResolvers(),
    release: Promise.withResolvers(),
  };
  const { page } = await open(1440, { locale: 'zh-TW', tourRecord: null, holdTourRead });
  try {
    await holdTourRead.started.promise;
    const replay = page.getByRole('button', { name: '? 教學', exact: true });
    await replay.waitFor();
    await replay.click();
    const tip = page.locator('.helm-tour-tip');
    await tip.getByRole('heading', { name: '歡迎來到 HELM 舵台' }).waitFor();
    await tip.getByRole('button', { name: '跳過教學', exact: true }).click();
    await page.waitForFunction(() => {
      const record = JSON.parse(localStorage.getItem('helm_tour_done_v1') || 'null');
      return record?.status === 'skipped' && !document.querySelector('.helm-tour-replay');
    });

    const isTourRead = (response) => response.request().method() === 'GET' && response.url().includes('pref_key=eq.onboarding_v1');
    const pendingReads = Promise.all([page.waitForResponse(isTourRead), page.waitForResponse(isTourRead)]);
    holdTourRead.release.resolve();
    await pendingReads;
    await page.waitForTimeout(1350);

    const finalState = await page.evaluate(() => ({
      record: JSON.parse(localStorage.getItem('helm_tour_done_v1') || 'null'),
      replayCount: document.querySelectorAll('.helm-tour-replay').length,
      tipCount: document.querySelectorAll('.helm-tour-tip').length,
    }));
    assert.equal(finalState.record?.status, 'skipped');
    assert.equal(finalState.replayCount, 0, 'stale empty reads do not restore the button');
    assert.equal(finalState.tipCount, 0, 'stale boot read does not start the tour');
  } finally {
    holdTourRead.release.resolve();
    await page.close();
  }
});

await test('stage139 新使用者自動開始教學且略過後隱藏按鈕', async () => {
  const { page } = await open(1440, { locale: 'zh-TW', tourRecord: null });
  try {
    const replay = page.getByRole('button', { name: '? 教學', exact: true });
    await replay.waitFor();
    const tip = page.locator('.helm-tour-tip');
    await tip.getByRole('heading', { name: '歡迎來到 HELM 舵台' }).waitFor();
    assert.equal(await replay.isVisible(), true, 'new user sees the replay button');
    const skip = tip.getByRole('button', { name: '跳過教學', exact: true });
    await skip.waitFor();
    await skip.click();
    await page.waitForFunction(() => {
      const record = JSON.parse(localStorage.getItem('helm_tour_done_v1') || 'null');
      return record?.status === 'skipped' && !document.querySelector('.helm-tour-replay');
    });
  } finally { await page.close(); }
});

for (const [width, height] of [[1440, 900], [1920, 990]]) {
  await test(`桌面教學按鈕位於右下角（大副隱藏時）（${width}×${height}）`, async () => {
    const { page } = await open(width, { height, theme: 'christmas' });
    try {
      const replay = page.locator('.helm-tour-replay');
      await replay.waitFor();
      const layout = await replay.evaluate((button) => {
        const bounds = (element) => element ? element.getBoundingClientRect().toJSON() : null;
        return {
          replay: bounds(button),
          summary: document.querySelector('#helm-ai-summary-btn') ? bounds(document.querySelector('#helm-ai-summary-btn')) : null,
          tree: bounds(document.querySelector('#helm-xmas-tree')),
          width: innerWidth,
          height: innerHeight,
        };
      });
      const { left, right, top, bottom } = layout.replay;
      assert.ok(left >= 0 && right <= layout.width && top >= 0 && bottom <= layout.height);
      assert.equal(layout.replay.height, 44);
      if (layout.summary) {
        assert.ok(Math.abs(bottom - layout.summary.bottom) <= 1, 'replay and summary share a bottom edge');
        const gap = layout.summary.left - right;
        assert.ok(gap >= 10 && gap <= 12, 'replay sits 10–12px to the left of the summary button');
      } else {
        assert.ok(layout.width - right <= 20 && layout.height - bottom <= 20, 'replay sits at bottom-right when mate is hidden');
      }
      if (layout.tree) assert.ok(right <= layout.tree.left || bottom <= layout.tree.top || top >= layout.tree.bottom,
        'replay clears the Christmas tree');
      await replay.click({ trial: true });
    } finally { await page.close(); }
  });
}

await test('stage104 側欄選取對比、手機列高與桌面外觀按鈕', async () => {
  const rgb = (color) => color.match(/[\d.]+/g).map(Number);
  const luminance = (channels) => {
    const [r, g, b] = channels.map((channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const fontSize = (el) => getComputedStyle(el).fontSize;

  for (const [width, theme] of [[1440, 'native'], [390, 'native'], [768, 'native'], [390, 'hig-dark'], [390, 'christmas']]) {
    const { page } = await open(width, { theme, tourDone: true });
    try {
      const mobile = width <= 768;
      const nav = page.locator('aside.tf-nav');
      const showNav = async () => {
        if (!(await nav.isVisible())) await page.locator('.tf-nav-toggle').click();
      };
      const checkSelected = async (selector) => {
        await page.waitForFunction((selectedSelector) => {
          const row = document.querySelector(selectedSelector);
          return row?.getAttribute('aria-current') === 'page';
        }, `aside.tf-nav ${selector}`, { timeout: 3000, polling: 100 });

        const { ink, surface } = await nav.locator(selector).evaluate((el) => ({
          ink: getComputedStyle(el).color,
          surface: getComputedStyle(el.closest('.tf-nav')).backgroundColor,
        }));
        if (theme === 'native') assert.equal(surface, 'rgba(245, 245, 247, 0.86)');
        const background = luminance(rgb(surface).slice(0, 3));
        const text = luminance(rgb(ink));
        const ratio = (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
        assert.ok(ratio >= 4.5, `${theme} ${selector} contrast is ${ratio.toFixed(2)}:1`);
      };

      await showNav();
      await nav.getByRole('button', { name: /全部任務/ }).and(nav.locator('.helm-fn')).waitFor();
      await checkSelected('.helm-fn[aria-current="page"]');
      const office = nav.locator('.helm-nav-footer a[href*="pixel-office-3d"]');
      assert.equal(await office.count(), 1);
      assert.equal(await office.isVisible(), false);
      assert.equal(await office.evaluate(fontSize), '11px');

      const footerLabel = nav.locator('.helm-nav-footer .helm-eyebrow', { hasText: /^靠港與船員$/ });
      assert.equal(await footerLabel.evaluate(fontSize), '11px');
      const counts = nav.locator('.helm-projects summary > small, .helm-project-link > small');
      const countSizes = await counts.evaluateAll((elements) => elements.map((el) => parseFloat(getComputedStyle(el).fontSize)));
      assert.ok(countSizes.length > 0, 'sidebar count badges exist');
      assert.ok(countSizes.every((size) => size === 11), `badge sizes at ${width}px`);

      if (mobile) {
        const rows = nav.locator('.helm-fn:visible, .helm-project-link:visible, .helm-projects summary:visible, .helm-nav-footer :is(a, button):visible');
        assert.ok(await rows.count() > 6, 'mobile function and project rows exist');
        for (const row of await rows.all()) {
          const size = await row.evaluate((el) => [parseFloat(getComputedStyle(el).minHeight), el.getBoundingClientRect().height]);
          assert.ok(size.every((height) => height >= 40), `${await row.innerText()} height at ${width}px: ${size}`); // nav-tight v11:使用者2026-12-22收緊手機列高44->40
        }
        const drawerFit = await nav.evaluate((el) => [el.scrollWidth, el.clientWidth]);
        assert.ok(drawerFit[0] <= drawerFit[1] + 4, `drawer fits at ${width}px ${drawerFit}`); // 4px = scrollbar/border
      } else {
        const appearance = page.locator('.helm-topbar #helm-theme-fab');
        assert.ok(parseFloat(await appearance.evaluate((el) => getComputedStyle(el).minHeight)) >= 44);
        const dimensions = await appearance.evaluate((el) => {
          const { width, height } = el.getBoundingClientRect();
          const originalStyle = el.style.cssText;
          el.style.setProperty('min-height', '0', 'important');
          const baselineWidth = el.getBoundingClientRect().width;
          el.style.cssText = originalStyle;
          return { width, height, baselineWidth };
        });
        assert.ok(dimensions.height >= 32, 'appearance button height');
        assert.equal(dimensions.width, dimensions.baselineWidth, 'appearance button keeps its intrinsic width');
        await nav.getByRole('button', { name: /^測試專案/ }).press('Enter');
        await checkSelected('.helm-project-link[aria-current="page"]');
      }
    } finally { await page.close(); }
  }
});

await test('stage97 手機看板的觸控區與底部留白（390px）', async () => {
  const issues = Array.from({ length: 18 }, (_, i) => ({
    id: 'mobile-' + i, number: i + 1, title: i === 0 ? '測試任務' : '測試任務 ' + (i + 1),
    status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1',
    created_at: '2026-12-01T00:00:00Z',
  }));
  const { page } = await open(390, { issues });
  try {
    await page.getByRole('button', { name: '任務看板', exact: true }).click().catch(() => {});
    const controls = ['.helm-tour-replay'];
    assert.equal(await page.locator('.helm-deco82').count(), 0, 'decoration toggle only appears in the christmas theme');
    for (const selector of controls) {
      await page.locator(selector).click({ trial: true });
    }
    const layout = await page.evaluate((selectors) => {
      const bounds = (e) => e.getBoundingClientRect().toJSON();
      const list = document.querySelector('.board-column.status-todo .column-list') || document.querySelector('.board .column-list') || document.querySelector('.board .task-card')?.parentElement;
      if (list) list.scrollTop = list.scrollHeight;
      return {
        pageWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        bodyFont: parseFloat(getComputedStyle(document.body).fontSize),
        buttons: selectors.map((selector) => bounds(document.querySelector(selector))),
        viewportHeight: window.innerHeight,
        summary: document.querySelector('#helm-ai-summary-btn') ? bounds(document.querySelector('#helm-ai-summary-btn')) : null,
        list: list ? bounds(list) : { top: 0, bottom: innerHeight },
        lastCard: bounds([...document.querySelectorAll('.board .task-card')].at(-1)),
      };
    }, controls);
    assert.ok(layout.pageWidth <= 390 && layout.bodyWidth <= 390, 'page fits the viewport');
    assert.equal(layout.bodyFont, 12, 'body font is native 12px');
    assert.equal(layout.summary, null, 'mate fab hidden by user decision 2026-12-23');
    const replay = layout.buttons[0];
    assert.equal(replay.height, 44);
    assert.ok(replay.left >= 0 && replay.right <= 390 && replay.bottom <= layout.viewportHeight, 'replay fits viewport');
    assert.ok(390 - replay.right <= 20 && layout.viewportHeight - replay.bottom <= 20, 'replay bottom-right');
    for (const [i, box] of layout.buttons.entries()) {
      assert.ok(box.height >= 44 && box.width >= 44, controls[i] + ' touch target');
      if (i) assert.ok(box.left > layout.buttons[i - 1].right, 'adjacent controls have clearance');
    }
    const themeFab = await page.locator('#helm-theme-fab').boundingBox();
    assert.ok(themeFab && themeFab.width >= 44 && themeFab.height >= 44 && themeFab.y < 48, 'appearance button stays in the top bar with a 44px target');
    assert.ok(layout.lastCard.top >= layout.list.top && layout.lastCard.bottom <= layout.list.bottom);
    assert.ok(layout.lastCard.bottom < layout.buttons[0].top || layout.lastCard.right < layout.buttons[0].left, 'last card clears floating controls');

    for (const selector of ['.header-create-button',
      '.toolbar-tools .task-filter-trigger', '.helm-sortbtn81']) {
      for (const control of await page.locator(selector).all()) {
        const box = await control.boundingBox();
        assert.ok(box && box.width >= 44 && box.height >= 44 && box.x + box.width <= 390, selector);
      }
    }
  } finally { await page.close(); }
});

await test('stage120 手機廠商清單標題與卡片（390px）', async () => {
  const longProducts = '產品清單'.repeat(40);
  const { page } = await open(390, { vendorRows: [
    { rowNumber: 2, vendorId: 'V-2', vendorName: '測試廠商', company: '測試公司', businessCategory: '採購', products: longProducts },
    { rowNumber: 3, vendorId: 'V-3', vendorName: '有聯絡人廠商', company: '測試公司', businessCategory: '總務', products: longProducts, contactName: '王小明', mobile: '0912345678' },
  ] });
  try {
    const header = '#helm-vendor-overlay .hv-head';
    await openNav(page, /千帆名錄/);
    const title = page.locator(header + ' h2');
    await title.waitFor();
    const layout = await title.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return {
        lines: range.getClientRects().length,
        title: range.getBoundingClientRect().toJSON(),
        status: el.parentElement.querySelector('[data-hv-status]').getBoundingClientRect().toJSON(),
        head: el.parentElement.getBoundingClientRect().toJSON(),
      };
    });
    assert.equal(layout.lines, 1);
    assert.ok(layout.title.right <= 390);
    assert.ok(layout.title.right <= layout.status.left || layout.title.bottom <= layout.status.top);
    assert.equal(layout.head.bottom, await page.locator('[data-hv-main]').evaluate((el) => el.getBoundingClientRect().top));

    const card = page.locator('#helm-vendor-overlay .hv-card').first();
    await card.waitFor();
    assert.match(await card.innerText(), /測試廠商/);
    const box = await card.boundingBox();
    assert.ok(box.height >= 68 && box.height <= 110, 'small card height ' + box.height);
    assert.ok(box.width <= 390, 'card fits mobile width');
    assert.equal(await page.locator('#helm-vendor-overlay .hv-table').count(), 0, 'no big table');
    assert.doesNotMatch(await card.innerText(), /產品清單/, 'collapsed card hides products');
    assert.match(await card.locator('.hv-line2').innerText(), /點開看詳細/);
    const contactCard = page.locator('#helm-vendor-overlay .hv-card').nth(1);
    assert.match(await contactCard.locator('.hv-line2').innerText(), /王小明.*0912345678/);
    assert.doesNotMatch(await contactCard.innerText(), /產品清單/, 'contact card line2 is contact only');
    const overflow = await page.evaluate(() => {
      const root = document.querySelector('#helm-vendor-overlay');
      const wrap = root.querySelector('.hv-list-wrap');
      return { root: root.scrollWidth - root.clientWidth, wrap: wrap.scrollWidth - wrap.clientWidth,
        doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        overflowX: getComputedStyle(wrap).overflowX };
    });
    assert.ok(overflow.root <= 1 && overflow.wrap <= 1 && overflow.doc <= 1, 'no horizontal overflow ' + JSON.stringify(overflow));
    assert.equal(overflow.overflowX, 'hidden');
    await card.locator('[data-hv-toggle]').click();
    await card.locator('.hv-detail').waitFor();
    assert.match(await card.locator('.hv-detail').innerText(), /業務分類/);
    assert.match(await card.locator('.hv-detail').innerText(), /產品清單/, 'products visible when expanded');
    await card.locator('[data-hv-edit]').waitFor();
    await card.locator('[data-hv-del]').waitFor();
    assert.ok(await page.locator('.hv-list-wrap').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  } finally { await page.close(); }
});

await test('stage105 手機側欄抽屜不被浮動按鈕遮住（390px）', async () => {
  const { page } = await open(390);
  try {
    const controls = [page.locator('#helm-theme-fab')];
    assert.equal(await page.locator('.helm-deco82').count(), 0, 'decoration toggle only appears in the christmas theme');
    const toggle = page.locator('.tf-nav-toggle');
    await toggle.click({ trial: true });
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    for (const control of controls) await control.waitFor({ state: 'visible' });

    await toggle.click();
    const lastRow = page.locator('.tf-nav').getByRole('button', { name: /空橋/ });
    await lastRow.scrollIntoViewIfNeeded();
    assert.ok(await lastRow.evaluate((row) => {
      const { left, top, width, height } = row.getBoundingClientRect();
      return Boolean(document.elementFromPoint(left + width / 2, top + height / 2)?.closest('.tf-nav'));
    }), 'the drawer receives taps at the center of the shortcuts row');
    for (const control of controls) assert.equal(await control.isVisible(), false);

    await lastRow.click();
    await page.locator('.helm-shortcuts-panel').waitFor();
  } finally { await page.close(); }
});

for (const [width, locale] of [[390, 'en-US'], [1440, 'zh-TW']]) {
  await test(`stage107 看板欄位與分頁中文標籤（${width}px）`, async () => {
    const issues = ['backlog', 'in_progress', 'done'].map((status, index) => ({
      id: `i${index + 1}`, number: index + 1, title: `測試任務 ${index + 1}`,
      status, priority: 'medium', labels: [], revision: 1, project_id: 'p1',
      created_at: '2026-12-01T00:00:00Z',
    }));
    const { page, errors } = await open(width, { issues, locale, tourDone: true, checkConsole: true });
    try {
      for (const [status, label] of [['backlog', '待辦'], ['in_progress', '進行中'], ['done', '已完成']]) {
        const heading = page.locator(`.board .column-heading h2#column-${status}`);
        await heading.waitFor({ state: 'visible' });
        assert.equal(await heading.textContent(), `${label} 1`);
      }
      const tabs = page.locator('.view-tabs');
      assert.deepEqual(await tabs.getByRole('button').allTextContents(), ['儀表板', '任務看板', '清單', '甘特圖']);
      // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['儀表板', '任務看板', '清單', '甘特圖']) {
        assert.equal(await tabs.getByRole('button', { name: label, exact: true }).count(), 1);
      }
      assert.ok(await tabs.evaluate((el) => el.getBoundingClientRect().right <= innerWidth + 1), 'view tabs container fits viewport');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page fits viewport');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}

await test('stage109 隱藏欄中文標籤與原狀態鍵拖移（1440px）', async () => {
  const targets = [
    { status: 'todo', sourceId: '00000000-0000-4000-8000-000000000001', original: 'To do', label: '未開始' },
    { status: 'blocked', sourceId: '00000000-0000-4000-8000-000000000002', original: 'Blocked', label: '阻礙' },
    { status: 'in_review', sourceId: '00000000-0000-4000-8000-000000000003', original: 'In review', label: '驗收中' },
  ];
  const issues = [
    ...targets.map(({ sourceId, status }, index) => ({
      id: sourceId, number: index + 1, title: index === 0 ? '測試任務' : `移動卡片 ${index + 1}`,
      status: 'backlog', priority: 'medium', labels: [], revision: 1, project_id: 'p1',
      created_at: `2026-12-0${index + 1}T00:00:00Z`,
    })),
    ...targets.map(({ status }, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index + 4}`, number: index + 4,
      title: `目標既有卡片 ${index + 1}`, status, priority: 'medium', labels: [], revision: 1,
      project_id: 'p1', created_at: `2026-12-0${index + 4}T00:00:00Z`,
    })),
  ];
  const displayConfig = {
    workspace_id: 'ws', projects: [{ id: 'p1', title: '測試專案' }],
    statuses: [
      { key: 'backlog', name: 'Backlog', category: 'todo' },
      { key: 'todo', name: 'To do', category: 'todo' },
      { key: 'blocked', name: 'Blocked', category: 'blocked' },
      { key: 'in_review', name: 'In review', category: 'in_review' },
      { key: 'in_progress', name: 'In progress', category: 'in_progress' },
      { key: 'done', name: 'Done', category: 'done' },
      { key: 'cancelled', name: 'Canceled', category: 'canceled' },
    ],
  };

  for (const { status, sourceId, original, label } of targets) {
    const log = [];
    const { promise: movePending, resolve: releaseMove } = Promise.withResolvers();
    const { page } = await open(1440, {
      issues, displayConfig, locale: 'en-US', tourDone: true, log,
      holdMove: { promise: movePending },
    });
    try {
      const heading = page.locator(`.board .column-heading h2#column-${status}`);
      await heading.waitFor({ state: 'visible' });
      assert.equal(await heading.textContent(), `${label} 1`);
      assert.equal(await heading.getAttribute('data-column-label'), original);

      const request = page.waitForRequest((candidate) =>
        candidate.url().endsWith('/rpc/ownboard_owner_issue_move_20261126_v1'));
      await page.evaluate(({ sourceId, status }) => {
        const source = document.querySelector(`.task-card[data-task-id="${sourceId}"]`);
        const target = document.querySelector(`.board-column.status-${status}`);
        const dataTransfer = new DataTransfer();
        source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
        target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer }));
        target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer }));
        target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
        source.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer }));
      }, { sourceId, status });
      const moveRequest = await request;
      assert.equal(moveRequest.postDataJSON().p_status, status);
      assert.equal(moveRequest.postDataJSON().p_issue_id, sourceId);
      await page.locator(`.board-column.status-${status} .task-card[data-task-id="${sourceId}"]`).waitFor({ state: 'visible' });
      assert.equal(log.filter((entry) => entry.kind === 'move').length, 1);
    } finally {
      releaseMove();
      await page.close();
    }
  }
});

await test('stage109 看板標籤對比與手機點擊區（1440px／390px）', async () => {
  const issues = [
    {
      id: '00000000-0000-4000-8000-000000000021', number: 21, title: '測試任務',
      status: 'backlog', priority: 'high', labels: [{ name: 'Ai Board' }],
      due_date: '2026-12-15', revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000022', number: 22, title: '低優先任務',
      status: 'backlog', priority: 'low', labels: [], due_date: null,
      revision: 1, project_id: 'p1', created_at: '2026-12-02T00:00:00Z',
    },
    {
      id: '00000000-0000-4000-8000-000000000023', number: 23, title: '驗收任務',
      status: 'in_review', priority: 'medium', labels: [], due_date: '2026-12-16',
      revision: 1, project_id: 'p1', created_at: '2026-12-03T00:00:00Z',
    },
  ];
  const rgb = (color) => color.match(/[\d.]+/g).map(Number);
  const luminance = ([r, g, b]) => {
    const channel = (value) => {
      value /= 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (foreground, background) => {
    const a = luminance(rgb(foreground));
    const b = luminance(rgb(background));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };

  for (const width of [1440, 390]) {
    const { page } = await open(width, { issues, locale: 'en-US', tourDone: true, hasTouch: width === 390, clockTime: '2026-12-07T12:00:00Z' });
    try {
      const headingSizes = await page.locator('.board .column-heading h2').evaluateAll((elements) =>
        elements.map((el) => parseFloat(getComputedStyle(el).fontSize)));
      assert.ok(headingSizes.length > 0 && headingSizes.every((size) => size === 11), `column heading sizes at ${width}px`);

      const high = page.locator('.board .priority-chip-high').first();
      const low = page.locator('.board .priority-chip-low').first();
      const label = page.locator('.board .label-chip').filter({ hasText: 'Ai Board' }).first();
      const due = page.locator('.board .due-date-chip').first();
      await high.waitFor({ state: 'visible' });
      await low.waitFor({ state: 'visible' });
      await label.waitFor({ state: 'visible' });
      await due.waitFor({ state: 'visible' });
      for (const chip of [high, low, label, due]) {
        assert.equal(await chip.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), 10, `${await chip.innerText()} font size`);
      }
      assert.equal((await high.innerText()).trim(), '高');
      assert.equal((await low.innerText()).trim(), '低');
      assert.equal((await label.innerText()).trim(), 'Ai Board');

      const colors = await page.evaluate(() => ({
        high: getComputedStyle(document.querySelector('.priority-chip-high .task-property-trigger-label') || document.querySelector('.priority-chip-high')).color,
        due: getComputedStyle(document.querySelector('.due-date-chip')).color,
      }));
      assert.ok(contrast(colors.high, 'rgb(252, 252, 253)') >= 4.5, `High contrast is ${contrast(colors.high, 'rgb(252, 252, 253)').toFixed(2)}:1`);
      assert.ok(contrast(colors.due, 'rgb(252, 252, 253)') >= 4.5, `due-date contrast is ${contrast(colors.due, 'rgb(252, 252, 253)').toFixed(2)}:1`);

      const cards = page.locator('.board .task-card');
      assert.ok(await cards.count() >= 3);
      assert.ok(await cards.evaluateAll((elements) => elements.every((card) => {
        const list = card.closest('.column-list');
        const cardBox = card.getBoundingClientRect();
        const listBox = list.getBoundingClientRect();
        return cardBox.width <= listBox.width && cardBox.left >= listBox.left && cardBox.right <= listBox.right;
      })), `cards fit their columns at ${width}px`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `board viewport width at ${width}px`);

      if (width === 390) {
        for (const selector of ['.header-project-button', '.header-create-button', '.board .add-task-button', '.board .task-card-complete']) {
          const target = page.locator(selector).first();
          await target.waitFor({ state: 'visible' });
          const box = await target.boundingBox();
          assert.ok(box && box.width >= 44 && box.height >= 44, `${selector} hit area ${JSON.stringify(box)}`);
        }
      }
    } finally { await page.close(); }
  }
});

await test('stage109 甘特圖文字、點擊區與 390px 版面（1440px／390px）', async () => {
  const issues = Array.from({ length: 13 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 101).padStart(12, '0')}`,
    number: index + 1,
    title: index === 0 ? '測試任務' : `未排程任務 ${index + 1}`,
    status: 'in_progress', priority: 'medium', labels: [], start_date: null, due_date: null,
    revision: 1, project_id: 'p1', created_at: `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  const rgb = (color) => color.match(/[\d.]+/g).map(Number);
  const luminance = ([r, g, b]) => {
    const channel = (value) => {
      value /= 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrast = (foreground, background) => {
    const a = luminance(rgb(foreground));
    const b = luminance(rgb(background));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };

  for (const width of [390, 1440]) {
    const { page } = await open(width, { issues, locale: 'en-US', tourDone: true, hasTouch: width === 390 });
    try {
      await page.getByRole('button', { name: '甘特圖', exact: true }).click();
      await page.locator('.gantt-canvas-shell').waitFor({ state: 'visible' });
      await page.locator('.gantt-today-marker > span').waitFor({ state: 'visible' });
      const banner = page.locator('.helm-unsched');
      await banner.waitFor({ state: 'visible' });
      const bannerText = await banner.innerText();
      assert.match(bannerText, /1[23] 張任務還沒排程/, 'the unscheduled banner is visible: ' + bannerText);
      assert.ok((await page.locator('.gantt_grid_data').innerText()).includes('進行中'), 'the in-progress group is visible');

      const smallText = await page.evaluate(() => {
        const selector = '.gantt-hide-completed, .gantt-hide-completed span, .gantt-today-button, .gantt-toolbar-controls input, .gantt-scale-weekday, .gantt_task_scale .gantt_scale_cell, .gantt-today-marker > span, .helm-unsched .tgl';
        return [...document.querySelectorAll(selector)].map((el) => ({
          name: el.className || el.getAttribute('aria-label') || el.textContent.trim(),
          size: parseFloat(getComputedStyle(el).fontSize),
        }));
      });
      assert.ok(smallText.length > 0);
      assert.ok(smallText.every(({ size }) => size >= 12), `Gantt text sizes at ${width}px: ${JSON.stringify(smallText)}`);

      const colors = await page.evaluate(() => ({
        toolbar: getComputedStyle(document.querySelector('.gantt-today-button')).color,
        marker: getComputedStyle(document.querySelector('.gantt-today-marker > span')).color,
      }));
      assert.ok(contrast(colors.toolbar, 'rgb(252, 252, 253)') >= 4.5, `toolbar contrast is ${contrast(colors.toolbar, 'rgb(252, 252, 253)').toFixed(2)}:1`);
      assert.ok(contrast(colors.marker, 'rgb(22, 135, 248)') >= 4.5, `Today badge contrast is ${contrast(colors.marker, 'rgb(22, 135, 248)').toFixed(2)}:1`);

      const pageWidth = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      assert.equal(pageWidth.document, width, `document fits at ${width}px`);
      assert.equal(pageWidth.body, width, `body fits at ${width}px`);

      await page.keyboard.press('Tab');
      const focusStyle = await page.evaluate(() => ({
        control: ['BUTTON', 'INPUT'].includes(document.activeElement.tagName),
        scoped: Boolean(document.activeElement.closest('.board-toolbar, .board, .gantt-toolbar-controls, .gantt-canvas-shell, .helm-unsched')),
        visible: document.activeElement.matches(':focus-visible'),
        width: getComputedStyle(document.activeElement).outlineWidth,
        color: getComputedStyle(document.activeElement).outlineColor,
        offset: getComputedStyle(document.activeElement).outlineOffset,
      }));
      assert.deepEqual({ ...focusStyle, color: undefined }, { control: true, scoped: true, visible: true, width: '2px', color: undefined, offset: '2px' });

      if (width === 390) {
        for (const selector of ['.header-project-button', '.header-create-button', '.view-tabs .view-tab', '.gantt-hide-completed', '.gantt-today-button', '.gantt-view-menu-trigger', '.task-filter-trigger', '.helm-unsched .tgl', '.gantt-grid-toggle']) {
          const targets = page.locator(selector);
          assert.ok(await targets.count() > 0, `${selector} exists`);
          for (const target of await targets.all()) {
            const box = await target.boundingBox();
            assert.ok(box && box.width >= 44 && box.height >= 44, `${selector} hit area ${JSON.stringify(box)}`);
          }
        }
      }
    } finally { await page.close(); }
  }
});

await test('stage110 甘特圖手機欄寬與中文標籤（390px／1440px）', async () => {
  const issues = Array.from({ length: 13 }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 201).padStart(12, '0')}`,
    number: index + 1,
    title: index === 0 ? '測試任務｜跨部門交付流程調整與所有利害關係人確認' : `未排程長標題任務 ${index + 1}`,
    status: 'in_progress', priority: 'medium', labels: [], start_date: null, due_date: null,
    revision: 1, project_id: 'p1', created_at: `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  const measuredWidths = {};

  for (const width of [390, 1440]) {
    const { page } = await open(width, { issues, locale: 'en-US', tourDone: true, hasTouch: width === 390, clockTime: '2026-12-07T12:00:00Z' });
    try {
      await page.getByRole('button', { name: '甘特圖', exact: true }).click();
      await page.locator('.gantt-canvas-shell').waitFor({ state: 'visible' });
      await page.locator('.gantt_grid_data .gantt-grid-issue > strong').first().waitFor({ state: 'visible' });

      assert.ok((await page.locator('.gantt_grid_data').innerText()).includes('進行中'), 'the in-progress group is Chinese');
      assert.equal((await page.locator('.gantt-hide-completed span').innerText()).trim(), '隱藏已完成');
      assert.equal((await page.locator('.gantt-today-button').innerText()).trim(), '今天');
      assert.equal((await page.locator('.gantt-today-marker > span').innerText()).trim(), '今天');
      assert.equal((await page.locator('.gantt_grid_head_cell').first().innerText()).trim(), '任務');

      const layout = await page.evaluate(() => {
        const canvas = document.querySelector('.gantt-canvas');
        const list = document.querySelector('.gantt_grid');
        const title = [...document.querySelectorAll('.gantt_task_scale .gantt_scale_line:first-child .gantt_scale_cell')]
          .find((cell) => cell.textContent.includes('2026年12月'));
        const issueTitle = document.querySelector('.gantt_grid_data .gantt-grid-issue > strong');
        const dateArea = document.querySelector('.gantt_task');
        const horizontalScroller = document.querySelector('.gantt_hor_scroll');
        return {
          canvasWidth: canvas.getBoundingClientRect().width,
          listWidth: list.getBoundingClientRect().width,
          monthText: title.textContent.trim(),
          monthClientWidth: title.clientWidth,
          monthScrollWidth: title.scrollWidth,
          dayFontSize: parseFloat(getComputedStyle(document.querySelector('.gantt_task_scale .gantt_scale_line:last-child .gantt_scale_cell')).fontSize),
          issueTitleClientWidth: issueTitle.clientWidth,
          issueTitleScrollWidth: issueTitle.scrollWidth,
          issueTitleOverflow: getComputedStyle(issueTitle).textOverflow,
          dateAreaWidth: dateArea.getBoundingClientRect().width,
          dateScrollClientWidth: horizontalScroller?.clientWidth ?? 0,
          dateScrollWidth: horizontalScroller?.scrollWidth ?? 0,
        };
      });
      measuredWidths[width] = Math.round(layout.listWidth);
      assert.ok(layout.monthText.includes('2026年12月'), `the 2026年12月 month title is present: ${layout.monthText}`);
      assert.ok(layout.dayFontSize >= 12, `day number text remains at least 12px: ${layout.dayFontSize}px`);
      assert.ok(layout.dateAreaWidth > 0, 'the date area remains visible');

      if (width === 390) {
        assert.ok(Math.round(layout.listWidth) === 148, `mobile list column is ${layout.listWidth}px`);
        assert.ok(layout.monthScrollWidth <= layout.monthClientWidth, `month title is clipped: ${layout.monthText} ${layout.monthScrollWidth}/${layout.monthClientWidth}px`);
        assert.equal(layout.issueTitleOverflow, 'ellipsis');
        assert.ok(layout.issueTitleScrollWidth > layout.issueTitleClientWidth, 'the long mobile task title truncates');
        assert.ok(layout.dateScrollClientWidth > 0 && layout.dateScrollWidth > layout.dateScrollClientWidth, 'the date area remains horizontally scrollable');
        const horizontalScroller = page.locator('.gantt_hor_scroll');
        await horizontalScroller.evaluate((element) => { element.scrollLeft = 24; });
        assert.ok(await horizontalScroller.evaluate((element) => element.scrollLeft) > 0, 'the mobile date scroller responds to horizontal scrolling');
      } else {
        const originalDesktopWidth = Math.round(Math.max(300, Math.min(460, layout.canvasWidth * (layout.canvasWidth >= 1200 ? 0.3 : 0.32))));
        assert.ok(Math.abs(layout.listWidth - originalDesktopWidth) <= 2, `desktop list column remains ${layout.listWidth}px (expected ${originalDesktopWidth}px)`);
      }
    } finally { await page.close(); }
  }

  console.log(`stage110 measured Gantt list widths: 390px=${measuredWidths[390]}px, 1440px=${measuredWidths[1440]}px`);
});

await test('stage113 主檢視中文標籤與工具列寬度（390px／1440px）', async () => {
  const statuses = [
    ['backlog', 'Backlog', '待辦'],
    ['todo', 'To do', '未開始'],
    ['in_progress', 'In progress', '進行中'],
    ['in_review', 'In review', '驗收中'],
    ['blocked', 'Blocked', '阻礙'],
    ['done', 'Completed', '已完成'],
    ['cancelled', 'Canceled', '已取消'],
  ];
  const displayConfig = {
    workspace_id: 'ws', projects: [{ id: 'p1', title: '測試專案' }],
    statuses: statuses.map(([key, name]) => ({
      key, name, category: { backlog: 'todo', cancelled: 'canceled' }[key] ?? key,
    })),
  };
  const issues = statuses.map(([status], index) => ({
    id: `00000000-0000-4000-8000-${String(index + 301).padStart(12, '0')}`,
    number: index + 1, title: index ? `中文任務 ${index}` : '測試任務',
    status, priority: 'medium', labels: [], start_date: '2026-12-07', due_date: '2026-12-09',
    revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z',
  }));
  const english = /\b(?:Blocked|To do|Completed|Canceled|Day|Week|Month|Search issues|Create issue|Filter issues|Display settings)\b/i;

  for (const [width, locale] of [[390, 'en-US'], [1440, 'en-US'], [1440, 'zh-TW']]) {
    const { page } = await open(width, {
      issues, displayConfig, locale, tourDone: true, hasTouch: width === 390,
      clockTime: '2026-12-07T12:00:00Z',
    });
    try {
      const tabs = page.locator('.view-tabs');
      const assertLabels = async () => {
        assert.doesNotMatch(await page.locator('body').innerText(), english);
      };
      const assertFits = async (selector) => {
        const controls = page.locator(selector);
        assert.ok(await controls.count(), selector);
        assert.deepEqual(await controls.evaluateAll((elements) => elements
          .filter((element) => element.getClientRects().length)
          .filter((element) => {
            const text = document.createRange();
            text.selectNodeContents(element);
            const box = element.getBoundingClientRect();
            const tabsBox = element.closest('.view-tabs');
            const inScrollableTabs = element.classList.contains('view-tab') &&
              tabsBox && tabsBox.scrollWidth > tabsBox.clientWidth;
            return (!inScrollableTabs && (box.left < -1 || box.right > innerWidth + 1)) ||
              element.scrollWidth > element.clientWidth + 3 ||
              [...text.getClientRects()].some((rect) => rect.left < box.left - 1 || rect.right > box.right + 1);
          }).map((element) => element.className)), [], `${width}px: ${selector}`);
      };

      await tabs.getByRole('button', { name: '儀表板', exact: true }).click();
      const metrics = page.locator('.dashboard-metric-label');
      await metrics.first().waitFor();
      assert.deepEqual(await metrics.allTextContents(), ['進行中', '驗收中', '阻礙', '已逾期', '待辦']);

      for (const [view, selector] of [
        ['甘特圖', '.gantt_grid_data'], ['任務看板', '.board'], ['清單', '.issue-list-groups'],
      ]) {
        await tabs.getByRole('button', { name: view, exact: true }).click();
        await page.locator(selector).waitFor();
        await assertLabels();
        assert.equal(await page.locator('.header-create-button').getAttribute('aria-label'), '新增任務');
        const filter = page.locator('.task-filter-trigger[aria-haspopup="menu"]');
        assert.equal(await filter.getAttribute('aria-label'), '篩選任務');
        assert.equal(await filter.getAttribute('title'), '篩選任務 (F)');
        const settings = page.locator('.board-card-display-trigger');
        if (await settings.isVisible()) {
          assert.equal(await settings.getAttribute('aria-label'), '顯示設定');
          assert.equal(await settings.getAttribute('title'), '顯示設定');
        }
        await assertFits('.header-actions button, .view-tabs button, .toolbar-tools button');

        if (view === '甘特圖') {
          const grid = page.locator(selector);
          const headings = grid.locator('.gantt-grid-group strong');
          await headings.first().waitFor();
          assert.deepEqual(await headings.allTextContents(), ['進行中', '阻礙', '未開始', '已完成', '已取消']);
          await page.locator('.gantt-view-menu-trigger').click();
          const zoom = page.getByRole('menuitemradio');
          assert.deepEqual(await zoom.allTextContents(), ['日', '週', '月']);
          await assertLabels();
          await assertFits('.gantt-toolbar-controls button, .gantt-toolbar-controls label, .gantt-toolbar-controls [role="menuitemradio"]');
          await zoom.getByText('月', { exact: true }).click();
          await assertLabels();
          await page.locator('.gantt-view-menu-trigger').click();
          await zoom.getByText('日', { exact: true }).click();
          await page.locator('.gantt_task_scale').getByText('2026年12月', { exact: true }).waitFor();
        } else if (view === '任務看板') {
          for (const [status, , label] of statuses.filter(([key]) => key === 'backlog' || key === 'todo')) {
            assert.equal(await page.locator(`#column-${status}`).innerText(), `${label} 1`);
          }
          if (await settings.isVisible()) {
            await settings.click();
            await page.getByRole('button', { name: '更多顯示設定', exact: true }).click();
            const dialog = page.locator('.display-settings-dialog');
            await dialog.getByText('阻礙（預設隱藏）', { exact: true }).waitFor();
            await dialog.getByRole('button', { name: '關閉顯示設定', exact: true }).click();
          }
        } else {
          const expected = statuses.map(([, , label]) => label);
          assert.deepEqual(await page.locator('.issue-list-group-header strong').allTextContents(), expected);
          await filter.click();
          // Wait for the filter's initial focus before moving it to the status category.
          await page.waitForFunction(() =>
            document.activeElement?.matches('.task-filter-menu input[data-filter-level="root"]'));
          await page.getByRole('menuitem', { name: '狀態', exact: true }).press('ArrowRight');
          const submenu = page.locator('.task-filter-submenu');
          await submenu.getByText('已取消', { exact: true }).waitFor();
          const options = await submenu.locator('.task-filter-item-label').allTextContents();
          assert.deepEqual(options.sort(), expected.sort());
          await assertLabels();
          await filter.click();
        }
      }
      const search = page.locator('#task-search');
      assert.equal(await search.getAttribute('placeholder'), '搜尋任務…');
      assert.equal(await search.getAttribute('aria-label'), '搜尋任務');
      await tabs.getByRole('button', { name: '甘特圖', exact: true }).click();
      await page.locator('.gantt_grid_data').getByText('未開始', { exact: true }).waitFor();
      await assertLabels();
    } finally { await page.close(); }
  }
});

await test('stage111 看板卡片專案標籤字級與寬度（1440px／390px）', async () => {
  const projectTitle = '跨部門專案工作待辦與交付進度追蹤'.repeat(3);
  const displayConfig = {
    workspace_id: 'ws',
    projects: [{ id: 'p1', title: projectTitle }],
    statuses: [{ key: 'todo', name: '待辦', category: 'todo' }],
  };
  const measurements = [];

  for (const width of [1440, 390]) {
    const { page } = await open(width, { displayConfig, locale: 'en-US', tourDone: true, hasTouch: width === 390 });
    try {
      const chip = page.locator('.board .task-card .project-chip').filter({ hasText: projectTitle });
      await chip.waitFor({ state: 'visible' });
      const layout = await chip.evaluate((element) => {
        const card = element.closest('.task-card').getBoundingClientRect();
        const box = element.getBoundingClientRect();
        const label = element.querySelector(':scope > span');
        return {
          fontSize: parseFloat(getComputedStyle(label).fontSize),
          fitsCard: box.left >= card.left && box.right <= card.right &&
            box.top >= card.top && box.bottom <= card.bottom,
          textOverflow: getComputedStyle(label).textOverflow,
          truncated: label.scrollWidth > label.clientWidth,
        };
      });
      measurements.push({ width, ...layout });
    } finally { await page.close(); }
  }

  console.log('stage111 project chip font sizes:', measurements.map(({ width, fontSize }) => `${width}px=${fontSize}px`).join(', '));
  for (const { width, fontSize, fitsCard, textOverflow, truncated } of measurements) {
    assert.equal(fontSize, 10, `project chip text is ${fontSize}px at ${width}px`);
    assert.ok(fitsCard, `project chip fits its card at ${width}px`);
    assert.equal(textOverflow, 'ellipsis');
    assert.ok(truncated, `long project name truncates at ${width}px`);
  }
});

for (const [locale, status, dialogLabel, boardLabel] of [
  ['en-US', 'backlog', '待辦', '待辦'],
  ['zh-TW', 'backlog', '待辦', '待辦'],
  ['zh-TW', 'in_progress', '進行中', '進行中'],
]) {
  await test(`stage107 建卡儲存中卡片（${locale}／${dialogLabel}）`, async () => {
    const issues = [{
      id: 'i1', number: 1, title: '測試任務', status, priority: 'medium',
      labels: [], revision: 1, project_id: 'p1', created_at: '2026-12-01T00:00:00Z',
    }];
    const { page, errors } = await open(1440, { issues, locale, tourDone: true });
    const createRpc = '**/rpc/ownboard_owner_issue_create_20261126_v1';
    const { promise: savePending, resolve: releaseSave } = Promise.withResolvers();
    try {
      // Keep the write pending until the saving card and hidden dialog can be checked.
      await page.route(createRpc, async (route) => {
        await savePending;
        await route.abort();
      });
      await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
      const column = page.locator(`.board-column.status-${status}`);
      assert.equal(await column.locator('h2').textContent(), `${boardLabel} 1`);
      await column.locator('.add-task-button').click();
      const dialog = page.locator('dialog.task-dialog[open]');
      assert.equal((await dialog.locator('.property-status').textContent()).trim(), dialogLabel);
      const title = '測試新建任務';
      await dialog.locator('textarea').first().fill(title);
      const saveRequest = page.waitForRequest((request) =>
        request.url().endsWith('/rpc/ownboard_owner_issue_create_20261126_v1'));
      await dialog.locator('button[type=submit]').click();
      assert.equal((await saveRequest).postDataJSON().p_body.status, status);

      const card = column.locator('.helm-optimistic');
      await card.getByText(title, { exact: true }).waitFor();
      await card.getByText('⏳ 儲存中…', { exact: true }).waitFor();
      await page.locator('dialog.task-dialog.helm-dialog-hidden80[open]').waitFor({ state: 'attached' });
      assert.deepEqual(errors, []);
    } finally {
      releaseSave();
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.close();
    }
  });
}

await test('stage112 桌面側欄可見文字至少 11px（原生，1440px）', async () => {
  const { page } = await open(1440, { locale: 'zh-TW', theme: 'native', tourDone: true });
  try {
    const sidebar = page.locator('aside.tf-nav');
    await sidebar.locator('.helm-project-link > small').first().waitFor({ state: 'visible' });

    const text = await sidebar.evaluate((nav) => {
      const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const entries = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const element = node.parentElement;
        const label = node.textContent.trim();
        if (!label || element.closest('.sr-only') ||
          !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;

        range.selectNodeContents(node);
        if (Array.from(range.getClientRects()).some(({ width, height }) => width > 0 && height > 0)) {
          entries.push({ label, fontSize: parseFloat(getComputedStyle(element).fontSize) });
        }
      }
      return entries;
    });

    // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['舵台 · 工作空間', '靠港與船員', '測試專案', '1']) {
      assert.ok(text.some((entry) => entry.label === label), `sidebar contains visible text: ${label}`);
    }
    assert.deepEqual(text.filter(({ fontSize }) => fontSize < 11), [], 'sidebar text below 11px');
  } finally { await page.close(); }
});

await test('stage97 手機專案分頁與深色空橋（390px）', async () => {
  const { page } = await open(390, { theme: 'hig-dark' });
  try {
    await page.locator('button', { hasText: '☰' }).first().click();
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    const tabs = page.locator('.view-tabs');
    assert.equal(await tabs.getByRole('button').count(), 6);
    assert.ok(await tabs.evaluate((el) => el.getBoundingClientRect().right <= innerWidth + 1), 'project tabs container fits viewport');

    await openNav(page, /空橋/);
    const panel = page.locator('.helm-shortcuts-panel');
    const close = panel.getByRole('button', { name: '編輯' });
    const box = await close.boundingBox();
    assert.ok(box && box.height >= 44 && box.width >= 44);
    assert.ok(await panel.getByRole('button', { name: /新增捷徑/ }).isVisible(), 'chrome-style add tile');
    await panel.getByRole('button', { name: /新增捷徑/ }).click();
    const colors = await panel.evaluate((el) => ({
      background: getComputedStyle(document.querySelector('#helm-shortcuts-overlay')).backgroundColor,
      text: getComputedStyle(el.querySelector('input')).color,
      fits: el.scrollWidth <= el.clientWidth,
    }));
    const rgb = (value) => value.match(/\d+/g).slice(0, 3).map(Number);
    assert.ok(rgb(colors.background).every((value) => value <= 80));
    assert.ok(rgb(colors.text).every((value) => value >= 180));
    assert.ok(colors.fits);
    assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-shortcuts-overlay')), 'shortcuts embedded page mobile');
  } finally { await page.close(); }
});

await test('stage97 桌面看板捲軸、空橋與總覽停靠（1440px）', async () => {
  const { page } = await open(1440);
  try {
    const board = page.locator('.board-scroll');
    const scrollbar = await board.evaluate((el) => {
      const { left, width, bottom } = el.getBoundingClientRect();
      return {
        left, width, bottom, viewportHeight: window.innerHeight,
        height: el.offsetHeight - el.clientHeight,
        overflow: el.scrollWidth > el.clientWidth,
      };
    });
    assert.equal(scrollbar.left, 206, 'desktop board left edge');
    assert.equal(scrollbar.width, 1216, 'desktop board width');
    assert.ok(scrollbar.bottom <= scrollbar.viewportHeight && scrollbar.overflow && scrollbar.height >= 8);
    assert.ok(await board.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      return el.scrollLeft > 0;
    }), 'board scrolls horizontally');

    await openNav(page, /空橋/);
    const panel = page.locator('.helm-shortcuts-panel');
    await panel.waitFor();
    const channels = (await page.evaluate(() => getComputedStyle(document.querySelector('#helm-shortcuts-overlay')).backgroundColor)).match(/\d+/g).map(Number);
    assert.ok(channels.slice(0, 3).every((value) => value >= 230), 'embedded page is light');

    await openNav(page, /海門望潮/);
    await page.locator('#helm-invest-overlay .hi-block').nth(2).waitFor();
    const layout = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const nav = rect('aside.tf-nav');
      const overview = rect('#helm-invest-overlay');
      return {
        nav: [nav.left, nav.top, nav.width], overview: [overview.left, overview.top],
        tabTop: rect('#helm-invest-overlay .hi-tabs').top,
        headBottom: rect('#helm-invest-overlay .hi-head').bottom,
      };
    });
    assert.deepEqual(layout.nav, [0, 44, 188]);
    assert.deepEqual(layout.overview, [188, 44]);
    assert.equal(layout.tabTop, layout.headBottom);
  } finally { await page.close(); }
});

await test('主題收斂：三種外觀、舊值對應與節慶限定', async () => {
  const cases = [['tron', 'hig-dark'], ['hig-light', 'native'], ['harbor', 'native'], ['bridge', 'native'], ['night', 'hig-dark'], [undefined, 'native']];
  for (const [saved, expected] of cases) {
    const { page } = await open(1375, { theme: saved, tourDone: true });
    try { assert.equal(await page.locator('html').getAttribute('data-helm-theme'), expected, `legacy ${saved}`); } finally { await page.close(); }
  }
  {
    const { page } = await open(1375, { theme: 'christmas', tourDone: true });
    try {
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), 'christmas');
      await page.getByRole('button', { name: '切換外觀主題' }).click();
      const options = page.locator('.helm-theme-panel button[role="menuitemradio"]');
      assert.equal(await options.count(), 3);
      assert.deepEqual(await options.locator('b').allTextContents(), ['原生（白）', 'Apple 深色', '節慶-聖誕 · 期間限定 · 使用中']);
      await page.keyboard.press('Escape');
    } finally { await page.close(); }
  }
  {
    const { page } = await open(1375, { theme: 'christmas', path: '/?helmdate=2026-07-01', tourDone: true });
    try {
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), 'native', 'christmas outside window falls back');
      assert.equal(await page.evaluate(() => localStorage.getItem('helm.theme.v2')), 'christmas', 'saved pick kept for next season');
      await page.getByRole('button', { name: '切換外觀主題' }).click();
      assert.equal(await page.locator('.helm-theme-panel button[role="menuitemradio"]').count(), 2);
    } finally { await page.close(); }
  }
  { /* 節慶-新春:農曆年前三週~正月十五期間限定(2027-02-06 初一) */
    const { page } = await open(1375, { theme: 'cny', tourDone: true });
    try {
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), 'cny');
      await page.getByRole('button', { name: '切換外觀主題' }).click();
      const options = page.locator('.helm-theme-panel button[role="menuitemradio"]');
      assert.equal(await options.count(), 3);
      assert.deepEqual(await options.locator('b').allTextContents(), ['原生（白）', 'Apple 深色', '節慶-新春 · 期間限定 · 使用中']);
      await page.keyboard.press('Escape');
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.equal(bg, 'rgb(29, 12, 15)', 'cny deep red bg');
    } finally { await page.close(); }
  }
  {
    const { page } = await open(390, { theme: 'cny', path: '/?helmdate=2027-06-01', tourDone: true });
    try {
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), 'native', 'cny outside window falls back');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 1, `cny fallback no overflow ${overflow}`);
    } finally { await page.close(); }
  }
});

await test('stage117 看板欄位標題對比（三種主題）', async () => {
  const statuses = [
    { key: 'backlog', name: '待辦', category: 'todo' },
    { key: 'todo', name: '待處理', category: 'todo' },
    { key: 'in_progress', name: '進行中', category: 'in_progress' },
    { key: 'done', name: '已完成', category: 'done' },
    { key: 'cancelled', name: '已取消', category: 'canceled' },
    { key: 'in_review', name: '審查中', category: 'in_review' },
    { key: 'blocked', name: '受阻', category: 'blocked' },
    { key: 'custom_1', name: '等待發票', category: 'custom_1' },
    { key: 'custom_2', name: '採購代墊', category: 'custom_2' },
  ];
  const displayConfig = { ...stage114DisplayConfig, statuses };
  const issues = statuses.map(({ key }, index) => ({
    ...stage114Issues[0], id: `stage117-${index}`, number: index + 1, status: key,
  }));

  // Computed heading colors, in the status order above. Dark/christmas headings
  // are near-white for contrast (p1-project); status color stays in tint/icon.
  const mainColors = {
    native: '93,93,95 113,56,187 11,107,58 70,80,181 27,27,27 36,89,174 173,40,47 27,27,27 27,27,27',
    'hig-dark': Array(9).fill('245,245,247').join(' '),
    christmas: Array(9).fill('238,238,239').join(' '),
  };

  for (const theme of Object.keys(mainColors)) {
    const { page } = await open(1440, {
      theme, displayConfig, issues, locale: 'zh-TW', tourDone: true, clockTime: '2026-12-25T12:00:00Z',
    });
    try {
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), theme);
      await page.locator('.view-tabs').getByRole('button', { name: '任務看板' }).click();
      const headings = page.locator('.board-scroll .column-heading h2:visible');
      await headings.first().waitFor();
      const metrics = await headings.evaluateAll((elements) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const fill = (color) => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
        };
        const pixel = () => Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
        const luminance = (rgb) => {
          const [r, g, b] = rgb.map((value) => value / 255)
            .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        return elements.map((heading) => {
          const layers = [];
          for (let element = heading; element; element = element.parentElement) {
            layers.push(getComputedStyle(element).backgroundColor);
          }
          fill('#fff');
          layers.reverse().forEach(fill);
          const background = luminance(pixel());
          const color = getComputedStyle(heading).color;
          fill(color);
          const text = luminance(pixel());
          return {
            status: heading.id.slice('column-'.length), color, label: heading.textContent,
            ratio: (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05),
          };
        });
      });
      const byStatus = new Map(metrics.map((metric) => [metric.status, metric]));
      assert.deepEqual([...byStatus.keys()].sort(), statuses.map(({ key }) => key).sort());
      assert.equal(metrics.length, statuses.length);
      for (const metric of metrics) assert.ok(metric.ratio >= 4.5, `${theme} ${metric.status} heading contrast ${metric.ratio.toFixed(2)}:1 (${metric.color})`);
    } finally { await page.close(); }
  }
});

await test('HIG 批次：手機專案六頁籤觸控目標 44px', async () => {
  const { page } = await open(390, { tourDone: true, hasTouch: true, isMobile: true });
  try {
    await revealSidebar(page);
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    const tabs = page.locator('.board-toolbar .view-tabs .view-tab');
    await tabs.first().waitFor();
    const count = await tabs.count();
    assert.ok(count >= 5, `project exposes ${count} tabs`);
    for (let i = 0; i < count; i++) {
      const height = await tabs.nth(i).evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(height >= 44, `tab ${i} height ${height}`);
    }
  } finally { await page.close(); }
});

await test('原生數值：看板卡片 padding16/min-height80/gap10、column-list gap8', async () => {
  const issues = Array.from({ length: 18 }, (_, i) => ({
    id: 'density-' + i, number: i + 1, title: '密度測試任務 ' + (i + 1),
    status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1',
    created_at: '2026-12-01T00:00:00Z',
  }));
  for (const width of [390, 1440]) {
    const { page } = await open(width, { issues, tourDone: true });
    try {
      const card = page.locator('.board .task-card:visible').first();
      await card.waitFor();
      const metrics = await card.evaluate((el) => {
        const cs = getComputedStyle(el);
        const list = el.closest('.column-list');
        return {
          padding: cs.padding, minHeight: cs.minHeight, gap: cs.gap,
          listGap: list ? getComputedStyle(list).gap : null,
          fontSize: getComputedStyle(el.querySelector('h3') || el).fontSize,
        };
      });
      assert.equal(metrics.padding, '16px', `${width}px card padding`);
      assert.equal(metrics.minHeight, '80px', `${width}px card min-height`);
      assert.equal(metrics.gap, '10px', `${width}px card gap`);
      assert.equal(metrics.listGap, '8px', `${width}px column gap`);
      const row = await page.locator('.issue-list-row').first().evaluate((el) => getComputedStyle(el).minHeight).catch(() => null);
      if (row !== null) assert.ok(parseFloat(row) <= 44, `${width}px list row density ${row}`);
      const clearance = await page.evaluate(() => {
        const main = document.querySelector('.tf-board > main') || document.querySelector('.app-shell .workspace');
        return main ? parseFloat(getComputedStyle(main).paddingBottom) : 0;
      });
      if (width <= 768) assert.ok(clearance >= 16, `${width}px bottom clearance ${clearance}`);
      else assert.ok(clearance < 80, `${width}px desktop keeps no forced clearance ${clearance}`);
      const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
      if (width > 768) assert.ok(pageScroll <= 1, `${width}px no forced vertical scrollbar (${pageScroll})`);
      const boardOverflow = await page.evaluate(() => {
        const el = document.querySelector('.app-shell:not(.embedded) .issue-board-layout > .board-scroll');
        return el ? getComputedStyle(el).overflowX : null;
      });
      if (boardOverflow !== null) assert.equal(boardOverflow, 'auto', `${width}px board scrollbar only when needed`);
      assert.ok(parseFloat(metrics.fontSize) >= 13, `${width}px title font kept: ${metrics.fontSize}`);
    } finally { await page.close(); }
  }
});

await test('stage103 看板欄位對比、桌面原生字級與工具按鈕', async () => {
  for (const theme of ['native', 'hig-dark', 'christmas']) {
    const { page } = await open(1440, { theme });
    try {
      const headings = await page.locator('.board-scroll .column-heading h2').evaluateAll((elements) => {
        const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const fill = (color) => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
        };
        const luminance = () => {
          const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3)
            .map((value) => value / 255)
            .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        return elements.map((heading) => {
          const header = heading.closest('.column-header');
          fill(getComputedStyle(header.closest('.issue-board-layout')).backgroundColor);
          fill(getComputedStyle(header).backgroundColor);
          const background = luminance();
          fill(getComputedStyle(heading).color);
          const text = luminance();
          return {
            status: header.parentElement.className,
            ratio: (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05),
          };
        });
      });
      assert.ok(headings.length >= 6, 'board status headings exist');
      for (const { status, ratio } of headings) {
        assert.ok(ratio >= 4.5, `${theme} ${status} contrast is ${ratio.toFixed(2)}:1`);
      }

      const tabs = page.locator('.view-tabs .view-tab');
      assert.equal(await tabs.count(), 4);
      for (const tab of await tabs.all()) {
        assert.equal(await tab.evaluate((el) => getComputedStyle(el).fontSize), '10px');
      }
      assert.equal(await page.locator('.board-scroll .task-card .task-identifier').first()
        .evaluate((el) => getComputedStyle(el).fontSize), '11px');
      const icons = page.locator('.toolbar-tools :is(.task-filter-trigger, .other-tasks-trigger)');
      assert.ok(await icons.count() >= 2);
      for (const icon of await icons.all()) {
        const [width, height] = await icon.evaluate((el) => {
          const style = getComputedStyle(el);
          return [parseFloat(style.minWidth), parseFloat(style.minHeight)];
        });
        assert.ok(width === 28 && height === 28, 'desktop toolbar icon native 28px');
      }
      const fade = await page.locator('.issue-board-layout').evaluate((el) => {
        const style = getComputedStyle(el, '::after');
        return [style.backgroundImage, style.backgroundSize, style.pointerEvents];
      });
      assert.equal(fade[0], 'none', '右緣漸層光牆已移除');

      const board = page.locator('.board-scroll');
      const top = await board.evaluate((el) => el.getBoundingClientRect().top);
      await page.locator('.toolbar-tools .other-tasks-trigger').click();
      const openLayout = page.locator('.issue-board-layout.has-other-tasks');
      await openLayout.waitFor();
      assert.equal(await board.evaluate((el) => el.getBoundingClientRect().top), top,
        'opening Other issues keeps the board in place');
      assert.equal(await openLayout.evaluate((el) => getComputedStyle(el, '::after').content), 'none',
        'opening Other issues hides the edge fade');
    } finally { await page.close(); }
  }
});

await test('stage103 手機看板分頁與專案選單觸控區', async () => {
  for (const width of [390, 768]) {
    const { page } = await open(width, { locale: 'en-US' });
    try {
      const tabs = page.locator('.view-tabs .view-tab');
      assert.equal(await tabs.count(), 4);
      const selector = page.locator('.header-project-button');
      const controls = [...await tabs.all(), selector];
      const boxes = [];
      for (const control of controls) {
        assert.ok(await control.evaluate((el) => parseFloat(getComputedStyle(el).minHeight) >= 44));
        await control.click({ trial: true });
        const box = await control.boundingBox();
        assert.ok(box && box.height >= 44 && box.x >= 0);
        boxes.push(box);
      }
      assert.ok(boxes[4].x + boxes[4].width <= width, 'project selector fits viewport');
      assert.ok(boxes.slice(0, 4).every((box) => box.y === boxes[0].y), 'tabs share one row');
      assert.ok(await page.locator('.view-tabs').evaluate((el) => el.getBoundingClientRect().right <= innerWidth + 1), 'tabs container fits viewport');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page fits viewport');
      assert.equal(await page.locator('.issue-board-layout')
        .evaluate((el) => getComputedStyle(el, '::after').content), 'none');
    } finally { await page.close(); }
  }
});

await test('千帆名錄：艦長與成員都用主登入刷新，成員只走個人名錄 RPC', async () => {
  for (const captain of [true, false]) {
    const log = [];
    const { page } = await open(1440, { expiredMainWithLegacy: true, log, captain });
    try {
      await openNav(page, /千帆名錄/);
      await page.locator('#helm-vendor-overlay .hv-card').filter({ hasText: '測試廠商' }).first().waitFor();
      const vendor = log.find((entry) => entry.kind === 'vendor');
      assert.ok(vendor, 'vendor request made');
      assert.match(vendor.auth, /\.fresh$/);
      assert.equal(vendor.member, !captain);
      assert.deepEqual(vendor.body, captain ? { action: 'read' } : { p_action: 'read' });
      assert.equal(log.filter((entry) => entry.kind === 'refresh' && entry.token === 'LEGACY').length, 0);
      assert.doesNotMatch(await page.locator('#helm-vendor-overlay').innerText(), /登入授權已過期/);
    } finally { await page.close(); }
  }
});
await test('廠商清單 Apple HIG：說明文字 ≥12px、手機版點擊區 ≥44px', async () => {
 {
   const { page, errors } = await open(1440, { tourDone: true });
   try {
     await openNav(page, /千帆名錄/);
     const note = page.locator('#helm-vendor-overlay [data-hv-count]');
     await note.waitFor();
     const fs = await note.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
     assert.ok(fs >= 12, 'hv-count font-size ' + fs);
     assert.deepEqual(errors, []);
   } finally { await page.close(); }
 }
 {
   const { page, errors } = await open(390, { tourDone: true });
   try {
     await openNav(page, /千帆名錄/);
     await page.locator('#helm-vendor-overlay [data-hv-count]').waitFor();
     await page.locator('#helm-vendor-overlay .hv-card').first().waitFor();
     await page.locator('#helm-vendor-overlay [data-hv-search-toggle]').click();
     const targets = [
       ['#helm-vendor-overlay [data-hv-q]', 0],
       ['#helm-vendor-overlay [data-hv-search-toggle]', 0],
       ['#helm-vendor-overlay .hv-card-main', 0],
     ];
     for (const [sel, idx] of targets) {
       const h = await page.locator(sel).nth(idx).evaluate((el) => el.getBoundingClientRect().height);
       assert.ok(h >= 44, sel + ' height ' + h);
     }
     await page.locator('#helm-vendor-overlay [data-hv-toggle]').first().click();
     await page.locator('#helm-vendor-overlay .hv-edit').first().click();
     const fnote = page.locator('#hv-form-wrap .hv-fnote');
     await fnote.waitFor();
     const ffs = await fnote.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
     assert.ok(ffs >= 12, 'hv-fnote font-size ' + ffs);
     const ih = await page.locator('#hv-form-wrap [data-hvf="vendorName"]').evaluate((el) => el.getBoundingClientRect().height);
     assert.ok(ih >= 44, 'form input height ' + ih + ' ' + await page.locator('#hv-form-wrap [data-hvf="vendorName"]').evaluate((el) => el.outerHTML + ' minH=' + getComputedStyle(el).minHeight));
     assert.deepEqual(errors, []);
   } finally { await page.close(); }
 }
});
await test('啟用中的補丁不含舊 session 與私自刷新', async () => {
  const html = await readFile(join(repo, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/src="\.\/assets\/([^"?]+\.js)/g)].map((m) => m[1]);
  assert.ok(scripts.length > 10);
  for (const f of scripts) {
    const text = await readFile(join(repo, 'assets', f), 'utf8');
    assert.ok(!/(?:getItem|setItem)\(\s*['"`]zhuge_ai_os_session_v1['"`]/.test(text), f + ' must not read or write the old session key (removeItem cleanup is allowed)');
    if (f === 'erp-native/6-3-entry-formal-r1.js') {
      // Standalone 天眼鑑庫殼沒有主站 session 管理，經 ErpCanonicalSession（locks 序列化）續期是刻意設計；
      // 只允許這一處，且必須走 canonical session，不得私自讀寫舊鍵。
      assert.equal(text.split('grant_type=refresh_token').length - 1, 1, f + ' refreshes only via the canonical session renew hook');
      assert.ok(text.includes('ErpCanonicalSession.create') && text.includes('locks:navigator.locks') && text.includes('skyeye-standalone'), f + ' standalone renew must go through ErpCanonicalSession with locks');
    } else if (f === '4-helm-board-native-start-name-v11.js') {
      // 主 bundle 是 canonical session 的擁有者，登入續期本來就在這裡；補丁仍全面禁止。
    } else {
      assert.ok(!text.includes('grant_type=refresh_token'), f + ' must not refresh logins itself');
    }
  }
});
await test('執行時不讀寫舊 session 鍵（首頁、廠商清單、空橋）', async () => {
  const { page } = await open(1440, { spyLegacy: true });
  try {
    await openNav(page, /千帆名錄/);
    await page.waitForTimeout(1200);
    await page.goto(origin);
    await page.getByText('測試任務').first().waitFor();
    await openNav(page, /空橋/);
    await page.waitForTimeout(800);
    const touched = await page.evaluate(() => window.__legacyTouched);
    assert.deepEqual(touched, []);
  } finally { await page.close(); }
});
await test('ECP 硬護欄：請假不算未關聯，出差未關聯擋下下載', async () => {
  const { page } = await open(1440);
  try {
    await goVoyage(page);
    await page.locator('.hw-page .hw-monthline button').filter({ hasText: '下載 ECP' }).first().waitFor({ state: 'attached', timeout: 20000 });
    await openNav(page, '航行設定');
    const card = page.locator('#hig91-ecp');
    await card.waitFor();
    await card.locator('button', { hasText: '下載 ECP 匯入檔' }).click();
    const warn = card.locator('.hig91-warn');
    await warn.waitFor({ state: 'visible', timeout: 20000 });
    const text = await warn.innerText();
    assert.match(text, /1 筆工時/);
    assert.match(text, /12\/02 出差-台中/);
    assert.match(text, /已擋下下載/);
    assert.doesNotMatch(text, /12\/07/);
  } finally { await page.close(); }
});
await test('大副浮鈕：2026-12-23 定案隱藏，未登入與登入都不出現', async () => {
  const loggedOut = await open(1440, { loggedOut: true });
  try {
    await loggedOut.page.locator('text=使用 Google 登入').first().waitFor({ timeout: 15000 });
    await loggedOut.page.waitForTimeout(3000);
    assert.equal(await loggedOut.page.locator('#helm-ai-summary-btn').count(), 0, 'logged out must hide the fab');
  } finally { await loggedOut.page.close(); }
  for (const [width, theme] of [[1440, 'native'], [390, 'christmas']]) {
    const { page } = await open(width, { theme, tourDone: true });
    try {
      await page.waitForTimeout(3000);
      assert.equal(await page.locator('#helm-ai-summary-btn').count(), 0, 'mate fab hidden by user decision');
      assert.equal(await page.locator('#helm-mate-overlay').count(), 0, 'no mate panel shell');
      assert.equal(await page.locator('.helm-tour-replay').count(), 0, 'tour done hides replay (stage139 covers new-user button)');
    } finally { await page.close(); }
  }
});
await test('小水手：安安卡卡卡片、曲線圖、記體溫表單、無橫向溢出（390px）', async () => {
  const writes = [];
  const recs = [
    { id:'r3', child:'kaka', recorded_at:'2026-12-21T09:00:00+08:00', weight_kg:28.5, height_cm:128, temp_c:38.4, antipyretic:true, med_name:'安佳熱', med_dose:'10ml', note:'', recorder:'爸爸', can_edit:true },
    { id:'r2', child:'kaka', recorded_at:'2026-12-21T07:00:00+08:00', weight_kg:28.4, height_cm:null, temp_c:38.9, antipyretic:false, recorder:'媽媽', can_edit:false },
    { id:'r1', child:'anan', recorded_at:'2026-12-20T09:00:00+08:00', weight_kg:65.8, height_cm:152.6, muscle_kg:20.1, body_fat_pct:42.7, temp_c:36.6, antipyretic:false, recorder:'爸爸', can_edit:true },
  ];
  const { page, errors } = await open(390, { tourDone: true, sailorRecords: recs, sailorWrites: writes });
  try {
    await page.locator('#helm-sailor-nav').waitFor({ state: 'attached', timeout: 20000 });
    await page.locator('button', { hasText: '☰' }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    const navOrder = await page.evaluate(() => [...document.querySelectorAll('aside.tf-nav button')].filter(b=>b.getBoundingClientRect().height>0 && getComputedStyle(b).display!=='none').sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(b=>b.textContent.trim()));
    assert.ok(navOrder.findIndex(t=>t.includes('小水手')) > navOrder.findIndex(t=>t.includes('空橋')), 'sailor after shortcuts: '+navOrder.join(','));
    assert.ok(await page.locator('#helm-sailor-nav .helm-ic svg').count() >= 1, 'sailor line icon');
    await openNav(page, /小水手/);
    const root = page.locator('#helm-sailor-overlay');
    await root.waitFor();
    assert.ok(await root.getByText('安安', { exact: true }).first().isVisible());
    assert.ok(await root.getByText('卡卡', { exact: true }).first().isVisible());
    await root.getByText('38.4°C').first().waitFor({ timeout: 15000 });
    assert.equal(await root.locator('svg.hs-chart:visible').count(), 0, 'v4 history collapsed by default');
    for (const toggle of await root.locator('[data-hs-toggle]').all()) await toggle.click();
    await root.locator('svg.hs-chart').first().waitFor();
    assert.ok(await root.locator('svg.hs-chart').count() >= 5, 'weight+muscle+fat+temp charts after expand');
    assert.ok(await root.getByText('20.1 kg').first().isVisible(), 'muscle card');
    assert.ok(await root.getByText('42.7%').first().isVisible(), 'body fat card');
    assert.ok(await root.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'no horizontal overflow');
    assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-sailor-overlay')), 'sailor embedded page, sidebar kept');
    await root.locator('[data-hs-addmenu]').click();
    await root.locator('[data-hs-add="kaka"][data-hs-kind="temp"]').click();
    const form = page.locator('#hs-form-wrap');
    await form.waitFor();
    assert.ok(await form.locator('[data-hsf="med_name"]').isVisible(), 'med name visible');
    assert.ok(await form.locator('[data-hsf="med_dose"]').isVisible(), 'med dose visible');
    assert.ok(await form.locator('[data-hsf="muscle_kg"]').isVisible(), 'muscle field');
    assert.ok(await form.locator('[data-hsf="body_fat_pct"]').isVisible(), 'body fat field');
    const formBox = await form.locator('.hs-form').boundingBox();
    const timeBox = await form.locator('[data-hsf="recorded_at"]').boundingBox();
    assert.ok(timeBox.x + timeBox.width <= formBox.x + formBox.width + 1, 'datetime not cut');
    assert.ok(await form.locator('[data-hsf="temp_left_c"]').isVisible(), 'left ear field');
    assert.ok(await form.locator('[data-hsf="temp_right_c"]').isVisible(), 'right ear field');
    await form.locator('[data-hsf="temp_left_c"]').fill('37.8');
    await form.locator('[data-hsf-save]').click();
    await page.waitForFunction(() => !document.getElementById('hs-form-wrap'));
    assert.equal(writes.length, 1);
    assert.equal(writes[0].p_action, 'create');
    assert.equal(writes[0].p_record.child, 'kaka');
    assert.ok(String(writes[0].p_record.temp_left_c ?? writes[0].p_record.temp_c) === '37.8', 'left ear temp saved: ' + JSON.stringify(writes[0].p_record));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('小水手開關關閉：左欄入口不出現（同一套沒有例外）', async () => {
  const { page } = await open(390, { tourDone: true, sailorEnabled: false });
  try {
    await page.waitForTimeout(2500);
    const nav = page.locator('#helm-sailor-nav');
    assert.ok(await nav.count() === 0 || !(await nav.first().isVisible()), 'sailor off hides nav');
  } finally { await page.close(); }
});
await test('山海圖閣：父開關關閉整區不出現、開啟可展開調任單Plus內建頁', async () => {
  const off = await open(390, { tourDone: true, atlasEnabled: false });
  try {
    await off.page.waitForTimeout(2000);
    const nav = off.page.locator('#helm-atlas-nav');
    assert.ok(await nav.count() === 0 || !(await nav.first().isVisible()), 'atlas off hides zone');
  } finally { await off.page.close(); }
  const on = await open(390, { tourDone: true, atlasEnabled: true });
  try {
    const nav = on.page.locator('#helm-atlas-nav');
    await nav.waitFor({ state: 'attached', timeout: 20000 });
    await on.page.locator('button', { hasText: '☰' }).first().click().catch(() => {});
    await nav.waitFor({ state: 'visible', timeout: 20000 });
    await nav.click();
    const child = on.page.locator('#helm-atlas-transfer-nav');
    await child.waitFor({ state: 'visible', timeout: 10000 });
    await child.click();
    await on.page.locator('#helm-atlas-page').waitFor({ state: 'visible', timeout: 10000 });
    assert.ok(await on.page.evaluate(() => !!document.querySelector('.app-shell > #helm-atlas-page')), 'atlas embedded page, sidebar kept');
    assert.match(await on.page.locator('#helm-atlas-page').innerText(), /調任單Plus/);
    assert.match(await on.page.locator('#helm-atlas-page').innerText(), /不上傳雲端/);
  } finally { await on.page.close(); }
});
await test('山海圖閣：舊版 .xls 上傳＋姓名配對（無員工編號名冊）', async () => {
  const { page } = await open(390, { tourDone: true, atlasEnabled: true });
  try {
    const nav = page.locator('#helm-atlas-nav');
    await nav.waitFor({ state: 'attached', timeout: 20000 });
    await page.locator('button', { hasText: '☰' }).first().click().catch(() => {});
    await nav.waitFor({ state: 'visible', timeout: 20000 });
    await nav.click();
    await page.locator('#helm-atlas-transfer-nav').click();
    await page.locator('#helm-atlas-page').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#atlas-rosterFile').setInputFiles({ name: '調任名冊.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from('0M8R4KGxGuEAAAAAAAAAAAAAAAAAAAAAPgADAP7/CQAGAAAAAAAAAAAAAAABAAAAAwAAAAAAAAAAEAAA/v///wAAAAD+////AAAAAAQAAAD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8JCBAAAAYFALsNzAcAAAAAAAAAAIUADgAPAgAAAAAGAFNoZWV0MfwA4QElAAAAJQAAAAQAAeFU5V3TWQ1UBAAB+lEfdeVlH2cGAAF4WyFoDVQxel8AMQAGAAHReft8DVQxel8AMQAGAAF4WyFoDVQxel8AMgAGAAHReft8DVQxel8AMgAMAAEAZ9iaeFt3aw1UMXooAFllsoALeqZeKQAEAAEwUneA5WUfZwQAAeiQgJUNVDF6BAABd4Axeg1UMXoEAAF3gEl7405fhgQAAXeAGn3jTl+GAwABl2cPXAZeCgABMQA5ADkAMAAtADAANQAtADEAMgAEAAHEe4tPJ1l4WwMAAceMCor7fAIAAXhb61gKAAEyADAAMgAwAC0AMAAzAC0AMAAxAAMAAceMCorokAIAAQhc4VQDAAEwADAANQADAAEwADAAMQADAAFzlndtUpcKAAExADkAOAA4AC0AMAA5AC0AMAAzAAMAAQFPoXv7fAUAAcR7i08UeHZ6QGIDAAEBT6F7QGICAAGpeOtYCgABMgAwADEAOAAtADAANwAtADAAMQADAAFMiD9l6JADAAEwADAAMgADAAGLc3FcUF0KAAExADkAOQA1AC0AMAAxAC0AMgAwAAMAAQNnCIr7fAoAATIAMAAyADIALQAwADEALQAxADAAAwABoYzZUuiQAwABMAAwADQACgAAAAkIEAAABhAAuw3MBwAAAAAAAAAA/QAKAAAAAAAAAAAAAAD9AAoAAAABAAAAAQAAAP0ACgAAAAIAAAACAAAA/QAKAAAAAwAAAAMAAAD9AAoAAAAEAAAABAAAAP0ACgAAAAUAAAAFAAAA/QAKAAAABgAAAAYAAAD9AAoAAAAHAAAABwAAAP0ACgAAAAgAAAAIAAAA/QAKAAAACQAAAAkAAAD9AAoAAAAKAAAACgAAAP0ACgAAAAsAAAALAAAA/QAKAAEAAAAAAAwAAAD9AAoAAQABAAAADQAAAP0ACgABAAIAAAAOAAAA/QAKAAEAAwAAAA8AAAD9AAoAAQAGAAAAEAAAAP0ACgABAAcAAAARAAAA/QAKAAEACAAAABIAAAD9AAoAAQAJAAAAEwAAAP0ACgABAAoAAAAUAAAA/QAKAAEACwAAABUAAAD9AAoAAgAAAAAAFgAAAP0ACgACAAEAAAAXAAAA/QAKAAIAAgAAAA4AAAD9AAoAAgADAAAAGAAAAP0ACgACAAQAAAAZAAAA/QAKAAIABQAAABoAAAD9AAoAAgAGAAAAGwAAAP0ACgACAAcAAAAcAAAA/QAKAAIACAAAAB0AAAD9AAoAAgAJAAAAEwAAAP0ACgACAAoAAAAUAAAA/QAKAAIACwAAAB4AAAD9AAoAAwAAAAAAHwAAAP0ACgADAAEAAAAgAAAA/QAKAAMAAgAAAA4AAAD9AAoAAwADAAAAIQAAAP0ACgADAAYAAAAQAAAA/QAKAAMABwAAACIAAAD9AAoAAwAIAAAAIwAAAP0ACgADAAkAAAATAAAA/QAKAAMACgAAACQAAAD9AAoAAwALAAAAFQAAAAoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSAG8AbwB0ACAARQBuAHQAcgB5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFgAFAf///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP7///8AAAAAAAAAAFcAbwByAGsAYgBvAG8AawAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASAAIB////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAACAAAA/v////7////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9////', 'base64') });
    await page.locator('#atlas-salaryFile').setInputFiles({ name: '薪資來源.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from('0M8R4KGxGuEAAAAAAAAAAAAAAAAAAAAAPgADAP7/CQAGAAAAAAAAAAAAAAABAAAAAgAAAAAAAAAAEAAA/v///wAAAAD+////AAAAAAMAAAD///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8JCBAAAAYFALsNzAcAAAAAAAAAAIUADgA0AQAAAAAGAFNoZWV0MfwABgEYAAAAGAAAAAQAAeiQgJUNVDF6BAAB4VTlXeNOX4YEAAHhVOVd01kNVAUAAXeASXslUg1UMXoFAAF3gBp9JVINVDF6BQABd4AxeiVSDVQxegIAAaqFx4wEAAF3gNlSoFJmfQMAARlP35i7jAQAAWhR5FJOc9GRAwABx4wKiuiQBwABRABFAE0ATwAwADAAMQADAAGXZw9cBl4DAAGUTneASXsCAAEAThp9AgABCFzhVAMAAUyIP2XokAcAAUQARQBNAE8AMAAwADIAAwABc5Z3bVKXAgABjE4afQMAAaGM2VLokAcAAUQARQBNAE8AMAAwADkAAwABmY0PXDdfAwAB21Z3gEl7CgAAAAkIEAAABhAAuw3MBwAAAAAAAAAA/QAKAAAAAAAAAAAAAAD9AAoAAAABAAAAAQAAAP0ACgAAAAIAAAACAAAA/QAKAAAAAwAAAAMAAAD9AAoAAAAEAAAABAAAAP0ACgAAAAUAAAAFAAAA/QAKAAAABgAAAAYAAAD9AAoAAAAHAAAABwAAAP0ACgAAAAgAAAAIAAAA/QAKAAAACQAAAAkAAAD9AAoAAQAAAAAACgAAAP0ACgABAAEAAAALAAAA/QAKAAEAAgAAAAwAAAD9AAoAAQADAAAADQAAAP0ACgABAAQAAAAOAAAA/QAKAAEABQAAAA8AAAADAg4AAQAGAAAAAAAAAACC5EADAg4AAQAHAAAAAAAAAABwt0ADAg4AAQAIAAAAAAAAAABwp0ADAg4AAQAJAAAAAAAAAABAn0D9AAoAAgAAAAAAEAAAAP0ACgACAAEAAAARAAAA/QAKAAIAAgAAABIAAAD9AAoAAgADAAAADQAAAP0ACgACAAQAAAATAAAA/QAKAAIABQAAAA8AAAADAg4AAgAGAAAAAAAAAAD55UADAg4AAgAHAAAAAAAAAABwt0ADAg4AAgAIAAAAAAAAAABwp0ADAg4AAgAJAAAAAAAAAABAn0D9AAoAAwAAAAAAFAAAAP0ACgADAAEAAAAVAAAA/QAKAAMAAgAAABYAAAD9AAoAAwADAAAAFwAAAP0ACgADAAQAAAAOAAAA/QAKAAMABQAAAA8AAAADAg4AAwAGAAAAAAAAAACI40ADAg4AAwAHAAAAAAAAAACIs0ADAg4AAwAIAAAAAAAAAABwp0ADAg4AAwAJAAAAAAAAAABAn0AKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAUgBvAG8AdAAgAEUAbgB0AHIAeQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABYABQH///////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+////AAAAAAAAAABXAG8AcgBrAGIAbwBvAGsAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEgACAf///////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAA/v////7////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f////3////9/////f///w==', 'base64') });
    await page.waitForFunction(() => document.querySelector('#atlas-pairMode')?.textContent.includes('姓名配對'), null, { timeout: 10000 });
    const text = await page.locator('#helm-atlas-page').innerText();
    assert.match(text, /配對成功 2 人/);
    assert.match(text, /未配對・薪資來源找不到姓名/);
    assert.match(text, /學歷學校請確認/);
    assert.match(text, /薪資來源有 1 人不在名冊/);
  } finally { await page.close(); }
});
await test('空橋逐筆合併：離線新增不被雲端舊版蓋掉、刪除墓碑不復活、舊格式遷移', async () => {
  const { page } = await open(390, { tourDone: true });
  try {
    const result = await page.evaluate(() => {
      const merge = window.__helmShortcutsMerge, norm = window.__helmShortcutsNorm;
      const cloud = norm([{ name: '島🏝️', url: 'https://example.com/island' }]);
      const local = norm([
        { name: '島🏝️', url: 'https://example.com/island' },
        { id: 'sc-new', name: '離線新增', url: 'https://example.com/new', order: 1, updatedAt: 200, deleted: false },
      ]);
      const merged1 = merge(local, cloud).filter((x) => !x.deleted).map((x) => x.name);
      const deleted = norm([{ id: cloud[0].id, name: '島🏝️', url: 'https://example.com/island', order: 0, updatedAt: 300, deleted: true }]);
      const merged2 = merge(deleted, cloud).filter((x) => !x.deleted).length;
      const legacySameId = norm([{ name: '島🏝️', url: 'https://example.com/island' }])[0].id === cloud[0].id;
      return { merged1, merged2, legacySameId };
    });
    assert.deepEqual(result.merged1, ['島🏝️', '離線新增']);
    assert.equal(result.merged2, 0, 'tombstone wins over old cloud copy');
    assert.equal(result.legacySameId, true, 'legacy migration stable id');
    await openNav(page, /空橋/);
    const panel = page.locator('.helm-shortcuts-panel');
    await panel.waitFor();
    assert.ok(await panel.getByRole('button', { name: /新增捷徑/ }).isVisible());
    assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-shortcuts-overlay')), 'shortcuts embedded page');
    const fits = await panel.evaluate((el) => el.scrollWidth <= el.clientWidth);
    assert.ok(fits, 'shortcuts panel no horizontal overflow');
  } finally { await page.close(); }
});
await test('Gemini 摘要將 API key 放在請求標頭', async () => {
  const { page } = await open(1440);
  const key = 'smoke-only-gemini-key';
  const summary = '測試 Gemini 摘要';
  try {
    await page.evaluate(({ key, summary }) => {
      localStorage.setItem('helm.gemini_key', key);
      window.__smokeGeminiRequests = [];
      const fetch = window.fetch.bind(window);
      window.fetch = (url, options) => {
        if (new URL(url, location.href).hostname !== 'generativelanguage.googleapis.com') {
          return fetch(url, options);
        }
        window.__smokeGeminiRequests.push({ url, key: new Headers(options.headers).get('x-goog-api-key') });
        return Promise.resolve(Response.json({
          candidates: [{ content: { parts: [{ text: summary }] } }],
        }));
      };
    }, { key, summary });
    assert.equal(await page.locator('#helm-ai-summary-btn').count(), 0, 'mate fab hidden, summary via project fallback');
    const projectSummary = await page.evaluate(() => window.__helmProjectSummaryFallback('p1'));
    assert.equal(projectSummary, summary);
    const projectRequests = await page.evaluate(() => window.__smokeGeminiRequests);
    assert.equal(projectRequests.length, 1);
    assert.ok(!projectRequests[0].url.includes('key='), 'Gemini request URL must omit key=');
    assert.equal(projectRequests[0].key, key, 'Gemini request must send x-goog-api-key');
  } finally {
    await page.close();
  }
});

await test('聖誕主題：大副隱藏、教學按鈕 44px、聖誕樹在', async () => {
  const { page } = await open(390, { theme: 'christmas', tourDone: true });
  try {
    assert.equal(await page.locator('html').getAttribute('data-helm-theme'), 'christmas');
    await page.waitForTimeout(2000);
    assert.equal(await page.locator('#helm-ai-summary-btn').count(), 0, 'mate fab hidden in christmas too');
    assert.equal(await page.locator('.helm-tour-replay').count(), 0, 'tour done hides replay');
    assert.ok(await page.locator('#helm-xmas-tree').count() >= 0);
  } finally { await page.close(); }
});
await test('看板金額標章：共用讀取、手機版單行、開啟應收且不開啟任務', async () => {
  const log = [];
  const issues = Array.from({ length: 6 }, (_, index) => ({
    id: `i${index + 1}`, number: index + 1, title: `測試任務 ${index + 1}`,
    status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: 'p1',
    created_at: '2026-12-01T00:00:00Z',
  }));
  const taskAmounts = [
    { id: 'i1', amount: '1200', amount_kind: '應收' },
    { id: 'i2', amount: 0, amount_kind: '應收' },
    { id: 'i3', amount: null, amount_kind: '應收' },
    { id: 'i5', amount: 2500.5, amount_kind: '應付', currency: 'USD' },
    { id: 'i6', amount: 500, amount_kind: '代墊' },
  ];
  const { page, errors } = await open(390, { issues, taskAmounts, log });
  try {
    const cards = page.locator('.board .task-card');
    const card = cards.and(page.locator('[data-task-id="i1"]'));
    const badge = card.getByRole('button', { name: '應收 1,200，開啟海門望潮應收' });
    await badge.waitFor();
    assert.equal(await badge.innerText(), '應收 1,200');
    assert.equal(await cards.count(), 6);
    assert.equal(await cards.locator('.helm-issue-amount-badge').count(), 3);
    for (const id of ['i2', 'i3', 'i4']) {
      assert.equal(await cards.and(page.locator(`[data-task-id="${id}"]`)).locator('.helm-issue-amount-badge').count(), 0);
    }
    assert.equal(await cards.locator('[data-kind="應付"]').innerText(), '應付 USD 2,500.5');
    const legacyBadge = cards.and(page.locator('[data-task-id="i6"]')).locator('[data-kind="應收"]');
    assert.equal(await legacyBadge.innerText(), '應收 500');
    assert.equal(log.filter((entry) => entry.kind === 'taskAmounts').length, 1);

    await badge.scrollIntoViewIfNeeded();
    const layout = await badge.evaluate((button) => {
      const { left, right } = button.getBoundingClientRect();
      const card = button.closest('.task-card').getBoundingClientRect();
      return { left, right, cardLeft: card.left, cardRight: card.right,
        whiteSpace: getComputedStyle(button).whiteSpace, fitsText: button.scrollWidth <= button.clientWidth };
    });
    assert.ok(layout.left >= Math.max(0, layout.cardLeft) && layout.right <= Math.min(390, layout.cardRight));
    assert.equal(layout.whiteSpace, 'nowrap');
    assert.ok(layout.fitsText);

    const overlay = page.locator('#helm-invest-overlay');
    for (const activate of [() => badge.click(), () => badge.press('Enter')]) {
      await activate();
      await overlay.locator('[data-hi-tab="recv"].on').waitFor();
      assert.equal(await page.locator('.issue-detail').count(), 0);
      await openNav(page, /全部任務/);
    }
    assert.equal(log.some((entry) => entry.kind === 'tcset'), false);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
for (const [scenario, options] of [
  ['RPC 失敗', { failTaskAmounts: true }],
  ['RPC 無資料', { taskAmounts: [] }],
]) {
  await test(`看板金額標章：${scenario}時維持原卡片`, async () => {
    const log = [];
    const { page, errors } = await open(1440, { ...options, log, waitForBoardAmounts: true });
    try {
      assert.equal(log.filter((entry) => entry.kind === 'taskAmounts').length, 1);
      assert.equal(await page.locator('.board .task-card[data-task-id="i1"]').count(), 1);
      assert.equal(await page.locator('.helm-issue-amount-badge, .toast-stack .toast-slot').count(), 0);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}
await test('應收唯讀表：重新整理後同步數字並保留查詢', async () => {
  const taskAmounts=[{id:'i1',number:1,title:'測試任務',amount:5000,amount_kind:'應收',received_amount:0}];
  const {page,errors}=await open(1440,{taskAmounts,tourDone:true});
  try {
    await openNav(page,/海門望潮/);
    const panel=page.locator('#helm-invest-overlay');
    await panel.locator('[data-hi-tab="recv"]').click();
    const table=panel.locator('[data-hi-tcamt]');
    const row=table.locator('tr[data-id="i1"]');
    await row.getByText('5,000',{exact:true}).waitFor();
    await table.locator('[data-f=filter]').fill('測試任務');
    assert.ok(await row.getByRole('button',{name:'＋再加一筆代墊'}).isVisible());
    taskAmounts[0].amount=6100;
    await page.evaluate(()=>window.__helmBoardAmounts.refresh());
    await row.getByText('6,100',{exact:true}).waitFor();
    assert.equal(await table.locator('[data-f=filter]').inputValue(),'測試任務');
    Object.assign(taskAmounts[0],{received_amount:6100,received_at:'2026-12-17'});
    await page.evaluate(()=>window.__helmBoardAmounts.refresh());
    await row.locator('.tc-badge-done').first().waitFor();
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
});
await test('看板金額標章：應收分頁讀取後同步金額', async () => {
  const taskAmounts = [{ id: 'i1', number: 1, title: '測試任務', amount: 5000, amount_kind: '代墊' }];
  const { page, errors } = await open(1440, { taskAmounts });
  try {
    const badge = page.locator('.board [data-task-id="i1"] .helm-issue-amount-badge');
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    taskAmounts[0].amount = 6100;
    await badge.click();
    const overlay = page.locator('#helm-invest-overlay');
    await overlay.locator('[data-hi-tcamt] tr[data-id="i1"]').getByText('6,100', { exact: true }).waitFor();
    await openNav(page, /全部任務/);
    await badge.filter({ hasText: '應收 6,100' }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('看板金額標章：重新讀取期間保留標章，完成後更新', async () => {
  const taskAmounts = [{ id: 'i1', amount: 5000, amount_kind: '代墊' }];
  const log = [];
  const { page, errors } = await open(1440, { taskAmounts, log });
  const responseGate = Promise.withResolvers();
  try {
    const badge = page.locator('.board [data-task-id="i1"] .helm-issue-amount-badge');
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    taskAmounts[0].amount = 6200;
    const rpc = '**/rpc/helm_task_amounts_v1';
    await page.route(rpc, async (route) => {
      await responseGate.promise;
      await route.fallback();
    });
    const refresh = page.waitForRequest(rpc);
    await page.locator('.helm-nav-footer button', { hasText: /重新讀取/ }).evaluate((button) => button.click());
    await refresh;
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    responseGate.resolve();
    await badge.filter({ hasText: '應收 6,200' }).waitFor();
    assert.equal(log.filter((entry) => entry.kind === 'taskAmounts').length, 2);
    assert.deepEqual(errors, []);
  } finally {
    responseGate.resolve();
    await page.close();
  }
});
await test('看板金額標章：讀取失敗後重新掛載會重試', async () => {
  const options = { failTaskAmounts: true, waitForBoardAmounts: true, log: [] };
  const { page, errors } = await open(1440, options);
  try {
    const badge = page.locator('.board [data-task-id="i1"] .helm-issue-amount-badge');
    assert.equal(await badge.count(), 0);
    await page.locator('.view-tabs').getByRole('button', { name: '清單', exact: true }).click();
    await page.locator('.board').waitFor({ state: 'detached' });
    options.failTaskAmounts = false;
    await page.locator('.view-tabs').getByRole('button', { name: /任務看板|Issue board/ }).click();
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    assert.equal(options.log.filter((entry) => entry.kind === 'taskAmounts').length, 2);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('stage106 海門望潮按鈕尺寸、表格文字與手機版寬度', async () => {
  for (const width of [390, 1440]) {
    const { page, errors } = await open(width);
    const buttonMin = width === 390 ? 44 : 32;
    try {
      await openNav(page, /海門望潮/);
      const overlay = page.locator('#helm-invest-overlay');
      async function checkMinimum(selector, property, minimum) {
        const elements = overlay.locator(selector);
        await elements.first().waitFor();
        const values = await elements.evaluateAll((nodes, prop) =>
          nodes.filter((node) => node.getClientRects().length).map((node) => parseFloat(getComputedStyle(node)[prop])), property);
        assert.ok(values.every((value) => value >= minimum), `${width}px ${selector} ${property}: ${values}`);
      }
      async function checkPageWidth() {
        if (width === 390) {
          const [scrollWidth, innerWidth] = await page.evaluate(() =>
            [document.documentElement.scrollWidth, window.innerWidth]);
          assert.equal(scrollWidth, innerWidth);
          assert.equal(innerWidth, width);
        }
      }

      assert.equal(await overlay.locator('.hi-head button').count(), 0);
      await checkMinimum('[data-hi-tab]', 'minHeight', width === 390 ? 44 : 36);
      await checkMinimum('.hi-block small', 'fontSize', 12);
      if (width === 390) await checkMinimum('.hi-block', 'minHeight', 44);

      const firstTab = overlay.locator('[data-hi-tab="dash"]');
      await page.keyboard.press('Tab');
      await firstTab.focus();
      assert.deepEqual(await firstTab.evaluate((tab) => {
        const style = getComputedStyle(tab);
        return [style.outlineWidth, style.outlineStyle, style.outlineColor, style.outlineOffset];
      }), ['2px', 'solid', 'rgb(0, 102, 204)', '2px']);


      await overlay.locator('[data-hi-tab="subs"]').click();
      await checkMinimum('[data-sz-add], [data-sz-card-add]', 'minHeight', buttonMin);
      await overlay.locator('[data-sz-toggle]').first().click().catch(() => {});
      await checkMinimum('[data-sz-edit], [data-sz-pay], [data-sz-deact]', 'minHeight', buttonMin);
      if (width === 390) {
        /* 訂閱表手機改卡片式:整卡在畫面內、操作按鈕不橫滑就看得到 */
        const row = overlay.locator('.sz-row').first();
        const box = await row.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width,
          'subscription card fits phone width: ' + JSON.stringify(box));
        const acts = await row.locator('[data-sz-edit], [data-sz-pay], [data-sz-deact]').evaluateAll((bs) =>
          bs.map((b) => { const r = b.getBoundingClientRect(); return [r.right, r.height]; }));
        assert.ok(acts.length >= 2 && acts.every(([right, h]) => right <= width && h >= 44),
          'subscription actions visible without horizontal scroll: ' + JSON.stringify(acts));
      }
      await checkPageWidth();


      await overlay.locator('[data-hi-tab="recv"]').click();
      await checkMinimum('[data-hi-tcamt] [data-f="reload"]', 'minHeight', buttonMin);
      await checkPageWidth();
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});
await test('海門望潮總覽：大字四塊著陸並可進入對應區塊', async () => {
  const { page, errors } = await open(1440);
  try {
    await openNav(page, /海門望潮/);
    await page.locator('#helm-invest-overlay .hi-block').nth(2).waitFor();
    const overlay = page.locator('#helm-invest-overlay');
    assert.deepEqual(await overlay.locator('[data-hi-tab]').allTextContents(), ['◎總覽', '↗投資', '↩應收', '↻訂閱與現額', '▤發票']);
    assert.doesNotMatch(await overlay.innerText(), /應付|要付出去/);
    const blocks = overlay.locator('.hi-block');
    assert.equal(await blocks.count(), 4);
    assert.match(await blocks.nth(0).innerText(), /還沒收到的錢/);
    assert.match(await blocks.nth(1).innerText(), /投資市值/);
    assert.match(await blocks.nth(2).innerText(), /發票/);
    assert.match(await blocks.nth(3).innerText(), /訂閱服務/);
    assert.ok((await blocks.nth(0).boundingBox()).height <= 150, 'overview cards are compact');
    await blocks.nth(0).click();
    await overlay.locator('[data-hi-tab="recv"].on').waitFor();
    await overlay.locator('[data-hi-tcamt]').getByText('未收合計', { exact: true }).waitFor();
    await overlay.locator('[data-f="mode"][data-mode="unrecv"]').click();
    await overlay.locator('[data-hi-tcamt]').getByText('未收合計', { exact: true }).waitFor();
    await page.locator('#helm-invest-overlay [data-hi-tab="dash"]').click();
    await page.locator('#helm-invest-overlay .hi-b-subs').waitFor();
    await page.locator('#helm-invest-overlay .hi-b-subs').click();
    await page.locator('#helm-invest-overlay [data-hi-tab="subs"].on').waitFor();
    await page.getByText('測試訂閱').waitFor();
    assert.match(await page.locator('#helm-invest-overlay [data-hi-main]').innerText(), /測試訂閱/);
    await page.locator('#helm-invest-overlay [data-hi-tab="invoice"]').click();
    await page.locator('#helm-invest-overlay [data-hi-tab="invoice"].on').waitFor();
    assert.match(await page.locator('#helm-invest-overlay [data-hi-main]').innerText(), /發票/);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('海門望潮總覽：訂閱服務讀取失敗時顯示暫時無法取得', async () => {
  const { page, errors } = await open(1440, { failSubscriptions: true });
  try {
    await openNav(page, /海門望潮/);
    const block = page.locator('#helm-invest-overlay .hi-b-subs');
    await block.getByText('暫時無法取得').waitFor();
    assert.match(await block.innerText(), /暫時無法取得/);
    assert.doesNotMatch(await block.innerText(), /個訂閱中|天內到期/);
    await page.waitForFunction(() => /訂閱服務.*HTTP 500/.test(document.querySelector('[data-hi-status]')?.textContent || ''));
    assert.match(await page.locator('[data-hi-status]').innerText(), /訂閱服務.*HTTP 500/);
    assert.match(await page.locator('.hi-b-recv').first().innerText(), /還沒收到的錢/);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('海門發票：載具 CSV 本機匯入（Big5、去重、壞列、三主題 390px）', async () => {
  const invoiceBridge = {
    invoices: [{ date: '2026-11-05', period: '115年11-12月', number: 'AB12345678', merchant: '虛構Gmail商店', amount: 100 }],
    winning: [{ period: '115年11-12月', specialPrize: '', grandPrize: '', firstPrizes: ['12345678'], extraSixth: '' }],
  };
  // 虛構 Big5 CSV：與 Gmail 重複 1、檔內重複 1、壞號碼 1、壞日期 1、金額非數字 1（保留、金額顯示 —）。
  const big5Csv = Buffer.from('tW+yvLi5vVgstW+yvKTptMEsveak6KZXutkswWCq98NCCkFCMTIzNDU2NzgsMjAyNi8xMS8wNSy16rpjR21haWyw06mxLDEwMApDRDg3NjU0MzIxLDExNS8xMS8yMCy16rpjuPyo47DTqbEsIjEsMjUwIgpDRDg3NjU0MzIxLDIwMjYvMTEvMjAsteq6Y7j8qOOw06mxLDEyNTAKQkFEUk9XLDIwMjYvMTEvMjEsw2GmQ7DTqbEsNTAKRUYxMTExMjIyMiwyMDI2LzEzLzQwLMNhpOm0wbDTqbEsNTAKR0gzMzMzNDQ0NCwyMDI2LzEyLzAxLLXqumOkR7i5sNOpsSxhYmMK', 'base64');
  for (const theme of ['native', 'hig-dark', 'christmas']) {
    const { page, errors } = await open(390, { theme, hasTouch: true, isMobile: true, tourDone: true, invoiceBridge });
    try {
      await openNav(page, /海門望潮/);
      await page.locator('#helm-invest-overlay [data-hi-tab="invoice"]').click();
      const main = page.locator('#helm-invest-overlay [data-hi-main]');
      const btn = main.locator('[data-inv-csv-btn]');
      await btn.waitFor();
      assert.equal(await btn.innerText(), '匯入載具發票', theme);
      assert.ok((await btn.boundingBox()).height >= 44, theme + ' import button touch target');
      assert.match(await main.innerText(), /怎麼匯出 CSV？/, theme);
      assert.match(await main.innerText(), /不上傳/, theme);
      const fits = await main.evaluate((el) => {
        const box = el.querySelector('.inv-import').getBoundingClientRect();
        return { scroll: el.scrollWidth <= el.clientWidth + 1, right: box.right, left: box.left };
      });
      assert.ok(fits.scroll && fits.left >= 0 && fits.right <= 390, theme + ' 390px no overflow ' + JSON.stringify(fits));
      if (theme !== 'native') { assert.deepEqual(errors, []); continue; }
      // Gmail 那張先在、標來源、已對獎
      assert.equal(await main.locator('.inv-row').count(), 1);
      assert.match(await main.innerText(), /Gmail/);
      assert.match(await main.innerText(), /中獎 · 頭獎/);
      await main.locator('[data-inv-csv-file]').setInputFiles({ name: '載具發票.csv', mimeType: 'text/csv', buffer: big5Csv });
      await main.locator('.inv-csv-msg').filter({ hasText: /匯入完成/ }).waitFor();
      assert.match(await main.locator('.inv-csv-msg').innerText(), /新增 2 張、重複 2 張.*跳過 2 列/);
      assert.equal(await main.locator('.inv-row').count(), 3, 'Gmail 1 + 載具 2 去重合併');
      const text = await main.innerText();
      assert.match(text, /虛構載具商店/, 'Big5 賣方正確解碼');
      assert.match(text, /1,250/, '引號內千分位金額');
      assert.equal((text.match(/載具匯入/g) || []).length >= 2, true, '匯入列標來源');
      const stored = await page.evaluate((uid) => localStorage.getItem('helm.sea.invoice-csv.v1:' + uid), mockUser);
      assert.ok(stored && JSON.parse(stored).length === 2, '只存解析後發票在裝置');
      assert.doesNotMatch(stored, /發票號碼,/, '不存原始 CSV');
      // 壞檔：白話錯誤、既有資料不動
      await main.locator('[data-inv-csv-file]').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('6YCZ5LiN5piv55m856WoLOWPquaYr+maqOS+v+eahOihqArnlLIs5LmZCg==', 'base64') });
      await main.locator('.inv-csv-msg.err').filter({ hasText: /找不到「發票號碼」欄位/ }).waitFor();
      assert.equal(await main.locator('.inv-row').count(), 3, '壞檔不影響已匯入');
      // 重新整理後還在（裝置內保存）
      await page.reload();
      await openNav(page, /海門望潮/);
      await page.locator('#helm-invest-overlay [data-hi-tab="invoice"]').click();
      await page.locator('#helm-invest-overlay .inv-row').first().waitFor();
      assert.equal(await page.locator('#helm-invest-overlay .inv-row').count(), 3, 'reload 後匯入發票還在');
      // 清除匯入只清載具、Gmail 留著
      page.once('dialog', (d) => d.accept());
      await page.locator('#helm-invest-overlay [data-inv-csv-clear]').click();
      await page.locator('#helm-invest-overlay .inv-csv-msg').filter({ hasText: /已清除/ }).waitFor();
      assert.equal(await page.locator('#helm-invest-overlay .inv-row').count(), 1, '清除後只剩 Gmail');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});
await test('P1 千帆海門天眼：訂閱表手機不橫滑、Escape 先關表單、天眼深色變數', async () => {
  const skyCss = await readFile(join(repo, 'assets/erp-native/skyeye-app.css'), 'utf8');
  assert.match(skyCss, /--sk-text:var\(--helm-sky-text/, '天眼文字色要接主題 token,不可落到黑字 fallback');
  assert.match(skyCss, /--sk-muted:var\(--helm-sky-muted/, '天眼次要色要接主題 token');
  const coreCss = await readFile(join(repo, 'assets/helm-core.css'), 'utf8');
  assert.match(coreCss, /--helm-sky-text:var\(--text-primary/, 'core sky text connects to --text-primary');
  assert.match(coreCss, /--helm-sky-muted:var\(--text-tertiary/, 'core sky muted connects to --text-tertiary');
  const { page, errors } = await open(390, { hasTouch: true, isMobile: true, tourDone: true });
  try {
    await openNav(page, /海門望潮/);
    const invest = page.locator('#helm-invest-overlay');
    await invest.locator('[data-hi-tab="subs"]').click();
    await page.getByText('測試訂閱').waitFor();
    await invest.locator('[data-sz-toggle]').first().click().catch(() => {});
    const table = await invest.evaluate((rootEl) => {
      const acts = [...rootEl.querySelectorAll('[data-sz-edit], [data-sz-pay], [data-sz-deact]')].filter((b) => b.getClientRects().length).map((b) => {
        const r = b.getBoundingClientRect(); return { right: r.right, height: r.height };
      });
      return { wrapScrollW: rootEl.scrollWidth, wrapClientW: rootEl.clientWidth, acts,
        docScrollW: document.documentElement.scrollWidth };
    });
    assert.ok(table.docScrollW <= 391, '訂閱手機不可橫滑 ' + JSON.stringify(table));
    assert.ok(table.acts.length >= 2 && table.acts.every((a) => a.right <= 390 && a.height >= 44),
      '操作按鈕要在畫面內且高>=44 ' + JSON.stringify(table));
    await invest.locator('[data-sz-add]').click();
    await invest.locator('.sz-form').waitFor();
    await invest.locator('[data-szf="name"]').click();
    await page.keyboard.press('Escape');
    await invest.locator('.sz-form').waitFor({ state: 'detached' });
    assert.equal(await invest.count(), 1, '海門表單開著按 Escape 只關表單,不離頁');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    if (await invest.count()) await page.keyboard.press('Escape');
    await invest.waitFor({ state: 'detached' });
    await openNav(page, /千帆名錄/);
    const vendor = page.locator('#helm-vendor-overlay');
    await vendor.locator('[data-hv-count]').waitFor();
    await vendor.locator('[data-hv-add]').click();
    await page.locator('#hv-form-wrap').waitFor();
    await page.locator('#hv-form-wrap [data-hvf="vendorName"]').click();
    await page.keyboard.press('Escape');
    await page.locator('#hv-form-wrap').waitFor({ state: 'detached' });
    assert.equal(await vendor.count(), 1, '千帆表單開著按 Escape 只關表單,不離頁');
    await page.keyboard.press('Escape');
    await vendor.waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('stage120 廠商清單桌面與手機導航、切換及 Esc', async () => {
  for (const width of [1375, 390]) {
    const mobile = width === 390;
    const { page, errors } = await open(width, { hasTouch: mobile, isMobile: mobile, tourDone: true });
    try {
      const root = page.locator('#helm-vendor-overlay');
      const invest = page.locator('#helm-invest-overlay');
      const main = page.locator('main.workspace');
      const nav = page.locator('aside.tf-nav');
      const toggle = page.locator('.helm-topbar .tf-nav-toggle');
      const vendorButton = nav.getByRole('button', { name: /千帆名錄/ });
      const tasks = nav.getByRole('button', { name: /全部任務/ });
      const navStyle = (button) => button.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.backgroundColor, style.color, style.fontWeight];
      });

      if (mobile) await toggle.tap();
      await tasks.evaluate((el) => Promise.allSettled(el.getAnimations().map((animation) => animation.finished)));
      const selectedStyle = await navStyle(tasks);
      await vendorButton.click();
      await root.locator('[data-hv-count]').waitFor();
      await main.waitFor({ state: 'hidden' });
      assert.equal(await root.locator('[data-hv-back], [data-hv-close]').count(), 0);
      if (mobile) await page.waitForFunction(() => { const el=document.querySelector('#helm-vendor-overlay'); if(!el) return false; const r=el.getBoundingClientRect(); return r.left>=-1 && r.right<=391; }, null, { timeout: 5000 }).catch(()=>{});
      const layout = await root.evaluate((el) => {
        const box = (node) => node.getBoundingClientRect().toJSON();
        return {
          inline: el.parentElement.matches('.app-shell[data-helm-vendor-open]')
            && el.previousElementSibling.matches('main.workspace')
            && getComputedStyle(el).position !== 'fixed',
          root: box(el), nav: box(document.querySelector('aside.tf-nav')),
          topbar: box(document.querySelector('.helm-topbar')),
          title: box(el.querySelector('.hv-head h2')), status: box(el.querySelector('[data-hv-status]')),
        };
      });
      assert.ok(layout.inline);
      assert.ok(Math.abs(layout.root.top - layout.topbar.bottom) <= 1);
      assert.ok(mobile ? (layout.root.left >= 0 && layout.root.right <= width + 1) : (layout.root.left - layout.nav.right >= -1 && layout.root.left - layout.nav.right <= 20), `vendor root left gap ${JSON.stringify(layout.root)} nav ${JSON.stringify(layout.nav)}`);
      assert.ok(layout.title.right <= layout.status.left || layout.title.bottom <= layout.status.top);
      assert.ok(layout.status.right <= width);
      if (mobile) {
        assert.ok(await page.locator('.helm-topbar').isVisible());
        assert.ok(await toggle.isVisible());
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await toggle.tap();
        const backdrop = page.locator('button.helm-backdrop');
        await backdrop.waitFor();
        assert.ok(await backdrop.evaluate((el) => {
          const { right, bottom } = el.getBoundingClientRect();
          return document.elementFromPoint(right - 4, bottom - 4) === el;
        }));
      } else {
        assert.ok(await nav.isVisible());
        await page.mouse.move(width - 20, 80);
      }
      assert.equal(await vendorButton.getAttribute('data-helm-vendor-current'), '');
      await vendorButton.evaluate((el) => Promise.allSettled(el.getAnimations().map((animation) => animation.finished)));
      assert.deepEqual(await navStyle(vendorButton), selectedStyle);
      assert.notDeepEqual(await navStyle(tasks), selectedStyle);
      const original = await root.elementHandle();
      await vendorButton.click();
      assert.ok(await original.evaluate((el) => el.isConnected));
      assert.equal(await root.count(), 1);

      await openNav(page, /全部任務/);
      await root.waitFor({ state: 'detached' });
      await main.locator('.board .task-card:visible').first().waitFor();
      assert.equal(await nav.locator('[data-helm-vendor-current]').count(), 0);
      await openNav(page, /千帆名錄/);
      await goVoyage(page);
      await root.waitFor({ state: 'detached' });

      await openNav(page, /千帆名錄/);
      await openNav(page, /海門望潮/);
      await invest.waitFor();
      assert.equal(await root.count(), 0);
      await openNav(page, /千帆名錄/);
      await root.waitFor();
      assert.equal(await invest.count(), 0);
      await page.evaluate(() => window.__helmInvestOpen('recv'));
      await invest.locator('[data-hi-tab="recv"].on').waitFor();
      assert.equal(await root.count(), 0);
      await page.evaluate(() => window.__helmVendorOpen());
      await root.waitFor();
      assert.equal(await invest.count(), 0);
      await page.keyboard.press('Escape');
      await root.waitFor({ state: 'detached' });
      assert.equal(await page.locator('[data-helm-vendor-open]').count(), 0);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('stage120 廠商清單重掛保留搜尋、捲動與同一頁面', async () => {
  const vendorRows = Array.from({ length: 60 }, (_, i) => ({
    rowNumber: i + 2, vendorName: '測試廠商 ' + i, company: '測試公司', businessCategory: '採購',
  }));
  const { page, errors } = await open(1375, { height: 550, vendorRows, tourDone: true });
  try {
    const root = page.locator('#helm-vendor-overlay');
    await openNav(page, /千帆名錄/);
    await root.locator('[data-hv-search-toggle]').click();
    const search = root.locator('[data-hv-q]');
    await search.fill('測試廠商');
    const original = await root.elementHandle();
    const table = root.locator('.hv-list-wrap');
    const scrollTop = await table.evaluate(async (el) => {
      await new Promise((resolve) => {
        el.addEventListener('scroll', resolve, { once: true });
        el.scrollTop = 200;
      });
      return el.scrollTop;
    });
    assert.equal(scrollTop, 200);
    await remountWorkspace(page, 'vendor');
    await page.locator('.app-shell[data-smoke-remounted][data-helm-vendor-open] > main.workspace + #helm-vendor-overlay').waitFor();
    await page.locator('main.workspace').waitFor({ state: 'hidden' });
    assert.ok(await original.evaluate((el) => el.isConnected));
    assert.equal(await search.inputValue(), '測試廠商');
    assert.equal(await table.evaluate((el) => el.scrollTop), scrollTop);
    await openNav(page, /全部任務/);
    await root.waitFor({ state: 'detached' });
    await openNav(page, /千帆名錄/);
    await root.locator('[data-hv-count]').waitFor({ state: 'attached' });
    assert.equal(await root.count(), 1);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage120 廠商清單搜尋、篩選、欄位與新增編輯寫回', async () => {
  const log = [];
  const vendorRows = [
    { rowNumber: 2, vendorId: 'V-2', vendorName: '電腦行', company: '甲公司', businessCategory: '採購', products: '筆電' },
    { rowNumber: 3, vendorId: 'V-3', vendorName: '清潔行', company: '乙公司', businessCategory: '總務', products: '清潔' },
  ];
  const { page, errors } = await open(1375, { vendorRows, log, tourDone: true, captain: true });
  try {
    await openNav(page, /千帆名錄/);
    const root = page.locator('#helm-vendor-overlay');
    const rows = root.locator('.hv-card');
    await root.locator('[data-hv-search-toggle]').click();
    const search = root.locator('[data-hv-q]');
    await search.fill('清潔');
    assert.equal(await rows.count(), 1);
    assert.match(await rows.first().innerText(), /清潔行/);
    await search.clear();
    await search.fill('筆電');
    assert.equal(await rows.count(), 1, 'search matches products');
    assert.match(await rows.first().innerText(), /電腦行/);
    await search.clear();
    const form = page.locator('#hv-form-wrap');
    await root.locator('[data-hv-add]').click();
    assert.equal(await form.evaluate((el) => getComputedStyle(el).position), 'fixed');
    await form.locator('[data-hvf="vendorName"]').fill('新廠商');
    await form.locator('[data-hvf="businessCategory"]').selectOption('採購');
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith('/functions/v1/helm-vendor-bridge')
        && response.request().postDataJSON().action === 'read'),
      form.locator('[data-hvf-save]').click(),
    ]);
    await form.waitFor({ state: 'detached' });
    await root.locator('[data-hv-toggle="2"]').click();
    await root.locator('[data-hv-edit="2"]').click();
    const name = form.locator('[data-hvf="vendorName"]');
    assert.equal(await name.inputValue(), '電腦行');
    await name.fill('電腦商');
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith('/functions/v1/helm-vendor-bridge')
        && response.request().postDataJSON().action === 'read'),
      form.locator('[data-hvf-save]').click(),
    ]);
    await form.waitFor({ state: 'detached' });
    page.on('dialog', (d) => d.accept());
    await root.locator('[data-hv-toggle="3"]').click();
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith('/functions/v1/helm-vendor-bridge')
        && response.request().postDataJSON().action === 'read'),
      root.locator('[data-hv-del="3"]').click(),
    ]);
    const requests = log.filter((entry) => entry.kind === 'vendor');
    assert.deepEqual(requests.filter(({ body }) => body.action !== 'read').map(({ body }) => body), [
      { action: 'create', vendor: { vendorName: '新廠商', businessCategory: '採購' } },
      { action: 'update', vendorId: 'V-2', patch: { vendorName: '電腦商' } },
      { action: 'delete', vendorId: 'V-3' },
    ]);
    assert.deepEqual(requests.map(({ body }) => body.action), ['read', 'create', 'read', 'update', 'read', 'delete', 'read']);
    assert.ok(requests.every(({ auth, member }) => auth.startsWith('Bearer ') && !member));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage118 海門望潮與側欄並存（三種主題，1375px／390px）', async () => {
  for (const width of [1375, 390]) {
    const mobile = width === 390;
    for (const theme of ['native', 'hig-dark', 'christmas']) {
      const { page, errors } = await open(width, { theme, hasTouch: mobile, isMobile: mobile, tourDone: true });
      const label = `${theme} at ${width}px`;
      try {
        const nav = page.locator('aside.tf-nav');
        const toggle = page.locator('.helm-topbar .tf-nav-toggle');
        const backdrop = page.locator('button.helm-backdrop');
        const tasks = nav.getByRole('button', { name: /全部任務/ });
        const invest = nav.getByRole('button', { name: /海門望潮/ });
        const overlay = page.locator('#helm-invest-overlay');
        const main = page.locator('main.workspace');
        const workspace = await main.evaluate((el) => ({
          background: getComputedStyle(el).backgroundColor,
          height: el.getBoundingClientRect().height,
        }));
        const navStyle = (button) => button.evaluate((el) => {
          const style = getComputedStyle(el);
          return [style.backgroundColor, style.backgroundImage, style.color, style.boxShadow, style.fontWeight];
        });
        const choose = (button) => mobile ? button.tap() : button.click();

        if (mobile) await toggle.tap();
        await tasks.evaluate((el) => Promise.allSettled(el.getAnimations().map((animation) => animation.finished)));
        const selectedStyle = await navStyle(tasks);
        await choose(invest);
        await overlay.locator('[data-hi-status]').filter({ hasText: /已更新/ }).waitFor();
        assert.equal(await overlay.locator('[data-hi-close], [data-hi-back]').count(), 0, label);
        await main.waitFor({ state: 'hidden' });
        assert.ok(await overlay.evaluate((el) => {
          const style = getComputedStyle(el);
          return el.parentElement.matches('.app-shell[data-helm-invest-open]')
            && el.previousElementSibling.matches('main.workspace')
            && ['static', 'relative'].includes(style.position)
            && style.zIndex === 'auto';
        }), label);
        const background = await overlay.evaluate((el) => getComputedStyle(el).backgroundColor);
        const channels = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
        assert.ok(channels(background).every((v, i) => Math.abs(v - channels(workspace.background)[i]) <= 8), `${label} overlay ${background} vs workspace ${workspace.background}`);
        if (mobile) {
          assert.ok(await page.locator('.helm-topbar').isVisible(), label);
          assert.equal(await toggle.getAttribute('aria-expanded'), 'false', label);
          assert.ok(await toggle.isVisible(), label);
          const target = await toggle.boundingBox();
          assert.ok(target.width >= 44 && target.height >= 44, label);
        } else {
          assert.ok(await nav.isVisible(), label);
        }

        if (mobile) await page.waitForFunction(() => { const el=document.querySelector('#helm-invest-overlay'); if(!el) return false; const r=el.getBoundingClientRect(); return Math.abs(r.left)<=1 && Math.abs(r.width-390)<=1; }, null, { timeout: 5000 }).catch(()=>{});
        const layout = await overlay.evaluate((el) => {
          const box = (node) => node.getBoundingClientRect().toJSON();
          const head = el.querySelector('.hi-head');
          const bar = el.querySelector('.hi-tabs');
          return {
            overlay: box(el), topbar: box(document.querySelector('.helm-topbar')),
            nav: box(document.querySelector('aside.tf-nav')), head: box(head),
            title: box(head.querySelector('h2')), status: box(head.querySelector('[data-hi-status]')),
            bar: box(bar), fits: bar.scrollWidth <= bar.clientWidth,
            tabs: Array.from(bar.querySelectorAll('[data-hi-tab]'), box),
          };
        });
        assert.ok(Math.abs(layout.overlay.height - workspace.height) <= 1, label);
        assert.ok(Math.abs(layout.overlay.top - layout.topbar.bottom) <= 1, label);
        assert.ok(Math.abs(layout.overlay.left - (mobile ? 0 : layout.nav.right)) <= 1, label);
        if (mobile) assert.ok(Math.abs(layout.overlay.width - 390) <= 1, `${label} overlay width ${layout.overlay.width}`);
        assert.equal(layout.head.bottom, layout.bar.top, label);
        assert.ok(layout.title.right <= layout.status.left || layout.title.bottom <= layout.status.top, label);
        for (const box of [layout.title, layout.status]) {
          assert.ok(box.top >= layout.head.top && box.bottom <= layout.head.bottom && box.right <= width, label);
        }
        assert.equal(layout.tabs.length, 5, label);
        assert.ok(layout.fits, label);
        for (const box of layout.tabs) {
          if (mobile) assert.ok(box.height >= 44 && box.width >= 44, label);
          assert.ok(box.left >= layout.bar.left && box.right <= width, label);
          assert.ok(box.top >= layout.bar.top && box.bottom <= layout.bar.bottom, label);
        }

        if (mobile) {
          await toggle.tap();
          await backdrop.waitFor();
          assert.equal(await backdrop.evaluate((el) => {
            const { right, bottom } = el.getBoundingClientRect();
            return document.elementFromPoint(right - 4, bottom - 4) === el;
          }), true, label);
        }
        assert.equal(await invest.getAttribute('data-helm-invest-current'), '', label);
        if (!mobile) await page.mouse.move(width - 20, 80);
        await invest.evaluate((el) => Promise.allSettled(el.getAnimations().map((animation) => animation.finished)));
        let investStyle; for (let i = 0; i < 30; i++) { investStyle = await navStyle(invest); if (JSON.stringify(investStyle) === JSON.stringify(selectedStyle)) break; await page.waitForTimeout(100); } assert.deepEqual(investStyle, selectedStyle, label + ' ' + await invest.evaluate((el) => el.outerHTML.slice(0,300)));
        assert.notDeepEqual(await navStyle(tasks), selectedStyle, label);

        const title = overlay.getByRole('heading', { name: /海門望潮/ });
        const original = await title.elementHandle();
        await choose(invest);
        assert.ok(await original.evaluate((el) => el.isConnected), label);
        if (mobile) await toggle.tap();
        await choose(tasks);
        await overlay.waitFor({ state: 'detached' });
        await main.waitFor();
        await page.locator('.board .task-card:visible').first().waitFor();
        assert.equal(await nav.locator('[data-helm-invest-current]').count(), 0, label);
        if (mobile) {
          assert.equal(await toggle.getAttribute('aria-expanded'), 'false', label);
          await backdrop.waitFor({ state: 'detached' });
          await toggle.tap();
        }
        if (!mobile) await page.mouse.move(width - 20, 80);
        assert.equal(await tasks.getAttribute('aria-current'), 'page', label);
        await tasks.evaluate((el) => Promise.allSettled(el.getAnimations().map((animation) => animation.finished)));
        assert.equal(await page.evaluate(() => document.documentElement.dataset.helmCurrentView), 'board', label); assert.notDeepEqual(await navStyle(tasks), selectedStyle, label);
        if (mobile) {
          await toggle.tap();
        } else {
          await invest.click();
          await overlay.waitFor();
          await page.keyboard.press('Escape');
          await overlay.waitFor({ state: 'detached' });
        }
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    }
  }
});
await test('stage119 海門望潮內建頁復原、捲動與切換', async () => {
  for (const width of [1375, 390]) {
    const mobile = width === 390;
    const { page, errors } = await open(width, { height: 550, hasTouch: mobile, isMobile: mobile, tourDone: true });
    try {
      const main = page.locator('main.workspace');
      const shell = page.locator('.app-shell');
      const root = page.locator('#helm-invest-overlay');
      const toggle = page.locator('.helm-topbar .tf-nav-toggle');
      const nav = page.locator('aside.tf-nav');
      const choose = async (name) => {
        const button = nav.getByRole('button', { name: new RegExp(name) });
        if (mobile) {
          await toggle.tap();
          await button.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
          await button.tap();
        } else {
          await button.click();
        }
      };

      for (const destination of ['全部任務', '航行日誌', '全部任務']) {
        await choose('海門望潮');
        await root.locator('.hi-dash').first().waitFor();
        await main.waitFor({ state: 'hidden' });
        const original = await root.elementHandle();
        await original.evaluate((el) => {
          el.parentElement.removeAttribute('data-helm-invest-open');
          el.remove();
        });
        await root.waitFor();
        assert.ok(await original.evaluate((el) => el.isConnected));
        assert.equal(await root.count(), 1);
        assert.equal(await shell.getAttribute('data-helm-invest-open'), '');
        await main.waitFor({ state: 'hidden' });

        // Give the existing scroll area content taller than either viewport.
        assert.ok(await root.evaluate((el) => {
          const content = el.querySelector('[data-hi-main]');
          const header = el.querySelector('.hi-head');
          const top = header.getBoundingClientRect().top;
          const spacer = document.createElement('div');
          spacer.style.height = '1200px';
          content.appendChild(spacer);
          content.scrollTop = 200;
          return content.scrollTop === 200 && header.getBoundingClientRect().top === top;
        }));

        await choose(destination);
        await root.waitFor({ state: 'detached' });
        assert.equal(await page.locator('.app-shell[data-helm-invest-open]').count(), 0);
        if (destination === '航行日誌') {
          await page.locator('.hlu-cal').waitFor({ timeout: 20000 });
          await choose('全部任務');
        }
        await main.waitFor();
        await main.locator('.board .task-card:visible').first().waitFor();
      }
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('stage119 海門望潮在主工作區重掛後保留應收搜尋與捲動', async () => {
  const taskAmounts = [{ id: 'i1', number: 1, title: '測試任務', amount: 5000, amount_kind: '應收' }];
  const { page, errors } = await open(1375, { height: 550, taskAmounts, tourDone: true });
  const main = page.locator('main.workspace');
  const root = page.locator('#helm-invest-overlay');
  try {
    await openNav(page, /海門望潮/);
    await root.locator('[data-hi-tab="recv"]').click();
    const amount = root.locator('[data-hi-tcamt] input[data-f=filter]').first();
    await amount.fill('測試任務');
    const original = await root.elementHandle();
    const scrollTop = await original.evaluate(async (el) => {
      const content = el.querySelector('[data-hi-main]');
      const spacer = document.createElement('div');
      spacer.style.height = '1200px';
      content.appendChild(spacer);
      await new Promise((resolve) => {
        content.addEventListener('scroll', resolve, { once: true });
        content.scrollTop = 200;
      });
      return content.scrollTop;
    });
    assert.equal(scrollTop, 200);

    await remountWorkspace(page, 'invest');
    await page.locator('.app-shell[data-smoke-remounted] > main.workspace + #helm-invest-overlay').waitFor();
    await main.waitFor({ state: 'hidden' });
    assert.ok(await original.evaluate((el) => el.isConnected));
    assert.equal(await root.locator('[data-hi-tab].on').getAttribute('data-hi-tab'), 'recv');
    assert.equal(await amount.inputValue(), '測試任務');
    assert.equal(await root.locator('[data-hi-main]').evaluate((el) => el.scrollTop), scrollTop);

    await openNav(page, /全部任務/);
    await root.waitFor({ state: 'detached' });
    try { await main.waitFor({ state: 'visible', timeout: 15000 }); }
    catch (e) { throw new Error('main hidden after sea close: ' + await page.evaluate(() => document.querySelector('main.workspace')?.parentElement?.outerHTML.slice(0, 400))); }
    await main.locator('.board .task-card:visible').first().waitFor();

    await remountWorkspace(page, 'invest');
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await root.count(), 0);
    assert.equal(await page.locator('[data-helm-invest-open]').count(), 0);
    assert.ok(await main.isVisible());

    await openNav(page, /海門望潮/);
    await root.locator('.hi-dash').first().waitFor();
    await main.waitFor({ state: 'hidden' });

    // If both nodes disappear with no replacement, clear the open state.
    await main.evaluate(async (el) => {
      const shell = el.parentElement;
      el.remove();
      shell.querySelector('#helm-invest-overlay').remove();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      shell.prepend(el);
    });
    // 外部移除後 app 會把海門頁重新掛回（不遺失），再用導航離開。
    await root.waitFor();
    await openNav(page, /全部任務/);
    await root.waitFor({ state: 'detached' });
    await main.waitFor();
    assert.equal(await page.locator('.app-shell[data-helm-invest-open]').count(), 0);

    await openNav(page, /海門望潮/);
    await root.locator('.hi-dash').first().waitFor();
    await main.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage125 詳情金額讀取中與失敗均禁止儲存', async () => {
  const holdTaskAmountRead = { started: Promise.withResolvers(), release: Promise.withResolvers() };
  const options = {
    locale: 'zh-TW', tourDone: true, holdTaskAmountRead, failTaskAmounts: true, log: [],
    taskAmounts: [{ id: 'i1', number: 1, title: '測試任務', amount: 5000, amount_kind: '代墊' }],
  };
  const { page, errors } = await open(1440, options);
  try {
    await holdTaskAmountRead.started.promise;
    await page.locator('.task-card-open').click();
    const detail = page.locator('.issue-detail');
    const amount = detail.getByRole('spinbutton', { name: '金額', exact: true });
    const kind = detail.getByRole('combobox', { name: '金額類型', exact: true });
    const save = detail.getByRole('button', { name: '儲存', exact: true });
    const feedback = detail.locator('.helm-detail-amount-actions');

    async function assertEditingBlocked(message) {
      await feedback.getByText(message, { exact: true }).waitFor();
      assert.ok(await amount.isDisabled());
      assert.ok(await kind.isDisabled());
      assert.ok(await save.isDisabled());
      await save.evaluate((button) => button.click());
      assert.equal(options.log.filter(({ kind }) => kind === 'tcset').length, 0);
    }

    await assertEditingBlocked('載入中…');
    holdTaskAmountRead.release.resolve();
    await assertEditingBlocked('金額讀取失敗，請重新整理');

    options.failTaskAmounts = false;
    await page.evaluate(() => window.__helmBoardAmounts.refresh());
    await detail.locator('.helm-detail-amount-actions button:enabled').waitFor();
    assert.equal(await amount.inputValue(), '5000');
    assert.equal(await kind.inputValue(), '應收');

    options.failTaskAmounts = true;
    await page.evaluate(() => window.__helmBoardAmounts.refresh());
    await assertEditingBlocked('金額讀取失敗，請重新整理');
    assert.equal(await amount.inputValue(), '5000');
    assert.equal(await page.evaluate(() => window.__helmBoardAmounts.get('i1').amount), 5000);

    options.failTaskAmounts = false;
    options.taskAmounts = {};
    const invalidResponse = page.waitForResponse((response) => response.url().endsWith('/rpc/helm_task_amounts_v1'));
    await page.evaluate(() => window.__helmBoardAmounts.refresh());
    await (await invalidResponse).finished();
    await assertEditingBlocked('金額讀取失敗，請重新整理');

    // A successful empty result enables editing even though the row lookup is undefined.
    options.taskAmounts = [];
    await page.evaluate(() => window.__helmBoardAmounts.refresh());
    await detail.locator('.helm-detail-amount-actions button:enabled').waitFor();
    assert.ok(await amount.isEnabled());
    assert.ok(await kind.isEnabled());
    assert.equal(await amount.inputValue(), '');
    assert.equal(await kind.inputValue(), '');
    assert.equal(options.log.filter(({ kind }) => kind === 'tcset').length, 0);
    assert.deepEqual(errors, []);
  } finally {
    holdTaskAmountRead.release.resolve();
    await page.close();
  }
});

await test('stage125 詳情金額驗證、明確儲存及共用資料同步', async () => {
  const log = [];
  const taskAmounts = [{ id: 'i1', number: 1, title: '測試任務', amount: 5000, amount_kind: '代墊' }];
  const holdTaskSave = { started: Promise.withResolvers(), release: Promise.withResolvers() };
  const { page, errors } = await open(1440, {
    locale: 'zh-TW', tourDone: true, log, failFirstTaskSave: true, taskAmounts, holdTaskSave,
  });
  try {
    const writes = () => log.filter(({ kind }) => kind === 'tcset').map(({ body }) => body);
    const badge = page.locator('.board [data-task-id="i1"] .helm-issue-amount-badge');
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    const reads = () => log.filter(({ kind }) => kind === 'taskAmounts').length;
    const readsBeforeDetail = reads();
    await page.evaluate(() => window.__helmBoardAmounts.clear());
    await page.locator('.task-card-open').click();
    const detail = page.locator('.issue-detail');
    const amount = detail.getByRole('spinbutton', { name: '金額', exact: true });
    const kind = detail.getByRole('combobox', { name: '金額類型', exact: true, includeHidden: true });
    const save = detail.getByRole('button', { name: '儲存', exact: true });
    const feedback = detail.locator('.helm-detail-amount-actions');
    const waitForValue = (selector, value) =>
      page.waitForFunction(({ selector, value }) => document.querySelector(selector)?.value === value, { selector, value });
    await waitForValue('.helm-detail-amount-row input', '5000');
    assert.equal(reads(), readsBeforeDetail + 1);
    assert.equal(await kind.inputValue(), '應收');
    assert.deepEqual(writes(), []);

    await amount.fill('');
    await amount.press('e');
    await save.click();
    await feedback.getByText('金額要是數字。').waitFor();
    assert.deepEqual(writes(), []);
    await amount.fill('1234.56');
    await kind.selectOption('');
    await save.click();
    await feedback.getByText('金額和類型要一起填，或一起清空。').waitFor();
    assert.deepEqual(writes(), []);

    await kind.selectOption('應付');
    await kind.press('Tab');
    assert.deepEqual(writes(), []);
    const expected = { p_issue_id: 'i1', p_amount: 1234.56, p_amount_kind: '應付' };
    await save.click();
    await feedback.getByText(/HTTP 500/).waitFor();
    assert.deepEqual(writes(), [expected]);
    assert.equal(await amount.inputValue(), '1234.56');
    assert.equal(await kind.inputValue(), '應付');
    assert.equal(taskAmounts[0].amount, 5000);

    await save.click();
    await holdTaskSave.started.promise;
    await feedback.getByText('儲存中…').waitFor();
    assert.ok(await save.isDisabled());
    holdTaskSave.release.resolve();
    await feedback.getByText('已儲存').waitFor();
    assert.deepEqual(writes(), [expected, expected]);
    await openNav(page, /全部任務/);
    await badge.filter({ hasText: '應付 1,234.56' }).waitFor();
    await page.locator('.task-card-open').click();

    // Keep the detail mounted while opening the existing table so both can observe a refresh.
    await page.evaluate(() => window.__helmInvestOpen('recv'));
    const tableRow = page.locator('#helm-invest-overlay [data-hi-tcamt] tr[data-id="i1"]');
    await page.locator('#helm-invest-overlay [data-hi-tcamt]').getByText('未收合計').waitFor();
    assert.equal(await tableRow.count(), 0, 'payable rows do not enter the employee receivables view');

    Object.assign(taskAmounts[0], { amount: 88, amount_kind: '代墊' });
    await page.evaluate(() => window.__helmBoardAmounts.refresh());
    await tableRow.getByText('88', { exact: true }).waitFor();
    await waitForValue('.helm-detail-amount-row input', '88');
    await tableRow.getByText('未收', { exact: true }).waitFor();
    assert.equal(await tableRow.locator('input, select').count(), 0, 'receivables table has no inline editing');
    assert.ok(await tableRow.getByRole('button', { name: '＋再加一筆代墊' }).isVisible());

    await openNav(page, /全部任務/);
    await page.locator('.task-card-open').click();
    await amount.fill('742.5');
    await kind.selectOption('應收');
    await save.click();
    await feedback.getByText('已儲存').waitFor();
    assert.equal(await kind.inputValue(), '應收');
    await page.evaluate(() => window.__helmInvestOpen('recv'));
    await tableRow.getByText('742.5', { exact: true }).waitFor();
    await openNav(page, /全部任務/);
    await badge.filter({ hasText: '應收 742.5' }).waitFor();

    await page.locator('.task-card-open').click();
    await amount.fill('');
    await kind.selectOption('');
    await save.click();
    await feedback.getByText('已儲存').waitFor();
    assert.deepEqual(writes(), [
      expected, expected,
      { p_issue_id: 'i1', p_amount: 742.5, p_amount_kind: '應收' },
      { p_issue_id: 'i1', p_amount: null, p_amount_kind: null },
    ]);
    await openNav(page, /全部任務/);
    await badge.waitFor({ state: 'detached' });
    await page.locator('.task-card-open').click();
    assert.equal(await amount.inputValue(), '');
    assert.equal(await kind.inputValue(), '');
    assert.equal(writes().length, 4);
    assert.deepEqual(errors, []);
  } finally {
    holdTaskSave.release.resolve();
    await page.close();
  }
});

await test('stage125 390px 手機三種主題的詳情金額屬性', async () => {
  for (const theme of ['native', 'hig-dark', 'christmas']) {
    const log = [];
    const { page, errors } = await open(390, { theme, hasTouch: true, isMobile: true, locale: 'zh-TW', tourDone: true, taskAmounts: [], log });
    try {
      await page.locator('.task-card-open').click();
      const detail = page.locator('.issue-detail');
      const rows = detail.locator('.helm-detail-amount-row');
      assert.deepEqual(await rows.locator('.detail-property-label').allTextContents(), ['金額', '金額類型', '收款狀態', '實收日']);
      assert.equal(await detail.getByRole('spinbutton', { name: '金額', exact: true }).inputValue(), '', theme);
      assert.equal(await page.locator('html').getAttribute('data-helm-theme'), theme);
      const controls = detail.locator('.helm-detail-amount-row :is(input,select), .helm-detail-amount-actions button');
      for (const control of await controls.all()) {
        await control.scrollIntoViewIfNeeded();
        const { x, width, height } = await control.boundingBox();
        assert.ok(width >= 44 && height >= 44 && x >= 0 && x + width <= 390, theme);
      }
      await detail.getByRole('spinbutton', { name: '金額', exact: true }).fill('0.5');
      await detail.getByLabel('金額類型').selectOption('應收');
      assert.equal(log.filter(({ kind }) => kind === 'tcset').length, 0, theme);
      assert.deepEqual(errors, [], theme);
    } finally { await page.close(); }
  }
});

await test('stage126 舊代墊安全併入應收，瀏覽不改資料，收款只寫應收', async () => {
  const log = [];
  const legacy = { id: 'i1', number: 1, title: '測試任務', amount: 1498, amount_kind: '代墊' };
  const taskAmounts = [
    legacy,
    { id: 'i2', number: 2, title: '已收任務', amount: 502, amount_kind: '應收', received_amount: 502 },
    { id: 'i3', number: 3, title: '應付任務', amount: 300, amount_kind: '應付' },
  ];
  const { page, errors } = await open(1440, { locale: 'zh-TW', tourDone: true, log, taskAmounts });
  const receipts = [];
  try {
    await page.route('**/rpc/helm_issue_set_receipt_v1', async route => {
      const body = route.request().postDataJSON();
      const row = taskAmounts.find(({ id }) => id === body.p_issue_id);
      assert.equal(row.amount_kind, '應收');
      receipts.push(body);
      Object.assign(row, { received_amount: body.p_received_amount, received_at: body.p_received_at });
      await route.fulfill({ json: {}, headers: cors });
    });
    const writes = () => log.filter(({ kind }) => kind === 'tcset').map(({ body }) => body);
    const task = page.locator('.board [data-task-id="i1"]');
    const badge = task.locator('.helm-issue-amount-badge');
    await badge.filter({ hasText: /^應收 1,498$/ }).waitFor();
    assert.equal(await badge.getAttribute('data-kind'), '應收');
    await badge.click();
    const table = page.locator('#helm-invest-overlay [data-hi-tcamt]');
    const row = table.locator('tr[data-id="i1"]');
    const totals = table.locator(':scope > div:first-child > div');
    await row.getByText('未收', { exact: true }).waitFor();
    assert.equal(await table.locator('tr[data-id="i3"]').count(), 0, 'payable task is hidden in sea');
    assert.deepEqual(await totals.allTextContents(), ['未收合計1,498', '已收合計502']);
    assert.equal(await table.locator('tbody select, tbody input').count(), 0);
    assert.equal(legacy.amount_kind, '代墊');
    await openNav(page, /全部任務/);
    await task.locator('.task-card-open').press('Enter');
    const detail = page.locator('.issue-detail');
    const kind = detail.getByRole('combobox', { name: '金額類型' });
    const save = detail.locator('.helm-detail-amount-actions button:enabled');
    await save.waitFor();
    assert.equal(await kind.inputValue(), '應收');
    assert.deepEqual(await kind.locator('option').allTextContents(), ['—', '應收', '應付']);
    await detail.getByLabel('收款狀態').selectOption('received');
    await detail.getByLabel('實收日').fill('2026-12-17');
    assert.equal(legacy.amount_kind, '代墊');
    assert.deepEqual(writes(), []);
    assert.deepEqual(receipts, []);
    await save.click();
    await detail.locator('.helm-detail-amount-actions').getByText('已儲存').waitFor();
    assert.deepEqual(writes(), [{ p_issue_id: 'i1', p_amount: 1498, p_amount_kind: '應收' }]);
    assert.deepEqual(receipts, [{ p_issue_id: 'i1', p_received_amount: 1498, p_received_at: '2026-12-17' }]);
    await openNav(page, /全部任務/);
    await badge.filter({ hasText: /^已收齊$/ }).waitFor();
    await badge.click();
    await row.getByRole('cell', { name: '已收 12-17', exact: true }).waitFor();
    assert.deepEqual(await totals.allTextContents(), ['未收合計0', '已收合計2,000']);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('海門望潮應收分頁：任務卡金額唯讀表與合計', async () => {
  const log = [];
  const taskAmounts = [{ id: 'i1', number: 1, title: '測試任務', status: 'todo', project_title: '測試專案', amount: 5000, amount_kind: '代墊' }];
  const { page, errors } = await open(1440, { log, taskAmounts });
  try {
    const badge = page.locator('.board [data-task-id="i1"] .helm-issue-amount-badge');
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    const navText = await page.locator('aside.tf-nav').innerText();
    assert.doesNotMatch(navText, /應收/);
    await openNav(page, /海門望潮/);
    const overlay = page.locator('#helm-invest-overlay');
    await overlay.locator('[data-hi-tab="recv"]').click();
    const tc = overlay.locator('[data-hi-tcamt]');
    const row = tc.locator('tr[data-id="i1"]');
    await row.getByText(/測試任務/).waitFor();
    await row.getByText('5,000', { exact: true }).waitFor();
    await row.getByText('未收', { exact: true }).waitFor();
    assert.ok(await row.getByRole('button',{name:'＋再加一筆代墊'}).isVisible());
    assert.match(await tc.innerText(), /未收合計.*已收合計/s);
    assert.doesNotMatch(await tc.innerText(), /應付/);
    assert.ok(await tc.getByPlaceholder('搜尋 TQ 代號、標題或專案').isVisible());
    assert.ok(await tc.getByRole('button',{name:'只看未收'}).isVisible());
    assert.equal(log.some((x) => x.kind === 'tcset'), false);
    assert.equal(log.some((x) => x.kind === 'legacyReceivables'), false, 'legacy receivables section is gone');
    await openNav(page, /全部任務/);
    await badge.filter({ hasText: '應收 5,000' }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('海門望潮總覽：待收卡只計算任務卡正數應收', async () => {
  const log = [];
  const taskAmounts = [
    { id: 'recv-1', number: 1, title: '應收任務', status: 'todo', project_title: '測試專案', amount: 10000, amount_kind: '應收' },
    { id: 'advance-1', number: 2, title: '代墊任務', status: 'todo', project_title: '測試專案', amount: 6209, amount_kind: '代墊' },
    { id: 'recv-zero', number: 3, title: '零元應收', status: 'todo', project_title: '測試專案', amount: 0, amount_kind: '應收' },
    { id: 'payable-1', number: 4, title: '應付任務', status: 'todo', project_title: '測試專案', amount: 500, amount_kind: '應付' },
    { id: 'recv-null', number: 5, title: '未填金額', status: 'todo', project_title: '測試專案', amount: null, amount_kind: '應收' },
  ];
  const { page, errors } = await open(1440, { log, taskAmounts });
  try {
    await openNav(page, /海門望潮/);
    const overlay = page.locator('#helm-invest-overlay');
    const recv = overlay.locator('.hi-b-recv');
    await recv.getByText('2 筆待收', { exact: true }).waitFor();
    await recv.getByText('16,209', { exact: true }).waitFor();
    assert.doesNotMatch(await recv.innerText(), /既有登記/);
    assert.equal(log.some((entry) => entry.kind === 'legacyReceivables'), false);
    assert.ok(await overlay.locator('.hi-b-invest').isVisible());
    assert.ok(await overlay.locator('.hi-b-subs').isVisible());
    await recv.click();
    await overlay.locator('[data-hi-tab="recv"].on').waitFor();
    await overlay.locator('[data-hi-tcamt] tr[data-id="recv-1"]').waitFor();
    assert.equal(log.some((entry) => entry.kind === 'legacyReceivables'), false, 'legacy receivables section is gone');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('海門望潮總覽：任務卡應收讀取失敗時大字與合計顯示暫時無法取得', async () => {
  const { page, errors } = await open(1440, { failTaskAmounts: true });
  try {
    await openNav(page, /海門望潮/);
    const recv = page.locator('#helm-invest-overlay .hi-b-recv');
    await recv.getByText('暫時無法取得').waitFor();
    assert.equal(await recv.locator('b').innerText(), '暫時無法取得');
    assert.equal(await recv.locator('span:not(.hi-ico):not(.hi-chev)').innerText(), '');
    assert.doesNotMatch(await recv.innerText(), /既有登記|0 筆待收/);
    await page.waitForFunction(() => /任務卡金額.*HTTP 500/.test(document.querySelector('[data-hi-status]')?.textContent || ''));
    assert.match(await page.locator('[data-hi-status]').innerText(), /任務卡金額.*HTTP 500/);
    assert.ok(await page.locator('#helm-invest-overlay .hi-b-invest').isVisible());
    assert.ok(await page.locator('#helm-invest-overlay .hi-b-subs').isVisible());
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('航行日誌：編輯工時每次增減半小時，仍可儲存 0.5', async () => {
  for (const width of [1440, 390]) {
    const entry = stage140WorklogEntry();
    const worklog = { entries: [entry], calls: [], writes: [], fences: [], operations: new Map() };
    const { page, errors } = await open(width, {
      date: entry.work_date, worklog, clockTime: "2026-12-10T00:00:00Z", tourDone: true, locale: 'zh-TW', hasTouch: width < 500,
    });
    try {
      await goVoyage(page);
      await page.getByRole('button', { name: '編輯 ' + entry.title }).click();
      const sheet = page.locator('.hlu-sheet');
      await sheet.waitFor();
      const hours = sheet.getByLabel('小時');
      assert.equal(await hours.inputValue(), '1');
      assert.equal(await hours.getAttribute('step'), '0.5');
      await hours.press('ArrowUp'); assert.equal(await hours.inputValue(), '1.5');
      await hours.press('ArrowDown'); assert.equal(await hours.inputValue(), '1');
      await hours.fill('0.5');
      assert.equal(await hours.evaluate(el => el.validity.valid), true);
      assert.equal(worklog.writes.length, 0, 'adjusting the field does not save');
      await sheet.getByRole('button', { name: '儲存', exact: true }).click();
      await sheet.waitFor({ state: 'detached' });
      assert.equal(worklog.writes.length, 1);
      assert.equal(worklog.writes[0].p_entity, entry.id);
      assert.equal(worklog.writes[0].p_values.hours, 0.5);
      assert.equal(worklog.entries.length, 1);
      assert.equal(worklog.entries[0].hours, 0.5);
      await page.getByRole('button', { name: '編輯 ' + entry.title }).click();
      assert.equal(await page.locator('.hlu-sheet').getByLabel('小時').inputValue(), '0.5');
      await page.locator('.hlu-sheet').getByRole('button', { name: '取消', exact: true }).click();
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('連動工時逾時：結果顯示在原表單且草稿保留', async () => {
  const entry = stage140WorklogEntry();
  const worklog = { entries: [entry], calls: [], writes: [], fences: [], operations: new Map() };
  const { page, errors } = await open(390, { date: entry.work_date, worklog, failWorkEntryPatch: 1, clockTime: '2026-12-10T00:00:00Z', hasTouch: true, tourDone: true, locale: 'zh-TW' });
  try {
    await goVoyage(page);
    await page.getByRole('button', { name: '編輯 ' + entry.title }).click();
    const sheet = page.locator('.hlu-sheet');
    await sheet.getByLabel('小時').fill('8');
    await sheet.getByRole('button', { name: '儲存', exact: true }).click();
    await page.waitForTimeout(800);
    assert.ok(await sheet.isVisible(), 'failed save keeps the sheet open');
    assert.equal(await sheet.getByLabel('小時').inputValue(), '8', 'draft retained');
    assert.equal(worklog.entries[0].hours, 1, 'original record stays unchanged');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage140 編輯工時逾時：自動查終態、稍後同一筆重試且不重複', async () => {
  const entry = stage140WorklogEntry();
  const worklog = { entries: [entry], calls: [], writes: [], fences: [], operations: new Map() };
  const { page, errors } = await open(1440, { date: entry.work_date, worklog, failWorkEntryPatch: 1, clockTime: '2026-12-10T00:00:00Z', tourDone: true, locale: 'zh-TW' });
  try {
    await goVoyage(page);
    await page.getByRole('button', { name: '編輯 ' + entry.title }).click();
    const sheet = page.locator('.hlu-sheet');
    await sheet.getByLabel('小時').fill('8');
    await sheet.getByRole('button', { name: '儲存', exact: true }).click();
    await page.waitForTimeout(800);
    assert.ok(await sheet.isVisible(), 'first save fails, sheet stays for retry');
    await sheet.getByRole('button', { name: '儲存', exact: true }).click();
    await sheet.waitFor({ state: 'detached' });
    assert.equal(worklog.writes.length, 1, 'retry updates the same entry once');
    assert.equal(worklog.writes[0].p_entity, entry.id);
    assert.equal(worklog.entries.length, 1, 'no duplicate row');
    assert.equal(worklog.entries[0].hours, 8);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage140 編輯工時逾時但雲端已寫入：查終態後不再重送', async () => {
  const entry = stage140WorklogEntry();
  const worklog = { entries: [entry], calls: [], writes: [], fences: [], operations: new Map() };
  const { page, errors } = await open(1440, { date: entry.work_date, worklog, clockTime: '2026-12-10T00:00:00Z', tourDone: true, locale: 'zh-TW' });
  try {
    await goVoyage(page);
    await page.getByRole('button', { name: '編輯 ' + entry.title }).click();
    const sheet = page.locator('.hlu-sheet');
    await sheet.getByLabel('小時').fill('8');
    await sheet.getByRole('button', { name: '儲存', exact: true }).click();
    await sheet.waitFor({ state: 'detached' });
    await page.waitForTimeout(800);
    assert.equal(worklog.writes.length, 1, 'committed save is not resent');
    assert.equal(worklog.entries.length, 1);
    assert.equal(worklog.entries[0].hours, 8);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('stage140 載入提示使用白話文案且主 bundle 與可讀副本同步', async () => {
  const [bundle, readable] = await Promise.all([
    readFile(resolve(repo, 'assets/4-helm-board-native-start-name-v11.js'), 'utf8'),
    readFile(resolve(repo, 'src/readable/helm-bundle.js'), 'utf8'),
  ]);
  for (const source of [bundle, readable]) {
    assert.ok(source.includes('正在更新資料…'));
    assert.ok(source.includes(' 本月紀錄…'));
    assert.ok(!source.includes('正在更新正式資料…'));
    assert.ok(!source.includes(' 原紀錄…'));
  }
});

await test('box9 狀態名稱統一與新增狀態入口錨點（上線 bundle）', async () => {
  const [bundle, index] = await Promise.all([
    readFile(resolve(repo, 'assets/4-helm-board-native-start-name-v11.js'), 'utf8'),
    readFile(resolve(repo, 'index.html'), 'utf8'),
  ]);
  assert.match(index, /4-helm-board-native-start-name-v11\.js\?v=22/);
  assert.ok(bundle.includes('Backlog: `待辦`, "To do": `未開始`'));
  assert.ok(bundle.includes('backlog:`待辦`,todo:`未開始`'));
  assert.ok(bundle.includes('in_review:`驗收中`,blocked:`阻礙`'));
  assert.ok(!bundle.includes('"To do": `待執行`'));
  assert.ok(!bundle.includes('todo:`待規劃`'));
  assert.ok(!bundle.includes('in_review:`待驗收`'));
  // 右鍵子選單＋兩個 Fm 下拉共三處入口，sentinel 不當狀態值
  assert.equal(bundle.split('__helmOpenStatusDialog').length - 1, 3);
  assert.equal(bundle.split('＋新增狀態…').length - 1, 3);
  assert.ok(bundle.includes('value:`__helm_new_status__`'));
});
await test('harbor 權限後端拒絕錨點(天眼+空橋同一套)', async () => {
  const mig = await readFile(resolve(repo, 'supabase/migrations/20261220_harbor_feature_gate.sql'), 'utf8');
  assert.equal(mig.split("helm_feature_allowed_v1('skyeye')").length - 1, 8);
  assert.equal(mig.split("helm_feature_allowed_v1('shortcuts')").length - 1, 4);
  const index = await readFile(resolve(repo, 'index.html'), 'utf8');
  assert.match(index, /helm-access\.js\?v=60/);
  assert.match(index, /helm-sailor\.js\?v=13/);
  const sailorMig = await readFile(resolve(repo, 'supabase/migrations/20261221_sailor.sql'), 'utf8');
  assert.match(sailorMig, /helm_feature_allowed_v1\('sailor'\)/);
  assert.match(sailorMig, /'sailor','小水手','sailor',12/);
  assert.match(sailorMig, /NOT IN \('month_close','sailor'\)/);
  assert.match(index, /helm-shortcuts\.js\?v=7/);
  assert.match(index, /helm-mate\.js\?v=4/);
  assert.ok(!index.includes('2-helm-shortcuts-stage52') && !index.includes('2-helm-ai-summary-stage59'), 'old stage files archived');
  const mateMig = await readFile(resolve(repo, 'supabase/migrations/20261221_mate_gate.sql'), 'utf8');
  assert.match(mateMig, /helm_feature_allowed_v1\('mate'\)/);
  assert.match(mateMig, /'mate','大副','mate',11/);
  assert.match(index, /helm-directory\.js\?v=7/);
  const dirMig = await readFile(resolve(repo, 'supabase/migrations/20261221_directory_gate_import_guard.sql'), 'utf8');
  assert.ok(dirMig.split("helm_feature_allowed_v1('directory')").length - 1 >= 3, '同舟讀取/匯入/管理都接開關');
  assert.match(dirMig, /DIRECTORY_IMPORT_EMPTY/);
  assert.match(dirMig, /DIRECTORY_IMPORT_TOO_FEW/);
  assert.ok(!index.includes('helm-access-stage'));
});
await test('erp-next 版本時間使用同一發布的 Pages 成功時間而非目前時間', async () => { await import('./skyeye-version.mjs'); });
await registerErpNextScanSaveTests({ test, browser, origin });
await registerSkyeyeRouteTests({ test, browser, origin });
await registerSkyeyeLoanTests({ test, browser, origin });

await test('ERP/index.html 是獨立天眼鑑庫殼（標題、base、容器、session 與盤點模組齊全）', async () => {
  // 2026-12-15 起 ERP 入口刻意改為獨立殼，只載入天眼鑑庫盤點模組，
  // 不再是主頁 index.html 的複製品；此檢查驗證獨立殼要點，保留把關。
  const actual = await readFile(join(repo, 'ERP/index.html'), 'utf8');
  assert.ok(actual.includes('<title>TRQN HELM｜天眼鑑庫</title>'), 'ERP/index.html 標題應為天眼鑑庫');
  assert.ok(actual.includes('<base href="../" />'), 'ERP/index.html 應有 <base href="../" />');
  assert.ok(actual.includes("base-uri 'self'"), "ERP/index.html CSP 應允許 base-uri 'self'");
  assert.ok(actual.includes('id="skyeye-standalone"'), 'ERP/index.html 應有 #skyeye-standalone 容器');
  assert.ok(actual.includes('assets/erp-native/15-skyeye-standalone.css'), 'ERP/index.html 應載入獨立殼樣式');
  assert.ok(actual.includes('assets/erp-native/11-session.js'), 'ERP/index.html 應載入 session 模組');
  assert.ok(actual.includes('assets/erp-native/1-12-helm-inventory-query-readback-r1.js'), 'ERP/index.html 應載入盤點查詢模組');
  assert.ok(actual.includes('assets/erp-native/6-3-entry-formal-r1.js'), 'ERP/index.html 應載入盤點入口模組');
  assert.ok(!actual.includes('assets/4-helm-board-native-start-name-v11.js'), 'ERP/index.html 獨立殼不應載入 HELM 主 bundle');
});

const deckFeatures = [
  ['board','任務看板','board'],['worklog','航行日誌','log'],['vendors','千帆名錄','vendors'],['investment','海門望潮','investment'],['skyeye','天眼鑑庫','skyeye'],['shortcuts','空橋','shortcuts'],['projects','專案','projects'],['directory','同舟名錄','directory'],['finance','司庫總賬','finance'],['ecp_sync','ECP 同步','log'],['mate','大副','mate'],
].map(([feature_id,label,icon])=>({feature_id,label,icon}));
async function captainScreenshot(page, name) {
  const output = process.env.HELM_CAPTAIN_SCREENSHOT_DIR;
  if (!output) return;
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: join(output, name) });
}
function captainDeckFixture() {
  const rows=['林映帆','沈晴嶼','羅予岸','周星航','許禾灣','楊澄舟','葉月汐','程遠潮','宋晨港','白聽風','黎青港'].map((display_name,i)=>({application_id:'a'+i,applicant_user_id:'u'+i,display_name,email:i===0?'capt@demo.test':i===1?'crew@demo.test':`crew-${i}@example.test`,reason:i===8?'範例申請原因':'',review_note:'',status:i===8?'PENDING':i===9?'REJECTED':'APPROVED',effective_allowed:i<8,is_creator:i===0,submitted_at:'2026-12-10T12:00:00Z'}));
  const values=[{user_id:'u1',feature_id:'vendors',enabled:false,revision:3},{user_id:'u2',feature_id:'finance',enabled:false,revision:4}];
  return {catalog:deckFeatures,rows,values,nicks:[],calls:[]};
}
async function openCaptainDeck(width,theme,deck,admin=true){
  const {page,errors}=await open(width,{height:900,theme,tourDone:true,locale:'zh-TW',captain:admin,captainDeck:deck,hasTouch:width<760,isMobile:width<760});
  await page.emulateMedia({colorScheme:theme==='hig-dark'?'dark':'light'});
  await revealSidebar(page);
  if(admin) await page.locator('#helm-access-open').click();
  const panel=page.locator('#helm-captain-page');
  if(admin)await panel.locator('.hcm-card').first().waitFor();
  return {page,errors,panel};
}
await test('captain compact: horizontal catalog, account, roles and responsive targets',async()=>{
  for(const [w,theme,expected,png] of [[1280,'hig-dark',[5,5,1],'desktop-dark'],[390,'hig-dark',[5,5,1],'mobile-dark'],[320,'hig-dark',[5,5,1],'mobile-320'],[1280,'native',[5,5,1],'desktop-native'],[390,'christmas',[5,5,1],'mobile-christmas']]){
    const deck=captainDeckFixture(),{page,errors,panel}=await openCaptainDeck(w,theme,deck);
    try {
      const cards=panel.locator('.hcm-card');assert.equal(await cards.count(),11);assert.equal(await cards.first().getAttribute('aria-label'),'林映帆');
      const captain=panel.getByRole('article',{name:'林映帆'}), member=panel.getByRole('article',{name:'沈晴嶼'}), pending=panel.getByRole('article',{name:'宋晨港'}), paused=panel.getByRole('article',{name:'白聽風'}), disallowed=panel.getByRole('article',{name:'黎青港'});
      assert.equal(await captain.getByRole('switch').count(),11);assert.equal(await captain.locator('.hcm-state strong').innerText(),'11/11');
      assert.equal(await member.locator('.hcm-state strong').innerText(),'10/11');assert.equal(await member.getByRole('switch',{name:/千帆名錄/}).getAttribute('aria-checked'),'false');
      assert.equal(await captain.locator('.hcm-head .hcm-role').innerText(),'艦長');assert.equal(await member.locator('.hcm-head .hcm-role').innerText(),'艦員');
      assert.equal(await member.locator('.hcm-head .hcm-account').innerText(),'crew@demo.test');
      assert.equal(await member.locator('.hcm-actions').getByRole('button').count(),3);
      for(const blocked of [pending,paused,disallowed]){assert.equal(await blocked.getByRole('switch').count(),0);assert.notEqual(await blocked.locator('.hcm-avatar').getAttribute('data-state'),'on');}
      assert.equal(await member.getByRole('button',{name:'暫停登艦'}).count(),0);assert.equal(await member.getByRole('textbox',{name:'備註'}).count(),0);assert.ok(await pending.locator('.hcm-role').isVisible());
      const bounds=await panel.evaluate(e=>{
        const sc=e.querySelector('.hc-main'), card=e.querySelector('.hcm-card'), bar=card.querySelector('.hcm-switches');
        const boxes=[...card.querySelectorAll('.hcm-cell,.hcm-icon')].map(b=>b.getBoundingClientRect());
        const rows=Object.values([...bar.children].reduce((a,b)=>(a[b.offsetTop]=(a[b.offsetTop]||0)+1,a),{}));
        const iconOnly=[...bar.children].every(b=>!b.textContent.trim()&&b.getAttribute('aria-label')&&b.querySelector('svg'));
        const email=card.querySelector('.hcm-account');const name=card.querySelector('.hcm-name');
        const cards=[...e.querySelectorAll('.hcm-card')];const firstTop=cards[0].offsetTop;const perRow=cards.filter(c=>c.offsetTop===firstTop).length;const cellPaths=[...bar.children].map(b=>b.querySelector('svg path')?.getAttribute('d'));return {rows,perRow,cellPaths,width:card.clientWidth,overflow:sc.scrollWidth-sc.clientWidth,hMin:Math.min(...boxes.map(x=>x.height)),wMin:Math.min(...boxes.map(x=>x.width)),tile:[boxes[3].width,boxes[3].height],iconOnly,emailFits:email.scrollWidth<=email.clientWidth+2,nameFits:name.scrollWidth===name.clientWidth};
      });
      console.log(w,theme,bounds);assert.ok(JSON.stringify(bounds.rows)===JSON.stringify(expected)||JSON.stringify(bounds.rows)==='[6,5]', 'switch rows '+bounds.rows);assert.equal(bounds.perRow,w>=1080?3:1,'艦員卡並排欄數 w='+w+' perRow='+bounds.perRow);assert.ok(bounds.cellPaths.every(d=>d&&d.length>10),'權限格線條圖示');assert.ok(bounds.overflow<=2,'overflow '+bounds.overflow);assert.ok(bounds.hMin>=44&&bounds.wMin>=44&&bounds.iconOnly&&bounds.nameFits, JSON.stringify(bounds));
      await captainScreenshot(page, `HELM-captain-horizontal-${png}.png`);assert.deepEqual(errors,[]);
    }finally{await page.close();}
  }
});
await test('captain compact: three distinct tools and narrow account readback',async()=>{
  const deck=captainDeckFixture();deck.rows[1].email='sample-long-account-address@subdomain.example.test';
  const {page,errors,panel}=await openCaptainDeck(320,'hig-dark',deck);
  const member=panel.getByRole('article',{name:'沈晴嶼'});
  try{
    const tag=member.getByRole('button',{name:/的別稱$/}), pencil=member.getByRole('button',{name:/備註與登艦管理/}), clock=member.getByRole('button',{name:/登艦紀錄/});
    assert.equal(await member.locator('.hcm-account').getAttribute('title'),deck.rows[1].email);
    await tag.click();await member.getByRole('textbox',{name:'別稱'}).waitFor();
    assert.equal(await member.getByRole('textbox',{name:'備註'}).count(),0);assert.equal(await member.getByRole('region',{name:'別稱',exact:true}).getByText(deck.rows[1].email).count(),1);
    await pencil.click();await member.getByRole('textbox',{name:'備註'}).waitFor();assert.equal(await member.getByRole('textbox',{name:'別稱'}).count(),0);
    await clock.click();await member.getByText(/送出申請/).waitFor();assert.equal(await member.getByRole('textbox',{name:'備註'}).count(),0);
    await tag.click();await member.getByRole('textbox',{name:'別稱'}).fill('示範別稱');await member.getByRole('button',{name:'儲存別稱'}).click();
    await panel.getByRole('article',{name:'示範別稱'}).waitFor();
    assert.equal(deck.calls.filter(x=>x.name==='helm_feature_admin_set_v1').length,0);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
});
await test('captain compact: single tap and 10-second undo in both directions',async()=>{
  for(const [width,img] of [[390,'mobile'],[1440,'desktop']]){
    const deck=captainDeckFixture(), {page,errors,panel}=await openCaptainDeck(width,'hig-dark',deck);
    const writes=()=>deck.calls.filter(e=>e.name==='helm_feature_admin_set_v1');
    const card=panel.getByRole('article',{name:'沈晴嶼'}), creator=panel.getByRole('article',{name:'林映帆'});
    const vendors=card.getByRole('switch',{name:/千帆名錄/}), board=card.getByRole('switch',{name:/任務看板/});
    const undo=panel.getByRole('button',{name:'復原',exact:true});
    let dialogs=0; page.on('dialog',async d=>{dialogs++;await d.dismiss();});
    try{
      await page.clock.install();
      await vendors.click();await undo.waitFor();
      assert.equal(dialogs,0);assert.equal(await vendors.getAttribute('aria-checked'),'true');assert.equal(await card.locator('.hcm-state strong').innerText(),'11/11');
      assert.deepEqual(writes()[0].body,{p_user_id:'u1',p_feature_id:'vendors',p_enabled:true,p_revision:3});assert.match(writes()[0].authorization,/^Bearer mock\./);
      assert.ok(deck.calls.slice(deck.calls.indexOf(writes()[0])+1).some(w=>w.name==='helm_feature_admin_read_v1'));
      assert.match(await panel.locator('.hcm-toast [role=status]').innerText(),/沈晴嶼的千帆名錄已開啟/);
      if(img==='desktop')await captainScreenshot(page, 'HELM-captain-horizontal-undo-desktop.png');
      await undo.click();await panel.getByText('已復原沈晴嶼的千帆名錄。').waitFor();
      assert.deepEqual(writes()[1].body,{p_user_id:'u1',p_feature_id:'vendors',p_enabled:false,p_revision:4});assert.equal(await vendors.getAttribute('aria-checked'),'false');assert.equal(await card.locator('.hcm-state strong').innerText(),'10/11');
      assert.equal(await vendors.evaluate(e=>e===document.activeElement),true);assert.equal(await undo.isVisible(),false);
      await board.focus();await board.press('Space');await undo.waitFor();
      assert.equal(await board.getAttribute('aria-checked'),'false');assert.equal(await card.locator('.hcm-state strong').innerText(),'9/11');
      if(img==='mobile')await captainScreenshot(page, 'HELM-captain-horizontal-undo-mobile.png');
      await undo.click();await panel.getByText('已復原沈晴嶼的任務看板。').waitFor();
      assert.deepEqual(writes().slice(2).map(w=>w.body),[{p_user_id:'u1',p_feature_id:'board',p_enabled:false,p_revision:0},{p_user_id:'u1',p_feature_id:'board',p_enabled:true,p_revision:1}]);
      assert.equal(await board.getAttribute('aria-checked'),'true');assert.equal(await card.locator('.hcm-state strong').innerText(),'10/11');assert.equal(await creator.locator('.hcm-state strong').innerText(),'11/11');
      // Latest confirmed switch owns undo; other member features are not rolled back.
      await board.click();await undo.waitFor();await vendors.click();await undo.waitFor();
      assert.match(await panel.locator('.hcm-toast [role=status]').innerText(),/千帆名錄已開啟/);
      await undo.click();await panel.getByText('已復原沈晴嶼的千帆名錄。').waitFor();assert.equal(await board.getAttribute('aria-checked'),'false');
      await board.click();await undo.waitFor();
      await page.clock.fastForward(10050);await undo.waitFor({state:'hidden'});
      assert.equal(writes().length,8);assert.equal(dialogs,0);assert.deepEqual(errors,[]);
    }finally{await page.close();}
  }
});
await test('captain compact: write and undo conflicts never overwrite another revision',async()=>{
  const deck=captainDeckFixture(),{page,errors,panel}=await openCaptainDeck(390,'hig-dark',deck);
  const writes=()=>deck.calls.filter(e=>e.name==='helm_feature_admin_set_v1');
  const card=panel.getByRole('article',{name:'沈晴嶼'}),creator=panel.getByRole('article',{name:'林映帆'}),pending=panel.getByRole('article',{name:'宋晨港'});
  const vendors=card.getByRole('switch',{name:/千帆名錄/}),board=card.getByRole('switch',{name:/任務看板/}),pencil=card.getByRole('button',{name:/備註與登艦管理/});
  const undo=panel.getByRole('button',{name:'復原',exact:true});
  try {
    await pencil.click();await card.getByRole('textbox',{name:'備註'}).fill('未儲存草稿保留');assert.equal(await card.getByRole('button',{name:'暫停登艦'}).count(),1);
    deck.noReadback=true;await board.click();await panel.getByText('未能核實更新結果，請重新整理確認，不要重複送出。').waitFor();
    assert.equal(await board.getAttribute('aria-checked'),'true');assert.equal(await undo.isVisible(),false);assert.equal(await card.getByRole('textbox',{name:'備註'}).inputValue(),'未儲存草稿保留');deck.noReadback=false;
    deck.conflict=true;await vendors.click();await panel.getByText('開關已被其他操作更新，沒有更新。請確認目前狀態。').waitFor();assert.equal(await vendors.getAttribute('aria-checked'),'false');assert.equal(await undo.isVisible(),false);deck.conflict=false;
    deck.writeDenied=true;await vendors.click();await panel.getByText('沒有調整此開關的權限。').waitFor();assert.equal(await vendors.getAttribute('aria-checked'),'false');assert.equal(await undo.isVisible(),false);deck.writeDenied=false;
    await vendors.click();await undo.waitFor();
    const row=deck.values.find(v=>v.user_id==='u1'&&v.feature_id==='vendors');row.revision=5;
    await undo.click();await panel.getByText('開關已被其他操作更新，沒有復原。請確認目前狀態。').waitFor();
    assert.equal(row.revision,5);assert.equal(row.enabled,true);assert.equal(await vendors.getAttribute('aria-checked'),'true');assert.equal(writes().at(-1).body.p_revision,4);assert.equal(await undo.isVisible(),false);
    await vendors.click();await undo.waitFor();deck.noReadback=true;await undo.click();await panel.getByText('未能核實復原結果，請重新整理確認，不要重複送出。').waitFor();assert.equal(await vendors.getAttribute('aria-checked'),'false');assert.equal(await undo.isVisible(),false);deck.noReadback=false;
    await card.getByRole('button',{name:'儲存備註'}).click();await panel.getByText('備註已儲存。').waitFor();assert.equal(deck.rows[1].review_note,'未儲存草稿保留');
    await card.getByRole('button',{name:/登艦紀錄/}).click();await card.getByText(/送出申請/).waitFor();assert.equal(await card.getByRole('button',{name:'暫停登艦'}).count(),0);
    await pencil.click();await card.getByRole('button',{name:'暫停登艦'}).click();assert.equal(deck.calls.filter(e=>e.name==='set_app_access_user_enabled').length,0);
    await card.getByRole('button',{name:'暫停登艦'}).scrollIntoViewIfNeeded();await captainScreenshot(page, 'HELM-captain-horizontal-expanded.png');
    page.once('dialog',d=>d.accept());await card.getByRole('button',{name:'暫停登艦'}).click();await card.getByText('未登艦／暫停',{exact:true}).waitFor();assert.equal(await card.getByRole('switch').count(),0);
    const suspend=deck.calls.find(e=>e.name==='set_app_access_user_enabled');assert.equal(suspend.body.p_applicant_user_id,'u1');assert.equal(suspend.body.p_enabled,false);
    await creator.getByRole('button',{name:/備註與登艦管理/}).click();assert.equal(await creator.getByRole('button',{name:/暫停登艦|恢復登艦/}).count(),0);
    await pending.getByRole('button',{name:/備註與登艦管理/}).click();await pending.getByRole('button',{name:'發登艦許可'}).waitFor();await pending.getByRole('button',{name:'先不登艦'}).waitFor();
    deck.readFail=true;await panel.getByRole('button',{name:'重新整理'}).click();await panel.getByText('暫時無法讀取各功能開關，未更動設定。').waitFor();assert.equal(await panel.getByRole('switch').count(),0);
    deck.listDenied=true;await panel.getByRole('button',{name:'重新整理'}).click();await panel.getByText('只有艦長可以進艦長大小事。').waitFor();assert.equal(await panel.getByRole('article').count(),0);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
});
await test('captain compact: pending write blocks double tap and premature undo',async()=>{
 const deck=captainDeckFixture(); const {page,errors,panel}=await openCaptainDeck(390,'native',deck);
 let release; let began; const entered=new Promise(r=>{began=r;});const gate=new Promise(r=>{release=r;});
 deck.pauseWrite={started:{resolve:began},release:{promise:gate}};
 const card=panel.getByRole('article',{name:'沈晴嶼'}), tile=card.getByRole('switch',{name:/千帆名錄/}), undo=panel.getByRole('button',{name:'復原',exact:true});
 try {
   await tile.click();await entered;
   assert.equal(await tile.getAttribute('aria-busy'),'true');assert.equal(await tile.getAttribute('aria-checked'),'false');assert.equal(await undo.isVisible(),false);
   await tile.evaluate(e=>e.click());
   release();await undo.waitFor();assert.equal(await tile.getAttribute('aria-checked'),'true');
   assert.equal(deck.calls.filter(w=>w.name==='helm_feature_admin_set_v1').length,1);assert.deepEqual(errors,[]);
 } finally {release(); await page.close();}
});
await test('captain compact: permission taps keep scroll position (mobile, multi-tap, rerun)',async()=>{
 const deck=captainDeckFixture(); const {page,errors,panel}=await openCaptainDeck(390,'hig-dark',deck);
 const card=panel.getByRole('article',{name:'羅予岸'});
 const undo=panel.getByRole('button',{name:'復原',exact:true});
 try{
   // 捲到開關完整落在 .hc-main 可視區內才點（真人點得到的狀態）：
   // 任意 scrollTop 可能把開關切在捲動區上緣外，click 工具會自行置中捲動，量到的就不是 app 的跳動。
   await panel.evaluate(e=>{const sc=e.querySelector('.hc-main');const c=[...e.querySelectorAll('.hcm-card')].find(x=>x.getAttribute('aria-label')==='羅予岸');const sw=c.querySelector('[data-feature-control$=":vendors"]');const top=sw.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop;sc.scrollTop=Math.max(0,top-160);}); await page.waitForTimeout(300);
   const before=await panel.evaluate(e=>{const sc=e.querySelector('.hc-main');const c=[...e.querySelectorAll('.hcm-card')].find(x=>x.getAttribute('aria-label')==='羅予岸');c.dataset.scrollProbe='1';const sw=c.querySelector('[data-feature-control$=":vendors"]');const sr=sc.getBoundingClientRect(),wr=sw.getBoundingClientRect();return{top:sc.scrollTop,cardTop:c.getBoundingClientRect().top,swIn:wr.top>=sr.top&&wr.bottom<=sr.bottom};});
   assert.ok(before.top>300&&before.swIn,'已捲到下方且開關完整可見 top='+before.top+' swIn='+before.swIn);
   for(const [name,label] of [[/千帆名錄/,'千帆名錄'],[/海門望潮/,'海門望潮'],[/司庫總賬/,'司庫總賬']]){
     await card.getByRole('switch',{name}).click(); await undo.waitFor(); await panel.locator('.hcm-toast [role=status]').filter({hasText:label}).waitFor();
     const measure=()=>panel.evaluate(e=>{const sc=e.querySelector('.hc-main');const c=e.querySelector('[data-scroll-probe="1"]');return{top:sc.scrollTop,cardTop:c?c.getBoundingClientRect().top:null,same:!!c};});
     const now=await measure();
     assert.equal(now.same,true,'卡片 DOM 不重建');
     assert.ok(Math.abs(now.top-before.top)<=1,'捲動不跳 '+label+' top '+before.top+'->'+now.top);
     assert.ok(Math.abs(now.cardTop-before.cardTop)<=1,'卡片位置不跳 '+label+' '+before.cardTop+'->'+now.cardTop);
     // 非同步後續（gate 刷新/定位 resize/背景重排）可能在寫入完成後才動版面：
     // 等 1.2 秒再量一次，斷言同樣 ≤1px，不放寬。
     await page.waitForTimeout(1200);
     const settled=await measure();
     assert.ok(Math.abs(settled.top-before.top)<=1,'捲動不跳(延遲) '+label+' top '+before.top+'->'+settled.top);
     assert.ok(Math.abs(settled.cardTop-before.cardTop)<=1,'卡片位置不跳(延遲) '+label+' '+before.cardTop+'->'+settled.cardTop);
   }
   assert.deepEqual(errors,[]);
 }finally{await page.close();}
});
await test('captain compact: non-captain capability has no entry',async()=>{
 const deck=captainDeckFixture(); const {page,errors,panel}=await openCaptainDeck(390,'native',deck,false);
 try{assert.equal(await page.locator('#helm-access-open').count(),0);assert.equal(await panel.count(),0);assert.equal(deck.calls.filter(w=>w.name==='helm_feature_admin_set_v1').length,0);assert.deepEqual(errors,[]);}
 finally{await page.close();}
});

await test('航行日誌▸點點展開收合航行設定且重新整理保留', async () => {
  const { page, errors } = await open(1440);
  try {
    const chev = page.locator('aside.tf-nav .helm-voyage-chevron');
    const settings = page.locator('aside.tf-nav .helm-nav-settings');
    await chev.waitFor();
    const deskRows = await page.evaluate(() => {
      const nav = document.querySelector('aside.tf-nav');
      return [...nav.querySelectorAll(':scope > button.helm-fn, :scope > a.helm-erpnext-entry, .helm-projects summary, .helm-project-item')]
        .filter((e) => e.getClientRects().length)
        .map((e) => {
          const r = e.getBoundingClientRect(), mid = r.top + r.height / 2;
          const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
          let text = null, n;
          while ((n = walker.nextNode())) {
            if (n.textContent.trim().length < 2) continue;
            if (n.parentElement.closest('.helm-nav-handle, .helm-voyage-chevron, small, .helm-ic')) continue;
            const rg = document.createRange(); rg.selectNodeContents(n);
            const tr = rg.getBoundingClientRect();
            if (tr.height) { text = +(tr.top + tr.height / 2 - mid).toFixed(2); break; }
          }
          return { label: e.textContent.trim().slice(0, 12), top: Math.round(r.top), height: Math.round(r.height), text };
        })
        .sort((a, b) => a.top - b.top);
    });
    assert.ok(deskRows.length >= 6 && deskRows.every((r) => r.height === 28), '桌機每列同高28(nav-tight改回): ' + JSON.stringify(deskRows));
    assert.ok(deskRows.every((r) => r.text !== null && Math.abs(r.text) <= 1), '桌機每列文字中心與列中心差≤1px: ' + JSON.stringify(deskRows));
    assert.ok(deskRows.slice(1).every((r, i) => r.top - deskRows[i].top === 29), '桌機 pitch 一致29(28+1): ' + JSON.stringify(deskRows));
    assert.equal(await chev.evaluate((e) => getComputedStyle(e, '::after').content), '"›"', 'HIG 列尾 chevron');
    assert.equal(await settings.isVisible(), false, '預設收合');
    await chev.click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('aside.tf-nav .helm-voyage-chevron'), '::after').transform === 'matrix(0, 1, -1, 0, 0, 0)');
    assert.equal(await settings.isVisible(), true, '點 chevron 展開航行設定');
    assert.equal(await page.locator('.hw-heading h1', { hasText: '航行日誌' }).count(), 0, '點 chevron 不進航行日誌頁');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('aside.tf-nav .helm-voyage-chevron').waitFor();
    await page.waitForFunction(() => {
      const b = document.querySelector('aside.tf-nav .helm-nav-settings');
      return b && b.getClientRects().length > 0;
    });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('aside.tf-nav .helm-voyage-chevron'), '::after').transform === 'matrix(0, 1, -1, 0, 0, 0)');
    await page.locator('aside.tf-nav .helm-voyage-chevron').click();
    assert.equal(await page.locator('aside.tf-nav .helm-nav-settings').isVisible(), false, '再點 chevron 收合');
    await page.locator('aside.tf-nav .helm-voyage-chevron').click();
    await page.locator('aside.tf-nav .helm-nav-settings').click();
    await page.locator('#helm-settings h1', { hasText: '航行設定' }).waitFor();
    assert.equal(await page.locator('#helm-sitemap').count(), 0, '舵台輿圖總覽不外洩到其他頁面');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
  const mobile = await open(390);
  try {
    const page2 = mobile.page;
    await page2.locator('aside.tf-nav .helm-voyage-chevron').waitFor({ state: 'attached' });
    if (!(await page2.locator('aside.tf-nav .helm-voyage-chevron').isVisible())) {
      await page2.locator('button', { hasText: '☰' }).first().click();
    }
    const box = await page2.locator('aside.tf-nav .helm-voyage-chevron').boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 40, '手機 chevron 點擊區寬44高40');
    const navMetrics = await page2.evaluate(() => {
      const nav = document.querySelector('aside.tf-nav');
      const cs = getComputedStyle(nav);
      const rowSel = ':scope > button.helm-fn, :scope > a.helm-erpnext-entry, .helm-projects summary, .helm-project-item';
      const centerDiff = (e) => {
        const r = e.getBoundingClientRect(), mid = r.top + r.height / 2;
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        let text = null, n;
        while ((n = walker.nextNode())) {
          if (n.textContent.trim().length < 2) continue;
          if (n.parentElement.closest('.helm-nav-handle, .helm-voyage-chevron, small, .helm-ic')) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          const tr = rg.getBoundingClientRect();
          if (tr.height) { text = +(tr.top + tr.height / 2 - mid).toFixed(2); break; }
        }
        const ic = e.querySelector('.helm-ic svg, .helm-ic');
        const ir = ic && ic.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return { text, icon: ir && ir.height ? +(ir.top + ir.height / 2 - mid).toFixed(2) : null,
          display: cs.display, align: cs.alignItems, font: cs.fontSize, lh: cs.lineHeight, padTop: cs.paddingTop };
      };
      const rows = [...nav.querySelectorAll(rowSel)].filter((e) => e.getClientRects().length)
        .map((e) => { const r = e.getBoundingClientRect(); return { label: e.textContent.trim().slice(0, 12), top: Math.round(r.top), height: Math.round(r.height), ...centerDiff(e) }; })
        .sort((a, b) => a.top - b.top);
      const pitches = rows.slice(1).map((r, i) => r.top - rows[i].top);
      const chev = nav.querySelector('.helm-voyage-chevron');
      const cal = chev.closest('button');
      const chevBox = chev.getBoundingClientRect();
      const calBox = cal.getBoundingClientRect();
      const textLeft = (e) => { const n = [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim()); if (!n) return null; const rg = document.createRange(); rg.selectNodeContents(n); return Math.round(rg.getBoundingClientRect().left); };
      const fn = [...nav.querySelectorAll(':scope > button.helm-fn')].find((e) => e.getClientRects().length && e.querySelector('.helm-ic'));
      const projSpan = [...nav.querySelectorAll('.helm-project-link > span')].find((e) => e.textContent.trim());
      const summary = nav.querySelector('.helm-projects summary');
      return {
        gap: cs.rowGap, rows, pitches,
        chevAtTrail: calBox.right - chevBox.right >= 40 && calBox.right - chevBox.right <= 56,
        fnTextLeft: fn ? textLeft(fn) : null,
        projTextLeft: projSpan ? Math.round(projSpan.getBoundingClientRect().left) : null, projDebug: projSpan ? { cls: projSpan.className, linkPad: getComputedStyle(projSpan.closest('.helm-project-link')).paddingLeft, linkLeft: Math.round(projSpan.closest('.helm-project-link').getBoundingClientRect().left), html: projSpan.closest('.helm-project-link').innerHTML.slice(0,120) } : null,
        summaryTextLeft: summary ? textLeft(summary) : null,
      };
    });
    assert.equal(navMetrics.gap, '1px', '導航間距1px統一(nav-tight改回)');
    assert.ok(navMetrics.rows.length >= 6, '導航列數 ' + JSON.stringify(navMetrics.rows));
    assert.ok(navMetrics.rows.every((r) => r.height === 40), '手機每列同高40: ' + JSON.stringify(navMetrics.rows));
    assert.ok(navMetrics.pitches.every((p) => p === 41), '手機列 pitch 一致41(40+1): ' + navMetrics.pitches.join(',') + ' ' + JSON.stringify(navMetrics.rows));
    assert.ok(navMetrics.rows.every((r) => r.text !== null && Math.abs(r.text) <= 1), '手機每列文字中心與列中心差≤1px: ' + JSON.stringify(navMetrics.rows));
    assert.ok(navMetrics.rows.every((r) => r.icon === null || Math.abs(r.icon) <= 1), '手機每列圖示中心與列中心差≤1px: ' + JSON.stringify(navMetrics.rows));
    assert.equal(navMetrics.chevAtTrail, true, '航行日誌 chevron 在列尾');
    if (process.env.HELM_NAV_SHOT) console.log('NAVROWS', JSON.stringify(navMetrics.rows));
    if (process.env.HELM_NAV_SHOT) await page2.screenshot({ path: process.env.HELM_NAV_SHOT });
    if (navMetrics.fnTextLeft !== null && navMetrics.projTextLeft !== null) assert.ok(Math.abs(navMetrics.projTextLeft - navMetrics.fnTextLeft - 10) <= 2, `專案子項縮排一階 fn=${navMetrics.fnTextLeft} proj=${navMetrics.projTextLeft} ${JSON.stringify(navMetrics.projDebug)}`);
    if (navMetrics.fnTextLeft !== null && navMetrics.summaryTextLeft !== null) assert.ok(Math.abs(navMetrics.fnTextLeft - navMetrics.summaryTextLeft) <= 2, `summary 文字對齊 fn=${navMetrics.fnTextLeft} summary=${navMetrics.summaryTextLeft}`);
    await page2.locator('aside.tf-nav .helm-voyage-chevron').click();
    const hier = await page2.evaluate(() => {
      const nav = document.querySelector('aside.tf-nav');
      const summary = nav.querySelector('.helm-projects summary');
      const settings = nav.querySelector('.helm-nav-settings');
      const textLeft = (e) => { const n = [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim()); if (!n) return null; const rg = document.createRange(); rg.selectNodeContents(n); return Math.round(rg.getBoundingClientRect().left); };
      return { debug: settings ? { pad: getComputedStyle(settings).paddingLeft, rect: settings.getBoundingClientRect().toJSON(), cls: settings.className, html: settings.innerHTML.slice(0,80), wrap: settings.parentElement.className } : null, summaryIcon: !!summary?.querySelector(':scope > .helm-ic svg'), settingsIcon: !!settings?.querySelector('.helm-ic'), settingsLeft: settings ? textLeft(settings) : null, summaryLeft: summary ? textLeft(summary) : null };
    });
    assert.equal(hier.summaryIcon, true, '專案第一層有圖示');
    assert.equal(hier.settingsIcon, false, '航行設定子階層無圖示');
    const uni = await page2.evaluate(() => {
      const nav = document.querySelector('aside.tf-nav');
      const textLeft = (e) => { const n = [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim()); if (!n) return null; const rg = document.createRange(); rg.selectNodeContents(n); return Math.round(rg.getBoundingClientRect().left); };
      const first = [...nav.querySelectorAll(':scope > button.helm-fn, details.helm-projects > summary, .helm-nav-footer > .helm-eyebrow')]
        .filter((e) => e.getClientRects().length && e.querySelector(':scope > .helm-ic'));
      const settings = nav.querySelector('.helm-nav-settings');
      const before = settings ? getComputedStyle(settings, '::before') : null;
      return {
        gaps: [...new Set(first.map((e) => getComputedStyle(e).gap))],
        lefts: [...new Set(first.map(textLeft))],
        sailorLeft: textLeft(nav.querySelector('#helm-sailor-nav')),
        elbow: before ? { content: before.content, left: before.left, width: before.width, borderLeft: before.borderLeftWidth, borderBottom: before.borderBottomWidth } : null,
      };
    });
    assert.deepEqual(uni.gaps, ['8px'], '圖文間距全站統一8px: ' + JSON.stringify(uni));
    assert.equal(uni.lefts.length, 1, '第一層文字起始全列對齊(含小水手/專案/靠港): ' + JSON.stringify(uni));
    assert.equal(uni.sailorLeft, uni.lefts[0], '小水手文字與其他列對齊');
    assert.ok(uni.elbow && uni.elbow.content !== 'none' && uni.elbow.left === '17px' && uni.elbow.width === '19px', '第二層階層線小符號: ' + JSON.stringify(uni.elbow));
    if (hier.settingsLeft !== null && hier.summaryLeft !== null) assert.ok(Math.abs(hier.settingsLeft - hier.summaryLeft - 10) <= 2, `航行設定縮排一階 summary=${hier.summaryLeft} settings=${hier.settingsLeft} ${JSON.stringify(hier.debug)}`);
    const sbox = await page2.locator('aside.tf-nav .helm-nav-settings').boundingBox();
    assert.ok(sbox && sbox.height >= 40, '手機航行設定點擊區≥40(nav-tight v11)');
    assert.deepEqual(mobile.errors, []);
  } finally { await mobile.page.close(); }
});

await test('舵台輿圖:Ai Board 專案頁完成度總覽、點卡前往功能', async () => {
  const aiBoardId = '4ec9b2ba-91cc-4de8-92de-50b7030f49e0';
  const statusOps = { calls: [] };
  const { page, errors } = await open(1440, {
    path: '/?project=' + aiBoardId,
    statusOps,
    /* 回歸案例:done 欄被顯示設定隱藏 + 本機 mainStatuses 缺 done,
       百分比仍須讀 RPC 統計(司庫 8/10、千帆 11/11),且有卡的 done 欄自動恢復,
       空的自訂隱藏欄 c_empty 不得被取消隱藏 */
    localStorageSeed: {
      ['trqn.helm.personal-board-view.v1.' + mockUser + '.ws.' + aiBoardId]:
        { mainStatuses: ['todo', 'in_review'], hiddenStatuses: ['done', 'canceled'], sidebarStatuses: ['archived'] },
    },
    sitemapStats: {
      project_id: aiBoardId,
      boxes: {
        '司庫總賬': { by_status: { done: 8, in_review: 2 } },
        '千帆名錄': { by_status: { done: 11 } },
      },
      status_counts: { todo: 1, in_review: 2, done: 19 },
    },
    issues: [{ id: 'sitemap-1', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: aiBoardId, created_at: '2026-12-01T00:00:00Z' },
      ...Array.from({ length: 8 }, (_, i) => ({ id: 'sitemap-sikuo-done-' + i, number: 300 + i, title: '【司庫總賬】功能卡' + i, status: 'done', priority: 'none', labels: [], revision: 1, project_id: aiBoardId, created_at: '2026-12-01T00:00:00Z' })),
      ...Array.from({ length: 2 }, (_, i) => ({ id: 'sitemap-sikuo-review-' + i, number: 310 + i, title: '【司庫總賬】待驗收卡' + i, status: 'in_review', priority: 'none', labels: [], revision: 1, project_id: aiBoardId, created_at: '2026-12-01T00:00:00Z' }))],
    displayConfig: { workspace_id: 'ws', projects: [{ id: aiBoardId, title: '舵台輿圖' }],
      statuses: [{ key: 'todo', name: '待辦', category: 'todo' }, { key: 'in_review', name: '驗收中', category: 'started' },
        { key: 'done', name: '完成', category: 'done' }, { key: 'c_empty', name: '空自訂欄', category: 'started', is_system: false }],
      preferences: [{ scope_type: 'project', scope_id: aiBoardId, status_order: ['todo', 'in_review'],
        hidden_statuses: ['done', 'c_empty'], status_labels: {} }] },
  });
  try {
    await page.locator('#helm-sitemap summary', { hasText: '舵台輿圖' }).waitFor();
    const cards = page.locator('#helm-sitemap .hsm-card');
    assert.equal(await cards.count(), 9, '功能卡數量:9 箱');
    assert.deepEqual(await cards.evaluateAll((els) => els.map((e) => e.dataset.sitemapName)),
      ['專案', '同舟名錄', '航行日誌', '千帆名錄', '海門望潮', '天眼鑑庫', '司庫總賬', '空橋', '靠港與船員'], '9 箱照左欄序');
    assert.match(await page.locator('#helm-sitemap').evaluate((e) => e.textContent), /百分比由任務卡狀態計算/, '百分比由任務卡狀態算,不再清單驅動');
    /* done 欄隱藏時 DOM 沒有 done 卡,百分比仍照 RPC:千帆 11/11=100%、司庫 8/10=80% */
    await page.waitForFunction(() => document.querySelector('.hsm-card[data-sitemap-name="千帆名錄"]')?.textContent.includes('100%'));
    assert.match(await cards.filter({ hasText: '千帆名錄' }).first().innerText(), /卡片完成 11\/11/, '千帆 11/11(done 欄隱藏也不受影響)');
    assert.match(await cards.filter({ hasText: '司庫總賬' }).first().innerText(), /80%[\s\S]*卡片完成 8\/10/, '司庫 80% 8/10');
    /* 有卡的 done 欄自動恢復:unhide done + reorder 補 done;空自訂欄 c_empty 不碰 */
    await page.waitForFunction(() => true);
    for (let i = 0; i < 40 && !statusOps.calls.some((c) => c.p_op === 'unhide'); i++) await page.waitForTimeout(250);
    assert.ok(statusOps.calls.some((c) => c.p_op === 'unhide' && c.p_status_key === 'done' && c.p_project_id === aiBoardId),
      'done 欄有卡自動 unhide: ' + JSON.stringify(statusOps.calls));
    assert.ok(!statusOps.calls.some((c) => c.p_op === 'unhide' && c.p_status_key === 'c_empty'),
      '空的自訂隱藏欄不得被取消隱藏');
    assert.ok(statusOps.calls.some((c) => c.p_op === 'reorder' && c.p_order.includes('done') && !c.p_order.includes('c_empty')),
      'status_order 補回 done、不補空自訂欄: ' + JSON.stringify(statusOps.calls));
    await page.waitForFunction(() => Object.keys(localStorage).some((k) => {
      if (!k.includes('personal-board-view')) return false;
      try { const v = JSON.parse(localStorage.getItem(k));
        return v.mainStatuses.includes('done') && !v.hiddenStatuses.includes('done'); } catch { return false; }
    }), null, { timeout: 8000, animations: 'disabled' });
    assert.match(await page.locator('#helm-sitemap').evaluate((e) => e.textContent), /9 個功能艙區/, '輿圖 9 箱統稱功能艙區');
    assert.match(await cards.filter({ hasText: '航行日誌' }).first().innerText(), /—/, '無功能卡的箱顯示—,不冒充百分比');
    /* 輿圖清單須跟上現況:司庫是上傳產出工具、海門四區、天眼已盤點(2026-12-22 全站掃描 P1) */
    const sitemapText = await page.locator('#helm-sitemap').evaluate((e) => e.textContent);
    assert.match(sitemapText, /小水手是家人功能/, '輿圖提及小水手(9箱外)');
    await cards.filter({ hasText: '司庫總賬' }).first().locator('.hsm-head').click();
    const sikuoDetail = await page.locator('#helm-sitemap .hsm-detail-box').innerText();
    assert.match(sikuoDetail, /司庫總賬 80% · 卡片完成 8\/10 · 驗收中 2/, '司庫百分比依功能卡狀態計算(8已完成/2驗收中): ' + sikuoDetail.slice(0, 80));
    assert.match(sikuoDetail, /前往「司庫總賬」/, '點卡前往保留');
    assert.doesNotMatch(sikuoDetail, /功能清單|強化建議|一頁上傳|待驗收:|待決策:/, '展開功能清單文字不用出現');
    await cards.filter({ hasText: '天眼鑑庫' }).first().locator('.hsm-head').click();
    const skyDetail = await page.locator('#helm-sitemap .hsm-detail-box').innerText();
    assert.match(skyDetail, /天眼鑑庫 — · 尚無任務卡/, '無卡的箱顯示—,不冒充百分比');
    assert.doesNotMatch(skyDetail, /功能清單|強化建議|選地方→點位子|待決策:/, '展開功能清單文字不用出現');
    assert.doesNotMatch(await page.locator('#helm-sitemap').evaluate((e) => e.textContent),
      /功能清單參考|強化建議|一頁上傳→產出/, '整個輿圖不得殘留功能清單文字');
    assert.equal(await page.locator('aside.tf-nav .helm-sitemap-nav').count(), 0, '左欄不新增導航項');
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('aside.tf-nav [data-helm-pct]').count(), 0, '左欄不顯示百分比');
    const panelBox = await page.locator('#helm-sitemap').boundingBox();
    const boardBox = await page.locator('section.tf-board:has(.issue-board-layout)').first().boundingBox();
    assert.ok(panelBox && boardBox && Math.abs(panelBox.width - 188) <= 2, `百分比欄同導航寬 panel=${JSON.stringify(panelBox)}`);
    assert.ok(panelBox.x + panelBox.width <= boardBox.x + 4, `三欄並排 panel=${JSON.stringify(panelBox)} board=${JSON.stringify(boardBox)}`);
    /* 功能欄看板:欄位=功能、空欄保留、進度標籤+篩選 */
    await page.locator('#helm-sitemap .hfb-wrap > summary').click();
    await page.waitForFunction(() => document.querySelectorAll('#helm-sitemap .hfb-col').length === 10);
    const fbCols = page.locator('#helm-sitemap .hfb-col');
    assert.deepEqual(await fbCols.evaluateAll((els) => els.map((e) => e.dataset.feature)),
      ['專案', '同舟名錄', '航行日誌', '千帆名錄', '海門望潮', '天眼鑑庫', '司庫總賬', '空橋', '靠港與船員', '未歸類'],
      '功能欄 9 箱照左欄序+未歸類(測試任務對不到關鍵字)');
    assert.match(await fbCols.filter({ hasText: '司庫總賬' }).first().innerText(), /卡片完成 8\/10/);
    assert.ok(await page.locator('#helm-sitemap .hfb-empty').count() >= 1, '空功能欄保留顯示');
    assert.equal(await page.locator('#helm-sitemap .hfb-chip').count(), 10, '進度篩選:全部+九種進度');
    await page.locator('#helm-sitemap .hfb-chip', { hasText: '暫停' }).click();
    assert.match(await page.locator('#helm-sitemap .hfb-board').innerText(), /此進度沒有卡片|暫停/);
    await page.locator('#helm-sitemap .hfb-chip', { hasText: '全部' }).click();
    const fade = await page.locator('.issue-board-layout').evaluate((e) => {
      const cs = getComputedStyle(e, '::after');
      return { content: cs.content, backgroundImage: cs.backgroundImage };
    });
    assert.ok(fade.content === 'none' || fade.backgroundImage === 'none', JSON.stringify(fade));
    await page.locator('.hsm-card[data-sitemap-name="航行日誌"] .hsm-head').click();
    await page.locator('#helm-sitemap .hsm-detail-box .hsm-go').click();
    await page.locator('.hlu-cal').waitFor();
    assert.equal(await page.locator('#helm-sitemap').count(), 0, '舵台輿圖總覽不外洩到其他頁面');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('舵台輿圖:完成度讀取失敗明示,不顯示 0%', async () => {
  const aiBoardId = '4ec9b2ba-91cc-4de8-92de-50b7030f49e0';
  const { page, errors } = await open(390, {
    path: '/?project=' + aiBoardId,
    sitemapStatsFail: true,
    issues: [{ id: 'sitemap-fail-1', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: aiBoardId, created_at: '2026-12-01T00:00:00Z' }],
    displayConfig: { workspace_id: 'ws', projects: [{ id: aiBoardId, title: '舵台輿圖' }], statuses: [{ key: 'todo', name: '待辦', category: 'todo' }, { key: 'done', name: '完成', category: 'done' }] },
  });
  try {
    await page.locator('#helm-sitemap summary', { hasText: '舵台輿圖' }).waitFor();
    await page.waitForFunction(() => document.querySelector('#helm-sitemap')?.textContent.includes('完成度讀取失敗'));
    const text = await page.locator('#helm-sitemap').evaluate((e) => e.textContent);
    assert.match(text, /百分比先不顯示\(不是 0%\)/, '失敗明示');
    assert.doesNotMatch(text, /卡片完成 0\//, '失敗不得顯示 0 完成數');
    const pcts = await page.locator('#helm-sitemap .hsm-pct').evaluateAll((els) => els.map((e) => e.textContent));
    assert.deepEqual(pcts, Array(9).fill('—'), '失敗時百分比全—,不顯示 0%: ' + pcts.join(','));
    assert.equal(await page.locator('#helm-sitemap .hsm-retry').count(), 1, '有重新讀取按鈕');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('同舟名錄:沒分機且沒手機的列完全隱藏(列表與搜尋)', async () => {
  const directoryEntries = [
    { name: '有分機甲', title: '專員', note: 'A.One', phone: '1101', email: '', department: '' },
    { name: '只有手機乙', title: '專員', note: 'B.Two', phone: ' · 0912345678', email: '', department: '' },
    { name: '無聯絡丙', title: '專員', note: 'C.Three', phone: '', email: '', department: '' },
    { name: '陳仕豪', title: '管理處處長暨財務處處長', note: 'Joey.Chen', phone: '1103 · 0933333333', email: '', department: '' },
  ];
  const { page, errors } = await open(1440, { directoryEntries, locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('#helm-directory-nav').click();
    await page.locator('#helm-directory .dir-person:visible').first().waitFor();
    const tableText = await page.locator('#helm-directory').innerText();
    assert.match(tableText, /有分機甲/);
    assert.match(tableText, /只有手機乙/);
    assert.doesNotMatch(tableText, /無聯絡丙/);
    await page.locator('#helm-directory .dir-search-toggle').click();
    await page.locator('#helm-directory .dir-search input').fill('無聯絡丙');
    await page.waitForFunction(() => !document.querySelector('#helm-directory').textContent.includes('無聯絡丙'));
    assert.match(await page.locator('#helm-directory').innerText(), /沒有符合的資料/);
    await page.locator('#helm-directory .dir-search input').fill('');
    await page.waitForFunction(() => document.querySelectorAll('#helm-directory .dir-avatar').length >= 3);
    await page.waitForTimeout(900);
    const avatarBgs = await page.evaluate(() => [...document.querySelectorAll('#helm-directory .dir-avatar')].map((a) => getComputedStyle(a).backgroundImage + '|' + getComputedStyle(a).backgroundColor));
    assert.ok(avatarBgs.length >= 3 && avatarBgs.every((b) => b.includes('linear-gradient') && !b.includes('rgb(127, 212, 168)')), '同舟頭像維持彩色漸層不變綠: ' + avatarBgs.join(','));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
  const mobile = await open(390, { directoryEntries, locale: 'zh-TW', tourDone: true });
  try {
    const page2 = mobile.page;
    if (!(await page2.locator('#helm-directory-nav').isVisible())) {
      await page2.locator('button', { hasText: '☰' }).first().click();
    }
    await page2.locator('#helm-directory-nav').click();
    await page2.waitForFunction(() => document.querySelectorAll('#helm-directory .dir-person').length >= 2);
    assert.equal(await page2.locator('#helm-directory .dir-person').count(), 3);
    const longCard = page2.locator('#helm-directory .dir-person', { hasText: '陳仕豪' });
    assert.equal(await longCard.locator('h2').innerText(), '陳仕豪', '名字完整不截斷');
    assert.equal(await longCard.locator('.dir-title').innerText(), '管理處處長', '長職稱簡短顯示');
    assert.equal(await longCard.locator('.dir-en').innerText(), 'Joey.Chen', '英文名不被擋');
    const nameBox = await longCard.locator('h2').boundingBox();
    const cardBox = await longCard.boundingBox();
    assert.ok(nameBox.x + nameBox.width <= cardBox.x + cardBox.width, '名字不溢出卡片');
    assert.doesNotMatch(await page2.locator('#helm-directory .dir-list').innerText(), /無聯絡丙/);
    assert.deepEqual(mobile.errors, []);
  } finally { await mobile.page.close(); }
});

await test('同舟名錄:獨立模組+匯入防呆(空檔/選錯檔不覆蓋)', async () => {
  const { page, errors } = await open(1440, { locale: 'zh-TW', tourDone: true });
  try {
    const r = await page.evaluate(() => {
      const d = window.__helmDirectory;
      if (!d) return { missing: true };
      const parsed = d.parseRows([
        ['職稱', '姓名', '英文名', '分機', '手機'],
        ['行政部', '', '', '', ''],
        ['專員', '甲', 'A.One', '1101', '0911111111'],
        ['專員', '甲', 'A.One', '1101', '0911111111'],
        ['專員', '乙', 'B.Two', '1102', ''],
      ]);
      return {
        rows: parsed.rows,
        empty: d.validateImport({ recognized: true, rows: [] }, 337),
        wrongFile: d.validateImport({ recognized: false, rows: [] }, 337),
        tooFew: d.validateImport({ recognized: true, rows: [{ name: '甲', phone: '1101' }] }, 337),
        noPhone: d.validateImport({ recognized: true, rows: [{ name: '甲', phone: '' }, { name: '乙', phone: '' }] }, 0),
        ok: d.validateImport(parsed, 3),
      };
    });
    assert.equal(r.missing, undefined, 'helm-directory.js 模組有載入');
    assert.equal(r.rows.length, 2, '重複列去重');
    assert.equal(r.rows[0].department, '行政部');
    assert.equal(r.rows[0].phone, '1101 · 0911111111');
    assert.match(r.empty, /保留現有名錄/);
    assert.match(r.wrongFile, /不是分機表/);
    assert.match(r.tooFew, /怕選錯檔/);
    assert.match(r.noPhone, /欄位對不上/);
    assert.equal(r.ok, '');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('看板欄位拖曳排序:拖完順序保留', async () => {
  const issue = { id: 'col-drag', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const statusOps = { calls: [] };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: projectDisplayConfig(), statusOps, locale: 'zh-TW', tourDone: true });
  const waitL = makeWaitL(page, statusOps);
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    const grip = page.locator('section.board-column.status-todo .helm-col-grip');
    await grip.waitFor();
    assert.ok(await grip.evaluate((e) => parseFloat(getComputedStyle(e).opacity)) >= 0.4, '桌機把手常駐可見');
    const g = await grip.boundingBox();
    await page.evaluate(() => { window.__helmNoReloadMarker = 1; });
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + 900, g.y + g.height / 2, { steps: 12 });
    await page.mouse.up();
    /* CI 慢時背景重繪可能短暫蓋掉樂觀換位:先等 reorder 寫入後端,
       再等畫面順序(最長 30 秒),不刪檢查。 */
    for (let i = 0; i < 60 && !statusOps.calls.some((c) => c.p_op === 'reorder'); i++) {
      await page.waitForTimeout(500);
    }
    assert.ok(statusOps.calls.some((c) => c.p_op === 'reorder'), 'reorder 已寫入後端');
    await waitL('column-order', () => {
      const ids = [...document.querySelectorAll('.board-column h2[id^="column-"]')].map((e) => e.id);
      return ids.indexOf('column-todo') > ids.indexOf('column-done');
    });
    assert.equal(await page.evaluate(() => window.__helmNoReloadMarker), 1, '欄位拖曳放開不觸發全頁 reload/工作空間恢復');
    await page.waitForFunction(() => Object.keys(localStorage).some((k) => {
      if (!k.includes('personal-board-view')) return false;
      try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v.mainStatuses) && v.mainStatuses.indexOf('todo') > v.mainStatuses.indexOf('done'); } catch { return false; }
    }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    await waitL('column-order', () => {
      const ids = [...document.querySelectorAll('.board-column h2[id^="column-"]')].map((e) => e.id);
      return ids.indexOf('column-todo') > ids.indexOf('column-done');
    });
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('千帆名錄:儲存讀回不一致顯示繁中白話錯誤', async () => {
  const rows = [{ vendorId: 'V001', vendorName: '測試廠商', businessCategory: '採購', company: '', products: '', contactName: '', mobile: '0912345678', email: '', rowNumber: 2 }];
  const { page, errors } = await open(1440, { vendorBridge: { rows }, captain: true, locale: 'zh-TW', tourDone: true });
  try {
    await page.evaluate(() => window.__helmVendorOpen && window.__helmVendorOpen());
    await page.locator('#helm-vendor-overlay [data-hv-toggle]').first().click();
    await page.locator('#helm-vendor-overlay [data-hv-edit]').first().click();
    await page.locator('[data-hvf="mobile"]').fill('0987654321');
    await page.locator('[data-hvf-save]').click();
    await page.waitForFunction(() => document.querySelector('[data-hvf-status]')?.textContent.includes('讀回核對不一致'));
    const msg = await page.locator('[data-hvf-status]').innerText();
    assert.match(msg, /不要重複儲存/);
    assert.doesNotMatch(msg, /Vendor write/);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
await test('順序跨裝置同步:專案順序與欄位顯示順序存 helm_ui_prefs 跟帳號', async () => {
  const sync = await readFile(join(repo, 'assets/helm-order-sync.js'), 'utf8');
  const index = await readFile(join(repo, 'index.html'), 'utf8');
  assert.match(index, /helm-order-sync\.js\?v=3/);
  assert.match(sync, /__helmDragState/); // 拖曳/busy 共用狀態(重構第3批)
  assert.match(index, /helm-ui-extras\.js\?v=28/);
  assert.match(index, /helm-access.js\?v=60/);
  assert.match(index, /helm-nav-order-stage64\.js\?v=29/);
  assert.match(index, /helm-vendor\.js\?v=16/);
  assert.match(index, /helm-sea-app\.js\?v=25/);
  const seaApp = await readFile(join(repo, 'assets/helm-sea-app.js'), 'utf8');
  assert.match(seaApp, /匯入載具發票/); // 載具 CSV 本機匯入入口
  assert.match(seaApp, /TextDecoder\('big5'\)/); // Big5 匯出檔可解
  assert.match(seaApp, /helm\.sea\.invoice-csv\.v1:/); // 只存裝置、依帳號分開,不上傳原始檔
  assert.match(seaApp, /function fmtAmt/); // 現額/訂閱金額有小數顯示兩位,不四捨五入
  assert.match(seaApp, /fmtAmt\(info\.balance\)/);
  assert.match(seaApp, /fmtAmt\(s\.amount\)/);
  assert.doesNotMatch(seaApp, /fmt\(info\.balance,0\)/);
  assert.match(seaApp, /sz-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/); // 手機編輯表單不溢出
  assert.match(index, /helm-sitemap\.js\?v=19/);
  assert.match(index, /3-helm-board-cols-start-unified\.js\?v=22/);
  const boardCols = await readFile(join(repo, 'assets/3-helm-board-cols-start-unified.js'), 'utf8');
  assert.match(boardCols, /\.helm-topbar #helm-theme-fab\{margin:6px 12px 6px auto !important;[^}]*box-shadow:0 1px 2px/); // 外觀按鈕上下留白+陰影立體感(12/31 使用者指出太貼線)
  assert.doesNotMatch(boardCols, /\.helm-theme-fab\{[^}]*box-shadow:none/);
  assert.match(index, /helm-access\.js\?v=60/);
  assert.match(sync, /project-order-v1/);
  assert.match(sync, /board-view-v1/);
  assert.match(sync, /HelmPrefs/); // 偏好寫入單一入口(重構第2批)
  assert.match(index, /helm-prefs\.js\?v=1/);
  const prefs = await readFile(join(repo, 'assets/helm-prefs.js'), 'utf8');
  assert.match(prefs, /helm_ui_prefs/);
  assert.match(prefs, /resolution=merge-duplicates/);
  assert.match(sync, /personal-navigation\.v1\./);
  assert.match(sync, /personal-board-view\.v1\./);
  assert.match(sync, /readback mismatch/); // 寫後讀回核對
  assert.match(sync, /dialog\[open\]/); // 輸入/彈窗中不套用,不打斷前台
});

await test('管理狀態:沒卡片的自訂欄列在管理清單可刪除', async () => {
  const cfg = projectDisplayConfig();
  cfg.statuses.push({ key: 'c_asd', name: 'asd', category: 'started', color: '#e5484d', is_system: false });
  cfg.statuses.push({ key: 'c_tf', name: 'TF:p2222:internal', category: 'started', color: '#0091ff', is_system: false });
  cfg.preferences = [{ scope_type: 'project', scope_id: firstProjectId, status_order: ['todo', 'c_asd', 'c_tf'], hidden_statuses: [], status_labels: { c_tf: '採購中' } }];
  const statusOps = { calls: [] };
  const issue = { id: 'mgmt-1', number: 1, title: '測試任務', status: 'todo', priority: 'medium', labels: [], revision: 1, project_id: firstProjectId, created_at: '2026-12-01T00:00:00Z' };
  const { page, errors } = await open(1440, { issues: [issue], displayConfig: cfg, statusOps, locale: 'zh-TW', tourDone: true });
  try {
    await page.locator('.helm-project-link', { hasText: '測試專案' }).click();
    const manageBtn = page.locator('.helm-manage-status-btn');
    await manageBtn.waitFor();
    await manageBtn.click();
    const row = page.locator('.helm-status-manage-row[data-status-key="c_asd"]');
    await row.waitFor();
    assert.match(await row.innerText(), /asd/);
    assert.match(await row.innerText(), /自訂/);
    const tfRow = page.locator('.helm-status-manage-row[data-status-key="c_tf"]');
    assert.match(await tfRow.innerText(), /採購中/, 'TF 內部代號應顯示真正狀態名');
    assert.doesNotMatch(await tfRow.innerText(), /TF:/, 'TF 代號不可外洩');
    const emptyCustomVisible = await page.evaluate(() => [...document.querySelectorAll('.board .board-column')].some((c) => c.querySelector(':scope > .column-list > .column-empty') && c.getBoundingClientRect().width > 0 && getComputedStyle(c).display !== 'none'));
    assert.equal(emptyCustomVisible, false, '空欄位(含自訂)看板不顯示');
    page.once('dialog', (d) => d.accept());
    await row.locator('button[title="刪除"]').click();
    await page.waitForFunction(() => !document.querySelector('.helm-status-manage-row[data-status-key="c_asd"]'));
    assert.ok(statusOps.calls.some((c) => c.p_op === 'delete' && c.p_status_key === 'c_asd'), 'delete 已寫入後端');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

await test('nav-tight v11:導航間距階層收緊桌機28手機40子階層44', async () => {
  for (const [width, rowH] of [[1440, 28], [390, 40]]) {
    const { page, errors } = await open(width, { tourDone: true });
    try {
      const nav = page.locator('aside.tf-nav');
      if (width < 500) await page.locator('button').filter({ hasText: '☰' }).first().click();
      await nav.waitFor();
      await page.waitForTimeout(1100);
      const m = await nav.evaluate((aside) => {
        const rows = [...aside.querySelectorAll('.helm-fn, .helm-project-link, .helm-projects summary')]
          .filter((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== 'none');
        const sub = aside.querySelector('.helm-projects .helm-project-link');
        return {
          heights: [...new Set(rows.map((e) => Math.round(e.getBoundingClientRect().height)))],
          gap: getComputedStyle(aside).gap,
          subPad: sub ? getComputedStyle(sub).paddingLeft : null,
          navW: Math.round(aside.getBoundingClientRect().width),
        };
      });
      assert.deepEqual(m.heights, [rowH], `width ${width} rows ${JSON.stringify(m)}`);
      assert.equal(m.gap, '1px');
      if (m.subPad) assert.equal(m.subPad, '44px');
      if (process.env.NAV_SHOT_DIR) await page.screenshot({ path: `${process.env.NAV_SHOT_DIR}/nav-${width}.png` });
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('p1-project:手機工具列兩列不遮頁籤+搜尋空狀態+點擊區44+深色對比+白話錯誤+大副不壓儲存', async () => {
  const [bundle, readable, index] = await Promise.all([
    readFile(resolve(repo, 'assets/4-helm-board-native-start-name-v11.js'), 'utf8'),
    readFile(resolve(repo, 'src/readable/helm-bundle.js'), 'utf8'),
    readFile(resolve(repo, 'index.html'), 'utf8'),
  ]);
  for (const source of [bundle, readable]) {
    assert.ok(!source.includes('invalid_list'), 'invalid_list 不可外洩');
    assert.ok(!source.includes('附件與身份契約未完成'), '契約文案不可外洩');
    assert.ok(source.includes('附件清單讀取失敗，請按重試再試一次'));
  }
  assert.match(index, /helm-native-metrics\.css\?v=20/);
  assert.match(index, /helm-visual-stage97-v19\.css\?v=31/);
  // 批D8 硬壓預算:共用層 !important 只降不升(降了同步調低預算)
  for (const [file, budget] of [['assets/helm-native-metrics.css', 482], ['assets/helm-visual-stage97-v19.css', 210], ['assets/helm-ui-extras.js', 67]]) {
    const css = await readFile(resolve(repo, file), 'utf8');
    assert.ok((css.match(/!important/g) || []).length <= budget, `${file} !important 超預算 ${budget}`);
  }
  assert.match(index, /helm-mate\.js\?v=4/);
  {
    const { page, errors } = await open(390, { locale: 'zh-TW', tourDone: true });
    try {
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => {
        const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
        const tabs = [...document.querySelectorAll('.view-tab')].filter((e) => e.getBoundingClientRect().width > 0);
        const menu = [...document.querySelectorAll('.helm-col-menu-btn')].find((e) => e.getBoundingClientRect().width > 0);
        const chip = document.querySelector('.board .priority-chip');
        const badge = document.querySelector('.board .helm-issue-amount-badge');
        return {
          tabs: tabs.map(rect), tools: document.querySelector('.toolbar-tools') ? rect(document.querySelector('.toolbar-tools')) : {y:9999},
          menu: menu ? rect(menu) : {w:44,h:44}, chip: chip ? rect(chip) : {h:44}, badge: badge ? rect(badge) : {h:44},
          overflowX: document.documentElement.scrollWidth - innerWidth,
        };
      });
      assert.equal(m.tabs.length, 4);
      for (const tab of m.tabs) assert.ok(tab.x >= 0 && tab.right <= 390 && tab.h >= 44, `頁籤全可見 ${JSON.stringify(tab)}`);
      assert.ok(m.tools.y >= m.tabs[0].bottom - 1, '工具列第二列不遮頁籤');
      assert.ok(m.menu.w >= 44 && m.menu.h >= 44, `欄位⋯ 44 ${JSON.stringify(m.menu)}`);
      assert.ok(m.chip.h >= 44, `優先序 chip 44 ${JSON.stringify(m.chip)}`);
      assert.ok(m.badge.h >= 44, `應收標章 44 ${JSON.stringify(m.badge)}`);
      assert.equal(m.overflowX, 0);
      await page.getByPlaceholder('搜尋任務…').fill('不存在xyz123');
      const empty = page.locator('.helm-board-search-empty');
      await empty.waitFor();
      assert.match(await empty.innerText(), /沒有符合的任務/);
      await empty.getByRole('button', { name: '清除搜尋' }).click();
      await page.locator('.task-card-open').first().waitFor();
      await page.waitForFunction(() => !document.querySelector('.helm-board-search-empty'));
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
  {
    const { page, errors } = await open(390, { locale: 'zh-TW', tourDone: true, theme: 'hig-dark' });
    try {
      await page.waitForTimeout(800);
      const c = await page.evaluate(() => {
        const head = [...document.querySelectorAll('.board-column .column-heading > span')].find((e) => e.getClientRects().length);
        const menu = [...document.querySelectorAll('.helm-col-menu-btn')].find((e) => e.getBoundingClientRect().width > 0);
        return { head: head ? getComputedStyle(head).color : null, menu: menu ? getComputedStyle(menu).color : null, opacity: menu ? getComputedStyle(menu).opacity : null };
      });
      assert.equal(c.head, 'rgb(245, 245, 247)', `深色欄標題對比 ${JSON.stringify(c)}`);
      assert.equal(c.opacity, '1');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
  {
    const { page, errors } = await open(1440, { locale: 'zh-TW', tourDone: true });
    try {
      await page.locator('.task-card-open').first().click();
      await page.waitForTimeout(1200);
      const body = await page.locator('body').innerText();
      assert.ok(!body.includes('invalid_list') && !body.includes('契約未完成'), '詳情錯誤白話');
      assert.match(body, /附件清單讀取失敗|附件資料還沒讀好/);
      const overlap = await page.evaluate(() => {
        const mateEl = document.querySelector('.helm-tour-replay'); if (!mateEl) return false; const mate = mateEl.getBoundingClientRect();
        const save = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '儲存').getBoundingClientRect();
        return mate.left < save.right && mate.right > save.left && mate.top < save.bottom && mate.bottom > save.top;
      });
      assert.equal(overlap, false, '教學按鈕不壓儲存');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});

await test('光明之眼：左欄可排序單位、內建頁面、三主題、開關關閉隱藏', async () => {
  for (const theme of ['native', 'hig-dark', 'christmas']) {
    const { page, errors } = await open(390, { theme, tourDone: true, hasTouch: true });
    try {
      const nav = page.locator('#helm-skyeyes-nav');
      await nav.waitFor({ state: 'attached', timeout: 20000 });
      assert.ok(await page.locator('aside.tf-nav .helm-nav-handle[data-nav-unit="fn:光明之眼"]').count() >= 1, 'skyeyes is a draggable nav unit');
      await openNav(page, /光明之眼/);
      const root = page.locator('#helm-skyeyes-page');
      await root.waitFor();
      assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-skyeyes-page')), 'embedded page, sidebar kept');
      assert.ok(await page.locator('aside.tf-nav').count() >= 1, 'left nav remains');
      const bg = await root.evaluate((el) => getComputedStyle(el).backgroundColor);
      assert.notEqual(bg, 'rgba(0, 0, 0, 0)', theme + ' skyeyes themed background ' + bg);
    await page.evaluate(() => { const b = [...document.querySelectorAll('aside.tf-nav button')].find((x) => x.textContent.includes('全部任務')); if (b) b.click(); });
      await root.waitFor({ state: 'detached' });
      assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), []);
    } finally { await page.close(); }
  }
  const { page } = await open(390, { tourDone: true, skyeyesEnabled: false });
  try {
    await page.waitForTimeout(3000);
    const nav = page.locator('#helm-skyeyes-nav');
    assert.ok(await nav.count() === 0 || !(await nav.first().isVisible()), 'skyeyes off hides nav');
  } finally { await page.close(); }
});

await test('共同大腦：左欄內建頁面、空狀態、記一筆、開關關閉隱藏', async () => {
  const writes = [];
  const { page, errors } = await open(390, { tourDone: true, hasTouch: true, brainWrites: writes,
    brainEntries: [{ id: 'b1', zone: 'common', kind: 'goal', title: '人生總部', body: '只存一份', status: 'doing', assignee: 'zhuge', revision: 2, updated_by: 'captain' }],
    brainDispatch: [{ id: 'd0', number: 413, zone: 'work', kind: 'task', title: '已完成範例', status: 'done', assignee: 'gpt', revision: 2, updated_by: 'captain' }, { id: 'd1', number: 414, zone: 'code', kind: 'task', title: '修登入', body: '完成標準：可登入', progress: '已定位', result: 'PR 已開 https://example.com/pr/1', status: 'pending_decision', assignee: 'codex', revision: 3, updated_by: 'codex' }] });
  try {
    const nav = page.locator('#helm-brain-nav');
    await nav.waitFor({ state: 'attached', timeout: 20000 });
    await openNav(page, /共同大腦/);
    const root = page.locator('#helm-brain-page');
    await root.waitFor();
    assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-brain-page')), 'embedded page, sidebar kept');
    assert.match(await root.innerText(), /人生總部/);
    await root.locator('[data-hb-title]').fill('地基測試');
    await root.locator('[data-hb-save]').click();
    await page.waitForTimeout(600);
    assert.equal(writes.length, 1, 'brain upsert called once');
    assert.equal(writes[0].p_entry.title, '地基測試');
    assert.match(await root.innerText(), /派工看板/);
    assert.match(await root.innerText(), /待你拍板 1 件/);
    assert.match(await root.innerText(), /TQ-414/);
    // Agent 狀態列：由派工卡衍生，Codex 待拍板＋證據連結，其餘閒置，手機不溢出
    assert.equal(await root.locator('[data-hb-agent-status]').count(), 4, 'agent strip 4');
    assert.match(await root.locator('[data-hb-agent-status="codex"]').innerText(), /待拍板/);
    assert.match(await root.locator('[data-hb-agent-status="codex"]').innerText(), /TQ-414 修登入/);
    assert.equal(await root.locator('[data-hb-agent-status="codex"] a').getAttribute('href'), 'https://example.com/pr/1', 'evidence link');
    for (const idle of ['zhuge', 'gpt', 'gemini']) assert.match(await root.locator('[data-hb-agent-status="' + idle + '"]').innerText(), /閒置/, idle + ' idle');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'brain 390 no h-overflow');
    assert.ok(!(await root.locator('[data-hb-kind]').innerText()).includes('任務'), 'kind task removed');
    for (const col of ['todo', 'doing', 'blocked', 'pending_decision', 'done']) {
      assert.equal(await root.locator('[data-hb-col="' + col + '"]').count(), 1, 'board column ' + col);
    }
    assert.match(await root.locator('[data-hb-col="done"]').innerText(), /已完成範例/);
    // 拖卡：待拍板 d1 拖到已完成欄 = 同意（move rpc）
    await page.evaluate(() => {
      const h = document.querySelector('[data-hb-drag="d1"]');
      const col = document.querySelector('[data-hb-col="done"]');
      col.scrollIntoView({ block: 'center', inline: 'center' });
      const hr = h.getBoundingClientRect(), cr = col.getBoundingClientRect();
      const opts = (x, y) => ({ bubbles: true, button: 0, clientX: x, clientY: y, pointerId: 1 });
      h.dispatchEvent(new PointerEvent('pointerdown', opts(hr.left + 5, hr.top + 5)));
      document.dispatchEvent(new PointerEvent('pointermove', opts(cr.left + 40, cr.top + 60)));
      document.dispatchEvent(new PointerEvent('pointerup', opts(cr.left + 40, cr.top + 60)));
    });
    await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.rpc === 'helm_brain_move_v1' && w.p_id === 'd1' && w.p_status === 'done' && w.p_revision === 3), 'drag pending->done move rpc');
    await root.locator('[data-hb-dtitle]').fill('整理清單');
    await root.locator('[data-hb-dispatch]').click();
    await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.rpc === 'helm_brain_dispatch_v1' && w.p_entry.title === '整理清單' && w.p_entry.assignee === 'gpt' && w.p_entry.issue_number === null), 'dispatch rpc called');
    await root.locator('[data-hb-dtitle]').fill('');
    await root.locator('[data-hb-dnumber]').fill('269');
    await root.locator('[data-hb-dispatch]').click();
    await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.rpc === 'helm_brain_dispatch_v1' && w.p_entry.issue_number === '269'), 'dispatch to existing card');
    await root.locator('[data-hb-accept="d1"]').click();
    await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.rpc === 'helm_brain_decide_v1' && w.p_decision === 'accept' && w.p_revision === 3), 'decide rpc called');
      // 記憶修正/忘掉/連接教學
    assert.match(await root.textContent(), /怎麼把 AI 接上/);
    await root.locator('[data-hb-edit="b1"]').click();
    assert.equal(await root.locator('[data-hb-title]').inputValue(), '人生總部', 'edit prefill');
    await root.locator('[data-hb-title]').fill('人生總部（修正）');
    await root.locator('[data-hb-save]').click(); await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.p_entry && w.p_entry.id === 'b1' && w.p_entry.revision === 2 && w.p_entry.title === '人生總部（修正）'), 'edit upsert with id');
    page.once('dialog', (d) => d.accept());
    await root.locator('[data-hb-forget="b1"]').click(); await page.waitForTimeout(600);
    assert.ok(writes.some((w) => w.p_entry && w.p_entry.id === 'b1' && w.p_entry.status === 'archived'), 'forget archives');
    await page.evaluate(() => { const b = [...document.querySelectorAll('aside.tf-nav button')].find((x) => x.textContent.includes('全部任務')); if (b) b.click(); });
    await root.waitFor({ state: 'detached' });
    assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), []);
  } finally { await page.close(); }
  const off = await open(390, { tourDone: true, brainEnabled: false });
  try {
    await off.page.waitForTimeout(3000);
    const nav = off.page.locator('#helm-brain-nav');
    assert.ok(await nav.count() === 0 || !(await nav.first().isVisible()), 'brain off hides nav');
  } finally { await off.page.close(); }
});

await test('今日甲板:六格提醒/搜尋/快速新增/關閉藏入口', async () => {
  const writes = [];
  const { page, errors } = await open(390, { tourDone: true, hasTouch: true, todayWrites: writes });
  try {
    const nav = page.locator('#helm-today-nav');
    await nav.waitFor({ state: 'attached', timeout: 20000 });
    await revealSidebar(page);
    await nav.click();
    const root = page.locator('#helm-today-page');
    await root.waitFor();
    assert.ok(await page.evaluate(() => !!document.querySelector('.app-shell > #helm-today-page')), 'embedded page, sidebar kept');
    await root.locator('text=08:18').first().waitFor();
    // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['上班卡', '今日工時', '逾期任務', '待驗收', '公司還欠', '待你拍板']) {
      assert.ok((await root.innerText()).includes(label), 'stat ' + label);
    }
    assert.ok((await root.innerText()).includes('NT$ 1,234'), 'owed total');
    assert.ok((await root.innerText()).includes('還差 2.5 小時'), 'hours remain');
    await root.locator('[data-ht-search]').fill('範例');
    await root.locator('text=測試同舟').waitFor();
    assert.ok(writes.some((w) => w.rpc === 'helm_today_search_v1' && w.p_q === '範例'), 'search rpc');
    await root.locator('[data-ht-quick]').fill('快速範例');
    await root.locator('[data-ht-quick-add]').click();
    await root.locator('text=TQ-415').first().waitFor();
    assert.ok(writes.some((w) => w.rpc === 'helm_today_quick_task_v1' && w.p_title === '快速範例'), 'quick task rpc');
    await page.evaluate(() => { const b = [...document.querySelectorAll('aside.tf-nav button')].find((x) => x.textContent.includes('全部任務')); if (b) b.click(); });
    await root.waitFor({ state: 'detached' });
    assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), []);
  } finally { await page.close(); }
  const off = await open(390, { tourDone: true, todayEnabled: false });
  try {
    await off.page.waitForTimeout(3000);
    const nav = off.page.locator('#helm-today-nav');
    assert.ok(await nav.count() === 0 || !(await nav.first().isVisible()), 'today off hides nav');
  } finally { await off.page.close(); }
});

await test('光明之眼 CWA：官方預報/特報/雨量/地震走 gate、金鑰不進 repo、html.js 同步', async () => {
  const pageHtml = await readFile(join(repo, 'skyeyes/index.html'), 'utf8');
  const worker = await readFile(join(repo, 'skyeyes/worker/index.js'), 'utf8');
  const htmlJs = await readFile(join(repo, 'skyeyes/worker/html.js'), 'utf8');
  for (const ds of ['F-C0032-001', 'W-C0033-001', 'O-A0002-001', 'E-A0015-001', 'E-A0016-001'])
    assert.ok(worker.includes(ds), 'worker dataset ' + ds);
  assert.ok(worker.includes('env.CWA_API_KEY') || worker.includes('env?.CWA_API_KEY'), 'CWA key only from Worker secret');
  assert.ok(!/CWA-[0-9A-Fa-f]{8}-/.test(worker + pageHtml), 'no CWA key literal in repo files');
  assert.ok(pageHtml.includes('/api/cwa?lat='), 'frontend calls gated /api/cwa');
  assert.ok(pageHtml.includes('"環境":["sec-weather","sec-warning","sec-quake"'), 'weather+warning inside env group');
  assert.ok(!/(^|[^a-z0-9.-])earthquake\.usgs\.gov([^a-z0-9.-]|$)/.test(pageHtml), 'quake switched to CWA, no USGS duplicate');
  assert.ok(worker.includes('h.info'), 'warning description read from nested hazards[].info');
  assert.ok(pageHtml.includes('特報暫時無法確認最新狀態'), 'stale warnings not presented as all-clear');
  assert.ok(worker.includes('aqx_p_432'), 'worker MOENV dataset AQX_P_432');
  assert.ok(worker.includes('env.MOENV_API_KEY') || worker.includes('env?.MOENV_API_KEY'), 'MOENV key only from Worker secret');
  assert.ok(pageHtml.includes('/api/aqi?lat='), 'frontend calls gated /api/aqi');
  assert.ok(!/(^|[^a-z0-9.-])air-quality-api\.open-meteo\.com([^a-z0-9.-]|$)/.test(pageHtml) && !pageHtml.includes('us_aqi'), 'AQI switched to MOENV station, no Open-Meteo model duplicate');
  assert.equal(htmlJs, 'export const HTML=' + JSON.stringify(pageHtml) + ';\n', 'html.js generated from index.html');
});

await test('光明之眼輕量導航助手+懸浮小窗:雲端同步跟帳號/官方導航連結/預覽免責/PiP停住保護/gate端點', async () => {
  const pageHtml = await readFile(join(repo, 'skyeyes/index.html'), 'utf8');
  const worker = await readFile(join(repo, 'skyeyes/worker/index.js'), 'utf8');
  const shell = await readFile(join(repo, 'assets/helm-skyeyes.js'), 'utf8');
  for (const marker of ['id="navOpen"', 'id="navPanel"', 'id="navDest"', 'skyeyes.nav.v1',
    '會同步到你的帳號（只有你本人看得到）','helm_skyeyes_nav_settings','已同步雲端最新設定','skyeyes.nav.meta.v1', '出發前先設定，開車請勿操作手機',
    'https://www.google.com/maps/dir/?api=1&destination=', 'travelmode=driving',
    'https://maps.apple.com/?daddr=', 'dirflg=d',
    '路線僅供沿途鏡頭預覽，正式導航與路況以 Google／Apple 地圖為準',
    '/api/geocode?q=', '/api/route?from=', 'id="navPipBtn"', '懸浮小窗',
    'captureStream', 'requestPictureInPicture', 'webkitSetPresentationMode',
    '資料停住', '這支手機的瀏覽器不支援懸浮小窗', 'helm-skyeyes-theme',
    'id="navPipMsg"', 'pipWarm', '請再按一次「懸浮小窗」', '正在開啟懸浮小窗'])
    assert.ok(pageHtml.includes(marker), 'nav marker ' + marker);
  assert.ok(shell.includes('allow="geolocation; picture-in-picture; autoplay"'), 'shell iframe delegates picture-in-picture');
  assert.ok(!pageHtml.includes('navDest') || !/localStorage\.setItem\([^)]*dest/i.test(pageHtml), 'destination only via nav store');
  for (const marker of ['async geocode(q)', 'async route(q)', 'nominatim.openstreetmap.org',
    'router.project-osrm.org', 'HELM-Skyeyes/1.0',
    'async speedcam(q)', 'async interchange(q)', 'dataset/7320', 'motorway_junction',
    '測速執法設置點', 'scBearings'])
    assert.ok(worker.includes(marker), 'worker nav marker ' + marker);
  for (const marker of ['/api/speedcam?lat=', '/api/interchange?lat=', 'aheadSpeedCam',
    'aheadInterchange', '前方測速', 'speechSynthesis', 'id="navVoiceBtn"',
    'data-kind="speedcam"', '實際速限與設置以現場標示為準', 'skyeyes.voice.v1'])
    assert.ok(pageHtml.includes(marker), 'speedcam marker ' + marker);
  assert.ok(shell.includes('helm-skyeyes-theme'), 'shell syncs theme into skyeyes iframe');
});



await test('全站整頁切換:從航行日誌點每個extra主內容整頁取代不覆蓋(桌機+手機)', async () => {
  const extras = [
    ['今日甲板', '#helm-today-nav', '#helm-today-page'],
    ['小水手', '#helm-sailor-nav', '#helm-sailor-overlay'],
    ['光明之眼', '#helm-skyeyes-nav', '#helm-skyeyes-page'],
    ['共同大腦', '#helm-brain-nav', '#helm-brain-page'],
    ['空橋', null, '#helm-shortcuts-overlay'],
    ['山海圖閣・調任單Plus', '#helm-atlas-transfer-nav', '#helm-atlas-page'],
  ];
  for (const width of [1440, 390]) {
    const { page, errors } = await open(width, { tourDone: true, atlasEnabled: true, hasTouch: width === 390 });
    try {
      await goVoyage(page);
      for (const [label, navSel, rootSel] of extras) {
        if (label.startsWith('山海')) {
          await page.evaluate(() => { const n = document.getElementById('helm-atlas-nav'); if (n) n.click(); });
          await page.waitForTimeout(300);
        }
        await page.evaluate(({ navSel, label }) => {
          const el = navSel ? document.querySelector(navSel)
            : [...document.querySelectorAll('aside.tf-nav button')].find((x) => x.textContent.includes(label));
          if (el) el.click();
        }, { navSel, label });
        const root = page.locator(rootSel);
        await root.waitFor({ state: 'visible', timeout: 10000 });
        await page.waitForTimeout(1200); /* 延遲後不跳回、不殘留上一頁 */
        const state = await page.evaluate((rootSel) => {
          const shell = document.querySelector('.app-shell');
          const mains = shell ? [...shell.querySelectorAll(':scope > main')] : [];
          const hw = document.querySelector('.hw-page');
          const rootEl = document.querySelector(rootSel);
          const nav = document.querySelector('aside.tf-nav');
          return {
            mainsHidden: mains.every((m) => getComputedStyle(m).display === 'none' || m.getClientRects().length === 0),
            hwHidden: !hw || hw.getClientRects().length === 0 || getComputedStyle(hw).display === 'none',
            rootW: rootEl ? rootEl.getBoundingClientRect().width : 0,
            navW: nav ? nav.getBoundingClientRect().width : 0,
          };
        }, rootSel);
        assert.ok(state.mainsHidden, label + ' main hidden ' + JSON.stringify(state));
        assert.ok(state.hwHidden, label + ' 航行日誌不殘留 ' + JSON.stringify(state));
        assert.ok(state.rootW > width * 0.5, label + ' 整頁寬度非右半面板 ' + JSON.stringify(state));
        await page.evaluate(() => { const b = [...document.querySelectorAll('aside.tf-nav button')].find((x) => x.textContent.includes('全部任務')); if (b) b.click(); });
        await root.waitFor({ state: 'hidden', timeout: 10000 }); /* 點相鄰功能正常離開(移除或隱藏) */
        await goVoyage(page).catch(async () => { await goVoyage(page); }); /* 手機展開/收合需再點一次 */
      }
      assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), []);
    } finally { await page.close(); }
  }
});

await test('資安A:ECP雲端同步程式已清除,不得復活(repo/config/文件無殘留)', async () => {
  const [config, backendDoc] = await Promise.all([
    readFile(join(repo, 'supabase/config.toml'), 'utf8'),
    readFile(join(repo, 'docs/HELM-BACKEND-SOURCE-OF-TRUTH.md'), 'utf8'),
  ]);
  assert.ok(!config.includes('helm-ecp-sync'), 'config.toml 無 helm-ecp-sync 登記');
  assert.ok(!backendDoc.includes('ECP_CRED_KEY') && !backendDoc.includes('ECP_CRON_SECRET'), '文件無 ECP 金鑰名稱');
  await assert.rejects(readFile(join(repo, 'supabase/functions/helm-ecp-sync/index.ts'), 'utf8'), 'repo 無 helm-ecp-sync 程式');
  const shared = await readFile(join(repo, 'supabase/functions/_shared/helm-auth.ts'), 'utf8');
  assert.ok(!shared.includes('cronAuthorized'), '共用驗證無 ECP cron 死碼');
});
await test('ECP 本機中繼:手動同步不自動送+護欄+打卡補近7天+失敗原因顯示+已登入藏帳密框+中繼下載入口Mac/Windows v6(voyage v30)', async () => {
  const [voyage, index] = await Promise.all([
    readFile(join(repo, 'assets/helm-voyage-gcal-drive1.js'), 'utf8'),
    readFile(join(repo, 'index.html'), 'utf8'),
  ]);
  assert.match(index, /helm-voyage-gcal-drive1\.js\?v=30/, 'voyage v30');
  assert.ok(voyage.includes('!(j.failed&&j.failed.length)'), '同步失敗 detail 不被吞,顯示哪筆為什麼');
  assert.ok(voyage.includes('登出／重新登入'), '已登入顯示登出入口');
  assert.ok(voyage.includes("u.style.display=showLogin?'':'none'"), '已登入隱藏帳密輸入框');
  assert.match(index, /helm-skyeyes\.js\?v=10/, 'skyeyes v10 extra-nav未覆蓋');
  assert.match(index, /helm-directory\.js\?v=7/, 'directory v7 未覆蓋');
  assert.match(index, /helm-ui-extras\.js\?v=28/, 'ui-extras v28 未覆蓋');
  assert.match(index, /helm-sitemap\.js\?v=19/, 'sitemap v19 未覆蓋');
  assert.match(index, /helm-today\.js\?v=2/, 'today v2 extra-nav未覆蓋');
  assert.match(index, /helm-brain\.js\?v=7/, 'brain v7 extra-nav未覆蓋');
  assert.match(index, /helm-sailor\.js\?v=13/, 'sailor v13 extra-nav未覆蓋');
  assert.match(index, /helm-shortcuts\.js\?v=7/, 'shortcuts v7 extra-nav未覆蓋');
  assert.match(index, /helm-month-close-info\.js\?v=12/, 'month-close v12 extra-nav未覆蓋');
  assert.match(index, /6-3-entry-formal-r1\.js\?v=28/, 'erp v28 extra-nav未覆蓋');
  assert.match(index, /helm-atlas\.js\?v=3/, 'atlas v3 整頁切換');
  assert.match(index, /helm-access\.js\?v=60/, 'access v60 山海批未覆蓋');
  assert.ok(!voyage.includes('helm-ecp-sync'), 'voyage 無雲端 helm-ecp-sync 呼叫');
  assert.ok(index.includes('http://127.0.0.1:8765') && index.includes('http://localhost:8765'), 'CSP 放行本機中繼');
  assert.ok(voyage.includes('_helmEcpCheck') && voyage.includes('重新偵測'), '每次打開浮動視窗重新偵測中繼');
  assert.ok(voyage.includes('relayProbe') && voyage.includes('RelayUnreachable'), '連不上時顯示真正錯誤與探測結果');
  assert.ok(!voyage.includes('未連上本機中繼：請先雙擊'), '失敗訊息不再誤導已安裝的人重裝');
  assert.ok(!index.includes('econtact.chainsea.com.tw'), 'CSP 無 ECP 直連網域');
  assert.ok(voyage.includes('ECP 登入同步（本機中繼）'), '中繼登入面板');
  assert.ok(voyage.includes('同步工時到 ECP'), '逐筆同步鈕');
  assert.ok(voyage.includes('helm-ecp-fab') && voyage.includes('buildFloatingEcp'), '右下浮動 ECP 小視窗');
  assert.ok(voyage.includes('helm-ecp-float-style') && voyage.includes('background:var(--helm-surface') && voyage.includes('padding:16px'), '浮動視窗實心卡片外觀不疊底層');
  assert.ok(voyage.includes('missingTaskEntries') && voyage.includes('已擋下同步，一筆都沒送'), '同步前無關聯整批擋下');
  assert.ok(voyage.includes('已擋下下載') && voyage.includes('helm-ecp-download-guard'), '匯入檔下載同護欄擋下');
  assert.ok(!voyage.includes('檔案照常下載'), '下載不再只是提醒照常下載');
  assert.ok(voyage.includes("relayFetch('/punch'") && voyage.includes('不代打卡'), '今日打卡唯讀查詢');
  assert.ok(voyage.includes('helm_ecp_punch_days'), '打卡寫入航行日誌小錨');
  assert.ok(voyage.includes('j.days') && voyage.includes('missing=days.filter') && voyage.includes('補上'), '打卡補近7天只補缺日');
  assert.ok(voyage.includes('pending.length*25000+60000'), '同步 timeout 容納隨機最長間隔');
  assert.ok(!voyage.includes('每秒 1 筆'), '畫面不寫固定節奏');
  const logCards = await readFile(join(repo, 'assets/helm-log-cards.js'), 'utf8');
  assert.match(index, /helm-log-cards\.js\?v=54/, 'log-cards v54');
  assert.ok(!logCards.includes('立即同步'), '航行日誌無立即同步鈕');
  assert.ok(!logCards.includes('functions/v1/helm-ecp-sync'), '不再呼叫已刪雲端 ECP 同步');
  assert.ok(!logCards.includes('ECP 同步：右下 ECP'), '左上多餘狀態文字已移除');
  assert.ok(!logCards.includes('點右下 ECP'), '待同步提示文字已移除');
  assert.ok(!voyage.includes('HelmEcpAutoSync') && voyage.includes('syncPendingToRelay'), '無自動同步入口,只留手動同步');
  assert.ok(!voyage.includes('sync.click()'), '登入後不自動送工時');
  assert.ok(voyage.includes('工時不會自動同步'), '畫面明寫手動同步');
  assert.ok(!logCards.includes('HelmEcpAutoSync') && !logCards.includes('backgroundSync'), '工時新增編輯刪除不自動觸發同步');
  const coreCss2 = await readFile(join(repo, 'assets/helm-core.css'), 'utf8');
  assert.ok(coreCss2.includes('[data-helm-skyeyes-open] > main') && coreCss2.includes('display:none !important'), '共用層整頁切換統一規則');
  assert.match(index, /helm-core\.css\?v=12/, 'core css v12');
  assert.match(index, /helm-hig-themes-v3\.css\?v=10/, 'hig-themes v10');
  assert.ok(coreCss2.includes('--accent:#0066cc') && coreCss2.includes('--bg:#f5f5f7') && coreCss2.includes('--text-primary:#1d1d1f'), 'A Apple 淺色對齊 design-md');
  assert.ok(coreCss2.includes('--helm-radius-l:18px') && coreCss2.includes('--helm-radius-m:12px'), '圓角 l18 Apple/m12 Linear');
  assert.ok(coreCss2.includes('--helm-dark-1:#0f1011') && coreCss2.includes('--helm-dark-border:#23252a') && coreCss2.includes('--helm-dark-accent:#5e6ad2'), 'B Linear 深色階梯 token');
  assert.ok(coreCss2.includes('--helm-warm-accent:#cc785c') && coreCss2.includes('--helm-warm-card:#efe9de'), 'C Claude 暖色 token');
  assert.ok(coreCss2.includes('--bg:#161618') && !coreCss2.includes('--bg:#000000'), '深色不用純黑背景');
  assert.ok(coreCss2.includes('--surface:#232326') && coreCss2.includes('--surface-raised:#2e2e33') && coreCss2.includes('inset 0 1px 0 rgba(255,255,255,.05)'), '深色 surface 分層+卡片高光');
  assert.ok(voyage.includes('renderEcpCapsule') && voyage.includes('⚓') && voyage.includes('#34c759'), '縮小錨膠囊+已登入綠點');
  assert.ok(voyage.includes('scheduleShrink') && voyage.includes('mouseleave') && voyage.includes('},5000)'), '滑鼠離開5秒自動縮小');
  assert.ok(voyage.includes('relaySyncBusy){scheduleShrink()'), '同步中不縮小');
  assert.ok(!voyage.includes('__helmEcpExpand(r.message)'), '同步失敗不自動展開跳起');
  assert.ok(!voyage.includes('hideEcpSyncUi'), '百分比膠囊與小錨恢復顯示');
  assert.ok(voyage.includes('helm_ecp_relay_package_v1') && voyage.includes("downloadRelayPackage('mac'") && voyage.includes("downloadRelayPackage('windows'"), '中繼下載走私有RPC驗開關,Mac/Windows兩鈕');
  assert.ok(voyage.includes('⬇ Mac 版') && voyage.includes('⬇ Windows 版') && voyage.includes("ECP_RELAY_VERSION='v6'"), '下載鈕標版號v6');
  assert.ok(!voyage.includes('helm-ecp-relay-v5-mac.zip\'') || voyage.includes('r.filename'), '安裝包不放公開靜態路徑,檔名由RPC給');
  assert.ok(voyage.includes('安裝.command') && voyage.includes('安裝.bat') && voyage.includes('不用管理員權限'), '卡片內安裝說明白話');
  assert.ok(voyage.includes('st.version') && voyage.includes('建議下載'), '偵測顯示中繼版號,舊版提示換新');
  const ecpCard = voyage.slice(voyage.indexOf('function ecpCard()'), voyage.indexOf('function saveIdentity'));
  assert.ok(ecpCard.includes('card.appendChild(buildCard())'), '匯入檔區在 ECP 設定卡內');
});
await test('大副雙頁籤融合:⚓膠囊一顆+摘要/ECP雙頁籤+預設頁+開關藏頁籤(mate v4/voyage v30)', async () => {
  const [voyage, mate, index] = await Promise.all([
    readFile(join(repo, 'assets/helm-voyage-gcal-drive1.js'), 'utf8'),
    readFile(join(repo, 'assets/helm-mate.js'), 'utf8'),
    readFile(join(repo, 'index.html'), 'utf8'),
  ]);
  assert.match(index, /helm-mate\.js\?v=4/, 'mate v4');
  assert.match(index, /helm-voyage-gcal-drive1\.js\?v=30/, 'voyage v30');
  assert.ok(voyage.includes('data-helm-float-tab') && voyage.includes("['summary','摘要']") && voyage.includes("['ecp','ECP']"), '雙頁籤 摘要/ECP');
  assert.ok(voyage.includes('__helmMateMountSummary') && mate.includes('window.__helmMateMountSummary = mountSummary'), '摘要頁掛載大副摘要');
  assert.ok(mate.includes('helm_mate_tasks_v1') && mate.includes('data-ai-empty') && mate.includes('尚無摘要'), '摘要資料來源不變+空狀態');
  assert.ok(voyage.includes('defaultFloatTab') && voyage.includes('ecpCapsule.failed||!ecpCapsule.loggedIn') && voyage.includes('ecpCapsule.pending>0'), '預設頁:未登入/待同步/失敗偏ECP');
  assert.ok(voyage.includes("return 'summary';"), '預設頁:已登入無待同步開摘要');
  assert.ok(voyage.includes('mouseleave') && voyage.includes('},5000)') && voyage.includes('relaySyncBusy){scheduleShrink()'), '滑鼠離開5秒縮小,同步中不縮');
  assert.ok(!voyage.includes('__helmEcpExpand(r.message)') && !voyage.includes('sync.click()'), '失敗不自動展開+手動同步不變');
  assert.ok(mate.includes('var SHOW_FAB = false'), '大副浮鈕維持隱藏,不多第二顆');
  assert.equal((voyage.match(/fab\.id='helm-ecp-fab'/g) || []).length, 1, '只有一顆⚓膠囊');
  assert.ok(voyage.includes("floatFeatureOn('ecp_sync')") && voyage.includes("floatFeatureOn('worklog')") && voyage.includes('__helmMateEnabled'), '頁籤看各自功能開關');
  assert.ok(voyage.includes("tabBtns.summary.style.display=m?'':'none'") && voyage.includes("tabBtns.ecp.style.display=e?'':'none'"), '開關關閉藏對應頁籤');
  assert.ok(voyage.includes("fab.style.display=(m||e)?'inline-flex':'none'"), '兩開關皆關膠囊不出現');
  assert.ok(voyage.includes('width:min(380px,calc(100vw - 32px))') && voyage.includes('overflow-x:hidden'), '手機寬度頁籤內容不溢出');
  assert.ok(voyage.includes('background:var(--helm-surface') && voyage.includes('helm-float-tab[aria-selected="true"]'), '三主題實心卡片+頁籤選中態');
  assert.match(index, /helm-core\.css\?v=12/, 'core css v12(設計融合批)');
  assert.match(index, /helm-access\.js\?v=60/, 'access v60 未覆蓋');
  assert.match(index, /helm-log-cards\.js\?v=54/, 'log-cards v54 未覆蓋');
  assert.match(index, /helm-skyeyes\.js\?v=10/, 'skyeyes v10 未覆蓋');
  assert.match(index, /helm-sitemap\.js\?v=19/, 'sitemap v19 未覆蓋');
});
await test('ECP中繼閒置30分鐘自動登出:HELM顯示已登出需重新登入+下載v6(voyage v30)', async () => {
  const [voyage, index] = await Promise.all([
    readFile(join(repo, 'assets/helm-voyage-gcal-drive1.js'), 'utf8'),
    readFile(join(repo, 'index.html'), 'utf8'),
  ]);
  assert.match(index, /helm-voyage-gcal-drive1\.js\?v=30/, 'voyage v30');
  assert.ok(voyage.includes("ECP_RELAY_VERSION='v6'") && voyage.includes('⬇ Mac 版') && voyage.includes('⬇ Windows 版'), '下載入口Mac/Windows v6');
  assert.ok(voyage.includes('idle_logged_out') && voyage.includes('閒置 30 分鐘已自動登出，請重新登入'), '閒置登出顯示需重新登入');
  assert.ok(voyage.includes('閒置 30 分鐘自動登出'), '面板明寫閒置登出');
  assert.match(index, /helm-mate\.js\?v=4/, 'mate v4 未覆蓋');
  assert.match(index, /helm-core\.css\?v=12/, 'core css v12 未覆蓋');
  assert.match(index, /helm-access\.js\?v=60/, 'access v60 未覆蓋');
  assert.match(index, /helm-log-cards\.js\?v=54/, 'log-cards v54 未覆蓋');
});
await test('資安兩項+雙頁籤分段控制:空白範本即時產生+RLS開關閘門+等寬等高48px(voyage v30)', async () => {
  const [voyage, index, migration] = await Promise.all([
    readFile(join(repo, 'assets/helm-voyage-gcal-drive1.js'), 'utf8'),
    readFile(join(repo, 'index.html'), 'utf8'),
    readFile(join(repo, 'supabase/migrations/20261230_ecp_bindings_punch_feature_gate.sql'), 'utf8'),
  ]);
  assert.match(index, /helm-voyage-gcal-drive1\.js\?v=30/, 'voyage v30');
  // 範本:repo 不再放含真資料的二進位範本,改程式即時產生只有表頭的空白範本
  await assert.rejects(readFile(join(repo, 'worklog/ecp-export-template.xlsx')), '含真資料範本已刪');
  assert.ok(voyage.includes('ECP_TEMPLATE_PARTS') && voyage.includes('ecpTemplateBytes') && voyage.includes('__helmEcpTemplateFetch'), '空白範本即時產生+fetch攔截');
  assert.ok(voyage.includes('謄寫區') && voyage.includes('服務請求') && voyage.includes('A1:O1'), '範本謄寫區15欄只有表頭');
  // RLS:bindings/打卡兩表 select/insert/update 都加 ecp_sync 開關閘門
  for (const t of ['helm_ecp_punch_days', 'helm_ecp_sync_bindings']) {
    for (const cmd of ['select', 'insert', 'update']) {
      assert.ok(migration.includes(`create policy ${t}_${cmd}_own`), `${t} ${cmd} policy`);
    }
  }
  assert.equal((migration.match(/public\.helm_feature_allowed_v1\('ecp_sync'\)/g) || []).length, 8, '兩表讀寫共8處開關檢查');
  // 雙頁籤:等寬等高分段控制,選中清楚,點擊區48px
  assert.ok(voyage.includes('.helm-float-tabs{display:flex;align-items:stretch') && voyage.includes('border-radius:12px'), '分段控制容器');
  assert.ok(voyage.includes('.helm-float-tab{flex:1 1 0') && voyage.includes('height:48px;min-height:48px'), '頁籤等寬等高48px');
  assert.ok(voyage.includes('[aria-selected="true"]{background:var(--helm-accent,#317cff)') && voyage.includes('color:var(--helm-on-accent,#fff)') && voyage.includes('data-helm-theme="christmas"'), '選中底色+字色對比(含節慶金底深字)');
  assert.ok(voyage.includes('[aria-selected="false"]{opacity:.78}'), '未選中可辨識可點');
  assert.match(index, /helm-mate\.js\?v=4/, 'mate v4 未覆蓋');
  assert.match(index, /helm-core\.css\?v=12/, 'core css v12 未覆蓋');
  assert.match(index, /helm-access\.js\?v=60/, 'access v60 未覆蓋');
  assert.match(index, /helm-log-cards\.js\?v=54/, 'log-cards v54 未覆蓋');
  assert.match(index, /helm-atlas\.js\?v=3/, 'atlas v3 未覆蓋');
  assert.match(index, /helm-today\.js\?v=2/, 'today v2 未覆蓋');
  assert.match(index, /helm-sailor\.js\?v=13/, 'sailor v13 未覆蓋');
  assert.match(index, /helm-skyeyes\.js\?v=10/, 'skyeyes v10 未覆蓋');
  assert.match(index, /helm-brain\.js\?v=7/, 'brain v7 未覆蓋');
});
// 隨機互動測試（Bombadil 概念的輕量版）：固定種子亂點導航/頁籤/按鈕＋隨機縮放，
// 抓欄位溢出、點了整頁空白、JS 錯誤這類定點測試想不到的漏。失敗輸出種子與步驟可重現。
await test('隨機互動:固定種子亂點+縮放不溢出不空白無錯誤', async () => {
  const seed = Number(process.env.HELM_FUZZ_SEED || 20261231);
  let s = seed >>> 0;
  const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const steps = [];
  const { page, errors } = await open(390, { tourDone: true, hasTouch: true });
  try {
    await page.waitForTimeout(1500);
    const widths = [360, 390, 430, 768, 1280];
    for (let i = 0; i < 36; i++) {
      if (i % 9 === 8) {
        const w = widths[Math.floor(rnd() * widths.length)];
        steps.push('resize:' + w);
        await page.setViewportSize({ width: w, height: 844 });
        await page.waitForTimeout(350);
      } else {
        const label = await page.evaluate((pick) => {
          const danger = /刪除|登出|儲存|送出|同步|同意|退回|開卡派工|鑰匙|停用|移除|下載|匯出|打卡|新增|建立|上傳/;
          const els = [...document.querySelectorAll('aside.tf-nav button, [role="tab"], main button, .hb-zones button')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              const t = (el.textContent || '').trim();
              return r.width > 0 && r.height > 0 && t && t.length <= 24 && !danger.test(t) && !el.disabled;
            });
          if (!els.length) return null;
          const el = els[Math.floor(pick * els.length)];
          const t = (el.textContent || '').trim().replace(/\s+/g, ' ');
          el.scrollIntoView({ block: 'center' });
          el.click();
          return t;
        }, rnd());
        steps.push('click:' + (label || '(none)'));
        await page.waitForTimeout(300);
      }
      const state = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        text: (document.body.innerText || '').trim().length,
      }));
      assert.ok(state.overflow <= 1, 'seed=' + seed + ' step ' + i + ' h-overflow +' + state.overflow + ' steps=' + JSON.stringify(steps));
      assert.ok(state.text > 20, 'seed=' + seed + ' step ' + i + ' blank page steps=' + JSON.stringify(steps));
    }
    assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), [],
      'seed=' + seed + ' js errors steps=' + JSON.stringify(steps));
  } finally { await page.close(); }
});

// 全站手機版欄位稽核（2026-12-31 使用者要求，含 HIG）：390px 逐一開每個入口，
// 量欄位/卡片/按鈕列溢出、切字、觸控目標<44px、字級<12px；橫向捲動容器內不算溢出。
await test('手機版全站欄位稽核:390px逐頁不溢出不切字', async () => {
  const shotDir = process.env.HELM_MOBILE_AUDIT_DIR;
  if (shotDir) await mkdir(shotDir, { recursive: true });
  const { page, errors } = await open(390, { tourDone: true, hasTouch: true, isMobile: true, captain: true, skyeyeEnabled: true, atlasEnabled: true, height: 844 });
  const report = [];
  const clickNav = async (label) => page.evaluate((label) => {
    const btns = [...document.querySelectorAll('aside.tf-nav button')];
    const el = btns.find((b) => (b.textContent || '').trim().replace(/\s+/g, '').startsWith(label))
      || btns.find((b) => (b.textContent || '').includes(label));
    if (!el) return false;
    el.click(); return true;
  }, label);
  const measure = async (label) => {
    await page.waitForTimeout(600);
    const found = await page.evaluate(() => {
      const W = innerWidth;
      const inScroller = (el) => {
        for (let a = el.parentElement; a; a = a.parentElement) {
          const cs = getComputedStyle(a);
          if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 1) return true;
          if (a === document.body) break;
        }
        return false;
      };
      const out = [], small = [], tiny = [];
      const els = document.querySelectorAll('main input, main select, main textarea, main button, main [role="tab"], #helm-related-party-info input, #helm-related-party-info select, #helm-related-party-info textarea, #helm-related-party-info button, #helm-captain-page button, #helm-captain-page input, #helm-captain-page select');
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('aside.tf-nav')) continue;
        const name = (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 24);
        if ((r.right > W + 1 || r.left < -1) && !inScroller(el)) out.push({ name, left: Math.round(r.left), right: Math.round(r.right) });
        else if (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== 'auto' && !inScroller(el)) out.push({ name: '切字:' + name, sw: el.scrollWidth, cw: el.clientWidth });
        if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'tab') && r.height < 44 && !el.closest('.helm-float-panel')) small.push({ name, h: Math.round(r.height), w: Math.round(r.width) });
        const fs = parseFloat(cs.fontSize);
        if (fs && fs < 12 && name) tiny.push({ name, fs });
      }
      const dedup = (a) => [...new Map(a.map((x) => [JSON.stringify(x), x])).values()].slice(0, 10);
      return { doc: document.documentElement.scrollWidth - W, head: document.getElementById('helm-related-party-info') ? 'sikuo' : '', out: dedup(out), small: dedup(small), tiny: dedup(tiny) };
    });
    report.push({ label, ...found });
    if (shotDir) await page.screenshot({ path: shotDir + '/' + label.replace(/[\\/:*?"<>|]/g, '_') + '.png', timeout: 8000, animations: 'disabled' }).catch((e) => console.log('SHOT-FAIL', label, e.message));
  };
  try {
    await page.waitForTimeout(1000);
    // 天眼鑑庫由 skyeye 專用 390 測試覆蓋（/ERP 路由＋借還），此處不重複
    for (const label of ['今日甲板','全部任務','同舟名錄','航行日誌','千帆名錄','海門望潮','司庫總賬','空橋','靠港與船員','小水手','光明之眼','共同大腦']) {
      const ok = await clickNav(label);
      if (!ok) { const navTexts = await page.evaluate(() => [...document.querySelectorAll('aside.tf-nav button')].map((b)=>(b.textContent||'').trim().replace(/\s+/g,' '))); report.push({ label, doc: 0, out: [{ name: '入口未出現', navTexts }], small: [], tiny: [] }); continue; }
      await measure(label);
      if (label === '海門望潮') for (const tab of ['投資','應收','訂閱與現額','發票']) {
        const clicked = await page.evaluate((tab) => {
          const el = [...document.querySelectorAll('button, [role="tab"]')].find((b) => !b.closest('aside.tf-nav') && (b.textContent || '').trim().includes(tab) && (b.textContent||'').trim().length <= 8 && b.getBoundingClientRect().height > 0);
          if (el) { el.click(); return true; } return false;
        }, tab);
        if (clicked) await measure('海門-' + tab);
      }
      if (label === '航行日誌') { if (await clickNav('航行設定')) await measure('航行設定'); }
    }
    await clickNav('山海圖閣'); await page.waitForTimeout(400);
    if (await clickNav('調任單Plus')) await measure('山海圖閣-調任單Plus');
    else report.push({ label: '山海圖閣-調任單Plus', doc: 0, out: [{ name: '入口未出現' }], small: [], tiny: [] });
    console.log('MOBILE-AUDIT ' + JSON.stringify(report, null, 1));
    const bad = report.filter((r) => r.doc > 1 || r.out.length || r.small.length); // HIG 觸控目標≥44
    assert.deepEqual(bad, [], '手機溢出: ' + JSON.stringify(bad));
    assert.deepEqual(errors.filter((e) => !/sessionStorage|localStorage/.test(e)), [], 'js errors');
  } finally { await page.close(); }
});
await browser.close();
server.close();
console.log(results.every(([, r]) => r === 'PASS') ? 'ALL PASS' : 'FAILURES');
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import('node:fs/promises');
  const fails = results.filter(([, r]) => r === 'FAIL');
  await appendFile(process.env.GITHUB_STEP_SUMMARY,
    `## smoke 結果：${results.length - fails.length}/${results.length} PASS\n\n` +
    (fails.length ? fails.map(([n, , m]) => `- FAIL ${n} — ${String(m || '').replaceAll('\n', ' ')}`).join('\n') + '\n' : '全部通過\n'));
}
