-- ============================================================
-- v6.0｜隊內全隊榜改為「實名制」（維持未登入 anon 零存取防線）
-- 依據：隊員彼此熟識，登入後（authenticated）之隊內排行榜直接顯示真實姓名，
--       促進良性激勵與辨識；未登入外部訪客（anon / PUBLIC）維持完全封鎖。
-- 冪等寫法：可安全重複執行。
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_team_bests()
RETURNS TABLE (
  athlete_key TEXT,
  masked_name TEXT,
  group_id TEXT,
  sex TEXT,
  grade TEXT,
  event TEXT,
  mark TEXT,
  mark_date TEXT,
  is_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    md5(a.id::text) AS athlete_key,
    CASE
      WHEN jsonb_typeof(pb -> 'members') = 'array' AND jsonb_array_length(pb -> 'members') > 1
        THEN (SELECT string_agg(m, '・') FROM jsonb_array_elements_text(pb -> 'members') AS m)
      ELSE COALESCE(NULLIF(btrim(a.name), ''), '選手')
    END AS masked_name,
    a.group_id,
    a.sex,
    a.grade,
    pb->>'event' AS event,
    pb->>'mark' AS mark,
    pb->>'date' AS mark_date,
    a.id::text = COALESCE(auth.jwt() -> 'app_metadata' ->> 'athlete_id', '') AS is_me
  FROM public.athletes a
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(a.telemetry -> 'personalBests') = 'array'
        THEN a.telemetry -> 'personalBests'
      ELSE '[]'::jsonb
    END
  ) pb
  WHERE a.deleted_at IS NULL
    AND COALESCE(a.account_status, 'active') = 'active'
    AND COALESCE(pb->>'event', '') <> ''
    AND COALESCE(pb->>'mark', '') <> '';
$$;

REVOKE ALL ON FUNCTION public.get_team_bests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_team_bests() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_team_bests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_bests() TO service_role;
