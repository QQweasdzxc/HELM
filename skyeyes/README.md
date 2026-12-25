# 天眼 · 周邊（手機版原型）

不看地球，看自己周邊：手機定位為中心，一頁大按鈕看附近路況、天氣、飛機、地震颱風、
空氣、雨量、公車、停車、油價、發票、股價、港口風浪、風場、雷達回波、水庫、警廣、航管 ATC、景點直播。
靈感來自 God's Eye View（bilawalsidhu/gods-eye-view），但這是重新寫的輕量手機版，沒有複製它的程式碼。
浮動視窗網頁做不到（要原生 App），之後做 App 再調整；開車請勿操作手機。

## 怎麼打開

```bash
cd ~/workspace/skyeye-nearby
python3 server.py
```

- 電腦：打開 http://localhost:8765/
- 手機（同 Wi-Fi）：打開 http://<電腦區網IP>:8765/
- 直接開 index.html 可看天氣／地震／監視器／空氣／雨量／港口風浪／風場／雷達回波／
  警廣／ATC 連結／景點直播；公車、停車、油價、發票、股價、颱風、飛機、水庫需經
  server.py 代理（CORS 或大檔篩選），頁面會老實標示。

⚠️ 手機定位在多數瀏覽器需要 **HTTPS**（或 localhost）。用區網 http 開時定位可能被擋，
頁面會自動退回台北市中心預設；正式使用建議部署到 HTTPS（例如 Cloudflare）。

## 資料來源與限制（老實標，2026-12-25 實測）

| 項目 | 來源 | 限制 |
|---|---|---|
| 定位 | 手機 Geolocation | 拒絕／被擋時預設台北市中心 |
| 交通路況監視器 | Live-Environment-Streams 公開清單（TDX 基隆市 CCTV）＋高速公路1968連結 | **免金鑰清單只有基隆 63 支**；全台影像與即時壅塞需交通部 TDX Key（未串） |
| 地震 | USGS（免金鑰） | 近 7 天台灣周邊；小地震不如氣象署完整 |
| 颱風 | GDACS 國際警報（免金鑰，server 篩進行中事件） | 官方警報以氣象署為準；氣象署 API 需 Key（未串） |
| 空氣品質 AQI | Open-Meteo 空氣品質（免金鑰） | 模式值；環境部官方測站需 Key（未串） |
| 雨量 | Open-Meteo（免金鑰） | 模式值；氣象署雨量站需 Key |
| 河川水位 | —（未串） | 水利署開放資料站台（opendata.wra.gov.tw）擋程式存取；頁面附官方連結 |
| 港口風浪 | Open-Meteo Marine（免金鑰，8 港外海座標） | 模式估算浪高／浪向／週期，非港務實測浮標 |
| 風場 | Open-Meteo（免金鑰） | 風速／風向／陣風＋未來 6 小時，模式值 |
| 雷達回波 | 中央氣象署公開圖 CV1_3600.png | 官方圖，時間以圖上標示為準 |
| 水庫行情 | 水利署防災資訊服務網 wsReservoirInfo（免金鑰，server 解析） | 蓄水率最低 10 座；各水庫更新頻率不一 |
| 警廣電台 | 警廣官方 HLS 串流 stream.pbs.gov.tw＋官網連結 | 串流只有 http，https 頁面可能被瀏覽器擋（混合內容），附官網備援 |
| 航管 ATC | LiveATC 公開連結（松山 RCSS／高雄 RCKH） | 僅附連結不轉播；民航局無公開串流，站台狀態以 LiveATC 為準 |
| 景點直播 | 林業保育署官方 YouTube 直播（阿里山小笠原、林業鐵路） | 點按才載入播放器；官方可能因維護暫停 |
| 公車到站 | 台北市政府免金鑰開放資料（GetStop/GetRoute/GetEstimateTime，server 篩 1km 內） | 只有台北市；其他縣市需 TDX Key |
| 捷運到站 | —（未串） | 需交通部 TDX Key |
| 停車場空位 | 台北市政府免金鑰開放資料（TCMSV，server 篩最近） | 只有台北市；資料時間以來源標示為準，其他縣市需 TDX Key |
| 油價 | 台灣中油官方開放資料（data.gov.tw 166537） | 中油牌價；台塑與各站個別售價不在此 |
| 發票中獎 | 財政部 RSS invoice.etax.nat.gov.tw/invoice.xml | 只有特別獎/特獎/頭獎；雲端專屬獎不在 RSS |
| 股價 | 證交所 MIS（加權、0050、00878、2330、6898） | 非官方即時源，可能延遲/限流；休市顯示最後收盤 |
| 天氣 | Open-Meteo（免金鑰） | 模式預報，非氣象署官方警報 |
| 飛機 | adsb.lol 社群 ADS-B | 無 CORS，須經 server.py 代理 |

## 設計

照 helm_design_system：Apple HIG 為主、大標題、圓角卡片、間距 4/8 倍數、
點擊區 ≥44px（按鈕 52px）、手機單欄、深色模式自動跟隨系統、底部毛玻璃導航（可橫滑）。
大檔資料（公車、停車）在 server 端依定位篩最近幾筆，手機只收小 JSON。

## HTTPS 線上版（2026-12-25 部署）

手機直接開：https://skyeye-nearby.qq1025.workers.dev/
HTTPS 下手機定位可準確使用；Safari 分享 → 加入主畫面可像 App 打開。
Worker 程式在 `worker/`（`worker/deploy.py` 重新部署，需先重產 html.js）。
資料源穩定化：Worker 端快取＋失敗回舊資料（stale fallback）、前端逾時 12 秒自動重試一次、定位失敗顯示原因。
等 TDX Key 後補：全台監視器、捷運到站、全台路況壅塞、其他縣市公車停車。
