-- ============================================================
-- v4.9｜選手自助更新今日生理快照（HRV / 靜息心率 / 睡眠時數）
-- 冪等寫法：可重複執行；不開放選手直接 UPDATE athletes 全表，
-- 改透過嚴格限縮欄位與範圍的 SECURITY DEFINER RPC 安全寫入。
-- ============================================================

CREATE OR REPLACE FUNCTION public.athlete_update_self_wellness(
  p_athlete_id UUID,
  p_hrv_ms NUMERIC DEFAULT NULL,
  p_rhr_bpm NUMERIC DEFAULT NULL,
  p_sleep_hours NUMERIC DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tel JSONB;
  v_hrv JSONB;
  v_sleep JSONB;
  v_changed BOOLEAN := FALSE;
BEGIN
  -- 零信任檢查：限選手本人且已登錄有效家長同意書
  IF NOT (is_self_athlete(p_athlete_id) AND has_valid_consent(p_athlete_id)) THEN
    RAISE EXCEPTION '無權限更新此選手生理快照或尚未登錄有效同意書'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(telemetry, '{}'::jsonb)
    INTO v_tel
    FROM public.athletes
   WHERE id = p_athlete_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  v_hrv := COALESCE(v_tel -> 'hrv', '{}'::jsonb);
  v_sleep := COALESCE(v_tel -> 'sleep', '{}'::jsonb);

  IF p_hrv_ms IS NOT NULL AND p_hrv_ms BETWEEN 10 AND 250 THEN
    v_hrv := jsonb_set(v_hrv, '{todayRmssd}', to_jsonb(ROUND(p_hrv_ms, 1)), TRUE);
    v_changed := TRUE;
  END IF;

  IF p_rhr_bpm IS NOT NULL AND p_rhr_bpm BETWEEN 30 AND 120 THEN
    v_hrv := jsonb_set(v_hrv, '{todayRhr}', to_jsonb(ROUND(p_rhr_bpm, 0)), TRUE);
    v_changed := TRUE;
  END IF;

  IF p_sleep_hours IS NOT NULL AND p_sleep_hours BETWEEN 0.5 AND 20 THEN
    v_sleep := jsonb_set(v_sleep, '{hours}', to_jsonb(ROUND(p_sleep_hours, 1)), TRUE);
    v_changed := TRUE;
  END IF;

  IF NOT v_changed THEN
    RETURN FALSE;
  END IF;

  v_tel := jsonb_set(v_tel, '{hrv}', v_hrv, TRUE);
  v_tel := jsonb_set(v_tel, '{sleep}', v_sleep, TRUE);

  UPDATE public.athletes
     SET telemetry = v_tel,
         updated_at = NOW()
   WHERE id = p_athlete_id;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.athlete_update_self_wellness(UUID, NUMERIC, NUMERIC, NUMERIC) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.athlete_update_self_wellness(UUID, NUMERIC, NUMERIC, NUMERIC) FROM anon;
GRANT EXECUTE ON FUNCTION public.athlete_update_self_wellness(UUID, NUMERIC, NUMERIC, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.athlete_update_self_wellness(UUID, NUMERIC, NUMERIC, NUMERIC) TO service_role;
