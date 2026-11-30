import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const require=createRequire('/downloads/work/harness/');const pp=require('puppeteer-core');
const root=process.env.ROOT||'/downloads/work/helm';const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(8100);
const W='01a1247f-520e-78eb-aa58-0a0e458185f6',U='11111111-1111-4111-8111-111111111111';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt='x.'+b64({sub:U,session_id:'s1',exp:Math.floor(Date.now()/1000)+3600})+'.y';
const iss=(n,o={})=>({id:`00000000-0000-4000-8000-00000000000${n}`,workspace_id:W,number:n,title:'合成任務'+n,status:'todo',priority:'medium',revision:1,project_id:null,parent_issue_id:null,assignee_type:null,assignee_id:null,position:n,labels:[],description:'',...o});
const upd=[];const pm=[],served=[];const cmts=[],atts=[],fops=[];let store=0,rsv=null;const rpcs=[];let live=[iss(1,{start_date:'2026-11-25',due_date:'2026-12-05'}),iss(2,{start_date:'2026-11-28',due_date:'2026-12-10'})],arch=[],ops=[];
const j=(o,s=200)=>({status:s,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
const b=await pp.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1300,height:850});
const errs=[];p.on('console',m=>{if(/./.test(m.text()))console.error(m.text().slice(0,300));});p.on('pageerror',e=>errs.push(String(e)));
await p.setRequestInterception(true);
const allu=[];p.on('request',async r=>{const u=r.url();allu.push(r.method()+' '+u.slice(0,120));
 if(r.method()==='OPTIONS'&&u.includes('supabase.co'))return r.respond({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
 if(u.includes('/auth/v1/user'))return r.respond(j({id:U,email:'t@example.test',user_metadata:{full_name:'合成使用者'}}));
 if(u.includes('/functions/v1/helm-private-media')){pm.push(r.postData());return r.respond({status:200,contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync('/downloads/work/harness/out/att.png')});}
 if(u.includes('/functions/v1/helm-attachment-v2')){const op=new URL(u).searchParams.get('operation');fops.push(op);const hd=r.headers();
  if(op==='chunk'){store+=r.postData()?.length||0;const done=true;return r.respond(j({request_id:hd['x-helm-request'],issue_id:hd['x-helm-issue'],state:'pending_verify',offset_bytes:store}));}
  const bd=JSON.parse(r.postData()||'{}');
  if(op==='reserve'){rsv=bd;return r.respond(j({request_id:bd.request_id,issue_id:bd.issue_id,state:'uploading',offset_bytes:0}));}
  if(op==='finalize'){atts.push({id:'a0000000-0000-4000-8000-000000000001',issue_id:rsv.issue_id,comment_id:rsv.comment_id,filename:rsv.filename,content_type:rsv.mime,size_bytes:rsv.size_bytes,sha256:rsv.sha256,binding_state:'verified_binding',created_at:'2026-11-30T00:00:00Z'});return r.respond(j({request_id:bd.request_id,issue_id:bd.issue_id,state:'committed',sha256:rsv.sha256}));}
  return r.respond(j({},404));}
 if(u.includes('/rest/v1/rpc/')){const n=u.split('/rpc/')[1];const bd=JSON.parse(r.postData()||'{}');rpcs.push(n);
  if(n==='ownboard_owner_issue_basic_update_20261126_v1'){upd.push(bd);const i=live.find(x=>x.id===bd.p_issue_id);Object.assign(i,{description:bd.p_patch.description??i.description,revision:i.revision+1});return r.respond(j({request_id:bd.p_request_id,state:'committed',issue_id:i.id,revision:i.revision}));}
  if(n==='ownboard_owner_comment_create_20261126_v1'){const c={id:'c0000000-0000-4000-8000-0000000000'+String(10+cmts.length),issue_id:bd.p_issue_id,content:bd.p_body.content,revision:1,author_type:'member',author_id:U,created_at:'2026-11-30T00:00:00Z',updated_at:'2026-11-30T00:00:00Z',deleted_at:null};cmts.push(c);return r.respond(j({request_id:bd.p_request_id,state:'committed',issue_id:bd.p_issue_id,comment_id:c.id,issue_revision:1}));}
  if(n==='helm_owner_media_read_20261127_v1')return r.respond(j(bd.p_issue_id?{prefix:'TQ',issue:live.concat(arch).find(x=>x.id===bd.p_issue_id),labels:[],comments:(served.push(cmts.map(c=>c.content.slice(0,40)+'|'+c.revision)),cmts.filter(c=>c.issue_id===bd.p_issue_id)),activity:[],label_catalog:[],property_definitions:[],property_members:[],media_contract:'helm-owner-media-20261127-v1',attachments:atts.filter(a=>a.issue_id===bd.p_issue_id),actors:{members:[{id:U,name:'合成使用者'}],agents:[]}}:{prefix:'TQ',issues:live}));
  if(n==='ownboard_owner_display_config_20261126_v1')return r.respond(j({workspace_id:W,statuses:[{key:'todo',name:'待辦'},{key:'done',name:'完成'}],projects:[],issue_projects:{},preferences:[]}));
  if(n==='helm_task_reads_v1')return r.respond(j({archived_issues:arch,dependencies:[]}));
  if(n==='helm_task_op_v1'){ops.push(bd);globalThis.__led=globalThis.__led||new Map();{const L=globalThis.__led.get(bd.p_request_id);if(L){if(L.op!==bd.p_op||L.fp!==JSON.stringify(bd.p_body))return r.respond(j({message:'request mismatch',code:'22023'},400));return r.respond(j({...L.res,replayed:true}));}}const __rs=r.respond.bind(r);r.respond=(x)=>{if(x.status===200&&!(globalThis.__noled))globalThis.__led.set(bd.p_request_id,{op:bd.p_op,fp:JSON.stringify(bd.p_body),res:JSON.parse(x.body)});return __rs(x);};if(bd.p_op==='comment_update'){const c=cmts.find(x=>x.id===bd.p_body.comment_id);if(c){c.content=bd.p_body.content;c.revision=2;c.updated_at='2026-11-30T01:00:00Z';}return r.respond(j({ok:1,comment_id:bd.p_body.comment_id,revision:2}));}if(globalThis.__mode==='conflict'&&bd.p_op==='archive'){globalThis.__mode=null;return r.respond(j({message:'version_conflict',code:'P0001'},409));}if(globalThis.__mode==='500'&&bd.p_op==='archive'){globalThis.__mode=null;return r.respond(j({message:'boom'},500));}if(globalThis.__mode==='applied500'&&bd.p_op==='archive'){globalThis.__mode=null;const i=live.find(x=>x.id===bd.p_body.issue_id);live=live.filter(x=>x!==i);arch.push({...i,archived_at:'2026-11-30T00:00:00Z'});globalThis.__led.set(bd.p_request_id,{op:bd.p_op,fp:JSON.stringify(bd.p_body),res:{issue_id:i.id,archived:true}});return r.respond(j({message:'boom'},500));}if(globalThis.__mode==='delfail'&&bd.p_op==='delete_archived'){globalThis.__mode=null;return r.respond(j({message:'boom'},500));}if(bd.p_op==='delete_archived'){arch=arch.filter(x=>x.id!==bd.p_body.issue_id);return r.respond(j({deleted:true}));}if(bd.p_op==='relation_add'||bd.p_op==='relation_remove'){const a=live.find(x=>x.id===bd.p_body.issue_id);if(bd.p_body.version!==a.revision)return r.respond(j({message:'version conflict',code:'40001'},409));if(bd.p_body.type==='parent')a.parent_issue_id=bd.p_op==='relation_add'?bd.p_body.related_id:null;a.revision++;return r.respond(j({issue_id:a.id,revision:a.revision}));}if(bd.p_op==='restore'){const i=arch.find(x=>x.id===bd.p_body.issue_id);arch=arch.filter(x=>x!==i);live.push({...i,archived_at:null,revision:i.revision+1});return r.respond(j({issue_id:i.id,restored:true}));}if(bd.p_op==='archive'){const i=live.find(x=>x.id===bd.p_body.issue_id);live=live.filter(x=>x!==i);arch.push({...i,archived_at:'2026-11-30T00:00:00Z'});return r.respond(j({issue_id:i.id,archived:true}));}}
  return r.respond(j(n==='helm_task_op_v1'?{ok:1,comment_id:bd.p_body?.comment_id}:{},n==='helm_task_op_v1'?200:404));}
 r.continue();});
await p.evaluateOnNewDocument((jwt)=>{localStorage.setItem('zhuge_ai_os_google_auth_session_v1',JSON.stringify({access_token:jwt}));},jwt);
await p.goto('http://localhost:8100/'+(process.env.PAGE||'index.html'),{waitUntil:'load'});await new Promise(r=>setTimeout(r,2500));
const sleep=t=>new Promise(r=>setTimeout(r,t));const out={};
const snap=()=>p.evaluate(()=>{const t=document.body.innerText;return {todoCards:[...document.querySelectorAll('.task-card')].map(e=>e.innerText.split('\n').slice(0,3).join('|')),note:/Archive is not connected/.test(t),archTab:document.getElementById('other-tasks-tab-archived')?.innerText,alerts:[...document.querySelectorAll('[role=alert]')].map(x=>x.innerText.slice(0,120)),toast:(t.match(/TQ-\d+ was archived\./)||[null])[0]};});
const arc=async()=>{await p.evaluate(()=>{if(!document.getElementById('other-tasks-tab-archived'))document.querySelector('.other-tasks-trigger')?.click();});await sleep(500);await p.evaluate(()=>document.getElementById('other-tasks-tab-archived')?.click());await sleep(700);return p.evaluate(()=>({tab:document.getElementById('other-tasks-tab-archived')?.innerText.replace(/\n/g,' '),list:(document.getElementById('other-tasks-list')?.innerText||'').slice(0,160).replace(/\n/g,'|')}));};
const ctx=idx=>p.evaluate(i=>{const e=document.querySelectorAll('.board-column:not(.status-archived) .task-card')[i];e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:300}));},idx);
const clickTxt=re=>p.evaluate(s=>{[...document.querySelectorAll('[role=menuitem],button')].find(x=>new RegExp(s).test(x.textContent))?.click();},re);
out.s0=await snap();
if(process.env.SC==='R'){await p.goto('http://localhost:8100/index.html?project=local&issue=TQ-2',{waitUntil:'load'});await sleep(3500);
out.btnsBefore=await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>(b.innerText||b.getAttribute('aria-label')||'').trim().replace(/\n/g,' ')+(b.disabled?'(d)':'')).filter(x=>/parent|Parent|sub-issue|父|子|Remove|移除|related/.test(x)));
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/Set parent issue|設定父議題/.test(x.innerText));b&&b.click();});await sleep(800);
out.pickerItems=await p.evaluate(()=>[...document.querySelectorAll('[role=option],[role=menuitem],li,button')].map(x=>x.innerText.trim().replace(/\n/g,' ')).filter(x=>/TQ-1/.test(x)).slice(0,3));
await p.evaluate(()=>{const b=[...document.querySelectorAll('[role=option],[role=menuitem],li,button')].find(x=>/TQ-1/.test(x.innerText)&&!/Copy/.test(x.innerText));b&&b.click();});await sleep(2500);
out.opsRel=ops.map(o=>o.p_op+':'+JSON.stringify(o.p_body));out.parent=live.map(x=>x.number+'->'+x.parent_issue_id);
out.relTxt=await p.evaluate(()=>[...document.querySelectorAll('.issue-relation-row,.issue-relation,[class*=relation]')].map(e=>e.innerText.replace(/\s+/g,' ')).filter(x=>/TQ-1/.test(x)).slice(0,2));await p.evaluate(()=>{[...document.querySelectorAll('.issue-relation-remove')][0]?.click();});await sleep(2500);out.opsRel2=ops.map(o=>o.p_op);out.parent2=live.map(x=>x.number+'->'+x.parent_issue_id);out.relAfter=await p.evaluate(()=>[...document.querySelectorAll('.issue-relation-remove')].length);
out.alerts=(await snap()).alerts;out.errs=errs.slice(0,3);console.log(JSON.stringify(out));await b.close();srv.close();process.exit(0);}
if(process.env.SC==='G'){const seed={'trqn_helm_ops_pending_20261130_v1':JSON.stringify({fn:'helm_task_op_v1',op:'archive',requestId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',body:{issue_id:'00000000-0000-4000-8000-000000000002',version:1}}),['trqn_helm_task_pending_20261126_v1:'+U]:JSON.stringify({x:1}),['helm.worklog.pending.v1:'+U]:JSON.stringify([{id:'w1'}]),['helm.worklog.words.v1:'+U]:JSON.stringify({a:1}),['trqn.helm.personal-board-view.v1.'+U]:'{"v":"formal"}'};
await p.evaluateOnNewDocument((sd)=>{if(!sessionStorage.getItem('seeded')){for(const k in sd)localStorage.setItem(k,sd[k]);sessionStorage.setItem('seeded','1');}},seed);
const ld=async()=>{await p.goto('http://localhost:8100/index.html?project=local',{waitUntil:'load'});await sleep(3500);};
const keys=()=>p.evaluate((ks)=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),Object.keys(seed));
await ld();out.seedOk=JSON.stringify(await keys())===JSON.stringify(seed);
await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(3000);
out.ungated_ops=ops.length;out.ungated_alerts=(await snap()).alerts;out.ungated_arch=arch.length;
await p.evaluate(()=>localStorage.setItem('cand7.write_gate.v1',JSON.stringify({issue:'00000000-0000-4000-8000-000000000001',ops:['archive','restore']})));
await ld();await ctx(1);await sleep(400);await clickTxt('Archive issue');await sleep(3000);
out.gated_wrongid_ops=ops.length;out.gated_wrongid_alerts=(await snap()).alerts;
await ld();await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(3000);
out.gated_ok_ops=ops.map(o=>o.p_op+':'+o.p_body.issue_id.slice(-1)+':'+o.p_request_id.slice(0,8));out.gated_ok_arch=arch.map(x=>x.number);
out.seedUnchanged=JSON.stringify(await keys())===JSON.stringify(seed);
out.candKeys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/^cand7\./.test(k)));
out.rpcs=[...new Set(rpcs)];out.errs=errs.slice(0,3);console.log(JSON.stringify(out));await b.close();srv.close();process.exit(0);}
if(process.env.SC==='C'){globalThis.__mode='applied500';await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);out.c1=await snap();
await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(3000);out.c2=await snap();out.c2_arc=await arc();out.rids=ops.map(o=>o.p_op+':'+o.p_request_id.slice(0,8));out.pend=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/ops_pending/.test(k)));
// undo: archive TQ-2 then Undo
await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);out.c3_arc=await arc();await clickTxt('^Undo');await sleep(2500);out.c4_undo=await snap();out.c4_arc=await arc();out.arch=arch.map(x=>x.number);out.live=live.map(x=>x.number);out.opsAll=ops.map(o=>o.p_op);console.log(JSON.stringify(out));await b.close();srv.close();process.exit(0);}
if(process.env.SC==='D'){await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);await arc();
const delbtn=()=>p.evaluate(()=>{const b=[...document.querySelectorAll('.archived-task-delete')][0];b&&b.click();return !!b;});
out.d0=await delbtn();await sleep(800);out.dlg=await p.evaluate(()=>document.querySelector('.delete-dialog')?.innerText.slice(0,200));
globalThis.__mode='delfail';await clickTxt('^(Delete|Permanently delete|永久刪除)');await sleep(500);
const confirm=async()=>p.evaluate(()=>{const b=[...document.querySelectorAll('.delete-dialog button')].find(x=>/delete|刪除/i.test(x.innerText)&&!/cancel|取消/i.test(x.innerText));b&&b.click();return b?b.innerText:null;});
out.confirm1=await confirm();await sleep(2500);out.d1=await snap();out.d1_arch=arch.map(x=>x.number);
out.d1_arc=await arc();
await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(3000);out.d2=await snap();out.d2_arch=arch.map(x=>x.number);out.opsAll=ops.map(o=>o.p_op+':'+o.p_request_id.slice(0,8));out.pend=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/ops_pending/.test(k)));
out.d2_arc=await arc();await delbtn();await sleep(800);await confirm();await sleep(2500);out.d3_arch=arch.map(x=>x.number);out.d3_arc=await arc();out.d3_alerts=(await snap()).alerts;out.opsAll2=ops.map(o=>o.p_op);
console.log(JSON.stringify(out));await b.close();srv.close();process.exit(0);}
if(process.env.SC==='B'){globalThis.__mode='500';await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);out.b1_500=await snap();
out.btns=await p.evaluate(()=>[...document.querySelectorAll('button')].map(x=>x.innerText.trim()).filter(x=>/查回|重試|Try again|Retry/.test(x)));
await clickTxt('查回|Try again');await sleep(3000);out.b2_recover=await snap();out.b2_arch=arch.map(x=>x.number);await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(3000);out.b3_next=await snap();out.b3_arch=arch.map(x=>x.number);out.rids=ops.map(o=>o.p_op+':'+o.p_request_id);out.pend=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/pend|ops/i.test(k)));await p.screenshot({path:'/downloads/work/harness/out/archive-recovery.png'});console.log(JSON.stringify(out));await b.close();srv.close();process.exit(0);}
globalThis.__mode='conflict';await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);out.s1_conflict=await snap();out.s1_ops=ops.length;
// S3 success
await ctx(0);await sleep(400);await clickTxt('Archive issue');await sleep(2500);out.s3_ok=await snap();out.s3_ok_arc=await arc();out.s3_arch=arch.map(x=>x.number);out.s3_live=live.map(x=>x.number);
// S4 reload persists
await p.reload({waitUntil:'load'});await sleep(3500);out.s4_reload=await snap();out.s4_reload_arc=await arc();
// S5 restore
await clickTxt('^Restore');await sleep(2500);out.s5_restore=await snap();out.s5_restore_arc=await arc();out.s5_arch=arch.map(x=>x.number);out.s5_live=live.map(x=>x.number);
out.ops=ops.map(o=>o.p_op+':'+(o.p_body.version??''));out.errs=errs.slice(0,3);
await p.screenshot({path:'/downloads/work/harness/out/archive-flow-final.png'});
console.log(JSON.stringify(out));await b.close();srv.close();
