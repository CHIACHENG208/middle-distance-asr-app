# 測試資料庫（staging）

- Supabase 專案：`mdjh-staging`（`pfbkzxgzrtandykwqvdx`，東京，免費方案）
- 用途：試驗版與 Deploy Preview 使用，**不含任何真實學生資料**。
- 結構：2026-12-15 由正式資料庫的系統目錄（pg_catalog）直接匯出後套用，比對結果一致（25 表、45 政策、19 函式、74 限制、50 索引、資料表權限雜湊相同）。
- 唯一刻意差異：`set_athlete_garmin_key`／`clear_athlete_garmin_key` 只開放 service_role（正式庫目前 anon 也能呼叫，待修）。
- 示範資料：6 位虛構選手（測試甲～己）、約 6 週訓練紀錄、虛構家長同意。

## 檔案
- `01_tables.sql`：序列、資料表、限制、索引（與套用內容相同）。
- 函式、觸發器、RLS 與政策、權限：以下列查詢從正式庫重新匯出即可（`pg_get_functiondef`、`pg_get_triggerdef`、`pg_policies`、`information_schema.role_table_grants`）。

## 教練帳號（請自行建立，密碼不要給任何人）
在 Supabase 測試專案的 SQL Editor 執行（把「自己的密碼」換掉）：

```sql
insert into coach_accounts (username, display_name, password_hash, role, must_change_password)
values ('mdjh', '總管（測試）', extensions.crypt('自己的密碼', extensions.gen_salt('bf', 12)), 'super_admin', false);
```
