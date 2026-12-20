// TQ-263 A 方案靜態檢查:成員選本人擁有日曆,不自動建專用曆。
import assert from "node:assert";
import fs from "node:fs";
const server = fs.readFileSync(new URL("../../supabase/functions/worklog-google-sync/index.ts", import.meta.url), "utf8");
const front = fs.readFileSync(new URL("../../assets/helm-voyage-gcal-drive1.js", import.meta.url), "utf8");
const cb = fs.readFileSync(new URL("../../assets/helm-gcal-connect-drive1.js", import.meta.url), "utf8");
assert.ok(!server.includes("calendar.app.created"), "server 不再用 app.created");
assert.ok(!server.includes("createWorkCalendar"), "server 不自動建專用曆");
assert.ok(server.includes("calendar.calendarlist.readonly") && server.includes("calendar.events.owned"));
assert.ok(server.includes('x.accessRole === "owner"') && server.includes("x.primary !== true"), "清單只留本人擁有非主日曆");
assert.ok(server.includes("exclusiveOwner: true"), "選定日曆再驗本人擁有");
assert.ok(server.includes('"choose_calendar"'), "兩段式選曆");
assert.ok(front.includes("calendar.calendarlist.readonly") && front.includes("calendar.events.owned"));
assert.ok(!front.includes("app.created") && !cb.includes("app.created"));
assert.ok(cb.includes("choose_calendar") && cb.includes("只能選你本人擁有的日曆"));
// TQ-265 路徑:連結->picker->register,舊附件不動文案
assert.ok(front.includes("drive-picker-token") && front.includes("drive-pick-register"));
assert.ok(front.includes("不會變更任務與留言附件的存放位置"));
console.log("gcal-select PASS");
