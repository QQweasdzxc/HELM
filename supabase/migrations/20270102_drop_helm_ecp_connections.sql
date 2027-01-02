-- 資安A(2027-01-02):ECP 雲端同步清除。helm_ecp_connections 為舊雲端同步的帳密連線表,
-- 雲端函式 helm-ecp-sync 已於 2026-12-29 刪除,ECP 帳密不進雲端、同步只走本機中繼。
-- 護欄:表非空就擋下不刪(刪前已確認 0 筆、無相依物件)。
do $$
declare n bigint;
begin
  if to_regclass('public.helm_ecp_connections') is not null then
    execute 'select count(*) from public.helm_ecp_connections' into n;
    if n > 0 then
      raise exception 'helm_ecp_connections 非空(% 筆),擋下刪除', n;
    end if;
    execute 'drop table public.helm_ecp_connections';
  end if;
end $$;
-- 2027-01-02 重觸發 smoke 驗證(無邏輯變更)。
