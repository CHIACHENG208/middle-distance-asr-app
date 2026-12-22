-- =====================================================================
-- 明德中長跑訓練課表管理系統 v2.0 — Supabase PostgreSQL 建表與明德國中真實數據匯入
-- 請至 Supabase SQL Editor 直接執行此腳本
-- =====================================================================

-- 1. 選手資料表
CREATE TABLE IF NOT EXISTS athletes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  grade TEXT DEFAULT '國二',
  sex TEXT CHECK (sex IN ('male', 'female')) DEFAULT 'male',
  age INTEGER DEFAULT 14,
  main_event TEXT DEFAULT '1500m',
  mas_method TEXT DEFAULT '3000m',
  mas_value NUMERIC(7,2), -- NULL = 未測（S6）
  mss_method TEXT DEFAULT '30m_fly',
  mss_value NUMERIC(5,2), -- NULL = 未測（S6）
  mss_status TEXT DEFAULT 'estimated', -- 'measured' | 'estimated'
  pb_800m TEXT DEFAULT '-',
  pb_1500m TEXT DEFAULT '-',
  pb_3000m TEXT DEFAULT '-',
  pb_2000msc TEXT DEFAULT '-',
  target_800_sec NUMERIC(6,2),
  target_1500_sec NUMERIC(6,2),
  vdot_ref NUMERIC(4,1),
  intervals_athlete_id TEXT,
  telemetry JSONB DEFAULT '{}'::jsonb, -- 存放 HRV常模、生物力學、PMC初始值、鞋款、傷病與進階設定
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 訓練活動與生理監控紀錄表
CREATE TABLE IF NOT EXISTS training_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  source TEXT DEFAULT 'Manual', -- 'Garmin' | 'Manual' | 'CSV'
  external_id TEXT UNIQUE,
  title TEXT DEFAULT '一般訓練',
  distance_km NUMERIC(5,2),
  duration_min NUMERIC(5,1),
  avg_hr INTEGER,
  cr10 INTEGER CHECK (cr10 BETWEEN 0 AND 10),
  doms INTEGER CHECK (doms BETWEEN 1 AND 5),
  shoe_name TEXT,
  hrv_ms INTEGER,
  sleep_hours NUMERIC(3,1),
  trimp NUMERIC(6,1),
  ctl NUMERIC(5,1),
  atl NUMERIC(5,1),
  tsb NUMERIC(5,1),
  acwr NUMERIC(4,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_training_logs_athlete_date
  ON training_logs (athlete_id, log_date DESC);

-- 3. 課表庫與週課表
CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  goal TEXT NOT NULL,
  phases JSONB DEFAULT '[]'::jsonb,
  is_extended BOOLEAN DEFAULT FALSE,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weekly_plans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  workout_id TEXT REFERENCES workouts(id) ON DELETE SET NULL,
  plan_date DATE NOT NULL,
  status_mode TEXT DEFAULT 'normal',
  coach_note TEXT DEFAULT '',
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weekly_plans_athlete_date
  ON weekly_plans (athlete_id, plan_date);

-- 4. 教練驗證與網頁動態設定表
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO app_config (key, value) VALUES
('coach_auth', '{"username": "mdjh", "password": "mdjh"}'),
('athlete_ui', '{"show_acwr": true, "show_hrv": true, "show_trimp": false, "show_sleep": true, "allow_self_sync": true, "announcement": "歡迎使用明德中長跑訓練系統，練完請記得回報 CR-10 與 DOMS！"}'),
('thresholds', '{"acwr_warning": 1.3, "acwr_danger": 1.5, "dew_point_alert": 16.5}'),
('shoe_options', '["日常有氧慢跑鞋", "碳板競速鞋", "田徑釘鞋", "恢復緩震鞋"]')
ON CONFLICT (key) DO NOTHING;

-- 5. 教練帳密驗證 RPC（不對前端直接暴露 coach_auth 欄位）
CREATE OR REPLACE FUNCTION verify_coach_login(p_user TEXT, p_pass TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  cfg JSONB;
BEGIN
  SELECT value INTO cfg FROM app_config WHERE key = 'coach_auth';
  RETURN (cfg->>'username' = p_user AND cfg->>'password' = p_pass);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. 教練修改密碼 RPC
CREATE OR REPLACE FUNCTION update_coach_password(p_old_pass TEXT, p_new_pass TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  cfg JSONB;
BEGIN
  SELECT value INTO cfg FROM app_config WHERE key = 'coach_auth';
  IF cfg->>'password' <> p_old_pass THEN
    RETURN FALSE;
  END IF;
  UPDATE app_config
  SET value = jsonb_set(value, '{password}', to_jsonb(p_new_pass)), updated_at = NOW()
  WHERE key = 'coach_auth';
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION verify_coach_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION update_coach_password(TEXT, TEXT) TO anon, authenticated;

-- 7. 基礎資料表與 Schema 授權（新版 Supabase Publishable Key 須顯式 GRANT 給 anon / authenticated）
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.athletes,
  public.training_logs,
  public.workouts,
  public.weekly_plans,
  public.app_config
TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- 嚴格保護 coach_auth 欄位不對前端直接暴露，並開放業務資料表之讀寫 RLS 規則
ALTER TABLE athletes ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "公開讀寫選手資料" ON athletes;
CREATE POLICY "公開讀寫選手資料" ON athletes
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "公開讀寫訓練紀錄" ON training_logs;
CREATE POLICY "公開讀寫訓練紀錄" ON training_logs
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "公開讀寫課表庫" ON workouts;
CREATE POLICY "公開讀寫課表庫" ON workouts
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "公開讀寫週課表" ON weekly_plans;
CREATE POLICY "公開讀寫週課表" ON weekly_plans
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "公開讀取非帳密設定" ON app_config;
CREATE POLICY "公開讀取非帳密設定" ON app_config
  FOR SELECT TO anon, authenticated USING (key <> 'coach_auth');

DROP POLICY IF EXISTS "更新非帳密設定" ON app_config;
CREATE POLICY "更新非帳密設定" ON app_config
  FOR ALL TO anon, authenticated USING (key <> 'coach_auth') WITH CHECK (key <> 'coach_auth');

-- 8. 選手名單不在此檔預先匯入：真實學生資料請由教練登入系統後新增，避免個資留在程式庫裡。
