-- v6.2：多日比賽管理板（每天上午／下午每個人在比賽、在校練、上課、休息或移動，以及車次倒推設定）
-- 注意：此遷移為冪等（可重複執行），且選手行蹤資料僅存在具認證 RLS 的 race_meets 表中，絕不放入公開的 app_config。

ALTER TABLE public.race_meets
  ADD COLUMN IF NOT EXISTS day_plan JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 選手自己填比賽成績。competition_results 只有教練能直接寫，選手填的以前進不了資料庫、教練看不到。
-- 限本人、有同意書；教練已經記過的同一場不會被蓋掉；選手自己填的可以再改。
CREATE OR REPLACE FUNCTION public.athlete_submit_result(
  p_athlete_id UUID,
  p_meet_name TEXT,
  p_meet_date DATE,
  p_event TEXT,
  p_round TEXT,
  p_mark_raw TEXT,
  p_mark_value NUMERIC,
  p_wind NUMERIC DEFAULT NULL
)
RETURNS TABLE(id UUID, kept_coach BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_self CONSTANT TEXT := '選手自己填';
  v_id UUID;
  v_notes TEXT;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Taipei')::date;
BEGIN
  IF NOT (is_self_athlete(p_athlete_id) AND has_valid_consent(p_athlete_id)) THEN
    RAISE EXCEPTION '只能填自己的成績，且要有同意書' USING ERRCODE = '42501';
  END IF;
  IF p_mark_value IS NULL OR p_mark_value <= 0 OR p_meet_date IS NULL
     OR p_meet_date > v_today + 1 OR p_meet_date < v_today - 60
     OR length(btrim(coalesce(p_mark_raw, ''))) NOT BETWEEN 1 AND 20
     OR length(btrim(coalesce(p_event, ''))) NOT BETWEEN 1 AND 40
     OR length(btrim(coalesce(p_meet_name, ''))) NOT BETWEEN 1 AND 80
     OR length(coalesce(p_round, '')) > 20
     OR (p_wind IS NOT NULL AND abs(p_wind) > 20) THEN
    RAISE EXCEPTION '成績資料不完整或超出範圍' USING ERRCODE = '22023';
  END IF;

  -- 同一位選手一次只處理一筆，避免連按兩下變成兩筆
  PERFORM pg_advisory_xact_lock(hashtextextended('athlete_submit_result:' || p_athlete_id::text, 0));

  SELECT r.id, coalesce(r.notes, '')
    INTO v_id, v_notes
    FROM public.competition_results r
   WHERE r.athlete_id = p_athlete_id
     AND r.meet_date = p_meet_date
     AND r.event = btrim(p_event)
     AND coalesce(r.round, '') = coalesce(btrim(p_round), '')
     AND r.meet_name = btrim(p_meet_name)
     AND r.deleted_at IS NULL
   ORDER BY (coalesce(r.notes, '') = v_self), r.created_at DESC
   LIMIT 1;

  IF v_id IS NOT NULL AND v_notes <> v_self THEN
    RETURN QUERY SELECT v_id, TRUE;
    RETURN;
  END IF;

  IF v_id IS NOT NULL THEN
    UPDATE public.competition_results r
       SET mark_raw = btrim(p_mark_raw), mark_value = p_mark_value, wind = p_wind
     WHERE r.id = v_id;
    RETURN QUERY SELECT v_id, FALSE;
    RETURN;
  END IF;

  IF (SELECT count(*) FROM public.competition_results r
       WHERE r.athlete_id = p_athlete_id AND r.notes = v_self AND r.created_at > NOW() - INTERVAL '1 day') >= 20 THEN
    RAISE EXCEPTION '今天填太多筆了，請找教練幫忙' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.competition_results (athlete_id, meet_name, meet_date, event, mark_raw, mark_value, wind, round, notes)
  VALUES (p_athlete_id, btrim(p_meet_name), p_meet_date, btrim(p_event), btrim(p_mark_raw), p_mark_value, p_wind, coalesce(btrim(p_round), ''), v_self)
  RETURNING competition_results.id INTO v_id;
  RETURN QUERY SELECT v_id, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.athlete_submit_result(UUID, TEXT, DATE, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.athlete_submit_result(UUID, TEXT, DATE, TEXT, TEXT, TEXT, NUMERIC, NUMERIC) TO authenticated, service_role;
