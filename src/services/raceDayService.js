import { isSupabaseConfigured, supabase } from './supabaseClient';

const MEETS_LS = 'mdjh_race_meets_v45';
const PLANS_LS = 'mdjh_race_plans_v45';
const WARMUP_TPL_LS = 'mdjh_athlete_warmup_tpl_v45';

const hasStorage = () => typeof localStorage !== 'undefined';

const readLs = (k, fallback = []) => {
  if (!hasStorage()) return fallback;
  try {
    return JSON.parse(localStorage.getItem(k) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
};

const writeLs = (k, v) => {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // 忽略隱私模式或配額上限
  }
};

export async function fetchRaceMeets() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('race_meets')
      .select('*')
      .order('start_date', { ascending: false });
    if (!error && Array.isArray(data)) {
      writeLs(MEETS_LS, data);
      return data;
    }
  }
  return readLs(MEETS_LS);
}

export async function saveRaceMeet(meet) {
  const payload = { ...meet, updated_at: new Date().toISOString() };
  writeLs(MEETS_LS, [payload, ...readLs(MEETS_LS).filter((m) => m.id !== payload.id)]);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('race_meets').upsert(payload, { onConflict: 'id' });
    if (error) {
      // 若正式庫尚未套用 migration_v6_2_race_day_plan.sql，安全退回不含 day_plan 的寫入
      if (String(error.message || '').includes('day_plan') && 'day_plan' in payload) {
        const { day_plan: _ignored, ...legacyPayload } = payload;
        const { error: retryErr } = await supabase
          .from('race_meets')
          .upsert(legacyPayload, { onConflict: 'id' });
        if (retryErr) throw retryErr;
        return payload;
      }
      throw error;
    }
  }
  return payload;
}

export async function deleteRaceMeet(meetId) {
  writeLs(MEETS_LS, readLs(MEETS_LS).filter((m) => m.id !== meetId));
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('race_meets').delete().eq('id', meetId);
    if (error) throw error;
  }
}

export async function fetchRacePlans(meetId) {
  if (!meetId) return [];
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('athlete_race_plans')
      .select('*')
      .eq('meet_id', meetId);
    if (!error && Array.isArray(data)) {
      writeLs(PLANS_LS, [...readLs(PLANS_LS).filter((p) => p.meet_id !== meetId), ...data]);
      return data;
    }
  }
  return readLs(PLANS_LS).filter((p) => p.meet_id === meetId);
}

export async function saveAthleteRacePlan(plan) {
  const id = plan.id || `${plan.meet_id}::${plan.entry_id}::${plan.athlete_id}`;
  const payload = { ...plan, id, updated_at: new Date().toISOString() };
  writeLs(PLANS_LS, [...readLs(PLANS_LS).filter((p) => p.id !== id), payload]);
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('athlete_race_plans')
      .upsert(payload, { onConflict: 'id' });
    if (error) throw error;
  }
  return payload;
}

/** 選手慣用熱身範本（存手機本機，隨時套用） */
export const loadWarmupTemplate = (athleteId) => readLs(`${WARMUP_TPL_LS}_${athleteId}`, []);
export const saveWarmupTemplate = (athleteId, items) => writeLs(`${WARMUP_TPL_LS}_${athleteId}`, items);
