-- v6.2：多日比賽管理板（每天上午／下午每個人在比賽、在校練、上課、休息或移動，以及車次倒推設定）
-- 注意：此遷移為冪等（可重複執行），且選手行蹤資料僅存在具認證 RLS 的 race_meets 表中，絕不放入公開的 app_config。

ALTER TABLE public.race_meets
  ADD COLUMN IF NOT EXISTS day_plan JSONB NOT NULL DEFAULT '{}'::jsonb;
