/* 航行日誌（2026-12-24 整盒融合；2026-12-25 融合第5批改吃 helm-core token、監看登記註冊表，行為不變；原定案 2026-12-23）：只換操作版面，沿用現有工時建議卡與其資料來源。
   不呼叫 ECP 活動學習、不新增第二套建議卡；日曆選日同步原頁日期，任務/建議卡關聯不變。
   網頁版一畫面看全部不上下滑：左月曆展開(週日起始、只留小錨+工時字)、中時間軸(Apple方向每筆右邊直接編輯/刪除不用展開、手機左滑刪除、同步背景、彩點+已同步/待同步、有關聯任務標示任務名稱，
   右邊放複製昨日/一鍵補滿/還差x小時)+快速記、右原型小卡建議三欄，三區塊平衡等高，無工時摘要。
   建議卡照原型名稱＋說明、點整張加入；智慧預填照本人歷史先預覽確認。手機單欄：日曆→時間軸→建議→同步→快速記。 */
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
function fmtTime(v){if(!v)return '';var m=String(v).match(/^(\d{1,2}):(\d{2})/);if(m)return ('0'+m[1]).slice(-2)+':'+m[2];var d=new Date(v);return isNaN(d)?'':d.toLocaleTimeString('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false});}
/* 工時規則（諸葛定案，2026-12-24 使用者確認照此填入）：
   每日 09:00–18:00、午休 12:00–13:00、每日 8 小時、0.5 小時一單位；
   午休被工作占用就順延 1 小時（09–13 會議→下一筆 14:00；09–15→下一筆 16:00），
   當日滿 8 小時午休取消（出差 8 小時不用午休）；時間不重疊；
   單筆不超過 8 小時、同日不超過 12 小時，加班可填不擋（超過 18:00 可填）。 */
function hmMins(t){var m=String(t||'').match(/^(\d{1,2}):(\d{2})/);return m?(+m[1])*60+(+m[2]):null;}
function minsHm(v){v=((Math.round(v)%1440)+1440)%1440;return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');}
function entryIvs(entries){return (entries||[]).filter(function(e){return e.started_at&&e.ended_at;}).map(function(e){
 return{id:e.id,title:e.title||'',s:hmMins(fmtTime(e.started_at)),e:hmMins(fmtTime(e.ended_at)),h:+e.hours||0};})
 .filter(function(x){return x.s!=null&&x.e!=null;}).sort(function(a,b){return a.s-b.s;});}
function lunchTaken(ivs){
 if(!ivs.length)return false;
 if(ivs[0].s>=780)return true; /* 下午才開始，午休已過 */
 for(var i=1;i<ivs.length;i++){var gs=ivs[i-1].e,ge=ivs[i].s;
  if(ge-gs>=60&&gs>=660&&ge>720)return true;} /* 有 1 小時空檔跨午休時段＝午休已休 */
 return false;}
function nextStartMins(entries){
 var ivs=entryIvs(entries);if(!ivs.length)return 540; /* 09:00 */
 var total=ivs.reduce(function(t,x){return t+x.h;},0);
 var last=Math.max.apply(null,ivs.map(function(x){return x.e;}));
 if(total>=8)return last; /* 滿 8 小時午休取消 */
 if(last<720)return last;
 if(last===720)return 780; /* 12:00 結束→午休 12–13→下一筆 13:00 */
 if(lunchTaken(ivs))return last;
 return last+60;} /* 午休被占用，順延 1 小時 */
function nextStart(){return minsHm(nextStartMins(S.entries));}
function validateSlot(entries,startTime,hours,excludeId){
 var hh=+hours;
 if(!(hh>=0.5))return '小時至少 0.5 小時';
 if(Math.round(hh*2)!==hh*2)return '小時以 0.5 小時為一單位';
 if(hh>8)return '單筆最多 8 小時';
 var s=hmMins(startTime);if(s==null)return '請填開始時間';
 var ivs=entryIvs(entries).filter(function(x){return x.id!==excludeId;});
 var total=ivs.reduce(function(t,x){return t+x.h;},0);
 if(total+hh>12)return '同一天最多 12 小時（目前已填 '+total+' 小時）';
 var end=s+hh*60;
 for(var i=0;i<ivs.length;i++){if(s<ivs[i].e&&ivs[i].s<end)
  return '這段時間跟「'+ivs[i].title+'」（'+minsHm(ivs[i].s)+'–'+minsHm(ivs[i].e)+'）重疊，換個開始時間';}
 return '';}
window.__helmLogRules={nextStartMins:nextStartMins,validateSlot:validateSlot,minsHm:minsHm};
var S={date:tpeToday(),view:(window.innerWidth>860?'month':'week'),entries:[],monthEntries:[],history:[],historyAt:0,historyLoading:false,punches:{},bindings:{},gBindings:{},ecpKnown:false,gKnown:false,tasks:[],ecpTasks:[],ecpTaskIds:{},defaultTask:'',lastTask:'',msg:'',busy:false,loaded:false,syncMsg:'',models:null,modelsAt:0,modelsLoading:false};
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
  /* 同步狀態來源（2026-12-24 對齊後端）：ECP=helm_ecp_sync_bindings.status='synced'（helm-ecp-sync 寫入），
     Google=worklog_google_bindings 有綁定列（worklog-google-sync 寫入，無 status 欄）。
     兩表原 RLS 無本人唯讀政策，前端永遠讀到空清單→全橘；政策見 migration 20261224_log_sync_bindings_read。
     讀不到回 null=未知，不可當 0 筆待同步。 */
  api('helm_ecp_sync_bindings?user_uuid=eq.'+s.u+'&select=entry_id,status').catch(function(){return null;}),
  api('worklog_google_bindings?user_uuid=eq.'+s.u+'&select=entry_id').catch(function(){return null;}),
  /* 關聯的是 ECP 任務（user_ecp_tasks），不是任務卡片 user_tasks/WLTK（2026-12-23 使用者） */
  api('user_ecp_tasks?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name&order=sort_order.asc,name.asc').catch(function(){return[];}),
  api('user_work_profiles?user_uuid=eq.'+s.u+'&select=default_task').catch(function(){return[];}),
  /* 工時建議卡來源＝管理工作模型已啟用項目（2026-12-23 使用者：請勿自創、要接受管理；
     之後 ECP 歷史也要先入管理、啟用才顯示）。只抓 is_active=true。 */
  api('user_work_models?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name,description,category,aliases,default_duration_minutes,sort_order&order=sort_order.asc,name.asc').catch(function(){return null;})
 ]).then(function(r){S.entries=r[0]||[];S.monthEntries=r[1]||[];S.punches={};(r[2]||[]).forEach(function(x){if(x.morning_at)S.punches[x.work_date]=x.morning_at;});
  S.ecpKnown=!!r[3];S.bindings={};(r[3]||[]).forEach(function(x){S.bindings[x.entry_id]=x;});
  S.gKnown=!!r[4];S.gBindings={};(r[4]||[]).forEach(function(x){S.gBindings[x.entry_id]=x;});S.ecpTasks=(r[5]||[]).map(function(x){return x.name;}).filter(Boolean);S.ecpTaskIds={};(r[5]||[]).forEach(function(x){if(x.name&&x.id)S.ecpTaskIds[x.name]=x.id;});S.defaultTask=(r[6]&&r[6][0]&&r[6][0].default_task)||'';
  if(r[7]){S.models=r[7].filter(function(x){return x&&x.name;});S.modelsAt=Date.now();}});}
/* 建議卡說明＋智慧預填的歷史來源（2026-12-24 使用者：照原型加入說明、智慧預填保留驗證後加入）：
   只讀本人過去工時，依工作模型名稱/別名對應（名稱或「名稱-明細」），不自創卡、不假做。
   回測（本人 2026-11~12）：近90天＋同星期加權的前幾名，多數工作日有命中，才開放預填；
   預填先給預覽、使用者確認才寫入。 */
function loadHistory(){
 if(S.historyLoading||Date.now()-S.historyAt<600000)return Promise.resolve();
 var s=session();if(!s)return Promise.resolve();S.historyLoading=true;
 var from=addDays(tpeToday(),-400);
 return api('work_entries?user_uuid=eq.'+s.u+'&work_date=gte.'+from+'&work_date=lte.'+tpeToday()+'&deleted_at=is.null&select=title,work_date,started_at,ended_at,hours,event_type&order=work_date.asc&limit=2000')
 .then(function(r){S.history=r||[];S.historyAt=Date.now();renderModelCards();})
 .catch(function(){}).then(function(){S.historyLoading=false;});}
function modelKeys(m){return [m.name].concat(m.aliases||[]).filter(Boolean);}
function matchModel(title,models){
 var best=null,bestLen=-1;
 (models||[]).forEach(function(m){modelKeys(m).forEach(function(k){
  if((title===k||title.indexOf(k+'-')===0||title.indexOf(k+'－')===0)&&k.length>bestLen){best=m;bestLen=k.length;}});});
 return best;}
function median(a){if(!a.length)return 0;var b=a.slice().sort(function(x,y){return x-y;});var m=Math.floor(b.length/2);
 return b.length%2?b[m]:(b[m-1]+b[m])/2;}
function modelStats(m){
 var rows=S.history.filter(function(e){return e.work_date<S.date&&matchModel(e.title||'',[m])===m;});
 if(!rows.length)return{count:0};
 var hrs=rows.map(function(e){return +e.hours||0;}).filter(function(x){return x>0;});
 var starts={};rows.forEach(function(e){var t=fmtTime(e.started_at);if(t){var hh=t.slice(0,2)+':00';starts[hh]=(starts[hh]||0)+1;}});
 var usual=Object.keys(starts).sort(function(a,b){return starts[b]-starts[a];})[0]||'';
 var recent=rows.filter(function(e){return e.work_date>=addDays(S.date,-90);}).length;
 return{count:rows.length,recent:recent,median:Math.max(0.5,Math.round(median(hrs)*2)/2),usual:usual};}
function cleanDesc(m){
 var d=String(m.description||'').trim();
 var cover=d.match(/可涵蓋\s*([^；;。]+)/);
 if(cover)return cover[1].trim();
 d=d.replace(/^「[^」]+」/,'').split(/[；;。]/)[0].trim();
 if(d&&d!==m.name)return d.length>18?d.slice(0,18)+'…':d;
 return String(m.category||'').trim();}
function cardSub(m){
 var st=modelStats(m),parts=[];
 var desc=cleanDesc(m);if(desc)parts.push(desc);
 parts.push(modelHours(m)+' 小時');
 if(st.count>=3&&st.usual)parts.push('通常 '+st.usual);
 else if(st.recent>=3)parts.push('常填');
 return parts.join(' · ');}
/* 智慧預填：近90天常填＋同星期加權＋去年同月加權，只挑已啟用模型，
   排除請假/出差與今天已填的；先預覽確認才寫入，歷史不夠不假做。 */
function smartProposals(){
 var remain=Math.round((8-totals().total)*2)/2;
 if(remain<0.5)return{error:'今天已填 '+totals().total+' 小時，不用預填。'};
 var models=(S.models||[]).filter(function(m){return !/^(請假|休假|出差)/.test(m.name);});
 var todayTitles=S.entries.map(function(e){return e.title;});
 var dow=new Date(S.date+'T12:00:00Z').getUTCDay();
 var scored=models.map(function(m){
  var score=0,count=0,hrs=[];
  S.history.forEach(function(e){
   if(e.work_date>=S.date||e.event_type==='LEAVE')return;
   if(matchModel(e.title||'',[m])!==m)return;
   var age=Math.round((new Date(S.date+'T12:00:00Z')-new Date(e.work_date+'T12:00:00Z'))/864e5);
   var w=0;if(age<=90)w+=1;
   if(age<=180&&new Date(e.work_date+'T12:00:00Z').getUTCDay()===dow)w+=2;
   if(e.work_date.slice(5,7)===S.date.slice(5,7)&&+e.work_date.slice(0,4)===+S.date.slice(0,4)-1)w+=3;
   if(w){score+=w;count++;hrs.push(+e.hours||0);}});
  return{m:m,score:score,count:count,median:Math.max(0.5,Math.round(median(hrs)*2)/2)};})
 .filter(function(x){return x.score>0&&x.count>=2&&todayTitles.indexOf(x.m.name)<0;})
 .sort(function(a,b){return b.score-a.score;});
 var matched=S.history.filter(function(e){return e.work_date<S.date&&matchModel(e.title||'',models);}).length;
 if(matched<10||!scored.length)return{error:'過去工時還不夠我學，先填幾天，之後再用智慧預填。'};
 var picks=[],sum=0;
 scored.slice(0,4).forEach(function(x){
  if(sum>=remain)return;
  var hh=Math.min(x.median,remain-sum);hh=Math.round(hh*2)/2;
  if(hh>=0.5){picks.push({name:x.m.name,hours:hh,count:x.count});sum+=hh;}});
 if(picks.length&&sum<remain){var extra=Math.round((remain-sum)*2)/2;
  picks[0].hours=Math.min(8,picks[0].hours+extra);sum+=extra;}
 /* 依工時規則排時間：接上一筆、午休順延、不重疊 */
 var sim=S.entries.slice();
 picks.forEach(function(pk){
  pk.start=minsHm(nextStartMins(sim));
  sim.push({id:'smart-'+pk.name,title:pk.name,started_at:S.date+'T'+pk.start+':00+08:00',
   ended_at:new Date(new Date(S.date+'T'+pk.start+':00+08:00').getTime()+pk.hours*36e5).toISOString(),hours:pk.hours});});
 return{picks:picks,remain:remain};}
function smartFill(){
 if(S.busy)return;
 loadHistory().then(function(){
  var r=smartProposals();
  if(r.error){S.syncMsg=r.error;renderSync();return;}
  if(document.querySelector('.hlu-sheet-bg'))return;
  var bg=h('div',{cls:'hlu-sheet-bg'});
  var sheet=h('div',{cls:'hlu-sheet'},h('h3',{text:'智慧預填 · 先確認再填入'}),
   h('div',{cls:'hlu-smart-note',text:'照你近 90 天常填＋同星期習慣排的，你只要確認；不對就取消，改用建議卡。'}));
  r.picks.forEach(function(pk){
   sheet.appendChild(h('div',{cls:'hlu-smart-row'},
    h('time',{text:pk.start}),h('b',{text:pk.name}),
    h('span',{text:pk.hours+' 小時'})));});
  var btns=h('div',{cls:'btns'},
   h('button',{text:'取消',on:{click:function(){bg.remove();}}}),
   h('button',{cls:'save',text:'填入這 '+r.picks.length+' 筆',on:{click:function(){
    bg.remove();if(S.busy)return;S.busy=true;S.syncMsg='智慧預填填入中…';renderSync();
    var chain=Promise.resolve();
    r.picks.forEach(function(pk){chain=chain.then(function(){
     return insert(pk.name,pk.hours,'work',pk.start,{name:defaultEcpTask()});}).then(loadEntries);});
    chain.then(function(){S.busy=false;return afterFill('智慧預填 '+r.picks.length+' 筆',totals().total);})
    .catch(function(e){S.busy=false;S.syncMsg='智慧預填失敗：'+e.message;renderSync();});}}}));
  sheet.appendChild(btns);bg.appendChild(sheet);document.body.appendChild(bg);});}
window.__helmSmart={proposals:smartProposals,cardSub:cardSub};
/* 管理模型啟用/停用後要即時反映：節流重抓已啟用清單（正式資料，不自創） */
function refreshModels(force){
 if(S.modelsLoading||(!force&&Date.now()-S.modelsAt<8000))return;
 var s=session();if(!s)return;S.modelsLoading=true;
 api('user_work_models?user_uuid=eq.'+s.u+'&is_active=eq.true&select=id,name,description,category,aliases,default_duration_minutes,sort_order&order=sort_order.asc,name.asc')
 .then(function(r){S.models=(r||[]).filter(function(x){return x&&x.name;});S.modelsAt=Date.now();renderModelCards();})
 .catch(function(){}).then(function(){S.modelsLoading=false;});}
function totals(){var w=0,l=0;S.entries.forEach(function(e){if(e.event_type==='LEAVE')l+=+e.hours||0;else w+=+e.hours||0;});return{work:w,leave:l,total:Math.round((w+l)*10)/10};}
function insert(title,hours,kind,startTime,task){
 var bad=validateSlot(S.entries,startTime||nextStart(),hours,null);
 if(bad)return Promise.reject(new Error(bad));
 var s=session();var id=(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
 var start=new Date(S.date+'T'+(startTime||nextStart())+':00+08:00');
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
/* 填入/編輯共用彈窗（融合，行為不變）：第一排名稱、第二排開始時間＋小時、
   第三排關聯 ECP 任務下拉（請假不用）；外框明顯、點外側不跳開，
   只能按取消/填入/儲存/刪除關閉。 */
function entrySheet(o){
 if(document.querySelector('.hlu-sheet-bg'))return;
 var bg=h('div',{cls:'hlu-sheet-bg'});
 var nameIn=h('input',{type:'text',value:o.name});nameIn.setAttribute('aria-label','名稱');
 var startIn=h('input',{type:'time',value:o.start});startIn.setAttribute('aria-label','開始時間');
 var hoursIn=h('input',{type:'number',value:o.hours});hoursIn.step='0.5';hoursIn.min='0.5';hoursIn.max='8';hoursIn.setAttribute('aria-label','小時');
 var sel=o.leave?null:taskSelect(o.curTask||'');
 if(sel){sel.setAttribute('aria-label','關聯 ECP 任務');
  if(!S.ecpTasks.length)refreshTaskSelect(sel,o.curTask||'');}
 function close(){bg.remove();}
 var save=h('button',{cls:'save',text:o.saveText,on:{click:function(){
  var t=nameIn.value.trim(),hh=parseFloat(hoursIn.value);
  if(!t){nameIn.focus();return;}
  if(!startIn.value){startIn.focus();return;}
  if(!(hh>0)){hoursIn.focus();return;}
  if(sel&&!sel.value){sel.focus();return;}
  if(o.validate){var bad=o.validate({title:t,hours:hh,startTime:startIn.value});
   if(bad){err.textContent=bad;startIn.focus();return;}}
  err.textContent='';
  if(sel)S.lastTask=sel.value;
  o.onSave({title:t,hours:hh,startTime:startIn.value,taskName:sel?sel.value:'',close:close,saveBtn:save});}}});
 var sheet=h('div',{cls:'hlu-sheet'},h('h3',{text:o.title}),
  h('label',{text:'名稱'}),nameIn,
  h('div',{cls:'row2'},h('div',{},h('label',{text:'開始時間'}),startIn),
   h('div',{},h('label',{text:'小時'}),hoursIn)));
 if(sel){sheet.appendChild(h('label',{text:'關聯 ECP 任務'}));sheet.appendChild(sel);}
 else sheet.appendChild(h('div',{cls:'hlu-cur-task',text:'請假不用關聯 ECP 任務'}));
 var err=h('div',{cls:'hlu-sheet-err','aria-live':'polite'});
 sheet.appendChild(err);
 var btns=h('div',{cls:'btns'});
 if(o.onDelete)btns.appendChild(h('button',{cls:'del',text:'刪除',on:{click:function(){close();o.onDelete();}}}));
 btns.appendChild(h('button',{text:'取消',on:{click:close}}));
 btns.appendChild(save);sheet.appendChild(btns);
 bg.appendChild(sheet);document.body.appendChild(bg);
 if(window.innerWidth>860){nameIn.focus();if(o.selectName)nameIn.select();}}
function pickTask(title,hours,kind,startTime,onOk){
 entrySheet({title:'填入工時',name:title,start:startTime||nextStart(),hours:hours,
  leave:kind==='leave',saveText:'填入',selectName:true,
  validate:function(v){return validateSlot(S.entries,v.startTime,v.hours,null);},
  onSave:function(v){v.close();onOk({title:v.title,hours:v.hours,startTime:v.startTime,task:{name:v.taskName}});}});}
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
function style(){if(document.getElementById('hlu-css'))return;var st=document.createElement('style');st.id='hlu-css';st.textContent=`
/* ===== 航行日誌樣式（單一來源，2026-12-24 融合）=====
   依 helm_design_system：Apple HIG 為主，間距 4/8 倍數、三區塊 16、
   點擊區 >=44（桌機密集區 >=40）、圓角 20、毛玻璃、三主題用 currentColor。
   結構：tokens -> 共用元件 -> 桌機一畫面 -> 手機單欄。改版只改這一處，
   不再疊 override；只作用 .hw-page.hlu-on，不影響其他箱子。 */
.hw-page.hlu-on{--hlu-gap:16px;--hlu-radius:20px;--hlu-blue:var(--helm-info);--hlu-green:var(--helm-call);--hlu-orange:var(--helm-log-orange);--hlu-red:var(--helm-log-red);
 font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang TC","Microsoft JhengHei",sans-serif;-webkit-font-smoothing:antialiased;
 display:grid;width:100%;box-sizing:border-box;grid-template-columns:minmax(0,1fr);
 grid-template-areas:"cal" "tl" "sug" "quick";gap:14px;align-items:start}
.hw-page.hlu-on>*{min-width:0}
.hw-page.hlu-on>#helm-log-uiux,.hw-page.hlu-on>.hw-layout{display:contents}
/* 原 bundle 日曆/摘要/舊主欄一律不用（時間軸是我們這一套） */
.hw-page.hlu-on .hw-calendar,.hw-page.hlu-on .hw-week,.hw-page.hlu-on .hw-summary,.hw-page.hlu-on .hw-date-controls,.hw-page.hlu-on .hw-heading,.hw-page.hlu-on .hw-main{display:none !important}
.hlu-cal{grid-area:cal}.hlu-tl{grid-area:tl}.hlu-quick{grid-area:quick}
.hw-page.hlu-on .hw-aside{grid-area:sug}
.hlu-card,.hw-page.hlu-on .hw-aside{border:1px solid color-mix(in srgb,currentColor 14%,transparent);
 background:color-mix(in srgb,currentColor 5%,transparent);
 backdrop-filter:saturate(1.6) blur(18px);-webkit-backdrop-filter:saturate(1.6) blur(18px);
 border-radius:var(--hlu-radius);padding:14px;min-width:0;box-sizing:border-box}
.hw-page.hlu-on :focus-visible{outline:2px solid var(--hlu-blue);outline-offset:2px}
@media(prefers-reduced-motion:reduce){.hw-page.hlu-on *{transition:none !important}}
.hlu-card h3{margin:0 0 10px;font-size:16px}
/* 可點元素一律 flex 雙向置中（icon 絕對置中） */
.hlu-icon,.hlu-seg button,.hlu-actions button,.hlu-sync button,.hlu-quick button,.hlu-sheet .btns button,.hlu-sug-toggle,.hlu-manage-btn{display:inline-flex;align-items:center;justify-content:center;text-align:center;line-height:1}
/* --- 日曆 --- */
.hlu-cal-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hlu-cal-head h3{margin:0;white-space:nowrap}
.hlu-cal-head .hlu-sync{margin-left:auto;padding:0}
.hlu-sync-msg{flex-basis:100%;opacity:.65;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.hlu-seg{display:inline-flex;background:color-mix(in srgb,currentColor 10%,transparent);border-radius:999px;padding:3px;gap:2px}
.hlu-seg button{border:0;background:transparent;color:inherit;border-radius:999px;padding:8px 14px;min-height:40px;font:inherit;cursor:pointer;white-space:nowrap}
.hlu-seg button.on{background:var(--hlu-blue);color:var(--helm-on-accent);font-weight:700}
.hlu-week,.hlu-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin-top:10px;touch-action:pan-y}
.hlu-day,.hlu-mday{width:100%;box-sizing:border-box;border:0;color:inherit;cursor:pointer;font:inherit}
.hlu-day{background:transparent;border-radius:14px;padding:7px 0;min-height:54px}
.hlu-mday{background:color-mix(in srgb,currentColor 5%,transparent);border-radius:12px;padding:6px 0;min-height:50px}
.hlu-day small{display:block;opacity:.6;font-size:11px}
.hlu-day b,.hlu-mday b{font-size:16px}
.hlu-day .a,.hlu-mday .a{display:flex;align-items:center;justify-content:center;height:15px;font-size:11px}
.hlu-day.on,.hlu-mday.on{background:var(--hlu-blue);color:var(--helm-on-accent)}
/* 台灣節日小字：只顯示、不同步 Google/ECP（資料來自既有 tw-holidays hook） */
.hlu-hol{font-size:9.5px;letter-spacing:-.02em;line-height:1.15;font-weight:600;color:var(--helm-log-holiday);white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.hlu-hol.makeup{color:var(--helm-log-makeup)}
.on .hlu-hol{color:var(--helm-on-accent);opacity:.92}
.hlu-mday .hlu-hol{margin-top:1px}.hlu-day .hlu-hol{text-align:center;padding:0 2px}
.hlu-mday.dim{opacity:.3}
/* 已同步綠、待同步橘（日曆與時間軸同一套） */
.hlu-hrs{display:flex;gap:4px;flex-wrap:wrap;font-size:11px;font-weight:700}
.hlu-hrs .ok{color:var(--hlu-green)}.hlu-hrs .pend{color:var(--hlu-orange)}
.on .hlu-hrs span{background:rgba(0,0,0,.38);border-radius:6px;padding:0 4px}
.hlu-cal-foot{opacity:.65;font-size:13px}
/* --- 時間軸 --- */
.hlu-tl{display:flex;flex-direction:column;min-height:0}
.hlu-tl-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 8px}
.hlu-tl-head h3{margin:0;white-space:nowrap}
.hlu-tl-head .hlu-actions{margin-left:auto;justify-content:flex-end}
.hlu-tl-head .hlu-remain{flex:1 1 100%;text-align:right}
.hlu-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.hlu-actions button,.hlu-sync button{border:0;border-radius:999px;padding:10px 16px;min-height:44px;font:inherit;font-weight:600;cursor:pointer;background:var(--hlu-blue);color:var(--helm-on-accent)}
.hlu-actions button.alt{background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}
.hlu-remain{font-size:13px;opacity:.7}
.hlu-progress{display:none}
.hlu-tl-scroll{overflow-y:auto;flex:1;min-height:0;width:100%;min-width:0;scrollbar-width:none;-ms-overflow-style:none}
.hlu-tl-scroll::-webkit-scrollbar{display:none;width:0;height:0}
/* 原型漂亮版（log-prototype/log-prototype2）：無卡片邊框，髮絲分隔＋圓點脊線，
   時間右對齊貼脊線、名稱粗體、任務藍字、時數·同步狀態同一列。 */
.hlu-rowwrap{position:relative;overflow:hidden;width:100%;border-bottom:1px solid color-mix(in srgb,currentColor 10%,transparent)}
.hlu-rowwrap:last-child{border-bottom:0}
.hlu-rowwrap::before{content:"";position:absolute;left:60px;top:0;bottom:0;width:2px;border-radius:2px;background:color-mix(in srgb,currentColor 14%,transparent)}
.hlu-rowwrap:first-child::before{top:22px}
.hlu-rowwrap:last-child::before{bottom:auto;height:22px}
.hlu-tl-row{display:flex;gap:12px;padding:12px 2px;font-size:14px;border-radius:12px;align-items:flex-start;
 margin:0;width:100%;box-sizing:border-box;position:relative;z-index:1;transition:transform .2s,background .15s;touch-action:pan-y}
@media(hover:hover){.hlu-tl-row:hover{background:color-mix(in srgb,currentColor 5%,transparent)}}
.hlu-tl-row time{opacity:.6;flex:0 0 42px;text-align:right;padding-top:3px;font-size:13px;font-variant-numeric:tabular-nums;font-weight:600}
.hlu-tl-row b{flex:1;min-width:0;overflow-wrap:anywhere;font-size:15px;font-weight:650;line-height:1.35;letter-spacing:.01em}
.hlu-dot{flex:0 0 auto;width:11px;height:11px;margin-top:5px;border-radius:50%;background:var(--hlu-orange);position:relative;z-index:1;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 5%,var(--bg,Canvas))}
.hlu-dot.ok{background:var(--hlu-green)}
.hlu-tl-meta{display:block;margin-top:2px;font-size:12.5px;font-weight:400;white-space:nowrap}
/* 上班打卡照原型時間軸第一筆：說明與已同步分行，不可編輯刪除、不算工時 */
.hlu-punch-row .hlu-tl-sub{display:block}
.hlu-punch-row .hlu-st{display:block;margin-top:1px}
.hlu-punch-row .hlu-st::before{content:""}
.hlu-st{display:inline;font-weight:600;color:var(--hlu-orange)}
.hlu-st::before{content:" · ";opacity:.55;font-weight:400}
.hlu-st.ok{color:var(--hlu-green)}
.hlu-tl-sub{display:inline;opacity:.6}
.hlu-task{display:block;font-size:12px;font-weight:600;color:var(--hlu-blue);margin-top:2px;overflow-wrap:anywhere}
.hlu-task.warn{color:var(--hlu-orange)}
.hlu-icon{width:40px;height:40px;flex:0 0 auto;align-self:center;border:0;border-radius:50%;padding:0;background:color-mix(in srgb,currentColor 10%,transparent);color:inherit;cursor:pointer;font-size:15px}
@media(hover:hover){.hlu-icon:hover{background:color-mix(in srgb,currentColor 17%,transparent)}}
.hlu-icon.del{color:var(--helm-fever)}
/* 左滑刪除照 iOS 郵件：紅色圓形垃圾桶＋下方「刪除」。
   強選擇器＋!important，正式站外層 .hw-page button 深灰底吃不掉。 */
.hw-page.hlu-on .hlu-rowwrap .hlu-swipe-del{position:absolute;right:0;top:0;bottom:0;width:76px;visibility:hidden;border:0 !important;background:transparent !important;box-shadow:none !important;color:inherit !important;font:inherit;cursor:pointer;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}
.hlu-trash{width:56px;height:56px;flex:0 0 auto;border-radius:50%;background:var(--hlu-red);color:var(--helm-on-accent);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px color-mix(in srgb,var(--hlu-red) 40%,transparent)}
.hlu-trash svg{width:27px;height:27px;display:block}
.hlu-swipe-del .hlu-del-label{font-size:12px;font-weight:600;line-height:1}
.hlu-rowwrap:has(.hlu-tl-row[style*="translateX(-"]) .hlu-swipe-del{visibility:visible}
/* --- 同步小條：標題下一整條常駐，Google/ECP 本月已同步/總筆數＋%，右邊立即同步 --- */
.hlu-sync{display:flex;align-items:center;gap:8px;font-size:13px;flex-basis:100%;width:100%;box-sizing:border-box}
.hlu-sync button{padding:8px 14px;min-height:40px;margin-left:auto;flex:0 0 auto}
.hlu-pct{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:color-mix(in srgb,currentColor 8%,transparent);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.hlu-pct i{width:7px;height:7px;border-radius:50%;background:currentColor;flex:0 0 auto}
.hlu-pct.ok{color:var(--hlu-green)}.hlu-pct.pend{color:var(--hlu-orange)}.hlu-pct.unk{opacity:.55}
.hlu-dot.unk{background:color-mix(in srgb,currentColor 35%,transparent)}
.hlu-st.unk{color:inherit;opacity:.55}
.hlu-hrs .unk{color:inherit;opacity:.55}
/* --- 快速記 --- */
.hlu-quick{display:flex;gap:8px;align-items:center}
.hlu-quick input{flex:1;min-width:0;font:inherit;padding:12px;border-radius:14px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit}
.hlu-quick button{border:0;border-radius:14px;padding:12px 18px;min-height:48px;font:inherit;font-weight:700;cursor:pointer;background:var(--hlu-blue);color:var(--helm-on-accent)}
/* --- 工時建議卡：來源＝管理工作模型已啟用項目，只留名稱、點整張加入 --- */
.hw-page.hlu-on .hw-aside{padding:16px 16px 0 !important;display:flex;flex-direction:column;margin:0 !important}
.hw-page.hlu-on .hw-aside h2{font-size:16px;margin:0}
.hlu-sug-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 4px}
.hlu-manage-btn,.hlu-sug-toggle{flex:0 0 auto;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;border-radius:999px;padding:8px 14px;min-height:40px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;margin:8px 0}
.hw-page.hlu-on .hw-aside *{scrollbar-width:none;-ms-overflow-style:none}
.hw-page.hlu-on .hw-aside *::-webkit-scrollbar{display:none;width:0;height:0}
/* 原 bundle 自創卡容器與大批選取一律不用 */
.hw-page.hlu-on .hw-desktop-suggestions:not(.hlu-models),.hw-page.hlu-on .hw-mobile-suggestions,.hw-page.hlu-on .hw-batch,.hw-page.hlu-on .hw-suggestion input[type="checkbox"]{display:none !important}
/* 卡片區填滿外框、內部捲、捲軸藏；列高伸展，最後一排下方永遠 16
   （不捲也 16：空高不堆在最後一排下面；卡片外距歸零，不變 24） */
.hw-page.hlu-on .hlu-models{flex:1 1 auto;min-height:0;height:auto !important;max-height:none !important;overflow-y:auto !important;scrollbar-width:none;-ms-overflow-style:none;padding-bottom:16px;box-sizing:border-box;margin:0 !important;width:100%;
 display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) !important;grid-auto-rows:minmax(64px,1fr) !important;align-content:stretch;gap:12px}
/* 建議卡外框裡只留標題列/搜尋/卡片區：bundle 殘留空元素會吃掉下方空間，讓最後一排底距外框底不是16 */
.hw-page.hlu-on .hw-aside>:not(.hlu-sug-head):not(.hlu-sug-hint):not(.hlu-models):not(input):not(dialog){display:none !important}
.hlu-sug-hint{font-size:12px;opacity:.65;margin:2px 0 0}
.hlu-smart-note{font-size:13px;opacity:.7;line-height:1.5;margin-bottom:12px}
.hlu-smart-row{display:flex;gap:12px;align-items:baseline;padding:10px 2px;border-bottom:1px solid color-mix(in srgb,currentColor 10%,transparent);font-size:14px}
.hlu-smart-row:last-of-type{border-bottom:0}
.hlu-smart-row time{opacity:.6;font-variant-numeric:tabular-nums;font-weight:600}
.hlu-smart-row b{flex:1;min-width:0;overflow-wrap:anywhere}
.hlu-smart-row span{opacity:.7;white-space:nowrap}
.hw-page.hlu-on .hlu-model-card{margin:0 !important;box-sizing:border-box;position:relative;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:left;gap:2px;
 border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:16px;padding:12px !important;
 background:color-mix(in srgb,currentColor 8%,transparent);cursor:pointer;transition:transform .12s;min-width:0;overflow-wrap:anywhere;height:auto !important;overflow:visible !important}
.hw-page.hlu-on .hlu-model-card:active{transform:scale(.97)}
.hw-page.hlu-on .hlu-model-card label{display:block;min-width:0;width:100%;cursor:pointer;text-align:left}
.hw-page.hlu-on .hlu-model-card b{display:block;font-size:15px;font-weight:650;line-height:1.35;text-align:left;overflow-wrap:anywhere}
.hw-page.hlu-on .hlu-model-sub{display:block;margin-top:3px;font-size:12px;line-height:1.4;opacity:.65;text-align:left;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
/* --- 填入/編輯彈窗：三排、外框明顯、點外側不跳開 --- */
.hlu-task-sel{width:100%;box-sizing:border-box;font:inherit;font-size:15px;min-height:48px;padding:12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);background:color-mix(in srgb,currentColor 8%,var(--bg,Canvas));color:inherit}
.hlu-cur-task{font-size:14px;font-weight:700;color:var(--hlu-blue);margin-top:14px;overflow-wrap:anywhere}
.hlu-sheet-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9998;display:flex;align-items:flex-end;justify-content:center}
.hlu-sheet{width:min(440px,100%);box-sizing:border-box;border:2px solid color-mix(in srgb,currentColor 45%,transparent);border-radius:22px 22px 0 0;padding:20px;background:var(--bg,Canvas);color:inherit;box-shadow:0 -8px 40px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.25)}
.hlu-sheet h3{margin:0 0 14px;font-size:17px}
.hlu-sheet label{display:block;font-size:13px;opacity:.75;margin:12px 0 5px}
.hlu-sheet input{width:100%;box-sizing:border-box;font:inherit;padding:12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 25%,transparent);background:transparent;color:inherit}
.hlu-sheet .row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.hlu-sheet .btns{display:flex;gap:8px;margin-top:18px}
.hlu-sheet .btns button{flex:1;border:0;border-radius:999px;padding:12px;font:inherit;font-weight:700;cursor:pointer;background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}
.hlu-sheet .btns .save{background:var(--hlu-blue);color:var(--helm-on-accent)}
.hlu-sheet .btns .del{color:var(--helm-fever)}
.hlu-sheet-err{color:var(--helm-log-err);font-size:13px;line-height:1.45;min-height:18px;margin-top:8px}
.hlu-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:var(--hlu-green);color:var(--helm-log-toast-ink);font-weight:700;padding:11px 16px;border-radius:999px;display:flex;gap:14px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3)}
.hlu-toast button{border:0;background:transparent;font:inherit;font-weight:800;cursor:pointer;text-decoration:underline}
/* ===== 桌機：一畫面看全部不上下滑，三欄等寬等高、間距全 16、高度 100% ===== */
@media(min-width:861px){
.hlu-sug-toggle{display:none}
.hlu-sheet-bg{align-items:center}.hlu-sheet{border-radius:22px}
.hw-page.hlu-on{max-width:none;margin:0;padding:0 !important;height:100%;min-height:0;align-content:stretch;
 grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:minmax(0,1fr) auto;
 grid-template-areas:"cal tl sug" "cal quick sug";gap:var(--hlu-gap);align-items:stretch}
html:has(.hw-page.hlu-on),body:has(.hw-page.hlu-on),#root:has(.hw-page.hlu-on){height:100%}
.app-shell *:has(>.hw-page.hlu-on){height:100%;min-height:0}
.hw-page.hlu-on .hlu-tl{min-height:0;overflow:hidden}
.hw-page.hlu-on .hw-aside{align-self:stretch;height:auto;max-height:100%;min-height:0;overflow:hidden;scrollbar-width:none;-ms-overflow-style:none}
.hlu-cal{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px 14px;min-height:0}
.hlu-cal-head{width:100%}
.hlu-cal-head h3{flex:0 0 auto;font-size:20px;font-weight:700;letter-spacing:-.02em}
.hlu-cal-head .hlu-sync{font-size:12px;flex-wrap:nowrap;white-space:nowrap}
.hlu-cal-head .hlu-sync button{min-height:36px;padding:6px 12px;font-size:12px;white-space:nowrap}
.hlu-sync-msg{font-size:11px}
.hlu-cal .hlu-seg{flex:0 0 auto}
.hlu-cal .hlu-week,.hlu-cal .hlu-month{flex:1 1 auto;align-self:stretch;width:100%;margin-top:2px;grid-auto-rows:1fr;min-height:0}
.hlu-cal .hlu-month{grid-template-rows:auto repeat(6,minmax(0,1fr))}
.hlu-cal .hlu-week{flex:0 0 auto;grid-auto-rows:104px}
.hlu-cal-foot{padding:4px 2px}
.hlu-day{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:14px;min-height:0;height:100%}
.hlu-mday{min-height:0;height:100%;text-align:left;padding:8px}
.hlu-tl-head{flex-wrap:nowrap}.hlu-tl-head .hlu-actions{flex:1 1 auto;min-width:0}.hlu-actions button{min-height:40px;padding:7px 8px;font-size:11.5px;white-space:nowrap}
.hlu-quick{padding:10px 12px}.hlu-quick input{padding:10px 12px}.hlu-quick button{min-height:44px}
.hw-page.hlu-on .hlu-models{grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:12px}
.hw-page.hlu-on .hlu-model-card{min-height:64px}
.hw-page.hlu-on .hlu-model-card b{font-size:15px;letter-spacing:.01em}.hw-page.hlu-on .hlu-model-sub{font-size:11.5px}
}
/* ===== 手機：單欄 日曆->時間軸->建議(預設收起)->快速記；HIG 大標題/44/輸入16/safe-area ===== */
@media(max-width:860px){
/* 正式站外層固定高度，.hw-page 是唯一捲動容器：保留 height+overflow-y，
   列高照內容不壓扁（改 auto/visible 會整頁固定滑不動） */
.hw-page.hlu-on{gap:var(--hlu-gap);height:100% !important;max-height:100% !important;min-height:0;overflow-y:auto !important;overflow-x:hidden;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior-y:contain;scrollbar-width:none;grid-template-rows:auto auto auto auto;align-content:start;padding-bottom:calc(16px + env(safe-area-inset-bottom)) !important}
.hw-page.hlu-on::-webkit-scrollbar{display:none;width:0;height:0}
.hw-page.hlu-on .hlu-tl{min-height:auto;overflow:visible}
.hw-page.hlu-on .hlu-tl-scroll{overflow:visible;flex:none}
.hw-page.hlu-on .hw-aside{position:static;transform:none;box-shadow:0 6px 24px rgba(0,0,0,.18)}
.hlu-card{padding:16px;box-shadow:0 6px 24px rgba(0,0,0,.18)}
.hlu-card h3,.hw-page.hlu-on .hw-aside h2{font-size:17px}
.hlu-cal-head h3{font-size:20px;font-weight:700;letter-spacing:-.02em}
.hlu-cal-head .hlu-sync{gap:6px;flex-wrap:wrap}
.hlu-cal-head .hlu-sync .hlu-pct{font-size:11px;padding:4px 6px;gap:4px}
.hlu-cal-head .hlu-sync button{min-height:40px;padding:8px 9px;font-size:12px;background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}
.hlu-sync-msg{font-size:12px;line-height:1.45}
.hlu-cal .hlu-seg{display:flex;width:100%;box-sizing:border-box;margin-top:12px}
.hlu-cal .hlu-seg button{flex:1;min-height:44px;padding:10px 8px;font-size:15px}
.hlu-seg button.on{box-shadow:0 3px 10px color-mix(in srgb,var(--hlu-blue) 35%,transparent)}
.hlu-day{padding:6px 0;min-height:68px;border-radius:16px}
.hlu-mday{min-height:52px;padding:6px 0;border-radius:14px}
.hlu-day.on,.hlu-mday.on{box-shadow:0 4px 14px color-mix(in srgb,var(--hlu-blue) 35%,transparent)}
.hlu-hrs{font-size:10px;justify-content:center;margin-top:2px}
.hlu-hrs span{border-radius:999px;padding:1px 5px;background:color-mix(in srgb,currentColor 10%,transparent)}
.hlu-cal-foot{margin-top:10px;line-height:1.45}
/* 時間軸動作兩顆等寬不截字，還差＋進度條一條 */
.hlu-tl-head .hlu-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;box-sizing:border-box;margin-left:0}
.hlu-tl-head .hlu-actions button:nth-child(3){grid-column:1/-1}.hlu-actions button{width:100%;box-sizing:border-box;min-height:44px;padding:10px 4px;font-size:12.5px;letter-spacing:-.03em;white-space:nowrap;overflow:hidden}
.hlu-tl-head .hlu-remain{grid-column:1/-1;text-align:left;font-size:13px}
.hlu-progress{display:block;grid-column:1/-1;height:7px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden}
.hlu-progress i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--hlu-green),var(--hlu-blue));transition:width .4s}
/* 時間軸原型漂亮版手機：脊線左移對齊圓點，時數·同步狀態同列 */
.hlu-rowwrap::before{left:58px}
.hlu-tl-row{gap:10px;padding:12px 2px}
.hlu-tl-row time{font-size:12.5px}
.hlu-task{line-height:1.4}
.hlu-tl-meta{font-size:12px;letter-spacing:-.02em}
.hlu-icon{width:44px;height:44px;font-size:16px}
.hlu-icon.del{display:none}
.hlu-tl-scroll>p{text-align:center;padding:22px 14px !important;border:1px dashed color-mix(in srgb,currentColor 22%,transparent);border-radius:16px;line-height:1.6}
/* 建議卡可收合、預設收起不擋時間軸 */
.hlu-sug-head{gap:8px}
.hlu-sug-head h2{white-space:nowrap;font-size:16px !important}
.hlu-sug-head .hlu-manage-btn,.hlu-sug-head .hlu-sug-toggle{min-height:44px;padding:8px 10px;font-size:12.5px}
.hw-page.hlu-on .hw-aside.hlu-collapsed .hlu-models,.hw-page.hlu-on .hw-aside.hlu-collapsed .hlu-sug-hint,.hw-page.hlu-on .hw-aside.hlu-collapsed input[type="search"],.hw-page.hlu-on .hw-aside.hlu-collapsed>input,.hw-page.hlu-on .hw-aside.hlu-collapsed>p{display:none !important}
.hw-page.hlu-on .hw-aside.hlu-collapsed{padding-bottom:16px !important}
.hw-page.hlu-on .hlu-models{flex:none;overflow:visible !important;grid-auto-rows:auto !important}
.hw-page.hlu-on .hw-aside input[type="search"],.hw-page.hlu-on .hw-aside>input{min-height:48px;font-size:16px;background:color-mix(in srgb,currentColor 8%,transparent);color:inherit;border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:14px;padding:12px 14px}
.hw-page.hlu-on .hlu-model-card{min-height:56px;border-radius:18px}
.hw-page.hlu-on .hlu-model-card b{font-size:14px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.hlu-quick{padding:12px;gap:10px}
.hlu-quick input{min-height:48px;font-size:16px;padding:12px 14px;border-radius:14px}
.hlu-quick input::placeholder{font-size:15px;opacity:.75}
.hlu-quick button{min-height:48px;flex:0 0 auto;padding:12px 16px;border-radius:14px;box-shadow:0 3px 10px color-mix(in srgb,var(--hlu-blue) 30%,transparent)}
/* 彈窗把手、輸入16防 iOS 放大、safe-area */
.hlu-sheet{max-height:92dvh;overflow-y:auto;border-radius:24px 24px 0 0;padding:14px 20px calc(20px + env(safe-area-inset-bottom))}
.hlu-sheet::before{content:"";display:block;width:40px;height:5px;border-radius:99px;background:color-mix(in srgb,currentColor 30%,transparent);margin:0 auto 14px}
.hlu-sheet h3{font-size:20px;font-weight:700;letter-spacing:-.02em}
.hlu-sheet label{font-weight:600;opacity:.7}
.hlu-sheet input,.hlu-task-sel{font-size:16px;min-height:52px;border-radius:14px;background:color-mix(in srgb,currentColor 7%,transparent)}
.hlu-sheet .btns button{min-height:52px;font-size:16px}
.hlu-sheet .btns .del{background:color-mix(in srgb,var(--helm-fever) 16%,transparent);color:var(--helm-log-err)}
.hlu-toast{left:16px;right:16px;transform:none;bottom:calc(16px + env(safe-area-inset-bottom));border-radius:16px;padding:12px 16px;background:var(--helm-log-toast-bg);color:var(--helm-on-accent);box-shadow:0 10px 32px rgba(0,0,0,.4)}
.hlu-toast span{flex:1;min-width:0;line-height:1.4}
.hlu-toast button{flex:0 0 auto;white-space:nowrap;min-height:44px;padding:0 4px}
}
`;
 document.head.appendChild(st);}
function dotsFor(ds){var n=0,ok=0,pend=0,unk=0;S.monthEntries.forEach(function(e){if(e.work_date===ds){n++;var hh=+e.hrs||+e.hours||0;var st=entryStatus(e);if(st.ok)ok+=hh;else if(st.unknown)unk+=hh;else pend+=hh;}});return{n:n,hrs:Math.round((ok+pend+unk)*10)/10,ok:Math.round(ok*10)/10,pend:Math.round(pend*10)/10,unk:Math.round(unk*10)/10};}
function hrsSpan(d){var sp=h('span',{cls:'hlu-hrs'});if(d.ok)sp.appendChild(h('span',{cls:'ok',text:d.ok+'h'}));if(d.pend)sp.appendChild(h('span',{cls:'pend',text:d.pend+'h'}));if(d.unk)sp.appendChild(h('span',{cls:'unk',text:d.unk+'h'}));return sp;}
function holidayNote(ds){try{return window.__helmHolidayNote?String(window.__helmHolidayNote(ds)||'').trim():'';}catch(e){return '';}}
function holidayCls(ds){try{return window.__helmHolidayClass?String(window.__helmHolidayClass(ds)||''):'';}catch(e){return '';}}
function holidaySpan(ds){var n=holidayNote(ds);if(!n)return h('span',{cls:'hlu-hol',text:''});
 return h('span',{cls:'hlu-hol'+(/makeup/.test(holidayCls(ds))?' makeup':''),text:n,title:n});}
function holidaySig(dates){return dates.map(function(ds){return ds+':'+holidayNote(ds);}).join('|');}
function scheduleHolidayRefresh(dates){
 /* 節日資料非同步載入：載好後只重畫日曆顯示，不寫入工時、不同步 */
 if(S.__holPending||!window.__helmHolidayNote)return;
 if((S.__holTries||0)>=12)return;
 S.__holPending=1;S.__holTries=(S.__holTries||0)+1;
 setTimeout(function(){S.__holPending=0;
  if(!els.cal||!els.cal.isConnected)return;
  if(holidaySig(dates)!==S.__holSig){S.__holTries=0;renderCal();}
  else scheduleHolidayRefresh(dates);},800);}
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
    h('small',{text:'週'+w}),h('b',{text:String(+ds.slice(8))}),holidaySpan(ds),
    h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    hrsSpan(d)));});
  var wdates=[];for(var wi=0;wi<7;wi++)wdates.push(addDays(sun,wi));
  S.__holSig=holidaySig(wdates);scheduleHolidayRefresh(wdates);
 }else{var ym=S.date.slice(0,7),start=sunday(ym+'-01');
  ['日','一','二','三','四','五','六'].forEach(function(w){grid.appendChild(h('div',{text:w,style:'text-align:center;opacity:.6;font-size:12px'}));});
  for(var i=0;i<42;i++){(function(ds){var d=dotsFor(ds);
   grid.appendChild(h('button',{cls:'hlu-mday'+(ds===S.date?' on':'')+(ds.slice(0,7)!==ym?' dim':''),on:{click:function(){selectDate(ds);}}},
    h('b',{text:String(+ds.slice(8))}),holidaySpan(ds),h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
    hrsSpan(d)));})(addDays(start,i));}
  var mdates=[];for(var mi=0;mi<42;mi++)mdates.push(addDays(start,mi));
  S.__holSig=holidaySig(mdates);scheduleHolidayRefresh(mdates);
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
  h('button',{cls:'alt',text:'✨ 智慧預填',on:{click:smartFill}}),
  h('span',{cls:'hlu-remain',text:remainText()}),
  h('span',{cls:'hlu-progress','aria-hidden':'true'},h('i',{style:'width:'+pct+'%'})));}
function renderActions(){document.querySelectorAll('.hlu-remain').forEach(function(e){e.textContent=remainText();});
 var pct=Math.min(100,Math.round(totals().total/8*100));
 document.querySelectorAll('.hlu-progress i').forEach(function(e){e.style.width=pct+'%';});}
function ecpSynced(e){var b=e&&S.bindings[e.id];return !!(b&&String(b.status||'').toLowerCase()==='synced');}
function gSynced(e){return !!(e&&S.gBindings[e.id]);}
function entryStatus(e){
 if(!S.ecpKnown&&!S.gKnown)return{ok:false,unknown:true,text:'同步狀態讀不到'};
 var pend=[];if(S.gKnown&&!gSynced(e))pend.push('Google');if(S.ecpKnown&&!ecpSynced(e))pend.push('ECP');
 if(pend.length)return{ok:false,text:'待同步 '+pend.join('、')};
 if(S.gKnown&&S.ecpKnown)return{ok:true,text:'已同步'};
 return{ok:true,text:'已同步 '+(S.ecpKnown?'ECP':'Google')};}
/* 本月同步百分比：已同步筆數/總筆數（總=本月工時筆數），兩邊各自算 */
function syncStats(){var ym=S.date.slice(0,7),total=0,g=0,ec=0;
 S.monthEntries.forEach(function(e){if(!e.work_date||e.work_date.slice(0,7)!==ym)return;total++;if(gSynced(e))g++;if(ecpSynced(e))ec++;});
 return{total:total,google:g,ecp:ec};}
function pctChip(label,known,done,total){
 var pct=total?Math.round(done/total*100):null;
 var cls=!known||pct===null?'unk':(pct>=100?'ok':'pend');
 var text=!known?label+' —':(pct===null?label+' 0/0':label+' '+pct+'% '+done+'/'+total);
 var chip=h('span',{cls:'hlu-pct '+cls},h('i',{'aria-hidden':'true'}),text);
 chip.title=known?('本月 '+label+' 已同步 '+done+'/'+total+' 筆'):(label+' 同步狀態讀不到');
 chip.setAttribute('aria-label',chip.title);return chip;}
function tlRow(time,title,sub,st,dotCls,entry){
 var grow=h('b',{},title);
 if(entry&&(entry.ecp_task_name_snapshot||entry.task_title_snapshot))
  grow.appendChild(h('span',{cls:'hlu-task',text:'🔗 ECP任務：'+(entry.ecp_task_name_snapshot||entry.task_title_snapshot)}));
 else if(entry&&entry.event_type!=='LEAVE')
  grow.appendChild(h('span',{cls:'hlu-task warn',text:'⚠ 未關聯 ECP 任務，點 ✎ 補上'}));
 var meta=h('span',{cls:'hlu-tl-meta'});
 if(sub)meta.appendChild(h('span',{cls:'hlu-tl-sub',text:sub}));
 meta.appendChild(h('span',{cls:'hlu-st'+(st.ok?' ok':st.unknown?' unk':''),text:st.text}));
 grow.appendChild(meta);
 var row=h('div',{cls:'hlu-tl-row'},h('time',{text:time}),
  h('span',{cls:'hlu-dot '+(dotCls||(st.ok?'ok':st.unknown?'unk':''))}),grow);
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
 row.classList.add('hlu-punch-row');return h('div',{cls:'hlu-rowwrap'},row);}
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
 entrySheet({title:'編輯工時',name:e.title,start:fmtTime(e.started_at)||'09:00',hours:e.hours,
  leave:e.event_type==='LEAVE',curTask:e.ecp_task_name_snapshot||'',saveText:'儲存',
  validate:function(v){return validateSlot(S.entries,v.startTime,v.hours,e.id);},
  onDelete:function(){deleteEntry(e);},
  onSave:function(v){
   var st=new Date(S.date+'T'+v.startTime+':00+08:00');
   v.saveBtn.disabled=true;
   var body={title:v.title,started_at:st.toISOString(),
    ended_at:new Date(st.getTime()+v.hours*36e5).toISOString(),hours:v.hours};
   if(e.event_type!=='LEAVE'){body.ecp_task_name_snapshot=v.taskName;body.ecp_task_id=S.ecpTaskIds[v.taskName]||null;body.task_title_snapshot='';}
   patchEntry(e,body)
   .then(function(){v.close();return loadEntries();})
   .then(function(){renderDynamic();backgroundSync('已更新');})
   .catch(function(err){v.saveBtn.disabled=false;S.syncMsg='更新失敗：'+err.message;renderSync();});}});}
function renderTl(){els.tl.innerHTML='';els.tl.appendChild(h('div',{cls:'hlu-tl-head'},h('h3',{text:'時間軸'}),actionsBar()));
 var scroll=h('div',{cls:'hlu-tl-scroll'});els.tl.appendChild(scroll);
 /* 上班打卡照原型放時間軸第一筆（唯讀顯示，不算工時、不同步） */
 if(S.punches[S.date])scroll.appendChild(tlRow(fmtTime(S.punches[S.date]),'上班打卡 ⚓','ECP 自動查到',{ok:true,text:'已同步 ECP'},'ok',null));
 if(!S.entries.length)scroll.appendChild(h('p',{text:'這天還沒填，點建議卡或快速記一筆。',style:'opacity:.65;margin:0'}));
 S.entries.forEach(function(e){
  scroll.appendChild(tlRow(
   fmtTime(e.started_at),
   e.title+(e.event_type==='LEAVE'?'（請假）':''),
   e.hours+' 小時',
   entryStatus(e),null,e));});
}
function renderSync(){if(!els.sync)return;els.sync.innerHTML='';
 var oldMsg=els.cal&&els.cal.querySelector('.hlu-sync-msg');if(oldMsg)oldMsg.remove();
 if(S.syncMsg&&els.cal){var hd=els.cal.querySelector('.hlu-cal-head');if(hd)hd.appendChild(h('div',{cls:'hlu-sync-msg',text:cleanSyncMsg(S.syncMsg)}));}
 var st=syncStats();
 els.sync.appendChild(pctChip('Google',S.gKnown,st.google,st.total));
 els.sync.appendChild(pctChip('ECP',S.ecpKnown,st.ecp,st.total));
 els.sync.appendChild(h('button',{text:'立即同步',on:{click:function(){S.syncMsg='同步中…';renderSync();
  syncNow().then(function(m){S.syncMsg=m;return loadEntries();}).then(renderDynamic)
  .catch(function(){renderSync();});}}}));}
function renderDynamic(){if(!els.cal||!els.cal.isConnected)return;renderCal();renderTl();renderSync();setupCards();renderActions();}
/* 工時建議卡＝管理工作模型已啟用項目，來源與顯示必須一致（2026-12-23 使用者：
   「工時建議卡的顯示來源是根據管理工作模型中的項目而來的，裡面有是否啟用的管控」
   「請勿自創。要接受管理」）。原 bundle 自行產生的知識庫卡一律藏起，
   只顯示 user_work_models is_active=true 的項目；沒啟用的不出現。 */
function modelHours(m){return minsToHours(m.default_duration_minutes);}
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
 if(!aside.querySelector(':scope > .hlu-sug-hint')){
  var hint=h('div',{cls:'hlu-sug-hint',text:'點一下就帶入，不用打字'});
  head.parentNode.insertBefore(hint,head.nextSibling);}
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
 var key=list.map(function(m){return m.id+':'+m.name+':'+modelHours(m)+':'+cardSub(m);}).join('|')+'#'+q;
 if(box.__hluKey===key)return;box.__hluKey=key;
 box.innerHTML='';
 if(!list.length){
  box.appendChild(h('p',{text:q?'沒有符合的工作模型項目。':'還沒有已啟用的工作模型項目，點「管理建議卡」啟用後就會出現在這裡。',style:'opacity:.65;margin:0;grid-column:1/-1'}));
  return;
 }
 list.forEach(function(m){
  var hrs=modelHours(m);
  var kind=/^請假|^休假/.test(m.name)?'leave':'work';
  /* 建議卡照原型（2026-12-24 使用者）：名稱＋說明小字，點整張卡加入、不用打字；
     說明來自管理模型 description/category＋本人歷史通常時段，不自創。 */
  var art=h('article',{cls:'hw-suggestion hlu-model-card',role:'button',tabindex:'0'},
   h('label',{},h('b',{text:m.name}),h('span',{cls:'hlu-model-sub',text:cardSub(m)})));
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
 loadHistory();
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
 /* 正式站外層 main.workspace 是直欄 flex、.hw-page 是 flex 子項：
    改 height 會被 flex 撐回、底邊不動（下方16一直少約4px根因）；
    flex 時改用 margin-bottom 補差額，底邊才真的往上推。 */
 var pl=cs?parseFloat(cs.paddingLeft)||0:0,pr=cs?parseFloat(cs.paddingRight)||0:0,pt=cs?parseFloat(cs.paddingTop)||0:0;
 setImp(page,'padding','0px');setImp(page,'max-height','none');setImp(page,'min-height','0px');setImp(page,'box-sizing','border-box');
 if(!page.__hluFitInit){page.__hluFitInit=1;
  setImp(page,'width','auto');
  setImp(page,'margin-left',(16-pl)+'px');setImp(page,'margin-right',(16-pr)+'px');
  setImp(page,'margin-top',(16-pt)+'px');setImp(page,'margin-bottom','0px');}
 var parFlex=!!(cs&&/flex/.test(cs.display)&&String(cs.flexDirection).indexOf('column')===0);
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
  var db=tB-r.bottom;
  if(Math.abs(dx)<0.6&&Math.abs(dy)<0.6&&Math.abs(dw)<0.6&&(parFlex?Math.abs(db)<0.6:Math.abs(dh)<0.6))break;
  var ml=parseFloat(page.style.marginLeft)||0,mt=parseFloat(page.style.marginTop)||0;
  setImp(page,'margin-left',Math.round((ml+dx)*10)/10+'px');
  setImp(page,'margin-top',Math.round((mt+dy)*10)/10+'px');
  setImp(page,'margin-right','0px');
  if(!parFlex)setImp(page,'margin-bottom','0px');
  setImp(page,'width','calc(100vw - '+(leftBound+32)+'px)');
  setImp(page,'height','calc(100dvh - '+(topBound+32)+'px)');
 }
 /* 三欄底直接校正到視窗底-16：正式站建議卡曾比日曆/快速記多出約10px
    （下方只剩5），只校正外框不夠；逐欄量底、差多少補多少。 */
 ['.hlu-cal','.hw-aside'].forEach(function(sel){var el=page.querySelector(sel);if(!el)return;
  setImp(el,'height','100%');setImp(el,'margin-top','0px');setImp(el,'margin-bottom','0px');});
 ['.hlu-tl','.hlu-quick'].forEach(function(sel){var el=page.querySelector(sel);if(!el)return;
  el.style.removeProperty('height');setImp(el,'margin-top','0px');setImp(el,'margin-bottom','0px');});
 /* 下方/右方16用實量校正（2026-12-24 使用者桌機截圖下方只剩約12）：
    dvh 與 innerHeight 差、外層 padding、邊框都會讓 calc 少幾px；
    直接量三欄實際底/右緣，差多少把頁高/頁寬扣多少，不靠公式猜。 */
 var colB=0,colR=0;
 ['.hlu-cal','.hw-aside','.hlu-quick'].forEach(function(sel){var el=page.querySelector(sel);if(!el)return;
  var rr=el.getBoundingClientRect();if(rr.bottom>colB)colB=rr.bottom;if(rr.right>colR)colR=rr.right;});
 var dB=colB-(window.innerHeight-16),dR=colR-(window.innerWidth-16);
 if(Math.abs(dB)>0.6&&parFlex){
  var mb=parseFloat(page.style.marginBottom)||0;
  var nmb=Math.max(-32,Math.min(64,mb+dB));
  setImp(page,'margin-bottom',Math.round(nmb*10)/10+'px');}
 else if(Math.abs(dB)>0.6){var ph=parseFloat(getComputedStyle(page).height)||0;
  if(ph>0)setImp(page,'height',Math.round((ph-dB)*10)/10+'px');}
 if(Math.abs(dR)>0.6){var pw=parseFloat(getComputedStyle(page).width)||0;
  if(pw>0)setImp(page,'width',Math.round((pw-dR)*10)/10+'px');}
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
  /* 融合第5批:監看登記 HelmCore 註冊表(同key先卸載、rAF合併),core缺席退回原生。 */
  function observeBox(key, targets, cb, opts) {
    if (window.HelmCore) return window.HelmCore.observe(key, targets, cb, opts);
    var mo = new MutationObserver(cb);
    (Array.isArray(targets) ? targets : [targets]).forEach(function (t) { if (t) mo.observe(t, opts || { childList: true, subtree: true }); });
    return function () { mo.disconnect(); };
  }
observeBox('log-mount',document.documentElement,function(){mount();},{childList:true,subtree:true});
mount();
setInterval(function(){if(logPage()&&!document.hidden)loadEntries().then(renderDynamic);},60000);
window.__helmLogUiux={S:S,selectDate:selectDate,fill:fill};
})();
