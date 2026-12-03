-- =============================================================================
-- 明德田徑訓練課表管理系統 v2.2 完整無痛升級腳本 (Supabase SQL Editor)
-- 涵蓋：多組別架構 (v2.1) ＋ Garmin 同步稽核日誌表 (sync_audit_logs)
--       ＋ 準備度 <60 警示與個人 HRV 通道門檻 ＋ 教練端高自由度工作區配置
-- 說明：完全保留現有選手、PB 與真實訓練紀錄，可重複安全執行 (Idempotent)
-- =============================================================================

-- 1. 訓練組別表 (支援中長跑、短跑、跳部與動態自訂擴充)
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
('distance', '中長跑組', '中長跑', 'blue',   ARRAY['800m','1500m','2000m障礙','3000m','5000m'], ARRAY['MAS','ASR','ACWR','HRV'], 1),
('sprint',   '短跑組',   '短跑',   'rose',   ARRAY['100m','200m','400m','100mH','110mH','400mH'], ARRAY['MSS','Fly30m','GCT','CNS'], 2),
('jumps',    '跳部',     '跳部',   'amber',  ARRAY['跳遠','三級跳','跳高','撐竿跳'],             ARRAY['ApproachMSS','LSS','RSI','DOMS'], 3)
ON CONFLICT (id) DO NOTHING;

-- 2. 擴充 athletes 與 workouts 分組欄位
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS group_id TEXT DEFAULT 'distance';
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS specialty_metrics JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS group_ids TEXT[] DEFAULT ARRAY['distance'];

-- 3. 新增 Garmin / Intervals.icu 手錶同步稽核日誌表 (sync_audit_logs)
CREATE TABLE IF NOT EXISTS sync_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID REFERENCES athletes(id) ON DELETE CASCADE,
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  date_range TEXT,
  imported_count INTEGER DEFAULT 0,
  updated_count INTEGER DEFAULT 0,
  skipped_count INTEGER DEFAULT 0,
  warning_count INTEGER DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 4. 明確授權 anon / authenticated 角色與 RLS Policy（防止 sb_publishable 金鑰發生 42501 或空陣列）
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE training_groups TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE sync_audit_logs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE athletes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE training_logs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE workouts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_config TO anon, authenticated;

ALTER TABLE training_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_training_groups" ON training_groups;
CREATE POLICY "allow_all_training_groups"
  ON training_groups FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_sync_audit_logs" ON sync_audit_logs;
CREATE POLICY "allow_all_sync_audit_logs"
  ON sync_audit_logs FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

-- 5. 寫入 v2.2 演算法門檻、手錶同步篩選規則與教練端工作區配置
INSERT INTO app_config (key, value, updated_at) VALUES
('thresholds', '{
  "readiness_alert": 60,
  "acwr_warning": 1.3,
  "acwr_danger": 1.5,
  "dew_point_alert": 16.5,
  "hrv_sd_multiplier": 1.0,
  "hrv_min_pct_band": 0.10,
  "hrv_window_days": 60
}'::jsonb, NOW()),
('watch_sync_rules', '{
  "allowed_activity_types": ["Run", "Track", "WeightTraining", "Workout", "VirtualRun", "TrailRun"],
  "default_sync_days": 7,
  "auto_show_audit_drawer": true
}'::jsonb, NOW()),
('coach_ui_layout', '{
  "sidebarMode": "expanded",
  "headerDensity": "compact",
  "tableDensity": "compact",
  "workoutViewMode": "table",
  "gridColumns": 3,
  "visibleWorkoutColumns": ["code", "name", "structure", "intensity", "t200", "t400", "recovery", "copy"],
  "dashboardWidgets": [
    { "id": "athlete_strip", "label": "選手核心狀態條", "enabled": true, "order": 1 },
    { "id": "readiness_banner", "label": "準備度 (<60警示)", "enabled": true, "order": 2 },
    { "id": "watch_sync_audit", "label": "手錶匯入檢核卡", "enabled": true, "order": 3 },
    { "id": "pmc_chart", "label": "PMC 體能疲勞走勢", "enabled": true, "order": 4 },
    { "id": "hrv_personal_band", "label": "HRV 個人平均通道", "enabled": true, "order": 5 },
    { "id": "specialty_metrics", "label": "分組專項指標 (LSS/GCT/1RM)", "enabled": true, "order": 6 },
    { "id": "quick_assign", "label": "課表快速指派區", "enabled": true, "order": 7 }
  ]
}'::jsonb, NOW())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
