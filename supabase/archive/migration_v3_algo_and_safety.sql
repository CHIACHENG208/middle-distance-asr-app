-- =============================================================================
-- 明德田徑訓練課表管理系統 v3.0 — 演算法擴充、垃圾桶軟刪除、完訓雲端同步與憑證安全
-- 冪等設計 (Idempotent)，保留現有全部 49 位選手與歷史訓練紀錄
-- =============================================================================

-- 1. 擴充 training_logs（補齊手錶欄位 + 三軌 EWMA 負荷 + 軟刪除 deleted_at）
ALTER TABLE training_logs
  ADD COLUMN IF NOT EXISTS activity_type TEXT DEFAULT 'Run',
  ADD COLUMN IF NOT EXISTS max_hr INTEGER,
  ADD COLUMN IF NOT EXISTS cadence_spm INTEGER,
  ADD COLUMN IF NOT EXISTS power_w INTEGER,
  ADD COLUMN IF NOT EXISTS rhr_bpm INTEGER,
  ADD COLUMN IF NOT EXISTS srpe_load NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS effective_load NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS load_source TEXT DEFAULT 'HR',
  ADD COLUMN IF NOT EXISTS hooper_sleep SMALLINT,
  ADD COLUMN IF NOT EXISTS hooper_fatigue SMALLINT,
  ADD COLUMN IF NOT EXISTS hooper_stress SMALLINT,
  ADD COLUMN IF NOT EXISTS plyo_pvl NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS sprint_hssd_90 NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS sprint_sel NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 2. 核心業務表補齊 deleted_at 軟刪除欄位（支援垃圾桶 30 天還原）
ALTER TABLE athletes
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS has_garmin_key BOOLEAN DEFAULT FALSE;
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'weekly_plan_sheets') THEN
    ALTER TABLE weekly_plan_sheets ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_athletes_active ON athletes (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_workouts_active ON workouts (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_logs_active ON training_logs (athlete_id, log_date DESC) WHERE deleted_at IS NULL;

-- 3. My Jump 與短跑／跳部／肌力專項檢測紀錄表 (assessment_logs)
CREATE TABLE IF NOT EXISTS assessment_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  test_type TEXT NOT NULL, -- 'CMJ_3AVG' | 'SJ_FV_2PT' | 'DJ_RSI' | 'RJT_10_5' | 'LSI' | 'LJ_EFF' | 'TJ_EFF' | 'HJ_EFF' | 'SPRINT_PROFILE' | 'STRENGTH_1RM' | 'MAS_TEST'
  equipment_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  computed_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_valid BOOLEAN DEFAULT TRUE,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessment_athlete_date
  ON assessment_logs (athlete_id, assessed_at DESC) WHERE deleted_at IS NULL;

-- 4. 每日 30 秒 Hooper 與五大局部紅旗篩檢表 (daily_redflag_logs)
CREATE TABLE IF NOT EXISTS daily_redflag_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  hooper_raw JSONB NOT NULL DEFAULT '{}'::jsonb,
  hooper_total INTEGER,
  redflags JSONB NOT NULL DEFAULT '{}'::jsonb,
  triage_level TEXT CHECK (triage_level IN ('green', 'yellow', 'red')) DEFAULT 'green',
  override_action TEXT,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (athlete_id, log_date)
);

-- 5. 選手完訓點名雲端同步表 (session_completions，解決 completedSessions 僅存本機問題)
CREATE TABLE IF NOT EXISTS session_completions (
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  day_key TEXT NOT NULL,
  session_id TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (athlete_id, week_start, day_key, session_id)
);

CREATE INDEX IF NOT EXISTS idx_session_completions_week
  ON session_completions (week_start, athlete_id);

-- 6. Garmin / Intervals.icu API 金鑰隔離表 (RLS 全面封鎖 anon 讀取，僅後端 service_role 存取)
CREATE TABLE IF NOT EXISTS athlete_secrets (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  intervals_api_key TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE athlete_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE athlete_secrets FROM anon, authenticated;

-- 搬移既有 telemetry.intervalsApiKey 至隔離表並標記 has_garmin_key
INSERT INTO athlete_secrets (athlete_id, intervals_api_key, updated_at)
SELECT id, COALESCE(telemetry->>'intervalsApiKey', ''), NOW()
FROM athletes
WHERE COALESCE(telemetry->>'intervalsApiKey', '') <> ''
ON CONFLICT (athlete_id) DO UPDATE
  SET intervals_api_key = EXCLUDED.intervals_api_key,
      updated_at = NOW();

UPDATE athletes
SET has_garmin_key = TRUE
WHERE id IN (SELECT athlete_id FROM athlete_secrets WHERE intervals_api_key <> '');

CREATE OR REPLACE FUNCTION set_athlete_garmin_key(p_athlete_id UUID, p_api_key TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := TRIM(COALESCE(p_api_key, ''));
BEGIN
  IF v_clean = '' THEN
    DELETE FROM athlete_secrets WHERE athlete_id = p_athlete_id;
    UPDATE athletes
      SET has_garmin_key = FALSE,
          telemetry = telemetry - 'intervalsApiKey',
          updated_at = NOW()
      WHERE id = p_athlete_id;
    RETURN TRUE;
  END IF;

  INSERT INTO athlete_secrets (athlete_id, intervals_api_key, updated_at)
  VALUES (p_athlete_id, v_clean, NOW())
  ON CONFLICT (athlete_id) DO UPDATE
    SET intervals_api_key = EXCLUDED.intervals_api_key,
        updated_at = NOW();

  UPDATE athletes
    SET has_garmin_key = TRUE,
        telemetry = telemetry - 'intervalsApiKey',
        updated_at = NOW()
    WHERE id = p_athlete_id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION clear_athlete_garmin_key(p_athlete_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN set_athlete_garmin_key(p_athlete_id, '');
END;
$$;

GRANT EXECUTE ON FUNCTION set_athlete_garmin_key(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION clear_athlete_garmin_key(UUID) TO anon, authenticated;

-- 7. 顯式授權與 RLS Policy (assessment_logs / daily_redflag_logs / session_completions)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE assessment_logs, daily_redflag_logs, session_completions TO anon, authenticated;
ALTER TABLE assessment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_redflag_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_assessment_logs" ON assessment_logs;
CREATE POLICY "allow_all_assessment_logs" ON assessment_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_daily_redflag_logs" ON daily_redflag_logs;
CREATE POLICY "allow_all_daily_redflag_logs" ON daily_redflag_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_session_completions" ON session_completions;
CREATE POLICY "allow_all_session_completions" ON session_completions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
