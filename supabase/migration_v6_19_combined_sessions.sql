-- v6.19：全能運動逐項成績。一位選手一場比賽一列，比到一半也能存，換裝置接著填。
-- 只新增一張表、一支觸發函式，不動既有資料。可重複執行。
-- 權限和 competition_results 相同：有權限的教練能改，選手只能看自己的，防護員不能改。
-- 比完之後的總分另外寫進 competition_results；比到一半的不寫，免得被算進個人最佳。

CREATE TABLE IF NOT EXISTS public.combined_event_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id  UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  meet_name   TEXT NOT NULL CHECK (char_length(btrim(meet_name)) BETWEEN 1 AND 80),
  start_date  DATE NOT NULL,
  division_id TEXT NOT NULL CHECK (division_id IN ('jm5', 'jw5', 'hw7', 'hm10')),
  marks       JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(marks) = 'object' AND pg_column_size(marks) < 8192),
  target      INTEGER CHECK (target BETWEEN 0 AND 10000),
  total_only  INTEGER CHECK (total_only BETWEEN 1 AND 10000), -- 補登舊比賽、只記得總分時用
  status      TEXT NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'finished')),
  finished_at TIMESTAMPTZ,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
COMMENT ON COLUMN public.combined_event_sessions.marks IS
  '{ 項目代號: { raw: 成績, hand: 手動計時, wind: 風速, status: ok | nm（沒成績，0 分）| dns（沒出賽） } }';

-- 同一位選手、同一場、同一組別只有一列；兩台裝置各開一次時，後到的會併進先建立的那一列
CREATE UNIQUE INDEX IF NOT EXISTS uq_combined_session ON public.combined_event_sessions (athlete_id, start_date, division_id, meet_name) WHERE deleted_at IS NULL;

-- updated_at 由資料庫記，前端用它判斷別台裝置有沒有改過
CREATE OR REPLACE FUNCTION public.touch_combined_session() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_combined_session_touch ON public.combined_event_sessions;
CREATE TRIGGER trg_combined_session_touch BEFORE INSERT OR UPDATE ON public.combined_event_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_combined_session();
REVOKE ALL ON FUNCTION public.touch_combined_session() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.combined_event_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.combined_event_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.combined_event_sessions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.combined_event_sessions TO authenticated; -- 刪除走 deleted_at，不開放真的刪
GRANT ALL ON public.combined_event_sessions TO service_role;

DROP POLICY IF EXISTS combined_select ON public.combined_event_sessions;
CREATE POLICY combined_select ON public.combined_event_sessions FOR SELECT TO authenticated
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));
DROP POLICY IF EXISTS combined_insert ON public.combined_event_sessions;
CREATE POLICY combined_insert ON public.combined_event_sessions FOR INSERT TO authenticated
  WITH CHECK (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));
DROP POLICY IF EXISTS combined_update ON public.combined_event_sessions;
CREATE POLICY combined_update ON public.combined_event_sessions FOR UPDATE TO authenticated
  USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
  WITH CHECK (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));
