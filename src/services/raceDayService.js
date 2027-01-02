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

/** 資料庫還沒加 day_plan 欄位時，每人安排只存在這台裝置；重新讀取雲端時要補回來，不能被蓋掉 */
export const keepLocalDayPlan = (rows, local) => rows.map((row) => {
  if ('day_plan' in row) return row;
  const mine = local.find((m) => m.id === row.id)?.day_plan;
  return mine ? { ...row, day_plan: mine, dayPlanLocalOnly: true } : row;
});

export async function fetchRaceMeets() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('race_meets')
      .select('*')
      .order('start_date', { ascending: false });
    if (!error && Array.isArray(data)) {
      const local = readLs(MEETS_LS);
      // 上次沒傳出去的修改不能被雲端的洗掉；useMeetStore 會接著補傳，別人改過會先問
      const waiting = local.filter((m) => m.unsynced);
      const rows = [...waiting, ...keepLocalDayPlan(data, local).filter((m) => !waiting.some((w) => w.id === m.id))];
      writeLs(MEETS_LS, rows);
      return rows;
    }
  }
  return readLs(MEETS_LS);
}

/** 別的裝置在這段時間改過同一場比賽 */
export class MeetConflictError extends Error {
  constructor(latest) {
    super('這場比賽剛在別的裝置改過');
    this.name = 'MeetConflictError';
    this.latest = latest;
  }
}

const cleanDates = (meet) => ({ ...meet, start_date: meet.start_date || null, end_date: meet.end_date || meet.start_date || null });

/**
 * 存一場比賽。
 * @param {object} meet
 * @param {{ base?: string }} options base＝上次讀到的 updated_at；雲端版本不同就丟 MeetConflictError，不會默默蓋掉別人的修改
 */
export async function saveRaceMeet(meet, { base = '' } = {}) {
  const { dayPlanLocalOnly: _flag, unsynced: _unsynced, ...rest } = meet;
  const payload = { ...cleanDates(rest), updated_at: new Date().toISOString() };
  const remember = (row) => {
    writeLs(MEETS_LS, [row, ...readLs(MEETS_LS).filter((m) => m.id !== row.id)]);
    return row;
  };
  // 先留一份在這台裝置，雲端失敗也不會不見
  if (!isSupabaseConfigured || !supabase) return remember(payload);
  remember({ ...payload, updated_at: meet.updated_at || payload.updated_at, unsynced: { base } }); // 存好了才拿掉

  const write = async (row) => {
    if (!base) return supabase.from('race_meets').upsert(row, { onConflict: 'id' }).select('updated_at');
    return supabase.from('race_meets').update(row).eq('id', row.id).eq('updated_at', base).select('updated_at');
  };
  let localOnly = false;
  let { data, error } = await write(payload);
  if (error && 'day_plan' in payload && String(error.message || '').includes('day_plan')) {
    // 資料庫還沒跑 migration_v6_2：其他欄位照存，每人安排留在這台裝置，並讓畫面明講
    const { day_plan: _dayPlan, ...withoutPlan } = payload;
    localOnly = Object.keys(payload.day_plan || {}).length > 0;
    ({ data, error } = await write(withoutPlan));
  }
  if (error) throw error;
  if (base && Array.isArray(data) && data.length === 0) {
    const { data: latest } = await supabase.from('race_meets').select('*').eq('id', payload.id).maybeSingle();
    if (latest) throw new MeetConflictError(latest);
    const again = await supabase.from('race_meets').select('id').eq('id', payload.id);
    throw again.error || new Error('這場比賽已經被刪除，或你沒有修改權限');
  }
  return remember({ ...payload, updated_at: data?.[0]?.updated_at || payload.updated_at, ...(localOnly ? { dayPlanLocalOnly: true } : {}) });
}

/** 教練選了雲端那份：這台還沒上傳的修改不要了 */
export function keepCloudMeet(latest) {
  writeLs(MEETS_LS, [latest, ...readLs(MEETS_LS).filter((m) => m.id !== latest.id)]);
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
