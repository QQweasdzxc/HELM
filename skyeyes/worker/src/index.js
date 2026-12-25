import { HTML } from "./html.js";
const UA={"User-Agent":"Mozilla/5.0 skyeye-nearby/1.0"};
const mem=new Map();
async function fetchCached(url,ttl=60){
  const now=Date.now(), hit=mem.get(url);
  if(hit && now-hit.t<ttl*1000) return hit.body;
  try{
    const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(20000)});
    if(!r.ok) throw new Error("HTTP "+r.status);
    const body=await r.arrayBuffer();
    mem.set(url,{t:now,body}); return body;
  }catch(e){ if(hit) return hit.body; throw e; } // stale fallback
}
const text=async(u,ttl)=>new TextDecoder().decode(await fetchCached(u,ttl));
const json=async(u,ttl)=>JSON.parse(await text(u,ttl));
async function gzJson(u,ttl){
  const buf=await fetchCached(u,ttl);
  const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}
const km=(a,b,c,d)=>{const t=x=>x*Math.PI/180;const h=Math.sin(t(c-a)/2)**2+Math.cos(t(a))*Math.cos(t(c))*Math.sin(t(d-b)/2)**2;return 2*6371*Math.asin(Math.sqrt(h))};
const out=(o,code=200)=>new Response(JSON.stringify(o),{status:code,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function latlon(q){const lat=+q.get("lat"),lon=+q.get("lon");if(!(lat>=-90&&lat<=90&&lon>=-180&&lon<=180))throw new Error("bad latlon");return[lat,lon]}


// TDX 安全代理:秘密只讀 Worker secret(env),前端/聊天室永遠看不到。
let tdxToken=null,tdxExp=0;
const TDX_CITIES=["Taipei","NewTaipei","Taoyuan","Taichung","Tainan","Kaohsiung","Keelung","Hsinchu","HsinchuCounty","MiaoliCounty","ChanghuaCounty","NantouCounty","YunlinCounty","Chiayi","ChiayiCounty","PingtungCounty","YilanCounty","HualienCounty","TaitungCounty","PenghuCounty","KinmenCounty","LienchiangCounty"];
async function tdx(env,path){
  if(!env?.TDX_CLIENT_ID||!env?.TDX_CLIENT_SECRET) return null;
  if(!tdxToken||Date.now()>tdxExp-60000){
    const r=await fetch("https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",client_id:env.TDX_CLIENT_ID,client_secret:env.TDX_CLIENT_SECRET})});
    if(!r.ok) throw new Error("TDX 金鑰驗證失敗，請確認 Cloudflare secret 是否正確");
    const j=await r.json(); tdxToken=j.access_token; tdxExp=Date.now()+(j.expires_in||86400)*1000;
  }
  const r=await fetch("https://tdx.transportdata.tw/api/basic"+path,{headers:{Authorization:"Bearer "+tdxToken,Accept:"application/json"}});
  if(!r.ok) throw new Error("TDX 資料暫時拿不到（HTTP "+r.status+"）");
  return r.json();
}
const tdxPending=()=>out({configured:false,items:[],note:"TDX 金鑰待設定：到 Cloudflare Worker skyeye-nearby 的 Settings > Variables and Secrets 加 TDX_CLIENT_ID 與 TDX_CLIENT_SECRET，設定後自動啟用全台監視器/捷運/路況。現在先顯示免金鑰資料。"});

const api={
 async flights(q){const[lat,lon]=latlon(q);const nm=Math.max(1,Math.min(250,+q.get("nm")||25));
   const body=await fetchCached(`https://api.adsb.lol/v2/point/${lat}/${lon}/${nm}`,15);
   return new Response(body,{headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})},
 async bus(q){const[lat,lon]=latlon(q);const base="https://tcgbusfs.blob.core.windows.net/blobbus/";
   const stops=(await gzJson(base+"GetStop.gz",3600)).BusInfo;
   const routes=Object.fromEntries((await gzJson(base+"GetRoute.gz",3600)).BusInfo.map(r=>[r.Id,r.nameZh]));
   const estRaw=await gzJson(base+"GetEstimateTime.gz",60);
   const est=new Map(estRaw.BusInfo.map(e=>[e.RouteID+"|"+e.StopID,e.EstimateTime]));
   const near=stops.map(s=>[km(lat,lon,+s.latitude,+s.longitude),s]).filter(([d])=>d<=1).sort((a,b)=>a[0]-b[0]);
   const items=[],seen=new Set();
   for(const[d,s]of near){const k=s.nameZh+"|"+s.routeId;if(seen.has(k))continue;seen.add(k);
     const e=est.get(s.routeId+"|"+s.Id);
     items.push({stop:s.nameZh,route:routes[s.routeId]||String(s.routeId),dist_km:+d.toFixed(3),estimate_sec:e==null?null:+e,go_back:s.goBack});
     if(items.length>=10)break}
   return out({update:estRaw.EssentialInfo?.UpdateTime,items,note:"台北市公車免金鑰開放資料；其他縣市與捷運到站需交通部 TDX Key"})},
 async parking(q){const[lat,lon]=latlon(q);const base="https://tcgbusfs.blob.core.windows.net/blobtcmsv/";
   const desc=(await json(base+"TCMSV_alldesc.json",3600)).data.park;
   const availRaw=(await json(base+"TCMSV_allavailable.json",60)).data;
   const avail=Object.fromEntries(availRaw.park.map(p=>[p.id,p]));
   const items=desc.flatMap(p=>{try{const c=p.EntranceCoord.EntrancecoordInfo[0];
     return[{name:p.name,area:p.area,address:p.address,dist_km:+km(lat,lon,+c.Xcod,+c.Ycod).toFixed(3),
       available_car:avail[p.id]?.availablecar,total_car:p.totalcar,pay:(p.payex||"").slice(0,60)}]}catch{return[]}})
     .sort((a,b)=>a.dist_km-b.dist_km).slice(0,8);
   return out({update:availRaw.UPDATETIME,items,note:"台北市停車場免金鑰開放資料；其他縣市需 TDX Key"})},
 async oil(){const data=await json("https://vipmbr.cpc.com.tw/opendata/sixtypeoillistprice",3600);
   return out({items:data.filter(r=>r["型別名稱"]==="汽柴油零售").map(r=>({name:r["產品名稱"],price:r["參考牌價_金額"],unit:r["計價單位"],effective:r["牌價生效日期"]})),note:"台灣中油官方牌價"})},
 async invoice(){const xml=await text("https://invoice.etax.nat.gov.tw/invoice.xml",3600);
   const items=[...xml.matchAll(/<item>(.*?)<\/item>/gs)].map(m=>{
     const title=m[1].match(/<title><!\[CDATA\[(.*?)\]\]>/s)?.[1]||"";
     const desc=(m[1].match(/<description><!\[CDATA\[(.*?)\]\]>/s)?.[1]||"").replace(/<[^>]+>/g," ");
     return{period:title.trim(),numbers:desc.replace(/\s+/g," ").trim()}});
   return out({items:items.slice(0,3),note:"財政部 RSS"})},
 async stock(){const codes=encodeURIComponent("tse_t00.tw|tse_0050.tw|tse_00878.tw|tse_2330.tw|otc_6898.tw");
   const data=await json(`https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=${codes}&json=1&delay=0`,30);
   return out({items:(data.msgArray||[]).map(m=>{const price=m.z&&m.z!=="-"?m.z:m.y;
     const chg=price&&m.y?+(((+price-+m.y)/+m.y)*100).toFixed(2):null;
     return{code:m.c,name:m.n,price,prev_close:m.y,change_pct:chg,date:m.d,time:m.t}}),note:"證交所 MIS 非官方即時源"})},
 async typhoon(q){const[lat,lon]=latlon(q);
   const data=await json("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventtype=TC",1800);
   const cutoff=new Date(Date.now()-2*864e5).toISOString().slice(0,10);
   const items=(data.features||[]).filter(f=>f.properties?.eventtype==="TC"&&!(f.properties.todate?.slice(0,10)<cutoff))
     .map(f=>{const c=f.geometry?.coordinates||[null,null];const p=f.properties;
       return{name:p.name||p.eventname,alert:p.alertlevel,dist_km:c[0]==null?null:Math.round(km(lat,lon,c[1],c[0])),lat:c[1],lon:c[0],from:p.fromdate,to:p.todate}})
     .sort((a,b)=>(a.dist_km??99999)-(b.dist_km??99999)).slice(0,5);
   return out({items,note:"GDACS 國際災害警報（免金鑰）"})},
 async reservoir(){const xml=await text("https://fhy.wra.gov.tw/dmchy/wra/GeneralWS/ws/wsgeneral.asmx/wsReservoirInfo",900);
   const items=[...xml.matchAll(/<Table[^>]*>(.*?)<\/Table>/gs)].flatMap(m=>{
     const get=k=>m[1].match(new RegExp(`<${k}>(.*?)</${k}>`,"s"))?.[1];
     const rate=parseFloat(get("CapacityRate")); if(isNaN(rate))return[];
     return[{name:get("res_name"),date:get("DATE"),water_level:get("WaterLine"),capacity_rate:rate}]})
     .sort((a,b)=>a.capacity_rate-b.capacity_rate);
   return out({items,note:"經濟部水利署防災資訊服務網即時水情（免金鑰）"})},
 async tdxstatus(q,env){return out({configured:!!(env?.TDX_CLIENT_ID&&env?.TDX_CLIENT_SECRET),note:env?.TDX_CLIENT_ID?"TDX 已設定":"TDX 金鑰待設定（Cloudflare Worker secret）"})}
 ,async tdxcctv(q,env){const city=TDX_CITIES.includes(q.get("city"))?q.get("city"):"Taipei";
   const data=await tdx(env,`/v2/Road/Traffic/CCTV/City/${city}?$format=JSON`); if(!data) return tdxPending();
   let items=(data.CCTVs||data||[]).map(c=>({name:c.SurveillanceDescription||c.CCTVID,road:c.RoadName,lat:c.PositionLat,lon:c.PositionLon,stream:c.VideoStreamURL||c.VideoImageURL,image:c.VideoImageURL}));
   try{const[lat,lon]=latlon(q);items=items.map(i=>({...i,dist_km:i.lat?+km(lat,lon,+i.lat,+i.lon).toFixed(2):null})).sort((a,b)=>(a.dist_km??999)-(b.dist_km??999))}catch{}
   return out({configured:true,city,items:items.slice(0,30),note:"交通部 TDX 全台 CCTV"})}
 ,async tdxmetro(q,env){const sys=["TRTC","KRTC","TYMC","KLRT"].includes(q.get("system"))?q.get("system"):"TRTC";
   const data=await tdx(env,`/v2/Rail/Metro/LiveBoard/${sys}?$format=JSON`); if(!data) return tdxPending();
   const items=(Array.isArray(data)?data:[]).slice(0,30).map(m=>({station:m.StationName?.Zh_tw||m.StationID,line:m.LineName?.Zh_tw,destination:m.DestinationStationName?.Zh_tw,estimate_min:m.EstimateTime,update:m.UpdateTime}));
   return out({configured:true,system:sys,items,note:"交通部 TDX 捷運到站（台北只顯示即將進站）"})}
 ,async tdxtraffic(q,env){const city=TDX_CITIES.includes(q.get("city"))?q.get("city"):"Taipei";
   const data=await tdx(env,`/v2/Road/Traffic/Live/CongestionLevel/City/${city}?$format=JSON`); if(!data) return tdxPending();
   return out({configured:true,city,items:(data.CongestionLevels||data||[]).slice(0,30),note:"交通部 TDX 路況壅塞"})}

};
export default{async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==="/manifest.webmanifest")return Response.json({name:"天眼 · 周邊",short_name:"天眼周邊",start_url:"/",display:"standalone",background_color:"#0b1220",theme_color:"#0b1220",icons:[]},{headers:{"Content-Type":"application/manifest+json"}});
  if(u.pathname==="/health")return out({ok:true,service:"skyeye-nearby"});
  const m=u.pathname.match(/^\/api\/(\w+)$/);
  if(m&&api[m[1]]){try{return await api[m[1]](u.searchParams,env)}catch(e){return out({error:String(e.message||e)},502)}}
  return new Response(HTML,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache"}});
}};
