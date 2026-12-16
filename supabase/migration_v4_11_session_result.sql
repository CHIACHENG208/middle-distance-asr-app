-- =====================================================================
-- migration_v4_11_session_result.sql
-- 訓練紀錄新增「預定與實際」：當天預定趟數、完成趟數、預期強度、沒做完的原因。
-- 存的是回報當下的快照，之後改課表不會改變舊紀錄。
-- 只新增可為空的欄位，不動既有資料；權限沿用 training_logs 現有規則。可重複執行。
-- =====================================================================
ALTER TABLE public.training_logs ADD COLUMN IF NOT EXISTS session_result jsonb;

COMMENT ON COLUMN public.training_logs.session_result IS
  '{ title, plannedReps, completedReps, expectedRpe, incompleteReason }；NULL = 沒有對應課表或選手未填';
