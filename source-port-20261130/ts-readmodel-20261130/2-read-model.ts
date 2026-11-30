/* Modified 2026-11-26 for the separate owner-gated Supabase read-only integration. Upstream Apache-2.0 retained; see SOURCE-AND-LICENSE.md. */
// TF transport projection only. Original fields remain unchanged in Supabase.
export function projectSnapshot(list:any,display:any){
 if(!Array.isArray(list?.issues)||!Array.isArray(display?.projects)||!Array.isArray(display?.statuses))throw Error('正式來源形狀不符，未顯示資料');
 const issues=list.issues.map((x:any)=>({...x,project_id:x.project_id??display.issue_projects?.[x.id]??null}));
 const projects=display.projects.map((p:any)=>({id:p.id,name:p.title,leadType:p.lead_type,workspacePath:null,source:'local',labels:[...new Set(issues.filter((i:any)=>i.project_id===p.id).flatMap((i:any)=>(i.labels||[]).map((l:any)=>l.name)))],issueCount:issues.filter((i:any)=>i.project_id===p.id).length,createdAt:null,updatedAt:null}));
 // Upstream's reserved local means unfiled, not a second database.
 projects.unshift({id:'local',name:'未分類任務',workspacePath:null,source:'local',labels:[],issueCount:issues.filter((i:any)=>!i.project_id).length,createdAt:null,updatedAt:null});
 const statuses=[...display.statuses];for(const i of issues)if(!statuses.some((s:any)=>s.key===i.status))statuses.push({key:i.status,name:i.status,category:'unknown',color:null});
 return {actors:list.actors,issues,projects,statuses,preferences:display.preferences||[],prefix:list.prefix,workspaceId:display.workspace_id};
}

// Ported from the pinned live bundle (11/27-29): actor name resolution.
export function actorOf(type:any,id:string|null|undefined,actors:any){
 const t=type==='member'?'user':type;
 const pool=(t==='user'?actors?.members:t==='agent'?actors?.agents:[])||[];
 const hit=pool.filter((e:any)=>e.id===id);const a=hit.length===1?hit[0]:null;
 return {type:t==='user'?'user':t==='agent'?'agent':t==='system'?'system':'unknown',id:id||'',name:t==='system'?'系統':a?.name||(t==='agent'?'未識別代理':t==='user'?'未識別成員':'未識別來源'),avatarUrl:a?.avatar_url??null};
}
export function actorsOf(i:any){return i.actors||{members:i.property_members||[],agents:[]};}
function relLite(e:any,prefix:string){return {id:e.id,identifier:prefix+'-'+e.number,projectId:e.project_id||'local',title:e.title,status:e.status,priority:e.priority,assignee:{type:e.assignee_type==='agent'?'agent':'user',id:e.assignee_id??'',name:e.assignee_id?'名稱未接入':'未指派',avatarUrl:null},archivedAt:null};}
export function taskProjection(i:any,prefix:string,snap?:any){
 const all=snap?.issues||[];const parent=i.parent_issue_id?all.find((x:any)=>x.id===i.parent_issue_id):null;
 const actors=i.actors?actorsOf(i):snap?.actors||actorsOf(i);
 const asg=actorOf(i.assignee_type,i.assignee_id,actors),cr=actorOf(i.creator_type,i.creator_id,actors);
 return {id:i.id,identifier:prefix+'-'+i.number,projectId:i.project_id||'local',title:i.title,description:i.description??'',status:i.status,priority:i.priority,labels:(i.labels||[]).map((l:any)=>l.name),sortOrder:i.position??0,threadId:null,threadBinding:null,legacyLocalThreadId:null,agentSession:null,conversationRefs:[],participants:[],previewImage:null,activityKey:String(i.revision),activityUpdatedAt:i.last_activity_at??i.updated_at??i.created_at??null,creatorType:cr.type,creatorId:i.creator_id??'',creatorName:cr.name,creatorAvatarUrl:null,assignee:{...asg,name:i.assignee_id?asg.name:'未指派'},developmentContext:null,startDate:i.start_date??null,dueDate:i.due_date??null,recurrence:null,source:'local',externalOrigin:null,externalKey:null,externalUrl:null,archivedAt:null,relations:{parent:parent?relLite(parent,prefix):null,subIssues:all.filter((x:any)=>x.parent_issue_id===i.id).map((x:any)=>relLite(x,prefix)),blockedBy:[],blocks:[],related:[]},version:i.revision,createdAt:i.created_at??null,updatedAt:i.updated_at??i.created_at??null,tfOriginal:{...i,parent_unavailable:!!i.parent_issue_id&&!parent,connection_known:{parent:true,subIssues:true,dependencies:false,recurrence:false,development:false,archive:false}}};}

// Scope status choices to the selected project. Preserve unknown statuses in use.
export function scopedStatuses(snapshot:any,project:string|null){
 if(!snapshot)return [];
 const scoped=project&&project!=='__all_projects__';
 const rows=scoped?snapshot.issues.filter((i:any)=>(i.project_id||'local')===project):snapshot.issues;
 const used=new Set(rows.map((i:any)=>i.status));
 const prefs=scoped?snapshot.preferences?.find((p:any)=>p.scope_type==='project'&&p.scope_id===project):null;
 const canon=(key:string)=>key.startsWith('TF:')?key.slice(3):key;
 const labels=prefs?.status_labels||{},order=prefs?.status_order||[];
 const owned=new Set([...Object.keys(labels),...order].map(canon));
 const otherOwned=new Set((snapshot.preferences||[]).filter((p:any)=>p.scope_type==='project'&&p.scope_id!==project).flatMap((p:any)=>[...Object.keys(p.status_labels||{}),...(p.status_order||[])].map(canon)));
 const hidden=new Set((prefs?.hidden_statuses||[]).map(canon));
 return snapshot.statuses.filter((s:any)=>{
  if(used.has(s.key))return true;
  if(s.archived_at||hidden.has(canon(s.key)))return false;
  if(!scoped)return true;
  if(owned.has(canon(s.key)))return true;
  if(otherOwned.has(canon(s.key)))return false;
  return s.is_system===true||(!s.key.startsWith('TF:')&&s.is_system!==false);
 }).map((s:any)=>({...s,name:labels[s.key]||labels[canon(s.key)]||s.name,hiddenByPreference:hidden.has(canon(s.key))})).sort((a:any,b:any)=>{
 const ai=order.findIndex((k:string)=>canon(k)===canon(a.key)),bi=order.findIndex((k:string)=>canon(k)===canon(b.key));
 return (ai<0?10000:ai)-(bi<0?10000:bi);
 });
}

// Ported from the pinned live bundle: display label for a status key.
const DEFAULT_LABELS:Record<string,string>={backlog:'待規劃',todo:'待處理','in progress':'進行中',in_progress:'進行中','in review':'待審核',in_review:'待審核',done:'已完成',cancelled:'已取消',canceled:'已取消',blocked:'受阻',archived:'已封存',none:'無'};
export function displayStatusLabel(snap:any,key:string,project:string|null=null){
 const strip=(k:string)=>k.startsWith('TF:')?k.slice(3):k;
 const statuses=snap?.statuses||[];const hit=statuses.find((s:any)=>s.key===key);
 const isTF=key.startsWith('TF:')||hit?.name?.startsWith('TF:');
 const lab=(p:any)=>p?.status_labels?.[key]||p?.status_labels?.[strip(key)];
 const scoped=project&&project!=='__all_projects__';
 const prefs=(snap?.preferences||[]).filter((p:any)=>p.scope_type==='project');
 const mine=prefs.find((p:any)=>p.scope_id===project);
 const uniq=[...new Set(prefs.map(lab).filter(Boolean))] as string[];
 const f:string=lab(mine)||(!scoped&&isTF&&uniq.length===1?uniq[0]:null)||hit?.name||key;
 const d=DEFAULT_LABELS[f.toLowerCase()];if(d)return d;
 if(f.startsWith('TF:')||(f===strip(key)&&key.startsWith('TF:'))){
  const tf=[...new Set([...statuses.filter((s:any)=>s.key.startsWith('TF:')||s.name?.startsWith('TF:')).map((s:any)=>s.key),key])].sort();
  return '未命名狀態 '+(tf.indexOf(key)+1);
 }
 return f;
}
