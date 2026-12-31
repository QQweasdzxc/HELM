// Member Google Drive authorization. No legacy credential or whole-Drive listing.
export const DRIVE_FILE='https://www.googleapis.com/auth/drive.file';
export const MIME_FOLDER='application/vnd.google-apps.folder';
const driveId=/^[A-Za-z0-9_-]{1,256}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc=new TextEncoder(),dec=new TextDecoder();
const assert=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
const email=x=>String(x||'').trim().toLowerCase();
const b64=arr=>btoa(String.fromCharCode(...new Uint8Array(arr)));
const unb64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export function hasNarrowDriveScope(value){
 const parts=String(value||'').trim().split(/\s+/);
 return parts.includes(DRIVE_FILE) && !parts.some(s=>s.startsWith('https://www.googleapis.com/auth/drive') && s!==DRIVE_FILE);
}
export function makeMemberDriveCrypto(secret,crypto=globalThis.crypto){
 const raw=unb64(secret); assert(raw.length===32,'DRIVE_KEY_INVALID');
 const key=crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']); raw.fill(0);
 const aad=({owner,subject,folderId})=>enc.encode(JSON.stringify(['helm-drive-grant',1,owner,subject,folderId,DRIVE_FILE]));
 return {
  async seal(binding,token){
   assert(typeof token==='string' && token.length>0 && token.length<=4096,'DRIVE_GRANT_INVALID');
   const iv=crypto.getRandomValues(new Uint8Array(12)), plain=enc.encode(token);
   try{return {v:1,iv:b64(iv),cipher:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(binding)},await key,plain))};}
   finally{plain.fill(0);}
  },
  async open(binding,cipher){
   assert(cipher?.v===1,'DRIVE_GRANT_INVALID');
   let bytes;
   try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(cipher.iv),additionalData:aad(binding)},await key,unb64(cipher.cipher)));return dec.decode(bytes);}
   catch {assert(false,'DRIVE_GRANT_INVALID');}
   finally {bytes?.fill(0);}
  }
 };
}
const marker=(folderId)=>({helm_managed:'member-attachment-root',helm_record:folderId});
const folderFields='id,mimeType,ownedByMe,shared,trashed,appProperties';
export function validateRoot(meta,folderId){
 return meta?.id===folderId && meta.mimeType===MIME_FOLDER && meta.ownedByMe===true && meta.shared===false && meta.trashed===false && meta.appProperties?.helm_managed==='member-attachment-root' && meta.appProperties?.helm_record===folderId;
}
export function makeGoogleDrive({clientId,clientSecret,fetchImpl=fetch}){
 const oauth='https://oauth2.googleapis.com/token', userinfo='https://openidconnect.googleapis.com/v1/userinfo', drive='https://www.googleapis.com/drive/v3/';
 const request=(url,options)=>fetchImpl(url,{...options,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 const tokenApi=async token=>{
  const r=await request(oauth,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:'refresh_token',refresh_token:token})});
  assert(r.ok,'DRIVE_REAUTHORIZE');
  const out=await r.json(); assert(typeof out.access_token==='string' && out.access_token && String(out.token_type).toLowerCase()==='bearer','DRIVE_REAUTHORIZE');
  assert(hasNarrowDriveScope(out.scope),'DRIVE_SCOPE_REQUIRED');
  return out;
 };
 const getIdentity=async (token,userEmail)=>{
  const r=await request(userinfo,{headers:{Authorization:'Bearer '+token}});
  assert(r.ok,'DRIVE_REAUTHORIZE'); const u=await r.json();
  assert(u.email_verified===true && email(userEmail) && email(u.email)===email(userEmail) && typeof u.sub==='string' && u.sub.length>0 && u.sub.length<=255,'DRIVE_OWNER_MISMATCH'); return u.sub;
 };
 const call=(access,path,{body,method='GET'}={})=>request(drive+path,{method,headers:{Authorization:'Bearer '+access,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {
  async verify(userEmail,access,refresh){
   assert(typeof access==='string' && access.length>0 && typeof refresh==='string' && refresh.length>0,'DRIVE_REAUTHORIZE');
   const first=await getIdentity(access,userEmail), t=await tokenApi(refresh), next=await getIdentity(t.access_token,userEmail);
   assert(first===next,'DRIVE_OWNER_MISMATCH'); return {subject:next,access:t.access_token,refresh:t.refresh_token||refresh};
  },
  async newId(access){const response=await call(access,'files/generateIds?count=1&space=drive&type=files');assert(response.ok,'DRIVE_ALLOCATE_FAILED');const {ids}=await response.json();assert(ids?.length===1&&driveId.test(ids[0]),'DRIVE_ALLOCATE_FAILED');return ids[0];},
  async getRoot(access,id){assert(driveId.test(id),'DRIVE_FOLDER_INVALID'); const r=await call(access,'files/'+encodeURIComponent(id)+'?fields='+folderFields); if(r.status===404)return null;assert(r.ok,'DRIVE_FOLDER_UNAVAILABLE');return r.json();},
  async createRoot(access,id){assert(driveId.test(id),'DRIVE_FOLDER_INVALID');const r=await call(access,'files?fields='+folderFields,{method:'POST',body:{id,name:'HELM 附件',mimeType:MIME_FOLDER,appProperties:marker(id)}}); if(r.status===409)return null;assert(r.ok,'DRIVE_FOLDER_PENDING');return r.json();},
  async refresh(binding,token){const t=await tokenApi(token); const subject=await getIdentity(t.access_token,binding.email); assert(subject===binding.subject,'DRIVE_OWNER_MISMATCH'); return {access:t.access_token,refresh:t.refresh_token||token};}
 };
}
export function createMemberDrive({store,google,sealer}){
 function owner(ctx){assert(ctx?.eligible===true && uuid.test(ctx.id) && email(ctx.email),'DRIVE_ACCESS_REQUIRED');return ctx.id;}
 async function binding(ctx){const id=owner(ctx),row=await store.get(id); if(row)assert(row.owner===id&&driveId.test(row.folderId)&&email(row.email)===email(ctx.email),'DRIVE_OWNER_MISMATCH');return row;}
 return {
  async status(ctx){const row=await binding(ctx);return {status:row?.active?'connected':row&&!row.disconnectedAt?'pending':'disconnected'};},
  async connect(ctx,{expectedOwner,googleAccessToken,googleRefreshToken}){
   const id=owner(ctx); assert(expectedOwner===id,'DRIVE_OWNER_MISMATCH');
   const proof=await google.verify(ctx.email,googleAccessToken,googleRefreshToken);
   let row=await binding(ctx);
   if(!row){
    const folderId=await google.newId(proof.access);
    row=await store.reserve({owner:id,email:email(ctx.email),subject:proof.subject,folderId});
   }
   assert(row?.owner===id&&row.subject===proof.subject&&email(row.email)===email(ctx.email)&&driveId.test(row.folderId),'DRIVE_OWNER_MISMATCH');
   // Reserve an ID now, but do not create or read the attachment folder in stage 1.
   // Stage 2 must provision the reserved root before it can accept member writes.
   const cipher=await sealer.seal(row,proof.refresh);
   assert(await store.activate(row,cipher),'DRIVE_CONNECT_BUSY');
   return {status:'connected'};
  },
  async disconnect(ctx){const row=await binding(ctx); if(row?.active)assert(await store.disable(row),'DRIVE_CONNECT_BUSY');return {status:'disconnected'};},
  async memberAccess(ctx){
   const row=await binding(ctx);assert(row?.active&&row?.cipher,'DRIVE_CONNECTION_REQUIRED');
   const old=await sealer.open(row,row.cipher); const token=await google.refresh(row,old);
   const active=token.refresh!==old ? await store.rotate(row,await sealer.seal(row,token.refresh)) : await store.current(row);
   assert(active?.active===true && active.owner===row.owner && active.subject===row.subject && active.folderId===row.folderId,'DRIVE_CONNECT_BUSY');
   return {access:token.access,rootId:row.folderId,generation:active.generation,assertCurrent:async()=>assert(await store.current(active),'DRIVE_CONNECT_BUSY')};
  }
 };
}
