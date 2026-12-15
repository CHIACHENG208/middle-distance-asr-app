-- =====================================================================
-- S6 手動步驟：清除「看起來是系統預設」的假基準
-- ⚠️ 不是自動 migration。請依序執行，第 3 步前必須由教練確認名單。
-- 前提：已執行 migration_v4_07_baseline_nullable.sql
--
-- 2026-12-15 查詢結果（49 位選手）：
--   MAS = 720（3000m 12:00）且測驗方式為 3000m：43 位
--   MSS = 3.80 或 4.20 秒：49 位（其中 8 位標記為「實測」）
-- 舊版程式在沒有測驗值時會自動寫入 720 與 3.80／4.20，
-- 所以這些數字大多不是實測。但也可能有人真的跑出剛好的成績，請教練確認。
-- =====================================================================

-- 1) 備份（放在不對外開放的 private schema，避免透過 API 被讀取）
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS private.athletes_baseline_backup_s6 AS
SELECT id, mas_method, mas_value, mss_method, mss_value, mss_status, now() AS backed_up_at
FROM public.athletes;

-- 2) 預覽：會被清除的選手（請教練逐一確認，真的有實測的人請記下來，從第 3 步排除）
SELECT id, name, grade, mas_method, mas_value, mss_method, mss_value, mss_status
FROM public.athletes
WHERE (mas_value = 720 AND COALESCE(mas_method, '3000m') = '3000m')
   OR mss_value IN (3.80, 4.20)
ORDER BY grade, name;

-- 3) 清除（教練確認後才執行；若有要保留的人，在 WHERE 加上 AND id NOT IN ('...')）
-- UPDATE public.athletes
--   SET mas_value = NULL
--   WHERE mas_value = 720 AND COALESCE(mas_method, '3000m') = '3000m';
--
-- UPDATE public.athletes
--   SET mss_value = NULL, mss_status = 'estimated'
--   WHERE mss_value IN (3.80, 4.20);

-- 4) 若要還原
-- UPDATE public.athletes a
--   SET mas_value = b.mas_value, mss_value = b.mss_value, mss_status = b.mss_status
--   FROM private.athletes_baseline_backup_s6 b
--   WHERE a.id = b.id;
