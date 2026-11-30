import * as C from '/tmp/hs8/web/src/supabase/connection';
const store=new Map<string,string>();
(globalThis as any).localStorage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v),removeItem:(k:string)=>void store.delete(k),key:(i:number)=>[...store.keys()][i]??null,get length(){return store.size;}};
(globalThis as any).window={addEventListener(){},dispatchEvent(){return true;},open(){return null;}};
(globalThis as any).location={origin:'http://x',search:''};
Object.defineProperty(globalThis,'navigator',{value:{locks:{request:async(_k:string,_o:any,f:any)=>f({})}},configurable:true});
const U='11111111-1111-4111-8111-111111111111',W='01a1247f-520e-78eb-aa58-0a0e458185f6';
const iss=(n:number,over:any={})=>({id:`00000000-0000-4000-8000-00000000000${n}`,workspace_id:W,number:n,title:'T'+n,status:'todo',priority:'medium',revision:1,project_id:null,parent_issue_id:null,assignee_type:null,assignee_id:null,position:n,labels:[],...over});
let live=[iss(1),iss(2),iss(3)] as any[],arch:any[]=[],deps:any[]=[],comments:any[]=[{id:'c0000000-0000-4000-8000-000000000001',issue_id:iss(1).id,content:'hi',revision:1,author_type:'member',author_id:U,created_at:'t',updated_at:'t',deleted_at:null}],log:any[]=[],projects:any[]=[],failNext=0,seen=new Set<string>();
const J=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
(globalThis as any).fetch=async(url:string,init:any)=>{
 if(url.endsWith('/auth/v1/user'))return J({id:U});
 const name=url.split('/rpc/')[1];const b=JSON.parse(init.body||'{}');log.push([name,b]);
 if(failNext&&name==='helm_task_op_v1'){failNext=0;return J({code:'XX000'},503);}
 switch(name){
  case 'helm_owner_media_read_20261127_v1':case 'ownboard_owner_issue_read_20261126_v1':{const M=name.startsWith('helm_')&&!(globalThis as any).__noContract;if(b.p_issue_id===null)return J({prefix:'TQ',issues:live});const i=live.concat(arch).find(x=>x.id===b.p_issue_id);return J({prefix:'TQ',issue:i,labels:[],comments:comments.filter(c=>c.issue_id===i.id),activity:[{id:'a1',issue_id:i.id,actor_type:'member',actor_id:U,action:'status_changed',details:{from:'todo',to:'done'},created_at:'t'}],label_catalog:[],property_definitions:[],property_members:[],...(M?{media_contract:'helm-owner-media-20261127-v1',attachments:[{id:'f1',issue_id:i.id,comment_id:null,filename:'a.png',content_type:'image/png',size_bytes:3,created_at:'t',binding_state:'bound',sha256:'ab'},{id:'f2',issue_id:i.id,comment_id:comments[0].id,filename:'b.pdf',content_type:'application/pdf',size_bytes:4,created_at:'t',binding_state:'bound',sha256:'cd'}],actors:{members:[{id:U,name:'測試成員',avatar_url:null}],agents:[]}}:{})});}
  case 'ownboard_owner_display_config_20261126_v1':return J({workspace_id:W,statuses:[{key:'todo',name:'Todo'}],projects,issue_projects:{},preferences:[]});
  case 'helm_task_reads_v1':return J({archived_issues:arch,dependencies:deps});
  case 'helm_task_op_v1':{
   if(seen.has(b.p_request_id))return J({replayed:true});seen.add(b.p_request_id);const bd=b.p_body;
   const find=(id:string)=>live.find(x=>x.id===id);
   if(b.p_op==='archive'){const i=find(bd.issue_id);if(!i||i.revision!==bd.version)return J({code:'40001'},400);live=live.filter(x=>x!==i);i.revision++;arch.push({...i,archived_at:'2026-11-30'});return J({issue_id:i.id,archived:true,revision:i.revision});}
   if(b.p_op==='restore'){const k=arch.findIndex(x=>x.id===bd.issue_id);if(k<0)return J({code:'23505'},400);const [i]=arch.splice(k,1);i.revision++;delete i.archived_at;live.push(i);return J({issue_id:i.id,archived:false});}
   if(b.p_op==='delete_archived'){arch=arch.filter(x=>x.id!==bd.issue_id);return J({deleted:true});}
   if(b.p_op==='relation_add'){const a=find(bd.issue_id);if(bd.type==='parent'){a.parent_issue_id=bd.related_id;}else if(bd.type==='blocks')deps.push({issue_id:a.id,depends_on_issue_id:bd.related_id,type:'blocks'});else if(bd.type==='blocked_by')deps.push({issue_id:bd.related_id,depends_on_issue_id:a.id,type:'blocks'});else deps.push({issue_id:a.id,depends_on_issue_id:bd.related_id,type:'related'});a.revision++;return J({ok:1});}
   if(b.p_op==='comment_update'){const c=comments.find(x=>x.id===bd.comment_id);c.content=bd.content;c.revision++;return J({comment_id:c.id});}
   if(b.p_op==='comment_delete'){const c=comments.find(x=>x.id===bd.comment_id);c.deleted_at='x';return J({deleted:true});}
  }
  case 'helm_task_assign_v1':{const i=live.find(x=>x.id===b.p_issue_id);if(i.revision!==b.p_version)return J({code:'40001'},400);i.assignee_id=b.p_assignee==='self'?U:null;i.assignee_type=b.p_assignee==='self'?'member':null;i.revision++;return J({revision:i.revision});}
  case 'helm_project_op_v1':{if(b.p_op==='project_create'){projects.push({id:b.p_request_id,title:b.p_body.title});return J({id:b.p_request_id,title:b.p_body.title});}if(b.p_op==='readme_get')return J({project_id:b.p_body.project_id,content:'',version:0});if(b.p_op==='readme_save')return J({project_id:b.p_body.project_id,content:b.p_body.content,version:1,updated_at:'t'});if(b.p_op==='label_create')return J({label:b.p_body.label});if(b.p_op==='label_list')return J({labels:['x']});}
 }
 return J({code:'XX'},404);
};
let fails=0;const ok=(n:string,c:any)=>{console.log(c?'PASS':'FAIL',n);if(!c)fails++;};
await C.connect('tok');
const api=(p:string,m='GET',b?:any)=>C.readAPI(p,{method:m,body:b?JSON.stringify(b):undefined});
const t1=iss(1).id,t2=iss(2).id,t3=iss(3).id;
let r:any=await api(`/api/tasks/${t1}/archive`,'POST',{version:1});
ok('archive returns archivedAt',r.task.archivedAt==='2026-11-30'&&r.task.version===2);
r=await api('/api/tasks?archived=true');ok('archived list has 1',r.tasks.length===1&&r.tasks[0].id===t1);
r=await api('/api/tasks');ok('live list excludes archived',r.tasks.every((t:any)=>t.id!==t1));
r=await api(`/api/tasks/${t1}/restore`,'POST',{version:2});ok('restore',r.task.id===t1&&r.task.version===3);
try{await api(`/api/tasks/${t1}/archive`,'POST',{version:1});ok('stale version rejected',false);}catch(e:any){ok('stale version rejected: '+e.message,/重新讀取/.test(e.message));}
ok('no pending left after 4xx',C.opsPending()===null);
await api(`/api/tasks/${t1}/archive`,'POST',{version:3});await api(`/api/tasks/${t1}`,'DELETE',{version:4});r=await api('/api/tasks?archived=true');ok('permanent delete',r.tasks.length===0);
r=await api(`/api/tasks/${t2}/relations/blocks/${t3}`,'POST',{version:1});ok('blocks relation projected',r.task.relations.blocks[0]?.id===t3&&r.relatedTask.relations.blockedBy[0]?.id===t2);
r=await api(`/api/tasks/${t3}/relations/parent/${t2}`,'POST',{version:2});ok('parent relation',r.task.relations.parent?.id===t2&&r.relatedTask.relations.subIssues[0]?.id===t3);
r=await api(`/api/tasks/${t2}`,'PATCH',{version:2,assigneeTarget:'current-user'});ok('assign self',r.task.assignee.id===U);
try{await api(`/api/tasks/${t2}`,'PATCH',{version:3,assigneeTarget:'codex-agent'});ok('agent assign refused',false);}catch(e:any){ok('agent assign refused',/代理/.test(e.message));}
const cid='c0000000-0000-4000-8000-000000000001';await C.readAPI(`/api/tasks/${t1}`).catch(()=>{});
// comments live on t1 which was deleted in mock; use detail cache path via archive-restored? skip if missing
r=await api('/api/projects','POST',{id:'x',name:'新專案',workspacePath:null});ok('project create via project_op',r.project.name==='新專案');
r=await api(`/api/projects/${r.project.id}/readme`,'PUT',{content:'# hi'});ok('readme save',r.readme.version===1);
failNext=1;try{await api(`/api/tasks/${t3}/archive`,'POST',{version:2});ok('503 -> pending',false);}catch(e:any){ok('503 keeps pending request id',C.opsPending()!==null&&/待確認/.test(e.message));}
try{await api(`/api/tasks/${t2}/archive`,'POST',{version:3});ok('new op blocked while pending',false);}catch(e:any){ok('new op blocked while pending',/待確認/.test(e.message));}
const before=log.filter(l=>l[0]==='helm_task_op_v1').length;const rr:any=await C.recoverOpsPending();
const last=log.filter(l=>l[0]==='helm_task_op_v1');ok('recover replays SAME request id',last[last.length-1][1].p_request_id===last[last.length-2][1].p_request_id&&last.length===before+1&&C.opsPending()===null);
live.push(iss(9));comments.length=0;comments.push({id:'c0000000-0000-4000-8000-000000000009',issue_id:iss(9).id,content:'hi',revision:1,author_type:'member',author_id:U,created_at:'t',updated_at:'t',deleted_at:null});
{const t=iss(9).id;const cs:any=await api(`/api/tasks/${t}/comments`,'GET');ok('comment author resolved from actors (name, not 未識別)',cs.comments[0]&&cs.comments[0].authorName==='測試成員'&&cs.comments[0].attachments.length===1&&cs.comments[0].attachments[0].filename==='b.pdf');
const at:any=await api(`/api/tasks/${t}/attachments`,'GET');ok('task attachments route returns only non-comment attachments',at.attachments.length===1&&at.attachments[0].filename==='a.png');
const ac:any=await api(`/api/tasks/${t}/activities`,'GET');ok('activity maps status_changed with from/to',ac.activities[0].changes[0].field==='status'&&ac.activities[0].changes[0].after==='done');
(globalThis as any).__noContract=true;try{live.push(iss(8));await api(`/api/tasks/${iss(8).id}/comments`,'GET');ok('missing media contract rejected',false);}catch(e:any){ok('missing media contract rejected (no empty substitute)',/附件與身份契約/.test(e.message));}(globalThis as any).__noContract=false;}
console.log(fails?'FAILS '+fails:'ALL PASS (mock only)');
