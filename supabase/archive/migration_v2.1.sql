-- =====================================================================
-- 明德田徑訓練課表管理系統 v2.1 — 多組別架構無痛遷移腳本（保留現有選手與紀錄）
-- 請於 Supabase SQL Editor 直接執行
-- =====================================================================

-- 1. 新增「訓練組別表」(支援未來動態擴充投擲組、跨欄組、全能組)
CREATE TABLE IF NOT EXISTS training_groups (
  id TEXT PRIMARY KEY,               -- 'distance' | 'sprint' | 'jumps'
  name TEXT NOT NULL,                -- '中長跑組' | '短跑組' | '跳部'
  short_name TEXT NOT NULL,          -- '中長跑' | '短跑' | '跳部'
  color TEXT DEFAULT 'blue',         -- 'blue' | 'rose' | 'amber' | 'violet' | 'emerald' | 'cyan'
  default_events JSONB DEFAULT '[]'::jsonb,
  primary_metrics JSONB DEFAULT '[]'::jsonb,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO training_groups (id, name, short_name, color, default_events, primary_metrics, sort_order) VALUES
('distance', '中長跑組', '中長跑', 'blue',  '["800m", "1500m", "3000m", "2000m障礙", "3000m障礙", "5000m"]'::jsonb, '["MAS", "MSS", "ASR", "CTL/ACWR"]'::jsonb, 1),
('sprint',   '短跑組',   '短跑',   'rose',  '["100m", "200m", "400m", "100mH", "110mH", "400mH"]'::jsonb,           '["MSS", "30m_fly", "CNS", "GCT"]'::jsonb,  2),
('jumps',    '跳部',     '跳部',   'amber', '["跳遠", "三級跳", "跳高", "撐竿跳"]'::jsonb,                            '["MSS", "LSS", "RSI", "CNS"]'::jsonb,      3)
ON CONFLICT (id) DO NOTHING;

-- 2. athletes 表新增「組別」與「各組專項數據」欄位
ALTER TABLE athletes
  ADD COLUMN IF NOT EXISTS group_id TEXT REFERENCES training_groups(id) DEFAULT 'distance',
  ADD COLUMN IF NOT EXISTS specialty_metrics JSONB DEFAULT '{}'::jsonb;

UPDATE athletes SET group_id = 'distance' WHERE group_id IS NULL;

-- 3. workouts 表新增「適用組別」陣列欄位（支援課表跨組共用）
ALTER TABLE workouts
  ADD COLUMN IF NOT EXISTS group_ids JSONB DEFAULT '["distance"]'::jsonb;

-- 速度與神經類課表預設標記為全組別共用
UPDATE workouts
SET group_ids = '["distance", "sprint", "jumps"]'::jsonb
WHERE goal = 'speed' OR id = 'w14';

-- 4. 新增系統品牌名稱可自訂設定（預設升級為「明德田徑訓練課表管理系統」）
INSERT INTO app_config (key, value) VALUES
('site_brand', '{"title": "明德田徑訓練課表管理系統"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 5. 新建資料表顯式 GRANT 與 RLS 規則（避免新版 Supabase Publishable Key 遭遇 42501）
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.training_groups TO anon, authenticated;

ALTER TABLE training_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "公開讀寫訓練組別" ON training_groups;
CREATE POLICY "公開讀寫訓練組別" ON training_groups
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
