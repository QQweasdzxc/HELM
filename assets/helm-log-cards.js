/* 航行日誌 UI/UX 更替（2026-12-23 定案）：只換操作版面，沿用現有工時建議卡與其資料來源。
   不呼叫 ECP 活動學習、不新增第二套建議卡；日曆選日同步原頁日期，任務/建議卡關聯不變。
   順序：日曆(週/月+左右滑) → 已填進度 → 時間軸 → 現有建議卡 → ECP同步小條 → 快速記(手機最下/網頁跟時間軸)。
   網頁版照原型三塊一畫面：左日曆+進度+時間軸(原我的工時併入)+快速記，右同步小條在建議卡上、建議卡內部捲動，內容置中不拉滿。 */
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
function monday(ds){var d=new Date(ds+'T12:00:00Z');return addDays(ds,-((d.getUTCDay()+6)%7));}
var S={date:tpeToday(),view:'week',entries:[],monthEntries:[],punches:{},bindings:{},hoursPref:{},msg:'',busy:false,loaded:false,syncMsg:''};
var els={};
function prefGet(){return api('helm_ui_prefs?pref_key=eq.log-card-hours&select=value').then(function(j){return j&&j[0]?j[0].value:{};}).catch(function(){return{};});}
function prefSet(v){var s=session();return api('helm_ui_prefs',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:{user_id:s.u,pref_key:'log-card-hours',value:v,updated_at:new Date().toISOString()}}).then(prefGet).then(function(back){if(JSON.stringify(back)!==JSON.stringify(v))throw new Error('預設小時讀回不符');return back;});}
function loadEntries(){var s=session();if(!s)return Promise.resolve();var ym=S.date.slice(0,7);
 return Promise.all([
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+S.date+'&deleted_at=is.null&select=id,title,work_date,started_at,ended_at,hours,event_type,ecp_task_name_snapshot&order=started_at.asc'),
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=gte.'+ym+'-01&work_date=lte.'+ym+'-31&deleted_at=is.null&select=work_date,hours,event_type'),
  api('helm_ecp_punch_days?user_uuid=eq.'+s.u+'&work_date=gte.'+ym+'-01&work_date=lte.'+ym+'-31&select=work_date,morning_at').catch(function(){return[];}),
  api('helm_ecp_sync_bindings?user_uuid=eq.'+s.u+'&select=entry_id,status,synced_at').catch(function(){return[];})
 ]).then(function(r){S.entries=r[0]||[];S.monthEntries=r[1]||[];S.punches={};(r[2]||[]).forEach(function(x){if(x.morning_at)S.punches[x.work_date]=x.morning_at;});
  S.bindings={};(r[3]||[]).forEach(function(x){S.bindings[x.entry_id]=x;});});}
function totals(){var w=0,l=0;S.entries.forEach(function(e){if(e.event_type==='LEAVE')l+=+e.hours||0;else w+=+e.hours||0;});return{work:w,leave:l,total:Math.round((w+l)*10)/10};}
function insert(title,hours,kind,startTime){
 var s=session();var id=(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
 var start;
 if(startTime)start=new Date(S.date+'T'+startTime+':00+08:00');
 else{var last=null;S.entries.forEach(function(e){if(e.ended_at){var t=new Date(e.ended_at);if(!last||t>last)last=t;}});start=last||new Date(S.date+'T09:00:00+08:00');}
 var body={id:id,user_uuid:s.u,legacy_id:'helm:'+id,work_date:S.date,started_at:start.toISOString(),ended_at:new Date(start.getTime()+hours*36e5).toISOString(),hours:hours,title:title,event_type:kind==='leave'?'LEAVE':'WORK',status:'completed',source:'manual',ecp_task_name_snapshot:null};
 return api('work_entries',{method:'POST',prefer:'return=representation',body:body}).then(function(r){
  if(!r||r.length!==1||r[0].id!==id||r[0].title!==title)throw new Error('寫入讀回不符，請先查回勿重送');return r[0];});}
function syncNow(){return ecp({action:'sync'}).then(function(j){return j.message||'同步完成';}).catch(function(e){return '已填入航行日誌；ECP 同步未完成：'+e.message+'（背景會補同步）';});}
function afterFill(label,hours){return loadEntries().then(function(){renderDynamic();S.syncMsg='已填「'+label+'」'+hours+' 小時，同步 ECP 中…';renderSync();
 return syncNow().then(function(m){S.syncMsg=m;S.busy=false;return loadEntries().then(renderDynamic);});});}
function fill(title,hours,kind,startTime){
 if(S.busy)return Promise.resolve();S.busy=true;S.syncMsg='填入中…';renderSync();
 return insert(title,hours,kind,startTime).then(function(){return afterFill(title,hours);})
 .catch(function(e){S.syncMsg='填入失敗：'+e.message;S.busy=false;renderSync();});}
function firstCardName(){var a=document.querySelector('.hw-page .hw-suggestion b');return a?a.textContent.trim():'工時';}
function fillTo8(){var t=totals(),diff=Math.round((8-t.total)*2)/2;
 if(diff<=0){S.syncMsg='今天已填 '+t.total+' 小時，不用補。';renderSync();return;}
 fill(firstCardName(),diff,'work');}
function copyYesterday(){if(S.busy)return;var s=session(),y=addDays(S.date,-1);S.busy=true;S.syncMsg='複製昨日中…';renderSync();
 api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+y+'&deleted_at=is.null&select=title,hours,event_type&order=started_at.asc')
 .then(function(rows){if(!rows||!rows.length)throw new Error('昨日沒有工時可複製');
  var chain=Promise.resolve();rows.forEach(function(r){chain=chain.then(function(){return insert(r.title,+r.hours||1,r.event_type==='LEAVE'?'leave':'work');}).then(loadEntries);});
  return chain.then(function(){return rows.length;});})
 .then(function(n){S.busy=false;return afterFill('複製昨日 '+n+' 筆',totals().total);})
 .catch(function(e){S.syncMsg='複製失敗：'+e.message;S.busy=false;renderSync();});}
/* --- 同步原頁日期：日曆與任務/建議卡關聯不變 --- */
function bundleDate(){var m=(document.querySelector('.hw-page')||{textContent:''}).textContent.match(/20\d\d-\d\d-\d\d/);return m?m[0]:null;}
function clickBtn(scope,text){var bs=scope.querySelectorAll('button');for(var i=0;i<bs.length;i++){if(bs[i].textContent.trim()===text&&!bs[i].closest('#helm-log-uiux')){bs[i].click();return true;}}return false;}
function syncBundleDate(ds){
 var page=document.querySelector('.hw-page');if(!page)return;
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
'.hw-page.hlu-on{display:grid;width:100%;box-sizing:border-box;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);grid-template-areas:"cal sug" "prog sug" "tl sug" "quick sug";gap:14px;align-items:start}'
+'.hw-page.hlu-on>*{min-width:0}'
+'.hw-page.hlu-on>#helm-log-uiux,.hw-page.hlu-on>.hw-layout{display:contents}'
+'.hw-page.hlu-on .hw-calendar,.hw-page.hlu-on .hw-week,.hw-page.hlu-on .hw-summary,.hw-page.hlu-on .hw-date-controls,.hw-page.hlu-on .hw-heading{display:none !important}'
+'.hw-page.hlu-on .hw-aside{grid-area:sug;min-width:0}'
+'.hlu-cal{grid-area:cal}.hlu-prog{grid-area:prog}.hlu-tl{grid-area:tl}.hlu-quick{grid-area:quick}.hlu-sync{grid-area:sync}'
+'.hlu-card{border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);border-radius:20px;padding:14px;min-width:0}'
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
+'.hlu-dots{font-size:9px;letter-spacing:1px;color:#30d158}.on .hlu-dots{color:#fff}'
+'.hlu-bar{height:9px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden;margin-top:7px}'
+'.hlu-bar i{display:block;height:100%;background:linear-gradient(90deg,#30d158,#0a84ff);border-radius:99px;transition:width .4s}'
+'.hlu-tl-row{display:flex;gap:10px;padding:8px 0;border-top:1px solid color-mix(in srgb,currentColor 10%,transparent);font-size:14px}'
+'.hlu-tl-row time{opacity:.65;flex:0 0 46px}.hlu-tl-row b{flex:1;min-width:0;overflow-wrap:anywhere}'
+'.hlu-dot{flex:0 0 auto;width:10px;height:10px;border-radius:50%;margin-top:5px;background:#ff9f0a;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 8%,transparent)}'
+'.hlu-dot.ok{background:#30d158}.hlu-dot.blue{background:#0a84ff}'
+'.hlu-st{display:block;font-size:12px;font-weight:600;margin-top:2px;color:#ff9f0a}.hlu-st.ok{color:#30d158}'
+'.hlu-tl-sub{display:block;font-size:12px;opacity:.6;font-weight:400}'
+'.hw-page.hlu-on .hw-entry .hlu-dot{display:inline-block;margin:0 8px 0 2px;vertical-align:middle}'
+'.hw-page.hlu-on .hw-entry .hlu-st{display:inline-block;margin-left:8px}'
+'.hlu-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
+'.hlu-actions button,.hlu-sync button{border:0;border-radius:999px;padding:10px 16px;min-height:44px;font:inherit;font-weight:600;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hlu-actions button.alt{background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}'
+'.hlu-sync{display:flex;align-items:center;gap:10px;font-size:13px;padding:10px 14px}'
+'.hw-page.hlu-on .hw-aside{display:flex;flex-direction:column}'
+'.hw-page.hlu-on .hw-aside>.hlu-sync{position:sticky;top:0;z-index:6;margin-bottom:10px;background:color-mix(in srgb,currentColor 8%,transparent);backdrop-filter:blur(8px)}'
+'.hw-page.hlu-on .hw-main h3{margin:0 0 8px;font-size:16px}'
+'.hw-page.hlu-on .hw-entry{margin:6px 0}.hw-page.hlu-on .hw-entry>button{width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 12%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);color:inherit;font:inherit;cursor:pointer}'
+'.hlu-sync span{flex:1;min-width:0;overflow-wrap:anywhere}.hlu-sync button{padding:8px 14px;min-height:40px}'
+'.hlu-quick{display:flex;gap:8px;align-items:center}'
+'.hlu-quick input{flex:1;min-width:0;font:inherit;padding:12px;border-radius:14px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit}'
+'.hlu-quick button{border:0;border-radius:14px;padding:12px 18px;min-height:48px;font:inherit;font-weight:700;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hlu-step{position:relative;z-index:3;clear:both;display:flex;align-items:center;gap:3px;margin-top:6px;flex-wrap:nowrap;font-size:12px;white-space:nowrap}'
+'.hlu-step button{width:28px;height:36px;flex:0 0 28px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit;font-size:16px;cursor:pointer}'
+'.hlu-step input{width:34px;text-align:center;font:inherit;padding:6px 2px;border-radius:9px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit}'
+'.hw-page.hlu-on .hw-suggestion{min-width:0;overflow-wrap:anywhere;padding:10px !important}'
+'.hw-page.hlu-on .hw-suggestion b{display:block;line-height:1.3}'
+'.hw-page.hlu-on .hw-suggestion small{display:block;opacity:.65;margin:2px 0}'
+'.hw-page.hlu-on .hw-desktop-suggestions,.hw-page.hlu-on .hw-mobile-suggestions{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr)) !important;grid-auto-rows:auto !important;gap:8px}'
/* 建議卡照原型小卡：晶片小卡不爆版，標題小、副標灰、＋在右上、步進在底部 */
+'.hw-page.hlu-on .hw-aside h2{font-size:16px;margin:0 0 8px}'
+'.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;margin:8px 0}'
+'.hw-page.hlu-on .hw-suggestion{position:relative;display:flex;flex-direction:column;gap:6px;border-radius:16px;background:color-mix(in srgb,currentColor 6%,transparent)}'
+'.hw-page.hlu-on .hw-suggestion label{display:flex;gap:6px;align-items:flex-start;padding-right:34px;min-width:0}'
+'.hw-page.hlu-on .hw-suggestion label input{flex:0 0 auto;margin-top:2px}'
+'.hw-page.hlu-on .hw-suggestion b{font-size:14px;overflow-wrap:anywhere}'
+'.hw-page.hlu-on .hw-suggestion small{font-size:11px}'
+'.hw-page.hlu-on .hw-suggestion>button[aria-label^="加入"]{position:absolute;top:8px;right:8px;width:32px;height:32px;min-height:32px;border-radius:10px;font-size:17px;line-height:1;cursor:pointer}'
+'.hw-page.hlu-on .hlu-step{margin-top:auto;justify-content:space-between}'
+'.hw-page.hlu-on .hw-suggestion{height:auto !important;overflow:visible !important}'
/* 網頁版照原型：一畫面看完不上下滑整頁，內容置中不拉滿；
   左：日曆→進度→時間軸(原「我的工時」併入，編輯功能保留)→快速記；右：同步小條在建議卡上面，建議卡內部捲動 */
+'@media(min-width:861px){'
+'.hw-page.hlu-on{max-width:1180px;margin:0 auto;height:calc(100dvh - 140px);min-height:540px;'
+'grid-template-columns:minmax(0,1fr) 470px;grid-template-rows:auto auto minmax(0,1fr) auto;'
+'grid-template-areas:"cal sug" "prog sug" "tl sug" "quick sug";gap:12px;align-items:stretch}'
+'.hw-page.hlu-on .hlu-tl{display:none}'
+'.hw-page.hlu-on .hw-main{grid-area:tl;min-height:0;overflow-y:auto;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent);border-radius:20px;padding:12px 14px}'
+'.hw-page.hlu-on .hw-main .hw-dayhead{display:none}'
+'.hw-page.hlu-on .hw-aside{grid-area:sug;min-height:0;overflow-y:auto;padding-right:2px}'
+'.hlu-cal{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 14px}'
+'.hlu-cal h3{flex:1;margin:0;font-size:17px}'
+'.hlu-cal .hlu-week,.hlu-cal .hlu-month{flex:0 0 100%;margin-top:2px}'
+'.hlu-day{min-height:56px;padding:4px 0}.hlu-day .a{height:13px}.hlu-dots{line-height:1}.hlu-mday{min-height:40px;padding:4px 0}'
+'.hlu-prog{padding:10px 14px}.hlu-prog .hlu-actions{margin-top:8px}.hlu-prog .hlu-actions button{min-height:40px;padding:8px 14px}'
+'.hlu-quick{padding:10px 12px}.hlu-quick input{padding:10px 12px}.hlu-quick button{min-height:44px}'
+'.hlu-sync{padding:8px 12px}.hlu-sync button{min-height:38px}'
+'}'
+'@media(max-width:860px){.hw-page.hlu-on{grid-template-columns:minmax(0,1fr);grid-template-areas:"cal" "prog" "tl" "sug" "quick";gap:10px}.hlu-card{padding:12px}.hlu-actions{flex-wrap:nowrap}.hlu-actions button{flex:1;padding:10px 6px;font-size:14px;white-space:nowrap}.hlu-sync{flex-wrap:nowrap}.hw-page.hlu-on .hw-aside>.hlu-sync{order:99;position:static;margin:10px 0 0}.hlu-sync button{flex:0 0 auto;padding:8px 10px}.hw-page.hlu-on .hw-suggestion{padding:8px !important}.hlu-step button{width:22px;flex-basis:22px;height:34px}.hlu-step input{width:28px;padding:5px 0}.hlu-step{font-size:10px;gap:2px}.hw-page.hlu-on .hw-desktop-suggestions,.hw-page.hlu-on .hw-mobile-suggestions{grid-template-columns:repeat(2,minmax(0,1fr)) !important}}';
 document.head.appendChild(st);}
function dotsFor(ds){var n=0,hrs=0;S.monthEntries.forEach(function(e){if(e.work_date===ds){n++;hrs+=+e.hrs||+e.hours||0;}});return{n:n,hrs:hrs};}
function renderCal(){
 var c=els.cal;c.innerHTML='';
 var seg=h('div',{cls:'hlu-seg'},
  h('button',{text:'週',cls:S.view==='week'?'on':'',on:{click:function(){S.view='week';renderCal();}}}),
  h('button',{text:'月',cls:S.view==='month'?'on':'',on:{click:function(){S.view='month';renderCal();}}}),
  h('button',{text:'回到今天',on:{click:function(){selectDate(tpeToday());}}}));
 c.appendChild(h('h3',{text:'航行日誌 · '+S.date}));c.appendChild(seg);
 var grid=h('div',{cls:S.view==='week'?'hlu-week':'hlu-month'});
 var tx=null;
 grid.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;},{passive:true});
 grid.addEventListener('touchend',function(e){if(tx==null)return;var dx=e.changedTouches[0].clientX-tx;tx=null;
   if(Math.abs(dx)<45)return; /* 左往右滑=上一週，右往左滑=下一週 */
   selectDate(addDays(S.date,dx>0?-7:7));},{passive:true});
 if(S.view==='week'){var mon=monday(S.date);
  ['一','二','三','四','五','六','日'].forEach(function(w,i){var ds=addDays(mon,i),d=dotsFor(ds);
   grid.appendChild(h('button',{cls:'hlu-day'+(ds===S.date?' on':''),on:{click:function(){selectDate(ds);}}},
    h('small',{text:'週'+w}),h('b',{text:String(+ds.slice(8))}),
    h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    h('span',{cls:'hlu-dots',text:d.n?'●'.repeat(Math.min(4,d.n)):''})));});
 }else{var ym=S.date.slice(0,7),start=monday(ym+'-01');
  ['一','二','三','四','五','六','日'].forEach(function(w){grid.appendChild(h('div',{text:w,style:'text-align:center;opacity:.6;font-size:12px'}));});
  for(var i=0;i<42;i++){(function(ds){var d=dotsFor(ds);
   grid.appendChild(h('button',{cls:'hlu-mday'+(ds===S.date?' on':'')+(ds.slice(0,7)!==ym?' dim':''),on:{click:function(){selectDate(ds);}}},
    h('b',{text:String(+ds.slice(8))}),h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    h('span',{cls:'hlu-dots',text:d.hrs?('●'.repeat(Math.min(4,Math.ceil(d.hrs/2)))+' '+d.hrs+'h'):''})));})(addDays(start,i));}
 }
 c.appendChild(grid);
}
function renderProg(){var t=totals();els.prog.innerHTML='';
 els.prog.appendChild(h('b',{text:'已填 '+t.total+' / 8 小時'+(t.leave?'（工時 '+t.work+'＋請假 '+t.leave+'）':'')+(t.total<8?'，還差 '+(Math.round((8-t.total)*10)/10)+' 小時':'，滿了 ✓')}));
 var bar=h('div',{cls:'hlu-bar'}),f=h('i');f.style.width=Math.min(100,t.total/8*100)+'%';bar.appendChild(f);els.prog.appendChild(bar);
 els.prog.appendChild(h('div',{cls:'hlu-actions'},
  h('button',{text:'一鍵補滿 8 小時',on:{click:fillTo8}}),
  h('button',{cls:'alt',text:'複製昨日整天',on:{click:copyYesterday}})));
}
function entryStatus(e){var b=e&&S.bindings[e.id];return b&&b.status==='synced'?{ok:true,text:'已同步 ECP'}:{ok:false,text:'待同步'};}
function tlRow(time,title,sub,st,dotCls){
 return h('div',{cls:'hlu-tl-row'},h('time',{text:time}),
  h('span',{cls:'hlu-dot '+(dotCls||(st.ok?'ok':''))}),
  h('b',{},title,sub?h('span',{cls:'hlu-tl-sub',text:sub}):null,
   h('span',{cls:'hlu-st'+(st.ok?' ok':''),text:st.text})));}
function renderTl(){els.tl.innerHTML='';els.tl.appendChild(h('h3',{text:'時間軸'}));
 if(S.punches[S.date])els.tl.appendChild(tlRow(S.punches[S.date],'上班打卡 ⚓','ECP 自動查到',{ok:true,text:'已同步 ECP'}));
 if(!S.entries.length&&!S.punches[S.date])els.tl.appendChild(h('p',{text:'這天還沒填，點建議卡或快速記一筆。',style:'opacity:.65;margin:0'}));
 S.entries.forEach(function(e){
  els.tl.appendChild(tlRow(
   e.started_at?new Date(e.started_at).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}):'',
   e.title+(e.event_type==='LEAVE'?'（請假）':''),
   (e.ecp_task_name_snapshot?e.ecp_task_name_snapshot+' · ':'')+e.hours+' 小時',
   entryStatus(e),e.event_type==='LEAVE'?'blue':null));});
}
/* 填入後原「我的工時」未刷新前，先把新筆補進時間軸區塊，刷新後自動以正式列取代 */
function syncMainEntries(){var main=document.querySelector('.hw-page .hw-main');if(!main)return;
 /* 桌機時間軸狀態：彩色圓點＋已同步ECP/待同步（照原型） */
 var punch=main.querySelector('.hlu-punch-row');
 if(S.punches[S.date]){
   if(!punch){punch=tlRow(S.punches[S.date],'上班打卡 ⚓','ECP 自動查到',{ok:true,text:'已同步 ECP'});
     punch.classList.add('hlu-punch-row');
     var anchor=main.querySelector('.hw-entry,.hlu-opt');main.insertBefore(punch,anchor||null);}
 }else if(punch)punch.remove();
 var seen={};
 main.querySelectorAll('.hw-entry').forEach(function(row){
   var b=row.querySelector('b');if(!b)return;var title=b.textContent.trim();
   var idx=seen[title]||0;seen[title]=idx+1;
   var e=S.entries.filter(function(x){return x.title===title;})[idx];
   var st=e?entryStatus(e):{ok:false,text:'待同步'};
   var dot=row.querySelector(':scope > .hlu-dot');
   if(!dot){dot=h('span',{cls:'hlu-dot'});row.insertBefore(dot,row.firstChild);}
   var dc='hlu-dot'+(e&&e.event_type==='LEAVE'?' blue':st.ok?' ok':'');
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
 els.sync.appendChild(h('span',{text:'ECP 同步'+(S.punches[S.date]?' · ⚓ 已打卡':'')+(S.syncMsg?' · '+S.syncMsg:'')}));
 els.sync.appendChild(h('button',{text:'立即同步',on:{click:function(){S.syncMsg='同步中…';renderSync();
  syncNow().then(function(m){S.syncMsg=m;renderSync();});}}}));}
function renderDynamic(){if(!els.cal)return;renderCal();renderProg();renderTl();renderSync();injectSteppers();syncMainEntries();}
/* 現有建議卡：每卡預設小時可調（存帳號偏好）；改過的卡點＋用新時數填，未改照原卡行為 */
function cardInfo(art){var b=art.querySelector('b'),sm=art.querySelector('small');if(!b)return null;
 var name=b.textContent.trim();var m=sm?sm.textContent.match(/([\d.]+)h/):null;
 return{name:name,def:m?+m[1]:1};}
function injectSteppers(){
 document.querySelectorAll('.hw-page .hw-suggestion').forEach(function(art){
  if(art.querySelector('.hlu-step'))return;var info=cardInfo(art);if(!info)return;
  var cur=(typeof S.hoursPref[info.name]==='number')?S.hoursPref[info.name]:info.def;
  var inp=h('input',{type:'number',value:cur,min:0.5,max:24,step:0.5});inp.setAttribute('aria-label',info.name+' 預設小時');
  function save(v){v=Math.min(24,Math.max(0.5,Math.round(v*2)/2));inp.value=v;
   var next=Object.assign({},S.hoursPref);next[info.name]=v;
   prefSet(next).then(function(back){S.hoursPref=back;S.syncMsg='「'+info.name+'」預設 '+v+' 小時（已存）';renderSync();})
   .catch(function(e){S.syncMsg='預設儲存失敗：'+e.message;renderSync();});}
  var step=h('div',{cls:'hlu-step'},
   h('button',{text:'−','aria-label':'減少預設小時',on:{click:function(ev){ev.stopPropagation();save((+inp.value||cur)-0.5);}}}),
   inp,h('span',{text:'小時'}),
   h('button',{text:'＋','aria-label':'增加預設小時',on:{click:function(ev){ev.stopPropagation();save((+inp.value||cur)+0.5);}}}));
  inp.addEventListener('click',function(ev){ev.stopPropagation();});
  inp.addEventListener('change',function(){save(+inp.value||cur);});
  art.appendChild(step);
  var add=art.querySelector('button[aria-label^="加入"]');
  if(add&&!add.__hlu){add.__hlu=true;add.addEventListener('click',function(ev){
   var pref=S.hoursPref[info.name];
   if(typeof pref==='number'&&pref!==info.def){ev.preventDefault();ev.stopPropagation();
    fill(info.name,pref,info.name==='請假'?'leave':'work');}},true);}
 });
}
function buildShell(page){
 style();page.classList.add('hlu-on');
 var shell=h('div',{id:'helm-log-uiux'});
 els.cal=h('section',{cls:'hlu-card hlu-cal'});
 els.prog=h('section',{cls:'hlu-card hlu-prog'});
 els.tl=h('section',{cls:'hlu-card hlu-tl'});
 els.sync=h('section',{cls:'hlu-card hlu-sync'});
 var qinp=h('input',{type:'text',placeholder:'快速記一句… 例：15:00 跟仕凱哥對扣款'});qinp.setAttribute('aria-label','快速記');
 function quick(){var v=qinp.value.trim();if(!v)return;
  var m=v.match(/^(\d{1,2}:\d{2})\s+(.+)$/);
  fill(m?m[2]:v,1,'work',m?m[1].padStart(5,'0'):null).then(function(){qinp.value='';});}
 qinp.addEventListener('keydown',function(e){if(e.key==='Enter')quick();});
 els.quick=h('section',{cls:'hlu-card hlu-quick'},qinp,h('button',{text:'記下',on:{click:quick}}));
 [els.cal,els.prog,els.tl,els.sync,els.quick].forEach(function(e){shell.appendChild(e);});
 page.insertBefore(shell,page.firstChild);
 renderDynamic();
}
function mount(){
 var page=document.querySelector('.hw-page');if(!page)return;
 var aside=page.querySelector('.hw-aside');
 if(aside&&els.sync&&els.sync.parentNode!==aside){aside.insertBefore(els.sync,aside.firstChild);var bg=getComputedStyle(aside).backgroundColor;if(!bg||bg==='transparent'||bg==='rgba(0, 0, 0, 0)')bg=getComputedStyle(document.body).backgroundColor;if(bg&&bg!=='transparent'&&bg!=='rgba(0, 0, 0, 0)')els.sync.style.background=bg;}
 if(!document.getElementById('helm-log-uiux')){
   var bd=bundleDate();if(bd)S.date=bd;
   buildShell(page);
   if(!S.loaded){S.loaded=true;prefGet().then(function(v){S.hoursPref=v||{};return loadEntries();}).then(renderDynamic);}
 }else{page.classList.add('hlu-on');injectSteppers();}
}
var mo=new MutationObserver(function(){mount();});
mo.observe(document.documentElement,{childList:true,subtree:true});
mount();
setInterval(function(){if(document.querySelector('.hw-page')&&!document.hidden)loadEntries().then(renderDynamic);},60000);
window.__helmLogUiux={S:S,selectDate:selectDate,fill:fill};
})();
