// Service-side PostgREST adapter. No methods expose grants to the browser.
export function makeDriveStore({base,service,fetchImpl=fetch}){
 const root=base+'/rest/v1/helm_member_drive_connections';
 const request=async (path,{method='GET',body,prefer}={})=>{
  const r=await fetchImpl(root+path,{method,headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('DRIVE_STORAGE_UNAVAILABLE');
  return r.status===204?[]:r.json();
 };
 const row=(r)=>r?{owner:r.user_uuid,email:r.google_email,subject:r.google_subject,folderId:r.folder_id,cipher:r.encrypted_grant,active:r.enabled,generation:r.generation,disconnectedAt:r.disconnected_at}:null;
 const by=(owner)=>'user_uuid=eq.'+encodeURIComponent(owner);
 const same=(b)=>by(b.owner)+'&generation=eq.'+encodeURIComponent(b.generation)+'&folder_id=eq.'+encodeURIComponent(b.folderId)+'&google_subject=eq.'+encodeURIComponent(b.subject);
 const get=async (owner)=>row((await request('?'+by(owner)+'&limit=1'))[0]);
 const change=async (b,body)=>row((await request('?'+same(b),{method:'PATCH',body:{...body,generation:Number(b.generation)+1,updated_at:new Date().toISOString()},prefer:'return=representation'}))[0]);
 return {
  get,
  async reserve(b){const rows=await request('?on_conflict=user_uuid',{method:'POST',body:{user_uuid:b.owner,google_subject:b.subject,google_email:b.email,folder_id:b.folderId},prefer:'resolution=ignore-duplicates,return=representation'});return row(rows[0])||get(b.owner);},
  activate:(b,cipher)=>change(b,{enabled:true,encrypted_grant:cipher,disconnected_at:null}),
  disable:(b)=>change(b,{enabled:false,encrypted_grant:null,disconnected_at:new Date().toISOString()}),
  rotate:(b,cipher)=>change(b,{encrypted_grant:cipher}),
  async current(b){return row((await request('?'+same(b)+'&enabled=eq.true&limit=1'))[0]);}
 };
}
