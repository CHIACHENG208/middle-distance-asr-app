-- =============================================================================
-- 明德田徑訓練課表管理系統 v3.0 升級腳本（任意多選對象週課表 ＋ 核心表強化）
-- 說明：完全冪等 (Idempotent)，保留既有全部選手、PB、真實紀錄與週課表資料
-- =============================================================================

-- 0. 確保訓練組別表存在（避免未執行 v2.1/v2.2 時外鍵參考失敗）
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

-- 1. 週課表本體（一份課表可由 1 人獨享，也可由任意勾選的多人共用）
CREATE TABLE IF NOT EXISTS weekly_plan_sheets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  week_start DATE NOT NULL,                      -- 該週週一日期，例如 '2026-12-07'
  title TEXT NOT NULL,                           -- 例如 '中長跑男A組・專項強化週'
  group_id TEXT REFERENCES training_groups(id) ON DELETE SET NULL, -- 選填標籤（跨組混排可為 NULL）
  target_phase TEXT DEFAULT 'SPP',               -- 'GPP' | 'SPP' | 'COMP'
  phase_note TEXT DEFAULT '',
  payload JSONB NOT NULL,                        -- 沿用現有 7 天 days -> sessions -> blocks 結構
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 選手週次指派關聯表（複合主鍵鎖死：同一位選手在同一週只會對應到唯一一份生效課表）
CREATE TABLE IF NOT EXISTS weekly_plan_assignments (
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  sheet_id UUID REFERENCES weekly_plan_sheets(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (athlete_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_wpa_sheet_id ON weekly_plan_assignments(sheet_id);
CREATE INDEX IF NOT EXISTS idx_wps_week_start ON weekly_plan_sheets(week_start);

-- 3. 明確授權 anon / authenticated 角色與 RLS Policy（相容 sb_publishable 金鑰）
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE training_groups TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE weekly_plan_sheets TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE weekly_plan_assignments TO anon, authenticated;

ALTER TABLE weekly_plan_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_plan_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_weekly_plan_sheets" ON weekly_plan_sheets;
CREATE POLICY "allow_all_weekly_plan_sheets"
  ON weekly_plan_sheets FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_weekly_plan_assignments" ON weekly_plan_assignments;
CREATE POLICY "allow_all_weekly_plan_assignments"
  ON weekly_plan_assignments FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);
