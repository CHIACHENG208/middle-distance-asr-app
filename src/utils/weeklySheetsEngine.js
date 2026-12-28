import { DAYS_OF_WEEK, buildWeeklyTemplate, normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { buildJumpWeeklyTemplate } from '../data/jumpWeeklyTemplate';
import { todayTaipei } from './taipeiDate';

export { buildJumpWeeklyTemplate, DAYS_OF_WEEK };

export function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const pad2 = (n) => String(n).padStart(2, '0');

export function formatLocalDate(dateObj) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

export function parseLocalDate(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

// 取得指定日期所屬週之週一日期 ('YYYY-MM-DD')
export function getWeekStartMonday(input = todayTaipei()) {
  const dt = typeof input === 'string' ? parseLocalDate(input) : new Date(input.getTime());
  const day = dt.getDay();
  dt.setDate(dt.getDate() + (day === 0 ? -6 : 1 - day));
  return formatLocalDate(dt);
}

export function shiftWeekStart(weekStart, deltaWeeks = 0) {
  const dt = parseLocalDate(getWeekStartMonday(weekStart));
  dt.setDate(dt.getDate() + Number(deltaWeeks || 0) * 7);
  return formatLocalDate(dt);
}

export function formatWeekRangeLabel(weekStart, today = todayTaipei()) {
  const mon = parseLocalDate(getWeekStartMonday(weekStart));
  const sun = new Date(mon.getTime());
  sun.setDate(sun.getDate() + 6);
  const rangeText = `${mon.getMonth() + 1}/${mon.getDate()} (一) – ${sun.getMonth() + 1}/${sun.getDate()} (日)`;
  const curMon = getWeekStartMonday(today);
  const relativeTag =
    weekStart === curMon
      ? '本週'
      : weekStart === shiftWeekStart(curMon, 1)
        ? '下週'
        : weekStart === shiftWeekStart(curMon, -1)
          ? '上週'
          : '';
  return { rangeText, relativeTag };
}

export function buildSheetPayloadFromTemplate(templateId) {
  return templateId === 'jumps_spp' ? buildJumpWeeklyTemplate() : buildWeeklyTemplate(templateId);
}

export function createWeeklySheet({
  id = null,
  weekStart = getWeekStartMonday(),
  title = '本週訓練課表',
  groupId = null,
  targetPhase = 'SPP',
  phaseNote = '',
  payload = null,
  createdAt = null,
  updatedAt = null,
} = {}) {
  const normWeek = getWeekStartMonday(weekStart);
  const normPayload = normalizeWeeklyPlan(
    payload || { ...buildWeeklyTemplate('clean_empty'), title, targetPhase, phaseNote }
  );
  const now = new Date().toISOString();
  const resolvedTitle = String(title || normPayload.title || '未命名週課表').trim();
  const resolvedPhase = targetPhase || normPayload.targetPhase || 'SPP';
  const resolvedNote = phaseNote ?? normPayload.phaseNote ?? '';

  return {
    id: id || generateUuid(),
    weekStart: normWeek,
    title: resolvedTitle,
    groupId: groupId || null,
    targetPhase: resolvedPhase,
    phaseNote: resolvedNote,
    payload: { ...normPayload, title: resolvedTitle, targetPhase: resolvedPhase, phaseNote: resolvedNote },
    createdAt: createdAt || now,
    updatedAt: updatedAt || now,
  };
}

export function getAssignmentsForWeek(assignments = [], weekStart) {
  const normWeek = getWeekStartMonday(weekStart);
  const map = new Map();
  for (const a of Array.isArray(assignments) ? assignments : []) {
    if (a?.weekStart === normWeek && a.athleteId && a.sheetId) map.set(a.athleteId, a.sheetId);
  }
  return map;
}

export function getAthleteIdsForSheet(assignments = [], sheetId, weekStart = null) {
  const normWeek = weekStart ? getWeekStartMonday(weekStart) : null;
  return (Array.isArray(assignments) ? assignments : [])
    .filter((a) => a?.sheetId === sheetId && (!normWeek || a.weekStart === normWeek) && Boolean(a.athleteId))
    .map((a) => a.athleteId);
}

// 偵測覆蓋衝突：所選選手中，哪些人本週已歸屬「其他」課表
export function detectAssignmentConflicts(assignments = [], sheets = [], weekStart, targetSheetId, selectedAthleteIds = []) {
  const weekMap = getAssignmentsForWeek(assignments, weekStart);
  const sheetTitleMap = new Map((sheets || []).map((s) => [s.id, s.title]));
  const conflicts = [];
  for (const athId of selectedAthleteIds) {
    const existingSheetId = weekMap.get(athId);
    if (existingSheetId && existingSheetId !== targetSheetId) {
      conflicts.push({
        athleteId: athId,
        currentSheetId: existingSheetId,
        currentSheetTitle: sheetTitleMap.get(existingSheetId) || '既有週課表',
      });
    }
  }
  return conflicts;
}

// 套用課表指派（保證每個 (athleteId, weekStart) 僅對應唯一 sheetId）
export function applySheetAssignments(assignments = [], weekStart, sheetId, selectedAthleteIds = []) {
  const normWeek = getWeekStartMonday(weekStart);
  const selectedSet = new Set(selectedAthleteIds);
  const now = new Date().toISOString();
  const kept = (Array.isArray(assignments) ? assignments : []).filter(
    (a) => !a || a.weekStart !== normWeek || (a.sheetId !== sheetId && !selectedSet.has(a.athleteId))
  );
  const added = Array.from(selectedSet).map((athleteId) => ({
    athleteId,
    weekStart: normWeek,
    sheetId,
    assignedAt: now,
  }));
  return [...kept, ...added];
}

// 單人拆出微調：複製原課表為該選手專屬獨立課表，不影響原課表上的其他選手
/** 只改幾個人：複製整組那份的內容，標題加上名字。只給內容，不會存 */
export function buildPersonalPlan(sheet, people) {
  const names = [people].flat().map((a) => a.name);
  const mark = `（${names.length > 2 ? `${names[0]}等 ${names.length} 人` : names.join('、')}微調）`;
  const base = sheet.title || '本週課表';
  const title = base.endsWith(mark) ? base : `${base}${mark}`;
  return { ...JSON.parse(JSON.stringify(normalizeWeeklyPlan(sheet.payload))), title };
}

/** 這個人這週用哪一份、幾個人共用 */
export function getSharedSheet(sheets = [], assignments = [], athleteId, weekStart = getWeekStartMonday()) {
  const sheet = getAssignedSheetForAthleteWeek(sheets, assignments, athleteId, weekStart);
  return { sheet, count: sheet ? getAthleteIdsForSheet(assignments, sheet.id, sheet.weekStart).length : 0 };
}

export function splitAthleteToPersonalSheet(sheets = [], assignments = [], { sourceSheet, athlete, weekStart }) {
  if (!sourceSheet || !athlete) return { sheets, assignments, newSheet: null };
  const normWeek = getWeekStartMonday(weekStart || sourceSheet.weekStart);
  const clonedPayload = JSON.parse(JSON.stringify(normalizeWeeklyPlan(sourceSheet.payload)));
  const newTitle = `${sourceSheet.title}（${athlete.name}微調）`;
  const newSheet = createWeeklySheet({
    weekStart: normWeek,
    title: newTitle,
    groupId: athlete.groupId || sourceSheet.groupId || null,
    targetPhase: sourceSheet.targetPhase,
    phaseNote: sourceSheet.phaseNote,
    payload: { ...clonedPayload, title: newTitle },
  });
  const nextAssignments = (Array.isArray(assignments) ? assignments : [])
    .filter((a) => !(a.weekStart === normWeek && a.athleteId === athlete.id))
    .concat({ athleteId: athlete.id, weekStart: normWeek, sheetId: newSheet.id, assignedAt: new Date().toISOString() });
  return { sheets: [...sheets, newSheet], assignments: nextAssignments, newSheet };
}

// 找出這批已勾選選手於上一週（或最近一次歷史週）被指派最多的課表，供一鍵複製微調
export function findPreviousWeekSheetForAthletes(sheets = [], assignments = [], currentWeekStart, selectedAthleteIds = []) {
  const prevWeek = shiftWeekStart(currentWeekStart, -1);
  const sheetMap = new Map((sheets || []).map((s) => [s.id, s]));
  const selectedSet = new Set(selectedAthleteIds);

  const countBySheet = new Map();
  for (const a of assignments || []) {
    if (a.weekStart === prevWeek && (selectedSet.size === 0 || selectedSet.has(a.athleteId))) {
      countBySheet.set(a.sheetId, (countBySheet.get(a.sheetId) || 0) + 1);
    }
  }
  if (countBySheet.size > 0) {
    const [topId] = [...countBySheet.entries()].sort((a, b) => b[1] - a[1])[0];
    return sheetMap.get(topId) || null;
  }

  const earlier = (assignments || [])
    .filter((a) => a.weekStart < currentWeekStart && (selectedSet.size === 0 || selectedSet.has(a.athleteId)) && sheetMap.has(a.sheetId))
    .sort((a, b) => String(b.weekStart).localeCompare(String(a.weekStart)));
  if (earlier.length > 0) return sheetMap.get(earlier[0].sheetId) || null;

  const anyPrev = (sheets || [])
    .filter((s) => s.weekStart < currentWeekStart)
    .sort((a, b) => String(b.weekStart).localeCompare(String(a.weekStart)));
  return anyPrev[0] || null;
}

export function getAssignedSheetForAthleteWeek(sheets = [], assignments = [], athleteId, weekStart = getWeekStartMonday()) {
  if (!athleteId) return null;
  const normWeek = getWeekStartMonday(weekStart);
  const found = (assignments || []).find((a) => a.athleteId === athleteId && a.weekStart === normWeek);
  return found ? (sheets || []).find((s) => s.id === found.sheetId) || null : null;
}

export function getAssignedHistoryForAthlete(sheets = [], assignments = [], athleteId) {
  if (!athleteId) return [];
  const sheetMap = new Map((sheets || []).map((s) => [s.id, s]));
  return (assignments || [])
    .filter((a) => a.athleteId === athleteId && sheetMap.has(a.sheetId))
    .sort((a, b) => String(a.weekStart).localeCompare(String(b.weekStart)))
    .map((a) => {
      const sheet = sheetMap.get(a.sheetId);
      const { rangeText } = formatWeekRangeLabel(a.weekStart);
      return {
        id: `sheet-${sheet.id}-${a.weekStart}`,
        sheetId: sheet.id,
        weekStart: a.weekStart,
        label: `${a.weekStart.slice(5)} ${sheet.title}`,
        savedAt: rangeText,
        plan: normalizeWeeklyPlan(sheet.payload),
      };
    });
}

// 依選手 specialtyMetrics 中的 1RM 基準換算 RM 區段之個人目標公斤數
export function compute1RmTargetsForAthlete(athlete, segment) {
  if (!segment || segment.mode !== 'RM') return [];
  const spec = athlete?.specialtyMetrics || {};
  const lo = Number(segment.lowPct) || 0.7;
  const hi = Number(segment.highPct) || lo;
  const roundHalf = (kg) => Math.round(kg * 2) / 2;
  const lifts = [
    { key: 'rmClean', label: '上搏 / 高拉' },
    { key: 'rmSquat', label: '深蹲 / 1/4蹲' },
    { key: 'rmDeadlift', label: '硬舉 / RDL' },
    { key: 'rmBench', label: '臥推' },
  ];
  return lifts
    .filter((l) => Number(spec[l.key]) > 0)
    .map((l) => {
      const maxKg = Number(spec[l.key]);
      const loKg = roundHalf(maxKg * lo);
      const hiKg = roundHalf(maxKg * hi);
      return {
        key: l.key,
        label: l.label,
        maxKg,
        targetText: loKg === hiKg ? `${loKg} kg` : `${loKg}–${hiKg} kg`,
      };
    });
}

export function hasScheduledSessions(plan) {
  if (!plan || !Array.isArray(plan.days)) return false;
  return plan.days.some((d) => Number(d?.sessionCount) > 0 && Array.isArray(d?.sessions) && d.sessions.length > 0);
}
