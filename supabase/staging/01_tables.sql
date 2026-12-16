-- 測試資料庫（staging）結構：由正式資料庫目錄（catalog）匯出，2026-12-15
-- 第 1 部分：序列、資料表、限制、索引
CREATE SEQUENCE IF NOT EXISTS public.security_audit_logs_id_seq;

CREATE TABLE IF NOT EXISTS public.app_config (
  key text NOT NULL,
  value jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.assessment_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  assessed_at timestamp with time zone DEFAULT now() NOT NULL,
  test_type text NOT NULL,
  equipment_meta jsonb DEFAULT '{}'::jsonb NOT NULL,
  raw_payload jsonb DEFAULT '{}'::jsonb NOT NULL,
  computed_metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
  is_valid boolean DEFAULT true,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.athlete_claim_tokens (
  athlete_id uuid NOT NULL,
  token_hash text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.athlete_gear (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid NOT NULL,
  kind text DEFAULT 'road'::text NOT NULL,
  name text NOT NULL,
  max_km numeric(6,1) DEFAULT 800 NOT NULL,
  retired boolean DEFAULT false NOT NULL,
  created_by text DEFAULT 'athlete'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.athlete_pain_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid NOT NULL,
  log_date date DEFAULT CURRENT_DATE NOT NULL,
  site_code text DEFAULT 'custom'::text NOT NULL,
  site_label text NOT NULL,
  side text DEFAULT 'unknown'::text NOT NULL,
  pain_types text[] DEFAULT '{}'::text[] NOT NULL,
  nrs smallint NOT NULL,
  timing text DEFAULT 'during'::text NOT NULL,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.athlete_pins (
  athlete_id uuid NOT NULL,
  pin_hash text NOT NULL,
  updated_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.athlete_race_plans (
  id text NOT NULL,
  meet_id text NOT NULL,
  entry_id text NOT NULL,
  athlete_id uuid NOT NULL,
  custom_race_time text,
  custom_checkin_time text,
  warmup_items jsonb DEFAULT '[]'::jsonb NOT NULL,
  athlete_note text DEFAULT ''::text NOT NULL,
  coach_note text DEFAULT ''::text NOT NULL,
  status text DEFAULT 'planned'::text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.athlete_secrets (
  athlete_id uuid NOT NULL,
  intervals_api_key text DEFAULT ''::text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  cipher_text text,
  iv_b64 text,
  auth_tag_b64 text,
  key_version integer DEFAULT 1 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.athletes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  grade text DEFAULT '國二'::text,
  sex text DEFAULT 'male'::text,
  age integer DEFAULT 14,
  main_event text DEFAULT '1500m'::text,
  mas_method text DEFAULT '3000m'::text,
  mas_value numeric(7,2),
  mss_method text DEFAULT '30m_fly'::text,
  mss_value numeric(5,2),
  mss_status text DEFAULT 'estimated'::text,
  pb_800m text DEFAULT '-'::text,
  pb_1500m text DEFAULT '-'::text,
  pb_3000m text DEFAULT '-'::text,
  pb_2000msc text DEFAULT '-'::text,
  target_800_sec numeric(6,2),
  target_1500_sec numeric(6,2),
  vdot_ref numeric(4,1),
  intervals_athlete_id text,
  telemetry jsonb DEFAULT '{}'::jsonb,
  notes text DEFAULT ''::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  group_id text DEFAULT 'distance'::text,
  specialty_metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
  deleted_at timestamp with time zone,
  has_garmin_key boolean DEFAULT false,
  has_pin boolean DEFAULT false,
  auth_user_id uuid,
  account_status text DEFAULT 'active'::text NOT NULL,
  wearable_sync_enabled boolean DEFAULT false NOT NULL
);
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  bucket_key text NOT NULL,
  fail_count integer DEFAULT 0 NOT NULL,
  locked_until timestamp with time zone,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.coach_accounts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  username text NOT NULL,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  auth_user_id uuid,
  role text NOT NULL,
  allowed_group_ids text[],
  permissions jsonb DEFAULT '{"can_edit_plans": true, "can_edit_config": false, "can_export_data": false, "can_edit_athletes": true, "can_manage_consent": false}'::jsonb NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  must_change_password boolean DEFAULT true NOT NULL,
  last_login_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  role_template_id uuid
);
CREATE TABLE IF NOT EXISTS public.competition_results (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  meet_name text NOT NULL,
  meet_date date NOT NULL,
  event text NOT NULL,
  mark_raw text NOT NULL,
  mark_value numeric(8,2),
  wind numeric(4,1),
  place text DEFAULT ''::text,
  round text DEFAULT '決賽'::text,
  notes text DEFAULT ''::text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.consent_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid NOT NULL,
  policy_version text NOT NULL,
  consent_channel text NOT NULL,
  guardian_name text NOT NULL,
  guardian_relation text DEFAULT '法定代理人'::text NOT NULL,
  allow_wearable_sync boolean DEFAULT false NOT NULL,
  post_graduation_action text DEFAULT 'anonymize'::text NOT NULL,
  paper_ref_no text,
  verified_by uuid,
  consented_at timestamp with time zone DEFAULT now() NOT NULL,
  revoked_at timestamp with time zone
);
CREATE TABLE IF NOT EXISTS public.daily_redflag_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  log_date date DEFAULT CURRENT_DATE NOT NULL,
  hooper_raw jsonb DEFAULT '{}'::jsonb NOT NULL,
  hooper_total integer,
  redflags jsonb DEFAULT '{}'::jsonb NOT NULL,
  triage_level text DEFAULT 'green'::text,
  override_action text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.race_meets (
  id text NOT NULL,
  name text NOT NULL,
  start_date date,
  end_date date,
  status text DEFAULT 'published'::text NOT NULL,
  default_checkin_mins jsonb DEFAULT '{"field": 45, "relay": 30, "track": 25, "combined": 35}'::jsonb NOT NULL,
  assemblies jsonb DEFAULT '[]'::jsonb NOT NULL,
  entries jsonb DEFAULT '[]'::jsonb NOT NULL,
  notices jsonb DEFAULT '[]'::jsonb NOT NULL,
  updated_by text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id bigint DEFAULT nextval('security_audit_logs_id_seq'::regclass) NOT NULL,
  occurred_at timestamp with time zone DEFAULT (now() AT TIME ZONE 'UTC'::text) NOT NULL,
  event_type text NOT NULL,
  actor_user_id uuid,
  actor_role text NOT NULL,
  actor_label text,
  target_athlete_id uuid,
  source_ip_hash text,
  user_agent text,
  detail jsonb DEFAULT '{}'::jsonb NOT NULL
);
ALTER SEQUENCE public.security_audit_logs_id_seq OWNED BY public.security_audit_logs.id;
CREATE TABLE IF NOT EXISTS public.session_completions (
  athlete_id uuid NOT NULL,
  week_start date NOT NULL,
  day_key text NOT NULL,
  session_id text NOT NULL,
  completed boolean DEFAULT true NOT NULL,
  completed_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.staff_role_templates (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  base_role text NOT NULL,
  permissions jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.sync_audit_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  synced_at timestamp with time zone DEFAULT now(),
  date_range text,
  imported_count integer DEFAULT 0,
  updated_count integer DEFAULT 0,
  skipped_count integer DEFAULT 0,
  warning_count integer DEFAULT 0,
  items jsonb DEFAULT '[]'::jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS public.training_groups (
  id text NOT NULL,
  name text NOT NULL,
  short_name text NOT NULL,
  color text DEFAULT 'blue'::text,
  default_events text[] DEFAULT '{}'::text[],
  primary_metrics text[] DEFAULT '{}'::text[],
  sort_order integer DEFAULT 1,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.training_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  log_date date DEFAULT CURRENT_DATE NOT NULL,
  source text DEFAULT 'Manual'::text,
  external_id text,
  title text DEFAULT '一般訓練'::text,
  distance_km numeric(5,2),
  duration_min numeric(5,1),
  avg_hr integer,
  cr10 integer,
  doms integer,
  shoe_name text,
  hrv_ms integer,
  sleep_hours numeric(3,1),
  trimp numeric(6,1),
  ctl numeric(5,1),
  atl numeric(5,1),
  tsb numeric(5,1),
  acwr numeric(4,2),
  created_at timestamp with time zone DEFAULT now(),
  activity_type text DEFAULT 'Run'::text,
  max_hr integer,
  cadence_spm integer,
  power_w integer,
  rhr_bpm integer,
  srpe_load numeric(6,1),
  effective_load numeric(6,1),
  load_source text DEFAULT 'HR'::text,
  hooper_sleep smallint,
  hooper_fatigue smallint,
  hooper_stress smallint,
  plyo_pvl numeric(6,1),
  sprint_hssd_90 numeric(6,1),
  sprint_sel numeric(6,1),
  deleted_at timestamp with time zone,
  session_result jsonb
);
CREATE TABLE IF NOT EXISTS public.weekly_plan_assignments (
  athlete_id uuid NOT NULL,
  week_start date NOT NULL,
  sheet_id uuid,
  assigned_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.weekly_plan_sheets (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  week_start date NOT NULL,
  title text NOT NULL,
  group_id text,
  target_phase text DEFAULT 'SPP'::text,
  phase_note text DEFAULT ''::text,
  payload jsonb NOT NULL,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.weekly_plans (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  athlete_id uuid,
  workout_id text,
  plan_date date NOT NULL,
  status_mode text DEFAULT 'normal'::text,
  coach_note text DEFAULT ''::text,
  completed boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.workouts (
  id text NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  goal text NOT NULL,
  phases jsonb DEFAULT '[]'::jsonb,
  is_extended boolean DEFAULT false,
  payload jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now(),
  group_ids text[] DEFAULT ARRAY['distance'::text],
  deleted_at timestamp with time zone
);

ALTER TABLE app_config ADD CONSTRAINT app_config_pkey PRIMARY KEY (key);
ALTER TABLE assessment_logs ADD CONSTRAINT assessment_logs_pkey PRIMARY KEY (id);
ALTER TABLE athlete_claim_tokens ADD CONSTRAINT athlete_claim_tokens_pkey PRIMARY KEY (athlete_id);
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_pkey PRIMARY KEY (id);
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_pkey PRIMARY KEY (id);
ALTER TABLE athlete_pins ADD CONSTRAINT athlete_pins_pkey PRIMARY KEY (athlete_id);
ALTER TABLE athlete_race_plans ADD CONSTRAINT athlete_race_plans_meet_id_entry_id_athlete_id_key UNIQUE (meet_id, entry_id, athlete_id);
ALTER TABLE athlete_race_plans ADD CONSTRAINT athlete_race_plans_pkey PRIMARY KEY (id);
ALTER TABLE athlete_secrets ADD CONSTRAINT athlete_secrets_pkey PRIMARY KEY (athlete_id);
ALTER TABLE athletes ADD CONSTRAINT athletes_auth_user_id_key UNIQUE (auth_user_id);
ALTER TABLE athletes ADD CONSTRAINT athletes_pkey PRIMARY KEY (id);
ALTER TABLE auth_rate_limits ADD CONSTRAINT auth_rate_limits_pkey PRIMARY KEY (bucket_key);
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_auth_user_id_key UNIQUE (auth_user_id);
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_pkey PRIMARY KEY (id);
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_username_key UNIQUE (username);
ALTER TABLE competition_results ADD CONSTRAINT competition_results_pkey PRIMARY KEY (id);
ALTER TABLE consent_logs ADD CONSTRAINT consent_logs_pkey PRIMARY KEY (id);
ALTER TABLE daily_redflag_logs ADD CONSTRAINT daily_redflag_logs_athlete_id_log_date_key UNIQUE (athlete_id, log_date);
ALTER TABLE daily_redflag_logs ADD CONSTRAINT daily_redflag_logs_pkey PRIMARY KEY (id);
ALTER TABLE race_meets ADD CONSTRAINT race_meets_pkey PRIMARY KEY (id);
ALTER TABLE security_audit_logs ADD CONSTRAINT security_audit_logs_pkey PRIMARY KEY (id);
ALTER TABLE session_completions ADD CONSTRAINT session_completions_pkey PRIMARY KEY (athlete_id, week_start, day_key, session_id);
ALTER TABLE staff_role_templates ADD CONSTRAINT staff_role_templates_pkey PRIMARY KEY (id);
ALTER TABLE sync_audit_logs ADD CONSTRAINT sync_audit_logs_pkey PRIMARY KEY (id);
ALTER TABLE training_groups ADD CONSTRAINT training_groups_pkey PRIMARY KEY (id);
ALTER TABLE training_logs ADD CONSTRAINT training_logs_external_id_key UNIQUE (external_id);
ALTER TABLE training_logs ADD CONSTRAINT training_logs_pkey PRIMARY KEY (id);
ALTER TABLE weekly_plan_assignments ADD CONSTRAINT weekly_plan_assignments_pkey PRIMARY KEY (athlete_id, week_start);
ALTER TABLE weekly_plan_sheets ADD CONSTRAINT weekly_plan_sheets_pkey PRIMARY KEY (id);
ALTER TABLE weekly_plans ADD CONSTRAINT weekly_plans_pkey PRIMARY KEY (id);
ALTER TABLE workouts ADD CONSTRAINT workouts_pkey PRIMARY KEY (id);
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_created_by_check CHECK ((created_by = ANY (ARRAY['athlete'::text, 'coach'::text])));
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_kind_check CHECK ((kind = ANY (ARRAY['road'::text, 'trail'::text, 'spike'::text, 'other'::text])));
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_max_km_check CHECK (((max_km >= (100)::numeric) AND (max_km <= (2000)::numeric)));
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 60)));
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_nrs_check CHECK (((nrs >= 0) AND (nrs <= 10)));
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_side_check CHECK ((side = ANY (ARRAY['left'::text, 'right'::text, 'both'::text, 'unknown'::text])));
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_site_label_check CHECK (((char_length(site_label) >= 1) AND (char_length(site_label) <= 40)));
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_timing_check CHECK ((timing = ANY (ARRAY['during'::text, 'after'::text, 'morning'::text, 'night'::text, 'rest'::text])));
ALTER TABLE athletes ADD CONSTRAINT athletes_account_status_check CHECK ((account_status = ANY (ARRAY['active'::text, 'graduated'::text, 'anonymized'::text])));
ALTER TABLE athletes ADD CONSTRAINT athletes_sex_check CHECK ((sex = ANY (ARRAY['male'::text, 'female'::text])));
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_role_check CHECK ((role = ANY (ARRAY['super_admin'::text, 'coach'::text, 'physio'::text])));
ALTER TABLE consent_logs ADD CONSTRAINT consent_logs_consent_channel_check CHECK ((consent_channel = ANY (ARRAY['paper_verified_by_coach'::text, 'guardian_online'::text])));
ALTER TABLE consent_logs ADD CONSTRAINT consent_logs_post_graduation_action_check CHECK ((post_graduation_action = ANY (ARRAY['anonymize'::text, 'hard_delete'::text])));
ALTER TABLE daily_redflag_logs ADD CONSTRAINT daily_redflag_logs_triage_level_check CHECK ((triage_level = ANY (ARRAY['green'::text, 'yellow'::text, 'red'::text])));
ALTER TABLE staff_role_templates ADD CONSTRAINT staff_role_templates_base_role_check CHECK ((base_role = ANY (ARRAY['coach'::text, 'physio'::text])));
ALTER TABLE staff_role_templates ADD CONSTRAINT staff_role_templates_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 20)));
ALTER TABLE training_logs ADD CONSTRAINT training_logs_cr10_check CHECK (((cr10 >= 0) AND (cr10 <= 10)));
ALTER TABLE training_logs ADD CONSTRAINT training_logs_doms_check CHECK (((doms >= 1) AND (doms <= 5)));
ALTER TABLE assessment_logs ADD CONSTRAINT assessment_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_claim_tokens ADD CONSTRAINT athlete_claim_tokens_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_claim_tokens ADD CONSTRAINT athlete_claim_tokens_created_by_fkey FOREIGN KEY (created_by) REFERENCES coach_accounts(id);
ALTER TABLE athlete_gear ADD CONSTRAINT athlete_gear_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_pain_logs ADD CONSTRAINT athlete_pain_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_pins ADD CONSTRAINT athlete_pins_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_race_plans ADD CONSTRAINT athlete_race_plans_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athlete_race_plans ADD CONSTRAINT athlete_race_plans_meet_id_fkey FOREIGN KEY (meet_id) REFERENCES race_meets(id) ON DELETE CASCADE;
ALTER TABLE athlete_secrets ADD CONSTRAINT athlete_secrets_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE athletes ADD CONSTRAINT athletes_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_created_by_fkey FOREIGN KEY (created_by) REFERENCES coach_accounts(id);
ALTER TABLE coach_accounts ADD CONSTRAINT coach_accounts_role_template_id_fkey FOREIGN KEY (role_template_id) REFERENCES staff_role_templates(id) ON DELETE SET NULL;
ALTER TABLE competition_results ADD CONSTRAINT competition_results_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE consent_logs ADD CONSTRAINT consent_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE consent_logs ADD CONSTRAINT consent_logs_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES coach_accounts(id);
ALTER TABLE daily_redflag_logs ADD CONSTRAINT daily_redflag_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE session_completions ADD CONSTRAINT session_completions_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE sync_audit_logs ADD CONSTRAINT sync_audit_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE training_logs ADD CONSTRAINT training_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE weekly_plan_assignments ADD CONSTRAINT weekly_plan_assignments_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE weekly_plan_assignments ADD CONSTRAINT weekly_plan_assignments_sheet_id_fkey FOREIGN KEY (sheet_id) REFERENCES weekly_plan_sheets(id) ON DELETE CASCADE;
ALTER TABLE weekly_plan_sheets ADD CONSTRAINT weekly_plan_sheets_group_id_fkey FOREIGN KEY (group_id) REFERENCES training_groups(id) ON DELETE SET NULL;
ALTER TABLE weekly_plans ADD CONSTRAINT weekly_plans_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE CASCADE;
ALTER TABLE weekly_plans ADD CONSTRAINT weekly_plans_workout_id_fkey FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE SET NULL;

CREATE INDEX idx_assessment_athlete_date ON public.assessment_logs USING btree (athlete_id, assessed_at DESC) WHERE (deleted_at IS NULL);
CREATE INDEX idx_athlete_pain_logs_athlete_date ON public.athlete_pain_logs USING btree (athlete_id, log_date);
CREATE INDEX idx_athletes_active ON public.athletes USING btree (deleted_at) WHERE (deleted_at IS NULL);
CREATE INDEX idx_comp_results_athlete ON public.competition_results USING btree (athlete_id, meet_date DESC) WHERE (deleted_at IS NULL);
CREATE INDEX idx_consent_ath_active ON public.consent_logs USING btree (athlete_id, consented_at DESC) WHERE (revoked_at IS NULL);
CREATE INDEX idx_logs_active ON public.training_logs USING btree (athlete_id, log_date DESC) WHERE (deleted_at IS NULL);
CREATE INDEX idx_race_plans_athlete ON public.athlete_race_plans USING btree (athlete_id);
CREATE INDEX idx_race_plans_meet ON public.athlete_race_plans USING btree (meet_id);
CREATE INDEX idx_sec_audit_target ON public.security_audit_logs USING btree (target_athlete_id, occurred_at DESC);
CREATE INDEX idx_sec_audit_time ON public.security_audit_logs USING btree (occurred_at DESC);
CREATE INDEX idx_session_completions_week ON public.session_completions USING btree (week_start, athlete_id);
CREATE INDEX idx_training_logs_athlete_date ON public.training_logs USING btree (athlete_id, log_date DESC);
CREATE INDEX idx_weekly_plans_athlete_date ON public.weekly_plans USING btree (athlete_id, plan_date);
CREATE INDEX idx_workouts_active ON public.workouts USING btree (deleted_at) WHERE (deleted_at IS NULL);
CREATE INDEX idx_wpa_sheet_id ON public.weekly_plan_assignments USING btree (sheet_id);
CREATE INDEX idx_wps_week_start ON public.weekly_plan_sheets USING btree (week_start);
CREATE UNIQUE INDEX uq_athlete_gear_name ON public.athlete_gear USING btree (athlete_id, lower(btrim(name)));
CREATE UNIQUE INDEX uq_coach_username_lower ON public.coach_accounts USING btree (lower(username));
CREATE UNIQUE INDEX uq_staff_role_templates_name ON public.staff_role_templates USING btree (lower(btrim(name)));
