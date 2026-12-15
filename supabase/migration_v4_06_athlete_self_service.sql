-- ============================================================
-- v4.1 Sprint 5｜選手自助補充：痛點紀錄與個人鞋款
-- 冪等寫法：可重複執行；不改動既有資料表與資料。
-- 設計理由：選手身分無法寫入 athletes 列（見 migration_v4_02），
--           因此選手自助資料一律落在獨立表，沿用既有 RLS helper。
-- ============================================================

-- 1. 痛點紀錄：一筆 = 一個部位、一種痛感、一個程度
CREATE TABLE IF NOT EXISTS athlete_pain_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  site_code TEXT NOT NULL DEFAULT 'custom',
  site_label TEXT NOT NULL CHECK (char_length(site_label) BETWEEN 1 AND 40),
  side TEXT NOT NULL DEFAULT 'unknown' CHECK (side IN ('left', 'right', 'both', 'unknown')),
  pain_types TEXT[] NOT NULL DEFAULT '{}',
  nrs SMALLINT NOT NULL CHECK (nrs BETWEEN 0 AND 10),
  timing TEXT NOT NULL DEFAULT 'during' CHECK (timing IN ('during', 'after', 'morning', 'night', 'rest')),
  deleted_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_athlete_pain_logs_athlete_date
  ON athlete_pain_logs (athlete_id, log_date);

-- 2. 選手自建鞋款（教練端原有的 athletes.gear 維持不動）
CREATE TABLE IF NOT EXISTS athlete_gear (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'road' CHECK (kind IN ('road', 'trail', 'spike', 'other')),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  max_km NUMERIC(6, 1) NOT NULL DEFAULT 800 CHECK (max_km BETWEEN 100 AND 2000),
  retired BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL DEFAULT 'athlete' CHECK (created_by IN ('athlete', 'coach')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_athlete_gear_name
  ON athlete_gear (athlete_id, lower(btrim(name)));

-- 3. RLS
--    痛點：授權組別的教練與防護員權限相同，可讀可改（2026-12-15 決定）；選手需已登錄同意書。
--    鞋款：與 training_logs 相同（教練可寫、防護員唯讀）。
ALTER TABLE athlete_pain_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE athlete_gear ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pain_select" ON athlete_pain_logs;
CREATE POLICY "pain_select" ON athlete_pain_logs FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "pain_insert" ON athlete_pain_logs;
CREATE POLICY "pain_insert" ON athlete_pain_logs FOR INSERT
  WITH CHECK (
    can_staff_access_athlete(athlete_id)
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );

DROP POLICY IF EXISTS "pain_update" ON athlete_pain_logs;
CREATE POLICY "pain_update" ON athlete_pain_logs FOR UPDATE
  USING (
    can_staff_access_athlete(athlete_id)
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  )
  WITH CHECK (
    can_staff_access_athlete(athlete_id)
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );

-- 選手只能「撤回」（設定 deleted_at），不能改寫痛感內容
CREATE OR REPLACE FUNCTION guard_athlete_pain_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT can_staff_access_athlete(OLD.athlete_id) THEN
    IF NEW.athlete_id <> OLD.athlete_id OR NEW.log_date <> OLD.log_date
       OR NEW.site_code <> OLD.site_code OR NEW.site_label <> OLD.site_label
       OR NEW.side <> OLD.side OR NEW.pain_types <> OLD.pain_types
       OR NEW.nrs <> OLD.nrs OR NEW.timing <> OLD.timing THEN
      RAISE EXCEPTION '選手只能撤回自己的痛點紀錄，不能修改內容';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_athlete_pain_update ON athlete_pain_logs;
CREATE TRIGGER trg_guard_athlete_pain_update
  BEFORE UPDATE ON athlete_pain_logs
  FOR EACH ROW EXECUTE FUNCTION guard_athlete_pain_update();

DROP POLICY IF EXISTS "gear_select" ON athlete_gear;
CREATE POLICY "gear_select" ON athlete_gear FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "gear_insert" ON athlete_gear;
CREATE POLICY "gear_insert" ON athlete_gear FOR INSERT
  WITH CHECK (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );

DROP POLICY IF EXISTS "gear_update" ON athlete_gear;
CREATE POLICY "gear_update" ON athlete_gear FOR UPDATE
  USING (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  )
  WITH CHECK (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );

-- 刪除鞋款僅限教練（選手改為「退役」）
DROP POLICY IF EXISTS "gear_delete" ON athlete_gear;
CREATE POLICY "gear_delete" ON athlete_gear FOR DELETE
  USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));

-- 4. 授權（冪等）
GRANT SELECT, INSERT, UPDATE, DELETE ON athlete_pain_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON athlete_gear TO authenticated;
-- 未登入（anon）一律不可存取（Supabase 預設權限可能自動授權新表給 anon）
REVOKE ALL ON athlete_pain_logs FROM anon;
REVOKE ALL ON athlete_gear FROM anon;
