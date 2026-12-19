/**
 * v6.0 全隊賽季行事曆資料整合模型（純函式）
 * 單一畫面同時串聯：自訂週期區塊、A/B/C 級賽事、段考週、停練／移訓／測驗事件、週課表發布狀態與每日請假名單。
 */
import { getCurrentWeekMacroPhase } from '../../engine/seasonEngine';
import { normalizePeriodSettings } from '../../engine/core/periodization/periodSettings';
import { resolveCustomBlockForWeek } from '../periodization/customPeriodBlocks';
import { normalizeLeaveList, LEAVE_TYPE_MAP } from './leaveModel';
import { addDaysToDateKey, getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';

export const TEAM_EVENT_TYPE_MAP = {
  stop_practice: {
    id: 'stop_practice',
    label: '全隊停練日',
    short: '停練',
    tone: 'sand',
    hint: '週課表排程將自動避開此日練習時段',
  },
  camp: {
    id: 'camp',
    label: '移地訓練／集訓',
    short: '移訓',
    tone: 'turf',
    hint: '標記集訓期間以利負荷與出勤追蹤',
  },
  time_trial: {
    id: 'time_trial',
    label: '隊內測驗日',
    short: '測驗',
    tone: 'track',
    hint: '提醒安排 MAS／30m／專項計時測驗',
  },
  meeting: {
    id: 'meeting',
    label: '隊務／家長說明會',
    short: '隊務',
    tone: 'ink',
    hint: '重要行政與隊務日程',
  },
  note: {
    id: 'note',
    label: '一般備忘',
    short: '備忘',
    tone: 'ink',
    hint: '其他賽季提醒事項',
  },
};

export const TEAM_EVENT_TYPE_OPTIONS = Object.values(TEAM_EVENT_TYPE_MAP);

export function parseYearMonth(ymOrDate = todayTaipei()) {
  const s = String(ymOrDate || todayTaipei());
  const m = /^(\d{4})-(\d{2})/.exec(s);
  if (!m) {
    const fallback = todayTaipei();
    return { year: Number(fallback.slice(0, 4)), month: Number(fallback.slice(5, 7)) };
  }
  return { year: Number(m[1]), month: Math.max(1, Math.min(12, Number(m[2]))) };
}

export function shiftYearMonth(year, month, deltaMonths) {
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

export function formatYearMonth(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function buildMonthCalendarGrid({
  year,
  month,
  todayIso = todayTaipei(),
  competitions = [],
  examWeeks = [],
  teamEvents = [],
  weeklySheets = [],
  leaveLogs = [],
  periodSettings = null,
  groupId = 'all',
  athleteId = null,
  completedDates = null,
}) {
  const firstIso = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDayDate = new Date(Date.UTC(year, month, 0));
  const lastIso = lastDayDate.toISOString().slice(0, 10);

  const gridStart = getMondayDateKey(firstIso);
  const lastWeekMonday = getMondayDateKey(lastIso);
  const gridEnd = addDaysToDateKey(lastWeekMonday, 6);

  const normPeriod = normalizePeriodSettings(periodSettings);
  const normLeaves = normalizeLeaveList(leaveLogs).filter(
    (l) => l.status !== 'cancelled' && (!athleteId || l.athleteId === athleteId)
  );
  const sheetsByWeek = new Map();
  for (const sh of Array.isArray(weeklySheets) ? weeklySheets : []) {
    if (!sh?.weekStart) continue;
    sheetsByWeek.set(sh.weekStart, (sheetsByWeek.get(sh.weekStart) || 0) + 1);
  }

  const weeks = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    const weekStart = cursor;
    const customBlk =
      normPeriod.phaseMode === 'custom'
        ? resolveCustomBlockForWeek(weekStart, normPeriod.customBlocks, groupId)
        : null;
    const autoPhase = getCurrentWeekMacroPhase(weekStart, competitions);
    const phaseInfo = customBlk
      ? {
          code: customBlk.code,
          shortLabel: `${customBlk.shortLabel} ${customBlk.weekInPhase}/${customBlk.totalWeeks}`,
          tone: customBlk.tone,
          isCustom: true,
          isLightWeek: customBlk.isLightWeek,
        }
      : {
          code: autoPhase.code,
          shortLabel: autoPhase.shortLabel,
          tone: autoPhase.tone,
          isCustom: false,
          isLightWeek: Boolean(autoPhase.isTaperWindow),
        };

    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const dateIso = addDaysToDateKey(weekStart, d);
      const dayOfMonth = Number(dateIso.slice(8, 10));
      const inCurrentMonth = dateIso >= firstIso && dateIso <= lastIso;

      const meets = (Array.isArray(competitions) ? competitions : []).filter(
        (c) => String(c?.date || '').slice(0, 10) === dateIso
      );
      const exams = (Array.isArray(examWeeks) ? examWeeks : []).filter(
        (ex) => ex?.start <= dateIso && dateIso <= (ex?.end || ex?.start)
      );
      const events = (Array.isArray(teamEvents) ? teamEvents : []).filter((ev) => {
        if (!ev) return false;
        if (groupId !== 'all' && ev.groupId && ev.groupId !== 'all' && ev.groupId !== groupId) {
          return false;
        }
        const s = String(ev.startDate || ev.date || '').slice(0, 10);
        const e = String(ev.endDate || s).slice(0, 10);
        return s <= dateIso && dateIso <= e;
      });
      const leaves = normLeaves
        .filter((lv) => lv.startDate <= dateIso && dateIso <= lv.endDate)
        .map((lv) => ({
          ...lv,
          meta: LEAVE_TYPE_MAP[lv.leaveType] || LEAVE_TYPE_MAP.personal,
        }));

      days.push({
        dateIso,
        dayOfMonth,
        dayIndex: d,
        inCurrentMonth,
        isToday: dateIso === todayIso,
        weekStart,
        meets,
        exams,
        events,
        leaves,
        isStopPractice: events.some((e) => e.type === 'stop_practice'),
        isCompleted: completedDates ? completedDates.has(dateIso) : false,
      });
    }

    weeks.push({
      weekStart,
      phaseInfo,
      sheetCount: sheetsByWeek.get(weekStart) || 0,
      days,
    });

    cursor = addDaysToDateKey(cursor, 7);
  }

  return {
    year,
    month,
    firstIso,
    lastIso,
    weeks,
  };
}
