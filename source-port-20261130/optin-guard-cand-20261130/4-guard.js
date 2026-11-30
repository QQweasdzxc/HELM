/* CAND-WRITE-GUARD v1: transport-level guard for the opt-in candidate. Blocks every network mutation except gated archive/restore/delete_archived on one exact issue. Client-side only. */
(()=>{const GK='cand7.write_gate.v1';const READ=new Set(['helm_owner_media_read_20261127_v1','ownboard_owner_calendar_read_v1','ownboard_owner_display_config_20261126_v1','ownboard_owner_issue_read_20261126_v1','helm_task_reads_v1']);
const U=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const gate=()=>{try{return JSON.parse(localStorage.getItem(GK)||'null');}catch{return null;}};
const block=(w)=>{throw new Error('候選版寫入已鎖定（'+w+'）：未送出。');};
const check=(url,method,body)=>{let u;try{u=new URL(url,location.href);}catch{return;}
 const m=(method||'GET').toUpperCase();const p=u.pathname;
 if(p.includes('/rest/v1/rpc/')){const n=p.split('/rest/v1/rpc/')[1];if(READ.has(n))return;
  if(n==='helm_task_op_v1'){let b=null;try{b=JSON.parse(typeof body==='string'?body:'');}catch{}const g=gate();
   if(g&&U.test(g.issue||'')&&Array.isArray(g.ops)&&b&&['archive','restore','delete_archived'].includes(b.p_op)&&g.ops.includes(b.p_op)&&b.p_body&&b.p_body.issue_id===g.issue)return;block('task-op');}
  block('rpc:'+n);}
 if(p.includes('/rest/v1/')&&m!=='GET'&&m!=='HEAD')block('rest');
 if(p.includes('/functions/v1/helm-attachment-v2')){if(u.searchParams.get('operation')==='read-range')return;block('attachment');}
 if(p.includes('/functions/v1/')&&!p.includes('helm-private-media')&&!p.includes('helm-attachment-v2')&&m!=='GET')block('function');};
const of=window.fetch.bind(window);
window.fetch=function(i,init){try{const url=typeof i==='string'?i:(i&&i.url)||String(i);const method=(init&&init.method)||(i&&i.method)||'GET';let body=init&&init.body;check(url,method,body);}catch(e){return Promise.reject(e);}return of(i,init);};
const ob=navigator.sendBeacon&&navigator.sendBeacon.bind(navigator);if(ob)navigator.sendBeacon=function(u,d){try{check(u,'POST',typeof d==='string'?d:'');}catch{return false;}return ob(u,d);};
const ox=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){check(u,m,'');return ox.apply(this,arguments);};
})();
