-- 光明之眼後端開關(批A,2026-12-26):feature catalog 補 skyeyes。
-- 現況(2026-12-26 唯讀查證):catalog 12 項無 skyeyes,艦長大小事看不到開關,
-- helm_feature_allowed('skyeyes') 因 catalog 查無此項恆為 false,Worker 也無從驗證。
-- 做法照既有 mate/sailor migration 慣例:整份重建 catalog 函式,尾端加一列。
-- 預設開啟:private.helm_feature_allowed 只把 month_close/sailor 列為預設關,
-- skyeyes 不在排除清單 => 已登艦核准者預設開(與目前所有人看得到入口一致,不弄壞現用),
-- 艦長可在艦長大小事逐人關閉;關閉後 my_switches 回 enabled=false、前端藏入口,
-- Worker 以 helm_feature_allowed_v1('skyeyes') 擋 /api(見 skyeyes/worker/index.js)。
-- icon 'skyeyes' 前端 ICON_PATHS 已有(assets/helm-access.js),label 照畫面叫「光明之眼」。
-- 注意勿與 skyeye(天眼鑑庫,sort 5)混淆。

create or replace function private.helm_feature_catalog_v1()
 returns table(feature_id text, label text, icon text, sort integer)
 language sql
 immutable
 set search_path to 'pg_catalog'
as $function$ select * from (values ('board','任務看板','board',1),('worklog','航行日誌','log',2),('vendors','千帆名錄','vendors',3),('investment','海門望潮','investment',4),('skyeye','天眼鑑庫','skyeye',5),('shortcuts','空橋','shortcuts',6),('projects','專案','projects',7),('directory','同舟名錄','directory',8),('month_close','司庫總賬','finance',9),('ecp_sync','ECP 同步','log',10),('mate','大副','mate',11),('sailor','小水手','sailor',12),('skyeyes','光明之眼','skyeyes',13)) as c(feature_id,label,icon,sort); $function$;

-- 套用後驗證(唯讀,應回 13 列且含 skyeyes):
-- select * from private.helm_feature_catalog_v1() order by sort;
