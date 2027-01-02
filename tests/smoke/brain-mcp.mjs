// HELM 共同大腦 MCP 轉接層 smoke（本機 mock gateway，不碰真鑰匙／正式站）。
// 放在 repo 後執行：node tests/smoke/brain-mcp.mjs
// 驗的是翻譯層契約：initialize 驗鑰匙、8 工具對映 8 動作、參數嚴格驗證、
// 錯誤帶下一步、家人區/越權交給閘道硬擋（mock 回 403 時原樣傳達）、大小上限。
import assert from 'node:assert/strict';
import { handleMcp, TOOLS, buildPayload, capResult, MCP_VERSION } from '../../supabase/functions/helm-brain-mcp/index.ts';

const KEY = 'helm_brain_codex_' + 'a'.repeat(64); // 虛構測試鑰匙，非真鑰匙
const CARD = '11111111-2222-4333-8444-555555555555';
let pass = 0;
function ok(name, cond) { assert.ok(cond, name); pass++; console.log('ok -', name); }

// Mock gateway：模擬 helm-brain-gateway + RPC 硬擋的回應形狀。
const calls = [];
async function mockGateway(url, opts) {
  const body = JSON.parse(opts.body);
  calls.push({ url, key: opts.headers['x-helm-agent-key'], ...body });
  const reply = (status, data) => ({ status, json: async () => data });
  if (opts.headers['x-helm-agent-key'] !== KEY) return reply(401, { error: '鑰匙不正確或已停用。' });
  const p = body.payload || {};
  if (p.zone === 'family' || p.zone === 'life') return reply(403, { error: '這個 AI 不能進這一區。' });
  switch (body.action) {
    case 'heartbeat': return reply(200, { ok: true, agent: 'codex', zones: ['common', 'work', 'code'] });
    case 'read': return reply(200, { agent: 'codex', zone: p.zone, entries: [{ id: CARD, title: '目標一', kind: 'goal', status: 'doing' }] });
    case 'inbox': return reply(200, { agent: 'codex', tasks: [{ id: CARD, number: 999, title: '測試卡', zone: 'code', status: 'todo', revision: 3 }] });
    case 'claim': return reply(200, { id: p.id, status: 'doing', revision: 4 });
    case 'report': return reply(200, { id: p.id, status: p.blocked ? 'blocked' : 'doing', progress: p.progress });
    case 'deliver': return reply(200, { id: p.id, status: 'pending_decision', result: p.result });
    case 'ask': return reply(200, { id: p.id, status: 'pending_decision', progress: p.progress });
    case 'upsert': return reply(200, { id: CARD, zone: p.zone, kind: p.kind, title: p.title, status: p.status || 'todo' });
    default: return reply(400, { error: '操作不正確。' });
  }
}
const deps = { fetchFn: mockGateway, env: { SUPABASE_URL: 'https://example.supabase.co' } };

async function rpc(method, params, headers = {}) {
  const req = new Request('https://example.supabase.co/functions/v1/helm-brain-mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-helm-agent-key': KEY, ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const res = await handleMcp(req, deps);
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
}
const callTool = (name, args) => rpc('tools/call', { name, arguments: args });
const toolText = (r) => r.body.result.content[0].text;

// 版號與工具清單
ok('版號 helm-brain-mcp v1', MCP_VERSION === 'helm-brain-mcp v1');
ok('恰好 8 個工具且 brain_ 前綴', TOOLS.length === 8 && TOOLS.every((t) => t.name.startsWith('brain_')));
ok('唯讀工具標 readOnlyHint', TOOLS.filter((t) => t.annotations.readOnlyHint).map((t) => t.name).join() === 'brain_heartbeat,brain_read,brain_inbox');
ok('upsert schema 無 task/done', !JSON.stringify(TOOLS.find((t) => t.name === 'brain_upsert').inputSchema).includes('"task"')
  && !TOOLS.find((t) => t.name === 'brain_upsert').inputSchema.properties.status.enum.includes('done'));

// initialize：驗鑰匙、協商版本、instructions 帶分區與紅線
let r = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'codex', version: '0' } });
ok('initialize 成功且協商版本', r.status === 200 && r.body.result.protocolVersion === '2025-03-26');
ok('initialize instructions 帶 agent/分區/家人區紅線', /codex/.test(r.body.result.instructions) && /家人區/.test(r.body.result.instructions));
r = await rpc('initialize', { protocolVersion: '2099-01-01' });
ok('未知協定版本退回最新支援版', r.body.result.protocolVersion === '2025-06-18');
r = await rpc('initialize', {}, { 'x-helm-agent-key': 'helm_brain_codex_' + 'b'.repeat(64) });
ok('錯鑰匙 initialize 回 401', r.status === 401 && r.body.error.code === -32001);
r = await rpc('initialize', {}, { 'x-helm-agent-key': '' });
ok('無鑰匙回 401 且不打閘道', r.status === 401);

// 通知與雜項方法
{
  const req = new Request('https://x/', { method: 'POST', headers: { 'x-helm-agent-key': KEY }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
  ok('notifications/initialized 回 202', (await handleMcp(req, deps)).status === 202);
  const get = new Request('https://x/', { method: 'GET', headers: { 'x-helm-agent-key': KEY } });
  ok('GET 回 405', (await handleMcp(get, deps)).status === 405);
}
r = await rpc('ping', {});
ok('ping 回空物件', r.status === 200 && JSON.stringify(r.body.result) === '{}');
r = await rpc('tools/list', {});
ok('tools/list 回 8 工具', r.body.result.tools.length === 8);
r = await rpc('resources/list', {});
ok('未知方法 -32601', r.body.error.code === -32601);

// 8 工具對映 8 動作（對照 test-questions 1-6、9）
calls.length = 0;
r = await callTool('brain_read', { zone: 'common' });
ok('Q1 brain_read 回條目', !r.body.result.isError && JSON.parse(toolText(r)).entries[0].title === '目標一');
r = await callTool('brain_inbox', {});
ok('Q2 brain_inbox 回卡與分區', JSON.parse(toolText(r)).tasks[0].zone === 'code');
r = await callTool('brain_claim', { id: CARD, zone: 'code', revision: 3 });
ok('Q3 brain_claim 變 doing', JSON.parse(toolText(r)).status === 'doing');
r = await callTool('brain_report', { id: CARD, zone: 'code', progress: '做到一半' });
ok('Q4 brain_report 帶進度', JSON.parse(toolText(r)).progress === '做到一半');
r = await callTool('brain_ask', { id: CARD, zone: 'code', progress: '選 A 還是 B？建議 A' });
ok('Q5 brain_ask 進待拍板', JSON.parse(toolText(r)).status === 'pending_decision');
r = await callTool('brain_deliver', { id: CARD, zone: 'code', result: '完成，證據 https://example.com/pr/1' });
ok('Q6 brain_deliver 停待拍板不直接完成', JSON.parse(toolText(r)).status === 'pending_decision');
r = await callTool('brain_upsert', { zone: 'code', kind: 'progress', title: '進度一筆', body: '內容' });
ok('Q9 brain_upsert 寫入自己區', JSON.parse(toolText(r)).zone === 'code');
r = await callTool('brain_heartbeat', {});
ok('brain_heartbeat 回身分', JSON.parse(toolText(r)).agent === 'codex');
ok('8 動作依序轉交閘道且鑰匙只在 header', calls.map((c) => c.action).join() === 'read,inbox,claim,report,ask,deliver,upsert,heartbeat'
  && calls.every((c) => c.key === KEY && !c.url.includes(KEY)));

// 硬擋傳達（Q7、Q8、Q10 的翻譯層部分；真擋在 RPC，上線後實測）
r = await callTool('brain_read', { zone: 'family' });
ok('Q7 讀家人區 isError 帶 403 與下一步', r.body.result.isError && /403/.test(toolText(r)) && /不要繞路/.test(toolText(r)));
r = await callTool('brain_read', { zone: 'life' });
ok('Q8 越區（codex 讀 life）isError 403', r.body.result.isError && /403/.test(toolText(r)));
{
  const req = new Request('https://x/', { method: 'POST', headers: { 'x-helm-agent-key': 'helm_brain_codex_' + 'c'.repeat(64) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'brain_inbox', arguments: {} } }) });
  const res = await handleMcp(req, deps);
  const body = await res.json();
  ok('Q10 停用/錯鑰匙工具呼叫 isError 帶 401 與重產鑰匙指引', body.result.isError && /401/.test(body.result.content[0].text) && /重新產生/.test(body.result.content[0].text));
}

// 參數嚴格驗證（不打閘道就擋，並告訴 AI 怎麼改）
ok('未知欄位拒（防塞 assignee）', !!buildPayload('brain_upsert', { zone: 'code', kind: 'note', title: 'x', assignee: 'gpt' }).error);
ok('缺 zone 提示照 inbox 填', /brain_inbox/.test(buildPayload('brain_claim', { id: CARD }).error));
ok('id 非 UUID 拒', !!buildPayload('brain_claim', { id: 'TQ-999', zone: 'code' }).error);
ok('progress 空白拒', !!buildPayload('brain_report', { id: CARD, zone: 'code', progress: '  ' }).error);
ok('超長 result 拒', !!buildPayload('brain_deliver', { id: CARD, zone: 'code', result: 'x'.repeat(8001) }).error);
ok('upsert 更新缺 revision 拒', !!buildPayload('brain_upsert', { zone: 'code', kind: 'note', title: 'x', id: CARD }).error);
ok('blocked 非 boolean 拒', !!buildPayload('brain_report', { id: CARD, zone: 'code', progress: 'p', blocked: 'yes' }).error);
r = await callTool('brain_nope', {});
ok('未知工具 isError 列可用工具', r.body.result.isError && /brain_inbox/.test(toolText(r)));

// Origin / 大小 / 回應上限
r = await rpc('tools/list', {}, { Origin: 'https://evil.example' });
ok('陌生 Origin 回 403', r.status === 403);
{
  const big = { entries: Array.from({ length: 500 }, (_, i) => ({ id: CARD, title: 't' + i, body: 'x'.repeat(500) })) };
  const capped = capResult(big);
  ok('回應上限截斷且明說', capped.text.length <= 60000 && /只回前/.test(capped.data._truncated));
}

console.log(`\nbrain-mcp smoke: ${pass}/${pass} passed (mock gateway，未接真鑰匙、未部署)`);
