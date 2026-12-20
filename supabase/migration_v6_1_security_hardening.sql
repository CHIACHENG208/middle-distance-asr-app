-- ============================================================================
-- 明德田徑訓練系統 v6.1 安全強化與黑箱運算快照遷移檔（冪等可重複執行）
-- 1. 原子遞增速率限制 RPC：public.record_auth_rate_failure()
--    消除併發猜 PIN 時 SELECT + 1 + UPSERT 競態漏算。
-- 2. 預計算快照表：public.athlete_computed_snapshots
--    為 netlify/functions/_engine/ 黑箱運科引擎提供後端預計算儲存層，
--    讓核心配速／負荷／風險係數逐步從前端收攏至伺服器端。
-- ============================================================================

-- 1. 原子遞增速率限制 RPC（僅限 service_role 呼叫）
CREATE OR REPLACE FUNCTION public.record_auth_rate_failure(
  p_bucket_key text,
  p_max_fails integer DEFAULT 5,
  p_lock_minutes integer DEFAULT 15
)
RETURNS TABLE(fail_count integer, locked_until timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  INSERT INTO public.auth_rate_limits (bucket_key, fail_count, locked_until, updated_at)
  VALUES (
    p_bucket_key,
    1,
    CASE WHEN 1 >= GREATEST(1, p_max_fails) THEN now() + make_interval(mins => GREATEST(1, p_lock_minutes)) ELSE NULL END,
    now()
  )
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    fail_count = CASE
      WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= now() THEN 1
      ELSE auth_rate_limits.fail_count + 1
    END,
    locked_until = CASE
      WHEN (
        CASE
          WHEN auth_rate_limits.locked_until IS NOT NULL AND auth_rate_limits.locked_until <= now() THEN 1
          ELSE auth_rate_limits.fail_count + 1
        END
      ) >= GREATEST(1, p_max_fails)
      THEN now() + make_interval(mins => GREATEST(1, p_lock_minutes))
      ELSE auth_rate_limits.locked_until
    END,
    updated_at = now()
  RETURNING auth_rate_limits.fail_count, auth_rate_limits.locked_until;
END;
$$;

REVOKE ALL ON FUNCTION public.record_auth_rate_failure(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_auth_rate_failure(text, integer, integer) TO service_role;

-- 2. 後端黑箱引擎預計算快照表（FORCE RLS：僅本人或授權教練可讀，僅 service_role 可寫）
CREATE TABLE IF NOT EXISTS public.athlete_computed_snapshots (
  athlete_id uuid NOT NULL REFERENCES public.athletes(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  engine_version text NOT NULL DEFAULT 'v6.1-server',
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (athlete_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_athlete_computed_snapshots_date
  ON public.athlete_computed_snapshots (snapshot_date DESC);

ALTER TABLE public.athlete_computed_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_computed_snapshots FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "snapshots_athlete_read_own" ON public.athlete_computed_snapshots;
CREATE POLICY "snapshots_athlete_read_own"
  ON public.athlete_computed_snapshots
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'athlete'
    AND (auth.jwt() -> 'app_metadata' ->> 'athlete_id')::uuid = athlete_id
  );

DROP POLICY IF EXISTS "snapshots_coach_read" ON public.athlete_computed_snapshots;
CREATE POLICY "snapshots_coach_read"
  ON public.athlete_computed_snapshots
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'coach'
  );
