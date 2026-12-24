/**
 * Supabase Schema 健康度即時探測服務 (P1-6)
 * 非破壞式檢查 v2.1 / v3.0 所需資料表、欄位與安全 RPC 是否皆已於雲端就緒
 */
import { isSchemaMissingError, isSupabaseConfigured, supabase } from './supabaseClient';

const PROBES = [
  {
    id: 'training_groups',
    label: '訓練分組',
    sqlHint: 'migration_v2.1.sql / migration_v3_all_in_one.sql',
    run: () => supabase.from('training_groups').select('id').limit(1),
  },
  {
    id: 'weekly_plan_sheets',
    label: '多選週課表 (weekly_plan_sheets)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('weekly_plan_sheets').select('id').limit(1),
  },
  {
    id: 'athlete_pins',
    label: '選手 4 碼 PIN (athletes.has_pin)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('athletes').select('has_pin').limit(1),
  },
  {
    id: 'hooper_cols',
    label: '無錶 Hooper / sRPE 欄位',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('training_logs').select('srpe_load, hooper_sleep, plyo_pvl').limit(1),
  },
  {
    id: 'soft_delete',
    label: '垃圾桶軟刪除 (deleted_at)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('athletes').select('deleted_at').limit(1),
  },
  {
    id: 'session_completions',
    label: '完訓點名雲端表 (session_completions)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('session_completions').select('athlete_id').limit(1),
  },
  {
    id: 'assessment_logs',
    label: '測驗日紀錄表 (assessment_logs)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('assessment_logs').select('id').limit(1),
  },
  {
    id: 'daily_redflag_logs',
    label: '五大紅旗篩檢表 (daily_redflag_logs)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('daily_redflag_logs').select('id').limit(1),
  },
  {
    id: 'athlete_secrets_flag',
    label: 'Garmin 金鑰隔離旗標 (has_garmin_key)',
    sqlHint: 'migration_v3_all_in_one.sql',
    run: () => supabase.from('athletes').select('has_garmin_key').limit(1),
  },
  {
    id: 'v4_consent_logs',
    label: 'v4.0 法定代理人同意書表 (consent_logs)',
    sqlHint: 'migration_v4_01_security_core.sql',
    run: () => supabase.from('consent_logs').select('id').limit(1),
  },
  {
    id: 'v68_checkin_tracking',
    label: 'v6.8 回報追蹤 (athlete_checkins)',
    sqlHint: 'migration_v6_8_checkin_tracking.sql',
    run: () => supabase.from('athlete_checkins').select('log_date').limit(1),
  },
  {
    id: 'v4_login_roster_rpc',
    label: 'v4.0 脫敏登入名單 RPC (get_login_roster)',
    sqlHint: 'migration_v4_01_security_core.sql',
    run: () => supabase.rpc('get_login_roster'),
  },
  {
    id: 'v6_2_race_day_plan',
    label: '多天比賽安排、選手自己填成績',
    sqlHint: 'migration_v6_2_race_day_plan.sql',
    run: () => supabase.from('race_meets').select('day_plan').limit(1),
  },
];

export async function runSchemaHealthCheck() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      connected: false,
      readyCount: 0,
      totalCount: PROBES.length,
      items: PROBES.map((p) => ({ id: p.id, label: p.label, sqlHint: p.sqlHint, ready: false, note: '未設定 Supabase' })),
    };
  }

  const results = await Promise.all(
    PROBES.map(async (p) => {
      try {
        const { error } = await p.run();
        if (!error) return { id: p.id, label: p.label, sqlHint: p.sqlHint, ready: true, note: '已就緒' };
        if (isSchemaMissingError(error)) {
          return { id: p.id, label: p.label, sqlHint: p.sqlHint, ready: false, note: '待執行 SQL' };
        }
        return { id: p.id, label: p.label, sqlHint: p.sqlHint, ready: false, note: error.message || '權限受限' };
      } catch (err) {
        return { id: p.id, label: p.label, sqlHint: p.sqlHint, ready: false, note: err?.message || '查詢失敗' };
      }
    })
  );

  const readyCount = results.filter((r) => r.ready).length;
  return {
    connected: true,
    readyCount,
    totalCount: results.length,
    items: results,
  };
}
