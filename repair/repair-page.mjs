import {createRepairUI} from './ui-controller.mjs';
// Host injects a live caller bearer through an in-memory capability only.
// No SDK refresh/adoption and no local/session storage. Not wired on live HELM.
export function mountRepairPage(root,initialCaller,{assertCaller=()=>{},onClose=()=>{},recovery=false}={}){
const $=id=>root.querySelector('#'+id);if(recovery){root.querySelector('h1').textContent='更換同步登入與 Google 授權';root.querySelector('h1 + p').textContent='這次故障復原會同時更換同步服務的登入與 Google 授權，不撤銷 Google 授權，也不新增、修改或刪除日曆事件。';$('start').textContent='建立新登入與 Google 授權';$('commit').textContent='確認同時保存登入與 Google 授權';$('status').textContent='此故障復原只供本次已另行批准的交易使用，未獲批准會被拒絕：將要求全新 Google 授權並替換兩組同步憑證。可能使同帳號最舊的 Google 授權失效，沒有這次明確批准就不要開始。';}let caller=initialCaller||null;
const endpoint='https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/worklog-worker-repair';
const ui=createRepairUI({origin:'https://lenpbbhwxyyfwgvjcozf.supabase.co',openPopup:url=>window.open(url,'worklog-worker-repair','popup,width=520,height=720'),reservePopup:()=>window.open('about:blank','worklog-worker-repair','popup,width=520,height=720'),navigatePopup:(popup,url)=>popup.location.replace(url),show:text=>{$('status').textContent=text;},send:async body=>{assertCaller();if(!caller)throw Error('CALLER_REQUIRED');const r=await fetch(endpoint,{method:'POST',headers:{Authorization:caller,'Content-Type':'application/json'},body:JSON.stringify(recovery?{...body,recovery:'management-approved-fresh-pair'}:body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('REPAIR_FAILED');const result=await r.json();assertCaller();if(result.status==='pending-mfa'){$('mfa').hidden=false;$('status').textContent=recovery?'新登入與 Google 授權已取得，請輸入驗證器代碼，尚未保存。':'獨立登入已建立，請輸入驗證器代碼。';}if(result.status==='ready'){$('commit').hidden=false;$('mfa').hidden=true;$('status').textContent=recovery?'新登入與 Google 授權均已驗證；確認後會同時替換兩者，不撤銷 Google 授權，也不動日曆事件。':'驗證完成，請確認保存同步服務的登入。';}if(result.status==='committed'){$('status').textContent=recovery?'同步服務的登入與 Google 授權已同時更換，未撤銷 Google 授權，日曆事件未變動。':'同步服務的登入已保存，日曆仍未變動。';$('mfa').hidden=true;$('commit').hidden=true;$('cancel').textContent='完成並關閉';}return result;}});
// Explicit host integration must use an origin-bound same-window capability,
// not URL/query/storage or generic window.postMessage carrying tokens.
function supplyCaller(bearer){if(caller||!/^Bearer \S+$/.test(bearer))throw Error('CALLER');caller=bearer;}
$('start').onclick=async()=>{try{$('start').disabled=true;await ui.start();$('status').textContent=recovery?'請在新視窗選擇原本的 Google 帳號，並確認這次新的 Google 授權。':'請在新視窗選擇原本的 Google 帳號。';}catch{$('status').textContent='無法開始或確認登入，已停止，沒有自動重試。';}};
const onMessage=e=>{ui.message(e).catch(()=>{$('status').textContent='無法確認登入結果，已停止，沒有自動重試。';});};window.addEventListener('message',onMessage);
$('mfa').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{await ui.verify($('totp'));}catch{$('status').textContent='驗證未能確認，已停止，沒有自動重試。';}finally{$('totp').value='';}};
$('cancel').onclick=async()=>{if(ui.committed){dispose();onClose();return;}try{const r=await ui.cancel();if(r.status==='committed'){$('status').textContent=recovery?'登入與 Google 授權已同時更換，不能從這裡還原；未撤銷 Google 授權，日曆事件未變動。':'同步服務的登入已保存，不能從這裡撤銷。';$('cancel').textContent='完成並關閉';return;}$('status').textContent='已停止。未確認的結果會保留供核對。';}catch{$('status').textContent='停止結果未能確認，請保留此頁供核對。';}};

$('commit').onclick=async()=>{try{$('commit').disabled=true;await ui.commit();}catch{$('status').textContent='保存結果未能確認，已停止，沒有重送。';}};

function dispose(){caller=null;ui.dispose();window.removeEventListener('message',onMessage);for(const id of ['start','cancel','commit'])$(id).onclick=null;$('mfa').onsubmit=null;$('totp').value='';}
return {supplyCaller,dispose};
}
const standalone=document.getElementById('start')?mountRepairPage(document,null):null;
export function supplyCaller(bearer){if(!standalone)throw Error('NOT_MOUNTED');standalone.supplyCaller(bearer);}
