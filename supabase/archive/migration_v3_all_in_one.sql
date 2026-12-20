-- =============================================================================
-- 明德田徑訓練課表管理系統 v3.1 — 一鍵全套冪等升級腳本 (All-in-One Migration)
-- 整併：migration_v3.sql + migration_v3.0.sql + migration_v3_algo_and_safety.sql
-- 說明：完全冪等 (Idempotent)，可重複執行，100% 保留既有 49 位選手與所有歷史紀錄
-- 執行後請至「系統設定 → Schema 健檢燈號」驗證 9/9 全綠燈。
-- =============================================================================

-- 1. 多分組架構 (training_groups)
CREATE TABLE IF NOT EXISTS training_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  color TEXT DEFAULT 'blue',
  default_events TEXT[] DEFAULT '{}',
  primary_metrics TEXT[] DEFAULT '{}',
  sort_order INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO training_groups (id, name, short_name, color, default_events, primary_metrics, sort_order) VALUES
('distance', '中長跑組', '中長跑', 'blue',  ARRAY['800m','1500m','2000m障礙','3000m','5000m'], ARRAY['MAS','ASR','ACWR','HRV'], 1),
('sprint',   '短跑組',   '短跑',   'rose',  ARRAY['100m','200m','400m','100mH','110mH','400mH'], ARRAY['MSS','Fly30m','GCT','CNS'], 2),
('jumps',    '跳部',     '跳部',   'amber', ARRAY['跳遠','三級跳','跳高','撐竿跳'],             ARRAY['ApproachMSS','LSS','RSI','DOMS'], 3)
ON CONFLICT (id) DO NOTHING;

-- 2. 任意多選對象週課表本體與指派關聯表 (weekly_plan_sheets / weekly_plan_assignments)
CREATE TABLE IF NOT EXISTS weekly_plan_sheets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  week_start DATE NOT NULL,
  title TEXT NOT NULL,
  group_id TEXT REFERENCES training_groups(id) ON DELETE SET NULL,
  target_phase TEXT DEFAULT 'SPP',
  phase_note TEXT DEFAULT '',
  payload JSONB NOT NULL,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE weekly_plan_sheets ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

CREATE TABLE IF NOT EXISTS weekly_plan_assignments (
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  sheet_id UUID REFERENCES weekly_plan_sheets(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (athlete_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_wpa_sheet_id ON weekly_plan_assignments(sheet_id);
CREATE INDEX IF NOT EXISTS idx_wps_week_start ON weekly_plan_sheets(week_start);

-- 3. 擴充 training_logs（手錶進階欄位 + 無錶雙軌 sRPE / Hooper + 三軌 EWMA PVL/SEL + 軟刪除）
ALTER TABLE training_logs
  ADD COLUMN IF NOT EXISTS activity_type TEXT DEFAULT 'Run',
  ADD COLUMN IF NOT EXISTS max_hr INTEGER,
  ADD COLUMN IF NOT EXISTS cadence_spm INTEGER,
  ADD COLUMN IF NOT EXISTS power_w INTEGER,
  ADD COLUMN IF NOT EXISTS rhr_bpm INTEGER,
  ADD COLUMN IF NOT EXISTS srpe_load NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS effective_load NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS load_source TEXT DEFAULT 'sRPE',
  ADD COLUMN IF NOT EXISTS hooper_sleep SMALLINT,
  ADD COLUMN IF NOT EXISTS hooper_fatigue SMALLINT,
  ADD COLUMN IF NOT EXISTS hooper_stress SMALLINT,
  ADD COLUMN IF NOT EXISTS plyo_pvl NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS sprint_hssd_90 NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS sprint_sel NUMERIC(6,1),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- 4. 核心表補齊 group_id / specialty_metrics / has_pin / has_garmin_key / deleted_at
ALTER TABLE athletes
  ADD COLUMN IF NOT EXISTS group_id TEXT DEFAULT 'distance',
  ADD COLUMN IF NOT EXISTS specialty_metrics JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS has_pin BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_garmin_key BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE workouts
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_athletes_active ON athletes (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_workouts_active ON workouts (deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_logs_active ON training_logs (athlete_id, log_date DESC) WHERE deleted_at IS NULL;

-- 5. 選手 4 碼數字 PIN 隔離表 (athlete_pins) 與 3 支 SECURITY DEFINER RPC
CREATE TABLE IF NOT EXISTS athlete_pins (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE athlete_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE athlete_pins FROM anon, authenticated;

CREATE OR REPLACE FUNCTION set_athlete_pin(
  p_athlete_id UUID,
  p_new_pin TEXT,
  p_old_pin TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_existing TEXT;
BEGIN
  IF p_new_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'PIN 必須為 4 位純數字';
  END IF;

  SELECT pin_hash INTO v_existing FROM athlete_pins WHERE athlete_id = p_athlete_id;

  IF v_existing IS NOT NULL THEN
    IF p_old_pin IS NULL OR v_existing <> md5(p_athlete_id::text || ':' || p_old_pin) THEN
      RETURN FALSE;
    END IF;
  END IF;

  INSERT INTO athlete_pins (athlete_id, pin_hash, updated_at)
  VALUES (p_athlete_id, md5(p_athlete_id::text || ':' || p_new_pin), NOW())
  ON CONFLICT (athlete_id) DO UPDATE
    SET pin_hash = EXCLUDED.pin_hash, updated_at = NOW();

  UPDATE athletes SET has_pin = TRUE, updated_at = NOW() WHERE id = p_athlete_id;
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION verify_athlete_pin(
  p_athlete_id UUID,
  p_pin TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_existing TEXT;
BEGIN
  SELECT pin_hash INTO v_existing FROM athlete_pins WHERE athlete_id = p_athlete_id;
  IF v_existing IS NULL THEN
    RETURN TRUE;
  END IF;
  RETURN (v_existing = md5(p_athlete_id::text || ':' || COALESCE(p_pin, '')));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION coach_reset_athlete_pin(
  p_athlete_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  DELETE FROM athlete_pins WHERE athlete_id = p_athlete_id;
  UPDATE athletes SET has_pin = FALSE, updated_at = NOW() WHERE id = p_athlete_id;
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION set_athlete_pin(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION verify_athlete_pin(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION coach_reset_athlete_pin(UUID) TO anon, authenticated;

-- 6. My Jump 與短跑／跳部／肌力專項檢測紀錄表 (assessment_logs)
CREATE TABLE IF NOT EXISTS assessment_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  test_type TEXT NOT NULL,
  equipment_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  computed_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_valid BOOLEAN DEFAULT TRUE,
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessment_athlete_date
  ON assessment_logs (athlete_id, assessed_at DESC) WHERE deleted_at IS NULL;

-- 7. 每日 30 秒 Hooper 與五大局部紅旗篩檢表 (daily_redflag_logs)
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

-- 8. 選手完訓點名雲端同步表 (session_completions)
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

-- 9. Garmin / Intervals.icu API 金鑰隔離表 (athlete_secrets) 與安全 RPC
CREATE TABLE IF NOT EXISTS athlete_secrets (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  intervals_api_key TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE athlete_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE athlete_secrets FROM anon, authenticated;

INSERT INTO athlete_secrets (athlete_id, intervals_api_key, updated_at)
SELECT id, COALESCE(telemetry->>'intervalsApiKey', ''), NOW()
FROM athletes
WHERE COALESCE(telemetry->>'intervalsApiKey', '') <> ''
ON CONFLICT (athlete_id) DO UPDATE
  SET intervals_api_key = EXCLUDED.intervals_api_key,
      updated_at = NOW();

UPDATE athletes
SET has_garmin_key = TRUE,
    telemetry = telemetry - 'intervalsApiKey'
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

-- 10. app_config 預設鍵值 (custom_labels / chart_presets / competitions / qualifying_standards / race_day_cues)
INSERT INTO app_config (key, value, updated_at) VALUES
('custom_labels', '{}'::jsonb, NOW()),
('chart_presets', '{"analyticsWindowWeeks":6,"analyticsOverlay":"load","pmcWindowDays":14}'::jsonb, NOW()),
('competitions', '[]'::jsonb, NOW()),
('qualifying_standards', '[]'::jsonb, NOW()),
('race_day_cues', '{}'::jsonb, NOW())
ON CONFLICT (key) DO NOTHING;

-- 10b. 官方賽事成績紀錄表 (competition_results — Module 7 官方成績庫、風速、PB/SB 與達標追蹤)
CREATE TABLE IF NOT EXISTS competition_results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  meet_name TEXT NOT NULL,
  meet_date DATE NOT NULL,
  event TEXT NOT NULL,
  mark_raw TEXT NOT NULL,
  mark_value NUMERIC(8,2),
  wind NUMERIC(4,1),
  place TEXT DEFAULT '',
  round TEXT DEFAULT '決賽',
  notes TEXT DEFAULT '',
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comp_results_athlete ON competition_results(athlete_id, meet_date DESC) WHERE deleted_at IS NULL;

-- 11. 顯式授權與 RLS Policy
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  training_groups,
  weekly_plan_sheets,
  weekly_plan_assignments,
  assessment_logs,
  daily_redflag_logs,
  session_completions,
  competition_results
TO anon, authenticated;

ALTER TABLE weekly_plan_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_plan_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_redflag_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE competition_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_weekly_plan_sheets" ON weekly_plan_sheets;
CREATE POLICY "allow_all_weekly_plan_sheets" ON weekly_plan_sheets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_weekly_plan_assignments" ON weekly_plan_assignments;
CREATE POLICY "allow_all_weekly_plan_assignments" ON weekly_plan_assignments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_assessment_logs" ON assessment_logs;
CREATE POLICY "allow_all_assessment_logs" ON assessment_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_daily_redflag_logs" ON daily_redflag_logs;
CREATE POLICY "allow_all_daily_redflag_logs" ON daily_redflag_logs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_session_completions" ON session_completions;
CREATE POLICY "allow_all_session_completions" ON session_completions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_competition_results" ON competition_results;
CREATE POLICY "allow_all_competition_results" ON competition_results FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
