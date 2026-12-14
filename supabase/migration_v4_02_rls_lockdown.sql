-- =====================================================================
-- MDJH v4.0 Step 2: 清除舊明文金鑰、建立 RLS 判定函式與全表強制上鎖
-- 文件編號：MDJH-SEC-DEV-v4.0 (Chapter 4.2)
-- 務必於新版前端、環境變數與 Netlify Functions 部署完成後再執行
-- =====================================================================

-- 1. 清除殘留在 athletes.telemetry 內的明文 Intervals.icu API Key 及舊教練／選手無頻率限制 RPC
UPDATE athletes
SET telemetry = telemetry - 'intervalsApiKey'
WHERE telemetry ? 'intervalsApiKey';

DELETE FROM app_config WHERE key = 'coach_auth';
DROP FUNCTION IF EXISTS verify_coach_login(TEXT, TEXT);
DROP FUNCTION IF EXISTS update_coach_password(TEXT, TEXT);
DROP FUNCTION IF EXISTS verify_athlete_pin(UUID, TEXT);
DROP FUNCTION IF EXISTS set_athlete_pin(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS coach_reset_athlete_pin(UUID);

-- 2. 供前端查詢目前教練自身權限（不含 password_hash）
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

-- 3. 未登入登入頁專用脫敏名單 RPC（僅回傳遮罩姓名與登入狀態，不含任何個資）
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

-- 4. RLS 判定輔助函式
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM coach_accounts
    WHERE auth_user_id = auth.uid() AND role = 'super_admin' AND is_active = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_active_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM coach_accounts
    WHERE auth_user_id = auth.uid() AND is_active = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_coach_not_physio()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM coach_accounts
    WHERE auth_user_id = auth.uid() AND is_active = TRUE AND role IN ('super_admin', 'coach')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION can_staff_access_group(p_group_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM coach_accounts
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND (
        role = 'super_admin'
        OR allowed_group_ids IS NULL
        OR p_group_id = ANY(allowed_group_ids)
      )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION can_staff_access_athlete(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM athletes a
    WHERE a.id = p_athlete_id AND can_staff_access_group(a.group_id)
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION staff_has_perm(p_perm TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM coach_accounts
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
      AND (
        role = 'super_admin'
        OR COALESCE((permissions ->> p_perm)::boolean, FALSE) = TRUE
      )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_self_athlete(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT (
    (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'athlete'
    AND (auth.jwt() -> 'app_metadata' ->> 'athlete_id')::uuid = p_athlete_id
    AND EXISTS (
      SELECT 1 FROM athletes a
      WHERE a.id = p_athlete_id AND a.account_status = 'active'
    )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_any_athlete()
RETURNS BOOLEAN AS $$
  SELECT (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'athlete';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION has_valid_consent(p_athlete_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM consent_logs
    WHERE athlete_id = p_athlete_id AND revoked_at IS NULL
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- 5. 撤銷 anon 對全部資料表之權限，賦予 authenticated 基礎權限（實際列存取全由 FORCE RLS 控制）
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION get_login_roster() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_my_coach_profile() TO authenticated;

-- 6. 清除可能殘留的舊寬鬆 Policy，並強制開啟全表 FORCE RLS
DO $$
DECLARE
  pol RECORD;
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'coach_accounts', 'consent_logs', 'athlete_claim_tokens', 'auth_rate_limits',
    'security_audit_logs', 'athletes', 'training_logs', 'weekly_plan_sheets',
    'weekly_plan_assignments', 'weekly_plans', 'assessment_logs', 'daily_redflag_logs',
    'session_completions', 'competition_results', 'sync_audit_logs', 'workouts',
    'training_groups', 'app_config', 'athlete_pins', 'athlete_secrets'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', pol.policyname, tbl);
      END LOOP;
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
    END IF;
  END LOOP;
END $$;

-- 7. 機密表不建任何前端策略（coach_accounts / athlete_pins / athlete_secrets / auth_rate_limits / athlete_claim_tokens）

-- 8. security_audit_logs（僅 mdjh 總管可查閱，不可刪改）
CREATE POLICY "audit_select_super" ON security_audit_logs FOR SELECT
  USING (is_super_admin());

-- 9. consent_logs（總管全權；有 can_manage_consent 之教練可登錄；選手與授權人員可查）
CREATE POLICY "consent_select" ON consent_logs FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));
CREATE POLICY "consent_insert" ON consent_logs FOR INSERT
  WITH CHECK (can_staff_access_athlete(athlete_id) AND staff_has_perm('can_manage_consent'));
CREATE POLICY "consent_update_super" ON consent_logs FOR UPDATE
  USING (is_super_admin()) WITH CHECK (is_super_admin());

-- 10. athletes
CREATE POLICY "athletes_select" ON athletes FOR SELECT
  USING (can_staff_access_group(group_id) OR is_self_athlete(id));
CREATE POLICY "athletes_insert" ON athletes FOR INSERT
  WITH CHECK (is_coach_not_physio() AND can_staff_access_group(group_id) AND staff_has_perm('can_edit_athletes'));
CREATE POLICY "athletes_update" ON athletes FOR UPDATE
  USING (is_coach_not_physio() AND can_staff_access_group(group_id) AND staff_has_perm('can_edit_athletes'))
  WITH CHECK (is_coach_not_physio() AND can_staff_access_group(group_id) AND staff_has_perm('can_edit_athletes'));
CREATE POLICY "athletes_delete_super" ON athletes FOR DELETE
  USING (is_super_admin());

-- 11. training_logs（防護員唯讀；教練讀寫授權組別；選手限已具同意書時讀寫自己）
CREATE POLICY "logs_select" ON training_logs FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));
CREATE POLICY "logs_insert" ON training_logs FOR INSERT
  WITH CHECK (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );
CREATE POLICY "logs_update" ON training_logs FOR UPDATE
  USING (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  )
  WITH CHECK (
    (is_coach_not_physio() AND can_staff_access_athlete(athlete_id))
    OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))
  );
CREATE POLICY "logs_delete" ON training_logs FOR DELETE
  USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));

-- 12. daily_redflag_logs（教練與防護員皆可讀寫授權組別；選手限已具同意書時讀寫自己）
DO $$
BEGIN
  IF to_regclass('public.daily_redflag_logs') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "redflag_select" ON daily_redflag_logs FOR SELECT USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));';
    EXECUTE 'CREATE POLICY "redflag_write" ON daily_redflag_logs FOR ALL USING (can_staff_access_athlete(athlete_id) OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))) WITH CHECK (can_staff_access_athlete(athlete_id) OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id)));';
  END IF;
END $$;

-- 13. assessment_logs / session_completions / competition_results / sync_audit_logs
DO $$
BEGIN
  IF to_regclass('public.assessment_logs') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "assess_select" ON assessment_logs FOR SELECT USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));';
    EXECUTE 'CREATE POLICY "assess_write" ON assessment_logs FOR ALL USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id)) WITH CHECK (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));';
  END IF;

  IF to_regclass('public.session_completions') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "completions_select" ON session_completions FOR SELECT USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));';
    EXECUTE 'CREATE POLICY "completions_write" ON session_completions FOR ALL USING ((is_coach_not_physio() AND can_staff_access_athlete(athlete_id)) OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id))) WITH CHECK ((is_coach_not_physio() AND can_staff_access_athlete(athlete_id)) OR (is_self_athlete(athlete_id) AND has_valid_consent(athlete_id)));';
  END IF;

  IF to_regclass('public.competition_results') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "comp_res_select" ON competition_results FOR SELECT USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));';
    EXECUTE 'CREATE POLICY "comp_res_write" ON competition_results FOR ALL USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id)) WITH CHECK (is_coach_not_physio() AND can_staff_access_athlete(athlete_id));';
  END IF;

  IF to_regclass('public.sync_audit_logs') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "sync_audit_select" ON sync_audit_logs FOR SELECT USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));';
  END IF;
END $$;

-- 14. 週課表本體與指派（選手僅讀指派給自己的週表）
CREATE POLICY "wps_staff_read" ON weekly_plan_sheets FOR SELECT
  USING (
    is_active_staff()
    OR EXISTS (
      SELECT 1 FROM weekly_plan_assignments wpa
      WHERE wpa.sheet_id = weekly_plan_sheets.id AND is_self_athlete(wpa.athlete_id)
    )
  );
CREATE POLICY "wps_coach_write" ON weekly_plan_sheets FOR ALL
  USING (is_coach_not_physio() AND staff_has_perm('can_edit_plans'))
  WITH CHECK (is_coach_not_physio() AND staff_has_perm('can_edit_plans'));

CREATE POLICY "wpa_read" ON weekly_plan_assignments FOR SELECT
  USING (can_staff_access_athlete(athlete_id) OR is_self_athlete(athlete_id));
CREATE POLICY "wpa_coach_write" ON weekly_plan_assignments FOR ALL
  USING (is_coach_not_physio() AND can_staff_access_athlete(athlete_id) AND staff_has_perm('can_edit_plans'))
  WITH CHECK (is_coach_not_physio() AND can_staff_access_athlete(athlete_id) AND staff_has_perm('can_edit_plans'));

DO $$
BEGIN
  IF to_regclass('public.weekly_plans') IS NOT NULL THEN
    EXECUTE 'CREATE POLICY "legacy_wp_read" ON weekly_plans FOR SELECT USING (is_active_staff() OR is_any_athlete());';
    EXECUTE 'CREATE POLICY "legacy_wp_write" ON weekly_plans FOR ALL USING (is_coach_not_physio() AND staff_has_perm(''can_edit_plans'')) WITH CHECK (is_coach_not_physio() AND staff_has_perm(''can_edit_plans''));';
  END IF;
END $$;

-- 15. 共用字典表（workouts / training_groups / app_config）
CREATE POLICY "workouts_read" ON workouts FOR SELECT
  USING (is_active_staff() OR is_any_athlete());
CREATE POLICY "workouts_write" ON workouts FOR ALL
  USING (is_coach_not_physio() AND staff_has_perm('can_edit_plans'))
  WITH CHECK (is_coach_not_physio() AND staff_has_perm('can_edit_plans'));

CREATE POLICY "groups_read" ON training_groups FOR SELECT
  USING (is_active_staff() OR is_any_athlete());
CREATE POLICY "groups_write" ON training_groups FOR ALL
  USING (is_super_admin()) WITH CHECK (is_super_admin());

CREATE POLICY "config_read" ON app_config FOR SELECT
  USING (is_active_staff() OR is_any_athlete());
CREATE POLICY "config_write" ON app_config FOR ALL
  USING (is_coach_not_physio() AND staff_has_perm('can_edit_config'))
  WITH CHECK (is_coach_not_physio() AND staff_has_perm('can_edit_config'));
