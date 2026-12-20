/**
 * v6.0 請假與出勤閉環模型（純函式）
 *
 * 運動科學依據：
 * - Mujika & Padilla (2000) Sports Med — Detraining: Loss of Training-Induced Physiological and Performance Adaptations
 * - Gabbett (2016) BJSM — The training-injury prevention paradox (Return-to-load spike prevention)
 *   1. 缺席 <= 3 天：心肺與神經肌肉適應無顯著流失，歸隊可照常執行。
 *   2. 病／傷連續停練 4–6 天：歸隊首 2–3 日建議量維持 75–85%，先確認熱身反應。
 *   3. 病／傷連續停練 >= 7 天：肌腱耐受與血漿容積開始下降，歸隊首週建議量降至 60–70%，避開極速與高衝擊深跳以防急慢負荷比驟升。
 */
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;

export const LEAVE_TYPE_MAP = {
  official: { id: 'official', label: '公假／外賽', short: '公假', tone: 'track', isMedical: false },
  exam: { id: 'exam', label: '段考／課業', short: '課業假', tone: 'sand', isMedical: false },
  personal: { id: 'personal', label: '事假', short: '事假', tone: 'ink', isMedical: false },
  sick: { id: 'sick', label: '病假', short: '病假', tone: 'sand', isMedical: true },
  injury: { id: 'injury', label: '傷休／復健', short: '傷休', tone: 'track', isMedical: true },
};

export const LEAVE_TYPE_OPTIONS = Object.values(LEAVE_TYPE_MAP);

function parseUtcMs(iso) {
  const s = String(iso || '').slice(0, 10);
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function normalizeLeaveLog(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const athleteId = String(raw.athlete_id || raw.athleteId || '').trim();
  const startDate = String(raw.start_date || raw.startDate || '').slice(0, 10);
  const endDate = String(raw.end_date || raw.endDate || startDate).slice(0, 10);
  if (!athleteId || !DATE_RE.test(startDate) || !DATE_RE.test(endDate)) return null;
  const orderedEnd = endDate < startDate ? startDate : endDate;
  const leaveType = LEAVE_TYPE_MAP[raw.leave_type || raw.leaveType]
    ? raw.leave_type || raw.leaveType
    : 'personal';
  const status = ['pending', 'approved', 'cancelled'].includes(raw.status)
    ? raw.status
    : 'approved';
  return {
    id: String(raw.id || `lv-${athleteId}-${startDate}`),
    athleteId,
    leaveType,
    startDate,
    endDate: orderedEnd,
    reason: String(raw.reason || '').trim().slice(0, 200),
    status,
    createdBy: String(raw.created_by || raw.createdBy || 'athlete'),
    createdAt: raw.created_at || raw.createdAt || null,
  };
}

export function normalizeLeaveList(list) {
  return (Array.isArray(list) ? list : [])
    .map(normalizeLeaveLog)
    .filter(Boolean)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function isAthleteOnLeave(leaveLogs = [], athleteId, dateIso = todayTaipei(), { includePending = false } = {}) {
  if (!athleteId || !DATE_RE.test(String(dateIso || '').slice(0, 10))) return null;
  const target = String(dateIso).slice(0, 10);
  const normalized = normalizeLeaveList(leaveLogs);
  const hit = normalized.find(
    (l) =>
      l.athleteId === athleteId &&
      (l.status === 'approved' || (includePending && l.status === 'pending')) &&
      l.startDate <= target &&
      target <= l.endDate
  );
  if (!hit) return null;
  const meta = LEAVE_TYPE_MAP[hit.leaveType] || LEAVE_TYPE_MAP.personal;
  return {
    ...hit,
    label: meta.short,
    fullLabel: meta.label,
    tone: meta.tone,
    isMedical: meta.isMedical,
  };
}

export function buildActiveLeaveByAthlete(leaveLogs = [], dateIso = todayTaipei(), { includePending = false } = {}) {
  const map = new Map();
  const target = String(dateIso || '').slice(0, 10);
  for (const l of normalizeLeaveList(leaveLogs)) {
    if (l.status !== 'approved' && !(includePending && l.status === 'pending')) continue;
    if (l.startDate <= target && target <= l.endDate && !map.has(l.athleteId)) {
      const meta = LEAVE_TYPE_MAP[l.leaveType] || LEAVE_TYPE_MAP.personal;
      map.set(l.athleteId, {
        ...l,
        label: meta.short,
        fullLabel: meta.label,
        tone: meta.tone,
        isMedical: meta.isMedical,
      });
    }
  }
  return map;
}

/**
 * 取得選手於指定週次（週一起算 7 天）內有請假的星期鍵集合 ('mon'..'sun')
 */
export function leaveDayKeysInWeek(leaveLogs = [], athleteId, weekStartIso) {
  const set = new Set();
  if (!athleteId || !DATE_RE.test(String(weekStartIso || '').slice(0, 10))) return set;
  const normalized = normalizeLeaveList(leaveLogs).filter(
    (l) => l.athleteId === athleteId && l.status !== 'cancelled'
  );
  if (!normalized.length) return set;

  DAYS_OF_WEEK.forEach((d, idx) => {
    const dateIso = addDaysToDateKey(weekStartIso, idx);
    if (normalized.some((l) => l.startDate <= dateIso && dateIso <= l.endDate)) {
      set.add(d.key);
    }
  });
  return set;
}

/**
 * 將請假日之預排課表從週完成率分母扣除，避免核准請假誤判為「執行不足 (<75%)」
 */
export function excludeLeaveDaysFromSheet(assignedSheet, leaveDayKeySet) {
  if (!assignedSheet || !leaveDayKeySet || leaveDayKeySet.size === 0) return assignedSheet;
  const payload = assignedSheet.payload || (assignedSheet.days ? assignedSheet : null);
  if (!payload || !Array.isArray(payload.days)) return assignedSheet;

  const adjustedPayload = {
    ...payload,
    days: payload.days.map((d) =>
      leaveDayKeySet.has(d.dayKey)
        ? { ...d, sessionCount: 0, sessions: [], restNote: '請假免計分母' }
        : d
    ),
  };
  return assignedSheet.payload
    ? { ...assignedSheet, payload: adjustedPayload }
    : adjustedPayload;
}

/**
 * 評估病／傷連續請假後剛歸隊（近 3 天內結束假期）是否需要漸進負荷緩衝
 */
export function evaluateReturnToLoadBuffer(
  leaveLogs = [],
  athleteId,
  todayIso = todayTaipei()
) {
  if (!athleteId) return null;
  if (isAthleteOnLeave(leaveLogs, athleteId, todayIso)) return null;

  const todayMs = parseUtcMs(todayIso);
  if (todayMs === null) return null;

  const medical = normalizeLeaveList(leaveLogs)
    .filter(
      (l) =>
        l.athleteId === athleteId &&
        l.status !== 'cancelled' &&
        LEAVE_TYPE_MAP[l.leaveType]?.isMedical
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  if (!medical.length) return null;

  // 合併相鄰或重疊的病／傷假區間
  const merged = [];
  for (const item of medical) {
    const prev = merged[merged.length - 1];
    if (prev && item.startDate <= addDaysToDateKey(prev.endDate, 1)) {
      if (item.endDate > prev.endDate) prev.endDate = item.endDate;
    } else {
      merged.push({ ...item });
    }
  }

  // 檢查最近一段是否在過去 1–4 天內剛結束（歸隊首週窗口）
  const recent = [...merged]
    .reverse()
    .find((span) => {
      const endMs = parseUtcMs(span.endDate);
      if (endMs === null) return false;
      const daysSinceEnd = Math.round((todayMs - endMs) / DAY_MS);
      return daysSinceEnd >= 1 && daysSinceEnd <= 4;
    });

  if (!recent) return null;

  const durationDays =
    Math.round((parseUtcMs(recent.endDate) - parseUtcMs(recent.startDate)) / DAY_MS) + 1;

  if (durationDays >= 7) {
    return {
      active: true,
      level: 'high',
      durationDays,
      endDate: recent.endDate,
      leaveType: recent.leaveType,
      volumeFactor: 0.65,
      headline: `休養歸隊提醒（剛休養 ${durationDays} 天）`,
      detail:
        '建議本週訓練量先降為 60–70%，先從有氧與技術節奏找回腳感，暫緩全力衝刺與高衝擊跳躍，避免剛歸隊量太重再次拉傷。',
    };
  }

  if (durationDays >= 4) {
    return {
      active: true,
      level: 'moderate',
      durationDays,
      endDate: recent.endDate,
      leaveType: recent.leaveType,
      volumeFactor: 0.8,
      headline: `病／傷後歸隊適應（剛休養 ${durationDays} 天）`,
      detail:
        '歸隊前 2 天建議總量維持 75–85%，熱身後確認沒有緊繃或不適再照常跑。',
    };
  }

  return null;
}
