-- ============================================================
-- 明德田徑訓練作業系統 v6.0 一次到位資料庫遷移腳本（All-in-One）
-- 冪等安全寫法：整份全選貼入 Supabase SQL Editor 按一次 Run 即可完成。
-- 內含：
--   Part 1：隊內全隊榜改為「登入實名制」（未登入 anon 維持零存取）
--   Part 2：請假與出勤閉環表（athlete_leave_logs）與完整 RLS 權限
-- ============================================================

-- ==================== Part 1：隊內實名全隊榜 RPC ====================
CREATE OR REPLACE FUNCTION public.get_team_bests()
RETURNS TABLE (
  athlete_key TEXT,
  masked_name TEXT,
  group_id TEXT,
  sex TEXT,
  grade TEXT,
  event TEXT,
  mark TEXT,
  mark_date TEXT,
  is_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    md5(a.id::text) AS athlete_key,
    CASE
      WHEN jsonb_typeof(pb -> 'members') = 'array' AND jsonb_array_length(pb -> 'members') > 1
        THEN (SELECT string_agg(m, '・') FROM jsonb_array_elements_text(pb -> 'members') AS m)
      ELSE COALESCE(NULLIF(btrim(a.name), ''), '選手')
    END AS masked_name,
    a.group_id,
    a.sex,
    a.grade,
    pb->>'event' AS event,
    pb->>'mark' AS mark,
    pb->>'date' AS mark_date,
    a.id::text = COALESCE(auth.jwt() -> 'app_metadata' ->> 'athlete_id', '') AS is_me
  FROM public.athletes a
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(a.telemetry -> 'personalBests') = 'array'
        THEN a.telemetry -> 'personalBests'
      ELSE '[]'::jsonb
    END
  ) pb
  WHERE a.deleted_at IS NULL
    AND COALESCE(a.account_status, 'active') = 'active'
    AND COALESCE(pb->>'event', '') <> ''
    AND COALESCE(pb->>'mark', '') <> '';
$$;

REVOKE ALL ON FUNCTION public.get_team_bests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_team_bests() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_team_bests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_bests() TO service_role;

-- ==================== Part 2：請假與出勤閉環資料表 ====================
CREATE TABLE IF NOT EXISTS public.athlete_leave_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL DEFAULT 'personal'
    CHECK (leave_type IN ('official', 'exam', 'personal', 'sick', 'injury')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 200),
  status TEXT NOT NULL DEFAULT 'approved'
    CHECK (status IN ('pending', 'approved', 'cancelled')),
  created_by TEXT NOT NULL DEFAULT 'athlete'
    CHECK (created_by IN ('athlete', 'coach', 'physio')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_leave_date_order CHECK (start_date <= end_date)
);

CREATE INDEX IF NOT EXISTS idx_athlete_leave_logs_dates
  ON public.athlete_leave_logs (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_athlete_leave_logs_athlete
  ON public.athlete_leave_logs (athlete_id, start_date DESC);

ALTER TABLE public.athlete_leave_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_leave_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leave_select" ON public.athlete_leave_logs;
CREATE POLICY "leave_select" ON public.athlete_leave_logs FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_insert" ON public.athlete_leave_logs;
CREATE POLICY "leave_insert" ON public.athlete_leave_logs FOR INSERT
  WITH CHECK (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_update" ON public.athlete_leave_logs;
CREATE POLICY "leave_update" ON public.athlete_leave_logs FOR UPDATE
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id))
  WITH CHECK (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_delete" ON public.athlete_leave_logs;
CREATE POLICY "leave_delete" ON public.athlete_leave_logs FOR DELETE
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

REVOKE ALL ON public.athlete_leave_logs FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.athlete_leave_logs TO authenticated;
