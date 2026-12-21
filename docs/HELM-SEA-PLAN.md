# 海門望潮規劃(2026-12-21 PM定案)
分工:持股/關注歸股票網站;海門留應收+應付(任務卡金額)+訂閱與禮物卡現額。舊名金銀島只留歷史,不刪舊帳。
畫面:猴子都會用,總覽大字四塊(還沒收/已收/要付/訂閱),篩選大按鈕(全部/只看未收/已收完/應付)+搜尋,金額不改、編輯在任務卡款項區。
程式:一模組 assets/helm-sea-app.js,舊8支封存 assets/archive/sea/,後端串接保留 helm_issue_amounts_v1 與 investment_subscriptions/gift_cards。
驗收:照 docs/HELM-ACCEPTANCE-STANDARD.md。

訪談定案:員工代墊公司還錢,代墊綁任務卡填金額才進應收,全員看自己;公司email通知發放,對金額後卡上勾已收+日期;發票繳回公司系統報銷不在HELM;一卡通常一筆可+第二三筆(issue_amount_entries多筆,舊10筆遷移對帳114350)。

定位:跟錢有關都放一起:股票(入口卡連stock-dashboard,不複製整站)、應收代墊、訂閱消費,首頁三區大字總覽。

第四區發票:email發票金額費用/對獎中獎,接現有Apps Script Gmail發票整理試算表,HELM只顯示彙總入口與中獎提醒不重做抓信;Gmail已斷開同步可能停滯,彙總數字待bridge接通後顯示。
