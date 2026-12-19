/** 由賽程、上幾週課表與練後回報，決定這週在哪個階段、第幾週、要不要加量 */
import { completionPctOf } from '../../../features/checkin/sessionResult';
import { addDaysToDateKey } from '../../../utils/taipeiDate';
import { getCurrentWeekMacroPhase } from '../../seasonEngine';
import { eventProfileOf } from '../eventIndicators';
import { LIMITS, PROFILE_IDS, SPRINT_PROFILES } from './periodRules';
import { readWeek } from './planReader';
import { carryOf, evaluate } from './weekPlanner';

/** 勾選的選手以哪個項目為主；其他項目列出來提醒教練分開排 */
export function profileFromAthletes(athletes = []) {
  const count = new Map();
  for (const a of athletes) {
    const id = eventProfileOf(a.mainEvent)?.id;
    if (id && PROFILE_IDS.includes(id)) count.set(id, [...(count.get(id) || []), a.name]);
  }
  const ranked = [...count.entries()].sort((a, b) => b[1].length - a[1].length);
  return { profile: ranked[0]?.[0] || null, others: ranked.slice(1).map(([id, names]) => ({ id, names })) };
}

/** 週期階段：若教練啟用自訂週期區塊則優先套用，否則依賽程倒推（雙高峰賽後不退回 GPP），再沒有就沿用上週 */
export function phaseForWeek(weekStart, competitions, previous = [], options = {}) {
  const customBlock = options?.customBlock || null;
  const macro = getCurrentWeekMacroPhase(weekStart, competitions);
  const meet = macro.targetCompetition;
  if (customBlock) {
    return {
      weeksToMeet: customBlock.taperWeeksLeft ?? macro.weeksToMeet,
      meet,
      afterMeet: customBlock.afterMeet,
      phase: customBlock.plannerPhase,
      customBlock,
      isDualPeakBridge: Boolean(macro.isDualPeakBridge),
    };
  }
  const last = previous[0]?.payload;
  const base = {
    weeksToMeet: macro.weeksToMeet,
    meet,
    afterMeet: macro.code === 'TRANS',
    customBlock: null,
    isDualPeakBridge: Boolean(macro.isDualPeakBridge),
  };
  if (!meet) return { ...base, phase: ['GPP', 'SPP', 'COMP'].includes(last?.periodization?.phase) ? last.periodization.phase : 'GPP' };
  if (macro.code === 'TRANS') {
    return { ...base, phase: macro.isDualPeakBridge ? 'SPP' : 'GPP' };
  }
  if (macro.code === 'GPP') return { ...base, phase: 'GPP' };
  return { ...base, phase: macro.code === 'SPP' ? 'SPP' : 'COMP' };
}

/** 這個階段的第幾週：看前幾週連續排了幾週同階段 */
export function weekInPhaseOf(phase, weekStart, previous = []) {
  let n = 1;
  let expect = addDaysToDateKey(weekStart, -7);
  for (const sheet of previous) {
    if (sheet.weekStart !== expect || (sheet.payload?.periodization?.phase || sheet.targetPhase) !== phase) break;
    const planned = sheet.payload?.periodization?.weekInPhase;
    if (planned) return planned + n;
    n += 1;
    expect = addDaysToDateKey(expect, -7);
  }
  return n;
}

/** 這批選手過去幾週的課表，新到舊，一週一份（取最多人用的那份） */
export function previousSheets(sheets = [], assignments = [], weekStart, athleteIds = [], weeks = 4) {
  const ids = new Set(athleteIds);
  const from = addDaysToDateKey(weekStart, -7 * weeks);
  const count = new Map();
  for (const a of assignments) {
    if (a.weekStart >= weekStart || a.weekStart < from || !ids.has(a.athleteId)) continue;
    const key = `${a.weekStart}|${a.sheetId}`;
    count.set(key, (count.get(key) || 0) + 1);
  }
  const best = new Map();
  for (const [key, n] of count) {
    const [week, sheetId] = key.split('|');
    if (!best.has(week) || best.get(week).n < n) best.set(week, { n, sheetId });
  }
  const byId = new Map(sheets.map((s) => [s.id, s]));
  return [...best.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([week, b]) => ({ ...byId.get(b.sheetId), weekStart: week })).filter((s) => s.payload);
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** 上一週實際練得怎樣：平均完成率、實際比預期吃力多少 */
export function lastWeekResult(athletes = [], weekStart) {
  const from = addDaysToDateKey(weekStart, -7);
  const pct = [];
  const gap = [];
  for (const a of athletes) {
    for (const log of a.trainingLog || []) {
      if (!log?.sessionResult || log.date < from || log.date >= weekStart) continue;
      const done = completionPctOf(log.sessionResult);
      if (done !== null) pct.push(done);
      const expected = Number(log.sessionResult.expectedRpe);
      const actual = Number(log.cr10);
      if (expected > 0 && actual > 0) gap.push(actual - expected);
    }
  }
  const completion = mean(pct);
  const rpeGap = mean(gap);
  const n = Math.max(pct.length, gap.length);
  return { n, completion, rpeGap, hold: n >= 3 && ((completion !== null && completion < 80) || (rpeGap !== null && rpeGap >= 1.5)) };
}

/** 彙整前幾週：平均份數、沒排到的部分、上週最後幾堂（算跨週間隔）、用過的做法 */
export function historyOf(previous = [], workoutMap, { weekStart, athletes = [], groupIds }) {
  const doses = [];
  const recent = new Set();
  let carry = {};
  let fixed = [];
  previous.forEach((sheet, i) => {
    const direct = sheet.weekStart === addDaysToDateKey(weekStart, -7);
    const read = readWeek(sheet.payload, workoutMap, { groupIds, shift: direct ? -168 : 0 });
    const got = evaluate(read.contents, read.slots, {}).got;
    const sum = Object.values(got).reduce((a, b) => a + b, 0);
    const meta = sheet.payload.periodization;
    if (sum >= 2 && !meta?.light) doses.push(sum); // 減量週不拉低平均
    if (!direct) return;
    if (i === 0 && meta?.target) carry = carryOf(meta.target, got);
    fixed = read.slots.flatMap((s, k) => read.contents[k].map((o) => ({ o, at: s.at, label: '上週' })));
    read.contents.flat().forEach((o) => o.key && recent.add(o.key));
  });
  const result = lastWeekResult(athletes, weekStart);
  return { avgDose: doses.length >= 2 ? mean(doses) : null, carry, fixed, recent, result, hold: result.hold };
}

/** 訓練量在文獻範圍內要取多少：逐週往上，減量週與沒做完時退回 */
export function fracOf(weekInPhase, { light, hold }) {
  if (light) return 0;
  const step = Math.min(1, 0.1 + (weekInPhase - 1) * 0.12);
  return Math.round((hold ? Math.max(0, step - 0.24) : step) * 100) / 100;
}

export const groupIdsFor = (profile) => [SPRINT_PROFILES.has(profile) ? 'sprint' : 'distance'];
export const examIn = (weekStart, examWeeks = []) => (examWeeks || []).find((w) => w?.start && w?.end && String(w.start).slice(0, 10) <= addDaysToDateKey(weekStart, 6) && String(w.end).slice(0, 10) >= weekStart) || null;
export const waveText = (weekInPhase) => `第 ${weekInPhase} 週（${['適應', '標準', '加量', '減量'][(weekInPhase - 1) % LIMITS.wave.length]}）`;
