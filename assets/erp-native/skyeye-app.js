(function(){
  'use strict';
  const BRIDGE_URL='https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/zg-ledger-bridge';
  const SUPABASE_URL='https://lenpbbhwxyyfwgvjcozf.supabase.co';
  const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ';
  // The release flag can stop this ERP login path without restoring multi-session fallback.
  const ERP_CANONICAL_LOGIN_V1=true;
  const canonical=window.ErpCanonicalSession.create({storage:localStorage,locks:navigator.locks,renew:async refreshToken=>{
    const response=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:SUPABASE_ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refreshToken}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
    return response.ok ? response.json() : null;
  }});
  const LOGIN_URL='https://qqweasdzxc.github.io/HELM/';
  const READ_TABS={assets:'資產',seats:'座位圖',sessions:'盤點場次',observations:'現場觀察',records:'盤點紀錄',movements:'流轉紀錄',sites:'位置表'};
  const state={mode:'mobile',mobilePage:'today',desktopPage:'today',loaded:false,loadError:'',failureKind:'',token:null,sessionPresent:false,sessionStale:false,sessionName:'',requestGeneration:0,authVersion:0,authSession:null,authAccount:'',inventorySession:null,scanTargetOverride:null,selectedSite:'',mapSite:'',selectedMapId:'',selectedSeat:null,selectedAsset:'',assetSearch:'',manualScanCode:'',statusFilter:'all',filter:'all',assets:[],sessions:[],observations:[],records:[],movements:[],batches:[],sites:[],seatMaps:[],seatBindings:[],raw:{},loans:[],loansLoaded:false,loansError:'',loanCode:'',loanPick:'',loanMsg:'',loanBusy:false,loanBorrower:'',loanDue:'',loanNote:'',loanHistory:false};
  const $=id=>window.__erpR.getElementById(id);
  const placeKey=p=>JSON.stringify([p.map,p.site,p.zone,p.seat,p.sessionId]);
  let previousSealContext=null;
  function clearSealContext(){if(previousSealContext)scanFlow.positionInput.dismissPreview(previousSealContext);previousSealContext=null;}
  function seatSealPanel(place){if(!place||!place.sessionId)return '';previousSealContext=place;return '<div class="desktop-seat-seal" data-seal-place="'+esc(placeKey(place))+'">'+scanFlow.positionInput.html(place,{showNotes:false,showOpen:false})+'</div>';}
  const ZONE_ALIASES={'航空城堡 / F 教室':'航空城堡 / F 菲律賓教室','航空城堡 / G 教室':'航空城堡 / G 印尼教室','航空城堡 / H 教室':'航空城堡 / H 泰國教室','航空城堡 / I 教室':'航空城堡 / I 越南教室','航空城堡 / 13F':'航空城堡 / V 13F(全)'};
  const canonZone=z=>ZONE_ALIASES[String(z||'').trim()]||String(z||'').trim();
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const emptyState=(title,message)=>'<div class="empty-state"><span class="eyebrow demo">示意</span><strong>'+esc(title)+'</strong>'+esc(message)+'</div>';
  const csvRows=values=>(Array.isArray(values)?values:[]).slice(1).filter(row=>Array.isArray(row)&&row.some(cell=>String(cell==null?'':cell).trim()!==''));
  function rowObject(headers,row){const out={};(headers||[]).forEach((key,i)=>{const name=String(key||'').trim();if(name&&!Object.prototype.hasOwnProperty.call(out,name))out[name]=row[i]==null?'':row[i]});return out}
  function value(obj,names){for(const name of names){if(obj&&obj[name]!=null&&String(obj[name]).trim()!=='')return String(obj[name]).trim()}return''}
  function parseSnapshot(raw){try{const parsed=JSON.parse(raw||'{}');return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}}catch{return{}}}
  function snapshotLocation(snapshot){const sources=snapshot&&snapshot.sources;if(sources&&typeof sources==='object'){for(const key of Object.keys(sources)){const row=sources[key]||{};const found=value(row,['位置','區域','地點位置','樓層']);if(found)return found}}return value(snapshot,['位置','區域','地點位置'])}
  function parseAssets(values){const headers=values[0]||[];return csvRows(values).map(row=>{const o=rowObject(headers,row),snapshot=parseSnapshot(value(o,['舊帳快照']));return{code:value(o,['資產編號','編號','資產代碼']),name:value(o,['名稱','設備名稱']),model:value(o,['型號','型號規格']),serial:value(o,['序號','S/N','S-N','廠商序號']),seat:value(o,['對應座位編號','座位編號']),site:value(o,['據點']),zone:canonZone(value(o,['區域','位置','地點位置'])),owner:value(o,['保管人','使用人']),project:value(o,['專案']),status:value(o,['狀態']),brand:value(o,['品牌']),type:value(o,['類型']),legacyKey:value(o,['舊帳記錄鍵']),legacySource:value(o,['舊帳出處']),legacySnapshot:snapshot,oldZone:snapshotLocation(snapshot),raw:o}}).filter(item=>item.code)}
  function parseSessions(values){const headers=values[0]||[];return csvRows(values).map(row=>{const o=rowObject(headers,row);return{id:value(o,['場次鍵']),site:value(o,['據點']),zone:canonZone(value(o,['區域'])),startedAt:value(o,['開始時間']),status:value(o,['狀態']),operator:value(o,['經手人']),raw:o}}).filter(item=>item.id)}
  function parseRecords(values){const headers=values[0]||[];return csvRows(values).map(row=>{const o=rowObject(headers,row);return{sessionId:value(o,['場次鍵']),code:value(o,['資產編號','編號']),status:value(o,['判定']),site:value(o,['現場據點']),zone:canonZone(value(o,['現場區域'])),at:value(o,['時間']),count:value(o,['次數']),decision:value(o,['處置']),operator:value(o,['經手人']),raw:o}}).filter(item=>item.sessionId||item.code)}
  function parseObservations(values){const headers=values[0]||[];return csvRows(values).map(row=>{const o=rowObject(headers,row);return{epoch:String(row[15]||''),id:value(o,['觀察鍵']),sessionId:value(o,['場次鍵']),site:value(o,['據點']),zone:canonZone(value(o,['區域'])),map:value(o,['圖版本']),seat:value(o,['座位編號']),label:value(o,['標籤狀態']),scanRaw:value(o,['掃碼原文']),serial:value(o,['設備序號']),model:value(o,['型號']),note:value(o,['備註']),scannedAt:value(o,['掃描時間']),savedAt:value(o,['保存時間']),verification:value(o,['核對狀態']),raw:o}}).filter(item=>item.id||item.sessionId||item.serial||item.scanRaw)}
  function observationRecord(o){const candidates=[o.serial,o.scanRaw].filter(Boolean),asset=state.assets.find(a=>candidates.includes(a.code)||candidates.includes(a.serial));const map=state.seatMaps.find(m=>m.id===o.map&&m.site===o.site&&m.zone===o.zone);const seat=map&&(map.seats||[]).find(item=>Number(item.number)===Number(o.seat));const inferred=candidates.length?null:assetAtSeat(map,seat);return{sessionId:o.sessionId,code:(asset&&asset.code)||(inferred&&inferred.code)||o.serial||o.scanRaw||(o.seat?'座位 '+o.seat:''),status:o.label||'現場觀察',decision:o.verification,site:o.site,zone:o.zone,at:o.scannedAt||o.savedAt,raw:o.raw,observation:o}}
  function parseMovements(values){const headers=values[0]||[];return csvRows(values).map(row=>{const o=rowObject(headers,row);return{id:value(o,['事件鍵']),at:value(o,['日期']),type:value(o,['事件類型']),code:value(o,['資產編號','編號']),from:value(o,['來自地點']),to:value(o,['至地點']),quantity:value(o,['數量']),operator:value(o,['經手人']),note:value(o,['備註']),raw:o}}).filter(item=>item.id||item.code)}
  function parseBatches(values){const headers=values[0]||[],rows=csvRows(values).map(row=>rowObject(headers,row)),map=new Map();for(const o of rows){const type=value(o,['行別']),id=value(o,['批次鍵']);if(!id)continue;let batch=map.get(id);if(!batch){batch={id,po:'',vendor:'',brand:'',model:'',status:'',serials:[],raw:o};map.set(id,batch)}if(type==='批次'||!type){Object.assign(batch,{po:value(o,['PO','PO編號']),vendor:value(o,['廠商']),brand:value(o,['品牌']),model:value(o,['型號']),status:value(o,['狀態'])||batch.status,raw:o})}if(type==='明細'||value(o,['序號'])){const serial=value(o,['序號']);if(serial)batch.serials.push({serial,state:value(o,['狀態']),receivedAt:value(o,['到貨時間']),assetCode:value(o,['登記編號'])})}}return[...map.values()]}
  function validSeatMap(map){return!!(map&&typeof map==='object'&&Array.isArray(map.cells)&&Array.isArray(map.seats)&&Number(map.width)>0&&Number(map.height)>0&&map.cells.length<=6000&&map.seats.length<=500)}
  function parseSeatMaps(values){
    const entries=[],seen=new Set(),parts=new Map(),maps=new Map(),bindings=[];
    for(const row of csvRows(values)){
      const id=String(row[0]||''),kind=String(row[1]||''),version=String(row[2]||''),site=String(row[3]||''),zone=canonZone(row[4]);
      if(!id||seen.has(id))continue;seen.add(id);
      let data;try{data=JSON.parse(String(row[7]||'{}'))}catch{continue}
      entries.push({id,kind,version,site,zone,seat:row[5],code:String(row[6]||''),data});
      if(kind==='part'&&typeof data.text==='string'&&data.text.length<=12000)parts.set(id,{version,site,zone,text:data.text});
    }
    for(const entry of entries){
      const {id,kind,version,site,zone,data}=entry;
      if(kind==='binding'||kind==='placement'){bindings.push({id,version,site,zone,seat:Number(entry.seat),code:entry.code,data});continue}
      if(kind!=='map'||!version||!site||!zone)continue;
      try{
        let map=data;
        if(Array.isArray(data.parts)){
          if(!data.parts.length||data.parts.length>60||new Set(data.parts).size!==data.parts.length)continue;
          const text=data.parts.map(partId=>{const part=parts.get(partId);if(!part||part.version!==version||part.site!==site||part.zone!==zone)throw Error('map-part');return part.text}).join('');
          map=JSON.parse(text);
        }
        if(!validSeatMap(map))continue;
        maps.set(site+'\u0000'+zone,Object.assign({},map,{id:version,site,zone}));
      }catch{}
    }
    const result=[...maps.values()];
    result.sort((a,b)=>a.site.localeCompare(b.site,'zh-Hant')||(zoneCode(a)||'Z').localeCompare(zoneCode(b)||'Z')||a.zone.localeCompare(b.zone,'zh-Hant'));
    return{maps:result,bindings};
  }
  function zoneCode(map){for(const raw of [map.zone,map.sourceSheet,map.title,map.name]){const text=String(raw||'').trim();const match=text.match(/(?:^|[^A-Z])([A-V])(?:\s*區|[ /・-]|$)/);if(match)return match[1]}return''}
  function parseSites(values){const headers=values[0]||[];const map=new Map();for(const row of csvRows(values)){const o=rowObject(headers,row),site=value(o,['據點']),zone=canonZone(value(o,['區域']));if(!site)continue;if(!map.has(site))map.set(site,new Set());if(zone)map.get(site).add(zone)}return[...map].map(([site,areas])=>({site,areas:[...areas]}))}
  function siteNames(){const names=new Set();state.sites.forEach(s=>names.add(s.site));state.assets.forEach(a=>a.site&&names.add(a.site));state.seatMaps.forEach(m=>m.site&&names.add(m.site));return[...names]}
  function displaySite(site){return({'台北重北':'台北・重慶北','台北永春':'台北・永春','桃園蘆竹':'桃園・蘆竹・航空城堡'})[site]||site||'未標示據點'}
  function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function parseWhen(s){const str=String(s||''),m=str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?/);if(!m)return null;let d;if(m[4]===undefined)d=new Date(+m[1],+m[2]-1,+m[3]);else if(m[7])d=new Date(str);else d=new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);return isNaN(d)?null:d}
  function dateOf(s){const d=parseWhen(s);return d?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):''}
  function timeOf(s){const d=parseWhen(s);return d&&s&&/[T ]\d{1,2}:/.test(String(s))?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):''}
  function floorSortKey(zone){const z=String(zone||'');let m=z.match(/B\s*(\d+)\s*F/i);if(m)return -Number(m[1]);m=z.match(/(\d+)\s*F/i);if(m)return Number(m[1]);return 0}
  function todayGroups(){if(!state.loaded)return[];const today=todayKey(),byCode=new Map(state.assets.map(a=>[a.code,a])),groups=new Map(),seen=new Set();const add=(code,zone,site,at,name,model)=>{if(!code||seen.has(code)||dateOf(at)!==today)return;seen.add(code);const a=byCode.get(code);const key=(site||'')+' / '+(zone||'\u672a\u6a19\u793a\u5340\u57df');if(!groups.has(key))groups.set(key,{site:site||'',zone:zone||'',items:[]});groups.get(key).items.push({code,name:name||(a&&a.name)||'',model:model||(a&&a.model)||'',at:at||''})};state.records.forEach(r=>add(r.code,r.zone,r.site,r.at));state.observations.map(observationRecord).forEach(r=>add(r.code,r.zone,r.site,r.at));state.assets.forEach(a=>{const src=value(a.raw,['\u4f86\u6e90']),created=value(a.raw,['\u5efa\u7acb\u6642\u9593']);if(String(src||'').indexOf('\u76e4\u9ede')>=0)add(a.code,a.zone,a.site,created,a.name,a.model)});const list=[...groups.values()].map(g=>{g.items.sort((x,y)=>String(y.at).localeCompare(String(x.at)));return g}).sort((a,b)=>(floorSortKey(b.zone)-floorSortKey(a.zone))||String(a.zone).localeCompare(String(b.zone),'zh-Hant'));return list}
  function renderTodayGroups(){const groups=todayGroups(),total=groups.reduce((n,g)=>n+g.items.length,0);if(!state.loaded||!total)return'';return'<div class="card"><div class="card-heading"><h3>\u4eca\u5929\u76e4\u9ede\u7d50\u679c</h3><span class="subtle">'+total+' \u53f0 \u00b7 '+groups.length+' \u500b\u5340\u57df</span></div>'+groups.map(g=>'<div style="border-top:1px solid #e4ece9;padding:10px 0 6px"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><strong>'+esc(displaySite(g.site))+' \u00b7 '+esc(displayZone(g.zone))+'</strong><span class="subtle">'+g.items.length+' \u53f0</span></div>'+g.items.map(item=>'<div class="item-row"><div class="row-copy"><strong>'+esc(item.name||item.code)+' \u00b7 '+esc(item.code)+'</strong><small>'+esc(item.model)+'\u3000'+esc(timeOf(item.at))+'</small></div></div>').join('')+'</div>').join('')+'</div>'}
  function displayZone(zone){return String(zone||'').replace(/^航空城堡\s*\/\s*/,'')||'未標示區域'}
  function mapsForSite(site){return state.seatMaps.filter(m=>m.site===site)}
  function getMap(id){return state.seatMaps.find(m=>m.id===id)||null}
  function activeSessions(site=state.selectedSite){if(!site)return[];const matches=state.sessions.filter(s=>s.site===site).sort((a,b)=>String(a.startedAt).localeCompare(String(b.startedAt)));const ongoing=matches.filter(s=>/進行中/.test(s.status));return ongoing.length?ongoing:matches.slice(-1)}
  function activeSession(){return activeSessions().slice().sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt)))[0]||null}
  function activeRecords(site=state.selectedSite){const ids=new Set(activeSessions(site).map(s=>s.id)),saved=state.records.filter(r=>ids.has(r.sessionId)),observed=state.observations.filter(o=>ids.has(o.sessionId)).map(observationRecord).filter(r=>r.code);return saved.concat(observed)}
  function latestRecords(records){const latest=new Map();for(const record of records){if(!record.code)continue;const prior=latest.get(record.code);if(!prior||String(record.at||'')>=String(prior.at||''))latest.set(record.code,record)}return[...latest.values()]}
  function assetForCode(code){return state.assets.find(a=>a.code===code)||null}
  function assetAtSeat(map,seat){if(!map||!seat)return null;const direct=state.assets.find(a=>a.site===map.site&&a.zone===map.zone&&[seat.code,seat.rawLabel,String(seat.number)].includes(a.seat));if(direct)return direct;const binding=state.seatBindings.find(b=>b.site===map.site&&b.zone===map.zone&&b.version===map.id&&b.seat===Number(seat.number));return binding?assetForCode(binding.code):null}
  function mismatch(record,asset){if(!record)return false;if(/待決定|待確認|待核對|差異|異常/.test((record.status||'')+' '+(record.decision||'')))return true;if(!asset)return false;return!!((record.site&&asset.site&&record.site!==asset.site)||(record.zone&&asset.zone&&record.zone!==asset.zone))}
  function counts(site=state.selectedSite){if(!state.loaded)return null;const assets=state.assets.filter(a=>a.site===site),valid=new Set(assets.map(a=>a.code)),records=latestRecords(activeRecords(site)),scanned=new Set(records.map(r=>r.code).filter(code=>valid.has(code))),pending=new Set(records.filter(r=>mismatch(r,assetForCode(r.code))).map(r=>r.code));return{scanned:scanned.size,total:assets.length,decide:pending.size}}
  function recentAssets(){const assets=new Map(state.assets.map(a=>[a.code,a]));return activeRecords().slice().sort((a,b)=>String(b.at).localeCompare(String(a.at))).map(record=>Object.assign({},assets.get(record.code)||{code:record.code,name:record.model||'現場觀察',model:record.model||'',site:record.site,zone:record.zone,owner:''},{observedSite:record.site,observedZone:record.zone,recordStatus:record.status,recordAt:record.at,decisionRecord:record})).slice(0,8)}
  function decisionAssets(){return latestRecords(activeRecords()).filter(record=>mismatch(record,assetForCode(record.code))).map(record=>Object.assign({},assetForCode(record.code)||{code:record.code,name:record.model||'現場觀察',model:record.model||'',legacySnapshot:{}},{observedSite:record.site,observedZone:record.zone,decisionRecord:record}))}
  function statusGroupOf(a){const s=String(a.status||'');if(s==='使用中')return'using';if(s.indexOf('待移回')===0)return'move';if(s.indexOf('待查')===0)return'pending';if(s.indexOf('汰換')===0)return'retire';return'other'}function statusFilterPills(){return'<div class="pill-row" style="margin-bottom:13px">'+[['all','全部'],['using','使用中'],['move','待移回'],['pending','待查'],['retire','汰換']].map(f=>'<button class="pill-filter '+(state.statusFilter===f[0]?'active':'')+'" data-sfilter="'+f[0]+'">'+f[1]+'</button>').join('')+'</div>'}function assetRows(){const q=state.assetSearch.trim().toLowerCase();return state.assets.filter(a=>(state.statusFilter==='all'||statusGroupOf(a)===state.statusFilter)&&(!q||[a.code,a.serial,a.name,a.model,a.owner,a.site,a.zone].some(v=>String(v||'').toLowerCase().includes(q))))}
  function currentSeatSelection(){if(!state.selectedSeat)return null;const map=getMap(state.selectedSeat.mapId);if(!map)return null;const seat=(map.seats||[]).find(s=>Number(s.number)===Number(state.selectedSeat.number));return seat?{map,seat,asset:assetAtSeat(map,seat)}:null}
  function failToEmpty(error,kind){clearSealContext();state.loaded=false;state.loadError=String(error&&error.message||'讀取失敗');state.failureKind=kind||(error&&(error.name==='TypeError'||/Failed to fetch/i.test(error.message||''))?'network':'read');state.token=null;state.inventorySession=null;state.scanTargetOverride=null;state.authSession=null;state.authAccount='';state.assets=[];state.sessions=[];state.observations=[];state.records=[];state.movements=[];state.batches=[];state.sites=[];state.seatMaps=[];state.seatBindings=[];state.raw={};state.loans=[];state.loansLoaded=false;state.loanPick='';stopLoanCamera(false);state.selectedAsset='';state.selectedSeat=null;render()}
  let refreshTimer=null;
  function tokenExpiring(){return (state.authStamp?.expiresAt||0)<Date.now()+120000}
  function scheduleTokenRefresh(){if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(!state.sessionStale)void loadExistingSession()},Math.min(1800000,Math.max(30000,(state.authStamp?.expiresAt||0)-Date.now()-120000)))}
  function sessionCurrent(stamp){return canonical.same(stamp,canonical.snapshot())}
  function applySession(stamp){state.authStamp=stamp;state.authSession=stamp.sess;state.authAccount=stamp.account;state.token=stamp.token;state.sessionName=String(stamp.sess.user?.email||stamp.sess.email||stamp.sess.name||'')}
  async function readBridgeTab(token,tab){const url=BRIDGE_URL+'?action=read&tab='+encodeURIComponent(tab);const response=await fetch(url,{method:'GET',headers:{Authorization:'Bearer '+token,'x-zg-erp-protocol':'shared-round-v1'}});if(!response.ok){const error=Error('唯讀資料讀取失敗（'+tab+' · HTTP '+response.status+'）');error.status=response.status;throw error}const body=await response.json();if(!body||!Array.isArray(body.header)||!Array.isArray(body.rows))throw Error('唯讀資料回應格式不符（'+tab+'）');return[body.header,...body.rows]}
  async function loadBridgeData(token,generation){const wasLoaded=state.loaded;const keys=Object.keys(READ_TABS),results=await window.HelmRefresh.run('skyeye','session-data',()=>Promise.allSettled(keys.map(key=>readBridgeTab(token,READ_TABS[key]))),{current:()=>generation===state.requestGeneration&&!state.sessionStale,skipped:[]}),rejected=results.filter(result=>result.status==='rejected'),authError=rejected.find(result=>result.reason&&result.reason.status===401);if(authError)throw authError.reason;if(rejected.length)throw rejected[0].reason;if(results.length!==keys.length)return;const values=results.map(result=>result.value),raw={};keys.forEach((key,i)=>raw[key]=values[i]);const parsedMaps=parseSeatMaps(raw.seats);if(generation!==state.requestGeneration||state.sessionStale||!state.sessionPresent||!sessionCurrent(state.authStamp))return;state.raw=raw;state.assets=parseAssets(raw.assets);state.sessions=parseSessions(raw.sessions);state.observations=parseObservations(raw.observations);state.records=parseRecords(raw.records);state.movements=parseMovements(raw.movements);state.batches=[];state.sites=parseSites(raw.sites);state.seatMaps=parsedMaps.maps;state.seatBindings=parsedMaps.bindings;state.loaded=true;state.loadError='';state.failureKind='';const names=siteNames();if(!names.includes(state.selectedSite))state.selectedSite=names.find(name=>name==='桃園蘆竹')||names[0]||'';if(!wasLoaded){state.selectedAsset='';state.selectedSeat=null;} if(!window.__erpR.activeElement?.matches('input,textarea,select,[contenteditable]'))render();}
  async function loadExistingSession(){
    const generation=++state.requestGeneration, prior=state.authStamp;
    let active=ERP_CANONICAL_LOGIN_V1?canonical.snapshot():null;
    const running=()=>generation===state.requestGeneration&&!state.sessionStale;
    if(!active){scanFlow.authChanged();state.authVersion++;state.sessionPresent=false;state.sessionStale=!!prior;failToEmpty(Error('請重新登入 HELM'),'none');return}
    if(prior&&!canonical.same(prior,active)){
      scanFlow.authChanged();state.authVersion++;state.authStamp=null;state.sessionPresent=false;state.sessionStale=true;failToEmpty(Error('登入帳號已變更，請重新開啟天眼鑑庫'),'auth');return;
    }
    if(!prior)state.authVersion++;
    state.authStamp=active;
    state.sessionPresent=true;state.sessionStale=false;state.failureKind='loading';render();
    try{
      if(active.expiresAt<Date.now()+120000)active=await canonical.refresh(active,running);
      if(!running())return;
      if(!active||!sessionCurrent(active))throw Object.assign(Error('登入已變更或到期，請重新登入'),{status:401});
      applySession(active);
      try{await loadBridgeData(active.token,generation)}catch(error){
        if(error.status!==401||!running()||!sessionCurrent(active))throw error;
        active=await canonical.refresh(active,running);
        if(!active||!running()||!sessionCurrent(active))throw error;
        applySession(active);await loadBridgeData(active.token,generation);
      }
      if(!running()||!sessionCurrent(active))return;
      void scanFlow.loadObservations();void loadLoans();scheduleTokenRefresh();
    }catch(error){
      if(!running())return;
      if(error.status===401){scanFlow.authChanged();state.authVersion++;}
      failToEmpty(error,error.status===401?'auth':error.name==='TypeError'?'network':'read');
      if(error.status===403)window.dispatchEvent(new Event('helm-skyeye-denied'));
    }
  }

  function applyAdapterRead(tab,result){const key={"資產":'assets',"盤點場次":'sessions',"盤點紀錄":'records',"座位圖":'seats',"現場觀察":'observations',"位置表":'sites',"流轉紀錄":'movements'}[tab];if(!key)return;state.raw[key]=[result.header.slice(),...result.rows.map(row=>row.slice())];if(key==='assets')state.assets=parseAssets(state.raw.assets);else if(key==='sessions')state.sessions=parseSessions(state.raw.sessions);else if(key==='records')state.records=parseRecords(state.raw.records);else if(key==='observations')state.observations=parseObservations(state.raw.observations);else if(key==='sites')state.sites=parseSites(state.raw.sites);else if(key==='movements')state.movements=parseMovements(state.raw.movements);else if(key==='seats'){const parsed=parseSeatMaps(state.raw.seats);state.seatMaps=parsed.maps;state.seatBindings=parsed.bindings}}
  function putBridgeRow(key,rowNumber,row){const values=state.raw[key]||(state.raw[key]=[]),index=Number(rowNumber)-1;if(index>0&&Number.isInteger(index)){while(values.length<=index)values.push([]);values[index]=row.slice()}else values.push(row.slice())}
  function applyScanResult(body,intent){putBridgeRow('assets',body.assetRow,body.asset);putBridgeRow('records',body.recordRow,body.record);if(body.binding&&Array.isArray(state.raw.seats)&&!state.raw.seats.some(row=>row[0]===body.binding[0]))state.raw.seats.push(body.binding.slice());state.assets=parseAssets(state.raw.assets);state.records=parseRecords(state.raw.records);const parsed=parseSeatMaps(state.raw.seats||[]);state.seatMaps=parsed.maps;state.seatBindings=parsed.bindings}
  function afterSharedSession(session,row){state.inventorySession=session;const rows=Array.isArray(state.raw.sessions)?state.raw.sessions:[];const existing=rows.findIndex((item,index)=>index>0&&item[0]===session.id);if(existing>0)rows[existing]=row.slice();else rows.push(row.slice());state.raw.sessions=rows;state.sessions=parseSessions(rows);state.selectedSite=session.site}
  function getScanTarget(){if(state.scanTargetOverride)return Object.assign({},state.scanTargetOverride);const selection=currentSeatSelection();if(!selection)return null;const area=window.ErpLocationSeed?.isSite(selection.map.site)?window.ErpLocationSeed.areaTargetForKey?.(selection.map.zone):null;if(area)return Object.assign({},area);const place=JSON.stringify([selection.map.id,selection.map.site,selection.map.zone,Number(selection.seat.number)]);const input=window.ErpPositionInputCore?.reduceInputs((state.raw.seats||[]).slice(1)).current.get(place);return{map:selection.map.id,site:selection.map.site,seat:Number(selection.seat.number),inputEpoch:input?.epoch||''}}

  function getScanTarget(){if(state.scanTargetOverride)return Object.assign({},state.scanTargetOverride);const selection=currentSeatSelection();if(!selection)return null;const area=window.ErpLocationSeed?.isSite(selection.map.site)?window.ErpLocationSeed.areaTargetForKey?.(selection.map.zone):null;if(area)return Object.assign({},area);const place=JSON.stringify([selection.map.id,selection.map.site,selection.map.zone,Number(selection.seat.number)]);const input=window.ErpPositionInputCore?.reduceInputs((state.raw.seats||[]).slice(1)).current.get(place);return{map:selection.map.id,site:selection.map.site,seat:Number(selection.seat.number),inputEpoch:input?.epoch||''}}
  const scanFlow=window.ErpNextScanFlow.create({state,bridgeUrl:BRIDGE_URL,loadDecoder:window.__helmLoadSkyeyeDecoder,readAuth:()=>{const active=canonical.snapshot();return canonical.same(state.authStamp,active)&&active.expiresAt>Date.now()?active:null},applyRead:applyAdapterRead,applyScanResult,afterSession:afterSharedSession,render,getTarget:getScanTarget,getZone:()=>state.scanTargetOverride?.zone||currentSeatSelection()?.map.zone||'',});


  // ===== 借還(TQ-372):手機掃碼借出/歸還只確認,電腦詳細管理;逾期只在天眼內提醒 =====
  const LOANS_URL=SUPABASE_URL+'/rest/v1/helm_asset_loans';
  function loanHeaders(extra){return Object.assign({apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+state.token,'Content-Type':'application/json'},extra||{})}
  function openLoans(){return state.loans.filter(l=>!l.returned_at)}
  function overdueLoans(){const t=todayKey();return openLoans().filter(l=>l.due_date&&String(l.due_date).slice(0,10)<t)}
  function loanForCode(code){return openLoans().find(l=>l.asset_code===code)||null}
  function defaultDue(){const d=new Date();d.setDate(d.getDate()+7);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  async function loadLoans(){
    if(!state.token||!state.sessionPresent||state.sessionStale)return;
    const stamp=state.authStamp,before=overdueLoans().length+'/'+openLoans().length;
    try{
      const r=await fetch(LOANS_URL+'?select=*&order=borrowed_at.desc&limit=500',{headers:loanHeaders(),cache:'no-store',credentials:'omit'});
      if(!r.ok)throw Error('HTTP '+r.status);
      const rows=await r.json();
      if(!sessionCurrent(stamp)||state.sessionStale)return;
      state.loans=Array.isArray(rows)?rows:[];state.loansLoaded=true;state.loansError='';
      const changed=before!==overdueLoans().length+'/'+openLoans().length;
      if((view==='loans'||changed)&&!window.__erpR.activeElement?.matches('input,textarea,select'))render();
    }catch(e){
      if(!sessionCurrent(stamp))return;
      state.loansError='借還紀錄讀取失敗，請稍後再試。';
      if(view==='loans'&&!window.__erpR.activeElement?.matches('input,textarea,select'))render();
    }
  }
  function findLoanAsset(raw){
    const v=String(raw||'').trim();if(!v)return{error:'請掃描或輸入資產編號。'};
    const low=v.toLowerCase();
    const matches=[...new Map(state.assets.filter(a=>a.code.toLowerCase()===low||String(a.serial||'').toLowerCase()===low).map(a=>[a.code,a])).values()];
    if(matches.length>1)return{error:'這組編號符合多台設備，請輸入資產編號。'};
    if(matches.length===1)return{asset:matches[0]};
    const open=openLoans().find(l=>l.asset_code.toLowerCase()===low||String(l.asset_serial||'').toLowerCase()===low);
    if(open)return{asset:{code:open.asset_code,name:open.asset_name||'',serial:open.asset_serial||'',model:'',site:'',zone:'',owner:''}};
    return{error:'清冊中找不到「'+v+'」，請確認編號或改手動輸入資產編號。'};
  }
  function loanLookup(raw){
    const found=findLoanAsset(raw);
    if(found.error){state.loanPick='';state.loanMsg=found.error;}
    else{state.loanPick=found.asset.code;state.loanMsg='';if(!state.loanDue)state.loanDue=defaultDue();}
    render();
  }
  async function loanWrite(method,query,body){
    const r=await fetch(LOANS_URL+query,{method,headers:loanHeaders({Prefer:'return=representation'}),body:JSON.stringify(body),cache:'no-store',credentials:'omit'});
    if(!r.ok){let detail='';try{detail=(await r.json())?.message||''}catch(e){}
      if(r.status===409||/duplicate|unique/i.test(detail))throw Error('這台已經借出去了，請先確認是否已歸還。');
      if(r.status===401||r.status===403)throw Error('目前帳號沒有借還權限，請確認天眼鑑庫開關。');
      throw Error('儲存失敗（HTTP '+r.status+'），請稍後再試。');}
    const rows=await r.json().catch(()=>[]);
    return Array.isArray(rows)?rows:[];
  }
  async function loanBorrow(){
    const asset=assetForCode(state.loanPick)||findLoanAsset(state.loanPick).asset;
    const borrower=String(state.loanBorrower||'').trim();
    if(!asset){state.loanMsg='請先掃描或輸入資產編號。';render();return;}
    if(loanForCode(asset.code)){state.loanMsg='這台已經借出去了。';render();return;}
    if(!borrower){state.loanMsg='請填借用人。';render();$('loanBorrower')?.focus({preventScroll:true});return;}
    if(state.loanDue&&state.loanDue<todayKey()){state.loanMsg='預計歸還日不能早於今天。';render();return;}
    state.loanBusy=true;render();
    try{
      await loanWrite('POST','',{asset_code:asset.code,asset_name:asset.name||null,asset_serial:asset.serial||null,borrower_name:borrower,due_date:state.loanDue||null,note:String(state.loanNote||'').trim()||null});
      state.loanMsg='已借出：'+(asset.name||asset.code)+'（'+asset.code+'）→ '+borrower+(state.loanDue?'，預計 '+state.loanDue+' 歸還':'')+'。';
      state.loanPick='';state.loanCode='';state.loanBorrower='';state.loanNote='';
      await loadLoans();
    }catch(e){state.loanMsg=e.message;}
    state.loanBusy=false;render();
  }
  async function loanReturn(id){
    const loan=state.loans.find(l=>l.id===id);
    if(!loan||loan.returned_at||state.loanBusy)return;
    state.loanBusy=true;render();
    try{
      const rows=await loanWrite('PATCH','?id=eq.'+encodeURIComponent(id)+'&returned_at=is.null',{returned_at:new Date().toISOString()});
      state.loanMsg=rows.length?'已歸還：'+(loan.asset_name||loan.asset_code)+'（'+loan.asset_code+'），借用人 '+loan.borrower_name+'。':'這台剛剛已被歸還，紀錄已更新。';
      if(state.loanPick===loan.asset_code)state.loanPick='';
      await loadLoans();
    }catch(e){state.loanMsg=e.message;}
    state.loanBusy=false;render();
  }
  async function loanEdit(id){
    const due=$('loanDue-'+id)?.value||'',note=$('loanNote-'+id)?.value||'';
    if(state.loanBusy)return;state.loanBusy=true;render();
    try{
      await loanWrite('PATCH','?id=eq.'+encodeURIComponent(id),{due_date:due||null,note:String(note).trim()||null});
      state.loanMsg='已更新預計歸還日／備註。';await loadLoans();
    }catch(e){state.loanMsg=e.message;}
    state.loanBusy=false;render();
  }
  let loanCamStream=null,loanCamTimer=null,loanCamBusy=false,loanCamGen=0;
  function stopLoanCamera(update){
    loanCamGen++;
    if(loanCamTimer)clearInterval(loanCamTimer);loanCamTimer=null;
    if(loanCamStream)for(const t of loanCamStream.getTracks())t.stop();
    loanCamStream=null;
    if(update)render();
  }
  async function startLoanCamera(){
    const gen=++loanCamGen;state.loanMsg='';
    if(!navigator.mediaDevices?.getUserMedia){state.loanMsg='此瀏覽器無法開啟相機，請改用手動輸入編號。';render();return;}
    try{await window.__helmLoadSkyeyeDecoder?.();}catch(e){}
    if(gen!==loanCamGen||view!=='loans')return;
    if(!window.ZXingWASM){state.loanMsg='相機辨識元件未載入，請改用手動輸入編號。';render();return;}
    window.ZXingWASM.setZXingModuleOverrides?.({locateFile:f=>f.endsWith('.wasm')?new URL('./erp-next/vendor/zxing_reader.wasm',location.href).href:f});
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
      if(gen!==loanCamGen||view!=='loans'){for(const t of stream.getTracks())t.stop();return;}
      loanCamStream=stream;render();
      const video=$('loanCameraVideo');
      if(video){video.srcObject=stream;video.play().catch(()=>{});}
      const canvas=document.createElement('canvas');
      loanCamTimer=setInterval(async()=>{
        const v=$('loanCameraVideo');
        if(!loanCamStream||!v||document.hidden||loanCamBusy||v.readyState<2||view!=='loans')return;
        loanCamBusy=true;
        try{
          canvas.width=v.videoWidth;canvas.height=v.videoHeight;
          if(!canvas.width||!canvas.height)return;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          ctx.drawImage(v,0,0,canvas.width,canvas.height);
          const results=await window.ZXingWASM.readBarcodes(ctx.getImageData(0,0,canvas.width,canvas.height),{formats:['QRCode','Code128','Code39','EAN13','EAN8','ITF','DataMatrix','PDF417','Aztec'],tryHarder:true,maxNumberOfSymbols:1});
          const hit=results.find(x=>x.isValid&&x.text);
          if(hit&&gen===loanCamGen){stopLoanCamera(false);loanLookup(hit.text);}
        }catch(e){/* 單幀失敗不中斷,繼續掃 */}
        finally{loanCamBusy=false;}
      },700);
    }catch(e){
      state.loanMsg=e&&e.name==='NotAllowedError'?'相機權限被拒絕，可改用手動輸入編號。':'相機開啟失敗，可改用手動輸入編號。';
      stopLoanCamera(false);render();
    }
  }
  function loanRow(l){
    const t=todayKey(),due=l.due_date?String(l.due_date).slice(0,10):'';
    const overdue=!l.returned_at&&due&&due<t,dueToday=!l.returned_at&&due===t;
    const tag=l.returned_at?'<span class="sk-tag">已歸還 '+esc(dateOf(l.returned_at))+'</span>'
      :overdue?'<span class="sk-tag sk-overdue">逾期未還（預計 '+esc(due)+'）</span>'
      :dueToday?'<span class="sk-tag sk-duetoday">今天到期</span>'
      :due?'<span class="sk-tag">預計 '+esc(due)+' 歸還</span>':'<span class="sk-tag">未填預計歸還日</span>';
    let html='<div class="sk-loan"><div class="sk-loan-main"><strong>'+esc(l.asset_name||l.asset_code)+' · '+esc(l.asset_code)+'</strong>'+tag
      +'<small>借用人 '+esc(l.borrower_name)+' · '+esc(dateOf(l.borrowed_at))+' 借出'+(l.note?' · '+esc(l.note):'')+'</small></div>';
    if(!l.returned_at)html+='<button type="button" class="sk-ghost sk-loan-return" data-action="loan-return" data-loan-id="'+esc(l.id)+'"'+(state.loanBusy?' disabled':'')+'>歸還</button>';
    html+='</div>';
    if(isDesktop()&&!l.returned_at)html+='<div class="sk-row sk-loan-edit"><input id="loanDue-'+esc(l.id)+'" type="date" aria-label="預計歸還日" value="'+esc(due)+'"><input id="loanNote-'+esc(l.id)+'" type="text" maxlength="500" aria-label="備註" placeholder="備註" value="'+esc(l.note||'')+'"><button type="button" class="sk-ghost" data-action="loan-edit" data-loan-id="'+esc(l.id)+'"'+(state.loanBusy?' disabled':'')+'>更新</button></div>';
    return html;
  }
  function renderLoans(root){
    const open=openLoans(),over=overdueLoans();
    const picked=state.loanPick?(assetForCode(state.loanPick)||findLoanAsset(state.loanPick).asset):null;
    const pickedLoan=picked?loanForCode(picked.code):null;
    let confirm='';
    if(picked&&pickedLoan){
      confirm='<section class="sk-card"><h2>'+esc(picked.name||picked.code)+' · '+esc(picked.code)+'</h2>'
        +'<p>借用人 <strong>'+esc(pickedLoan.borrower_name)+'</strong> · '+esc(dateOf(pickedLoan.borrowed_at))+' 借出'
        +(pickedLoan.due_date?' · 預計 '+esc(String(pickedLoan.due_date).slice(0,10))+' 歸還':'')+'</p>'
        +'<button type="button" class="sk-primary sk-big" data-action="loan-return" data-loan-id="'+esc(pickedLoan.id)+'"'+(state.loanBusy?' disabled':'')+'>確認歸還</button></section>';
    }else if(picked){
      confirm='<section class="sk-card"><h2>'+esc(picked.name||picked.code)+' · '+esc(picked.code)+'</h2>'
        +'<p>'+esc([picked.model,picked.site?displaySite(picked.site):'',displayZone(picked.zone),picked.owner?'保管人 '+picked.owner:''].filter(Boolean).join(' · '))+'</p>'
        +'<div class="sk-field"><label for="loanBorrower">借用人</label><input id="loanBorrower" type="text" maxlength="80" autocomplete="off" placeholder="誰借走的" value="'+esc(state.loanBorrower)+'"></div>'
        +'<div class="sk-field"><label for="loanDue">預計歸還日</label><input id="loanDue" type="date" value="'+esc(state.loanDue||defaultDue())+'"></div>'
        +'<div class="sk-field"><label for="loanNote">備註（可不填）</label><input id="loanNote" type="text" maxlength="500" autocomplete="off" value="'+esc(state.loanNote)+'"></div>'
        +'<button type="button" class="sk-primary sk-big" data-action="loan-borrow"'+(state.loanBusy?' disabled':'')+'>確認借出</button></section>';
    }
    const history=state.loans.filter(l=>l.returned_at);
    root.innerHTML='<header class="sk-head"><button type="button" class="sk-back" data-action="go-sites">‹ 回去</button><h1>借還</h1><p>掃設備條碼／QR，或手動輸入資產編號</p></header>'
      +(over.length?'<section class="sk-card sk-overdue-card" role="status"><strong>⚠ 有 '+over.length+' 台逾期未還</strong><p>請看下面標「逾期未還」的設備，聯絡借用人歸還。</p></section>':'')
      +'<section class="sk-card"><h2>掃這台設備</h2><button type="button" class="sk-primary" data-action="'+(loanCamStream?'loan-camera-stop':'loan-camera-start')+'">'+(loanCamStream?'關閉相機':'開啟相機掃描')+'</button>'
      +'<div class="sk-cam"><video id="loanCameraVideo" playsinline muted aria-label="借還相機掃描畫面"></video></div>'
      +'<label for="loanCode">掃不到就手動輸入編號</label><div class="sk-row"><input id="loanCode" type="text" autocomplete="off" maxlength="200" placeholder="資產編號或序號" value="'+esc(state.loanCode)+'"><button type="button" class="sk-primary" data-action="loan-lookup">查詢</button></div>'
      +(state.loanMsg?'<p class="sk-msg" role="status">'+esc(state.loanMsg)+'</p>':'')
      +(state.loansError?'<p class="sk-warn" role="status">'+esc(state.loansError)+'</p>':'')
      +'</section>'
      +confirm
      +'<section class="sk-card"><h2>借出中（'+open.length+' 台）</h2>'
      +(state.loansLoaded?(open.length?open.slice().sort((a,b)=>String(a.due_date||'9999').localeCompare(String(b.due_date||'9999'))).map(loanRow).join(''):'<p>目前沒有借出的設備。</p>'):'<p role="status">正在讀取借還紀錄…</p>')
      +'</section>'
      +(isDesktop()?'<section class="sk-card"><button type="button" class="sk-ghost" data-action="loan-history" aria-expanded="'+state.loanHistory+'">'+(state.loanHistory?'收起歸還紀錄':'看歸還紀錄（'+history.length+' 筆）')+'</button>'
        +(state.loanHistory?(history.length?history.slice(0,100).map(loanRow).join(''):'<p>還沒有歸還紀錄。</p>'):'')+'</section>':'');
    if(loanCamStream){const v=$('loanCameraVideo');if(v&&v.srcObject!==loanCamStream){v.srcObject=loanCamStream;v.play().catch(()=>{});}}
  }
  function dashboardStats(site){
    const assets=state.assets.filter(a=>!site||a.site===site);
    const codes=new Set(assets.map(a=>a.code));
    const checked=new Set(),pending=new Set();
    for(const r of latestRecords(state.records)){
      if(!codes.has(r.code))continue;
      if(/^(ok|現場確認)/.test(String(r.status||'')))checked.add(r.code);
      if(/待查|待決定|待確認|差異|異常/.test(String(r.status||'')+' '+(r.decision||'')))pending.add(r.code);
    }
    const by={using:0,idle:0,repair:0,retire:0,other:0};
    for(const a of assets){const t=String(a.status||'');
      if(t==='使用中')by.using++;
      else if(/閑置|閒置|待移回/.test(t))by.idle++;
      else if(/送修|維修|故障/.test(t))by.repair++;
      else if(/報廢|汰換/.test(t))by.retire++;
      else by.other++;
      if(/待查/.test(t))pending.add(a.code);
    }
    return{total:assets.length,...by,checked:checked.size,unchecked:assets.length-checked.size,pending:pending.size};
  }
  function statGrid(d){
    const cell=(n,label,cls)=>'<div class="sk-stat '+(cls||'')+'"><strong>'+n+'</strong><span>'+label+'</span></div>';
    return '<div class="sk-stats">'+cell(d.total,'設備總數','big')+cell(d.using,'使用中')+cell(d.idle,'閑置')+cell(d.repair,'送修／故障')+cell(d.retire,'報廢')+cell(d.checked,'已盤','ok')+cell(d.unchecked,'未盤','warn')+cell(d.pending,'待查','warn')+(d.other?cell(d.other,'未標狀態'):'')+'</div>';
  }
  // ===== 天眼鑑庫新畫面(2026-12-20 整盒重做):據點→坑位→掃描對帳 =====
  let view='sites'; const isDesktop=()=>window.matchMedia('(min-width:761px)').matches;
  function setView(next){if(next!=='loans')stopLoanCamera(false);view=next;state.mode='mobile';state.mobilePage=next==='scan'?'scan':next==='seats'?'seats':'today';state.desktopPage=next==='query'?'inventory':'today';}
  function render(){
    const root=$('skyeyeApp'); if(!root)return;
    if(view==='sites'&&state.mobilePage==='scan'&&state.selectedSeat)setView('scan'); /* 重整後待傳草稿接回原座位掃描頁 */
    if(!state.loaded){root.innerHTML='<header class="sk-head"><h1>天眼鑑庫</h1><p role="status">'+esc(state.loadError||'正在讀取試算表帳本…')+'</p></header>';return;}
    if(view==='seats')return renderSeats(root);
    if(view==='scan')return renderScan(root);
    if(view==='result')return renderResult(root);
    if(view==='query')return renderQuery(root);
    if(view==='loans')return renderLoans(root);
    const all=dashboardStats('');
    root.innerHTML= '<header class="sk-head"><h1>天眼鑑庫</h1><p>總覽：老闆問，直接念這頁</p></header>'
      +'<section class="sk-card sk-dash"><h2>全部據點</h2>'+statGrid(all)+'</section>'
      +(overdueLoans().length?'<button type="button" class="sk-site sk-overdue-card" data-action="go-loans"><span class="sk-site-name"><strong>⚠ 有 '+overdueLoans().length+' 台逾期未還</strong><small>點這裡看借還</small></span></button>':'')
      +siteNames().map(site=>{const d=dashboardStats(site);return '<button type="button" class="sk-site sk-site-dash'+(state.selectedSite===site?' on':'')+'" data-site="'+esc(site)+'"><span class="sk-site-name"><strong>'+esc(displaySite(site))+'</strong><small>已盤 '+d.checked+'／'+d.total+' · 未盤 '+d.unchecked+' · 待查 '+d.pending+'</small></span><span class="sk-site-num">'+d.total+'<small>台</small></span></button>'}).join('')
      +(state.selectedSite?'<section class="sk-card sk-dash"><h2>'+esc(displaySite(state.selectedSite))+'</h2>'+statGrid(dashboardStats(state.selectedSite))+'</section><button type="button" class="sk-primary sk-big" data-action="go-seats">開始盤點 ›</button><button type="button" class="sk-ghost" data-action="go-result">盤到哪了</button><button type="button" class="sk-ghost" data-action="go-loans">借還'+(openLoans().length?'（借出中 '+openLoans().length+' 台'+(overdueLoans().length?'・逾期 '+overdueLoans().length+' 台':'')+'）':'')+'</button>'+(isDesktop()?'<button type="button" class="sk-ghost" data-action="go-query">查設備／管理</button>':''):'');
  }

  function areaPits(){
    const mapped=new Set(mapsForSite(state.selectedSite).map(m=>m.zone));
    const areas=(state.sites.find(x=>x.site===state.selectedSite)?.areas||[]).filter(z=>!mapped.has(z));
    if(!areas.length)return mapsForSite(state.selectedSite).length?'':'<p role="status">此據點尚無座位圖，請先在試算表建立。</p>';
    return '<section class="sk-card"><h2>大坑（整區盤）</h2><div class="sk-seats">'+areas.map(z=>{const n=state.assets.filter(a=>a.site===state.selectedSite&&a.zone===z).length;return '<button type="button" class="sk-seat" data-area="'+esc(z)+'"><strong>'+esc(displayZone(z))+'</strong><span>帳上 '+n+' 台 · 點了開始掃</span></button>'}).join('')+'</div></section>';
  }
  function renderSeats(root){
    const maps=mapsForSite(state.selectedSite),session=state.inventorySession?.site===state.selectedSite&&state.inventorySession.status==='進行中';
    root.innerHTML='<header class="sk-head"><button type="button" class="sk-back" data-action="go-sites">‹ 據點</button><h1>'+esc(displaySite(state.selectedSite))+'</h1><p>'+(session?'第二步：點一個位子':'先按下面大按鈕，再點位子')+'</p></header>'
      +(session?'':'<button type="button" class="sk-primary" data-action="start-session">開始盤點</button>')
      +(maps.length?maps.map(m=>'<section class="sk-card"><h2>'+esc(displayZone(m.zone))+'</h2><div class="sk-seats">'+(m.seats||[]).map(s=>{const a=assetAtSeat(m,s);return '<button type="button" class="sk-seat" data-seat="'+esc(m.id)+'|'+esc(s.number)+'"><strong>'+esc(s.rawLabel||s.code||s.number)+'</strong><span>'+esc(a?a.code+' '+(a.name||a.model||''):'空位')+'</span></button>'}).join('')+'</div></section>').join(''):'')
      +areaPits();
  }
  function renderScan(root){
    let sel=currentSeatSelection();const target=scanFlow?.target();
    if(!sel&&state.scanTargetOverride?.kind==='area')sel={map:{site:state.scanTargetOverride.site,zone:state.scanTargetOverride.zone},seat:{rawLabel:displayZone(state.scanTargetOverride.zone)},asset:null};
    if(!sel||!target){setView('seats');return renderSeats(root);}
    const place=scanFlow.placeForCurrentTarget(),position=place?scanFlow.positionInput.state(place):null;
    const needsOpen=!!place&&(!position?.inventory||position.closed),positionPending=!!scanFlow.positionNotice()?.pending,cameraOn=scanFlow.cameraActive(),message=scanFlow.scanMessage(),cameraError=scanFlow.cameraError();
    root.innerHTML='<header class="sk-head"><button type="button" class="sk-back" data-action="go-seats">‹ 座位圖</button><h1>'+esc(sel.seat.rawLabel||sel.seat.code||sel.seat.number)+'</h1><p>'+esc(displaySite(sel.map.site))+' · '+esc(displayZone(sel.map.zone))+(sel.asset?' · 帳上：'+esc(sel.asset.code)+' '+esc(sel.asset.name||sel.asset.model||''):' · 帳上空位')+'</p></header>'
      +(needsOpen?'<section class="sk-card"><h2>開始盤這個位子</h2><button type="button" class="sk-primary" data-action="open-seat"'+(positionPending?' disabled':'')+'>開始</button></section>'+seatSealPanel(place)
      :'<section class="sk-card"><h2>掃這台設備</h2><button type="button" class="sk-primary" data-action="'+(cameraOn?'scan-camera-stop':'scan-camera-start')+'">'+(cameraOn?'關閉相機':'開啟相機掃描')+'</button><div class="sk-cam"><video id="scanCameraVideo" playsinline muted aria-label="相機掃描畫面"></video></div>'+(cameraError?'<p class="sk-warn" role="status">'+esc(cameraError)+'</p>':'')+'</section>'
      +'<section class="sk-card"><button type="button" class="sk-ghost" data-action="toggle-auto-photo" aria-pressed="'+(localStorage.getItem('skyeye-auto-photo')==='1')+'">'+(localStorage.getItem('skyeye-auto-photo')==='1'?'📷 掃到自動拍照：開':'📷 掃到自動拍照：關')+'</button><p>開了之後，相機掃到就自動拍照、烙座位編號、上傳綁紀錄。掃描槍沒有相機，不受影響。</p></section>'
      +'<section class="sk-card"><h2>掃描槍嗶這裡</h2><p>嗶完自動好，下一台繼續嗶。</p><label for="manualScanCode">掃描內容</label><div class="sk-row"><input id="manualScanCode" type="text" autocomplete="off" maxlength="500" placeholder="掃描槍對準嗶，或輸入 QR 內容" value="'+esc(state.manualScanCode||'')+'"><button type="button" class="sk-primary" data-action="scan-manual-submit">送出</button></div>'+(message?'<p class="sk-msg" role="status">'+esc(message)+'</p>':'')+'</section>'
      +scanFlow.observationHtml()+seatSealPanel(place)
      +'<button type="button" class="sk-ghost" data-action="go-result">盤到哪了</button>');
    scanFlow.attachCamera();
    const gun=$('manualScanCode');if(gun&&!cameraOn&&(!window.__erpR.activeElement||window.__erpR.activeElement===window.__erpR.host))gun.focus({preventScroll:true});
  }
  function renderResult(root){
    const c=counts(),records=latestRecords(activeRecords());
    root.innerHTML='<header class="sk-head"><button type="button" class="sk-back" data-action="go-seats">‹ 座位圖</button><h1>盤點結果</h1><p>'+esc(displaySite(state.selectedSite))+'</p></header>'
      +(c?'<section class="sk-card"><p><strong>'+c.scanned+'</strong> 已掃到　<strong>'+Math.max(0,c.total-c.scanned)+'</strong> 還沒掃到　<strong>'+c.decide+'</strong> 待查／待決定</p></section>':'')
      +'<section class="sk-card">'+(records.length?records.map(r=>{const a=assetForCode(r.code);return '<p>'+esc(r.code)+' · '+esc(a?.name||a?.model||'')+'<span class="sk-tag">'+esc(r.status||r.decision||'已記錄')+'</span></p>'}).join(''):'<p>目前沒有盤點紀錄。</p>')+'</section>';
  }
  function renderQuery(root){
    const q=(state.assetSearch||'').toLowerCase(),rows=state.assets.filter(a=>!state.selectedSite||a.site===state.selectedSite).filter(a=>!q||[a.code,a.name,a.model,a.serial,a.owner,a.zone,a.seat,a.status].join(' ').toLowerCase().includes(q));
    root.innerHTML='<header class="sk-head"><button type="button" class="sk-back" data-action="go-sites">‹ 回去</button><h1>查設備</h1><p>'+esc(displaySite(state.selectedSite))+' · '+rows.length+' 台</p></header>'
      +'<div class="sk-row"><input id="assetSearch" type="search" placeholder="打編號、名稱、保管人" value="'+esc(state.assetSearch||'')+'"></div>'
      +'<section class="sk-card"><table class="sk-table"><thead><tr><th>編號</th><th>設備</th><th>位置</th><th>保管人</th><th>狀態</th></tr></thead><tbody>'
      +rows.slice(0,300).map(a=>'<tr><td>'+esc(a.code)+'</td><td>'+esc(a.name||a.model||'')+'<br><small>'+esc(a.model||'')+'</small></td><td>'+esc(displayZone(a.zone))+' '+esc(a.seat||'')+'</td><td>'+esc(a.owner||'')+'</td><td>'+esc(a.status||'')+'</td></tr>').join('')
      +'</tbody></table>'+(rows.length>300?'<p>只顯示前 300 台，請打字縮小範圍。</p>':'')+'</section>';
  }
  window.__erpR.addEventListener('click',function(event){
    const t=event.target.closest('button,[data-observation-action]');if(!t)return;
    if(t.dataset.observationType){event.preventDefault();scanFlow.observationAction('type',t.dataset.observationType);return;}
    if(t.dataset.observationAction){event.preventDefault();const done=scanFlow.observationAction(t.dataset.observationAction,t.dataset.observationId);if(t.dataset.observationAction==='return-seats'&&done){setView('seats');render();}return;}
    if(t.dataset.positionInput){event.preventDefault();const place=scanFlow.placeForCurrentTarget();if(place)void scanFlow.positionInput.act(t.dataset.positionInput,place,t.dataset.inventoryIssue);return;}
    if(t.dataset.site){state.selectedSite=t.dataset.site;state.selectedSeat=null;state.scanTargetOverride=null;render();return;}
    if(t.dataset.area){scanFlow.stopCamera(false);state.selectedSeat=null;state.scanTargetOverride={kind:'area',map:'area:'+state.selectedSite+'-'+t.dataset.area,site:state.selectedSite,zone:t.dataset.area,seat:'整區'};setView('scan');render();return;}
    if(t.dataset.seat){const [mapId,num]=t.dataset.seat.split('|');scanFlow.stopCamera(false);state.selectedSeat={mapId,number:Number(num)};state.scanTargetOverride=null;setView('scan');render();return;}
    const a=t.dataset.action;if(!a)return;
    if(a==='go-sites'){scanFlow.stopCamera(false);setView('sites');render();}
    else if(a==='go-seats'){scanFlow.stopCamera(false);setView('seats');render();}
    else if(a==='go-query'){setView('query');render();}
    else if(a==='go-loans'){scanFlow.stopCamera(false);setView('loans');render();void loadLoans();}
    else if(a==='loan-camera-start')void startLoanCamera();
    else if(a==='loan-camera-stop')stopLoanCamera(true);
    else if(a==='loan-lookup'){state.loanCode=$('loanCode')?.value||'';loanLookup(state.loanCode);}
    else if(a==='loan-borrow')void loanBorrow();
    else if(a==='loan-return')void loanReturn(t.dataset.loanId);
    else if(a==='loan-edit')void loanEdit(t.dataset.loanId);
    else if(a==='loan-history'){state.loanHistory=!state.loanHistory;render();}
    else if(a==='go-result'){scanFlow.stopCamera(false);setView('result');render();}
    else if(a==='start-session'){void scanFlow.ensureSession(state.selectedSite).then(()=>render()).catch(e=>{scanFlow.setScanMessage(e.message);render();});}
    else if(a==='open-seat'){void scanFlow.openCurrentPosition().catch(e=>{scanFlow.setScanMessage(e.message);render();});}
    else if(a==='toggle-auto-photo'){localStorage.setItem('skyeye-auto-photo',localStorage.getItem('skyeye-auto-photo')==='1'?'0':'1');render();}
    else if(a==='scan-camera-start')void scanFlow.startCamera();
    else if(a==='scan-camera-stop')scanFlow.stopCamera(true);
    else if(a==='scan-manual-submit'){const input=$('manualScanCode'),value=input?.value||'';void scanFlow.scan(value,'QRCode','manual').then(r=>{if(r.ok){state.manualScanCode='';const gun=$('manualScanCode');if(gun){gun.value='';gun.focus({preventScroll:true});}}}).catch(e=>{scanFlow.setScanMessage(e.message);render();$('manualScanCode')?.focus({preventScroll:true});});}
  });
  window.__erpR.addEventListener('input',e=>{if(e.target.id==='manualScanCode')state.manualScanCode=e.target.value;if(e.target.id==='loanCode')state.loanCode=e.target.value;if(e.target.id==='loanBorrower')state.loanBorrower=e.target.value;if(e.target.id==='loanDue')state.loanDue=e.target.value;if(e.target.id==='loanNote')state.loanNote=e.target.value;if(e.target.id==='assetSearch'){state.assetSearch=e.target.value;render();const i=$('assetSearch');i.focus();i.setSelectionRange(i.value.length,i.value.length);}const f=e.target.dataset?.observationField;if(f)scanFlow.observationField(f,e.target.value);const inf=e.target.dataset?.inventoryField;if(inf){const place=scanFlow.placeForCurrentTarget();if(place)scanFlow.positionInput.field(inf,e.target.value,e.target.dataset.inventoryIssue,place);}});
  window.__erpR.addEventListener('change',e=>{if(e.target.id==='observationPhoto'&&e.target.files?.[0])void scanFlow.observationPhoto(e.target.files[0]);});
  window.__erpR.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.id==='loanCode'){e.preventDefault();window.__erpR.querySelector('[data-action=loan-lookup]')?.click();}if(e.key==='Enter'&&e.target?.id==='manualScanCode'){e.preventDefault();window.__erpR.querySelector('[data-action=scan-manual-submit]')?.click();}});

  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&state.sessionPresent&&(state.failureKind==='auth'||tokenExpiring()))loadExistingSession()});
  window.addEventListener('storage',function(event){
    if(event.key!==null&&event.key!==window.ErpCanonicalSession.key&&event.key!==window.ErpCanonicalSession.epochKey)return;
    const now=canonical.snapshot();
    if(state.authStamp&&canonical.same(state.authStamp,now)){applySession(now);return;}
    scanFlow.authChanged();state.authVersion++;state.requestGeneration++;
    state.sessionStale=true;state.sessionPresent=false;state.authStamp=null;
    if(refreshTimer)clearTimeout(refreshTimer);
    failToEmpty(Error('登入資料已變更，請重新開啟天眼鑑庫'),'auth');
  });
  const skyeyeVisible=()=>!!(window.__erpR&&window.__erpR.isConnected&&window.__erpR.getClientRects().length);
  window.HelmRefresh.every(window.HelmRefresh.cadenceMs,()=>window.HelmRefresh.run('skyeye','background',()=>{if(state.loaded&&state.sessionPresent&&!state.sessionStale)return loadBridgeData(state.token,state.requestGeneration).catch(()=>{});},{current:skyeyeVisible,join:true}));
  void loadExistingSession();
  window.__erpR.querySelector('.helm-erp-embedded').setAttribute('data-skyeye-ready','');
})();
