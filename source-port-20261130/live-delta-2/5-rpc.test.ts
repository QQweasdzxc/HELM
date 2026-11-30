import {createRpc} from '/tmp/hs8/web/src/supabase/rpc-http';
import {taskOp} from '/tmp/hs8/web/src/supabase/task-ops';
const store=new Map<string,string>();
(globalThis as any).localStorage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>void store.set(k,v),removeItem:(k:string)=>void store.delete(k)};
let fails=0;const ok=(n:string,c:boolean)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++;};
let mode='ok',ended=0,gen=1;const J=(o:any,s:number)=>new Response(JSON.stringify(o),{status:s});
(globalThis as any).fetch=async()=>{if(mode==='net')throw new TypeError('x');if(mode==='409')return J({code:'40001',message:'conflict'},409);if(mode==='400')return J({code:'P0001',message:'版本已變更'},400);if(mode==='503')return J({},503);if(mode==='401')return J({message:'jwt'},401);if(mode==='badjson')return new Response('<html',{status:200});if(mode==='gen'){gen++;return J({ok:1},200);}return J({ok:1},200);};
const rpc=createRpc({url:'http://x',anonKey:'k',token:()=>'t',renew:async()=>{},gen:()=>gen,onAuthEnded:()=>{ended++;}});
const op=()=>taskOp(rpc,'archive',{issue_id:'a',version:1});
const pend=()=>store.has('trqn_helm_ops_pending_20261130_v1');
mode='400';try{await op();ok('400 throws',false);}catch(e:any){ok('400 business rejection: status kept, message shown, pending cleared',e.status===400&&/版本/.test(e.message)&&!pend());}
mode='409';try{await op();}catch(e:any){ok('409 clears pending',e.status===409&&!pend());}
mode='503';try{await op();}catch(e:any){ok('503 keeps pending',/待確認/.test(e.message)&&pend());}
store.clear();mode='net';try{await op();}catch(e:any){ok('network error keeps pending',pend()&&/待確認/.test(e.message));}
store.clear();mode='badjson';try{await op();}catch(e:any){ok('unparseable 200 keeps pending',pend());}
store.clear();mode='401';try{await op();}catch(e:any){ok('401 ends auth + clears pending',ended===1&&!pend());}
store.clear();mode='gen';try{await op();ok('session change during call throws',false);}catch(e:any){ok('session change during call is not treated as success',/登入已改變|待確認/.test(e.message));}
console.log(fails?'FAILS '+fails:'ALL PASS (mock only)');
