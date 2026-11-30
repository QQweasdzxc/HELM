/* HELM owner operations routes (reconstructed, dependency-injected so the same code serves the TS tree
   and the compiled-bundle hook). Maps the original taskboard HTTP routes onto the live RPCs
   helm_task_op_v1 / helm_task_assign_v1 / helm_task_reads_v1 / helm_project_op_v1. */
export {createRpc} from './rpc-http';
import {taskOp,projectOp,assignOp,relationsFor,isUuid,opsPending,recoverOps,clearOpsPending} from './task-ops';
export type OpsDeps={
 rpc:(name:string,body:any)=>Promise<any>,
 reload:()=>Promise<any>,                 // re-reads snapshot (list + display config)
 snapshot:()=>any,                        // current snapshot {issues,projects,prefix}
 project:(row:any)=>any,                  // row -> task projection (original shape)
 detail:(id:string)=>Promise<any>,        // cached issue detail read
 forget:(id:string)=>void,                // drop cached detail
 commentView:(c:any,d:any)=>any,          // comment row -> original comment shape
 cachedDetails:()=>Iterable<[string,any]>,
};
export function createOpsRoutes(D:OpsDeps){
 let extras:{archived:any[],deps:any[]}={archived:[],deps:[]};
 let loaded=false;
 const load=async()=>{try{const x=await D.rpc('helm_task_reads_v1',{});extras={archived:Array.isArray(x?.archived_issues)?x.archived_issues:[],deps:Array.isArray(x?.dependencies)?x.dependencies:[]};loaded=true;}catch{extras={archived:[],deps:[]};loaded=false;}};
 const tp=(row:any)=>{const t:any=D.project(row);t.relations=relationsFor(row.id,D.snapshot(),extras.deps,D.project);return t;};
 const after=async()=>{await D.reload();await load();};
 const snapRow=(id:string)=>D.snapshot().issues.find((i:any)=>i.id===id);
 const ver=(b:any)=>{if(!Number.isSafeInteger(b?.version))throw Error('操作格式不符');return b.version as number;};
 const only=(b:any,keys:string[])=>{if(Object.keys(b).some(k=>!keys.includes(k)))throw Error('操作格式不符');};
 return {
  load,
  taskView:tp,
  /** GET routes; returns undefined when the path is not owned by this module */
  async read(path:string,params:URLSearchParams){
   let m:RegExpMatchArray|null;
   if(path==='/api/tasks'&&params.get('archived')==='true'){if(!loaded)await load();if(!loaded)throw Error('封存清單讀取失敗，不顯示為零筆');const pid=params.get('projectId');return {tasks:extras.archived.filter((i:any)=>!pid||(i.project_id||'local')===pid).map((i:any)=>({...tp(i),archivedAt:i.archived_at}))};}
   if((m=path.match(/^\/api\/projects\/([^/]+)\/readme$/))){const r=await projectOp(D.rpc,'readme_get',{project_id:decodeURIComponent(m[1])});return {readme:{projectId:r.project_id,content:r.content,version:r.version,createdAt:null,updatedAt:r.updated_at}};}
   return undefined;
  },
  /** decorate an original task view with relations (used by list and detail GETs) */
  async decorate(task:any){if(!loaded)await load();const row=snapRow(task.id)||extras.archived.find((i:any)=>i.id===task.id);return row?{...task,relations:relationsFor(task.id,D.snapshot(),extras.deps,D.project)}:task;},
  /** write routes; returns undefined when the path is not owned by this module */
  async write(path:string,method:string,b:any){try{return await (this as any).write0(path,method,b);}catch(e:any){if(String(e&&e.message).startsWith('前次操作待確認')&&opsPending()){const pr:any=opsPending();const pid=pr&&pr.body&&pr.body.issue_id;await after();
   const inArch=!!extras.archived.find((i:any)=>i.id===pid),inLive=!!snapRow(pid);
   let note='前次待確認操作已查回';
   if(pr.op==='archive'){ if(inArch){clearOpsPending();note+='：已確認歸檔完成';} else {try{await recoverOps(D.rpc);await after();note+='：已用同一請求識別重送並讀回';}catch(x:any){throw Error('前次待確認操作仍未確認（待確認紀錄已保留），你的新操作未送出');}}}
   else if(pr.op==='restore'){ if(inLive){clearOpsPending();note+='：已確認恢復完成';} else {try{await recoverOps(D.rpc);await after();note+='：已用同一請求識別重送並讀回';}catch(x:any){throw Error('前次待確認操作仍未確認（待確認紀錄已保留），你的新操作未送出');}}}
   else if(pr.op==='delete_archived'){ clearOpsPending();note+=inArch?'：永久刪除未生效，未自動重送':'：永久刪除已生效';}
   else {throw Error('前次待確認操作需人工確認（待確認紀錄已保留），你的新操作未送出');}
   throw Error(note+'。你剛才要求的新操作未送出，請確認畫面後重新操作');}throw e;}},
  async write0(path:string,method:string,b:any){
   let m:RegExpMatchArray|null;
   if((m=path.match(/^\/api\/tasks\/([^/]+)\/(archive|restore)$/))&&method==='POST'){
    only(b,['version','threadId']);const id=decodeURIComponent(m[1]);await taskOp(D.rpc,m[2],{issue_id:id,version:ver(b)});await after();
    const row=m[2]==='archive'?extras.archived.find((i:any)=>i.id===id):snapRow(id);if(!row)throw Error('操作已送出但尚未讀回，請重新整理確認');
    return {task:{...tp(row),...(m[2]==='archive'?{archivedAt:row.archived_at}:{})}};
   }
   if((m=path.match(/^\/api\/tasks\/([^/]+)$/))&&method==='DELETE'){only(b,['version']);await taskOp(D.rpc,'delete_archived',{issue_id:decodeURIComponent(m[1]),version:ver(b)});await after();return {};}
   if((m=path.match(/^\/api\/tasks\/([^/]+)\/relations\/([^/]+)\/([^/]+)$/))&&(method==='POST'||method==='DELETE')){
    const id=decodeURIComponent(m[1]),type=decodeURIComponent(m[2]),rel=decodeURIComponent(m[3]);
    if(!['parent','blocks','blocked_by','related'].includes(type)||!isUuid(rel))throw Error('操作格式不符');only(b,['version','origin','threadId']);
    await taskOp(D.rpc,method==='POST'?'relation_add':'relation_remove',{issue_id:id,version:ver(b),type,related_id:rel});await after();
    const a=snapRow(id),c=snapRow(rel);if(!a||!c)throw Error('操作已送出但尚未讀回，請重新整理確認');return {task:tp(a),relatedTask:tp(c)};
   }
   if((m=path.match(/^\/api\/comments\/([^/]+)$/))&&(method==='PATCH'||method==='DELETE')){
    const cid=decodeURIComponent(m[1]);let issueId:string|null=null;for(const [k,v] of D.cachedDetails())if(v.comments?.some((c:any)=>c.id===cid))issueId=k;
    if(!issueId)throw Error('留言任務尚未確認');
    if(method==='PATCH'){only(b,['version','body','threadId']);if(typeof b.body!=='string')throw Error('操作格式不符');await taskOp(D.rpc,'comment_update',{comment_id:cid,version:ver(b),content:b.body});}
    else{only(b,['version','threadId']);await taskOp(D.rpc,'comment_delete',{comment_id:cid,version:ver(b)});}
    D.forget(issueId);if(method==='DELETE')return {};const d=await D.detail(issueId);return {comment:D.commentView(d.comments.find((c:any)=>c.id===cid),d)};
   }
   if(path==='/api/projects'&&method==='POST'){if(typeof b.name!=='string')throw Error('操作格式不符');const r=await projectOp(D.rpc,'project_create',{title:b.name});await after();const pr=D.snapshot().projects.find((x:any)=>x.id===r.id);if(!pr)throw Error('專案已送出但尚未讀回');return {project:pr};}
   if((m=path.match(/^\/api\/projects\/([^/]+)$/))&&method==='DELETE'){await projectOp(D.rpc,'project_delete',{project_id:decodeURIComponent(m[1])});await after();return {};}
   if((m=path.match(/^\/api\/projects\/([^/]+)\/readme$/))&&method==='PUT'){const r=await projectOp(D.rpc,'readme_save',{project_id:decodeURIComponent(m[1]),content:b.content,...(b.version!==undefined?{version:b.version}:{})});return {readme:{projectId:r.project_id,content:r.content,version:r.version,createdAt:null,updatedAt:r.updated_at}};}
   if((m=path.match(/^\/api\/projects\/([^/]+)\/labels$/))&&(method==='POST'||method==='DELETE')){
    const pid=decodeURIComponent(m[1]);if(typeof b.label!=='string')throw Error('操作格式不符');
    await projectOp(D.rpc,method==='POST'?'label_create':'label_delete',{project_id:pid,label:b.label});await after();
    const pr=D.snapshot().projects.find((x:any)=>x.id===pid);const names=await projectOp(D.rpc,'label_list',{project_id:pid});return {project:{...pr,labels:names.labels}};
   }
   return undefined;
  },
  /** assignee change for PATCH /api/tasks/:id {assigneeTarget}; returns the refreshed task */
  async assign(id:string,version:number,target:any){
   const to=target==='current-user'?'self':(target===null||target==='none')?'none':null;if(!to)throw Error('代理指派尚未接入，未送出');
   await assignOp(D.rpc,id,version,to);await after();const row=snapRow(id);if(!row)throw Error('指派已送出但尚未讀回');return {task:tp(row)};
  },
 };
}
