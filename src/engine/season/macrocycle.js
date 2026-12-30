/** 年度和學期的大週期，賽前 2 週減量 */
import { todayTaipei } from '../../utils/taipeiDate';
import { DAY_MS, addDaysIso, formatIsoDateUtc, getMondayUtc, parseIsoDateUtc } from './dates';

export const MACRO_PHASE_SPECS = {
  GPP: {
    code: 'GPP',
    name: '鍛鍊期（一般準備）',
    shortLabel: '鍛鍊期',
    tone: 'turf',
    mix: [
      { label: '基礎體能／有氧', pct: 40 },
      { label: '肌力與核心', pct: 25 },
      { label: '速度與基本技術', pct: 20 },
      { label: '專項耐力', pct: 15 },
    ],
    summary: '把有氧、肌力和基本動作打好，強度不要太高。',
  },
  SPP: {
    code: 'SPP',
    name: '強化期（專項準備）',
    shortLabel: '強化期',
    tone: 'sand',
    mix: [
      { label: '速度／爆發力', pct: 30 },
      { label: '專項技術', pct: 20 },
      { label: '專項體能', pct: 30 },
      { label: '恢復與輔助', pct: 20 },
    ],
    summary: '開始跑比賽配速和全程助跑，練速度耐力。',
  },
  COMP: {
    code: 'COMP',
    name: '比賽期',
    shortLabel: '比賽期',
    tone: 'sand',
    mix: [
      { label: '專項強度', pct: 40 },
      { label: '專項技術', pct: 20 },
      { label: '維持性體能', pct: 20 },
      { label: '主動恢復', pct: 20 },
    ],
    summary: '以比賽配速與全程技術為主，肌力與有氧維持即可；賽前兩週才開始減量。',
  },
  TAPER_2: {
    code: 'TAPER_2',
    name: '賽前減量（比賽前一週）',
    shortLabel: '減量週',
    tone: 'track',
    volumePct: '70%',
    intensityPct: '95–100%',
    taperDirective: '比賽前一週（小量大強度）：總量降到約 70%，保留短趟比賽配速或全助跑的強度，次數不減。',
    mix: [
      { label: '比賽配速／爆發', pct: 35 },
      { label: '起跑／步點', pct: 25 },
      { label: '短距離加速', pct: 10 },
      { label: '恢復伸展', pct: 30 },
    ],
    summary: '減量不減強度，重點在動作流暢與完全恢復。',
  },
  TAPER_1: {
    code: 'TAPER_1',
    name: '比賽週（小量中上強度）',
    shortLabel: '比賽週',
    tone: 'track',
    volumePct: '45%',
    intensityPct: '85–95%',
    taperDirective: '比賽週（小量中上強度）：總量降到約 45%，跑一點短距離、量步點、熟悉檢錄流程，不做重的重訓，也不練新動作。',
    mix: [
      { label: '漸速跑', pct: 25 },
      { label: '起跑／步點確認', pct: 25 },
      { label: '動態活動度', pct: 15 },
      { label: '休息', pct: 35 },
    ],
    summary: '睡飽、吃夠，熟悉比賽當天的熱身流程。',
  },
  TRANS: {
    code: 'TRANS',
    name: '過渡期（賽後恢復）',
    shortLabel: '過渡期',
    tone: 'turf',
    mix: [
      { label: '積極恢復慢跑', pct: 45 },
      { label: '交叉活動度／遊戲', pct: 35 },
      { label: '傷病篩檢與檢討', pct: 20 },
    ],
    summary: '比完賽先休息，再重新測驗，準備下一階段。',
  },
};

/**
 * 模組 5：判定單一週次相對於目標賽事群的大週期階段與賽前 2 週減量規則
 * v6.0 升級：
 *  1. 雙高峰銜接（Issurin 2010）：兩場 A 級目標賽間隔 <= 9 週時，賽後僅排 1 週過渡恢復 (TRANS)，隨後直接進入 SPP/COMP，不退回 GPP。
 *  2. B 級熱身賽不觸發賽後 2 週 TRANS 過渡期，避免干擾主賽備戰節奏。
 */
function isPrimaryAMeet(c) {
  if (!c) return false;
  const p = String(c.priority || c.level || '').toUpperCase();
  if (p === 'B' || p === 'C') return false;
  if (p === 'A') return true;
  return /全中運|全國|市中運|全中錦|錦標賽/.test(c.name || '');
}

export function getCurrentWeekMacroPhase(weekStartIso, competitions = []) {
  const wkDate = parseIsoDateUtc(weekStartIso);
  if (!wkDate) {
    return {
      ...MACRO_PHASE_SPECS.SPP,
      targetCompetition: null,
      daysToMeet: null,
      weeksToMeet: null,
      isTaperWindow: false,
    };
  }

  const validComps = (Array.isArray(competitions) ? competitions : [])
    .map((c) => {
      const dt = parseIsoDateUtc(c?.date);
      return dt ? { ...c, _dt: dt, _monday: getMondayUtc(dt), _isA: isPrimaryAMeet(c) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a._dt - b._dt);

  if (validComps.length === 0) {
    return {
      ...MACRO_PHASE_SPECS.SPP,
      targetCompetition: null,
      daysToMeet: null,
      weeksToMeet: null,
      isTaperWindow: false,
    };
  }

  // 優先尋找本週或未來的重點賽事（A 級主賽事優先）
  const futureOrThisWeek = validComps.filter((c) => c._monday >= wkDate);
  const recentPast = validComps.filter((c) => c._monday < wkDate);

  const primaryFutureA = futureOrThisWeek.find(
    (c) => c._isA && Math.round((c._monday - wkDate) / (7 * DAY_MS)) <= 16
  );
  const recentPastA = [...recentPast].reverse().find((c) => c._isA) || null;
  // 若沒有任何 A 級賽標記（例如只填了一場未標等級的比賽），將最近賽事視為主要賽事以維持向下相容
  const hasAnyAMeet = validComps.some((c) => c._isA);
  const lastMajorComp = hasAnyAMeet ? recentPastA : recentPast[recentPast.length - 1] || null;
  const nextComp = primaryFutureA || futureOrThisWeek[0] || null;

  const weeksSinceLastMajor = lastMajorComp
    ? Math.round((wkDate - lastMajorComp._monday) / (7 * DAY_MS))
    : null;
  const weeksToNext = nextComp
    ? Math.round((nextComp._monday - wkDate) / (7 * DAY_MS))
    : null;
  const aToAGapWeeks =
    recentPastA && primaryFutureA
      ? Math.round((primaryFutureA._monday - recentPastA._monday) / (7 * DAY_MS))
      : null;
  const isDualPeakBridge = aToAGapWeeks !== null && aToAGapWeeks <= 9;

  // 剛比完大賽：雙高峰銜接期僅休 1 週即進入專項再銳化；一般賽後則休 1–2 週
  const maxTransWeeks = isDualPeakBridge ? 1 : 2;
  if (
    weeksSinceLastMajor !== null &&
    weeksSinceLastMajor >= 1 &&
    weeksSinceLastMajor <= maxTransWeeks &&
    (weeksToNext === null || weeksToNext > 2)
  ) {
    return {
      ...MACRO_PHASE_SPECS.TRANS,
      targetCompetition: nextComp || lastMajorComp,
      daysToMeet: nextComp ? Math.round((nextComp._dt - wkDate) / DAY_MS) : null,
      weeksToMeet: weeksToNext,
      isTaperWindow: false,
      isDualPeakBridge,
    };
  }

  const anchor = primaryFutureA || nextComp || lastMajorComp || validComps[validComps.length - 1];
  const weeksDiff = Math.round((anchor._monday - wkDate) / (7 * DAY_MS));
  const daysDiff = Math.round((anchor._dt - wkDate) / DAY_MS);

  let spec = MACRO_PHASE_SPECS.GPP;
  let isTaperWindow = false;

  if (weeksDiff < 0) {
    spec = weeksDiff >= -2 ? MACRO_PHASE_SPECS.TRANS : MACRO_PHASE_SPECS.GPP;
  } else if (weeksDiff === 0) {
    spec = MACRO_PHASE_SPECS.TAPER_1;
    isTaperWindow = true;
  } else if (weeksDiff === 1) {
    spec = MACRO_PHASE_SPECS.TAPER_2;
    isTaperWindow = true;
  } else if (weeksDiff <= 3) {
    spec = MACRO_PHASE_SPECS.COMP;
  } else if (weeksDiff <= 8 || isDualPeakBridge) {
    // Issurin (2010)：兩場 A 賽間隔 <= 9 週時，不退回 GPP，直接維持 SPP 專項準備／再銳化
    spec = MACRO_PHASE_SPECS.SPP;
  } else {
    spec = MACRO_PHASE_SPECS.GPP;
  }

  return {
    ...spec,
    targetCompetition: {
      id: anchor.id,
      name: anchor.name,
      date: anchor.date,
      location: anchor.location || '',
      priority: anchor.priority || 'A',
    },
    daysToMeet: daysDiff,
    weeksToMeet: weeksDiff,
    isTaperWindow,
    isDualPeakBridge,
  };
}

/**
 * 模組 5：展開整學期／賽季 16–52 週時間軸（支援教練自訂週期區塊覆蓋）
 */
export function buildSeasonMacrocycle(
  activeWeekStartIso,
  competitions = [],
  totalWeeks = 16,
  options = {}
) {
  const { resolveCustomBlock = null } = options || {};
  // 未指定週次時以台北「今天」為基準，避免週一 00:00–08:00 取到上週
  const baseDate = parseIsoDateUtc(activeWeekStartIso) || parseIsoDateUtc(todayTaipei());
  const mondayBase = formatIsoDateUtc(getMondayUtc(baseDate));
  const leadBackWeeks = Number.isFinite(options?.leadBackWeeks) ? options.leadBackWeeks : 3;
  // 往前顯示 leadBackWeeks 週、往後展開至 totalWeeks 週，讓教練一眼看清前後脈絡與大賽落點
  const startWeek = addDaysIso(mondayBase, -leadBackWeeks * 7);

  const compMondayMap = new Map();
  for (const c of Array.isArray(competitions) ? competitions : []) {
    const dt = parseIsoDateUtc(c?.date);
    if (!dt) continue;
    const mon = formatIsoDateUtc(getMondayUtc(dt));
    const list = compMondayMap.get(mon) || [];
    list.push(c);
    compMondayMap.set(mon, list);
  }

  const weeks = [];
  for (let i = 0; i < totalWeeks; i += 1) {
    const wkIso = addDaysIso(startWeek, i * 7);
    const autoPhase = getCurrentWeekMacroPhase(wkIso, competitions);
    const customBlk = typeof resolveCustomBlock === 'function' ? resolveCustomBlock(wkIso) : null;
    const meetsInWeek = compMondayMap.get(wkIso) || [];
    weeks.push({
      index: i + 1,
      weekStart: wkIso,
      shortDate: wkIso.slice(5).replace('-', '/'),
      isCurrentActive: wkIso === mondayBase,
      phaseCode: customBlk ? customBlk.code : autoPhase.code,
      shortLabel:
        meetsInWeek.length > 0
          ? '比賽日'
          : customBlk
            ? `${customBlk.shortLabel} ${customBlk.weekInPhase}/${customBlk.totalWeeks}`
            : autoPhase.shortLabel,
      tone: meetsInWeek.length > 0 ? 'track' : customBlk ? customBlk.tone : autoPhase.tone,
      isTaperWindow: customBlk ? customBlk.isTaperWindow : autoPhase.isTaperWindow,
      isLightWeek: customBlk ? customBlk.isLightWeek : false,
      weeksToMeet: autoPhase.weeksToMeet,
      meets: meetsInWeek,
      customBlock: customBlk,
    });
  }

  const autoActive = getCurrentWeekMacroPhase(mondayBase, competitions);
  const activeCustom = typeof resolveCustomBlock === 'function' ? resolveCustomBlock(mondayBase) : null;
  const activePhase = activeCustom
    ? {
        ...autoActive,
        code: activeCustom.code,
        name: `${activeCustom.label}・${activeCustom.progressText}`,
        shortLabel: activeCustom.shortLabel,
        tone: activeCustom.tone,
        isTaperWindow: activeCustom.isTaperWindow,
        customBlock: activeCustom,
      }
    : autoActive;

  return {
    activeWeekStart: mondayBase,
    activePhase,
    weeks,
  };
}
