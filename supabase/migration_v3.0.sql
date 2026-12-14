-- =============================================================================
-- 明德田徑訓練課表管理系統 v3.0 升級腳本 (Sprint 2)
-- 涵蓋：修補手錶同步遺漏欄位、有無手錶雙軌負荷與 Hooper 問卷欄位、
--       選手 4 碼數字 PIN 安全表 (athlete_pins) 與 3 支 SECURITY DEFINER RPC、
--       教練文案字典 (custom_labels) 與圖表預設 (chart_presets)
-- 注意：全程採 IF NOT EXISTS / ON CONFLICT 冪等寫法，保留既有所有選手與真實紀錄
-- =============================================================================

-- 1. 修補 training_logs 遺漏欄位，並新增無手錶平權負荷與晨間 Hooper 問卷欄位
ALTER TABLE training_logs
  ADD COLUMN IF NOT EXISTS activity_type TEXT DEFAULT 'Run',
  ADD COLUMN IF NOT EXISTS max_hr INTEGER,
  ADD COLUMN IF NOT EXISTS cadence_spm INTEGER,
  ADD COLUMN IF NOT EXISTS power_w INTEGER,
  ADD COLUMN IF NOT EXISTS rhr_bpm INTEGER,
  ADD COLUMN IF NOT EXISTS srpe_load NUMERIC(6,1),           -- CR-10 * duration_min
  ADD COLUMN IF NOT EXISTS effective_load NUMERIC(6,1),      -- 有心率採 TRIMP，無心率採正規化 sRPE
  ADD COLUMN IF NOT EXISTS load_source TEXT DEFAULT 'sRPE',  -- 'HR' | 'sRPE'
  ADD COLUMN IF NOT EXISTS hooper_sleep INTEGER CHECK (hooper_sleep BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS hooper_fatigue INTEGER CHECK (hooper_fatigue BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS hooper_stress INTEGER CHECK (hooper_stress BETWEEN 1 AND 5);

-- 2. athletes 表新增「是否已設定 4 碼 PIN」公開狀態旗標（嚴禁存放密碼本身）
ALTER TABLE athletes
  ADD COLUMN IF NOT EXISTS has_pin BOOLEAN DEFAULT FALSE;

-- 3. 建立獨立且受 RLS 嚴格封鎖的選手 PIN 表（前端無法直接 SELECT / INSERT / UPDATE）
CREATE TABLE IF NOT EXISTS athlete_pins (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE athlete_pins ENABLE ROW LEVEL SECURITY;
-- 故意不建立任何 anon/authenticated 的直接存取 Policy，僅允許透過 SECURITY DEFINER RPC 存取

-- 3A. RPC：設定選手 4 碼數字 PIN（首次設定不需舊碼；若已有 PIN 須驗證舊碼）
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3B. RPC：驗證選手 4 碼 PIN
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
    RETURN TRUE; -- 尚未設密碼者免密放行
  END IF;
  RETURN (v_existing = md5(p_athlete_id::text || ':' || COALESCE(p_pin, '')));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3C. RPC：教練一鍵重設（清除）選手 PIN，讓忘記密碼的選手重新免密進入
CREATE OR REPLACE FUNCTION coach_reset_athlete_pin(
  p_athlete_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
  DELETE FROM athlete_pins WHERE athlete_id = p_athlete_id;
  UPDATE athletes SET has_pin = FALSE, updated_at = NOW() WHERE id = p_athlete_id;
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION set_athlete_pin(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION verify_athlete_pin(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION coach_reset_athlete_pin(UUID) TO anon, authenticated;

-- 4. app_config 新增教練文案覆寫字典與圖表客製預設
INSERT INTO app_config (key, value, updated_at) VALUES
('custom_labels', '{}'::jsonb, NOW()),
('chart_presets', '{
  "weekly_trend": { "type": "bar_line", "lineMetric": "load", "rangeWeeks": 12, "accentColor": "#2563eb" },
  "pmc_chart": { "type": "line", "loadMode": "auto", "rangeDays": 14, "accentColor": "#2563eb" }
}'::jsonb, NOW())
ON CONFLICT (key) DO NOTHING;
