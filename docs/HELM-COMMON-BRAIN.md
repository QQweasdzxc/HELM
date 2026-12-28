# HELM 共同大腦（地基，2026-12-28）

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
Body: {"action":"heartbeat"|"read"|"upsert","payload":{"zone":"common", ...}}
```

- 開工前 `read` 自己區；做完 `upsert` 回寫進度／決策／證據；卡住寫 `blocked` 與原因；
  需要艦長決定寫 `pending_decision`，不自行改方向。
- Codex 直接讀 repo 原則文件；GPT、Gemini 經閘道讀寫，不經艦長複製貼上。

## 後續（不在地基批）

1. 派工層：諸葛亮開卡派給 GPT／Codex／Gemini，接卡、回報、交成果都在卡上。
2. 今日甲板：顯示層讀大腦（誰在做、卡在哪、待拍板），不另存一份。
