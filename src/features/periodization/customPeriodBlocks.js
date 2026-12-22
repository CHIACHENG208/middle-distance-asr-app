/**
 * v6.0 教練自訂多高峰週期區塊引擎與 B 級賽微週期避峰模型
 *
 * 運動科學依據：
 * 1. Issurin (2010) Sports Med — Block Periodization & Residual Training Effects:
 *    兩場 A 級目標賽間隔 <= 8 週時，不宜退回一般準備期 (GPP)，應採「1 週恢復 (REC) -> 專項再銳化 (SPP/COMP) -> 二次減量 (TAPER)」。
 * 2. Mujika & Padilla (2003) MSSE — Scientific Bases for Precompetition Tapering:
 *    賽前 7–14 天減量期總量降至 45–70%、維持專項強度，可提升表現約 2–3%。
 * 3. Haugen et al. (2019, 2021) — 田徑次要熱身賽 (B 級賽) 微週期管理：
 *    B 級賽不進行雙週大減量，但賽前 48–72 小時應避開最大肌力、高衝擊增強式與極限速度耐力課表。
 */
import { JUMP_PROFILES } from '../../engine/core/periodization/periodRules';
import { addDaysToDateKey, getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;

export const CUSTOM_BLOCK_PHASES = [
  { id: 'GPP', label: '一般準備期 (GPP)', shortLabel: '一般準備', plannerPhase: 'GPP', tone: 'turf' },
  { id: 'SPP', label: '專項準備期 (SPP)', shortLabel: '專項準備', plannerPhase: 'SPP', tone: 'sand' },
  { id: 'COMP', label: '競賽高峰期 (COMP)', shortLabel: '競賽高峰', plannerPhase: 'COMP', tone: 'track' },
  { id: 'TAPER', label: '賽前減量期 (TAPER)', shortLabel: '賽前減量', plannerPhase: 'COMP', tone: 'track' },
  { id: 'REC', label: '賽後過渡恢復 (REC)', shortLabel: '過渡恢復', plannerPhase: 'SPP', tone: 'turf' },
];

export const BLOCK_PHASE_MAP = Object.fromEntries(CUSTOM_BLOCK_PHASES.map((p) => [p.id, p]));

export const BLOCK_GROUP_OPTIONS = [
  { id: 'all', label: '全隊通用' },
  { id: 'sprint', label: '短跑／欄架組' },
  { id: 'distance', label: '中長跑組' },
  { id: 'jumps', label: '跳部／田賽組' },
];

export const WAVE_PATTERNS = {
  '3:1': { id: '3:1', label: '3:1 節奏（練 3 週＋減量 1 週）', factors: [0.9, 1.0, 1.08, 0.65] },
  '2:1': { id: '2:1', label: '2:1 節奏（練 2 週＋減量 1 週）', factors: [0.95, 1.06, 0.68] },
  flat: { id: 'flat', label: '等量穩定推進', factors: [1.0] },
};

function parseUtcMs(iso) {
  if (!DATE_RE.test(String(iso || '').slice(0, 10))) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function isAPriorityCompetition(comp) {
  if (!comp) return false;
  const p = String(comp.priority || comp.level || '').toUpperCase();
  if (p === 'B' || p === 'C') return false;
  if (p === 'A') return true;
  return /全中運|全國|市中運|全中錦|錦標賽/.test(String(comp.name || ''));
}

export function profileToBlockGroupId(profile) {
  if (!profile) return 'all';
  if (JUMP_PROFILES.has(profile)) return 'jumps';
  if (['m800', 'm1500', 'd3000'].includes(profile)) return 'distance';
  return 'sprint';
}

export function normalizeCustomPeriodBlocks(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const startDate = String(item.startDate || '').slice(0, 10);
      const endDate = String(item.endDate || startDate).slice(0, 10);
      if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate) || startDate > endDate) return null;
      const phase = BLOCK_PHASE_MAP[item.phase] ? item.phase : 'GPP';
      const groupId = BLOCK_GROUP_OPTIONS.some((g) => g.id === item.groupId) ? item.groupId : 'all';
      const athleteIds = Array.isArray(item.athleteIds)
        ? [...new Set(item.athleteIds.map((x) => String(x || '').trim()).filter(Boolean))]
        : [];
      const wavePattern = WAVE_PATTERNS[item.wavePattern] ? item.wavePattern : '3:1';
      return {
        id: String(item.id || `pblk-${idx + 1}`),
        groupId,
        athleteIds,
        phase,
        label: String(item.label || BLOCK_PHASE_MAP[phase].shortLabel).trim().slice(0, 32),
        startDate,
        endDate,
        wavePattern,
        note: String(item.note || '').trim().slice(0, 120),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id));
}

/**
 * 依組別與選手名單篩選適用之賽事：
 * - 若賽事指定了 athleteIds（個別目標賽），僅對名單內選手生效（未指定選手視角時全部顯示）。
 * - 若賽事指定了 groupId，僅對該組別生效。
 */
export function filterCompetitionsForScope(
  competitions = [],
  { groupId = 'all', athleteIds = [] } = {}
) {
  const athSet = new Set((Array.isArray(athleteIds) ? athleteIds : []).map(String).filter(Boolean));
  return (Array.isArray(competitions) ? competitions : []).filter((c) => {
    if (!c) return false;
    const targetIds = Array.isArray(c.athleteIds)
      ? c.athleteIds.map(String).filter(Boolean)
      : [];
    if (targetIds.length > 0) {
      // 指定特定選手視角時，只保留包含該選手（或勾選名單交集）的賽事；全隊視角則保留顯示
      if (athSet.size > 0) {
        return targetIds.some((id) => athSet.has(id));
      }
      return true;
    }
    const cGroup = c.groupId || 'all';
    if (groupId && groupId !== 'all' && cGroup !== 'all' && cGroup !== groupId) {
      return false;
    }
    return true;
  });
}

export function countWeeksBetweenMondays(startIso, endIso) {
  const sMon = getMondayDateKey(startIso);
  const eMon = getMondayDateKey(endIso);
  const sMs = parseUtcMs(sMon);
  const eMs = parseUtcMs(eMon);
  if (sMs === null || eMs === null || eMs < sMs) return 1;
  return Math.floor((eMs - sMs) / (7 * DAY_MS)) + 1;
}

/**
 * 解析指定週一在教練自訂週期區塊中的定位
 * 優先序：個別選手專屬區塊 (athleteIds) > 組別專屬區塊 (groupId) > 全隊通用 ('all')
 */
export function resolveCustomBlockForWeek(
  weekStartIso,
  customBlocks = [],
  groupOrOptions = 'all'
) {
  const wkMon = getMondayDateKey(weekStartIso);
  const wkMs = parseUtcMs(wkMon);
  if (wkMs === null) return null;

  const opts =
    typeof groupOrOptions === 'string'
      ? { groupId: groupOrOptions, athleteIds: [] }
      : { groupId: groupOrOptions?.groupId || 'all', athleteIds: groupOrOptions?.athleteIds || [] };
  const groupId = opts.groupId || 'all';
  const athSet = new Set((Array.isArray(opts.athleteIds) ? opts.athleteIds : []).map(String).filter(Boolean));

  const blocks = normalizeCustomPeriodBlocks(customBlocks);
  if (!blocks.length) return null;

  const candidates = blocks.filter((b) => {
    const bStart = getMondayDateKey(b.startDate);
    const bEnd = getMondayDateKey(b.endDate);
    if (!(bStart <= wkMon && wkMon <= bEnd)) return false;

    const targetIds = Array.isArray(b.athleteIds) ? b.athleteIds : [];
    if (targetIds.length > 0) {
      // 選手專屬區塊：必須有指定選手視角且交集才命中
      return athSet.size > 0 && targetIds.some((id) => athSet.has(id));
    }
    return b.groupId === 'all' || b.groupId === groupId;
  });

  if (!candidates.length) return null;

  // 優先序：選手專屬(命中人數多者優先) > 組別專屬 > 全隊通用；同層級較晚起始日優先
  const scoreBlock = (b) => {
    const targetIds = Array.isArray(b.athleteIds) ? b.athleteIds : [];
    if (targetIds.length > 0) {
      const hits = targetIds.filter((id) => athSet.has(id)).length;
      return 200 + hits;
    }
    if (b.groupId === groupId && groupId !== 'all') return 100;
    return 0;
  };

  candidates.sort((a, b) => {
    const diff = scoreBlock(b) - scoreBlock(a);
    if (diff !== 0) return diff;
    return b.startDate.localeCompare(a.startDate);
  });

  const chosen = candidates[0];
  const spec = BLOCK_PHASE_MAP[chosen.phase] || BLOCK_PHASE_MAP.GPP;
  const startMon = getMondayDateKey(chosen.startDate);
  const startMs = parseUtcMs(startMon);
  const totalWeeks = countWeeksBetweenMondays(chosen.startDate, chosen.endDate);
  const weekInPhase = Math.max(1, Math.floor((wkMs - startMs) / (7 * DAY_MS)) + 1);

  const pattern = WAVE_PATTERNS[chosen.wavePattern] || WAVE_PATTERNS['3:1'];
  let waveMultiplier = pattern.factors[(weekInPhase - 1) % pattern.factors.length];
  let taperWeeksLeft = null;

  if (chosen.phase === 'TAPER') {
    taperWeeksLeft = Math.max(0, totalWeeks - weekInPhase);
    waveMultiplier = taperWeeksLeft === 0 ? 0.5 : 0.72;
  } else if (chosen.phase === 'REC') {
    waveMultiplier = 0.6;
  }

  return {
    block: chosen,
    code: chosen.phase,
    plannerPhase: spec.plannerPhase,
    label: chosen.label || spec.label,
    shortLabel: chosen.label || spec.shortLabel,
    tone: spec.tone,
    weekInPhase,
    totalWeeks,
    progressText: `第 ${weekInPhase}/${totalWeeks} 週`,
    wavePattern: chosen.wavePattern,
    waveMultiplier,
    isLightWeek: waveMultiplier < 0.8,
    isTaperWindow: chosen.phase === 'TAPER',
    taperWeeksLeft,
    afterMeet: chosen.phase === 'REC',
  };
}

/**
 * 偵測單週內的 A 級主賽事與 B/C 級次要賽事，供微週期 48–72h 避峰使用
 */
export function detectWeekMeets(weekStartIso, competitions = []) {
  const wkStart = getMondayDateKey(weekStartIso);
  const wkEnd = addDaysToDateKey(wkStart, 6);
  const startMs = parseUtcMs(wkStart);

  const inWeek = (Array.isArray(competitions) ? competitions : [])
    .filter((c) => {
      const d = String(c?.date || '').slice(0, 10);
      return DATE_RE.test(d) && d >= wkStart && d <= wkEnd;
    })
    .map((c) => {
      const dateIso = String(c.date).slice(0, 10);
      const dayIndex = Math.max(0, Math.min(6, Math.round((parseUtcMs(dateIso) - startMs) / DAY_MS)));
      const isA = isAPriorityCompetition(c);
      return {
        ...c,
        dateIso,
        dayIndex,
        raceAt: dayIndex * 24 + 8,
        isA,
      };
    })
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  const primaryAMeet = inWeek.find((c) => c.isA) || null;
  const secondaryBMeets = inWeek.filter((c) => !c.isA);
  const bMeetDaySet = new Set(secondaryBMeets.map((c) => c.dayIndex));

  return {
    allMeets: inWeek,
    primaryAMeet,
    secondaryBMeets,
    bMeetDaySet,
    firstBMeet: secondaryBMeets[0] || null,
    firstBMeetAt: secondaryBMeets[0]?.raceAt ?? null,
  };
}

/**
 * 偵測勾選的多位選手在本週是否有「不同的個人目標賽事或個人自訂週期」
 * 若有分歧，提醒教練分開排課（例如全中運達標組 vs 青年盃組）
 */
export function detectAthletePeriodDivergence(
  weekStartIso,
  customBlocks = [],
  competitions = [],
  athletes = []
) {
  if (!Array.isArray(athletes) || athletes.length < 2) {
    return { hasDivergence: false, groups: [] };
  }
  const buckets = new Map();
  for (const a of athletes) {
    if (!a?.id) continue;
    const blk = resolveCustomBlockForWeek(weekStartIso, customBlocks, {
      groupId: a.groupId || 'all',
      athleteIds: [a.id],
    });
    const scopedComps = filterCompetitionsForScope(competitions, {
      groupId: a.groupId || 'all',
      athleteIds: [a.id],
    }).filter((c) => String(c?.date || '').slice(0, 10) >= weekStartIso && isAPriorityCompetition(c));
    const nextA = scopedComps[0]?.name || '無指定主賽';
    const sig = blk ? `${blk.code}:${blk.label}` : `AUTO:${nextA}`;
    const label = blk ? `${blk.label} (${blk.progressText})` : `目標：${nextA}`;
    const prev = buckets.get(sig) || { sig, label, names: [] };
    prev.names.push(a.name || '選手');
    buckets.set(sig, prev);
  }
  const groups = [...buckets.values()];
  return { hasDivergence: groups.length > 1, groups };
}

/**
 * 偵測行事曆上的「停練日 (stop_practice)」，自動同步排除該日排課時段（支援組別與指定選手）
 */
export function detectStopPracticeDays(
  weekStartIso,
  teamCalendarEvents = [],
  { groupId = 'all', athleteIds = [] } = {}
) {
  const wkStart = getMondayDateKey(weekStartIso);
  const wkEnd = addDaysToDateKey(wkStart, 6);
  const startMs = parseUtcMs(wkStart);
  const athSet = new Set((Array.isArray(athleteIds) ? athleteIds : []).map(String).filter(Boolean));
  const daySet = new Set();
  const matchedEvents = [];

  for (const ev of Array.isArray(teamCalendarEvents) ? teamCalendarEvents : []) {
    if (!ev || ev.type !== 'stop_practice') continue;
    const targetIds = Array.isArray(ev.athleteIds) ? ev.athleteIds.map(String).filter(Boolean) : [];
    if (targetIds.length > 0 && (athSet.size === 0 || !targetIds.some((id) => athSet.has(id)))) {
      continue;
    }
    if (targetIds.length === 0 && groupId !== 'all' && ev.groupId && ev.groupId !== 'all' && ev.groupId !== groupId) {
      continue;
    }
    const s = String(ev.startDate || ev.date || '').slice(0, 10);
    const e = String(ev.endDate || s).slice(0, 10);
    if (!DATE_RE.test(s) || !DATE_RE.test(e) || e < wkStart || s > wkEnd) continue;
    matchedEvents.push(ev);
    const clampStart = s < wkStart ? wkStart : s;
    const clampEnd = e > wkEnd ? wkEnd : e;
    const d0 = Math.round((parseUtcMs(clampStart) - startMs) / DAY_MS);
    const d1 = Math.round((parseUtcMs(clampEnd) - startMs) / DAY_MS);
    for (let d = Math.max(0, d0); d <= Math.min(6, d1); d += 1) {
      daySet.add(d);
    }
  }

  return { daySet, events: matchedEvents };
}

function makeBlock({
  idSuffix,
  groupId = 'all',
  athleteIds = [],
  phase,
  label,
  startMonday,
  weeks,
  wavePattern = '3:1',
  note = '',
}) {
  const w = Math.max(1, Math.round(weeks));
  return {
    id: `pblk-${idSuffix}-${Date.now().toString(36).slice(-4)}`,
    groupId,
    athleteIds: Array.isArray(athleteIds) ? [...new Set(athleteIds.map(String).filter(Boolean))] : [],
    phase,
    label: label || BLOCK_PHASE_MAP[phase]?.shortLabel || phase,
    startDate: startMonday,
    endDate: addDaysToDateKey(startMonday, w * 7 - 1),
    wavePattern,
    note,
  };
}

/**
 * 智慧範本 1：接續目前已進行週數（解決「其實已練了好幾週，不想從第 1 週重算」）
 */
export function buildContinueProgressTemplate({
  currentWeekStart = todayTaipei(),
  currentPhase = 'GPP',
  completedWeeks = 5,
  remainingWeeks = 3,
  sppWeeks = 6,
  compWeeks = 3,
  taperWeeks = 2,
  groupId = 'all',
  athleteIds = [],
} = {}) {
  const wkMon = getMondayDateKey(currentWeekStart);
  const done = Math.max(0, Math.min(24, Math.round(Number(completedWeeks) || 0)));
  const rem = Math.max(1, Math.min(24, Math.round(Number(remainingWeeks) || 1)));
  const firstStart = addDaysToDateKey(wkMon, -done * 7);
  const blocks = [];
  let cursor = firstStart;

  blocks.push(
    makeBlock({
      idSuffix: 'cont-1',
      groupId,
      athleteIds,
      phase: currentPhase,
      startMonday: cursor,
      weeks: done + rem,
      note: `含先前已完成 ${done} 週`,
    })
  );
  cursor = addDaysToDateKey(cursor, (done + rem) * 7);

  if (currentPhase === 'GPP') {
    blocks.push(makeBlock({ idSuffix: 'cont-spp', groupId, athleteIds, phase: 'SPP', startMonday: cursor, weeks: sppWeeks }));
    cursor = addDaysToDateKey(cursor, sppWeeks * 7);
  }
  if (currentPhase === 'GPP' || currentPhase === 'SPP') {
    blocks.push(makeBlock({ idSuffix: 'cont-comp', groupId, athleteIds, phase: 'COMP', startMonday: cursor, weeks: compWeeks, wavePattern: '2:1' }));
    cursor = addDaysToDateKey(cursor, compWeeks * 7);
  }
  blocks.push(makeBlock({ idSuffix: 'cont-taper', groupId, athleteIds, phase: 'TAPER', startMonday: cursor, weeks: taperWeeks, wavePattern: 'flat' }));
  cursor = addDaysToDateKey(cursor, taperWeeks * 7);
  blocks.push(makeBlock({ idSuffix: 'cont-rec', groupId, athleteIds, phase: 'REC', startMonday: cursor, weeks: 1, wavePattern: 'flat' }));

  return normalizeCustomPeriodBlocks(blocks);
}

/**
 * 智慧範本 2：雙高峰賽季範本（如：市中運 + 全中運，兩場主賽間隔 <= 8 週時不退回 GPP）
 */
export function buildDualPeakSeasonTemplate({
  anchorWeekStart = todayTaipei(),
  competitions = [],
  groupId = 'all',
  athleteIds = [],
} = {}) {
  const baseMon = getMondayDateKey(anchorWeekStart);
  const scopedComps = filterCompetitionsForScope(competitions, { groupId, athleteIds });
  const futureAMeets = (Array.isArray(scopedComps) ? scopedComps : [])
    .filter((c) => DATE_RE.test(String(c?.date || '').slice(0, 10)) && isAPriorityCompetition(c))
    .map((c) => ({ ...c, mon: getMondayDateKey(String(c.date).slice(0, 10)) }))
    .filter((c) => c.mon >= baseMon)
    .sort((a, b) => a.mon.localeCompare(b.mon));

  const peak1Mon = futureAMeets[0]?.mon || addDaysToDateKey(baseMon, 10 * 7);
  const peak1Name = futureAMeets[0]?.name || '第一高峰主賽';
  const peak2Mon =
    futureAMeets.find((c) => c.mon > peak1Mon)?.mon || addDaysToDateKey(peak1Mon, 7 * 7);
  const peak2Name = futureAMeets.find((c) => c.mon > peak1Mon)?.name || '第二高峰主賽';

  const weeksToPeak1 = Math.max(2, countWeeksBetweenMondays(baseMon, peak1Mon));
  const blocks = [];
  let cursor = baseMon;

  const taper1 = weeksToPeak1 >= 4 ? 2 : 1;
  const prePeak1 = Math.max(1, weeksToPeak1 - taper1);
  const gppWeeks = prePeak1 >= 7 ? Math.floor(prePeak1 * 0.45) : 0;
  const spp1Weeks = Math.max(1, prePeak1 - gppWeeks - (prePeak1 >= 5 ? 2 : 0));
  const comp1Weeks = Math.max(0, prePeak1 - gppWeeks - spp1Weeks);

  if (gppWeeks > 0) {
    blocks.push(makeBlock({ idSuffix: 'dp-gpp', groupId, athleteIds, phase: 'GPP', startMonday: cursor, weeks: gppWeeks }));
    cursor = addDaysToDateKey(cursor, gppWeeks * 7);
  }
  if (spp1Weeks > 0) {
    blocks.push(makeBlock({ idSuffix: 'dp-spp1', groupId, athleteIds, phase: 'SPP', startMonday: cursor, weeks: spp1Weeks }));
    cursor = addDaysToDateKey(cursor, spp1Weeks * 7);
  }
  if (comp1Weeks > 0) {
    blocks.push(makeBlock({ idSuffix: 'dp-comp1', groupId, athleteIds, phase: 'COMP', startMonday: cursor, weeks: comp1Weeks, wavePattern: '2:1' }));
    cursor = addDaysToDateKey(cursor, comp1Weeks * 7);
  }
  blocks.push(
    makeBlock({
      idSuffix: 'dp-taper1',
      groupId,
      athleteIds,
      phase: 'TAPER',
      label: `${peak1Name}減量`,
      startMonday: cursor,
      weeks: taper1,
      wavePattern: 'flat',
    })
  );
  cursor = addDaysToDateKey(cursor, taper1 * 7);

  const gapWeeks = Math.max(2, countWeeksBetweenMondays(cursor, peak2Mon));
  blocks.push(
    makeBlock({
      idSuffix: 'dp-rec1',
      groupId,
      athleteIds,
      phase: 'REC',
      label: '賽後積極恢復',
      startMonday: cursor,
      weeks: 1,
      wavePattern: 'flat',
    })
  );
  cursor = addDaysToDateKey(cursor, 7);

  const remainToPeak2 = Math.max(1, gapWeeks - 1);
  const taper2 = remainToPeak2 >= 3 ? 2 : 1;
  const sharpenWeeks = Math.max(0, remainToPeak2 - taper2);
  if (sharpenWeeks > 0) {
    const spp2 = sharpenWeeks >= 3 ? sharpenWeeks - 1 : sharpenWeeks;
    const comp2 = sharpenWeeks - spp2;
      blocks.push(
        makeBlock({
          idSuffix: 'dp-spp2',
          groupId,
          athleteIds,
          phase: 'SPP',
          label: '專項調整期',
          startMonday: cursor,
          weeks: spp2,
          wavePattern: '2:1',
          note: '兩場大賽中間不退回一般準備期',
        })
      );
      cursor = addDaysToDateKey(cursor, spp2 * 7);
      if (comp2 > 0) {
        blocks.push(
          makeBlock({
            idSuffix: 'dp-comp2',
            groupId,
            athleteIds,
            phase: 'COMP',
            label: '賽前速度調整',
            startMonday: cursor,
            weeks: comp2,
            wavePattern: 'flat',
          })
        );
      cursor = addDaysToDateKey(cursor, comp2 * 7);
    }
  }

  blocks.push(
    makeBlock({
      idSuffix: 'dp-taper2',
      groupId,
      athleteIds,
      phase: 'TAPER',
      label: `${peak2Name}減量`,
      startMonday: cursor,
      weeks: taper2,
      wavePattern: 'flat',
    })
  );
  cursor = addDaysToDateKey(cursor, taper2 * 7);
  blocks.push(
    makeBlock({
      idSuffix: 'dp-rec2',
      groupId,
      athleteIds,
      phase: 'REC',
      label: '賽季過渡休整',
      startMonday: cursor,
      weeks: 2,
      wavePattern: 'flat',
    })
  );

  return normalizeCustomPeriodBlocks(blocks);
}
