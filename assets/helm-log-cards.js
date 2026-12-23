/* 航行日誌 UI/UX（2026-12-23 使用者定案）：只換操作版面，沿用現有工時建議卡與其資料來源。
   不呼叫 ECP 活動學習、不新增第二套建議卡；日曆選日同步原頁日期，任務/建議卡關聯不變。
   網頁版一畫面看全部不上下滑：左月曆展開(週日起始、只留小錨+工時字)、中時間軸(Apple方向每筆右邊直接編輯/刪除不用展開、手機左滑刪除、同步背景、彩點+已同步/待同步、有關聯任務標示任務名稱，
   右邊放複製昨日/一鍵補滿/還差x小時)+快速記、右原型小卡建議三欄，三區塊平衡等高，無工時摘要。
   建議卡固定 1 小時、不在卡上調整，出差/請假照原卡時數。手機單欄：日曆→時間軸→建議→同步→快速記。 */
(function(){
'use strict';
var SUPA='https://lenpbbhwxyyfwgvjcozf.supabase.co';
var ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
function session(){try{var s=JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1')||'null');if(!s||!s.access_token)return null;var p=JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(!p.sub||p.exp*1e3<=Date.now()+15e3)return null;return{t:s.access_token,u:p.sub};}catch(e){return null;}}
function api(path,opts){var s=session();if(!s)return Promise.reject(new Error('登入已過期，請重新登入 HELM'));opts=opts||{};var hd={apikey:ANON,Authorization:'Bearer '+s.t};if(opts.body)hd['Content-Type']='application/json';if(opts.prefer)hd.Prefer=opts.prefer;
 return fetch(SUPA+'/rest/v1/'+path,{method:opts.method||'GET',headers:hd,body:opts.body?JSON.stringify(opts.body):undefined,credentials:'omit',cache:'no-store'}).then(function(r){return r.text().then(function(tx){var j=null;try{j=tx?JSON.parse(tx):null;}catch(e){}if(!r.ok)throw new Error((j&&(j.message||j.error))||('資料庫回應 '+r.status));return j;});});}
function ecp(body){var s=session();if(!s)return Promise.reject(new Error('登入已過期'));return fetch(SUPA+'/functions/v1/helm-ecp-sync',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+s.t,'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',cache:'no-store'}).then(function(r){return r.json().catch(function(){return null;}).then(function(j){if(!r.ok||!j)throw new Error((j&&j.error)||('ECP 回應 '+r.status));return j;});});}
function h(tag,props){var e=document.createElement(tag);for(var k in props||{}){if(k==='cls')e.className=props[k];else if(k==='text')e.textContent=props[k];else if(k==='on'){for(var ev in props.on)e.addEventListener(ev,props.on[ev]);}else if(props[k]!=null)e[k]=props[k];}for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c!=null)e.appendChild(typeof c==='string'?document.createTextNode(c):c);}return e;}
function tpeToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function addDays(ds,n){var d=new Date(ds+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function sunday(ds){var d=new Date(ds+'T12:00:00Z');return addDays(ds,-d.getUTCDay());}
var S={date:tpeToday(),view:(window.innerWidth>860?'month':'week'),entries:[],monthEntries:[],punches:{},bindings:{},tasks:[],ecpTasks:[],ecpTaskIds:{},defaultTask:'',lastTask:'',msg:'',busy:false,loaded:false,syncMsg:'',models:null,modelsAt:0,modelsLoading:false};
var els={};
/* .hw-page 是共用版面類別：同舟名錄(#helm-directory)、航行設定(#helm-settings)也用它。
   只認真正的航行日誌頁（有工時建議卡/日曆），不可把日誌殼注入其他頁。 */
function isLogPage(page){return !!page&&!page.closest('#helm-directory,#helm-settings')&&!!page.querySelector('.hw-aside .hw-suggestion,.hw-layout .hw-calendar');}
function logPage(){var ps=document.querySelectorAll('.hw-page');for(var i=0;i<ps.length;i++)if(isLogPage(ps[i]))return ps[i];return null;}
function cleanupHijacked(){document.querySelectorAll('.hw-page.hlu-on').forEach(function(page){
 if(isLogPage(page))return;
 var shell=page.querySelector(':scope > #helm-log-uiux');if(shell)shell.remove();
 page.classList.remove('hlu-on');
 ['width','height','margin-left','margin-right','margin-top','margin-bottom','padding','max-height','min-height'].forEach(function(pr){page.style.removeProperty(pr);});
 delete page.__hluFitInit;});}
function loadEntries(){var s=session();if(!s)return Promise.resolve();var ym=S.date.slice(0,7);
 return Promise.all([
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+S.date+'&deleted_at=is.null&select=id,title,work_date,started_at,ended_at,hours,event_type,ecp_task_name_snapshot,task_uuid,task_title_snapshot&order=started_at.asc'),
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=gte.'+addDays(ym+'-01',-7)+'&work_date=lte.'+addDays(ym+'-01',38)+'&deleted_at=is.null&select=id,work_date,hours,event_type'),
  api('helm_ecp_punch_days?user_uuid=eq.'+s.u+'&work_date=gte.'+addDays(ym+'-01',-7)+'&work_date=lte.'+addDays(ym+'-01',38)+'&select=work_date,morning_at').catch(function(){return[];}),
  api('helm_ecp_sync_bindings?user_uuid=eq.'+s.u+'&select=entry_id,status,synced_at').catch(function(){return[];}),
  /* 關聯的是 ECP 任務（user_ecp_tasks），不是任務卡片 user_tasks/WLTK（2026-12-23 使用者） */
  api('user_ecp_tasks?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name&order=sort_order.asc,name.asc').catch(function(){return[];}),
  api('user_work_profiles?user_uuid=eq.'+s.u+'&select=default_task').catch(function(){return[];}),
  /* 工時建議卡來源＝管理工作模型已啟用項目（2026-12-23 使用者：請勿自創、要接受管理；
     之後 ECP 歷史也要先入管理、啟用才顯示）。只抓 is_active=true。 */
  api('user_work_models?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name,default_duration_minutes,sort_order&order=sort_order.asc,name.asc').catch(function(){return null;})
 ]).then(function(r){S.entries=r[0]||[];S.monthEntries=r[1]||[];S.punches={};(r[2]||[]).forEach(function(x){if(x.morning_at)S.punches[x.work_date]=x.morning_at;});
  S.bindings={};(r[3]||[]).forEach(function(x){S.bindings[x.entry_id]=x;});S.ecpTasks=(r[4]||[]).map(function(x){return x.name;}).filter(Boolean);S.ecpTaskIds={};(r[4]||[]).forEach(function(x){if(x.name&&x.id)S.ecpTaskIds[x.name]=x.id;});S.defaultTask=(r[5]&&r[5][0]&&r[5][0].default_task)||'';
  if(r[6]){S.models=r[6].filter(function(x){return x&&x.name;});S.modelsAt=Date.now();}});}
/* 管理模型啟用/停用後要即時反映：節流重抓已啟用清單（正式資料，不自創） */
function refreshModels(force){
 if(S.modelsLoading||(!force&&Date.now()-S.modelsAt<8000))return;
 var s=session();if(!s)return;S.modelsLoading=true;
 api('user_work_models?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name,default_duration_minutes,sort_order&order=sort_order.asc,name.asc')
 .then(function(r){S.models=(r||[]).filter(function(x){return x&&x.name;});S.modelsAt=Date.now();renderModelCards();})
 .catch(function(){}).then(function(){S.modelsLoading=false;});}
function totals(){var w=0,l=0;S.entries.forEach(function(e){if(e.event_type==='LEAVE')l+=+e.hours||0;else w+=+e.hours||0;});return{work:w,leave:l,total:Math.round((w+l)*10)/10};}
function insert(title,hours,kind,startTime,task){
 var s=session();var id=(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
 var start;
 if(startTime)start=new Date(S.date+'T'+startTime+':00+08:00');
 else{var last=null;S.entries.forEach(function(e){if(e.ended_at){var t=new Date(e.ended_at);if(!last||t>last)last=t;}});start=last||new Date(S.date+'T09:00:00+08:00');}
 var body={id:id,user_uuid:s.u,legacy_id:'helm:'+id,work_date:S.date,started_at:start.toISOString(),ended_at:new Date(start.getTime()+hours*36e5).toISOString(),hours:hours,title:title,event_type:kind==='leave'?'LEAVE':'WORK',status:'completed',source:'manual',ecp_task_id:task?(S.ecpTaskIds[task.name]||null):null,ecp_task_name_snapshot:task?task.name:'',task_uuid:null,task_title_snapshot:''};
 return api('work_entries',{method:'POST',prefer:'return=representation',body:body}).then(function(r){
  if(!r||r.length!==1||r[0].id!==id||r[0].title!==title)throw new Error('寫入讀回不符，請先查回勿重送');return r[0];});}
/* ECP 失敗原文含整段 SQL 與參數，絕不可原樣塞進標題下擠掉日曆（2026-12-23 使用者影片）。
   只留白話筆數：成功／跳過／失敗，失敗講明待同步會再試。 */
function cleanSyncMsg(m){
 m=String(m||'').replace(/\s+/g,' ').trim();
 var ok=m.match(/成功\s*(\d+)\s*筆/),skip=m.match(/跳過(?:已同步)?\s*(\d+)\s*筆/),fail=m.match(/失敗\s*(\d+)\s*筆/);
 if(ok||skip||fail){
  var parts=[];
  if(ok)parts.push('成功 '+ok[1]+' 筆');
  if(skip)parts.push('跳過已同步 '+skip[1]+' 筆');
  if(fail&&+fail[1]>0)parts.push('失敗 '+fail[1]+' 筆（ECP 未接受，待同步會再試）');
  return '同步完成：'+parts.join('、');
 }
 if(/SQL|insert into|update\s+\w+\s+set|TcActivity|參數：/i.test(m))return 'ECP 同步未完成，待同步會再試';
 return m.length>90?m.slice(0,90)+'…':m;
}
function syncNow(){return ecp({action:'sync'}).then(function(j){return cleanSyncMsg(j.message||'同步完成');}).catch(function(e){return '已填入航行日誌；ECP 同步未完成（背景會補同步）';});}
function afterFill(label,hours){return loadEntries().then(function(){renderDynamic();S.syncMsg='已填「'+label+'」'+hours+' 小時，同步 ECP 中…';renderSync();
 return syncNow().then(function(m){S.syncMsg=m;S.busy=false;return loadEntries().then(renderDynamic);});});}
function fill(title,hours,kind,startTime,task){
 /* 填入要能填名稱、時數（2026-12-23 使用者：剛剛有的現在都不見了）；
    全部基本都要關聯 ECP 任務，只有請假不用 */
 if(!task){pickTask(title,hours,kind,startTime,function(v){fill(v.title,v.hours,kind,v.startTime,v.task);});return Promise.resolve();}
 if(S.busy)return Promise.resolve();S.busy=true;S.syncMsg='填入中…';renderSync();
 return insert(title,hours,kind,startTime,task).then(function(){return afterFill(title,hours);})
 .catch(function(e){S.syncMsg='填入失敗：'+e.message;S.busy=false;renderSync();});}
function firstCardName(){return S.models&&S.models.length?S.models[0].name:'工時';}
/* 預設 ECP 月工作：優先個人預設，其次當月「管理部月工作」，再其次清單第一個。
   清單還沒載入/抓不到時也給得出預設月工作，不擋填入。 */
function monthlyEcpTask(){
 var ym=S.date.slice(0,4)+S.date.slice(5,7);
 var hit=S.ecpTasks.filter(function(n){return n.indexOf(ym)===0&&n.indexOf('管理部月工作')>0;})[0];
 return hit||(ym+'管理部月工作-採購及管理(含臨時交辧)');}
function defaultEcpTask(){
 if(S.defaultTask&&S.ecpTasks.indexOf(S.defaultTask)>=0)return S.defaultTask;
 var m=monthlyEcpTask();
 if(S.ecpTasks.indexOf(m)>=0)return m;
 return S.defaultTask||S.ecpTasks[0]||m;}
function taskSelect(curName){
 var sel=h('select',{cls:'hlu-task-sel'});
 var seen={};
 S.ecpTasks.forEach(function(n){if(seen[n])return;seen[n]=1;
  sel.appendChild(h('option',{value:n,text:n}));});
 [curName,S.lastTask,S.defaultTask,monthlyEcpTask()].forEach(function(n){
  if(n&&!seen[n]){seen[n]=1;sel.appendChild(h('option',{value:n,text:n}));}});
 /* 一打開就預選好（目前關聯＞上次選的＞預設月工作），不用再點選單才能填 */
 sel.value=curName||S.lastTask||defaultEcpTask();
 if(!sel.value&&sel.options.length)sel.selectedIndex=0;
 return sel;}
function refreshTaskSelect(sel,curName){
 return loadEntries().then(function(){
  var v=sel.value,ns=taskSelect(curName||v||'');
  sel.innerHTML=ns.innerHTML;
  sel.value=(curName&&ns.querySelector('option[value="'+CSS.escape(curName)+'"]'))?curName:(v||defaultEcpTask());
  if(!sel.value&&sel.options.length)sel.selectedIndex=0;
  sel.dispatchEvent(new Event('change'));});}
function pickTask(title,hours,kind,startTime,onOk){
 if(document.querySelector('.hlu-sheet-bg'))return;
 var bg=h('div',{cls:'hlu-sheet-bg'});
 var nameIn=h('input',{type:'text',value:title});nameIn.setAttribute('aria-label','名稱');
 /* 填入工時維持編輯版面（2026-12-23 使用者）：第一排名稱、第二排開始時間＋小時、
    第三排關聯 ECP 任務下拉；開始時間預設接上一筆結束，沒填過 09:00 */
 var defStart=startTime||'09:00';
 if(!startTime){var last=null;S.entries.forEach(function(e){if(e.ended_at){var t=new Date(e.ended_at);if(!last||t>last)last=t;}});
  if(last)defStart=last.toLocaleTimeString('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});}
 var startIn=h('input',{type:'time',value:defStart});startIn.setAttribute('aria-label','開始時間');
 var hoursIn=h('input',{type:'number',value:hours});hoursIn.step='0.5';hoursIn.min='0.5';hoursIn.max='24';hoursIn.setAttribute('aria-label','小時');
 var sel=kind==='leave'?null:taskSelect('');
 if(sel)sel.setAttribute('aria-label','關聯 ECP 任務');
 function close(){bg.remove();}
 var ok=h('button',{cls:'save',text:'填入',on:{click:function(){
  var t=nameIn.value.trim(),hh=parseFloat(hoursIn.value);
  if(!t){nameIn.focus();return;}
  if(!startIn.value){startIn.focus();return;}
  if(!(hh>0)){hoursIn.focus();return;}
  if(sel&&!sel.value){sel.focus();return;}
  if(sel)S.lastTask=sel.value;
  close();onOk({title:t,hours:hh,startTime:startIn.value,task:sel?{name:sel.value}:{name:''}});}}});
 var sheet=h('div',{cls:'hlu-sheet'},h('h3',{text:'填入工時'}),
  h('label',{text:'名稱'}),nameIn,
  h('div',{cls:'row2'},h('div',{},h('label',{text:'開始時間'}),startIn),
   h('div',{},h('label',{text:'小時'}),hoursIn)));
 if(sel){sheet.appendChild(h('label',{text:'關聯 ECP 任務'}));sheet.appendChild(sel);}
 else sheet.appendChild(h('div',{cls:'hlu-cur-task',text:'請假不用關聯 ECP 任務',style:'margin-top:14px'}));
 sheet.appendChild(h('div',{cls:'btns'},h('button',{text:'取消',on:{click:close}}),ok));
 bg.appendChild(sheet);
 /* 點外側不跳開（2026-12-23 使用者）：只能按取消/填入/儲存關閉 */
 document.body.appendChild(bg);
 /* 清單還沒載入就先開窗也不擋：預選月工作可直接填，背景補齊 ECP 清單 */
 if(sel&&!S.ecpTasks.length)refreshTaskSelect(sel,'');
 if(window.innerWidth>860){nameIn.focus();nameIn.select();}}
function fillTo8(){var t=totals(),diff=Math.round((8-t.total)*2)/2;
 if(diff<=0){S.syncMsg='今天已填 '+t.total+' 小時，不用補。';renderSync();return;}
 fill(firstCardName(),diff,'work');}
function copyYesterday(){if(S.busy)return;var s=session(),y=addDays(S.date,-1);S.busy=true;S.syncMsg='複製昨日中…';renderSync();
 api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+y+'&deleted_at=is.null&select=title,hours,event_type,ecp_task_name_snapshot&order=started_at.asc')
 .then(function(rows){if(!rows||!rows.length)throw new Error('昨日沒有工時可複製');
  var chain=Promise.resolve();rows.forEach(function(r){chain=chain.then(function(){return insert(r.title,+r.hours||1,r.event_type==='LEAVE'?'leave':'work',null,r.event_type==='LEAVE'?null:{name:r.ecp_task_name_snapshot||S.defaultTask});}).then(loadEntries);});
  return chain.then(function(){return rows.length;});})
 .then(function(n){S.busy=false;return afterFill('複製昨日 '+n+' 筆',totals().total);})
 .catch(function(e){S.syncMsg='複製失敗：'+e.message;S.busy=false;renderSync();});}
/* --- 同步原頁日期：日曆與任務/建議卡關聯不變 --- */
function bundleDate(){var m=(logPage()||{textContent:''}).textContent.match(/20\d\d-\d\d-\d\d/);return m?m[0]:null;}
function clickBtn(scope,text){var bs=scope.querySelectorAll('button');for(var i=0;i<bs.length;i++){if(bs[i].textContent.trim()===text&&!bs[i].closest('#helm-log-uiux')){bs[i].click();return true;}}return false;}
function syncBundleDate(ds){
 var page=logPage();if(!page)return;
 try{var u=new URL(location.href);u.searchParams.set('date',ds);history.replaceState(null,'',u);}catch(e){}
 var cur=bundleDate();if(cur===ds)return;
 var diff=(+ds.slice(0,4)*12+ +ds.slice(5,7))-(cur?+cur.slice(0,4)*12+ +cur.slice(5,7):0);
 var steps=Math.min(Math.abs(diff),24),i=0;
 (function step(){
   if(i<steps){clickBtn(page,diff>0?'下月':'上月');i++;setTimeout(step,120);return;}
   var grid=page.querySelector('.hw-monthgrid');
   if(grid){var bs=grid.querySelectorAll('button');for(var j=0;j<bs.length;j++){
     var t=bs[j].textContent.replace(/\s+/g,'');var m=t.match(/^(\d{1,2})/);
     if(m&&+m[1]===+ds.slice(8)){bs[j].click();return;}}}
   var wk=page.querySelector('.hw-week');
   if(wk){var wb=wk.querySelectorAll('button');for(var k=0;k<wb.length;k++){
     var mm=wb[k].textContent.replace(/\s+/g,'').match(/(\d{1,2})/);
     if(mm&&+mm[1]===+ds.slice(8)){wb[k].click();return;}}}
 })();
}
function selectDate(ds){S.date=ds;syncBundleDate(ds);loadEntries().then(renderDynamic);}
/* --- 版面 --- */
function style(){if(document.getElementById('hlu-css'))return;var st=document.createElement('style');st.id='hlu-css';st.textContent=
'.hw-page.hlu-on{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang TC","Microsoft JhengHei",sans-serif;-webkit-font-smoothing:antialiased;display:grid;width:100%;box-sizing:border-box;grid-template-columns:minmax(0,1fr);grid-template-areas:"cal" "tl" "sug" "quick";gap:14px;align-items:start}'
+'.hw-page.hlu-on>*{min-width:0}'
+'.hw-page.hlu-on>#helm-log-uiux,.hw-page.hlu-on>.hw-layout{display:contents}'
+'.hw-page.hlu-on .hw-calendar,.hw-page.hlu-on .hw-week,.hw-page.hlu-on .hw-summary,.hw-page.hlu-on .hw-date-controls,.hw-page.hlu-on .hw-heading{display:none !important}'
+'.hw-page.hlu-on .hw-aside{grid-area:sug;min-width:0}'
+'.hlu-cal{grid-area:cal}.hlu-tl{grid-area:tl}.hlu-quick{grid-area:quick}.hlu-sync{grid-area:sync}'
+'.hlu-card{border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 5%,transparent);backdrop-filter:saturate(1.6) blur(18px);-webkit-backdrop-filter:saturate(1.6) blur(18px);border-radius:20px;padding:14px;min-width:0}'
+'.hw-page.hlu-on :focus-visible{outline:2px solid #0a84ff;outline-offset:2px}'
+'@media(prefers-reduced-motion:reduce){.hw-page.hlu-on *{transition:none !important}}'
+'.hlu-card h3{margin:0 0 10px;font-size:16px}'
+'.hlu-seg{display:inline-flex;background:color-mix(in srgb,currentColor 10%,transparent);border-radius:999px;padding:3px;gap:2px}'
+'.hlu-seg button{border:0;background:transparent;color:inherit;border-radius:999px;padding:8px 14px;min-height:40px;font:inherit;cursor:pointer;white-space:nowrap}'
+'.hlu-seg button.on{background:#0a84ff;color:#fff;font-weight:700}'
+'.hlu-week,.hlu-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:10px;touch-action:pan-y}'
+'.hlu-day,.hlu-mday{width:100%;box-sizing:border-box}.hlu-day{border:0;background:transparent;color:inherit;border-radius:14px;padding:7px 0;cursor:pointer;font:inherit;min-height:54px}'
+'.hlu-mday{border:0;background:color-mix(in srgb,currentColor 5%,transparent);color:inherit;border-radius:12px;padding:6px 0;cursor:pointer;font:inherit;min-height:50px}'
+'.hlu-day small{display:block;opacity:.6;font-size:11px}.hlu-day b,.hlu-mday b{font-size:16px}'
+'.hlu-day .a,.hlu-mday .a{display:block;height:15px;font-size:11px}'
+'.hlu-day.on,.hlu-mday.on{background:#0a84ff;color:#fff}.hlu-mday.dim{opacity:.3}'
+'.hlu-hrs{display:flex;gap:4px;flex-wrap:wrap;font-size:11px;font-weight:700}.hlu-hrs .ok{color:#30d158}.hlu-hrs .pend{color:#ff9f0a}.on .hlu-hrs span{background:rgba(0,0,0,.38);border-radius:6px;padding:0 4px}'
+'.hlu-sum{display:flex;align-items:center;gap:12px;flex-wrap:wrap}'
+'.hlu-sum h3{margin:0;font-size:16px;white-space:nowrap}'
+'.hlu-stat{flex:1 1 110px;min-width:100px;border-radius:14px;padding:8px 12px;background:color-mix(in srgb,currentColor 6%,transparent)}'
+'.hlu-stat small{display:block;opacity:.65;font-size:12px}.hlu-stat b{font-size:19px}'
+'.hlu-bar{height:7px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden;margin-top:7px}'
+'.hlu-bar i{display:block;height:100%;background:linear-gradient(90deg,#30d158,#0a84ff);border-radius:99px;transition:width .4s}'
+'.hlu-tl-row{display:flex;gap:10px;padding:11px 12px;border-top:1px solid color-mix(in srgb,currentColor 8%,transparent);font-size:14px;border-radius:14px}'
+'.hlu-tl-row time{opacity:.55;flex:0 0 44px;font-variant-numeric:tabular-nums;font-weight:600}.hlu-tl-row b{flex:1;min-width:0;overflow-wrap:anywhere;font-size:15px;line-height:1.35}'
+'.hlu-dot{flex:0 0 auto;width:10px;height:10px;border-radius:50%;margin-top:5px;background:#ff9f0a;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 8%,transparent)}'
+'.hlu-dot.ok{background:#30d158}'
+'.hlu-st{display:block;font-size:12px;font-weight:600;margin-top:2px;color:#ff9f0a}.hlu-st.ok{color:#30d158}'
+'.hlu-tl-sub{display:block;font-size:12px;opacity:.6;font-weight:400}'
+'.hw-page.hlu-on .hw-entry .hlu-dot{display:inline-block;margin:0 8px 0 2px;vertical-align:middle}'
+'.hw-page.hlu-on .hw-entry .hlu-st{display:inline-block;margin-left:8px}'
+'.hlu-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'
+'.hlu-remain{font-size:13px;opacity:.7}.hlu-progress{display:none}'
+'.hlu-tl-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 8px}.hlu-tl-head h3{margin:0 !important;white-space:nowrap}.hlu-tl-head .hlu-actions{margin-left:auto;justify-content:flex-end}.hlu-tl-head .hlu-remain{flex:1 1 100%;text-align:right}'
+'.hlu-actions button,.hlu-sync button{border:0;border-radius:999px;padding:10px 16px;min-height:44px;font:inherit;font-weight:600;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hlu-actions button.alt{background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}'
+'.hlu-sync{display:flex;align-items:center;gap:10px;font-size:13px;padding:10px 14px}.hlu-cal-head .hlu-sync{margin-left:auto;padding:0}'
+'.hw-page.hlu-on .hw-main h3{margin:0 0 8px;font-size:16px}'
+'.hw-page.hlu-on .hw-entry{margin:6px 0}.hw-page.hlu-on .hw-entry>button{width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 12%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);color:inherit;font:inherit;cursor:pointer}'
+'.hlu-sync span{flex:1;min-width:0;overflow-wrap:anywhere}.hlu-sync button{padding:8px 14px;min-height:40px}'
+'.hlu-quick{display:flex;gap:8px;align-items:center}'
+'.hlu-quick input{flex:1;min-width:0;font:inherit;padding:12px;border-radius:14px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit}'
+'.hlu-quick button{border:0;border-radius:14px;padding:12px 18px;min-height:48px;font:inherit;font-weight:700;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hw-page.hlu-on .hw-suggestion{min-width:0;overflow-wrap:anywhere;padding:10px !important}'
+'.hw-page.hlu-on .hw-suggestion b{display:block;line-height:1.3}'
+'.hw-page.hlu-on .hw-suggestion small{display:block;opacity:.65;margin:2px 0}'
+'/* 不用大批選取（2026-12-23 使用者）：拿掉已選/配置批次時間/清除選取與卡片勾選框，只在日誌頁 */'
+'.hw-page.hlu-on .hw-batch,.hw-page.hlu-on .hw-suggestion input[type="checkbox"]{display:none !important}'
+'.hw-page.hlu-on .hw-desktop-suggestions,.hw-page.hlu-on .hw-mobile-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) !important;grid-auto-rows:auto !important;gap:10px}'
/* 工作建議卡整潔簡易：標題、來源·1h、＋在右上，不調整小時 */
+'.hw-page.hlu-on .hw-aside h2{font-size:16px;margin:0 0 8px}'
+'.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;margin:8px 0}'
+'.hw-page.hlu-on .hw-suggestion{position:relative;display:flex;flex-direction:column;gap:2px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:16px;padding:12px !important;background:color-mix(in srgb,currentColor 8%,transparent);cursor:pointer;transition:transform .12s}'
+'.hw-page.hlu-on .hw-suggestion:active{transform:scale(.97)}'
+'.hw-page.hlu-on .hlu-model-card:focus-visible{outline:2px solid #0a84ff;outline-offset:2px}'
+'.hw-page.hlu-on .hw-suggestion label{display:block;padding-right:0;min-width:0;cursor:pointer}'
+'.hw-page.hlu-on .hw-suggestion b{padding-right:0}'
+'.hw-page.hlu-on .hw-suggestion label input{display:none}'
+'.hw-page.hlu-on .hw-suggestion b{font-size:14px;overflow-wrap:anywhere}'
+'.hw-page.hlu-on .hw-suggestion small{font-size:12px;opacity:.65;white-space:nowrap}'
/* 建議卡顯示完整＋下方間距 16（2026-12-23 使用者）：原 bundle 空容器藏起不佔高，
   卡片區底部留 16，捲到底最後一排完整露出；時數一行不折字 */
+'.hw-page.hlu-on .hw-aside{box-sizing:border-box;padding:16px 16px 0 !important;display:flex;flex-direction:column;border-radius:20px !important;background:color-mix(in srgb,currentColor 5%,transparent);backdrop-filter:saturate(1.6) blur(18px);-webkit-backdrop-filter:saturate(1.6) blur(18px);margin:0 !important}'
/* 卡片區填滿外框（2026-12-23 使用者：下方一大塊黑色、下方16在哪）：
   舊 bundle 把建議容器高度卡死，卡片捲完下面留黑；改 flex 填滿、內部捲、
   捲軸全藏，捲到底最後一排下方就是 16 */
+'.hw-page.hlu-on .hlu-models{flex:1 1 auto;min-height:0;height:auto !important;max-height:none !important;overflow-y:auto !important;scrollbar-width:none;-ms-overflow-style:none;padding-bottom:16px;align-content:start}'
/* 下方 16 一直出不來的原因（2026-12-23 使用者）：padding-bottom 只在內容捲到底時
   才貼著最後一排；卡片沒填滿外框時，剩下的空高全堆在最後一排下面，看起來就不是 16。
   改列高伸展填滿：卡片少時每列等高拉滿、最後一排底距外框底永遠 16；
   卡片多到要捲時列高不低於 84，捲到底一樣是 16。 */
+'.hw-page.hlu-on .hw-aside>.hlu-models{grid-auto-rows:minmax(56px,1fr) !important;align-content:stretch}'
/* 卡片自帶 8px 外距會讓下方變 16+8=24（實測），模型卡外距歸零，下方才是真的 16 */
+'.hw-page.hlu-on .hlu-model-card{margin:0 !important;box-sizing:border-box}'
/* 管理按鈕改名「管理建議卡」、一顆放標題右邊（2026-12-23 使用者），不整排佔版面 */
+'.hlu-sug-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 4px}'
+'.hw-page.hlu-on .hlu-sug-head h2{margin:0 !important}'
+'.hlu-manage-btn{flex:0 0 auto;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;border-radius:999px;padding:8px 14px;min-height:40px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}'
+'.hw-page.hlu-on .hw-aside *{scrollbar-width:none;-ms-overflow-style:none}'
+'.hw-page.hlu-on .hw-aside *::-webkit-scrollbar{display:none;width:0;height:0}'
+'.hw-page.hlu-on .hw-desktop-suggestions:not(.hlu-models),.hw-page.hlu-on .hw-mobile-suggestions{display:none !important}'
+'.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{position:absolute;top:12px;right:12px;width:34px;height:34px;min-height:34px;border:0;border-radius:10px;font-size:17px;line-height:1;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hw-page.hlu-on .hw-suggestion{height:auto !important;overflow:visible !important}'
+'.hlu-tl{display:flex;flex-direction:column;min-height:0}'
+'.hlu-tl-scroll{overflow-y:auto;flex:1;min-height:0;width:100%;min-width:0;scrollbar-width:none;-ms-overflow-style:none}'
+'.hlu-tl-scroll::-webkit-scrollbar,.hw-page.hlu-on .hw-aside::-webkit-scrollbar{display:none;width:0;height:0}'
+'.hlu-tl-scroll>.hlu-tl-row{background:color-mix(in srgb,currentColor 13%,var(--bg,Canvas));border:1px solid color-mix(in srgb,currentColor 16%,transparent);margin:6px 0;align-items:center}'
+'.hlu-rowwrap{position:relative;overflow:hidden;width:100%;border-radius:14px}'
+'.hlu-rowwrap .hlu-tl-row{border:1px solid color-mix(in srgb,currentColor 16%,transparent);background:color-mix(in srgb,currentColor 13%,var(--bg,Canvas));margin:6px 0;width:100%;box-sizing:border-box;position:relative;z-index:1;transition:transform .2s;touch-action:pan-y;align-items:center}'
/* 左滑刪除照 iOS 郵件（2026-12-24 使用者）：紅色圓形垃圾桶＋下方「刪除」。
   強選擇器＋!important：正式站外層 .hw-page button 深灰底曾蓋掉單一 class 的紅底，
   實機只剩深灰「刪除」字（使用者截圖），不可再被外層樣式吃掉。 */
+'.hw-page.hlu-on .hlu-rowwrap .hlu-swipe-del{position:absolute;right:0;top:6px;bottom:6px;width:76px;border:0 !important;background:transparent !important;box-shadow:none !important;color:inherit !important;font:inherit;cursor:pointer;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}'
+'.hlu-trash{width:56px;height:56px;flex:0 0 auto;border-radius:50%;background:#ff3b30;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(255,59,48,.4)}'
+'.hlu-trash svg{width:27px;height:27px;display:block}'
+'.hlu-swipe-del .hlu-del-label{font-size:12px;font-weight:600;line-height:1}'
+'.hlu-icon{width:40px;height:40px;flex:0 0 auto;border:0;border-radius:50%;background:color-mix(in srgb,currentColor 14%,transparent);color:inherit;cursor:pointer;font-size:15px}'
+'.hlu-icon.del{color:#ff453a}'
+'.hlu-task{display:block;font-size:12px;font-weight:600;color:#0a84ff;margin-top:2px;overflow-wrap:anywhere}.hlu-task.warn{color:#ff9f0a}.hlu-task-sel{width:100%;box-sizing:border-box;font:inherit;font-size:15px;min-height:48px;padding:12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);background:color-mix(in srgb,currentColor 8%,var(--bg,Canvas));color:inherit}'
+'.hlu-cur-task{font-size:14px;font-weight:700;color:#0a84ff;margin:2px 0 6px;overflow-wrap:anywhere}.hlu-cur-task.warn{color:#ff9f0a}'
+'.hlu-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:flex-end;justify-content:center}'
+'.hlu-sheet{width:min(440px,100%);box-sizing:border-box;border:2px solid color-mix(in srgb,currentColor 45%,transparent);border-radius:22px 22px 0 0;padding:20px;background:var(--bg,Canvas);color:inherit;box-shadow:0 -8px 40px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.25)}'
+'@media(min-width:861px){.hlu-sheet-bg{align-items:center}.hlu-sheet{border-radius:22px}}'
+'.hlu-sheet h3{margin:0 0 14px;font-size:17px}'
+'.hlu-sheet label{display:block;font-size:13px;opacity:.75;margin:12px 0 5px}'
+'.hlu-sheet input{width:100%;box-sizing:border-box;font:inherit;padding:12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 25%,transparent);background:transparent;color:inherit}'
+'.hlu-sheet .row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}'
+'.hlu-sheet .btns{display:flex;gap:8px;margin-top:18px}'
+'.hlu-sheet .btns button{flex:1;border:0;border-radius:999px;padding:12px;font:inherit;font-weight:700;cursor:pointer;background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}'
+'.hlu-sheet .btns .save{background:#0a84ff;color:#fff}.hlu-sheet .btns .del{color:#ff453a}'
+'.hlu-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#30d158;color:#000;font-weight:700;padding:11px 16px;border-radius:999px;display:flex;gap:14px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3)}'
+'.hlu-toast button{border:0;background:transparent;font:inherit;font-weight:800;cursor:pointer;text-decoration:underline}'
/* Icon 絕對置中：編輯/刪除/＋/分段/動作按鈕一律 flex 雙向置中 */
+'.hlu-icon,.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"],.hlu-seg button,.hlu-actions button,.hlu-sync button,.hlu-quick button,.hlu-swipe-del,.hlu-sheet .btns button{display:inline-flex;align-items:center;justify-content:center;text-align:center;line-height:1}'
+'.hlu-icon,.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{padding:0}'
+'.hlu-day .a{display:flex;align-items:center;justify-content:center}'
/* 網頁版照最早 WorkLog：一畫面看全部不上下滑，上摘要、左月曆展開、中時間軸+快速記、右建議兩欄 */
+'@media(min-width:861px){'
+'.hlu-sug-toggle{display:none}'
+'.hw-page.hlu-on{max-width:none;margin:0;padding:0 !important;height:100%;min-height:0;box-sizing:border-box;align-content:stretch;'
+'grid-template-columns:repeat(3,minmax(0,1fr));'
+'grid-template-rows:minmax(0,1fr) auto;'
+'grid-template-areas:"cal tl sug" "cal quick sug";gap:16px;align-items:stretch}'
+'html:has(.hw-page.hlu-on),body:has(.hw-page.hlu-on),#root:has(.hw-page.hlu-on){height:100%}'
+'body *:has(>.hw-page.hlu-on){height:100%;min-height:0}'
+'.hw-page.hlu-on .hw-main{display:none !important}'
+'.hw-page.hlu-on .hlu-tl{grid-area:tl;min-height:0;overflow:hidden}'
+'.hw-page.hlu-on .hw-main .hw-dayhead{display:none}'
+'.hw-page.hlu-on .hw-aside{grid-area:sug;align-self:stretch;height:auto;max-height:100%;box-sizing:border-box;min-height:0;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none}'
+'.hlu-cal,.hlu-tl,.hlu-quick{box-sizing:border-box}'
+'.hlu-cal{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px 14px;min-height:0}'
+'.hlu-cal-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%}.hlu-cal-head h3{white-space:nowrap}.hlu-cal-head .hlu-sync{margin-left:auto;padding:0;font-size:12px;flex-wrap:nowrap;white-space:nowrap}.hlu-cal-head .hlu-sync span{flex:none;white-space:nowrap}.hlu-cal-head .hlu-sync button{min-height:32px;padding:5px 12px;font-size:12px;white-space:nowrap}.hlu-sync-msg{flex-basis:100%;font-size:11px;opacity:.65;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}'
+'.hlu-cal h3{flex:0 0 auto;margin:0;font-size:20px;font-weight:700;letter-spacing:-.02em}.hlu-cal .hlu-seg{flex:0 0 auto}.hlu-day{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:14px}'
+'.hlu-cal .hlu-week,.hlu-cal .hlu-month{flex:1 1 auto;align-self:stretch;width:100%;margin-top:2px;grid-auto-rows:1fr;min-height:0}'
+'.hlu-cal .hlu-month{grid-template-rows:auto repeat(6,minmax(0,1fr))}.hlu-cal .hlu-week{flex:0 0 auto;grid-auto-rows:104px}.hlu-cal-foot{opacity:.65;font-size:13px;padding:4px 2px}'
+'.hlu-day{min-height:0}.hlu-mday{min-height:0;text-align:left;padding:8px}'
+'.hlu-actions button{min-height:40px;padding:7px 10px;font-size:12px;white-space:nowrap}'
+'.hlu-day,.hlu-mday{height:100%}.hlu-quick{padding:10px 12px}'
+'.hlu-quick input{padding:10px 12px}.hlu-quick button{min-height:44px}'
+'.hlu-sync{padding:8px 12px}.hlu-sync button{min-height:38px}'
+'.hw-page.hlu-on .hw-desktop-suggestions,.hw-page.hlu-on .hw-mobile-suggestions{grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:8px}'
+'.hw-page.hlu-on .hw-suggestion{padding:10px !important;min-height:56px;justify-content:center}'
+'.hw-page.hlu-on .hw-suggestion b{padding-right:0}'
+'.hw-page.hlu-on .hw-suggestion small{font-size:11px}'
+'.hw-page.hlu-on .hw-suggestion b{font-size:13px}'
+'.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{top:10px;right:10px;width:36px;height:36px;min-height:36px}'
+'}'
/* 手機版 HIG 檢視（2026-12-23 晚上）：大標題、留白16、觸控目標>=44、
   輸入字級16防 iOS 自動放大、底部 safe-area、提示不遮擋不折字。
   只作用 <=860px，不影響桌機三欄與其他箱子。 */
+'@media(max-width:860px){'
/* 手機疊住＋滑不動修復（2026-12-23 使用者截圖）：正式站外層固定高度，
   .hw-page 是唯一捲動容器。列高照內容不壓扁（時間軸/建議卡 overflow visible），
   但必須保留 height:100%+overflow-y:auto，改 auto/visible 會整頁固定滑不動。 */
+'.hw-page.hlu-on{gap:16px;height:100% !important;max-height:100% !important;min-height:0;overflow-y:auto !important;overflow-x:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior-y:contain;scrollbar-width:none;grid-template-rows:auto auto auto auto;align-content:start;padding-bottom:calc(16px + env(safe-area-inset-bottom)) !important}'
+'.hw-page.hlu-on::-webkit-scrollbar{display:none;width:0;height:0}'
+'.hw-page.hlu-on .hlu-tl{min-height:auto;overflow:visible}'
+'.hw-page.hlu-on .hlu-tl-scroll{overflow:visible;flex:none}'
+'.hw-page.hlu-on .hw-aside{position:static;transform:none}'
/* 手機建議卡可收合、預設收起不擋時間軸（2026-12-23 使用者建議） */
+'.hlu-sug-toggle{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}'
+'.hw-page.hlu-on .hw-aside.hlu-collapsed .hlu-models,.hw-page.hlu-on .hw-aside.hlu-collapsed input[type="search"],.hw-page.hlu-on .hw-aside.hlu-collapsed>input,.hw-page.hlu-on .hw-aside.hlu-collapsed>p{display:none !important}'
+'.hw-page.hlu-on .hw-aside.hlu-collapsed{padding-bottom:16px !important}'
+'.hlu-sug-head{gap:8px}.hlu-sug-head h2{white-space:nowrap;font-size:16px !important}.hlu-sug-head .hlu-manage-btn,.hlu-sug-head .hlu-sug-toggle{padding:8px 10px;font-size:12.5px}'
+'.hw-page.hlu-on .hlu-models{flex:none;overflow:visible !important;grid-auto-rows:auto !important}'
+'.hlu-icon.del{display:none}.hw-page.hlu-on .hw-main{display:none}'
+'.hlu-card{padding:16px}.hlu-card h3,.hw-page.hlu-on .hw-aside h2{font-size:17px}'
+'.hlu-cal-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.hlu-cal-head h3{font-size:20px;font-weight:700;letter-spacing:-.02em;margin:0;white-space:nowrap}'
+'.hlu-cal-head .hlu-sync{margin-left:auto;padding:0}.hlu-cal-head .hlu-sync span{display:none}'
+'.hlu-cal-head .hlu-sync button{min-height:40px;padding:8px 14px;font-size:13px;background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}'
+'.hlu-sync-msg{flex-basis:100%;font-size:12px;opacity:.65;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}'
+'.hlu-cal .hlu-seg{display:flex;width:100%;box-sizing:border-box;margin-top:12px}.hlu-cal .hlu-seg button{flex:1;min-height:44px;padding:10px 8px;font-size:15px}'
+'.hlu-day{padding:6px 0;min-height:64px}.hlu-day b{font-size:16px}.hlu-mday{min-height:54px;padding:6px 0}.hlu-hrs{font-size:10px;justify-content:center}.hlu-cal-foot{font-size:13px;opacity:.65;margin-top:10px;line-height:1.45}'
+'.hlu-tl-head{gap:10px}.hlu-tl-head .hlu-actions{margin-left:0;width:100%}.hlu-tl-head .hlu-remain{text-align:left;flex-basis:100%}'
+'.hlu-actions button{flex:1 1 0;min-width:0;min-height:44px;padding:10px 4px;font-size:13px;white-space:nowrap}'
+'.hlu-tl-row{gap:8px;padding:12px}.hlu-tl-row time{flex-basis:40px;font-size:13px}.hlu-tl-row b{font-size:15px}.hlu-task{line-height:1.45}.hlu-icon{width:44px;height:44px}'
+'.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{min-height:44px;font-size:16px;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;border:1px solid color-mix(in srgb,currentColor 14%,transparent)}'
+'.hw-page.hlu-on .hw-suggestion{padding:12px !important;min-height:56px;justify-content:center}.hw-page.hlu-on .hw-suggestion b{font-size:14px;padding-right:0;overflow-wrap:anywhere}'
+'.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{position:absolute;top:12px;right:12px;width:36px;height:36px;min-height:36px;align-self:auto;margin-top:0}'
+'.hlu-manage-btn{min-height:44px}'
+'.hlu-quick{padding:12px}.hlu-quick input{min-height:48px;font-size:16px}.hlu-quick input::placeholder{font-size:14px}.hlu-quick button{min-height:48px;flex:0 0 auto}'
+'.hlu-sheet{max-height:92dvh;overflow-y:auto;padding:20px 20px calc(20px + env(safe-area-inset-bottom))}'
+'.hlu-sheet input,.hlu-task-sel{font-size:16px;min-height:52px}.hlu-sheet .btns button{min-height:48px}'
+'.hlu-toast{left:16px;right:16px;transform:none;bottom:calc(16px + env(safe-area-inset-bottom));border-radius:16px;padding:12px 16px}'
+'.hlu-toast span{flex:1;min-width:0;line-height:1.4}.hlu-toast button{flex:0 0 auto;white-space:nowrap;min-height:44px;padding:0 4px}'
/* 手機再加強（2026-12-23 晚上使用者「不再加強一下嗎」）：展開畫面嚴格檢視後修——
   動作按鈕文字被切、建議卡標題折字、快速記範例截斷、時間軸列太高、彈窗跳鍵盤。
   只作用 <=860px，桌機三欄與其他箱子不動。 */
+'.hlu-card,.hw-page.hlu-on .hw-aside{box-shadow:0 6px 24px rgba(0,0,0,.18)}'
+'.hlu-seg button.on{box-shadow:0 3px 10px rgba(10,132,255,.35)}'
+'.hlu-day.on,.hlu-mday.on{box-shadow:0 4px 14px rgba(10,132,255,.35)}'
+'.hlu-day{min-height:68px;border-radius:16px}.hlu-mday{min-height:52px;border-radius:14px}'
+'.hlu-hrs{margin-top:2px}.hlu-hrs span{border-radius:999px;padding:1px 5px;background:color-mix(in srgb,currentColor 10%,transparent)}'
/* 時間軸動作：兩顆等寬 grid，文字完整不被切；還差＋進度條一條看完（定案進度一條） */
+'.hlu-tl-head .hlu-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;box-sizing:border-box}'
+'.hlu-actions button{width:100%;box-sizing:border-box;padding:10px 4px;font-size:12.5px;letter-spacing:-.03em;overflow:hidden}'
+'.hlu-tl-head .hlu-remain{grid-column:1/-1;font-size:13px}'
+'.hlu-progress{display:block;grid-column:1/-1;height:7px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden}'
+'.hlu-progress i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#30d158,#0a84ff);transition:width .4s}'
/* 時間軸列收緊：時數與同步狀態同列，ECP 任務最多兩行，列高不再被撐爆 */
+'.hlu-tl-row{border-radius:16px;margin:8px 0 !important;gap:6px;padding:12px 10px}'
+'.hlu-tl-row time{flex-basis:34px;font-size:12px}.hlu-dot{width:8px;height:8px}'
+'.hlu-task{line-height:1.4}'
+'.hlu-tl-sub{display:inline-block;margin-top:3px;font-size:11.5px;letter-spacing:-.02em;white-space:nowrap}.hlu-st{display:inline-block;margin:3px 0 0 4px;font-size:11.5px;letter-spacing:-.02em;white-space:nowrap}'
+'.hlu-icon{background:color-mix(in srgb,currentColor 10%,transparent);font-size:16px}'
+'.hlu-tl-scroll>p{text-align:center;padding:22px 14px !important;border:1px dashed color-mix(in srgb,currentColor 22%,transparent);border-radius:16px;line-height:1.6}'
/* 建議卡：＋移右下，標題整行完整不折字；時數左下 */
+'.hw-page.hlu-on .hw-aside>.hlu-models{grid-auto-rows:auto !important}'
+'.hw-page.hlu-on .hw-suggestion{min-height:56px;padding:12px !important;border-radius:18px;justify-content:center}'
+'.hw-page.hlu-on .hw-suggestion b{padding-right:0;font-size:14px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
+'.hw-page.hlu-on .hw-suggestion small{margin-top:auto;padding-top:8px;padding-right:44px;font-size:13px}'
+'.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{top:auto;bottom:12px;right:12px;width:38px;height:38px;min-height:38px;border-radius:12px;box-shadow:0 3px 10px rgba(10,132,255,.35)}'
+'.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{min-height:48px;border-radius:14px;padding:12px 14px;box-sizing:border-box}'
/* 快速記：範例完整露出、按鈕不擠輸入框 */
+'.hlu-quick{gap:10px}.hlu-quick input{padding:12px 14px;border-radius:14px}.hlu-quick input::placeholder{font-size:15px;opacity:.75}'
+'.hlu-quick button{padding:12px 16px;border-radius:14px;box-shadow:0 3px 10px rgba(10,132,255,.3)}'
/* 彈窗：把手、標題放大、刪除對比、輸入底色；手機不自動 focus 跳鍵盤（JS 已擋） */
+'.hlu-sheet{border-radius:24px 24px 0 0;padding-top:14px}'
+'.hlu-sheet::before{content:"";display:block;width:40px;height:5px;border-radius:99px;background:color-mix(in srgb,currentColor 30%,transparent);margin:0 auto 14px}'
+'.hlu-sheet h3{font-size:20px;font-weight:700;letter-spacing:-.02em}'
+'.hlu-sheet label{font-size:13px;font-weight:600;opacity:.7}'
+'.hlu-sheet input,.hlu-task-sel{border-radius:14px;background:color-mix(in srgb,currentColor 7%,transparent)}'
+'.hlu-sheet .btns button{min-height:52px;font-size:16px}'
+'.hlu-sheet .btns .del{background:rgba(255,69,58,.16);color:#ff6961}'
/* 復原提示：深綠白字不刺眼，貼底 safe-area 上方 */
+'.hlu-swipe-del{top:8px;bottom:8px;visibility:hidden}.hlu-rowwrap:has(.hlu-tl-row[style*="translateX(-"]) .hlu-swipe-del{visibility:visible}'
+'.hlu-toast{background:#248a3d;color:#fff;box-shadow:0 10px 32px rgba(0,0,0,.4)}'
+'}';
 document.head.appendChild(st);}
function dotsFor(ds){var n=0,ok=0,pend=0;S.monthEntries.forEach(function(e){if(e.work_date===ds){n++;var hh=+e.hrs||+e.hours||0;if(entryStatus(e).ok)ok+=hh;else pend+=hh;}});return{n:n,hrs:Math.round((ok+pend)*10)/10,ok:Math.round(ok*10)/10,pend:Math.round(pend*10)/10};}
function hrsSpan(d){var sp=h('span',{cls:'hlu-hrs'});if(d.ok)sp.appendChild(h('span',{cls:'ok',text:d.ok+'h'}));if(d.pend)sp.appendChild(h('span',{cls:'pend',text:d.pend+'h'}));return sp;}
function renderCal(){
 var c=els.cal;c.innerHTML='';
 var desktop=window.innerWidth>860;if(desktop)S.view='month';
 var seg=h('div',{cls:'hlu-seg'});
 if(!desktop)seg.appendChild(h('button',{text:'週',cls:S.view==='week'?'on':'',on:{click:function(){S.view='week';renderCal();}}}));
 seg.appendChild(h('button',{text:'月',cls:S.view==='month'?'on':'',on:{click:function(){S.view='month';renderCal();}}}));
 seg.appendChild(h('button',{text:'回到今天',on:{click:function(){selectDate(tpeToday());}}}));
 var head=h('div',{cls:'hlu-cal-head'},h('h3',{text:S.view==='month'?('航行日誌 · '+S.date.slice(0,7).replace('-','/')):('航行日誌 · '+S.date)}));
 if(els.sync)head.appendChild(els.sync);
 c.appendChild(head);c.appendChild(seg);
 var grid=h('div',{cls:S.view==='week'?'hlu-week':'hlu-month'});
 var tx=null;
 grid.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;},{passive:true});
 grid.addEventListener('touchend',function(e){if(tx==null)return;var dx=e.changedTouches[0].clientX-tx;tx=null;
   if(Math.abs(dx)<45)return; /* 左往右滑=上一週，右往左滑=下一週 */
   selectDate(addDays(S.date,dx>0?-7:7));},{passive:true});
 if(S.view==='week'){var sun=sunday(S.date);
  ['日','一','二','三','四','五','六'].forEach(function(w,i){var ds=addDays(sun,i),d=dotsFor(ds);
   grid.appendChild(h('button',{cls:'hlu-day'+(ds===S.date?' on':''),on:{click:function(){selectDate(ds);}}},
    h('small',{text:'週'+w}),h('b',{text:String(+ds.slice(8))}),
    h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    hrsSpan(d)));});
 }else{var ym=S.date.slice(0,7),start=sunday(ym+'-01');
  ['日','一','二','三','四','五','六'].forEach(function(w){grid.appendChild(h('div',{text:w,style:'text-align:center;opacity:.6;font-size:12px'}));});
  for(var i=0;i<42;i++){(function(ds){var d=dotsFor(ds);
   grid.appendChild(h('button',{cls:'hlu-mday'+(ds===S.date?' on':'')+(ds.slice(0,7)!==ym?' dim':''),on:{click:function(){selectDate(ds);}}},
    h('b',{text:String(+ds.slice(8))}),h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    hrsSpan(d)));})(addDays(start,i));}
 }
 c.appendChild(grid);
 if(S.view==='week')c.appendChild(h('div',{cls:'hlu-cal-foot',text:'本月已填 '+sumRange(null,null,S.date.slice(0,7))+' 小時 · 點「月」看整月'}));
}
function sumRange(a,b,ym){var t=0;S.monthEntries.forEach(function(e){if(ym?e.work_date.startsWith(ym):(e.work_date>=a&&e.work_date<=b))t+=+e.hours||0;});return Math.round(t*10)/10;}
function remainText(){var t=totals();return t.total>=8?'今天 8 小時滿了，確認同步就好 ⚓':'還差 '+(Math.round((8-t.total)*10)/10)+' 小時，點一張卡就補上。';}
function actionsBar(){var pct=Math.min(100,Math.round(totals().total/8*100));
 return h('div',{cls:'hlu-actions'},
  h('button',{cls:'alt',text:'⧉ 複製昨日整天',on:{click:copyYesterday}}),
  h('button',{text:'⚡ 一鍵補滿 8 小時',on:{click:fillTo8}}),
  h('span',{cls:'hlu-remain',text:remainText()}),
  h('span',{cls:'hlu-progress','aria-hidden':'true'},h('i',{style:'width:'+pct+'%'})));}
function renderActions(){document.querySelectorAll('.hlu-remain').forEach(function(e){e.textContent=remainText();});
 var pct=Math.min(100,Math.round(totals().total/8*100));
 document.querySelectorAll('.hlu-progress i').forEach(function(e){e.style.width=pct+'%';});}
function entryStatus(e){var b=e&&S.bindings[e.id];return b&&b.status==='synced'?{ok:true,text:'已同步 ECP'}:{ok:false,text:'待同步'};}
function tlRow(time,title,sub,st,dotCls,entry){
 var grow=h('b',{},title);
 if(entry&&(entry.ecp_task_name_snapshot||entry.task_title_snapshot))
  grow.appendChild(h('span',{cls:'hlu-task',text:'🔗 ECP任務：'+(entry.ecp_task_name_snapshot||entry.task_title_snapshot)}));
 else if(entry&&entry.event_type!=='LEAVE')
  grow.appendChild(h('span',{cls:'hlu-task warn',text:'⚠ 未關聯 ECP 任務，點 ✎ 補上'}));
 if(sub)grow.appendChild(h('span',{cls:'hlu-tl-sub',text:sub}));
 grow.appendChild(h('span',{cls:'hlu-st'+(st.ok?' ok':''),text:st.text}));
 var row=h('div',{cls:'hlu-tl-row'},h('time',{text:time}),
  h('span',{cls:'hlu-dot '+(dotCls||(st.ok?'ok':''))}),grow);
 if(entry){
  var ed=h('button',{cls:'hlu-icon',text:'✎',title:'編輯',on:{click:function(){editEntry(entry);}}});
  ed.setAttribute('aria-label','編輯 '+title);
  var del=h('button',{cls:'hlu-icon del',text:'🗑',title:'刪除',on:{click:function(){deleteEntry(entry);}}});
  del.setAttribute('aria-label','刪除 '+title);
  row.appendChild(ed);row.appendChild(del);
  var swipeDel=h('button',{cls:'hlu-swipe-del',title:'刪除',on:{click:function(){deleteEntry(entry);}}});
  swipeDel.setAttribute('aria-label','刪除 '+title);
  swipeDel.innerHTML='<span class="hlu-trash" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9.5 7V4.8c0-.4.3-.8.8-.8h3.4c.5 0 .8.4.8.8V7"/><path d="M6.2 7l.9 12.2c.1 1 .8 1.8 1.8 1.8h6.2c1 0 1.7-.8 1.8-1.8L17.8 7"/><path d="M10 11v6M14 11v6"/></svg></span><span class="hlu-del-label">刪除</span>';
  var wrap=h('div',{cls:'hlu-rowwrap'},swipeDel,row);
  bindSwipe(row);return wrap;
 }
 return row;}
function bindSwipe(el){var x0=null;
 el.addEventListener('touchstart',function(e){x0=e.touches[0].clientX;},{passive:true});
 el.addEventListener('touchmove',function(e){if(x0===null)return;
  var dx=Math.min(0,Math.max(-76,e.touches[0].clientX-x0));
  el.style.transform='translateX('+dx+'px)';},{passive:true});
 el.addEventListener('touchend',function(){
  var m=(el.style.transform||'').match(/-?\d+/);var dx=m?+m[0]:0;
  el.style.transform=dx<-38?'translateX(-76px)':'';x0=null;});}
function patchEntry(e,body){return api('work_entries?id=eq.'+e.id,{method:'PATCH',prefer:'return=representation',body:body})
 .then(function(r){if(!r||r.length!==1)throw new Error('更新讀回不符，請先查回勿重送');return r[0];});}
function backgroundSync(msg){S.syncMsg=msg+'，同步 ECP 中…';renderSync();
 syncNow().then(function(m){S.syncMsg=m;return loadEntries();}).then(renderDynamic)
 .catch(function(err){S.syncMsg=msg+'；ECP 同步未完成：'+err.message;renderSync();});}
function toastUndo(text,onUndo){var old=document.querySelector('.hlu-toast');if(old)old.remove();
 var t=h('div',{cls:'hlu-toast'},h('span',{text:text}),
  h('button',{text:'復原',on:{click:function(){t.remove();onUndo();}}}));
 document.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.remove();},6000);}
function deleteEntry(e){if(S.busy)return;S.busy=true;
 patchEntry(e,{deleted_at:new Date().toISOString()})
 .then(function(){S.busy=false;return loadEntries();}).then(function(){renderDynamic();
  toastUndo('已刪除「'+e.title+'」',function(){
   patchEntry(e,{deleted_at:null}).then(function(){return loadEntries();})
   .then(function(){renderDynamic();backgroundSync('已復原');});});
  backgroundSync('已刪除');})
 .catch(function(err){S.busy=false;S.syncMsg='刪除失敗：'+err.message;renderSync();});}
function editEntry(e){
 var bg=h('div',{cls:'hlu-sheet-bg'});
 var title=h('input',{type:'text',value:e.title});
 var start=h('input',{type:'time',value:e.started_at?new Date(e.started_at).toLocaleTimeString('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}):'09:00'});
 var hours=h('input',{type:'number',value:e.hours});hours.step='0.5';hours.min='0.5';hours.max='24';
 var tsel=e.event_type==='LEAVE'?null:taskSelect(e.ecp_task_name_snapshot||'');
 if(tsel)tsel.setAttribute('aria-label','關聯 ECP 任務');
 if(tsel&&!S.ecpTasks.length)refreshTaskSelect(tsel,e.ecp_task_name_snapshot||'');
 function close(){bg.remove();}
 var save=h('button',{cls:'save',text:'儲存',on:{click:function(){
  var t=title.value.trim(),hh=parseFloat(hours.value);
  if(!t||!start.value||!(hh>0)){title.focus();return;}
  if(tsel&&!tsel.value){tsel.focus();return;}
  if(tsel)S.lastTask=tsel.value;
  var st=new Date(S.date+'T'+start.value+':00+08:00');
  save.disabled=true;
  var body={title:t,started_at:st.toISOString(),
   ended_at:new Date(st.getTime()+hh*36e5).toISOString(),hours:hh};
  if(tsel){body.ecp_task_name_snapshot=tsel.value;body.ecp_task_id=S.ecpTaskIds[tsel.value]||null;body.task_title_snapshot='';}
  patchEntry(e,body)
  .then(function(){close();return loadEntries();})
  .then(function(){renderDynamic();backgroundSync('已更新');})
  .catch(function(err){save.disabled=false;S.syncMsg='更新失敗：'+err.message;renderSync();});}}});
 /* 編輯工時維持截圖版面（2026-12-23 使用者）：第一排名稱、第二排開始時間＋小時、
    第三排關聯 ECP 任務下拉選擇；請假不用關聯 */
 var sheet=h('div',{cls:'hlu-sheet'},h('h3',{text:'編輯工時'}),
  h('label',{text:'名稱'}),title,
  h('div',{cls:'row2'},h('div',{},h('label',{text:'開始時間'}),start),
   h('div',{},h('label',{text:'小時'}),hours)));
 if(tsel){sheet.appendChild(h('label',{text:'關聯 ECP 任務'}));sheet.appendChild(tsel);}
 else sheet.appendChild(h('div',{cls:'hlu-cur-task',text:'請假不用關聯 ECP 任務',style:'margin-top:14px'}));
 sheet.appendChild(h('div',{cls:'btns'},
   h('button',{cls:'del',text:'刪除',on:{click:function(){close();deleteEntry(e);}}}),
   h('button',{text:'取消',on:{click:close}}),save));
 bg.appendChild(sheet);
 /* 點外側不跳開（2026-12-23 使用者）：只能按取消/填入/儲存關閉 */
 document.body.appendChild(bg);if(window.innerWidth>860)title.focus();}
function renderTl(){els.tl.innerHTML='';els.tl.appendChild(h('div',{cls:'hlu-tl-head'},h('h3',{text:'時間軸'}),actionsBar()));
 var scroll=h('div',{cls:'hlu-tl-scroll'});els.tl.appendChild(scroll);
 if(!S.entries.length)scroll.appendChild(h('p',{text:'這天還沒填，點建議卡或快速記一筆。',style:'opacity:.65;margin:0'}));
 S.entries.forEach(function(e){
  scroll.appendChild(tlRow(
   e.started_at?new Date(e.started_at).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}):'',
   e.title+(e.event_type==='LEAVE'?'（請假）':''),
   e.hours+' 小時',
   entryStatus(e),null,e));});
}
/* 填入後原「我的工時」未刷新前，先把新筆補進時間軸區塊，刷新後自動以正式列取代 */
function syncMainEntries(){var pg=logPage();var main=pg&&pg.querySelector('.hw-main');if(!main)return;
 main.querySelectorAll('h2,h3').forEach(function(x){if(x.textContent.trim()==='工作明細')x.textContent='時間軸 · 我的工時';});
 var head=main.querySelector(':scope > .hlu-tl-head');
 if(!head){head=h('div',{cls:'hlu-tl-head'},h('h3',{text:'時間軸'}),actionsBar());
   main.insertBefore(head,main.firstChild);}
 else renderActions();
 /* 桌機時間軸狀態：彩色圓點＋已同步ECP/待同步（照原型） */
 var punch=main.querySelector('.hlu-punch-row');if(punch)punch.remove();
 var seen={};
 main.querySelectorAll('.hw-entry').forEach(function(row){
   var b=row.querySelector('b');if(!b)return;var title=b.textContent.trim();
   var idx=seen[title]||0;seen[title]=idx+1;
   var e=S.entries.filter(function(x){return x.title===title;})[idx];
   var st=e?entryStatus(e):{ok:false,text:'待同步'};
   var dot=row.querySelector(':scope > .hlu-dot');
   if(!dot){dot=h('span',{cls:'hlu-dot'});row.insertBefore(dot,row.firstChild);}
   var dc='hlu-dot'+(st.ok?' ok':'');
   if(dot.className!==dc)dot.className=dc;
   var chip=row.querySelector(':scope > .hlu-st');
   if(!chip){chip=h('span',{cls:'hlu-st'});row.appendChild(chip);}
   var cc='hlu-st'+(st.ok?' ok':'');
   if(chip.className!==cc)chip.className=cc;
   if(chip.textContent!==st.text)chip.textContent=st.text;
 });
 main.querySelectorAll('.hlu-opt').forEach(function(e){e.remove();});
 var counts={};S.entries.forEach(function(e){counts[e.title]=(counts[e.title]||0)+1;});
 Object.keys(counts).forEach(function(title){
  var have=0;main.querySelectorAll('.hw-entry b').forEach(function(b){if(b.textContent.trim()===title)have++;});
  for(var i=have;i<counts[title];i++){var e=S.entries.filter(function(x){return x.title===title;})[i]||{};
   var row=tlRow(e.started_at?new Date(e.started_at).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}):'',
     title,(e.hours||'')+' 小時',entryStatus(e));row.classList.add('hlu-opt');main.appendChild(row);}});}
function renderSync(){if(!els.sync)return;els.sync.innerHTML='';
 var oldMsg=els.cal&&els.cal.querySelector('.hlu-sync-msg');if(oldMsg)oldMsg.remove();
 if(S.syncMsg&&els.cal){var hd=els.cal.querySelector('.hlu-cal-head');if(hd)hd.appendChild(h('div',{cls:'hlu-sync-msg',text:cleanSyncMsg(S.syncMsg)}));}
 els.sync.appendChild(h('button',{text:'立即同步',on:{click:function(){S.syncMsg='同步中…';renderSync();
  syncNow().then(function(m){S.syncMsg=m;renderSync();});}}}));}
function renderDynamic(){if(!els.cal||!els.cal.isConnected)return;renderCal();renderTl();renderSync();setupCards();syncMainEntries();renderActions();}
/* 工時建議卡＝管理工作模型已啟用項目，來源與顯示必須一致（2026-12-23 使用者：
   「工時建議卡的顯示來源是根據管理工作模型中的項目而來的，裡面有是否啟用的管控」
   「請勿自創。要接受管理」）。原 bundle 自行產生的知識庫卡一律藏起，
   只顯示 user_work_models is_active=true 的項目；沒啟用的不出現。 */
function modelHours(m){var mins=+m.default_duration_minutes||60;return Math.max(0.5,Math.round(mins/30)/2);}
/* 管理按鈕改名「管理建議卡」、移到「工時建議卡」標題右邊一顆（2026-12-23 使用者）。
   只搬原按鈕（點擊行為不變），已搬好就不再動 DOM，避免 MutationObserver 迴圈。 */
function arrangeAsideHead(aside){
 var title=null;
 aside.querySelectorAll('h2').forEach(function(x){if(!title&&x.textContent.trim()==='工時建議卡')title=x;});
 var btn=null;
 aside.querySelectorAll('button').forEach(function(b){
  if(btn||b.closest('.hlu-models')||b.closest('dialog'))return;
  if(/管理(我的工作模型|建議卡)/.test(b.textContent||''))btn=b;});
 if(!title||!btn)return;
 if(btn.textContent.trim()!=='管理建議卡')btn.textContent='管理建議卡';
 if(!btn.classList.contains('hlu-manage-btn'))btn.classList.add('hlu-manage-btn');
 var head=title.parentElement;
 if(head&&head.classList.contains('hlu-sug-head')&&btn.parentElement===head)return;
 if(!head||!head.classList.contains('hlu-sug-head')){
  head=h('div',{cls:'hlu-sug-head'});
  title.parentNode.insertBefore(head,title);
  head.appendChild(title);
 }
 head.appendChild(btn);
 /* 手機建議卡可收合、預設收起（使用者建議）：只建一次，之後不重設狀態，
    背景刷新/重抓模型不會自己展開擋住時間軸；桌機不收合。 */
 if(!aside.__hluSugToggle){
  aside.__hluSugToggle=true;
  if(window.innerWidth<=860)aside.classList.add('hlu-collapsed');
  var tg=h('button',{cls:'hlu-sug-toggle'});
  function paint(){var c=aside.classList.contains('hlu-collapsed');
   tg.textContent=c?'展開':'收合';tg.setAttribute('aria-expanded',c?'false':'true');}
  tg.addEventListener('click',function(){aside.classList.toggle('hlu-collapsed');paint();});
  paint();head.appendChild(tg);
 }
}
function renderModelCards(){
 var pg=logPage();if(!pg)return;
 var aside=pg.querySelector('.hw-aside');if(!aside)return;
 arrangeAsideHead(aside);
 /* 藏起原 bundle 自創卡（含內建請假/出差/知識庫），只留模型卡 */
 pg.querySelectorAll('.hw-suggestion:not(.hlu-model-card)').forEach(function(art){
  art.style.setProperty('display','none','important');});
 var box=aside.querySelector(':scope > .hlu-models');
 if(!box){
  box=h('div',{cls:'hlu-models hw-desktop-suggestions'});
  var anchor=aside.querySelector('.hw-desktop-suggestions,.hw-mobile-suggestions');
  if(anchor&&anchor.parentNode===aside)aside.insertBefore(box,anchor);
  else aside.appendChild(box);
  /* 搜尋框改篩模型卡 */
  var inp=aside.querySelector('input[type="search"],input[placeholder*="搜尋"]');
  if(inp&&!inp.__hluSearch){inp.__hluSearch=true;
   inp.addEventListener('input',function(){renderModelCards();});}
 }
 if(S.models===null){
  if(box.__hluKey!=='loading'){box.__hluKey='loading';
   box.innerHTML='';box.appendChild(h('p',{text:'載入工作模型中…',style:'opacity:.65;margin:0'}));}
  return;
 }
 var inp2=aside.querySelector('input[type="search"],input[placeholder*="搜尋"]');
 var q=inp2?inp2.value.trim():'';
 var list=S.models.filter(function(m){return !q||m.name.indexOf(q)>=0;});
 var key=list.map(function(m){return m.id+':'+m.name+':'+modelHours(m);}).join('|')+'#'+q;
 if(box.__hluKey===key)return;box.__hluKey=key;
 box.innerHTML='';
 if(!list.length){
  box.appendChild(h('p',{text:q?'沒有符合的工作模型項目。':'還沒有已啟用的工作模型項目，點「管理建議卡」啟用後就會出現在這裡。',style:'opacity:.65;margin:0;grid-column:1/-1'}));
  return;
 }
 list.forEach(function(m){
  var hrs=modelHours(m);
  var kind=/^請假|^休假/.test(m.name)?'leave':'work';
  /* 建議卡只留名稱（2026-12-24 使用者）：拿掉時間與＋，點整張卡加入，
     預設時數照模型帶入填入窗（不在卡上顯示）。 */
  var art=h('article',{cls:'hw-suggestion hlu-model-card',role:'button',tabindex:'0'},
   h('label',{},h('b',{text:m.name})));
  art.setAttribute('aria-label','加入 '+m.name);
  art.addEventListener('click',function(ev){
   ev.preventDefault();ev.stopPropagation();
   fill(m.name,hrs,kind);},true);
  art.addEventListener('keydown',function(ev){
   if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();fill(m.name,hrs,kind);}});
  box.appendChild(art);
 });
}
function setupCards(){
 renderModelCards();
 refreshModels();
}
function buildShell(page){
 style();page.classList.add('hlu-on');
 var shell=h('div',{id:'helm-log-uiux'});
 els.cal=h('section',{cls:'hlu-card hlu-cal'});
 els.tl=h('section',{cls:'hlu-card hlu-tl'});
 els.sync=h('div',{cls:'hlu-sync'});
 var qinp=h('input',{type:'text',placeholder:(window.innerWidth<=860?'例：與某某某會議中':'快速記一句… 例：與某某某會議中')});qinp.setAttribute('aria-label','快速記');
 function quick(){var v=qinp.value.trim();if(!v)return;
  var m=v.match(/^(\d{1,2}:\d{2})\s+(.+)$/);
  fill(m?m[2]:v,1,'work',m?m[1].padStart(5,'0'):null).then(function(){qinp.value='';});}
 qinp.addEventListener('keydown',function(e){if(e.key==='Enter')quick();});
 els.quick=h('section',{cls:'hlu-card hlu-quick'},qinp,h('button',{text:'記下',on:{click:quick}}));
 [els.cal,els.tl,els.sync,els.quick].forEach(function(e){shell.appendChild(e);});
 page.insertBefore(shell,page.firstChild);
 renderDynamic();
}
function setImp(el,prop,val){if(el.style.getPropertyValue(prop)!==val||el.style.getPropertyPriority(prop)!=='important')el.style.setProperty(prop,val,'important');}
function fitHeight(page){
 if(window.innerWidth<=860){page.style.height='';page.style.width='';page.style.margin='';page.querySelectorAll('.hlu-cal,.hw-aside,.hlu-quick,.hlu-tl').forEach(function(el){el.style.removeProperty('height');});return;}
 if(page.__hluFitting)return;page.__hluFitting=1;
 try{
 /* 留天留地：上下左右外邊距與三區塊間距全部統一 16px。
    不猜外層樣式：直接量三區塊外框實際位置（左界=左欄右緣、上界=頂欄下緣、
    右/下界=視窗邊），差多少補多少，祖先幾層 padding/margin 都修正到齊。 */
 var par=page.parentElement,cs=par?getComputedStyle(par):null;
 var pl=cs?parseFloat(cs.paddingLeft)||0:0,pr=cs?parseFloat(cs.paddingRight)||0:0,pt=cs?parseFloat(cs.paddingTop)||0:0;
 setImp(page,'padding','0px');setImp(page,'max-height','none');setImp(page,'min-height','0px');setImp(page,'box-sizing','border-box');
 if(!page.__hluFitInit){page.__hluFitInit=1;
  setImp(page,'width','auto');
  setImp(page,'margin-left',(16-pl)+'px');setImp(page,'margin-right',(16-pr)+'px');
  setImp(page,'margin-top',(16-pt)+'px');setImp(page,'margin-bottom','0px');}
 var leftBound=0,topBound=0;
 /* 不猜 class 名稱（正式站左欄外層是 div、內層 nav 較窄，猜 nav 會少算邊框寬）：
    直接掃外層元素形狀——貼左緣、高近滿版、寬 80~40% 視窗的是左欄，取最右緣；
    貼上緣、寬過半、高 16~120 的是頂欄，取最下緣。含日誌頁的祖先不算。 */
 document.querySelectorAll('body>*,body>*>*,body>*>*>*').forEach(function(el){
  if(el.contains(page))return;
  var r=el.getBoundingClientRect();
  if(r.left<=2&&r.height>=window.innerHeight*0.5&&r.width>=80&&r.width<=window.innerWidth*0.4&&r.right>leftBound)leftBound=r.right;
  if(r.top<=2&&r.width>=window.innerWidth*0.5&&r.height>=16&&r.height<=120&&r.bottom>topBound)topBound=r.bottom;});
 var tL=leftBound+16,tT=topBound+16,tR=window.innerWidth-16,tB=window.innerHeight-16;
 for(var i=0;i<3;i++){
  var r=page.getBoundingClientRect();
  var dx=tL-r.left,dy=tT-r.top,dw=(tR-tL)-r.width,dh=(tB-tT)-r.height;
  if(Math.abs(dx)<0.6&&Math.abs(dy)<0.6&&Math.abs(dw)<0.6&&Math.abs(dh)<0.6)break;
  var ml=parseFloat(page.style.marginLeft)||0,mt=parseFloat(page.style.marginTop)||0;
  setImp(page,'margin-left',Math.round((ml+dx)*10)/10+'px');
  setImp(page,'margin-top',Math.round((mt+dy)*10)/10+'px');
  setImp(page,'margin-right','0px');setImp(page,'margin-bottom','0px');
  setImp(page,'width','calc(100vw - '+(leftBound+32)+'px)');
  setImp(page,'height','calc(100dvh - '+(topBound+32)+'px)');
 }
 /* 三欄底直接校正到視窗底-16：正式站建議卡曾比日曆/快速記多出約10px
    （下方只剩5），只校正外框不夠；逐欄量底、差多少補多少。 */
 ['.hlu-cal','.hw-aside'].forEach(function(sel){var el=page.querySelector(sel);if(!el)return;
  setImp(el,'height','100%');setImp(el,'margin-top','0px');setImp(el,'margin-bottom','0px');});
 ['.hlu-tl','.hlu-quick'].forEach(function(sel){var el=page.querySelector(sel);if(!el)return;
  el.style.removeProperty('height');setImp(el,'margin-top','0px');setImp(el,'margin-bottom','0px');});
 }finally{page.__hluFitting=0;}
 /* 版面晚到變化（橫幅消失、左欄收合、字體載入）後再校正，避免間距跑掉 */
 if(!page.__hluFitTimers){page.__hluFitTimers=1;
  [120,400,1000,2500].forEach(function(ms){setTimeout(function(){if(page.isConnected)fitHeight(page);},ms);});
  setInterval(function(){if(page.isConnected&&isLogPage(page)&&!document.hidden)fitHeight(page);},800);
  if(window.ResizeObserver){var ro=new ResizeObserver(function(){fitHeight(page);});
   if(page.parentElement)ro.observe(page.parentElement);ro.observe(document.documentElement);
   var nav=document.querySelector('aside.tf-nav,.tf-nav,nav');if(nav)ro.observe(nav);}}
}
window.addEventListener('resize',function(){var p=document.querySelector('.hw-page.hlu-on');if(p)fitHeight(p);});
if(window.visualViewport)window.visualViewport.addEventListener('resize',function(){var p=document.querySelector('.hw-page.hlu-on');if(p)fitHeight(p);});
function mount(){
 convertModelDialogs();
 cleanupHijacked();
 var page=logPage();if(!page)return;
 if(!document.getElementById('helm-log-uiux')){
   var bd=bundleDate();if(bd)S.date=bd;
   buildShell(page);
   if(!S.loaded){S.loaded=true;loadEntries().then(renderDynamic);}
 }else{page.classList.add('hlu-on');setupCards();}
 fitHeight(page);
}
/* 工作模型預設時數用小時顯示、0.5 小時一單位（2026-12-23 使用者）。
   原程式存的是分鐘：原欄位藏起，旁邊放小時欄位，改了換算回分鐘
   並用原生 setter＋input/change 事件通知原程式，存檔邏輯不變。
   只作用在工作模型彈窗，不影響其他箱子。 */
function setNativeValue(inp,val){
 var d=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value');
 if(d&&d.set)d.set.call(inp,val);else inp.value=val;
 inp.dispatchEvent(new Event('input',{bubbles:true}));
 inp.dispatchEvent(new Event('change',{bubbles:true}));}
function minsToHours(mins){return Math.max(0.5,Math.round((+mins||60)/30)/2);}
function convertModelDialogs(){
 document.querySelectorAll('dialog').forEach(function(dlg){
  var t=dlg.textContent||'';
  if(t.indexOf('工作模型')<0&&t.indexOf('預設分鐘')<0)return;
  /* 列表「60分鐘」也改小時顯示 */
  var walker=document.createTreeWalker(dlg,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode())nodes.push(walker.currentNode);
  nodes.forEach(function(n){
   if(/\d+\s*分鐘/.test(n.nodeValue)&&!(n.parentElement&&n.parentElement.closest('label')))
    n.nodeValue=n.nodeValue.replace(/(\d+)\s*分鐘/g,function(m,v){return minsToHours(+v)+'小時';});});
  dlg.querySelectorAll('label').forEach(function(lab){
   var orig=lab.querySelector('input:not(.hlu-model-hours)');
   if(!orig)return;
   var isMins=/預設分鐘|預設小時/.test(lab.textContent||'');
   if(!isMins)return;
   /* 標籤改小時 */
   lab.childNodes.forEach(function(n){
    if(n.nodeType===3&&/預設(分鐘|小時)/.test(n.nodeValue))
     n.nodeValue=n.nodeValue.replace(/預設分鐘/,'預設小時');});
   var hrs=lab.querySelector('.hlu-model-hours');
   if(!hrs){
    hrs=document.createElement('input');
    hrs.type='number';hrs.className='hlu-model-hours';
    hrs.step='0.5';hrs.min='0.5';hrs.inputMode='decimal';
    hrs.setAttribute('aria-label','預設小時');
    if(orig.className)hrs.className+=' '+orig.className;
    orig.parentNode.insertBefore(hrs,orig.nextSibling);
    hrs.addEventListener('input',function(){
     var v=parseFloat(hrs.value);if(!(v>0))return;
     var mins=Math.round(v*2)*30;
     hrs.__hluMins=mins;setNativeValue(orig,String(mins));});
    hrs.addEventListener('change',function(){
     var v=parseFloat(hrs.value);
     if(!(v>0)){hrs.value=minsToHours(orig.value);return;}
     var snapped=Math.max(0.5,Math.round(v*2)/2);
     hrs.value=snapped;hrs.__hluMins=snapped*60;
     setNativeValue(orig,String(snapped*60));});
   }
   if(orig.style.display!=='none')orig.style.setProperty('display','none','important');
   /* 切換編輯不同模型時，原欄位值變了就同步小時欄（打字中不搶） */
   if(document.activeElement!==hrs&&hrs.__hluMins!==+orig.value){
    hrs.__hluMins=+orig.value;hrs.value=minsToHours(orig.value);}
  });
 });
}
/* 關閉模型管理後立刻重抓已啟用清單，啟用/停用馬上反映在建議卡 */
document.addEventListener('click',function(e){
 var b=e.target&&e.target.closest?e.target.closest('button'):null;
 if(b&&/關閉模型管理/.test(b.textContent||''))setTimeout(function(){refreshModels(true);},600);
},true);
var mo=new MutationObserver(function(){mount();});
mo.observe(document.documentElement,{childList:true,subtree:true});
mount();
setInterval(function(){if(logPage()&&!document.hidden)loadEntries().then(renderDynamic);},60000);
window.__helmLogUiux={S:S,selectDate:selectDate,fill:fill};
})();
