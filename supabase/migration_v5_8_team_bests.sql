-- ============================================================
-- v5.8｜全隊最佳成績（全隊榜）安全查詢 RPC
-- 學生端受 RLS 限制僅載入自己的 athletes 列；此函式僅回傳
-- 遮罩姓名（王○明）、去識別化 key（md5）、性別／年級／組別與 PB，
-- 絕不外洩真實姓名、UUID、生理數據或訓練日誌。僅開放 authenticated。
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
      WHEN char_length(COALESCE(a.name, '')) >= 3 THEN left(a.name, 1) || '○' || right(a.name, 1)
      WHEN char_length(COALESCE(a.name, '')) = 2 THEN left(a.name, 1) || '○'
      ELSE '選手'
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
