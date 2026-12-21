-- 千帆名錄整盒(2026-12-21):成員名錄補刪除(只刪自己帳號那列,開關/登艦檢查不變)。
-- 艦長 Sheet bridge 另補艦長檢查+刪除,見 supabase/functions/helm-vendor-bridge。

CREATE OR REPLACE FUNCTION public.helm_member_vendor_v1(p_action text, p_vendor_id text DEFAULT NULL::text, p_row_number integer DEFAULT NULL::integer, p_vendor jsonb DEFAULT NULL::jsonb, p_patch jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  actor uuid := auth.uid(); vid text; row_no integer; affected integer;
  payload jsonb; details jsonb; updated jsonb;
BEGIN
  IF actor IS NULL OR public.is_app_access_approved() IS NOT TRUE OR public.helm_feature_allowed_v1('vendors') IS NOT TRUE THEN
    RAISE EXCEPTION 'vendor access denied' USING ERRCODE='P0001';
  END IF;
  IF p_action = 'read' THEN
    RETURN jsonb_build_object('rows', coalesce((
      SELECT jsonb_agg(e.member_details || jsonb_build_object('rowNumber',e.row_number,'vendorId',e.vendor_id,'company',e.company,'products',e.products,'businessCategory',e.business_category) ORDER BY e.row_number)
      FROM public.helm_member_vendor_entries e WHERE e.user_uuid=actor
    ),'[]'::jsonb));
  END IF;
  IF p_action IN ('create','update') THEN
    payload := CASE WHEN p_action='create' THEN p_vendor ELSE p_patch END;
    IF jsonb_typeof(payload) IS DISTINCT FROM 'object' OR octet_length(payload::text)>100000 THEN
      RAISE EXCEPTION 'invalid vendor input' USING ERRCODE='22023';
    END IF;
    IF (p_action='create' OR payload ? 'vendorName') AND coalesce(btrim(payload->>'vendorName'),'')='' THEN
      RAISE EXCEPTION 'vendor name required' USING ERRCODE='22023';
    END IF;
    IF (p_action='create' OR payload ? 'businessCategory') AND coalesce(payload->>'businessCategory','') NOT IN ('採購','總務','採購、總務') THEN
      RAISE EXCEPTION 'vendor category required' USING ERRCODE='22023';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_each(payload) j WHERE jsonb_typeof(j.value) NOT IN ('string','null')) THEN
      RAISE EXCEPTION 'invalid vendor field' USING ERRCODE='22023';
    END IF;
    SELECT coalesce(jsonb_object_agg(j.key,j.value),'{}'::jsonb) INTO details
    FROM jsonb_each(payload) j
    WHERE j.key IN ('vendorName','contactName','mobile','email','paymentTerms','phone','taxId','project','contracted','insured','orderDate','purchaseNo','integritySignedAt','integrityOriginal','csrSelfAssessment','csrOriginal','contactMailLegacy');
  END IF;
  IF p_action='create' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('helm_member_vendor:'||actor::text,0));
    SELECT coalesce(max(e.row_number),0)+1 INTO row_no FROM public.helm_member_vendor_entries e WHERE e.user_uuid=actor;
    INSERT INTO public.helm_member_vendor_entries(user_uuid,row_number,vendor_id,company,products,business_category,member_details)
    VALUES (actor,row_no,NULL,payload->>'company',payload->>'products',payload->>'businessCategory',details);
    RETURN jsonb_build_object('ok',true,'rowNumber',row_no);
  ELSIF p_action='update' THEN
    IF coalesce(p_vendor_id,'')='' THEN RAISE EXCEPTION 'vendor target required' USING ERRCODE='22023'; END IF;
    UPDATE public.helm_member_vendor_entries e
      SET company=CASE WHEN payload ? 'company' THEN payload->>'company' ELSE e.company END,
          products=CASE WHEN payload ? 'products' THEN payload->>'products' ELSE e.products END,
          business_category=coalesce(payload->>'businessCategory',e.business_category),
          member_details=e.member_details || details, updated_at=clock_timestamp()
      WHERE e.user_uuid=actor AND e.vendor_id=p_vendor_id AND (p_row_number IS NULL OR e.row_number=p_row_number);
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>1 THEN RAISE EXCEPTION 'vendor row not found or ambiguous' USING ERRCODE='P0001'; END IF;
    RETURN jsonb_build_object('ok',true);
  ELSIF p_action='delete' THEN
    IF coalesce(p_vendor_id,'')='' THEN RAISE EXCEPTION 'vendor target required' USING ERRCODE='22023'; END IF;
    DELETE FROM public.helm_member_vendor_entries e
      WHERE e.user_uuid=actor AND e.vendor_id=p_vendor_id AND (p_row_number IS NULL OR e.row_number=p_row_number);
    GET DIAGNOSTICS affected=ROW_COUNT;
    IF affected<>1 THEN RAISE EXCEPTION 'vendor row not found or ambiguous' USING ERRCODE='P0001'; END IF;
    RETURN jsonb_build_object('ok',true,'deleted',true);
  ELSIF p_action='ensure_vendor_id' THEN
    UPDATE public.helm_member_vendor_entries e
      SET vendor_id=coalesce(e.vendor_id,'V'||lpad(e.row_number::text,greatest(4,length(e.row_number::text)),'0')), updated_at=clock_timestamp()
      WHERE e.user_uuid=actor AND e.row_number=p_row_number RETURNING e.vendor_id INTO vid;
    IF vid IS NULL THEN RAISE EXCEPTION 'vendor row not found' USING ERRCODE='P0001'; END IF;
    RETURN jsonb_build_object('ok',true,'vendorId',vid);
  END IF;
  RAISE EXCEPTION 'unknown action' USING ERRCODE='22023';
END $function$;
