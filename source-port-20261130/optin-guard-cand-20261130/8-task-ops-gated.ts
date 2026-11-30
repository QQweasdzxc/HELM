/* HELM owner task/project operations adapter. Maps the original taskboard HTTP routes onto the live
   helm_task_op_v1 / helm_task_assign_v1 / helm_task_reads_v1 / helm_project_op_v1 RPCs.
   Every call carries a request id kept in localStorage until the answer is confirmed, so an uncertain
   result is replayed with the SAME id (server ledger makes that idempotent) and never re-sent as a new action. */
export type Rpc=(name:string,body:any)=>Promise<any>;
const uuid=(x:any)=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const KEY='cand7.trqn_helm_ops_pending_v1';
type Pending={fn:string,op:string,requestId:string,body:any};
export function opsPending():Pending|null{try{const r=localStorage.getItem(KEY);return r?JSON.parse(r):null;}catch{return null;}}
const GATE='cand7.write_gate.v1';
/* Client-side UI guard only (server still accepts every op). Default: everything blocked. Allowed: helm_task_op_v1 with an op in gate.ops on exactly gate.issue. */
function gateCheck(fn:string,op:string,body:any){
 let g:any=null;try{g=JSON.parse(localStorage.getItem(GATE)||'null');}catch{}
 const ok=g&&uuid(g.issue)&&Array.isArray(g.ops)&&fn==='helm_task_op_v1'&&['archive','restore','delete_archived'].includes(op)&&g.ops.includes(op)&&body&&body.issue_id===g.issue;
 if(!ok)throw Error('候選版寫入已鎖定：僅允許已核准測試任務的封存/還原/刪除，其他操作一律不送出。');
}
async function call(rpc:Rpc,fn:'helm_task_op_v1'|'helm_project_op_v1'|'helm_task_assign_v1',op:string,body:any,requestId?:string){
 gateCheck(fn,op,body);
 const prior=opsPending();
 if(prior&&prior.requestId!==requestId)throw Error('前次操作待確認，請先查回，未另送新請求');
 const id=requestId??crypto.randomUUID();
 localStorage.setItem(KEY,JSON.stringify({fn,op,requestId:id,body}));
 const args=fn==='helm_task_assign_v1'?{p_request_id:id,...body}:{p_request_id:id,p_op:op,p_body:body};
 try{const r=await rpc(fn,args);localStorage.removeItem(KEY);return r;}
 catch(e:any){
  if(e&&e.status&&e.status>=400&&e.status<500&&e.status!==408&&e.status!==429){localStorage.removeItem(KEY);throw e;}
  throw Error('操作結果待確認，已保留請求識別，請按查回，勿重複送出。');
 }
}
export function clearOpsPending(){try{localStorage.removeItem(KEY);}catch{}}
export async function recoverOps(rpc:Rpc){const p=opsPending();if(!p)return null;return call(rpc,p.fn as any,p.op,p.body,p.requestId);}
export const taskOp=(rpc:Rpc,op:string,body:any)=>call(rpc,'helm_task_op_v1',op,body);
export const projectOp=(rpc:Rpc,op:string,body:any)=>call(rpc,'helm_project_op_v1',op,body);
export const assignOp=(rpc:Rpc,issueId:string,version:number,assignee:'self'|'none')=>call(rpc,'helm_task_assign_v1','assign',{p_issue_id:issueId,p_version:version,p_assignee:assignee});
export function relationsFor(id:string,snap:any,deps:any[],project:(i:any)=>any){
 const by=new Map<string,any>();for(const i of snap.issues)by.set(i.id,i);
 const sum=(i:any)=>i?project(i):null;
 const me=by.get(id);
 const s=(i:any)=>{const p=project(i);return {id:p.id,identifier:p.identifier,externalKey:null,projectId:p.projectId,title:p.title,status:p.status,priority:p.priority,assignee:p.assignee,archivedAt:null};};
 const out:any={parent:me?.parent_issue_id&&by.get(me.parent_issue_id)?s(by.get(me.parent_issue_id)):null,subIssues:snap.issues.filter((i:any)=>i.parent_issue_id===id).map(s),blockedBy:[],blocks:[],related:[]};
 for(const d of deps){
  if(d.type==='blocks'){if(d.issue_id===id&&by.get(d.depends_on_issue_id))out.blocks.push(s(by.get(d.depends_on_issue_id)));if(d.depends_on_issue_id===id&&by.get(d.issue_id))out.blockedBy.push(s(by.get(d.issue_id)));}
  else if(d.type==='related'){const o=d.issue_id===id?d.depends_on_issue_id:d.depends_on_issue_id===id?d.issue_id:null;if(o&&by.get(o))out.related.push(s(by.get(o)));}
 }
 void sum;return out;
}
export const isUuid=uuid;
