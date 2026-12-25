-- =====================================================================
-- 清掉舊版自動填的假測驗值（手動執行，不是自動 migration）
--
-- 規則（教練 2026-12-25 訂）：同一個數字有 3 個人以上一樣，就當成預設值。
-- 身高和體重要「兩個一起」一樣才算；只有身高一樣可能是真的剛好。
-- 前提：正式站已經是 v6.14 以上。舊版畫面沒關的話，會把舊數字再寫回來。
-- 不動：姓名、年齡、組別、PB、課表、回報、成績、傷痛紀錄。
-- =====================================================================

BEGIN;

-- 1) 備份（private 不對外開放）。同名的表已存在就會停下來，不會蓋掉舊備份
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
CREATE TABLE private.athletes_backup_v6_14 AS
SELECT id, mas_method, mas_value, mss_method, mss_value, mss_status,
       target_800_sec, target_1500_sec, telemetry, now() AS backed_up_at
FROM public.athletes;
ALTER TABLE private.athletes_backup_v6_14 ENABLE ROW LEVEL SECURITY;

-- 2) 清除：重複人數從備份算，所以先清哪一欄都不影響結果
WITH b AS (
  SELECT id,
    count(*) OVER (PARTITION BY mas_method, mas_value) AS mas_n,
    count(*) OVER (PARTITION BY mss_method, mss_value) AS mss_n,
    count(*) OVER (PARTITION BY target_800_sec, target_1500_sec) AS target_n,
    count(*) OVER (PARTITION BY telemetry->>'heightCm', telemetry->>'weightKg') AS body_n,
    count(*) OVER (PARTITION BY telemetry->>'rhrBaseline') AS rhr_n,
    count(*) OVER (PARTITION BY telemetry->>'cpWatts') AS cp_n,
    count(*) OVER (PARTITION BY telemetry->'hrv'->>'mean60', telemetry->'hrv'->>'sd60') AS hrv_n
  FROM private.athletes_backup_v6_14
)
UPDATE public.athletes a SET
  mas_value       = CASE WHEN b.mas_n >= 3 THEN NULL ELSE a.mas_value END,
  mss_value       = CASE WHEN b.mss_n >= 3 THEN NULL ELSE a.mss_value END,
  mss_status      = CASE WHEN b.mss_n >= 3 THEN 'estimated' ELSE a.mss_status END,
  target_800_sec  = CASE WHEN b.target_n >= 3 THEN NULL ELSE a.target_800_sec END,
  target_1500_sec = CASE WHEN b.target_n >= 3 THEN NULL ELSE a.target_1500_sec END,
  telemetry = CASE WHEN jsonb_typeof(a.telemetry) <> 'object' THEN a.telemetry ELSE
    a.telemetry
    || CASE WHEN b.body_n >= 3 THEN '{"heightCm":null,"weightKg":null}'::jsonb ELSE '{}'::jsonb END
    || CASE WHEN b.rhr_n >= 3 THEN '{"rhrBaseline":null}'::jsonb ELSE '{}'::jsonb END
    || CASE WHEN b.cp_n >= 3 THEN '{"cpWatts":0}'::jsonb ELSE '{}'::jsonb END
    || CASE WHEN b.hrv_n >= 3 AND jsonb_typeof(a.telemetry->'hrv') = 'object'
            THEN jsonb_build_object('hrv', (a.telemetry->'hrv') || '{"mean60":null,"sd60":null}'::jsonb)
            ELSE '{}'::jsonb END
  END
FROM b WHERE b.id = a.id;

COMMIT;

-- 3) 要還原時執行（只還原這幾欄，之後新增的資料不動）
-- UPDATE public.athletes a SET
--   mas_value = b.mas_value, mss_value = b.mss_value, mss_status = b.mss_status,
--   target_800_sec = b.target_800_sec, target_1500_sec = b.target_1500_sec,
--   telemetry = a.telemetry || jsonb_build_object(
--     'heightCm', b.telemetry->'heightCm', 'weightKg', b.telemetry->'weightKg',
--     'rhrBaseline', b.telemetry->'rhrBaseline', 'cpWatts', b.telemetry->'cpWatts',
--     'hrv', coalesce(a.telemetry->'hrv', '{}'::jsonb) || jsonb_build_object(
--       'mean60', b.telemetry->'hrv'->'mean60', 'sd60', b.telemetry->'hrv'->'sd60'))
-- FROM private.athletes_backup_v6_14 b WHERE a.id = b.id;
