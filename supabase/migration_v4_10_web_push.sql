-- ============================================================
-- v4.10｜PWA Web Push 手機推播訂閱資料表
-- 冪等寫法：可重複執行；所有讀寫均由 Netlify Functions 經 service_role 控管，
-- 嚴禁 anon / authenticated 直接存取推播 endpoint 與金鑰。
-- ============================================================

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_role TEXT NOT NULL CHECK (user_role IN ('athlete', 'coach')),
  athlete_id UUID REFERENCES public.athletes(id) ON DELETE CASCADE,
  coach_username TEXT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_athlete
  ON public.push_subscriptions (athlete_id)
  WHERE athlete_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_role
  ON public.push_subscriptions (user_role);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.push_subscriptions FROM PUBLIC;
REVOKE ALL ON public.push_subscriptions FROM anon;
REVOKE ALL ON public.push_subscriptions FROM authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
