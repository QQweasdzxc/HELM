export const SUPPORTED_KNOWLEDGE_TYPES=new Set(['application/vnd.google-apps.document','text/plain','text/markdown','text/x-markdown']);
const MAX_FILE=384*1024;
const id=/^[A-Za-z0-9_-]{1,256}$/;
function stop(code){throw Object.assign(Error(code),{code});}
function checkIds(ids){if(!Array.isArray(ids)||ids.length<1||ids.length>5||ids.some(x=>typeof x!=='string'||!id.test(x)))stop('BAD_PICK');return [...new Set(ids)];}
async function utf8(response){
 const declared=Number(response.headers.get('Content-Length'));if(declared>MAX_FILE)stop('PICK_TOO_LARGE');
 if(!response.body)stop('PICK_CONTENT_UNAVAILABLE');
 const reader=response.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});let total=0,text='';
 try {while(true){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>MAX_FILE){await reader.cancel();stop('PICK_TOO_LARGE');}text+=dec.decode(r.value,{stream:true});}text+=dec.decode();}
 catch(e){if(e?.code)throw e;stop('PICK_TEXT_INVALID');}finally{reader.releaseLock();}
 const out=text.replace(/\u0000/g,'').trim();if(!out)stop('PICK_NO_TEXT');
 return out;
}
export function createKnowledgeIngestion({memberDrive, register, fetchImpl=fetch}){
 return async(identity,pickedIds)=>{
  const ids=checkIds(pickedIds);
  const grant=await memberDrive.memberAccess(identity);
  async function get(path){await grant.assertCurrent();const r=await fetchImpl('https://www.googleapis.com/drive/v3/'+path,{headers:{Authorization:'Bearer '+grant.access},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok)stop('PICK_NOT_AVAILABLE');return r;}
  const files=[];
  for(const fileId of ids){
   const encoded=encodeURIComponent(fileId),f=await (await get('files/'+encoded+'?fields=id,name,mimeType,size,ownedByMe,trashed,modifiedTime,capabilities(canDownload)')).json();
   if(f.id!==fileId||f.ownedByMe!==true||f.trashed!==false||f.capabilities?.canDownload!==true||typeof f.name!=='string'||!f.name.trim())stop('PICK_NOT_AVAILABLE');
   if(!SUPPORTED_KNOWLEDGE_TYPES.has(f.mimeType))stop('PICK_UNSUPPORTED_TYPE');
   if(f.size!==undefined&&(!/^\d+$/.test(String(f.size))||Number(f.size)>MAX_FILE))stop('PICK_TOO_LARGE');
   const googleDoc=f.mimeType==='application/vnd.google-apps.document';
   const response=await get('files/'+encoded+(googleDoc?'/export?mimeType=text%2Fplain':'?alt=media'));
   const text=await utf8(response);
   files.push({file_id:fileId,title:f.name.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,255),mime:f.mimeType,source_type:/markdown/.test(f.mimeType)?'markdown':'file',modified_at:typeof f.modifiedTime==='string'&&/^\d{4}-\d\d-\d\dT/.test(f.modifiedTime)?f.modifiedTime:null,text});
  }
  await grant.assertCurrent();
  return register({owner:identity.id,generation:grant.generation,files});
 };
}
