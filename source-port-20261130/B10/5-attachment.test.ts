import {createAttachmentClient,hashFile,CHUNK} from '../src/supabase/attachment-client';
import {createHash} from 'node:crypto';
const assert=(c:any,m:string)=>{if(!c)throw Error('FAIL '+m);console.log('PASS',m);};
const mem=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)};};
const locks={request:(_k:string,_o:any,f:any)=>f({})};
const U='11111111-1111-4111-8111-111111111111',I='22222222-2222-4222-8222-222222222222';
const data=new Uint8Array(CHUNK*2+123).map((_,i)=>i%251);const file=new File([data],'a.bin',{type:'application/octet-stream'});
const sha=createHash('sha256').update(data).digest('hex');
assert(await hashFile(file)===sha,'streamed sha256 equals node sha256');
const store=new Uint8Array(data.length);let off=0,ops:string[]=[],failFinalize=false;
const transport=async(op:string,b:any,c?:any)=>{ops.push(op);
 if(op==='reserve'){assert(b.sha256===sha&&b.size_bytes===data.length&&b.filename==='a.bin','reserve body');return {request_id:b.request_id,issue_id:b.issue_id,state:'uploading',offset_bytes:0};}
 if(op==='chunk'){assert(c.offset===off,'chunk offset');store.set(c.bytes,c.offset);off+=c.bytes.length;return {request_id:b.request_id,issue_id:b.issue_id,state:off>=data.length?'pending_verify':'uploading',offset_bytes:off};}
 if(op==='finalize'){if(failFinalize)throw Error('net');return {request_id:b.request_id,issue_id:b.issue_id,state:'committed',sha256:sha};}
 if(op==='recover')return {request_id:b.request_id,issue_id:b.issue_id,state:'committed',sha256:sha};
 throw Error('op '+op);};
const st=mem();const cl=createAttachmentClient({transport,storage:st,actor:U,workspace:'w',locks});
const r=await cl.upload(file,{issue_id:I});
assert(r.state==='committed'&&ops.join()==='reserve,chunk,chunk,chunk,finalize','full chunked upload sequence');
assert(Buffer.compare(Buffer.from(store),Buffer.from(data))===0,'server received identical bytes');
assert(st.getItem('helm-attachment-v2:'+U+':w')===null,'pending cleared after commit');
off=0;ops=[];failFinalize=true;let err='';try{await cl.upload(file,{issue_id:I});}catch(e:any){err=e.message;}
assert(/待確認/.test(err)&&st.getItem('helm-attachment-v2:'+U+':w')!==null,'network failure keeps pending id, says do not re-upload');
let blocked='';try{await cl.upload(file,{issue_id:I});}catch(e:any){blocked=e.message;}
assert(blocked==='recover_before_new_upload'||/待確認/.test(blocked),'new upload refused while pending');
failFinalize=false;const rec=await cl.recover();assert(rec.state==='committed'&&st.getItem('helm-attachment-v2:'+U+':w')===null,'recover commits and clears pending');
let big='';try{await cl.upload(new File([new Uint8Array(0)],'e'),{issue_id:I});}catch(e:any){big=e.message;}assert(big==='file_size_limit','empty file refused');
