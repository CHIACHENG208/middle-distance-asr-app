import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

/**
 * 每日身體問卷（daily_redflag_logs，每人每天一列）。
 *
 * hooper_raw.timing 記錄四題是什麼時候答的：
 *   pre  練前問卷。只有這種能用來決定「今天」的課表。
 *   post 練後回報。沒填練前問卷時才會問；反映的是練完的狀態，不能回頭決定今天要不要練。
 * 舊資料沒有 timing，一律當作 post。
 */
export const ANSWER_KEYS = ['sleep', 'fatigue', 'doms', 'stress'];
const REDFLAG_KEEP_DAYS = 7;

const timingOf = (raw) => (raw?.timing === 'pre' ? 'pre' : 'post');
const TRIAGE_RANK = { green: 0, yellow: 1, red: 2 };

function uniteFlags(a = {}, b = {}) {
  const out = { ...a };
  for (const [key, value] of Object.entries(b || {})) out[key] = Boolean(value) || Boolean(out[key]);
  return out;
}

/**
 * 同一天練前、練後各送一次時合併成一列，不論誰先送到雲端（離線補送可能顛倒）。
 * - 四題以練前為準。
 * - 身體警訊取聯集：練前勾了，練後沒勾，也不會消失。
 * - 同一種問卷重填，視為更正，以新的為準。
 * 欄位沿用資料庫名稱：{ hooper_raw, hooper_total, redflags, triage_level, override_action }
 */
export function mergeDailyCheck(existing, incoming) {
  if (!existing) return incoming;
  const before = timingOf(existing.hooper_raw);
  const after = timingOf(incoming.hooper_raw);
  if (before === after && !existing.hooper_raw?.both) {
    // 教練代填沒有四題：選手自己答過的留著
    const has = (row) => ANSWER_KEYS.some((k) => Number(row.hooper_raw?.[k]) >= 1);
    if (has(incoming) || !has(existing)) return incoming;
    return { ...incoming, hooper_raw: { ...incoming.hooper_raw, ...Object.fromEntries(ANSWER_KEYS.map((k) => [k, existing.hooper_raw[k]])) }, hooper_total: existing.hooper_total ?? null };
  }

  // 合併過的列一定帶有練前答案；除非新送來的是練前更正，否則保留它
  const pre = after === 'pre' ? incoming : existing;
  const worse =
    (TRIAGE_RANK[existing.triage_level] ?? 0) > (TRIAGE_RANK[incoming.triage_level] ?? 0) ? existing : incoming;
  const pains = [existing.hooper_raw?.hasPain, incoming.hooper_raw?.hasPain];
  return {
    ...incoming,
    hooper_raw: {
      ...pre.hooper_raw,
      both: true,
      hasPain: pains.includes(true) ? true : pains.includes(false) ? false : null,
    },
    hooper_total: pre.hooper_total ?? null,
    redflags: uniteFlags(existing.redflags, incoming.redflags),
    triage_level: worse.triage_level,
    override_action: existing.override_action || incoming.override_action || null,
  };
}

export function toCheck(row) {
  const raw = row.hooper_raw || {};
  return {
    date: row.log_date,
    timing: timingOf(raw),
    ...(raw.both ? { both: true } : {}),
    ...Object.fromEntries(ANSWER_KEYS.map((k) => [k, raw[k] ?? null])),
    sleepHours: raw.sleepHours ?? null,
    hasPain: typeof raw.hasPain === 'boolean' ? raw.hasPain : null,
    redflags: row.redflags || {},
  };
}

/** 把 App 內的 check 還原成資料列格式，供合併使用 */
export function toRow(check) {
  if (!check) return null;
  const { date, redflags, ...raw } = check;
  return { log_date: date, hooper_raw: raw, redflags: redflags || {} };
}

/**
 * 把雲端的每日身體問卷掛到選手資料上（只放在記憶體，不會寫回 athletes 列）。
 * - redflags：最近一次檢核勾選的警訊。7 天內沒有新的回報就繼續保留，不因隔天沒填就消失。
 * - todayCheck：今天的檢核；今天沒填就是 null。
 * - preChecks：今天以前的練前問卷，用來建立個人平常值。
 * rows 為 null 代表讀取失敗：保留 undefined，讓後面知道「不知道」，而不是「沒事」。
 */
export function attachDailyChecks(athletes = [], rows = [], today = todayTaipei()) {
  if (!Array.isArray(rows)) return athletes.map((a) => ({ ...a, todayCheck: undefined }));
  const byAthlete = new Map();
  for (const row of rows) {
    if (row.log_date > today) continue;
    if (!byAthlete.has(row.athlete_id)) byAthlete.set(row.athlete_id, []);
    byAthlete.get(row.athlete_id).push(row);
  }
  const keepFrom = addDaysToDateKey(today, -(REDFLAG_KEEP_DAYS - 1));
  return athletes.map((athlete) => {
    const own = (byAthlete.get(athlete.id) || []).sort((a, b) => a.log_date.localeCompare(b.log_date));
    const latest = own[own.length - 1];
    return {
      ...athlete,
      ...(latest && latest.log_date >= keepFrom ? { redflags: latest.redflags || {} } : {}),
      todayCheck: latest?.log_date === today ? toCheck(latest) : null,
      preChecks: own.filter((r) => r.log_date < today && timingOf(r.hooper_raw) === 'pre').map(toCheck),
    };
  });
}

/** 練前問卷 → 資料列（尚未合併） */
export function buildPreCheckRow({ date, hooper, sleepHours, hasPain, redflags }, triage) {
  return {
    logDate: date,
    hooperRaw: {
      timing: 'pre',
      ...Object.fromEntries(ANSWER_KEYS.map((k) => [k, hooper[k]])),
      sleepHours: Number(sleepHours) > 0 ? Number(sleepHours) : null,
      hasPain,
    },
    hooperTotal: triage.hooperTotal,
    redflags: hasPain ? redflags : {},
    triageLevel: triage.triageLevel,
    overrideAction: triage.overrideAction || null,
  };
}

/** 資料列寫入參數 → 資料庫欄位 */
export function toDbFields({ hooperRaw, hooperTotal = null, redflags, triageLevel = 'green', overrideAction = null }) {
  return {
    hooper_raw: hooperRaw || {},
    hooper_total: hooperTotal,
    redflags: redflags || {},
    triage_level: ['green', 'yellow', 'red'].includes(triageLevel) ? triageLevel : 'green',
    override_action: overrideAction || null,
  };
}

/** 把剛送出（或離線暫存）的檢核套到本機選手資料 */
export function applyCheckToAthlete(athlete, row, today = todayTaipei()) {
  if (row.logDate !== today) return athlete;
  const existing = athlete.todayCheck?.date === today ? toRow(athlete.todayCheck) : null;
  const merged = mergeDailyCheck(existing, toDbFields(row));
  return {
    ...athlete,
    redflags: merged.redflags,
    todayCheck: toCheck({ ...merged, log_date: today }),
  };
}
