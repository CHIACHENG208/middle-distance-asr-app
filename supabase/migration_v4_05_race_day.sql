-- =====================================================================
-- MDJH v4.5: 賽會出賽名單、集合通知單與選手彈性熱身計畫
-- 依賴 migration_v4_02_rls_lockdown.sql 已建立之 RLS 輔助函式：
--   is_active_staff(), is_any_athlete(), is_coach_not_physio(),
--   staff_has_perm(), can_staff_access_athlete(), is_self_athlete()
-- 確保 super_admin 與具 can_edit_plans 權限之教練保留完整編輯權限
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.race_meets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_date DATE,
  end_date DATE,
  status TEXT NOT NULL DEFAULT 'published', -- draft | published | archived
  default_checkin_mins JSONB NOT NULL DEFAULT '{"track": 25, "field": 45, "relay": 30, "combined": 35}'::jsonb,
  assemblies JSONB NOT NULL DEFAULT '[]'::jsonb,
  entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  notices JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.athlete_race_plans (
  id TEXT PRIMARY KEY, -- `${meet_id}::${entry_id}::${athlete_id}`
  meet_id TEXT NOT NULL REFERENCES public.race_meets(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL,
  athlete_id UUID NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  custom_race_time TEXT,
  custom_checkin_time TEXT,
  warmup_items JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ id, time, text, done }]
  athlete_note TEXT NOT NULL DEFAULT '',
  coach_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'planned', -- planned | arrived | warming_up | checked_in | finished
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (meet_id, entry_id, athlete_id)
);

CREATE INDEX IF NOT EXISTS idx_race_plans_meet ON public.athlete_race_plans(meet_id);
CREATE INDEX IF NOT EXISTS idx_race_plans_athlete ON public.athlete_race_plans(athlete_id);

-- 權限收斂：撤銷 anon、賦予 authenticated 基礎權限，實際存取由 FORCE RLS 控制
REVOKE ALL ON public.race_meets FROM anon;
REVOKE ALL ON public.athlete_race_plans FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.race_meets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.athlete_race_plans TO authenticated;

ALTER TABLE public.race_meets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.race_meets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_race_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_race_plans FORCE ROW LEVEL SECURITY;

-- race_meets：全員可讀；super_admin 或具 can_edit_plans 之教練可完整讀寫與刪除
DROP POLICY IF EXISTS "race_meets_read" ON public.race_meets;
CREATE POLICY "race_meets_read" ON public.race_meets FOR SELECT
  USING (is_active_staff() OR is_any_athlete());

DROP POLICY IF EXISTS "race_meets_coach_write" ON public.race_meets;
CREATE POLICY "race_meets_coach_write" ON public.race_meets FOR ALL
  USING (is_coach_not_physio() AND staff_has_perm('can_edit_plans'))
  WITH CHECK (is_coach_not_physio() AND staff_has_perm('can_edit_plans'));

-- athlete_race_plans：授權人員與本人可讀；super_admin／授權組別教練與選手本人皆可寫入
DROP POLICY IF EXISTS "race_plans_read" ON public.athlete_race_plans;
CREATE POLICY "race_plans_read" ON public.athlete_race_plans FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));

DROP POLICY IF EXISTS "race_plans_write" ON public.athlete_race_plans;
CREATE POLICY "race_plans_write" ON public.athlete_race_plans FOR ALL
  USING (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR is_self_athlete(athlete_id)
  )
  WITH CHECK (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR is_self_athlete(athlete_id)
  );
