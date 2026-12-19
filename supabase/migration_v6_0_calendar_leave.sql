-- ============================================================
-- v6.0 全隊賽季行事曆 × 請假與歸隊負荷緩衝閉環
-- 冪等寫法：可重複執行，不影響既有資料表。
-- ============================================================

CREATE TABLE IF NOT EXISTS athlete_leave_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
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
  ON athlete_leave_logs (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_athlete_leave_logs_athlete
  ON athlete_leave_logs (athlete_id, start_date DESC);

ALTER TABLE athlete_leave_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE athlete_leave_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leave_select" ON athlete_leave_logs;
CREATE POLICY "leave_select" ON athlete_leave_logs FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_insert" ON athlete_leave_logs;
CREATE POLICY "leave_insert" ON athlete_leave_logs FOR INSERT
  WITH CHECK (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_update" ON athlete_leave_logs;
CREATE POLICY "leave_update" ON athlete_leave_logs FOR UPDATE
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id))
  WITH CHECK (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "leave_delete" ON athlete_leave_logs;
CREATE POLICY "leave_delete" ON athlete_leave_logs FOR DELETE
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

REVOKE ALL ON athlete_leave_logs FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON athlete_leave_logs TO authenticated;
