-- =====================================================================
-- MDJH v4.0 Step 1: 帳號權限表、法規同意表、防暴破、稽核日誌與加密欄位
-- 文件編號：MDJH-SEC-DEV-v4.0 (Chapter 4.1)
-- 可在前端切換前先行執行（完全冪等，不中斷舊版讀寫）
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. 教練與防護員帳號表（由 mdjh 總管，支援分組與細項權限）
CREATE TABLE IF NOT EXISTS coach_accounts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'coach', 'physio')),
  allowed_group_ids TEXT[] DEFAULT NULL,        -- NULL 表示全隊；例 ARRAY['jumps','sprint']
  permissions JSONB NOT NULL DEFAULT '{
    "can_edit_athletes": true,
    "can_edit_plans": true,
    "can_manage_consent": false,
    "can_edit_config": false,
    "can_export_data": false
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_by UUID REFERENCES coach_accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_coach_username_lower
  ON coach_accounts (lower(username));

-- 建立預設總管帳號 mdjh（首次登入強制改為至少 10 碼非預設密碼）
INSERT INTO coach_accounts (
  username, display_name, password_hash, role, allowed_group_ids, permissions, must_change_password
)
VALUES (
  'mdjh',
  '明德總管',
  crypt('mdjh', gen_salt('bf', 12)),
  'super_admin',
  NULL,
  '{"can_edit_athletes": true, "can_edit_plans": true, "can_manage_consent": true, "can_edit_config": true, "can_export_data": true}'::jsonb,
  TRUE
)
ON CONFLICT (username) DO NOTHING;

-- 2. 法定代理人同意留存表
CREATE TABLE IF NOT EXISTS consent_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  policy_version TEXT NOT NULL,
  consent_channel TEXT NOT NULL
    CHECK (consent_channel IN ('paper_verified_by_coach', 'guardian_online')),
  guardian_name TEXT NOT NULL,
  guardian_relation TEXT NOT NULL DEFAULT '法定代理人',
  allow_wearable_sync BOOLEAN NOT NULL DEFAULT FALSE,
  post_graduation_action TEXT NOT NULL DEFAULT 'anonymize'
    CHECK (post_graduation_action IN ('anonymize', 'hard_delete')),
  paper_ref_no TEXT,
  verified_by UUID REFERENCES coach_accounts(id),
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_consent_ath_active
  ON consent_logs (athlete_id, consented_at DESC) WHERE revoked_at IS NULL;

-- 3. 選手首次認領一次性開通碼（24 小時有效）
CREATE TABLE IF NOT EXISTS athlete_claim_tokens (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES coach_accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. 登入與 PIN 嘗試頻率限制表（僅 service_role 存取）
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  fail_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. 資安稽核日誌表（Append-Only，禁止修改與刪除）
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  event_type TEXT NOT NULL,
  actor_user_id UUID,
  actor_role TEXT NOT NULL,
  actor_label TEXT,
  target_athlete_id UUID,
  source_ip_hash TEXT,
  user_agent TEXT,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_sec_audit_time ON security_audit_logs (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_sec_audit_target ON security_audit_logs (target_athlete_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_logs is append-only; UPDATE and DELETE are prohibited.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_no_mutate ON security_audit_logs;
CREATE TRIGGER trg_audit_no_mutate
  BEFORE UPDATE OR DELETE ON security_audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

-- 6. 擴充 athletes 狀態欄與 auth_user_id
ALTER TABLE athletes
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'graduated', 'anonymized')),
  ADD COLUMN IF NOT EXISTS wearable_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- 7. 擴充 athlete_secrets 支援 AES-256-GCM 密文（解除舊版明文欄 NOT NULL 限制以便清空明文）
CREATE TABLE IF NOT EXISTS athlete_secrets (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  intervals_api_key TEXT,
  cipher_text TEXT,
  iv_b64 TEXT,
  auth_tag_b64 TEXT,
  key_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE athlete_secrets
  ADD COLUMN IF NOT EXISTS cipher_text TEXT,
  ADD COLUMN IF NOT EXISTS iv_b64 TEXT,
  ADD COLUMN IF NOT EXISTS auth_tag_b64 TEXT,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'athlete_secrets'
      AND column_name = 'intervals_api_key'
  ) THEN
    ALTER TABLE public.athlete_secrets ALTER COLUMN intervals_api_key DROP NOT NULL;
  END IF;
END $$;

-- 8. 確保 athlete_pins 存在
CREATE TABLE IF NOT EXISTS athlete_pins (
  athlete_id UUID PRIMARY KEY REFERENCES athletes(id) ON DELETE CASCADE,
  pin_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. 內部驗證輔助 RPC（僅限 service_role 呼叫）
CREATE OR REPLACE FUNCTION internal_verify_coach_password(p_username TEXT, p_password TEXT)
RETURNS TABLE (
  id UUID,
  username TEXT,
  display_name TEXT,
  role TEXT,
  auth_user_id UUID,
  allowed_group_ids TEXT[],
  permissions JSONB,
  is_active BOOLEAN,
  must_change_password BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT c.id, c.username, c.display_name, c.role, c.auth_user_id,
         c.allowed_group_ids, c.permissions, c.is_active, c.must_change_password
  FROM coach_accounts c
  WHERE lower(c.username) = lower(trim(p_username))
    AND c.password_hash = crypt(p_password, c.password_hash);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION internal_hash_secret(p_plain TEXT)
RETURNS TEXT AS $$
  SELECT crypt(p_plain, gen_salt('bf', 12));
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION internal_verify_athlete_pin(p_athlete_id UUID, p_pin TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM athlete_pins
    WHERE athlete_id = p_athlete_id
      AND pin_hash = crypt(p_pin, pin_hash)
  );
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION internal_verify_coach_password(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION internal_hash_secret(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION internal_verify_athlete_pin(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION internal_verify_coach_password(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION internal_hash_secret(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION internal_verify_athlete_pin(UUID, TEXT) TO service_role;

-- 10. 預先建立脫敏登入名單與教練自身 Profile RPC
CREATE OR REPLACE FUNCTION get_my_coach_profile()
RETURNS TABLE (
  id UUID,
  username TEXT,
  display_name TEXT,
  role TEXT,
  allowed_group_ids TEXT[],
  permissions JSONB,
  must_change_password BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT c.id, c.username, c.display_name, c.role,
         c.allowed_group_ids, c.permissions, c.must_change_password
  FROM coach_accounts c
  WHERE c.auth_user_id = auth.uid() AND c.is_active = TRUE;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION get_login_roster()
RETURNS TABLE (
  id UUID,
  masked_name TEXT,
  group_id TEXT,
  has_pin BOOLEAN,
  has_consent BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    CASE
      WHEN char_length(a.name) >= 3 THEN left(a.name, 1) || '○' || right(a.name, 1)
      WHEN char_length(a.name) = 2 THEN left(a.name, 1) || '○'
      ELSE '選手'
    END AS masked_name,
    a.group_id,
    EXISTS (SELECT 1 FROM athlete_pins p WHERE p.athlete_id = a.id) AS has_pin,
    EXISTS (SELECT 1 FROM consent_logs c WHERE c.athlete_id = a.id AND c.revoked_at IS NULL) AS has_consent
  FROM athletes a
  WHERE a.account_status = 'active'
    AND a.deleted_at IS NULL
  ORDER BY a.group_id, a.id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION get_login_roster() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_my_coach_profile() TO authenticated;
