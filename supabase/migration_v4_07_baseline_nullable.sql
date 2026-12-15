-- =====================================================================
-- migration_v4_07_baseline_nullable.sql（S6）
-- 允許 MAS／MSS 基準為「未測」(NULL)，移除假預設：
--   mas_value  DEFAULT 720  （= 3000m 12:00）
--   mss_value  DEFAULT 3.80 （= 30m 飛躍 3.80 秒）
-- 只改欄位限制，不改任何既有資料。可重複執行。
-- 既有的 720／3.80／4.20 是否清除，見 supabase/manual/s6_review_default_baselines.sql
-- =====================================================================

ALTER TABLE public.athletes ALTER COLUMN mas_value DROP NOT NULL;
ALTER TABLE public.athletes ALTER COLUMN mas_value DROP DEFAULT;
ALTER TABLE public.athletes ALTER COLUMN mss_value DROP NOT NULL;
ALTER TABLE public.athletes ALTER COLUMN mss_value DROP DEFAULT;

COMMENT ON COLUMN public.athletes.mas_value IS
  'MAS 測驗原始值（3000m/2000m 為秒數，6min 為公尺）。NULL = 未測。';
COMMENT ON COLUMN public.athletes.mss_value IS
  'MSS 測驗原始秒數（30m 飛躍／200m／400m）。NULL = 未測。';
