-- 功能開關預設顯示對齊(批C建議,2026-12-27 唯讀查證發現,尚未套用):
-- private.helm_feature_allowed 把 month_close、sailor 列為預設關(無逐人列時 false),
-- 但 helm_feature_admin_read_v1 只對 month_close 回 default_enabled:false,
-- 艦長大小事因此把「無列的 sailor」顯示成開啟(實際是關),第一次切換會寫入 enabled=false,
-- 要切第二次才真的打開。helm_feature_admin_set_v1 的 revision=0 開啟捷徑同樣只排除
-- month_close:sailor 無列時送 p_enabled=true 會直接回 ok 不寫列,永遠開不起來。
-- 修法:兩處排除清單都補 sailor,與 allowed 的預設關清單一致。行為變化僅限
-- 「sailor 無逐人列」的人:艦長畫面正確顯示關閉、一次切換即可開啟;已有列者不受影響,
-- month_close 與其他功能不變。回滾:把下面兩支函式換回套用前版本(排除清單只剩 month_close)。

create or replace function public.helm_feature_admin_read_v1()
 returns jsonb
 language plpgsql
 stable security definer
as $function$ DECLARE v_cap jsonb; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; RETURN jsonb_build_object( 'catalog', (SELECT jsonb_agg(jsonb_build_object('feature_id', f.feature_id, 'label', f.label, 'icon', f.icon) || CASE WHEN f.feature_id IN ('month_close','sailor') THEN jsonb_build_object('default_enabled', false) ELSE '{}'::jsonb END ORDER BY f.sort) FROM private.helm_feature_catalog_v1() f), 'members', (SELECT jsonb_agg(jsonb_build_object('user_id', s.user_id, 'feature_id', s.feature_id, 'enabled', s.enabled, 'revision', s.revision)) FROM private.helm_feature_switch s), 'approved_default_enabled', true ); END; $function$;

create or replace function public.helm_feature_admin_set_v1(p_user_id uuid, p_feature_id text, p_enabled boolean, p_revision integer)
 returns jsonb
 language plpgsql
 security definer
as $function$ DECLARE v_cap jsonb; rv int; BEGIN v_cap := public.resolve_creator_capability(); IF NOT COALESCE((v_cap->>'is_creator')::boolean, false) THEN RAISE EXCEPTION 'access denied' USING ERRCODE = '42501'; END IF; IF p_user_id IS NULL OR p_enabled IS NULL OR p_revision IS NULL OR p_revision < 0 OR NOT EXISTS (SELECT 1 FROM private.helm_feature_catalog_v1() c WHERE c.feature_id = p_feature_id) THEN RAISE EXCEPTION 'invalid switch' USING ERRCODE = '22023'; END IF; IF private.app_access_effective_allowed(p_user_id) IS DISTINCT FROM true THEN RAISE EXCEPTION 'member not admitted' USING ERRCODE = '42501'; END IF; IF p_revision = 0 THEN IF p_enabled AND p_feature_id NOT IN ('month_close','sailor') THEN IF EXISTS (SELECT 1 FROM private.helm_feature_switch s WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id) THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', true, 'revision', 0); END IF; INSERT INTO private.helm_feature_switch(user_id, feature_id, enabled, revision, changed_by, changed_at) VALUES (p_user_id, p_feature_id, p_enabled, 1, auth.uid(), clock_timestamp()) ON CONFLICT (user_id, feature_id) DO NOTHING RETURNING revision INTO rv; ELSE UPDATE private.helm_feature_switch s SET enabled = p_enabled, revision = s.revision + 1, changed_by = auth.uid(), changed_at = clock_timestamp() WHERE s.user_id = p_user_id AND s.feature_id = p_feature_id AND s.revision = p_revision RETURNING s.revision INTO rv; END IF; IF rv IS NULL THEN RAISE EXCEPTION 'revision conflict' USING ERRCODE = '40001'; END IF; RETURN jsonb_build_object('ok', true, 'enabled', p_enabled, 'revision', rv); END; $function$;
