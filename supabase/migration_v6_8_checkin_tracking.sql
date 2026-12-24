-- v6.8：回報追蹤。記錄練前、練後幾點填的，選手選填一句想跟教練說的，教練可以回。
-- 只新增兩張表和五支函式，不動既有資料。可重複執行。
-- 看得到的人：選手本人、有權限的教練。防護員看不到（2026-12-24，要開放再改 can_read_checkin_notes）。
-- 寫入一律走函式：時間由資料庫記，選手改不了教練的回應，教練也改不了選手寫的話。

CREATE TABLE IF NOT EXISTS public.athlete_checkins (
  athlete_id    UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  log_date      DATE NOT NULL,
  pre_at        TIMESTAMPTZ,
  post_first_at TIMESTAMPTZ,
  post_last_at  TIMESTAMPTZ,
  filled_by     TEXT CHECK (filled_by IN ('athlete', 'coach')),
  was_offline   BOOLEAN NOT NULL DEFAULT FALSE,
  note          TEXT CHECK (char_length(note) <= 200),
  note_at       TIMESTAMPTZ,
  PRIMARY KEY (athlete_id, log_date)
);
CREATE INDEX IF NOT EXISTS idx_checkins_date ON public.athlete_checkins (log_date DESC);

CREATE TABLE IF NOT EXISTS public.checkin_replies (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  log_date   DATE NOT NULL,
  body       TEXT CHECK (char_length(body) BETWEEN 1 AND 300), -- NULL＝只按「看過了」
  coach_id   UUID REFERENCES public.coach_accounts(id) ON DELETE SET NULL,
  coach_name TEXT NOT NULL DEFAULT '教練',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_replies_athlete ON public.checkin_replies (athlete_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_replies_coach ON public.checkin_replies (coach_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_replies_seen ON public.checkin_replies (athlete_id, log_date) WHERE body IS NULL;

CREATE OR REPLACE FUNCTION public.can_read_checkin_notes(p_athlete_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((is_coach_not_physio() AND can_staff_access_athlete(p_athlete_id)) OR is_self_athlete(p_athlete_id), FALSE);
$$;

ALTER TABLE public.athlete_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_checkins FORCE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkin_replies FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS checkins_select ON public.athlete_checkins;
CREATE POLICY checkins_select ON public.athlete_checkins FOR SELECT TO authenticated USING (can_read_checkin_notes(athlete_id));
DROP POLICY IF EXISTS replies_select ON public.checkin_replies;
CREATE POLICY replies_select ON public.checkin_replies FOR SELECT TO authenticated USING (can_read_checkin_notes(athlete_id));
REVOKE ALL ON public.athlete_checkins, public.checkin_replies FROM anon, authenticated;
GRANT SELECT ON public.athlete_checkins, public.checkin_replies TO authenticated;
GRANT ALL ON public.athlete_checkins, public.checkin_replies TO service_role;

-- 記一次回報。p_note：NULL＝不動，空字串＝清掉。p_offline_at：離線時填、之後補送，記當時手機的時間並註明
CREATE OR REPLACE FUNCTION public.record_checkin(
  p_athlete_id UUID, p_log_date DATE, p_timing TEXT, p_note TEXT DEFAULT NULL, p_offline_at TIMESTAMPTZ DEFAULT NULL
) RETURNS public.athlete_checkins
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_self BOOLEAN := COALESCE(is_self_athlete(p_athlete_id) AND has_valid_consent(p_athlete_id), FALSE);
  v_coach BOOLEAN := COALESCE(is_coach_not_physio() AND can_staff_access_athlete(p_athlete_id), FALSE);
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Taipei')::date;
  v_at TIMESTAMPTZ := NOW();
  v_row public.athlete_checkins;
BEGIN
  IF NOT (v_self OR v_coach) THEN
    RAISE EXCEPTION '只能填自己的回報，且要有同意書' USING ERRCODE = '42501';
  END IF;
  IF p_timing IS NULL OR p_timing NOT IN ('pre', 'post') OR p_log_date IS NULL
     OR p_log_date > v_today OR p_log_date < v_today - 60 OR char_length(btrim(p_note)) > 200 THEN
    RAISE EXCEPTION '回報資料不完整或超出範圍' USING ERRCODE = '22023';
  END IF;
  IF p_offline_at IS NOT NULL AND p_offline_at < v_at AND p_offline_at > v_at - INTERVAL '14 days' THEN
    v_at := p_offline_at;
  END IF;

  INSERT INTO public.athlete_checkins AS c (athlete_id, log_date, pre_at, post_first_at, post_last_at, filled_by, was_offline)
  VALUES (p_athlete_id, p_log_date,
          CASE WHEN p_timing = 'pre' THEN v_at END,
          CASE WHEN p_timing = 'post' THEN v_at END,
          CASE WHEN p_timing = 'post' THEN v_at END,
          CASE WHEN p_timing = 'post' THEN CASE WHEN v_self THEN 'athlete' ELSE 'coach' END END,
          p_offline_at IS NOT NULL)
  ON CONFLICT (athlete_id, log_date) DO UPDATE SET
    pre_at        = COALESCE(c.pre_at, EXCLUDED.pre_at),
    -- 教練先代填、選手後來自己填：第一次時間改記選手自己填的
    post_first_at = CASE WHEN v_self AND c.filled_by = 'coach' AND p_timing = 'post' THEN EXCLUDED.post_first_at
                         ELSE COALESCE(c.post_first_at, EXCLUDED.post_first_at) END,
    post_last_at  = COALESCE(EXCLUDED.post_last_at, c.post_last_at),
    filled_by     = CASE WHEN c.filled_by = 'athlete' THEN 'athlete' ELSE COALESCE(EXCLUDED.filled_by, c.filled_by) END,
    was_offline   = c.was_offline OR EXCLUDED.was_offline;

  IF v_self AND p_note IS NOT NULL THEN
    UPDATE public.athlete_checkins SET note = NULLIF(btrim(p_note), ''), note_at = CASE WHEN btrim(p_note) = '' THEN NULL ELSE v_at END
     WHERE athlete_id = p_athlete_id AND log_date = p_log_date AND note IS DISTINCT FROM NULLIF(btrim(p_note), '');
  END IF;
  SELECT * INTO v_row FROM public.athlete_checkins WHERE athlete_id = p_athlete_id AND log_date = p_log_date;
  RETURN v_row;
END $$;

-- 教練回應。p_body 空白＝只按「看過了」，同一天只記一次
CREATE OR REPLACE FUNCTION public.reply_checkin(p_athlete_id UUID, p_log_date DATE, p_body TEXT DEFAULT NULL)
RETURNS public.checkin_replies
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_body TEXT := NULLIF(btrim(p_body), '');
  v_coach public.coach_accounts;
  v_row public.checkin_replies;
BEGIN
  IF NOT COALESCE(is_coach_not_physio() AND can_staff_access_athlete(p_athlete_id), FALSE) THEN
    RAISE EXCEPTION '只有教練可以回應' USING ERRCODE = '42501';
  END IF;
  IF p_log_date IS NULL OR char_length(v_body) > 300 THEN
    RAISE EXCEPTION '回應太長或沒有日期' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_coach FROM public.coach_accounts WHERE auth_user_id = auth.uid() AND is_active LIMIT 1;
  IF v_body IS NULL THEN
    SELECT * INTO v_row FROM public.checkin_replies WHERE athlete_id = p_athlete_id AND log_date = p_log_date AND body IS NULL;
    IF FOUND THEN RETURN v_row; END IF;
  END IF;
  INSERT INTO public.checkin_replies (athlete_id, log_date, body, coach_id, coach_name)
  VALUES (p_athlete_id, p_log_date, v_body, v_coach.id, COALESCE(NULLIF(btrim(v_coach.display_name), ''), '教練'))
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

-- 收回自己寫的回應；總管可以收回任何一則
CREATE OR REPLACE FUNCTION public.delete_checkin_reply(p_id UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.checkin_replies r
   WHERE r.id = p_id AND is_coach_not_physio() AND can_staff_access_athlete(r.athlete_id)
     AND (is_super_admin() OR r.coach_id = (SELECT id FROM public.coach_accounts WHERE auth_user_id = auth.uid() AND is_active LIMIT 1));
  RETURN FOUND;
END $$;

-- 選手看到了
CREATE OR REPLACE FUNCTION public.mark_replies_read(p_athlete_id UUID) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_n INTEGER;
BEGIN
  IF NOT COALESCE(is_self_athlete(p_athlete_id), FALSE) THEN
    RAISE EXCEPTION '只能標記自己的' USING ERRCODE = '42501';
  END IF;
  UPDATE public.checkin_replies SET read_at = NOW() WHERE athlete_id = p_athlete_id AND read_at IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;

REVOKE ALL ON FUNCTION public.can_read_checkin_notes(UUID), public.record_checkin(UUID, DATE, TEXT, TEXT, TIMESTAMPTZ),
  public.reply_checkin(UUID, DATE, TEXT), public.delete_checkin_reply(UUID), public.mark_replies_read(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_checkin_notes(UUID), public.record_checkin(UUID, DATE, TEXT, TEXT, TIMESTAMPTZ),
  public.reply_checkin(UUID, DATE, TEXT), public.delete_checkin_reply(UUID), public.mark_replies_read(UUID) TO authenticated, service_role;
