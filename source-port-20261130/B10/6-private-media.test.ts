import {createPrivateMedia,PRIVATE_MEDIA_MAX} from '../src/supabase/private-media';
import {createHash} from 'node:crypto';
const ok=(c:any,m:string)=>{if(!c)throw Error('FAIL '+m);console.log('PASS',m);};
const sh=(u:Uint8Array)=>createHash('sha256').update(u).digest('hex');
const small=new Uint8Array(1000).map((_,i)=>i%200),big=new Uint8Array(PRIVATE_MEDIA_MAX+5000).map((_,i)=>i%199);
const rec=(id:string,d:Uint8Array,extra:any={})=>({id,issue_id:'I',binding_state:'verified_binding',sha256:sh(d),size_bytes:d.length,content_type:'image/png',filename:id+'.png',...extra});
let calls:string[]=[],tamper=false,gen=0,tok:string|null='t';
(globalThis as any).location={href:'https://h.example/app/',origin:'https://h.example'};
(globalThis as any).fetch=async(u:string,i:any)=>{const b=JSON.parse(i.body);calls.push(u.split('/functions/v1/')[1]);
 if(u.includes('helm-private-media')){const d=b.attachment_id==='s'?small:big;const x=tamper?d.slice().fill(1):d;return new Response(x);}
 if(u.includes('read-range')){return new Response(big.slice(b.offset,b.offset+b.length));}
 return new Response('',{status:404});};
const pm=createPrivateMedia({base:'https://x.supabase.co',anonKey:'k',token:()=>tok,generation:()=>gen});
pm.register([rec('s',small),rec('b',big),rec('u',small,{binding_state:'unbound'})]);
const a=await pm.blobFor('api/attachments/s/content',false);
ok(a.blob.type==='image/png'&&a.blob.size===1000&&calls.length===1,'<=25MiB image preview via helm-private-media, image type kept');
await pm.blobFor('api/attachments/s/content',false);ok(calls.length===1,'second read served from cache');
const d=await pm.blobFor('https://h.example/api/attachments/s/download',true);ok(d.blob.type==='application/octet-stream','download is octet-stream');
let e='';try{await pm.blobFor('api/attachments/u/content',false);}catch(x:any){e=x.message;}ok(/綁定/.test(e),'unverified binding refused');
let e2='';try{await pm.blobFor('api/attachments/b/content',false);}catch(x:any){e2=x.message;}ok(/上限/.test(e2),'>25MiB image preview refused (not mixed with 100MiB upload cap)');
calls=[];const bb=await pm.blobFor('api/attachments/b/download',true);ok(bb.blob.size===big.length&&calls.every(c=>c.includes('read-range'))&&calls.length===Math.ceil(big.length/4194304),'>25MiB download via read-range 4MiB chunks, hash verified');
const pm2=createPrivateMedia({base:'https://x.supabase.co',anonKey:'k',token:()=>tok,generation:()=>gen});pm2.register([rec('s',small)]);tamper=true;let e3='';try{await pm2.blobFor('api/attachments/s/content',false);}catch(x:any){e3=x.message;}ok(/完整性/.test(e3),'tampered bytes rejected');
tamper=false;pm.clear();let e4='';try{await pm.blobFor('api/attachments/s/content',false);}catch(x:any){e4=x.message;}ok(/找不到/.test(e4),'cleared registry after logout');
