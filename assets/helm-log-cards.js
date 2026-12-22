/* 航行日誌：工時建議卡（每人 ECP 過往活動學習）+ 週/月日曆 + 點卡填 + 補滿8h + 同步ECP
   內建頁面內容區、左欄保留；寫入既有 work_entries，走既有 helm-ecp-sync 同步。 */
(function(){
'use strict';
var SUPA='https://lenpbbhwxyyfwgvjcozf.supabase.co';
var ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
function session(){try{var s=JSON.parse(localStorage.getItem('zhuge_ai_os_google_auth_session_v1')||'null');if(!s||!s.access_token)return null;var p=JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(!p.sub||p.exp*1e3<=Date.now()+15e3)return null;return{t:s.access_token,u:p.sub};}catch(e){return null;}}
function api(path,opts){var s=session();if(!s)return Promise.reject(new Error('登入已過期，請重新登入 HELM'));opts=opts||{};var hd={apikey:ANON,Authorization:'Bearer '+s.t};if(opts.body)hd['Content-Type']='application/json';if(opts.prefer)hd.Prefer=opts.prefer;
 return fetch(SUPA+'/rest/v1/'+path,{method:opts.method||'GET',headers:hd,body:opts.body?JSON.stringify(opts.body):undefined,credentials:'omit',cache:'no-store'}).then(function(r){return r.text().then(function(tx){var j=null;try{j=tx?JSON.parse(tx):null;}catch(e){}if(!r.ok)throw new Error((j&&(j.message||j.error))||('資料庫回應 '+r.status));return j;});});}
function ecp(body){var s=session();if(!s)return Promise.reject(new Error('登入已過期'));return fetch(SUPA+'/functions/v1/helm-ecp-sync',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+s.t,'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',cache:'no-store'}).then(function(r){return r.json().catch(function(){return null;}).then(function(j){if(!r.ok||!j)throw new Error((j&&j.error)||('ECP 回應 '+r.status));return j;});});}
function h(tag,props){var e=document.createElement(tag);for(var k in(props||{})){if(k==='cls')e.className=props[k];else if(k==='text')e.textContent=props[k];else if(k==='on'){for(var ev in props.on)e.addEventListener(ev,props.on[ev]);}else if(props[k]!=null)e[k]=props[k];}for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c!=null)e.appendChild(typeof c==='string'?document.createTextNode(c):c);}return e;}
function tpeToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function addDays(ds,n){var d=new Date(ds+'T12:00:00+08:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);}
function monday(ds){var d=new Date(ds+'T12:00:00+08:00');var w=(d.getDay()+6)%7;return addDays(ds,-w);}
var KIND={work:'工時',meeting:'會議',trip:'出差',leave:'請假'};
var S={date:tpeToday(),view:'week',cards:[],source:'',entries:[],monthEntries:[],punches:{},hoursPref:{},msg:'',busy:false,loaded:false};
function prefGet(){return api('helm_ui_prefs?pref_key=eq.log-card-hours&select=value').then(function(j){return j&&j[0]?j[0].value:{};}).catch(function(){return{};});}
function prefSet(v){var s=session();return api('helm_ui_prefs',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:{user_id:s.u,pref_key:'log-card-hours',value:v,updated_at:new Date().toISOString()}}).then(prefGet).then(function(back){if(JSON.stringify(back)!==JSON.stringify(v))throw new Error('預設小時讀回不符');return back;});}
function cardHours(c){var v=S.hoursPref[c.key];return (typeof v==='number'&&v>0)?v:c.defaultHours;}
function loadEntries(){var s=session();var ym=S.date.slice(0,7);
 return Promise.all([
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+S.date+'&deleted_at=is.null&select=id,title,work_date,started_at,ended_at,hours,event_type,ecp_task_name_snapshot&order=started_at.asc'),
  api('work_entries?user_uuid=eq.'+s.u+'&work_date=gte.'+ym+'-01&work_date=lte.'+ym+'-31&deleted_at=is.null&select=work_date,hours,event_type'),
  api('helm_ecp_punch_days?user_uuid=eq.'+s.u+'&work_date=gte.'+ym+'-01&work_date=lte.'+ym+'-31&select=work_date,morning_at').catch(function(){return[];})
 ]).then(function(r){S.entries=r[0]||[];S.monthEntries=r[1]||[];S.punches={};(r[2]||[]).forEach(function(x){if(x.morning_at)S.punches[x.work_date]=x.morning_at;});});}
function totals(){var work=0,leave=0;S.entries.forEach(function(e){if(e.event_type==='LEAVE')leave+=+e.hours||0;else work+=+e.hours||0;});return{work:work,leave:leave,total:work+leave};}
function nextStart(hours){var last=null;S.entries.forEach(function(e){if(e.ended_at){var t=new Date(e.ended_at);if(!last||t>last)last=t;}});
 if(last)return last;return new Date(S.date+'T09:00:00+08:00');}
function insert(card,hours,titleOverride){
 var s=session();var start=nextStart(hours);var end=new Date(start.getTime()+hours*36e5);
 var body={user_uuid:s.u,work_date:S.date,started_at:start.toISOString(),ended_at:end.toISOString(),hours:hours,
  title:titleOverride||card.name,event_type:card.kind==='leave'?'LEAVE':'WORK',status:'completed',source:'suggestion-card',
  ecp_task_name_snapshot:card.kind==='leave'?null:(card.taskName||null)};
 return api('work_entries',{method:'POST',prefer:'return=representation',body:body}).then(function(r){
   if(!r||!r[0]||r[0].title!==body.title)throw new Error('寫入讀回不符');
   return r[0];});}
function syncNow(){return ecp({action:'sync'}).then(function(j){return j.message||'同步完成';}).catch(function(e){return '已填入航行日誌；ECP 同步未完成：'+e.message+'（背景會補同步，也可稍後再按同步）';});}
function fill(card,hours,label){
 if(S.busy)return;S.busy=true;S.msg='填入中…';render();
 insert(card,hours,label).then(function(){return loadEntries();}).then(function(){
   S.msg='已填「'+(label||card.name)+'」'+hours+' 小時，同步 ECP 中…';render();
   return syncNow();
 }).then(function(m){S.msg=m;S.busy=false;return loadEntries().then(render);})
 .catch(function(e){S.msg='填入失敗：'+e.message;S.busy=false;render();});}
function fillTo8(){var t=totals();var diff=Math.round((8-t.total)*2)/2;
 if(diff<=0){S.msg='今天已填 '+t.total+' 小時，不用補。';render();return;}
 var card=S.cards.filter(function(c){return c.kind==='work'||c.kind==='meeting';})[0]||{name:'工時',kind:'work',taskName:''};
 fill(card,diff,card.name);}
function copyYesterday(){if(S.busy)return;var s=session();var y=addDays(S.date,-1);S.busy=true;S.msg='複製昨日中…';render();
 api('work_entries?user_uuid=eq.'+s.u+'&work_date=eq.'+y+'&deleted_at=is.null&select=title,hours,event_type,ecp_task_name_snapshot,started_at&order=started_at.asc')
 .then(function(rows){if(!rows||!rows.length)throw new Error('昨日沒有工時可複製');
   var chain=Promise.resolve();
   rows.forEach(function(r){chain=chain.then(function(){return insert({name:r.title,kind:r.event_type==='LEAVE'?'leave':'work',taskName:r.ecp_task_name_snapshot||''},+r.hours||1);}).then(loadEntries);});
   return chain.then(function(){return rows.length;});})
 .then(function(n){S.msg='已複製昨日 '+n+' 筆，同步 ECP 中…';render();return syncNow();})
 .then(function(m){S.msg=m;S.busy=false;return loadEntries().then(render);})
 .catch(function(e){S.msg='複製失敗：'+e.message;S.busy=false;render();});}
var root=null;
function style(){if(document.getElementById('hlc-css'))return;var st=document.createElement('style');st.id='hlc-css';st.textContent=
'.hlc{margin:14px 0;padding:16px;border-radius:20px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent)}'
+'.hlc h3{margin:0;font-size:18px}.hlc .sub{opacity:.65;font-size:13px;margin:4px 0 12px}'
+'.hlc-seg{display:inline-flex;background:color-mix(in srgb,currentColor 10%,transparent);border-radius:999px;padding:3px;gap:2px}'
+'.hlc-seg button{border:0;background:transparent;color:inherit;border-radius:999px;padding:8px 18px;min-height:40px;font:inherit;cursor:pointer}'
+'.hlc-seg button.on{background:#0a84ff;color:#fff;font-weight:700}'
+'.hlc-week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin:12px 0}'
+'.hlc-day{border:0;background:transparent;color:inherit;border-radius:14px;padding:8px 0;cursor:pointer;font:inherit;min-height:56px}'
+'.hlc-day small{display:block;opacity:.6;font-size:11px}.hlc-day b{font-size:17px}.hlc-day .a{display:block;height:16px;font-size:12px}'
+'.hlc-day.on{background:#0a84ff;color:#fff}.hlc-day .dots{font-size:10px;letter-spacing:2px;color:#30d158}.hlc-day.on .dots{color:#fff}'
+'.hlc-month{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:12px 0}'
+'.hlc-mday{border:0;background:color-mix(in srgb,currentColor 5%,transparent);color:inherit;border-radius:12px;padding:6px 0;cursor:pointer;font:inherit;min-height:52px}'
+'.hlc-mday.on{background:#0a84ff;color:#fff}.hlc-mday.dim{opacity:.3}.hlc-mday .a{font-size:11px;height:14px}.hlc-mday .dots{font-size:9px;letter-spacing:1px;color:#30d158}.hlc-mday.on .dots{color:#fff}'
+'.hlc-bar{height:10px;border-radius:99px;background:color-mix(in srgb,currentColor 12%,transparent);overflow:hidden;margin:8px 0}'
+'.hlc-bar i{display:block;height:100%;background:linear-gradient(90deg,#30d158,#0a84ff);border-radius:99px;transition:width .4s}'
+'.hlc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:10px;margin-top:12px}'
+'.hlc-card{min-width:0;overflow-wrap:anywhere;text-align:left;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 3%,transparent);color:inherit;border-radius:16px;padding:12px;cursor:pointer;font:inherit}'
+'.hlc-card:active{transform:scale(.98)}.hlc-card b{display:block;font-size:15px;line-height:1.35}.hlc-card small{opacity:.65}'
+'.hlc-tag{display:inline-block;font-size:11px;padding:2px 8px;border-radius:99px;background:color-mix(in srgb,#0a84ff 18%,transparent);margin-bottom:6px}'
+'.hlc-tag.trip{background:color-mix(in srgb,#ff9f0a 25%,transparent)}.hlc-tag.leave{background:color-mix(in srgb,#bf5af2 25%,transparent)}'
+'.hlc-step{display:flex;align-items:center;gap:4px;margin-top:10px;flex-wrap:wrap}.hlc-step button{width:36px;height:40px;flex:0 0 36px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit;font-size:18px;cursor:pointer}'
+'.hlc-step input{width:46px;text-align:center;font:inherit;padding:8px 2px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;color:inherit}'
+'.hlc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.hlc-actions button{border:0;border-radius:999px;padding:11px 18px;min-height:44px;font:inherit;font-weight:600;cursor:pointer;background:#0a84ff;color:#fff}'
+'.hlc-actions button.alt{background:color-mix(in srgb,currentColor 12%,transparent);color:inherit}'
+'.hlc-msg{font-size:13px;margin-top:10px;min-height:18px}.hlc-tl{margin-top:10px;font-size:14px}.hlc-tl div{padding:6px 0;border-top:1px solid color-mix(in srgb,currentColor 10%,transparent)}'
+'@media(max-width:640px){.hlc-grid{grid-template-columns:1fr 1fr}.hlc{padding:14px}}';
 document.head.appendChild(st);}
function dotsFor(ds){var n=0,hrs=0;S.monthEntries.forEach(function(e){if(e.work_date===ds){n++;hrs+=+e.hours||0;}});return{ n:n,hrs:hrs};}
function render(){
 if(!root)return;root.innerHTML='';
 var t=totals();
 var head=h('div',null,h('h3',{text:'工時建議卡'}),
  h('p',{cls:'sub',text:(S.source==='ecp'?'依你自己的 ECP 過往活動學的，點一下就填。':'依你航行日誌過往紀錄學的，點一下就填。')+'出差、請假都有，每張卡預設小時可調。'}));
 var seg=h('div',{cls:'hlc-seg'},
  h('button',{text:'週',cls:S.view==='week'?'on':'',on:{click:function(){S.view='week';render();}}}),
  h('button',{text:'月',cls:S.view==='month'?'on':'',on:{click:function(){S.view='month';render();}}}),
  h('button',{text:'回到今天',on:{click:function(){S.date=tpeToday();loadEntries().then(render);}}}));
 head.appendChild(seg);root.appendChild(head);
 // calendar
 if(S.view==='week'){
   var mon=monday(S.date),wk=h('div',{cls:'hlc-week'});
   ['一','二','三','四','五','六','日'].forEach(function(w,i){var ds=addDays(mon,i);var d=dotsFor(ds);
     wk.appendChild(h('button',{cls:'hlc-day'+(ds===S.date?' on':''),on:{click:function(){S.date=ds;loadEntries().then(render);}}},
       h('small',{text:'週'+w}),h('b',{text:String(+ds.slice(8))}),
       h('span',{cls:'a',text:S.punches[ds]?'⚓':''}),
       h('span',{cls:'dots',text:d.n?'●'.repeat(Math.min(4,d.n)):''})));});
   root.appendChild(wk);
 }else{
   var ym=S.date.slice(0,7),first=ym+'-01',start=monday(first),mo=h('div',{cls:'hlc-month'});
   ['一','二','三','四','五','六','日'].forEach(function(w){mo.appendChild(h('div',{text:w,style:'text-align:center;opacity:.6;font-size:12px'}));});
   for(var i=0;i<42;i++){var ds=addDays(start,i);var d=dotsFor(ds);
     (function(ds,d){mo.appendChild(h('button',{cls:'hlc-mday'+(ds===S.date?' on':'')+(ds.slice(0,7)!==ym?' dim':''),on:{click:function(){S.date=ds;loadEntries().then(render);}}},
       h('b',{text:String(+ds.slice(8))}),h('div',{cls:'a',text:S.punches[ds]?'⚓':''}),
       h('div',{cls:'dots',text:d.hrs?('●'.repeat(Math.min(4,Math.ceil(d.hrs/2)))+' '+d.hrs+'h'):''})));})(ds,d);}
   root.appendChild(mo);
 }
 var prog=h('div',null,h('b',{text:S.date+' 已填 '+t.total+' / 8 小時'+(t.leave?'（工時 '+t.work+'＋請假 '+t.leave+'）':'')+(t.total<8?'，還差 '+(Math.round((8-t.total)*10)/10)+' 小時':'，滿了 ✓')}));
 var bar=h('div',{cls:'hlc-bar'});var fillEl=h('i');fillEl.style.width=Math.min(100,t.total/8*100)+'%';bar.appendChild(fillEl);prog.appendChild(bar);
 root.appendChild(prog);
 var grid=h('div',{cls:'hlc-grid'});
 S.cards.forEach(function(c){
   var hrs=cardHours(c);
   var inp=h('input',{type:'number',value:hrs,min:0.5,max:24,step:0.5});inp.setAttribute('aria-label',c.name+' 預設小時');
   function saveHrs(v){v=Math.min(24,Math.max(0.5,Math.round(v*2)/2));inp.value=v;var next=Object.assign({},S.hoursPref);next[c.key]=v;
     prefSet(next).then(function(back){S.hoursPref=back;S.msg='「'+c.name+'」預設改為 '+v+' 小時（已存，換裝置也在）';render();})
     .catch(function(e){S.msg='預設儲存失敗：'+e.message;render();});}
   var step=h('div',{cls:'hlc-step'},
     h('button',{text:'−','aria-label':'減少預設小時',on:{click:function(ev){ev.stopPropagation();saveHrs((+inp.value||hrs)-0.5);}}}),
     inp,h('span',{text:'小時'}),
     h('button',{text:'＋','aria-label':'增加預設小時',on:{click:function(ev){ev.stopPropagation();saveHrs((+inp.value||hrs)+0.5);}}}));
   inp.addEventListener('click',function(ev){ev.stopPropagation();});
   inp.addEventListener('change',function(){saveHrs(+inp.value||hrs);});
   var card=h('div',{cls:'hlc-card',role:'button',tabIndex:0,on:{click:function(){fill(c,+inp.value||hrs);},
     keydown:function(ev){if(ev.key==='Enter')fill(c,+inp.value||hrs);}}},
     h('span',{cls:'hlc-tag '+c.kind,text:KIND[c.kind]||'工時'}),
     h('b',{text:c.name}),
     h('small',{text:(c.count?('過去用過 '+c.count+' 次・通常 '+c.usualStart):'固定卡・通常 '+(c.usualStart||'09:00'))+(c.taskName?'・'+c.taskName:'')}),
     step,h('small',{text:'點卡片就填入並同步 ECP'}));
   grid.appendChild(card);
 });
 root.appendChild(grid);
 root.appendChild(h('div',{cls:'hlc-actions'},
   h('button',{text:'一鍵補滿 8 小時',on:{click:fillTo8}}),
   h('button',{cls:'alt',text:'複製昨日整天',on:{click:copyYesterday}}),
   h('button',{cls:'alt',text:'同步 ECP',on:{click:function(){S.msg='同步中…';render();syncNow().then(function(m){S.msg=m;render();});}}}),
   h('button',{cls:'alt',text:'重新學我的 ECP 活動',on:{click:function(){loadCards(true);}}})));
 if(S.entries.length){var tl=h('div',{cls:'hlc-tl'});S.entries.forEach(function(e){
   tl.appendChild(h('div',{text:(e.started_at?new Date(e.started_at).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}):'')+'　'+e.title+'　'+e.hours+' 小時'+(e.event_type==='LEAVE'?'（請假，不套任務）':'')}));});
  root.appendChild(tl);}
 root.appendChild(h('p',{cls:'hlc-msg',text:S.msg}));
}
function loadCards(force){
 S.msg='讀你 ECP 過往活動中…';render();
 return ecp({action:'suggestion_cards'}).then(function(j){S.cards=j.cards||[];S.source=j.source||'';S.msg='';render();})
 .catch(function(e){
   // ECP 未連/失敗：固定卡仍可用，不擋填工時
   S.cards=[{key:'trip-default',name:'出差',kind:'trip',count:0,defaultHours:8,usualStart:'09:00',taskName:''},
            {key:'leave-default',name:'請假',kind:'leave',count:0,defaultHours:8,usualStart:'09:00',taskName:''},
            {key:'work-default',name:'工時',kind:'work',count:0,defaultHours:8,usualStart:'09:00',taskName:''}];
   S.source='';S.msg='ECP 活動暫時讀不到（'+e.message+'），先給固定卡，填工時不受影響。';render();});}
function mount(){
 var page=document.querySelector('.hw-page');if(!page||document.getElementById('helm-log-cards'))return;
 style();root=h('section',{cls:'hlc',id:'helm-log-cards'});page.insertBefore(root,page.firstChild);
 if(!S.loaded){S.loaded=true;prefGet().then(function(v){S.hoursPref=v||{};return loadEntries();}).then(function(){render();return loadCards();});}
 else render();
}
new MutationObserver(function(){mount();}).observe(document.documentElement,{childList:true,subtree:true});
mount();
window.__helmLogCards={S:S,render:render,fill:fill,fillTo8:fillTo8};
})();
