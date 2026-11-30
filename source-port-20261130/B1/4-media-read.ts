/* Reconstructed from the live 11/27 bundle behaviour (index-DAxkR1PA.js Rt/Ce/we/Yt/Xt and the Vt comment,
   activity, attachment routes). Not the original author's source. */
export const MEDIA_CONTRACT='helm-owner-media-20261127-v1';
export function validateMedia(n:any){
 if(!n||n.media_contract!==MEDIA_CONTRACT||!Array.isArray(n.attachments)||!n.actors)throw Error('附件與身份契約未完成，未以空值替代');
 return n;
}
export const actorsOf=(d:any)=>d.actors||{members:d.property_members||[],agents:[]};
export function actorFor(type:string,id:string|null,actors:any){
 const t=type==='member'?'user':type;
 const pool=(t==='user'?actors.members:t==='agent'?actors.agents:[])||[];
 const hit=pool.filter((a:any)=>a.id===id);const a=hit.length===1?hit[0]:null;
 return {type:t==='user'?'user':t==='agent'?'agent':t==='system'?'system':'unknown',id:id||'',name:t==='system'?'系統':a?.name||(t==='agent'?'未識別代理':t==='user'?'未識別成員':'未識別來源'),avatarUrl:a?.avatar_url??null};
}
export const attachmentView=(e:any)=>({id:e.id,taskId:e.issue_id,commentId:e.comment_id??null,kind:'attachment',bodyFallback:false,filename:e.filename,contentType:e.content_type,size:e.size_bytes,createdAt:e.created_at,tfBindingState:e.binding_state,tfSHA256:e.sha256});
export function commentView(c:any,d:any){
 const a=actorFor(c.author_type,c.author_id,actorsOf(d));
 return {id:c.id,taskId:c.issue_id,body:c.content,tfParentId:c.parent_id??null,tfResolvedAt:c.resolved_at??null,authorType:a.type,authorId:a.id,authorName:a.name,authorAvatarUrl:a.avatarUrl,sourceAuthorType:c.author_type,threadId:null,threadBinding:null,legacyLocalThreadId:null,attachments:d.attachments.filter((x:any)=>x.comment_id===c.id).map(attachmentView),version:c.revision,createdAt:c.created_at,updatedAt:c.updated_at};
}
const FIELD:any={description_updated:'description',status_changed:'status',title_updated:'title',priority_changed:'priority',assignee_changed:'assignee'};
export function activityView(t:any,d:any){
 const a=actorFor(t.actor_type,t.actor_id,actorsOf(d));const r=t.details&&typeof t.details==='object'?t.details:{};const diff=Object.hasOwn(r,'from')&&Object.hasOwn(r,'to');
 return {id:t.id,taskId:t.issue_id,actorType:a.type,actorId:a.id,actorName:a.name,actorAvatarUrl:a.avatarUrl,sourceActorType:t.actor_type,sourceAction:t.action,sourceDetails:r,changes:[{field:FIELD[t.action]||'source_event',before:diff?r.from:null,after:diff?r.to:null}],hasSourceDiff:diff,createdAt:t.created_at};
}
