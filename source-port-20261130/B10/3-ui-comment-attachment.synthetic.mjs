import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const require=createRequire('/tmp/lab/');const pp=require('puppeteer-core');
const root='/tmp/hs8/dist/web';const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);}).listen(8100);
const W='01a1247f-520e-78eb-aa58-0a0e458185f6',U='11111111-1111-4111-8111-111111111111';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt='x.'+b64({sub:U,session_id:'s1',exp:Math.floor(Date.now()/1000)+3600})+'.y';
const iss=(n,o={})=>({id:`00000000-0000-4000-8000-00000000000${n}`,workspace_id:W,number:n,title:'合成任務'+n,status:'todo',priority:'medium',revision:1,project_id:null,parent_issue_id:null,assignee_type:null,assignee_id:null,position:n,labels:[],description:'',...o});
const pm=[],served=[];const cmts=[],atts=[],fops=[];let store=0,rsv=null;const rpcs=[];let live=[iss(1),iss(2)],arch=[],ops=[];
const j=(o,s=200)=>({status:s,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
const b=await pp.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1300,height:850});
const errs=[];p.on('console',m=>{if(/DBG|rror|Warn/.test(m.text()))console.error(m.text().slice(0,90));});p.on('pageerror',e=>errs.push(String(e)));
await p.setRequestInterception(true);
p.on('request',async r=>{const u=r.url();
 if(r.method()==='OPTIONS'&&u.includes('supabase.co'))return r.respond({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
 if(u.includes('/auth/v1/user'))return r.respond(j({id:U,email:'t@example.test',user_metadata:{full_name:'合成使用者'}}));
 if(u.includes('/functions/v1/helm-private-media')){pm.push(r.postData());return r.respond({status:200,contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync('/tmp/ui/att.png')});}
 if(u.includes('/functions/v1/helm-attachment-v2')){const op=new URL(u).searchParams.get('operation');fops.push(op);const hd=r.headers();
  if(op==='chunk'){store+=r.postData()?.length||0;const done=true;return r.respond(j({request_id:hd['x-helm-request'],issue_id:hd['x-helm-issue'],state:'pending_verify',offset_bytes:store}));}
  const bd=JSON.parse(r.postData()||'{}');
  if(op==='reserve'){rsv=bd;return r.respond(j({request_id:bd.request_id,issue_id:bd.issue_id,state:'uploading',offset_bytes:0}));}
  if(op==='finalize'){atts.push({id:'a0000000-0000-4000-8000-000000000001',issue_id:rsv.issue_id,comment_id:rsv.comment_id,filename:rsv.filename,content_type:rsv.mime,size_bytes:rsv.size_bytes,sha256:rsv.sha256,binding_state:'verified_binding',created_at:'2026-11-30T00:00:00Z'});return r.respond(j({request_id:bd.request_id,issue_id:bd.issue_id,state:'committed',sha256:rsv.sha256}));}
  return r.respond(j({},404));}
 if(u.includes('/rest/v1/rpc/')){const n=u.split('/rpc/')[1];const bd=JSON.parse(r.postData()||'{}');rpcs.push(n);
  if(n==='ownboard_owner_comment_create_20261126_v1'){const c={id:'c0000000-0000-4000-8000-0000000000'+String(10+cmts.length),issue_id:bd.p_issue_id,content:bd.p_body.content,revision:1,author_type:'member',author_id:U,created_at:'2026-11-30T00:00:00Z',updated_at:'2026-11-30T00:00:00Z',deleted_at:null};cmts.push(c);return r.respond(j({request_id:bd.p_request_id,state:'committed',issue_id:bd.p_issue_id,comment_id:c.id,issue_revision:1}));}
  if(n==='helm_owner_media_read_20261127_v1')return r.respond(j(bd.p_issue_id?{prefix:'TQ',issue:live.concat(arch).find(x=>x.id===bd.p_issue_id),labels:[],comments:(served.push(cmts.map(c=>c.content.slice(0,40)+'|'+c.revision)),cmts.filter(c=>c.issue_id===bd.p_issue_id)),activity:[],label_catalog:[],property_definitions:[],property_members:[],media_contract:'helm-owner-media-20261127-v1',attachments:atts.filter(a=>a.issue_id===bd.p_issue_id),actors:{members:[{id:U,name:'合成使用者'}],agents:[]}}:{prefix:'TQ',issues:live}));
  if(n==='ownboard_owner_display_config_20261126_v1')return r.respond(j({workspace_id:W,statuses:[{key:'todo',name:'待辦'},{key:'done',name:'完成'}],projects:[],issue_projects:{},preferences:[]}));
  if(n==='helm_task_reads_v1')return r.respond(j({archived_issues:arch,dependencies:[]}));
  if(n==='helm_task_op_v1'){ops.push(bd);if(bd.p_op==='comment_update'){const c=cmts.find(x=>x.id===bd.p_body.comment_id);if(c){c.content=bd.p_body.content;c.revision=2;c.updated_at='2026-11-30T01:00:00Z';}return r.respond(j({ok:1,comment_id:bd.p_body.comment_id,revision:2}));}if(bd.p_op==='archive'){const i=live.find(x=>x.id===bd.p_body.issue_id);live=live.filter(x=>x!==i);arch.push({...i,archived_at:'2026-11-30T00:00:00Z'});return r.respond(j({issue_id:i.id,archived:true}));}}
  return r.respond(j(n==='helm_task_op_v1'?{ok:1,comment_id:bd.p_body?.comment_id}:{},n==='helm_task_op_v1'?200:404));}
 r.continue();});
await p.evaluateOnNewDocument((jwt)=>{localStorage.setItem('zhuge_ai_os_google_auth_session_v1',JSON.stringify({access_token:jwt}));},jwt);
await p.goto('http://localhost:8100/index.html',{waitUntil:'load'});await new Promise(r=>setTimeout(r,2500));
const out={};
const t2=await p.evaluateHandle(()=>[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()==='合成任務2')[0]);
await t2.asElement().click();await new Promise(r=>setTimeout(r,2000));
const inputs=await p.$$('input[type=file]');out.fileInputs=inputs.length;
await p.evaluate(()=>{const e=document.querySelector('[contenteditable=true]:not(.comment-edit-form *)');});
const ed=await p.$$('[contenteditable=true]');
await ed[ed.length-1].click();await p.evaluate(()=>document.execCommand('insertText',false,'含附件留言'));
const ci=await p.$$('input[type=file]');await ci[ci.length-1].uploadFile('/tmp/ui/att.png');await new Promise(r=>setTimeout(r,800));
await p.screenshot({path:'/tmp/ui/att-1-staged.png'});
await p.evaluate(()=>document.querySelector('.comment-composer button.primary')?.click());await new Promise(r=>setTimeout(r,3500));
out.edgeOps=fops;out.comments=cmts.map(c=>c.content);out.atts=atts.map(a=>a.filename+':'+a.size_bytes+':'+a.comment_id);
out.rpcs=rpcs;out.ops=ops.map(o=>o.p_op+':'+JSON.stringify(o.p_body));
out.err=await p.evaluate(()=>[...document.querySelectorAll('[role=alert],.error,.comments-error')].map(e=>e.textContent.trim()).filter(Boolean));
out.attVisible=await p.evaluate(()=>document.body.innerText.includes('att.png'));
await new Promise(r=>setTimeout(r,1500));
out.imgs=await p.evaluate(()=>[...document.querySelectorAll('img')].filter(i=>/blob:|attachments/.test(i.src||i.dataset.privateSrc||'')).map(i=>({src:(i.src||'').slice(0,12),priv:i.dataset.privateSrc,w:i.naturalWidth})));
await new Promise(r=>setTimeout(r,3000));out.cards=await p.evaluate(()=>[...document.querySelectorAll('.comment-card')].map(c=>c.querySelector('.comment-body')?.innerHTML.slice(0,300)));out.errEls=await p.evaluate(()=>[...document.querySelectorAll('[class*=error],[role=alert],[role=status]')].map(e=>e.className+': '+e.textContent.trim().slice(0,120)));out.privateMediaCalls=pm.length;out.bodyHints=await p.evaluate(()=>document.body.innerText.split('\n').filter(l=>/待確認|尚未|失敗|錯誤|未送出|不符/.test(l)));out.served=served;out.commentHtml=await p.evaluate(()=>document.querySelector('.comment-card')?.querySelector('.comment-body, .comment-content, [class*=body]')?.outerHTML.slice(0,900)||document.querySelector('.comment-card').innerHTML.slice(700,1800));
await p.evaluate(()=>{const c=document.querySelector('.comment-composer');(c||document.body).scrollIntoView();document.querySelectorAll('.issue-detail-scroll').forEach(e=>e.scrollTop=e.scrollHeight);});await new Promise(r=>setTimeout(r,800));
await p.screenshot({path:'/tmp/ui/att-3-comment-result.png'});
await p.screenshot({path:'/tmp/ui/att-2-after.png'});
out.errs=errs.slice(0,5);console.log(JSON.stringify(out,null,1));await b.close();srv.close();
