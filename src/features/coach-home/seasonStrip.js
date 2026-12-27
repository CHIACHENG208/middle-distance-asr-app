// 整季進度條（純函式）：這週在哪個階段、第幾週、離下一場比賽多遠
import { normalizePeriodSettings } from '../../engine/core/periodization/periodSettings';
import { getCurrentWeekMacroPhase } from '../../engine/seasonEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { getAssignmentsForWeek, getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { filterCompetitionsForScope, resolveCustomBlockForWeek } from '../periodization/customPeriodBlocks';
import { seasonSchedule } from '../race-day/raceCountdown';
import { groupIdOf } from './homeSettings';

// 起始值：畫面放 12 週（往回 3 週），下一場比賽比較遠就多放幾週，最多 18 週
export const STRIP = { back: 3, weeks: 12, max: 18 };
const WALK = 30; // 往前找這個階段從哪一週開始，最多找 30 週

const PHASE = {
  GPP: { label: '打基礎', tone: 'turf', plan: 'GPP' },
  SPP: { label: '練專項', tone: 'sand', plan: 'SPP' },
  COMP: { label: '比賽期', tone: 'sky', plan: 'COMP' },
  TAPER_2: { label: '減量', tone: 'grape', plan: 'COMP' },
  TAPER: { label: '減量', tone: 'grape', plan: 'COMP' },
  TAPER_1: { label: '比賽週', tone: 'race', plan: 'COMP' },
  TRANS: { label: '恢復', tone: 'turf' },
  REC: { label: '恢復', tone: 'turf' },
};

/** 那一週這組最多人用的課表，教練在「週期」裡定的階段和第幾週 */
function plannedPeriod(weekStart, { sheets, assignments, athletes, groupId }) {
  const own = getAssignmentsForWeek(assignments, weekStart);
  const count = new Map();
  for (const a of athletes) {
    if (groupId !== 'all' && groupIdOf(a) !== groupId) continue;
    const id = own.get(a.id);
    if (id) count.set(id, (count.get(id) || 0) + 1);
  }
  const best = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  return sheets.find((s) => s.id === best)?.payload?.periodization || null;
}

function reader(input) {
  const { competitions = [], periodSettings = null, groupId = 'all', sheets = [], assignments = [], athletes = [] } = input;
  const settings = normalizePeriodSettings(periodSettings);
  const comps = filterCompetitionsForScope(competitions, { groupId });
  const memo = new Map();
  return (weekStart) => {
    if (memo.has(weekStart)) return memo.get(weekStart);
    let out = null;
    const block = settings.phaseMode === 'custom' ? resolveCustomBlockForWeek(weekStart, settings.customBlocks, { groupId }) : null;
    if (block) {
      const p = PHASE[block.code] || PHASE.GPP;
      out = { key: `block:${block.block.id}`, code: block.code, label: block.label, tone: p.tone, weekInPhase: block.weekInPhase, totalWeeks: block.totalWeeks, from: 'block' };
    } else {
      const macro = getCurrentWeekMacroPhase(weekStart, comps);
      const target = macro.targetCompetition;
      const gone = target && macro.weeksToMeet !== null && macro.weeksToMeet < -2; // 只剩比完很久的比賽，不拿來推
      const planned = plannedPeriod(weekStart, { sheets, assignments, athletes, groupId });
      const macroCode = target && !gone ? macro.code : null;
      // 教練在週課表換過階段，以教練的為準
      const own = ['GPP', 'SPP', 'COMP'].includes(planned?.phase) && planned.phase !== PHASE[macroCode]?.plan && !['TRANS'].includes(macroCode) ? planned.phase : null;
      const code = own || macroCode;
      if (code) {
        out = {
          key: `${code}:${own ? 'own' : target?.id || target?.date}`, code, label: PHASE[code].label, tone: PHASE[code].tone,
          weekInPhase: Number(planned?.weekInPhase) || null, totalWeeks: null, from: own || planned?.weekInPhase ? 'sheet' : 'race',
        };
      }
    }
    memo.set(weekStart, out);
    return out;
  };
}

/** 照比賽日期推算時，從這週往前往後數同一階段有幾週。找不到起點（一般準備期往前沒有盡頭）就不寫第幾週 */
function countWeeks(at, week) {
  const code = at(week)?.code;
  const walk = (step) => {
    let n = 0;
    let w = addDaysToDateKey(week, step * 7);
    while (n < WALK && at(w)?.code === code) {
      n += 1;
      w = addDaysToDateKey(w, step * 7);
    }
    return n;
  };
  const before = walk(-1);
  if (before >= WALK) return { weekInPhase: null, totalWeeks: null };
  const after = walk(1);
  return { weekInPhase: before + 1, totalWeeks: after >= WALK ? null : before + 1 + after };
}

export function buildSeasonStrip(input) {
  const { today, competitions = [], groupId = 'all' } = input;
  const now = getWeekStartMonday(today);
  const at = reader(input);
  const comps = seasonSchedule(filterCompetitionsForScope(competitions, { groupId }), today);
  const next = comps.find((c) => c.daysLeft >= 0) || null;
  const weeksToNext = next ? Math.max(0, Math.round(Date.parse(`${getWeekStartMonday(next.dateIso)}T00:00:00Z`) / 604800000 - Date.parse(`${now}T00:00:00Z`) / 604800000)) : null;
  const size = Math.min(STRIP.max, Math.max(STRIP.weeks, (weeksToNext ?? 0) + STRIP.back + 2));

  const weeks = Array.from({ length: size }, (_, i) => {
    const weekStart = addDaysToDateKey(now, (i - STRIP.back) * 7);
    const end = addDaysToDateKey(weekStart, 6);
    return { weekStart, isNow: weekStart === now, meets: comps.filter((c) => c.dateIso >= weekStart && c.dateIso <= end), phase: at(weekStart) };
  });
  const segments = [];
  for (const w of weeks) {
    const last = segments[segments.length - 1];
    const key = w.phase?.key || 'none';
    if (last && (last.key === key || (w.phase && last.code === w.phase.code && w.phase.from !== 'block'))) last.span += 1;
    else segments.push({ key, code: w.phase?.code || null, label: w.phase?.label || '', tone: w.phase?.tone || 'none', span: 1, start: w.weekStart });
  }
  const phase = at(now);
  const current = phase && { ...phase, ...(phase.from === 'race' ? countWeeks(at, now) : {}) };
  return { weeks, segments, current, next, weeksToNext, sign: segments.map((s) => `${s.label}${s.span}`).join('|') + `|${current?.weekInPhase}|${next?.id || next?.name || ''}` };
}

/** 手機版一組一行：進度完全一樣的組別合成一行，全部都一樣就寫「全隊」 */
export function mergeStrips(strips) {
  const rows = new Map();
  for (const s of strips) {
    const key = s.sign.slice(0, s.sign.lastIndexOf('|')); // 不管下一場比賽是哪一場，只看階段和第幾週
    const same = rows.get(key);
    rows.set(key, same ? { ...same, label: `${same.label}、${s.label}` } : s);
  }
  const list = [...rows.values()];
  return list.length === 1 && strips.length > 1 ? [{ ...list[0], label: '全隊' }] : list;
}

/** 每一組都算一次；都一樣就只留「全隊」，不用讓人切 */
export function buildSeasonStrips({ groups = [], groupId = 'all', ...input }) {
  if (groupId !== 'all') return [{ id: groupId, label: groups.find((g) => g.id === groupId)?.short_name || '', ...buildSeasonStrip({ ...input, groupId }) }];
  const withPeople = groups.filter((g) => (input.athletes || []).some((a) => groupIdOf(a) === g.id));
  const list = (withPeople.length ? withPeople : groups).map((g) => ({ id: g.id, label: g.short_name || g.name, ...buildSeasonStrip({ ...input, groupId: g.id }) }));
  if (!list.length) return [{ id: 'all', label: '全隊', ...buildSeasonStrip({ ...input, groupId: 'all' }) }];
  return new Set(list.map((x) => x.sign)).size === 1 ? [{ ...list[0], id: 'all', label: '全隊' }] : list;
}
