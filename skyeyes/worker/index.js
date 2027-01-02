import { HTML } from "./html.js";
const UA={"User-Agent":"Mozilla/5.0 skyeye-nearby/1.0"};
const mem=new Map();
async function fetchCached(url,ttl=60,headers){
  const now=Date.now(), hit=mem.get(url);
  if(hit && now-hit.t<ttl*1000) return hit.body;
  try{
    const r=await fetch(url,{headers:headers||UA,signal:AbortSignal.timeout(20000)});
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
/* ===== 光明之眼後端開關(批A,2026-12-26)=====
   /api/* 一律驗 HELM 登入身分 + 功能開關 skyeyes:
   前端帶 Supabase access token(Authorization: Bearer),Worker 用公開 anon key
   呼叫既有 RPC helm_feature_allowed_v1('skyeyes')——該 RPC 同時查登艦核准
   (app_access_effective_allowed)與艦長大小事的開關,關閉/未核准回 false。
   anon key 是公開值(HELM 前端 assets/helm-access.js 內已有),不是秘密;
   TDX 金鑰仍只讀 Worker secret,不經此路徑、不外露。
   SKYEYES_AUTH_MODE:off=只驗不擋(上線過渡/回滾),on=正式擋。未設定視為 off,
   部署後必須以 /health 的 auth_mode 確認已翻 on,不得假設。
   監視器代理(/api/cctvproxy)影片元素不能帶 Authorization,改用短效 ticket:
   已驗證者向 /api/cctvticket 領 15 分鐘 HMAC ticket(金鑰 SKYEYES_TICKET_SECRET,
   只放 Cloudflare secret),播放清單改寫時把 ticket 帶到每個分段網址。 */
const SB_URL_DEFAULT = "https://lenpbbhwxyyfwgvjcozf.supabase.co";
const SB_ANON_DEFAULT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxlbnBiYmh3eHl5Zndndmpjb3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyOTM1ODksImV4cCI6MjA5NTg2OTU4OX0.TAFfLoMC8Tqr4r7nlAtsOke3YcjBIBmr5fN1a6iwSFQ";
const authMode = env => ((env?.SKYEYES_AUTH_MODE || "off").trim().toLowerCase() === "on" ? "on" : "off");
const authCache = new Map(); // token sha256 -> {ok, exp};60 秒,減少每支 API 都打 RPC
async function sha256hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function checkSkyeyes(req, env) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  const token = m ? m[1].trim() : "";
  if (!token) return { ok: false, code: 401, error: "請先登入 HELM 再開啟光明之眼" };
  const key = await sha256hex(token), now = Date.now(), hit = authCache.get(key);
  if (hit && now < hit.exp) return hit.result;
  let result;
  try {
    const sb = (env?.SUPABASE_URL || SB_URL_DEFAULT).replace(/\/$/, "");
    const anon = env?.SUPABASE_ANON_KEY || SB_ANON_DEFAULT;
    const r = await fetch(sb + "/rest/v1/rpc/helm_feature_allowed_v1", {
      method: "POST",
      headers: { apikey: anon, Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ p_feature: "skyeyes" }),
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 401 || r.status === 403) result = { ok: false, code: 401, error: "登入已過期，請重新登入 HELM" };
    else if (!r.ok) result = { ok: false, code: 503, error: "權限服務暫時連不上，請稍後再試" };
    else result = (await r.json()) === true
      ? { ok: true }
      : { ok: false, code: 403, error: "FEATURE_DISABLED: skyeyes（光明之眼未開啟，請艦長在艦長大小事開啟）" };
  } catch { result = { ok: false, code: 503, error: "權限服務暫時連不上，請稍後再試" }; }
  if (result.code !== 503) authCache.set(key, { result, exp: now + 60000 });
  if (authCache.size > 500) authCache.clear();
  return result;
}
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function ticketKey(env) {
  const secret = (env?.SKYEYES_TICKET_SECRET || "").trim();
  if (!secret) return null;
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function mintTicket(env) {
  const k = await ticketKey(env);
  if (!k) return null;
  const exp = Math.floor(Date.now() / 1000) + 900;
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("cctvproxy." + exp));
  return exp + "." + b64url(sig);
}
async function verifyTicket(env, t) {
  const m = /^(\d+)\.([A-Za-z0-9_-]+)$/.exec(t || "");
  if (!m || +m[1] * 1000 < Date.now()) return false;
  const k = await ticketKey(env);
  if (!k) return false;
  try {
    const sig = Uint8Array.from(atob(m[2].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    return await crypto.subtle.verify("HMAC", k, sig, new TextEncoder().encode("cctvproxy." + m[1]));
  } catch { return false; }
}
async function gateApi(req, env) {
  // 回傳 null=放行;否則回傳要直接回覆的 Response
  if (authMode(env) !== "on") return null;
  const r = await checkSkyeyes(req, env);
  return r.ok ? null : out({ error: r.error }, r.code);
}
function latlon(q){const la=q.get("lat"),lo=q.get("lon")??q.get("lng");const lat=+la,lon=+lo;if(la==null||lo==null||la===""||lo===""||!(lat>=-90&&lat<=90&&lon>=-180&&lon<=180))throw new Error("bad latlon");return[lat,lon]}


// TDX 安全代理:秘密只讀 Worker secret(env),前端/聊天室永遠看不到。
let tdxToken=null,tdxExp=0;
const TDX_CITIES=["Taipei","NewTaipei","Taoyuan","Taichung","Tainan","Kaohsiung","Keelung","Hsinchu","HsinchuCounty","MiaoliCounty","ChanghuaCounty","NantouCounty","YunlinCounty","Chiayi","ChiayiCounty","PingtungCounty","YilanCounty","HualienCounty","TaitungCounty","PenghuCounty","KinmenCounty","LienchiangCounty"];
async function tdx(env,path){
  const cid=(env?.TDX_CLIENT_ID||"").trim(),csec=(env?.TDX_CLIENT_SECRET||"").trim();
  if(!cid||!csec) return null;
  if(!tdxToken||Date.now()>tdxExp-60000){
    const r=await fetch("https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",client_id:cid,client_secret:csec})});
    if(!r.ok){let code="";try{const e=await r.json();code=String(e.error||"").replace(/[^a-z_]/g,"")}catch{}
      throw new Error("TDX 金鑰驗證失敗（HTTP "+r.status+(code?" "+code:"")+"），請確認 Cloudflare secret 是否正確")}
    const j=await r.json(); tdxToken=j.access_token; tdxExp=Date.now()+(j.expires_in||86400)*1000;
  }
  const r=await fetch("https://tdx.transportdata.tw/api/basic"+path,{headers:{Authorization:"Bearer "+tdxToken,Accept:"application/json"}});
  if(!r.ok) throw new Error("TDX 資料暫時拿不到（HTTP "+r.status+"）");
  return r.json();
}
const tdxPending=()=>out({configured:false,items:[],note:"TDX 金鑰待設定：到 Cloudflare Worker skyeye-nearby 的 Settings > Variables and Secrets 加 TDX_CLIENT_ID 與 TDX_CLIENT_SECRET，設定後自動啟用全台監視器/捷運/路況。現在先顯示免金鑰資料。"});


/* CCTV 彈窗播放:解析各縣市框架頁成真 HLS,經本站代理(解 CORS/iOS 黑畫面),不另開新頁。
   新北 atis:框架頁 -> apiatis queryCCTVURL -> flv URL -> 改 hls/.../live.m3u8(官方手機版同法)
   台北 bote:框架頁內找 m3u8;找不到再試常見路徑。其他縣市:.m3u8 直連或框架頁找 m3u8。 */
const CCTV_HOSTS=/(^|\.)(gov\.tw|gov\.taipei|taipei)$/;
function cctvOk(u){try{const x=new URL(u);return x.protocol==="https:"&&CCTV_HOSTS.test(x.hostname)}catch{return false}}
/* Referer 依來源主機給,不再全部冒充新北 atis(台北來源可能因此被擋,2026-12-28) */
function cctvReferer(u){try{const h=new URL(u).hostname;
  if(/atis\.ntpc\.gov\.tw$/.test(h)||/apiatis/.test(h))return "https://atis.ntpc.gov.tw/";
  if(/bote\.gov\.taipei$/.test(h))return "https://hls.bote.gov.taipei/";
  return new URL(u).origin+"/"}catch{return "https://atis.ntpc.gov.tw/"}}
/* 驗證 playlist 真的是 HLS 且第一個分段/子清單抓得到,才回傳可播(2026-12-28) */
async function cctvValidate(hls,depth){
  depth=depth||0;
  const r=await fetch(hls,{headers:{...UA,Referer:cctvReferer(hls)},signal:AbortSignal.timeout(8000),redirect:"follow"});
  if(!r.ok)throw new Error("影像來源回應異常（HTTP "+r.status+"）");
  const body=await r.text();
  if(!body.includes("#EXTM3U"))throw new Error("影像來源沒有回傳可播放的串流");
  const lines=body.split("\n").map(x=>x.trim()).filter(x=>x&&!x.startsWith("#"));
  if(!lines.length)throw new Error("影像串流目前沒有畫面分段");
  const first=new URL(lines[0],r.url||hls).href;
  if(/\.m3u8(\?|$)/.test(first)){
    if(depth>=2)throw new Error("影像串流層級異常");
    return cctvValidate(first,depth+1);
  }
  const seg=await fetch(first,{headers:{...UA,Referer:cctvReferer(first),Range:"bytes=0-1023"},signal:AbortSignal.timeout(8000),redirect:"follow"});
  try{await seg.body?.cancel()}catch{}
  if(!seg.ok&&seg.status!==206)throw new Error("影像分段暫時抓不到（HTTP "+seg.status+"）");
  return hls;
}
async function cctvResolve(stream){
  if(!cctvOk(stream))throw new Error("這支監視器來源不在允許清單");
  if(/\.m3u8(\?|$)/.test(stream))return cctvValidate(stream);
  if(/mjpg|mjpeg/i.test(stream))throw new Error("國道影像改用截圖刷新"); // MJPEG 串流永不結束,不可當框架頁抓
  const nt=stream.match(/atis\.ntpc\.gov\.tw\/.*\/([A-Za-z0-9_-]+)\/?$/);
  if(nt){
    const r=await fetch("https://apiatis.ntpc.gov.tw/atis-api/device/queryCCTVURL/"+encodeURIComponent(nt[1]),
      {headers:{...UA,Referer:"https://atis.ntpc.gov.tw/"},signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw new Error("新北影像服務暫時連不上（HTTP "+r.status+"）");
    const j=await r.json(),url=j?.data?.url;
    if(!url)throw new Error("這支新北監視器目前沒有影像");
    return cctvValidate(url.replace("/flv/","/hls/")+"/live.m3u8");
  }
  // 通用框架頁:抓頁面找 m3u8(相對路徑補完)
  const r=await fetch(stream,{headers:{...UA,Referer:cctvReferer(stream)},signal:AbortSignal.timeout(10000),redirect:"follow"});
  if(!r.ok)throw new Error("影像頁暫時連不上（HTTP "+r.status+"）");
  const html=await r.text();
  const found=[...html.matchAll(/["'`]([^"'` ]+\.m3u8[^"'` ]*)["'`]/g)].map(m=>m[1]);
  let lastErr=null;
  for(const f of found){try{const abs=new URL(f,r.url).href;if(cctvOk(abs))return await cctvValidate(abs)}catch(e){lastErr=e}}
  // 台北 bote 頁面若由 JS 組路徑,試 id 型常見路徑
  const id=new URL(stream).searchParams.get("id");
  if(id&&/bote\.gov\.taipei/.test(stream)){
    for(const cand of [`https://hls.bote.gov.taipei/live/${id}.m3u8`,`https://hls.bote.gov.taipei/hls/${id}/live.m3u8`,`https://hls.bote.gov.taipei/live/${id}/live.m3u8`]){
      try{return await cctvValidate(cand)}catch(e){lastErr=e}}
  }
  throw lastErr||new Error("這支監視器沒有可直接播放的影像格式");
}
/* 國道 MJPEG 截圖代理:串流永不結束,iPhone 直接播黑畫面。
   讀串流抓第一張完整 JPEG(SOI..EOI)就回,前端每 3 秒刷新。 */
async function cctvSnap(u){
  if(!cctvOk(u))return out({error:"來源不在允許清單"},400);
  const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(12000),redirect:"follow"});
  if(!r.ok||!r.body)return out({error:"影像暫時連不上（HTTP "+r.status+"），換一支看看"},502);
  const ct=r.headers.get("content-type")||"";
  if(/^image\/jpe?g/.test(ct)&&!/multipart/.test(ct))
    return new Response(r.body,{headers:{"Content-Type":"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  const reader=r.body.getReader();let buf=new Uint8Array(0);
  try{
    while(buf.length<3_000_000){
      const{done,value}=await reader.read();if(done)break;
      const next=new Uint8Array(buf.length+value.length);next.set(buf);next.set(value,buf.length);buf=next;
      let soi=-1;for(let i=0;i+1<buf.length;i++)if(buf[i]===0xFF&&buf[i+1]===0xD8){soi=i;break}
      if(soi>=0)for(let i=soi+2;i+1<buf.length;i++)if(buf[i]===0xFF&&buf[i+1]===0xD9)
        return new Response(buf.slice(soi,i+2),{headers:{"Content-Type":"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    }
  }finally{try{await reader.cancel()}catch{}}
  return out({error:"這支監視器目前沒有畫面，換一支看看"},502);
}
async function cctvProxy(u,ticket){
  if(!cctvOk(u))return out({error:"來源不在允許清單"},400);
  const ref=cctvReferer(u);
  const r=await fetch(u,{headers:{...UA,Referer:ref,Origin:new URL(ref).origin},signal:AbortSignal.timeout(15000),redirect:"follow"});
  if(!r.ok)return out({error:"影像暫時連不上（HTTP "+r.status+"），換一支看看"},502);
  const ct=r.headers.get("content-type")||"";
  if(/mpegurl|m3u8/.test(ct)||/\.m3u8(\?|$)/.test(u)){
    let body=await r.text();
    if(!body.includes("#EXTM3U"))return out({error:"這支監視器目前沒有畫面，換一支看看"},502);
    body=body.split("\n").map(line=>{
      const t=line.trim();
      if(t&&!t.startsWith("#")){try{return "/api/cctvproxy?u="+encodeURIComponent(new URL(t,r.url||u).href)+(ticket?"&t="+encodeURIComponent(ticket):"")}catch{return line}}
      return line.replace(/URI="([^"]+)"/g,(m,g)=>{try{return 'URI="/api/cctvproxy?u='+encodeURIComponent(new URL(g,r.url||u).href)+(ticket?"&t="+encodeURIComponent(ticket):"")+'"'}catch{return m}});
    }).join("\n");
    return new Response(body,{headers:{"Content-Type":"application/vnd.apple.mpegurl","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  return new Response(r.body,{headers:{"Content-Type":ct||"video/mp2t","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}

/* ===== 中央氣象署 CWA(2026-12-29):金鑰只讀 Worker secret CWA_API_KEY,
   不進 repo/前端/錯誤訊息。/api/cwa 走既有 gateApi(HELM 登入+skyeyes 開關)。
   dataset(官方開放資料平臺核實):F-C0032-001 今明36小時縣市預報、
   W-C0033-001 各縣市天氣警特報、O-A0002-001 自動雨量站雨量、
   E-A0015-001 顯著有感地震、E-A0016-001 小區域有感地震。
   縣市依定位選最近縣市中心(非行政區判定,回應明標);雨量站選最近站。
   各 dataset 平行抓、個別逾時/失敗只該區 ok:false,其餘照常(不全滅);
   快取鍵不含金鑰,失敗時可用舊快取並標 stale。 */
const CWA_COUNTIES=[["臺北市",25.037,121.562],["新北市",25.012,121.465],["桃園市",24.993,121.301],["臺中市",24.162,120.647],["臺南市",22.990,120.185],["高雄市",22.621,120.312],["基隆市",25.132,121.742],["新竹市",24.807,120.968],["新竹縣",24.826,121.012],["苗栗縣",24.560,120.821],["彰化縣",24.075,120.544],["南投縣",23.903,120.687],["雲林縣",23.709,120.431],["嘉義市",23.480,120.449],["嘉義縣",23.459,120.293],["屏東縣",22.673,120.487],["宜蘭縣",24.702,121.737],["花蓮縣",23.987,121.601],["臺東縣",22.755,121.150],["澎湖縣",23.566,119.566],["金門縣",24.433,118.317],["連江縣",26.150,119.949]];
const cwaCache=new Map(); // dataset+參數(無金鑰) -> {t,body}
async function cwaFetch(env,dataset,params,ttl){
  const key=dataset+"?"+new URLSearchParams(params).toString();
  const hit=cwaCache.get(key),now=Date.now();
  if(hit&&now-hit.t<ttl*1000)return{body:hit.body,stale:false};
  try{
    const u=new URL("https://opendata.cwa.gov.tw/api/v1/rest/datastore/"+dataset);
    u.searchParams.set("Authorization",(env.CWA_API_KEY||"").trim());
    for(const[k,v]of Object.entries(params))u.searchParams.set(k,v);
    const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(8000)});
    if(r.status===401||r.status===403)throw new Error("氣象署金鑰驗證失敗，請確認 Cloudflare secret CWA_API_KEY 是否正確");
    if(!r.ok)throw new Error("氣象署資料暫時拿不到（HTTP "+r.status+"）");
    const body=await r.json();
    if(body&&body.success==="false")throw new Error("氣象署資料暫時拿不到，稍後再試");
    cwaCache.set(key,{t:now,body});
    if(cwaCache.size>60)cwaCache.clear();
    return{body,stale:false};
  }catch(e){
    if(hit)return{body:hit.body,stale:true};
    throw new Error(/金鑰|HTTP/.test(String(e.message||e))?e.message:"氣象署連線逾時或暫時連不上，稍後再試");
  }
}
const cwaNum=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>-90?n:null}; // -99缺值/-98無降水/X故障/T雨跡
function cwaForecast(body){
  const loc=body?.records?.location?.[0];
  if(!loc)throw new Error("氣象署預報格式異常，稍後再試");
  const el={};for(const e of loc.weatherElement||[])el[e.elementName]=e.time||[];
  const n=Math.max(...Object.values(el).map(a=>a.length),0);
  const periods=[];
  for(let i=0;i<n;i++){
    const t=(el.Wx||[])[i]||(el.MinT||[])[i]||{};
    const val=k=>{const v=el[k]?.[i]?.parameter?.parameterName;return v==null||String(v).trim()===""?null:String(v).trim()};
    periods.push({start:t.startTime||null,end:t.endTime||null,wx:val("Wx"),pop:val("PoP"),min_t:val("MinT"),max_t:val("MaxT"),ci:val("CI")});
  }
  if(!periods.length)throw new Error("氣象署預報目前沒有資料");
  return{location:loc.locationName,periods};
}
function cwaWarnings(body){
  const loc=body?.records?.location?.[0];
  const raw=loc?.hazardConditions?.hazards;
  const arr=Array.isArray(raw)?raw:raw?[raw]:[];
  return arr.map(h=>{const info=h.info||{}; // 官方形狀 hazards[].info.phenomena/significance,validTime 在 hazards[] 層
    return{phenomena:info.phenomena||info.phenomenon||h.phenomena||h.phenomenon||"天氣特報",
    significance:info.significance||h.significance||"",
    start:h.validTime?.startTime||info.validTime?.startTime||h.startTime||null,
    end:h.validTime?.endTime||info.validTime?.endTime||h.endTime||null}})
    .filter(h=>h.phenomena);
}
function cwaRain(body,lat,lon){
  const stations=(body?.records?.Station||[]).flatMap(st=>{
    const coords=st.GeoInfo?.Coordinates||[];
    const c=coords.find(x=>/WGS84/i.test(x.CoordinateName||""))||coords[0];
    const la=parseFloat(c?.StationLatitude),lo=parseFloat(c?.StationLongitude);
    if(!Number.isFinite(la)||!Number.isFinite(lo))return[];
    const re=st.RainfallElement||{};
    return[{name:st.StationName,id:st.StationId||st.StationID||null,
      county:st.GeoInfo?.CountyName||null,town:st.GeoInfo?.TownName||null,
      dist_km:+km(lat,lon,la,lo).toFixed(2),obs_time:st.ObsTime?.DateTime||null,
      today_mm:cwaNum(re.Now?.Precipitation),past10min_mm:cwaNum(re.Past10Min?.Precipitation),
      past1hr_mm:cwaNum(re.Past1hr?.Precipitation),past3hr_mm:cwaNum(re.Past3hr?.Precipitation),
      past24hr_mm:cwaNum(re.Past24hr?.Precipitation)}];
  }).sort((a,b)=>a.dist_km-b.dist_km).slice(0,3);
  if(!stations.length)throw new Error("氣象署雨量站目前沒有資料");
  return stations;
}
function cwaQuakes(bodies,lat,lon,county){
  const items=[];
  for(const{body,kind}of bodies){
    for(const q of body?.records?.Earthquake||[]){
      const info=q.EarthquakeInfo||{},epi=info.Epicenter||{};
      const la=parseFloat(epi.EpicenterLatitude),lo=parseFloat(epi.EpicenterLongitude);
      const areas=q.Intensity?.ShakingArea||[];
      const mine=areas.find(a=>(a.CountyName||"")===county);
      items.push({kind,no:q.EarthquakeNo??null,origin_time:info.OriginTime||null,
        location:epi.Location||null,depth_km:cwaNum(info.FocalDepth),
        magnitude:cwaNum(info.EarthquakeMagnitude?.MagnitudeValue),
        dist_km:Number.isFinite(la)&&Number.isFinite(lo)?Math.round(km(lat,lon,la,lo)):null,
        county_intensity:mine?.AreaIntensity||null,
        report:(q.ReportContent||"").slice(0,200)||null});
    }
  }
  items.sort((a,b)=>String(b.origin_time||"").localeCompare(String(a.origin_time||"")));
  return items.slice(0,6);
}
async function cwaSection(fn){try{return{ok:true,...await fn()}}catch(e){return{ok:false,error:String(e.message||e).slice(0,120)}}}

/* ===== 環境部 AQI(2026-12-29):金鑰只讀 Worker secret MOENV_API_KEY,
   不進 repo/前端/錯誤訊息/快取鍵。/api/aqi 走既有 gateApi(HELM 登入+skyeyes 開關),
   與 /api/cwa 分開:任一邊失敗只該卡白話失敗,其餘照常(不全滅、不重複入口)。
   dataset(環境部環境資料開放平臺官方頁核實):AQX_P_432「空氣品質指標(AQI)」,
   每小時更新,API:GET https://data.moenv.gov.tw/api/v2/aqx_p_432?format=json&offset=0&limit=1000&api_key=…
   回傳最外層 JSON 陣列,欄位(小寫):sitename/county/siteid/aqi/pollutant/status/
   pm2.5/pm2.5_avg/pm10/o3_8hr/publishtime/longitude/latitude 等(數值皆文字,缺值為空字串)。
   狀態直接用官方 status 原文,不自己用 AQI 換算分級。依定位選最近測站。 */
let aqiCache=null; // {t,rows};全台測站一份,快取鍵不含金鑰
async function moenvFetch(env){
  const now=Date.now(),hit=aqiCache;
  if(hit&&now-hit.t<1800*1000)return{rows:hit.rows,stale:false};
  try{
    const u=new URL("https://data.moenv.gov.tw/api/v2/aqx_p_432");
    u.searchParams.set("format","json");u.searchParams.set("offset","0");u.searchParams.set("limit","1000");
    u.searchParams.set("api_key",(env.MOENV_API_KEY||"").trim());
    const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(8000)});
    if(r.status===401||r.status===403)throw new Error("環境部金鑰驗證失敗，請確認 Cloudflare secret MOENV_API_KEY 是否正確");
    if(!r.ok)throw new Error("環境部空氣資料暫時拿不到（HTTP "+r.status+"）");
    const body=await r.json();
    const rows=Array.isArray(body)?body:(Array.isArray(body?.records)?body.records:null);
    if(!rows||!rows.length)throw new Error("環境部空氣資料暫時拿不到，稍後再試");
    aqiCache={t:now,rows};
    return{rows,stale:false};
  }catch(e){
    if(hit)return{rows:hit.rows,stale:true};
    throw new Error(/金鑰|HTTP|暫時拿不到/.test(String(e.message||e))?e.message:"環境部連線逾時或暫時連不上，稍後再試");
  }
}
const aqiNum=v=>{if(v==null)return null;const s=String(v).trim();if(!s||s==="-"||s==="—")return null;
  const n=parseFloat(s);return Number.isFinite(n)&&n>=0?n:null};
const aqiStr=v=>{const s=v==null?"":String(v).trim();return s||null};
function moenvStations(rows,lat,lon){
  const get=(r,...ks)=>{for(const k of ks)if(r?.[k]!=null)return r[k];return null};
  const stations=rows.flatMap(r=>{
    const la=parseFloat(get(r,"latitude","Latitude")),lo=parseFloat(get(r,"longitude","Longitude"));
    if(!Number.isFinite(la)||!Number.isFinite(lo))return[];
    return[{name:aqiStr(get(r,"sitename","SiteName")),county:aqiStr(get(r,"county","County")),
      site_id:aqiStr(get(r,"siteid","SiteId")),aqi:aqiNum(get(r,"aqi","AQI")),
      status:aqiStr(get(r,"status","Status")),pollutant:aqiStr(get(r,"pollutant","Pollutant")),
      pm25:aqiNum(get(r,"pm2.5","PM2.5")),pm25_avg:aqiNum(get(r,"pm2.5_avg","PM2.5_AVG")),
      pm10:aqiNum(get(r,"pm10","PM10")),o3_8hr:aqiNum(get(r,"o3_8hr","O3_8hr")),
      publish_time:aqiStr(get(r,"publishtime","PublishTime")),
      dist_km:+km(lat,lon,la,lo).toFixed(2)}];
  }).sort((a,b)=>a.dist_km-b.dist_km).slice(0,3);
  if(!stations.length)throw new Error("環境部測站目前沒有資料");
  return stations;
}


/* ===== 測速提醒第一版(2027-01-02 使用者拍板):警政署開放資料「測速執法設置點」
   (data.gov.tw dataset 7320,政府資料開放授權,每日更新)。Worker 抓 CSV 快取 12 小時,
   依定位回 3 公里內點位,不把全國整包塞前端;走既有 gateApi(登入+skyeyes 開關)。
   下載網址先向 data.gov.tw API 查最新 resource,查不到用已知網址備援。
   direct 拍攝方向是自由文字(143 種寫法):解析成行進方位角陣列,解析不了回 null
   (前端只用「在前方」過濾,不亂猜方向)。抓不到資料回 ok:false 白話,不編造點位。 */
const SPEEDCAM_FALLBACK="https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/EA5E6FCD-B82D-43B7-A5CF-E9893253187E/resource/57BEC507-0CF2-447A-96EF-3BBE772477C4/download";
const SC_DIRS={"北":0,"東北":45,"東":90,"東南":135,"南":180,"西南":225,"西":270,"西北":315};
function scBearings(direct){
  let s=String(direct||"").trim().replace(/[(（]區間測速[)）]/g,"").trim();
  if(!s)return null;
  if(/雙向|多向|相向/.test(s)){
    if(s.includes("南北"))return[0,180];
    if(s.includes("東西"))return[90,270];
    return[0,90,180,270];
  }
  if(s==="南北"||s==="南北向")return[0,180];
  if(s==="東西"||s==="東西向")return[90,270];
  let m=s.match(/^(東北|東南|西北|西南|北|東|南|西)(?:向|往)(東北|東南|西北|西南|北|東|南|西)/);
  if(m)return[SC_DIRS[m[2]]];
  if(s.startsWith("南下"))return[180];
  if(s.startsWith("北上"))return[0];
  m=s.match(/^往(東北|東南|西北|西南|北|東|南|西)(?:方向)?$/);
  if(m)return[SC_DIRS[m[1]]];
  m=s.match(/^(東北|東南|西北|西南|北|東|南|西)向$/);
  if(m)return[SC_DIRS[m[1]]];
  m=s.match(/往(東北|東南|西北|西南|北|東|南|西)$/);
  if(m)return[SC_DIRS[m[1]]];
  return null;
}
function scParseCsv(csv){
  const rows=[];let row=[],cell="",q=false;
  const src=csv.replace(/^\uFEFF/,"");
  for(let i=0;i<src.length;i++){
    const c=src[i];
    if(q){if(c==='"'){if(src[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"')q=true;
    else if(c===","){row.push(cell);cell=""}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&src[i+1]==="\n")i++;row.push(cell);cell="";if(row.length>1)rows.push(row);row=[]}
    else cell+=c;
  }
  if(cell||row.length){row.push(cell);if(row.length>1)rows.push(row)}
  if(!rows.length)return[];
  const head=rows[0].map(h=>h.trim());
  const idx=k=>head.indexOf(k);
  const iCity=idx("CityName"),iAddr=idx("Address"),iLon=idx("Longitude"),iLat=idx("Latitude"),iDir=idx("direct"),iLim=idx("limit");
  const items=[];
  for(const r of rows.slice(1)){
    const lat=parseFloat(r[iLat]),lon=parseFloat(r[iLon]),limit=parseInt(r[iLim],10);
    if(!(lat>=21&&lat<=26.6&&lon>=117.9&&lon<=122.6))continue; // 含中文表頭列
    items.push({lat,lon,limit:Number.isFinite(limit)&&limit>0?limit:null,
      dir:scBearings(r[iDir]),direct:String(r[iDir]||"").trim().slice(0,30),
      addr:String(r[iAddr]||"").trim().slice(0,60),city:String(r[iCity]||"").trim().slice(0,10)});
  }
  return items;
}
let scCache=null; // {t,items}
async function scFetchAll(){
  const now=Date.now();
  if(scCache&&now-scCache.t<12*3600*1000)return{items:scCache.items,stale:false};
  try{
    let url=SPEEDCAM_FALLBACK;
    try{
      const meta=await json("https://data.gov.tw/api/v2/rest/dataset/7320",12*3600);
      const dist=(meta?.result?.distribution||[]).find(d=>d.resourceDownloadUrl);
      if(dist)url=dist.resourceDownloadUrl;
    }catch(e){/* 用備援網址 */}
    const csv=new TextDecoder().decode(await fetchCached(url,12*3600));
    const items=scParseCsv(csv);
    if(items.length<100)throw new Error("測速資料格式異常");
    scCache={t:now,items};
    return{items,stale:false};
  }catch(e){
    if(scCache)return{items:scCache.items,stale:true};
    throw new Error("測速資料暫時拿不到");
  }
}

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
 async tdxstatus(q,env){const cid=(env?.TDX_CLIENT_ID||"").trim(),csec=(env?.TDX_CLIENT_SECRET||"").trim();
   return out({configured:!!(cid&&csec),note:cid?"TDX 已設定":"TDX 金鑰待設定（Cloudflare Worker secret）"})}

 /* 輕量導航助手(2027-01-02):地理編碼+路線預覽,走既有 gateApi(登入+skyeyes 開關)。
    Nominatim/OSRM 公開服務:只由使用者按預覽觸發、無自動完成、結果快取、
    UA/Referer 表明身分、每秒至多 1 次的政策靠快取+單次觸發守住。 */
 ,async geocode(q){
   const query=(q.get("q")||"").trim().slice(0,120);
   if(query.length<2)return out({ok:false,error:"目的地太短，請輸入地址或地名。"});
   const u="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=tw&q="+encodeURIComponent(query);
   let arr;
   try{arr=JSON.parse(new TextDecoder().decode(await fetchCached(u,86400,
     {"User-Agent":"HELM-Skyeyes/1.0 (https://skyeye-nearby.qq1025.workers.dev)",
      "Referer":"https://skyeye-nearby.qq1025.workers.dev/","Accept-Language":"zh-TW"})))}
   catch{return out({ok:false,error:"查目的地座標的服務暫時連不上"})}
   const hit=Array.isArray(arr)&&arr[0];
   const lat=hit?+hit.lat:NaN,lon=hit?+hit.lon:NaN;
   if(!hit||!(lat>=21.5&&lat<=26.6&&lon>=117.9&&lon<=122.6))
     return out({ok:false,error:"找不到這個目的地，換個寫法試試（例：加縣市或區）"});
   return out({ok:true,lat,lon,label:String(hit.display_name||query).slice(0,120),
     note:"© OpenStreetMap contributors · Nominatim"});
 }
 ,async route(q){
   const parse=v=>{const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec((v||"").trim());
     return m?[+m[1],+m[2]]:null};
   const from=parse(q.get("from")),to=parse(q.get("to"));
   const inTw=pt=>pt&&pt[0]>=21.5&&pt[0]<=26.6&&pt[1]>=117.9&&pt[1]<=122.6;
   if(!inTw(from)||!inTw(to))return out({ok:false,error:"起訖座標不正確，無法預覽路線"});
   const u=`https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson&steps=false`;
   let d;
   try{d=JSON.parse(new TextDecoder().decode(await fetchCached(u,600,
     {"User-Agent":"HELM-Skyeyes/1.0 (https://skyeye-nearby.qq1025.workers.dev)",
      "Referer":"https://skyeye-nearby.qq1025.workers.dev/"})))}
   catch{return out({ok:false,error:"算路線的服務暫時連不上"})}
   const r=d&&d.code==="Ok"&&d.routes&&d.routes[0];
   const raw=r&&r.geometry&&r.geometry.coordinates;
   if(!r||!Array.isArray(raw)||raw.length<2)
     return out({ok:false,error:"這條路線暫時算不出來"});
   const stride=Math.max(1,Math.ceil(raw.length/600));
   const coords=[];
   for(let i=0;i<raw.length;i+=stride)coords.push([+raw[i][1].toFixed(6),+raw[i][0].toFixed(6)]);
   const last=raw[raw.length-1];
   if(coords[coords.length-1][0]!==+last[1].toFixed(6))coords.push([+last[1].toFixed(6),+last[0].toFixed(6)]);
   return out({ok:true,dist_km:+(r.distance/1000).toFixed(1),
     dur_min:Math.round(r.duration/60),coords,
     note:"路線 © OpenStreetMap contributors · OSRM，僅供沿途鏡頭預覽"});
 }
 ,async tdxcctv(q,env){
   /* 沒指定縣市時,依定位自動抓最近兩個縣市合併(例:三重蘆洲交界同時抓台北+新北),附近優先 */
   const CENTERS={Taipei:[25.04,121.56],NewTaipei:[25.01,121.46],Taoyuan:[24.99,121.30],Taichung:[24.14,120.68],Tainan:[22.99,120.21],Kaohsiung:[22.62,120.31],Keelung:[25.13,121.74],Hsinchu:[24.80,120.97],HsinchuCounty:[24.83,121.01],MiaoliCounty:[24.56,120.82],ChanghuaCounty:[24.05,120.54],NantouCounty:[23.96,120.97],YunlinCounty:[23.71,120.43],Chiayi:[23.48,120.45],ChiayiCounty:[23.45,120.25],PingtungCounty:[22.55,120.55],YilanCounty:[24.70,121.74],HualienCounty:[23.99,121.60],TaitungCounty:[22.76,121.14],PenghuCounty:[23.57,119.58],KinmenCounty:[24.43,118.32],LienchiangCounty:[26.16,119.95]};
   let cities;
   if(TDX_CITIES.includes(q.get("city")))cities=[q.get("city")];
   else{try{const[lat,lon]=latlon(q);
     cities=Object.entries(CENTERS).sort((a,b)=>km(lat,lon,...a[1])-km(lat,lon,...b[1])).slice(0,2).map(e=>e[0]);
   }catch{cities=["Taipei"]}}
   /* 國道(Freeway)+省道/快速公路(Highway)+縣市平面/高架,三路合併。
      kind: freeway=國道, elevated=高架/快速, ground=平面;前端圖釘分色+篩選。 */
   const ELEV=/高架|快速道路|快速公路|環河|市民大道|建國|新生|水源|堤頂|洲美|台\s?6[145]|台\s?7[468]|台\s?8[2468]|台\s?1\s?高架/;
   const kindOf=(src,c)=>src==="Freeway"?"freeway":(ELEV.test((c.RoadName||"")+(c.SurveillanceDescription||""))?"elevated":"ground");
   const labelOf=k=>k==="freeway"?"國道":k==="elevated"?"高架·快速":"平面";
   const sources=[...cities.map(c=>({src:"City",city:c,path:`/v2/Road/Traffic/CCTV/City/${c}?$format=JSON`})),
     {src:"Freeway",path:"/v2/Road/Traffic/CCTV/Freeway?$format=JSON"},
     {src:"Highway",path:"/v2/Road/Traffic/CCTV/Highway?$format=JSON"}];
   const datas=await Promise.all(sources.map(s=>tdx(env,s.path).then(d=>({s,d})).catch(e=>({s,d:null,err:String(e.message||e).slice(0,80)}))));
   if(datas.every(x=>!x.d)) return tdxPending();
   const diag={};let items=[];
   for(const{s,d,err}of datas){
     const arr=d?.CCTVs||(Array.isArray(d)?d:[]);
     diag[s.src+(s.city?":"+s.city:"")]={count:arr.length,...(err?{err}:{})};
     items.push(...arr.map(c=>{const kind=kindOf(s.src,c);return{name:c.SurveillanceDescription||c.CCTVID,road:c.RoadName,city:s.city||s.src,src:s.src,kind,kind_label:labelOf(kind),lat:c.PositionLat,lon:c.PositionLon,stream:c.VideoStreamURL||c.VideoImageURL,image:c.VideoImageURL}}));
   }
   try{const[lat,lon]=latlon(q);items=items.filter(i=>i.lat&&i.lon&&i.stream)
     .map(i=>({...i,dist_km:+km(lat,lon,+i.lat,+i.lon).toFixed(2)})).sort((a,b)=>a.dist_km-b.dist_km)}catch{}
   /* 各類保留最近若干支,避免平面鏡頭把國道/高架擠掉 */
   const keep={freeway:30,elevated:25,ground:25},seen={freeway:0,elevated:0,ground:0},picked=[];
   for(const i of items){if(seen[i.kind]<keep[i.kind]){seen[i.kind]++;picked.push(i)}}
   picked.sort((a,b)=>(a.dist_km??999)-(b.dist_km??999));
   return out({configured:true,cities,diag,counts:seen,items:picked,note:"交通部 TDX CCTV:國道+省道/快速+縣市(最近兩縣市),附近優先"})}
 ,async tdxmetro(q,env){const sys=["TRTC","KRTC","TYMC","KLRT"].includes(q.get("system"))?q.get("system"):"TRTC";
   const data=await tdx(env,`/v2/Rail/Metro/LiveBoard/${sys}?$format=JSON`); if(!data) return tdxPending();
   const items=(Array.isArray(data)?data:[]).slice(0,30).map(m=>({station:m.StationName?.Zh_tw||m.StationID,line:m.LineName?.Zh_tw,destination:m.DestinationStationName?.Zh_tw,estimate_min:m.EstimateTime,update:m.UpdateTime}));
   return out({configured:true,system:sys,items,note:"交通部 TDX 捷運到站（台北只顯示即將進站）"})}
 ,async tdxtraffic(q,env){const city=TDX_CITIES.includes(q.get("city"))?q.get("city"):"Taipei";
   const data=await tdx(env,`/v2/Road/Traffic/Live/CongestionLevel/City/${city}?$format=JSON`); if(!data) return tdxPending();
   return out({configured:true,city,items:(data.CongestionLevels||data||[]).slice(0,30),note:"交通部 TDX 路況壅塞"})}

 ,async cctvplay(q,env){const stream=q.get("stream")||"";
   let hls;
   try{hls=await cctvResolve(stream)}
   catch(e){return out({ok:false,kind:"resolve_failed",error:String(e.message||e).slice(0,120)},502)}
   const ticket=await mintTicket(env);
   return out({ok:true,hls,play:"/api/cctvproxy?u="+encodeURIComponent(hls)+(ticket?"&t="+encodeURIComponent(ticket):""),note:"後端已解析並驗證串流,經本站代理播放,不另開新頁"})}
 ,async cctvticket(q,env){const ticket=await mintTicket(env);
   if(!ticket)return out({error:"監視器代理票券未設定（SKYEYES_TICKET_SECRET）"},503);
   return out({ok:true,ticket,expires_in:900})}
 ,async authcheck(q,env,req){const r=await checkSkyeyes(req,env);
   return out({ok:r.ok,auth_mode:authMode(env),feature:"skyeyes",...(r.ok?{}:{error:r.error})},r.ok?200:r.code)}
 ,async cwa(q,env){const[lat,lon]=latlon(q);
   if(!(env?.CWA_API_KEY||"").trim())
     return out({configured:false,note:"氣象署金鑰待設定：到 Cloudflare Worker skyeye-nearby 的 Settings > Variables and Secrets 加 CWA_API_KEY，設定後自動啟用官方預報/特報/雨量/地震。"});
   const near=CWA_COUNTIES.map(([name,la,lo])=>({name,dist_km:+km(lat,lon,la,lo).toFixed(1)}))
     .sort((a,b)=>a.dist_km-b.dist_km)[0];
   const county={name:near.name,dist_km:near.dist_km,basis:"依定位選最近縣市中心，非行政區判定；交界附近請以所在縣市官方資訊為準"};
   const[forecast,warnings,rain,quakeSig,quakeSmall]=await Promise.all([
     cwaSection(async()=>{const{body,stale}=await cwaFetch(env,"F-C0032-001",{locationName:near.name},1800);
       return{...cwaForecast(body),stale}}),
     cwaSection(async()=>{const{body,stale}=await cwaFetch(env,"W-C0033-001",{locationName:near.name},300);
       return{items:cwaWarnings(body),stale}}),
     cwaSection(async()=>{const{body,stale}=await cwaFetch(env,"O-A0002-001",{},300);
       return{stations:cwaRain(body,lat,lon),stale}}),
     cwaSection(async()=>{const{body,stale}=await cwaFetch(env,"E-A0015-001",{limit:"5"},300);
       return{body,stale}}),
     cwaSection(async()=>{const{body,stale}=await cwaFetch(env,"E-A0016-001",{limit:"5"},300);
       return{body,stale}}),
   ]);
   const quakeBodies=[quakeSig.ok&&{body:quakeSig.body,kind:"顯著有感"},quakeSmall.ok&&{body:quakeSmall.body,kind:"小區域有感"}].filter(Boolean);
   const quakes=quakeBodies.length
     ?{ok:true,items:cwaQuakes(quakeBodies,lat,lon,near.name),stale:!!(quakeSig.stale||quakeSmall.stale),
       ...(quakeSig.ok&&quakeSmall.ok?{}:{error:"其中一類地震報告暫時拿不到，先顯示另一類"})}
     :{ok:false,error:quakeSig.error||quakeSmall.error||"氣象署地震報告暫時拿不到"};
   return out({configured:true,county,forecast,warnings,rain,quakes,
     updated_at:new Date().toISOString(),
     note:"中央氣象署開放資料：F-C0032-001 36小時預報、W-C0033-001 警特報、O-A0002-001 雨量站、E-A0015-001/E-A0016-001 地震報告"})}
 ,async aqi(q,env){const[lat,lon]=latlon(q);
   if(!(env?.MOENV_API_KEY||"").trim())
     return out({configured:false,note:"環境部金鑰待設定：到 Cloudflare Worker skyeye-nearby 的 Settings > Variables and Secrets 加 MOENV_API_KEY，設定後自動啟用官方測站 AQI。"});
   try{
     const{rows,stale}=await moenvFetch(env);
     const stations=moenvStations(rows,lat,lon);
     return out({configured:true,ok:true,stale,station:stations[0],stations,
       updated_at:new Date().toISOString(),
       note:"環境部環境資料開放平臺 AQX_P_432 空氣品質指標（每小時更新），依定位選最近測站；狀態為官方 status 原文"});
   }catch(e){
     return out({configured:true,ok:false,error:String(e.message||e).slice(0,120)});
   }}

 ,async speedcam(q){
   const[lat,lon]=latlon(q);
   let all;
   try{all=await scFetchAll()}
   catch(e){return out({ok:false,error:"測速資料暫時拿不到，測速提醒先暫停；小窗速度照常顯示。"})}
   const items=all.items
     .map(i=>({...i,dist_km:+km(lat,lon,i.lat,i.lon).toFixed(3)}))
     .filter(i=>i.dist_km<=3)
     .sort((a,b)=>a.dist_km-b.dist_km)
     .slice(0,60);
   return out({ok:true,stale:all.stale,total:all.items.length,items,
     note:"內政部警政署「測速執法設置點」開放資料（data.gov.tw dataset 7320），每日更新；實際速限與設置以現場標示為準"});
 }
 ,async interchange(q){
   /* 前方交流道/出口(2027-01-02 使用者定調最重要資訊,五股高架/平面分流最易走錯):
      OSM motorway_junction 節點(國道+快速道路+市區快速路出口,名稱/出口編號/目的地),
      再查節點連接的 motorway/trunk 路段標籤判層級:路段名含「高架」或 layer>=2 標高架,
      ref 以「高架」開頭亦同;分不出就不標,不假裝分得出平面。路名一併回(例:汐止五股高架道路)。
      Overpass 以 0.05 度格網快取 1 天,主站失敗換備援站;走既有 gateApi。
      高公局「高速公路交流道座標」CSV 統計至 2023 且分路線 BIG5,OSM 較新且含快速道路,故擇 OSM。 */
   const[lat,lon]=latlon(q);
   const glat=Math.round(lat/0.05)*0.05,glon=Math.round(lon/0.05)*0.05;
   const query=`[out:json][timeout:20];node["highway"="motorway_junction"](around:9000,${glat.toFixed(3)},${glon.toFixed(3)})->.j;.j out body;way(bn.j)["highway"~"^(motorway|trunk)(_link)?$"];out body;`;
   let data=null;
   for(const host of["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]){
     try{
       const body=await fetchCached(host+"?data="+encodeURIComponent(query),86400,
         {"User-Agent":"HELM-Skyeyes/1.0 (https://skyeye-nearby.qq1025.workers.dev)",
          "Referer":"https://skyeye-nearby.qq1025.workers.dev/"});
       data=JSON.parse(new TextDecoder().decode(body));
       if(data&&Array.isArray(data.elements))break;
       data=null;
     }catch(e){/* 換備援站 */}
   }
   if(!data)return out({ok:false,error:"交流道資料暫時拿不到，先顯示其他資訊。"});
   const waysByNode=new Map();
   for(const e of data.elements){
     if(e.type!=="way"||!Array.isArray(e.nodes))continue;
     for(const nid of e.nodes){
       if(!waysByNode.has(nid))waysByNode.set(nid,[]);
       waysByNode.get(nid).push(e.tags||{});
     }
   }
   const byName=new Map();
   for(const e of data.elements){
     if(e.type!=="node")continue;
     const t=e.tags||{},name=(t["name:zh"]||t.name||"").trim();
     if(!name||!(e.lat>=21&&e.lat<=26.6&&e.lon>=117.9&&e.lon<=122.6))continue;
     const ways=waysByNode.get(e.id)||[];
     const main=ways.filter(w=>/^(motorway|trunk)$/.test(w.highway||""));
     const roadWay=main.find(w=>w.name)||ways.find(w=>w.name);
     /* 只在資料明確時標高架(出口編號或所在路段名含高架);節點常同時連高架與平面,
        用 layer 猜會誤標,寧可不標也不假裝分得出 */
     const elevated=String(t.ref||"").startsWith("高架")
       ||/高架/.test(roadWay?.name||"");
     const item={name:name.slice(0,24),ref:String(t.ref||"").trim().slice(0,8)||null,
       dest:String(t.destination||t.exit_to||"").split(";")[0].trim().slice(0,24)||null,
       road:roadWay?String(roadWay.name).slice(0,24):null,
       level:elevated?"高架":null,
       lat:e.lat,lon:e.lon,dist_km:+km(lat,lon,e.lat,e.lon).toFixed(3)};
     if(item.dist_km>8)continue;
     const key=item.name+"|"+(item.ref||"")+"|"+(item.level||"");
     if(!byName.has(key)||item.dist_km<byName.get(key).dist_km)byName.set(key,item);
   }
   const items=[...byName.values()].sort((a,b)=>a.dist_km-b.dist_km).slice(0,30);
   return out({ok:true,items,note:"交流道/出口 © OpenStreetMap contributors（motorway_junction+路段標籤判高架）,實際出口以現場標誌為準"});
 }
};
export default{async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==="/manifest.webmanifest")return Response.json({name:"天眼 · 周邊",short_name:"天眼周邊",start_url:"/",display:"standalone",background_color:"#0b1220",theme_color:"#0b1220",icons:[]},{headers:{"Content-Type":"application/manifest+json"}});
  if(u.pathname==="/health")return out({ok:true,service:"skyeye-nearby",auth_mode:authMode(env)});
  if(u.pathname==="/api/cctvsnap"){try{return await cctvSnap(u.searchParams.get("u")||"")}catch(e){return out({error:"影像暫時連不上，換一支看看"},502)}}
  if(u.pathname==="/api/cctvproxy"){const ticket=u.searchParams.get("t")||"";if(authMode(env)==="on"&&!(await verifyTicket(env,ticket))){const denied=await gateApi(req,env);if(denied)return denied}try{return await cctvProxy(u.searchParams.get("u")||"",ticket||null)}catch(e){return out({error:"影像暫時連不上（"+String(e.message||e).slice(0,80)+"），換一支看看"},502)}}
  const m=u.pathname.match(/^\/api\/(\w+)$/);
  if(m&&api[m[1]]){if(m[1]!=="authcheck"){const denied=await gateApi(req,env);if(denied)return denied}try{return await api[m[1]](u.searchParams,env,req)}catch(e){return out({error:String(e.message||e)},502)}}
  return new Response(HTML,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-cache","Content-Security-Policy":"frame-ancestors 'self' https://qqweasdzxc.github.io","X-Content-Type-Options":"nosniff"}});
}};
