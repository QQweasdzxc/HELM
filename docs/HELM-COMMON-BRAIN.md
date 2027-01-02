# HELM 共同大腦（地基＋派工層，2026-12-28）

HELM 是人生總部：工作、生活、創意、想法只存一份。諸葛亮、GPT、Codex、Gemini
開工前先讀、做完回寫；艦長在 HELM 看誰在做什麼、卡在哪、什麼待拍板。
原則以 `docs/HELM-PRINCIPLES.md` 為憲法（第十四、十五章），本文件是操作登記。

## 分工與分區

| 角色 | 負責 | 能進的區 |
|---|---|---|
| 諸葛亮 | 總管兼軍師：派工、追進度、彙整待拍板 | 全部（帳密金鑰除外） |
| GPT | 協助生活 | 共同、工作、生活、創意 |
| Codex | 協助編程 | 共同、工作、編程 |
| Gemini（雙子星） | 協助編程 | 共同、工作、編程 |
| 家人區 | 只給諸葛亮 | 其他 AI 永遠不可見（後端硬擋） |
| 帳密金鑰 | 誰都不給 | 不進大腦，只走安全輸入 |

分區代號：`common` 共同、`work` 工作、`life` 生活、`creative` 創意、`code` 編程、`family` 家人。
類型：`goal` 目標、`decision` 決策、`task` 任務、`progress` 進度、`idea` 想法、`note` 筆記、`pending` 待拍板。
狀態：`todo` 未開始、`doing` 進行中、`blocked` 卡住、`pending_decision` 待拍板、`done` 完成、`archived` 封存。

## 地基組成（本批）

- 資料只存一份：`private.helm_brain_entry_v1`（條目）、`helm_brain_agent_v1`（AI 鑰匙雜湊）、
  `helm_brain_event_v1`（讀寫紀錄）。RLS 開、anon/authenticated 無表權限，只走 RPC。
- 艦長本人：`helm_brain_list_v1` / `helm_brain_upsert_v1` / `helm_brain_agent_admin_v1`，
  登入＋登艦核准＋`brain` 開關三者缺一擋。開關預設關，艦長在艦長大小事逐人開啟。
- AI 閘道：Edge Function `helm-brain-gateway`（verify_jwt=false，身分靠專屬鑰匙），
  鑰匙只算 SHA-256 雜湊交 `helm_brain_agent_call_v1` 比對（僅 service_role 可呼叫），
  分區與家人區禁入在 RPC 擋。無鑰匙／錯鑰匙 401，越區 403。
- 前端：左欄「共同大腦」extra 內建頁面（`assets/helm-brain.js`），分區切換、記一筆、
  產生／停用 AI 鑰匙（明文只顯示一次）。背景不自動重繪打斷輸入。

## AI 接入協定

```text
POST /functions/v1/helm-brain-gateway
Header: x-helm-agent-key: <專屬鑰匙>
Body: {"action":"heartbeat"|"read"|"upsert"|"inbox"|"claim"|"report"|"deliver"|"ask","payload":{"zone":"common", ...}}
```

- 開工前 `read` 自己區；做完 `upsert` 回寫進度／決策／證據；卡住寫 `blocked` 與原因；
  需要艦長決定寫 `pending_decision`，不自行改方向。
- Codex 直接讀 repo 原則文件；GPT、Gemini 經閘道讀寫，不經艦長複製貼上。

## 派工層（本批）

- 開卡：艦長／諸葛亮在共同大腦頁「開卡派工」，或 `helm_brain_dispatch_v1`；
  只能派 zhuge／gpt／codex／gemini，分區照分工擋（GPT 生活/創意、Codex/Gemini 編程，
  家人區只給諸葛亮），新卡 `todo`。
- 接卡回報：AI 用專屬鑰匙 `inbox` 看派給自己的卡，`claim` 接卡（todo→doing）、
  `report` 回報進度（`blocked:true` 標卡住）、`ask` 請艦長拍板、
  `deliver` 交成果（寫 result，進 `pending_decision`，AI 不能直接標 done）。
- 待拍板：艦長在派工看板看進度／成果，同意完成（→done）或退回重做（→doing），
  決定與備註留在卡上（`helm_brain_decide_v1`，revision 防覆寫）。
- 硬擋：家人區與越區、動別人的卡、AI 改派、AI 直接 done、brain 開關關閉，
  全在 RPC 伺服器端擋；所有動作寫 `helm_brain_event_v1` 留紀錄。

## 後續

1. 今日甲板：顯示層讀大腦（誰在做、卡在哪、待拍板），不另存一份。

## 派工統一（2026-12-28 備齊，待觸發）

- 只留一張卡：原生小杜 `taskflow.issue` 是唯一任務卡，共同大腦不再建
  kind='task' 條目；派工資訊掛同一張卡 `properties.helm_brain`
  （分區/負責 AI/進度/成果/拍板），原生看板與派工看板看同一張。
- 開卡派工可新建（舵台輿圖專案、TQ 編號）或填現有卡 TQ 編號派到那張；
  AI inbox/claim/report/deliver/ask 操作原生卡，狀態以原生卡為準
  （待拍板=in_review、同意=done、退回=in_progress，卡住記 properties）。
- 共同大腦只保留分區權限三層、AI 鑰匙、事件紀錄與非任務條目；
  upsert kind='task' 硬擋，防第二套卡再生。家人區硬擋不變；
  每人私人 workspace，原生卡不被其他艦員看到。
- 原生 assignee 對照（2026-12-28 艦長裁決）：gpt→GPT、gemini→GEM-01、
  codex→CO-01、zhuge→諸葛亮（原生 agent 待原生介面建立，migration 無權代建）。

## 派工看板（2026-12-28 艦長定案，上線）

共同大腦派工照專案看板樣五欄：待接／進行／卡住／待拍板／已完成，
拖卡右上角把手到其他欄即移動同一張原生卡（`helm_brain_move_v1`，艦長專用、
brain 開關擋、revision 防覆寫）。待拍板拖到已完成＝同意、拖回進行＝退回，
事件紀錄同拍板；同意／退回按鈕保留給寫備註。AI 仍不能直接標完成。
已完成欄顯示最近 30 張。手機五欄橫向捲動、拖把手 touch 不捲頁。


## MCP 接入（helm-brain-mcp v1，2027-01-02 備齊）

在閘道旁加一層 MCP 轉接（Edge Function `helm-brain-mcp`，Streamable HTTP、
stateless JSON-RPC 2.0），讓支援 MCP 的 AI 用標準工具介面呼叫同一個閘道。
它只是翻譯層、不新增權限：身分仍是每位 AI 專屬鑰匙（`x-helm-agent-key`
header），分區三層、家人區禁入、不能直接 done、不能改派、brain 開關，
全部沿用 `helm_brain_agent_call_v1` RPC 硬擋；本函式不持有 service_role
或任何密鑰，鑰匙只在同專案內轉交閘道驗證，不進 URL、不寫 log。

工具（8 個，對映閘道 8 動作）：`brain_heartbeat`、`brain_read`（唯讀）、
`brain_inbox`（唯讀）、`brain_claim`、`brain_report`、`brain_deliver`
（進待拍板）、`brain_ask`、`brain_upsert`。參數嚴格驗證（未知欄位拒、
長度照 RPC 上限、卡片 zone 必須照 inbox 回傳填）；錯誤訊息告訴 AI 下一步。
initialize 先向閘道 heartbeat 驗鑰匙，錯鑰匙在連線階段就 401。

Codex 接法：`~/.codex/config.toml` 加
`[mcp_servers.helm-brain]`，url 指向
`https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/helm-brain-mcp`，
鑰匙放環境變數 `HELM_BRAIN_KEY` 以 `env_http_headers` 帶入，不寫進設定檔。
GPT／Gemini 之後各自批次（GPT 先確認方案有自訂 MCP 入口、Gemini 先確認
CLI/Antigravity 介面），接之前不宣稱接通；驗證照 10 問＋真派一張小卡
（inbox→claim→report→deliver→艦長拍板，看板可見才算通）。
