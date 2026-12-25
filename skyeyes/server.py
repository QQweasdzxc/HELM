#!/usr/bin/env python3
"""天眼·周邊 本機伺服器：靜態頁面 + 免金鑰公開資料代理/篩選。
大檔（公車、停車場）在 server 端依定位篩最近幾筆，手機只收小 JSON。
用法：python3 server.py [port]
注意：手機定位多數瀏覽器需要 HTTPS 或 localhost；區網 http 可能被擋退回台北預設。
"""
import gzip, json, math, re, sys, time, urllib.request
import xml.etree.ElementTree as ET
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
UA = {"User-Agent": "Mozilla/5.0 skyeye-nearby/0.2"}
_cache = {}

def fetch(url, ttl=60, gz=False):
    now = time.time()
    if url in _cache and now - _cache[url][0] < ttl:
        return _cache[url][1]
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        body = r.read()
    if gz:
        body = gzip.decompress(body)
    _cache[url] = (now, body)
    return body

def fetch_json(url, ttl=60, gz=False):
    return json.loads(fetch(url, ttl, gz))

def km(a, b, c, d):
    t = math.radians
    h = math.sin(t(c-a)/2)**2 + math.cos(t(a))*math.cos(t(c))*math.sin(t(d-b)/2)**2
    return 2*6371*math.asin(math.sqrt(h))

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def do_GET(self):
        p = urlparse(self.path); q = parse_qs(p.query)
        routes = {"/api/flights": self.flights, "/api/bus": self.bus,
                  "/api/parking": self.parking, "/api/oil": self.oil,
                  "/api/invoice": self.invoice, "/api/stock": self.stock,
                  "/api/typhoon": self.typhoon, "/api/reservoir": self.reservoir}
        if p.path in routes:
            try:
                return routes[p.path](q)
            except Exception as e:
                return self.send_json({"error": str(e)}, 502)
        return super().do_GET()

    def latlon(self, q):
        lat = float(q["lat"][0]); lon = float(q["lon"][0])
        assert -90 <= lat <= 90 and -180 <= lon <= 180
        return lat, lon

    def flights(self, q):
        lat, lon = self.latlon(q)
        nm = max(1, min(250, int(float(q.get("nm", ["25"])[0]))))
        body = fetch(f"https://api.adsb.lol/v2/point/{lat}/{lon}/{nm}", ttl=15)
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store"); self.end_headers()
        self.wfile.write(body)

    def bus(self, q):
        lat, lon = self.latlon(q)
        base = "https://tcgbusfs.blob.core.windows.net/blobbus/"
        stops = fetch_json(base+"GetStop.gz", ttl=3600, gz=True)["BusInfo"]
        routes = {r["Id"]: r["nameZh"] for r in fetch_json(base+"GetRoute.gz", ttl=3600, gz=True)["BusInfo"]}
        est_raw = fetch_json(base+"GetEstimateTime.gz", ttl=60, gz=True)
        est = {(e["RouteID"], e["StopID"]): e["EstimateTime"] for e in est_raw["BusInfo"]}
        near = []
        for s in stops:
            try: d = km(lat, lon, float(s["latitude"]), float(s["longitude"]))
            except Exception: continue
            if d <= 1.0:
                near.append((d, s))
        near.sort(key=lambda x: x[0])
        out, seen = [], set()
        for d, s in near:
            key = (s["nameZh"], s["routeId"])
            if key in seen: continue
            seen.add(key)
            e = est.get((s["routeId"], s["Id"]))
            out.append({"stop": s["nameZh"], "route": routes.get(s["routeId"], str(s["routeId"])),
                        "dist_km": round(d, 3), "estimate_sec": int(e) if e is not None else None,
                        "go_back": s.get("goBack")})
            if len(out) >= 10: break
        self.send_json({"update": est_raw["EssentialInfo"].get("UpdateTime"), "items": out,
                        "note": "台北市公車免金鑰開放資料；其他縣市與捷運到站需交通部 TDX Key"}, 200)

    def parking(self, q):
        lat, lon = self.latlon(q)
        base = "https://tcgbusfs.blob.core.windows.net/blobtcmsv/"
        desc = fetch_json(base+"TCMSV_alldesc.json", ttl=3600)["data"]["park"]
        avail_raw = fetch_json(base+"TCMSV_allavailable.json", ttl=60)["data"]
        avail = {p["id"]: p for p in avail_raw["park"]}
        out = []
        for p in desc:
            try:
                c = p["EntranceCoord"]["EntrancecoordInfo"][0]
                d = km(lat, lon, float(c["Xcod"]), float(c["Ycod"]))
            except Exception: continue
            a = avail.get(p["id"], {})
            out.append({"name": p["name"], "area": p.get("area"), "address": p.get("address"),
                        "dist_km": round(d, 3), "available_car": a.get("availablecar"),
                        "total_car": p.get("totalcar"), "pay": (p.get("payex") or "")[:60]})
        out.sort(key=lambda x: x["dist_km"])
        self.send_json({"update": avail_raw.get("UPDATETIME"), "items": out[:8],
                        "note": "台北市停車場免金鑰開放資料；其他縣市需 TDX Key 或各縣市開放資料"}, 200)

    def oil(self, q):
        data = fetch_json("https://vipmbr.cpc.com.tw/opendata/sixtypeoillistprice", ttl=3600)
        items = [{"name": r["產品名稱"], "price": r["參考牌價_金額"],
                  "unit": r["計價單位"], "effective": r["牌價生效日期"]}
                 for r in data if r.get("型別名稱") == "汽柴油零售"]
        self.send_json({"items": items, "note": "台灣中油官方牌價（data.gov.tw 資料集 166537）；台塑與各加油站個別售價不在此"}, 200)

    def invoice(self, q):
        xml = fetch("https://invoice.etax.nat.gov.tw/invoice.xml", ttl=3600).decode("utf-8", "ignore")
        items = []
        for m in re.finditer(r"<item>(.*?)</item>", xml, re.S):
            block = m.group(1)
            title = re.search(r"<title><!\[CDATA\[(.*?)\]\]>", block, re.S)
            desc = re.search(r"<description><!\[CDATA\[(.*?)\]\]>", block, re.S)
            text = re.sub(r"<[^>]+>", " ", desc.group(1)) if desc else ""
            items.append({"period": title.group(1).strip() if title else "",
                          "numbers": re.sub(r"\s+", " ", text).strip()})
        self.send_json({"items": items[:3],
                        "note": "財政部 RSS；只有特別獎/特獎/頭獎，雲端發票專屬獎不在 RSS 內"}, 200)

    def stock(self, q):
        codes = "tse_t00.tw|tse_0050.tw|tse_00878.tw|tse_2330.tw|otc_6898.tw"
        url = "https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=" + urllib.request.quote(codes) + "&json=1&delay=0"
        data = fetch_json(url, ttl=30)
        items = []
        for m in data.get("msgArray", []):
            price = m.get("z") if m.get("z") not in (None, "-") else m.get("y")
            prev = m.get("y")
            chg = None
            try: chg = round((float(price)-float(prev))/float(prev)*100, 2)
            except Exception: pass
            items.append({"code": m.get("c"), "name": m.get("n"), "price": price,
                          "prev_close": prev, "change_pct": chg,
                          "date": m.get("d"), "time": m.get("t")})
        self.send_json({"items": items, "note": "證交所 MIS 非官方即時源，可能延遲或限流；休市顯示最後收盤"}, 200)

    def typhoon(self, q):
        lat, lon = self.latlon(q)
        data = fetch_json("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventtype=TC", ttl=1800)
        out = []
        for f in data.get("features", []):
            p = f.get("properties", {})
            if p.get("eventtype") != "TC": continue
            # GDACS 會回歷史事件，只留進行中/近兩天結束的
            to = (p.get("todate") or "")[:10]
            if to and to < time.strftime("%Y-%m-%d", time.gmtime(time.time()-2*86400)): continue
            c = f.get("geometry", {}).get("coordinates") or [None, None]
            d = km(lat, lon, c[1], c[0]) if c[0] is not None else None
            out.append({"name": p.get("name") or p.get("eventname"), "alert": p.get("alertlevel"),
                        "dist_km": round(d) if d else None, "lat": c[1], "lon": c[0],
                        "from": p.get("fromdate"), "to": p.get("todate")})
        out.sort(key=lambda x: x["dist_km"] or 99999)
        self.send_json({"items": out[:5],
                        "note": "GDACS 國際災害警報（免金鑰）；台灣官方颱風警報以氣象署為準，氣象署 API 需申請 Key"}, 200)

    def reservoir(self, q):
        # 水利署防災資訊服務網公開 Web 服務（免金鑰）；opendata.wra.gov.tw 會擋程式連線，改用此官方服務
        xml = fetch("https://fhy.wra.gov.tw/dmchy/wra/GeneralWS/ws/wsgeneral.asmx/wsReservoirInfo", ttl=900)
        root_el = ET.fromstring(xml)
        items = []
        for t in root_el.iter():
            if not (t.tag.endswith("}Table") or t.tag == "Table"):
                continue
            row = {c.tag.split("}")[-1]: c.text for c in t}
            try: rate = float(row["CapacityRate"])
            except Exception: continue
            items.append({"name": row.get("res_name"), "date": row.get("DATE"),
                          "water_level": row.get("WaterLine"), "capacity_rate": rate})
        items.sort(key=lambda x: x["capacity_rate"])
        self.send_json({"items": items,
                        "note": "經濟部水利署防災資訊服務網即時水情（免金鑰）；各水庫更新頻率不一，以資料時間為準"}, 200)

    def send_json(self, obj, code):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store"); self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f"天眼·周邊： http://localhost:{port}/")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
