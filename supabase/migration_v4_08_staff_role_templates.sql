-- ============================================================
-- v4.1 系統設定第 2 輪｜自訂人員角色
-- 冪等寫法：可重複執行；不改動既有帳號的角色與權限。
-- 設計：自訂角色 = 名稱 + 資料層級（同教練／同防護員）+ 功能權限。
--       資料庫安全規則仍依 coach_accounts.role（coach／physio）判斷，所以 RLS 不用改；
--       指派自訂角色時，帳號的 role 會設為該角色的資料層級。
--       寫入只透過 manage-coaches 函式（service role，且限總管）。
-- ============================================================

CREATE TABLE IF NOT EXISTS staff_role_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 20),
  base_role TEXT NOT NULL CHECK (base_role IN ('coach', 'physio')),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_role_templates_name
  ON staff_role_templates (lower(btrim(name)));

ALTER TABLE coach_accounts
  ADD COLUMN IF NOT EXISTS role_template_id UUID REFERENCES staff_role_templates(id) ON DELETE SET NULL;

ALTER TABLE staff_role_templates ENABLE ROW LEVEL SECURITY;

-- 在職的教練／防護員可以讀取角色名稱；新增、修改、刪除只能透過總管專用函式
DROP POLICY IF EXISTS "role_tpl_select" ON staff_role_templates;
CREATE POLICY "role_tpl_select" ON staff_role_templates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM coach_accounts
      WHERE auth_user_id = auth.uid() AND is_active = TRUE
    )
  );

REVOKE ALL ON staff_role_templates FROM anon;
REVOKE INSERT, UPDATE, DELETE ON staff_role_templates FROM authenticated;
GRANT SELECT ON staff_role_templates TO authenticated;
