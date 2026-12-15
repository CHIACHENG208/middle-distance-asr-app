/**
 * 賽季大週期規劃、比賽日檢錄倒推熱身與官方賽事成績／達標門檻引擎 (v3.3)
 * 涵蓋：
 *  - 模組 5：年度／學期大週期甘特圖（鍛鍊期／強化期／比賽期／過渡期）與賽前 4 週減量導引
 *  - 模組 6：選手端「比賽日模式」檢錄倒推個人化熱身時間軸與教練 3 條賽中提示
 *  - 模組 7：官方賽事成績解析、風速合規判定 (≤ +2.0 m/s)、PB/SB 標記、達標差距（秒／cm）與隊內 PB 牆
 */

import { todayTaipei } from '../utils/taipeiDate';

const DAY_MS = 86400000;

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
    summary: '累積有氧底盤、肌腱剛性與動作技術穩定度，控制高強度神經消耗。',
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
    summary: '拉高專項配速與全程助跑強度，強化速度耐力與技術轉換效率。',
  },
  TAPER_4: {
    code: 'TAPER_4',
    name: '賽前減量 T-4 週（高峰轉折）',
    shortLabel: '賽前4週',
    tone: 'sand',
    volumePct: '90–95%',
    intensityPct: '95%',
    taperDirective: '賽前 4 週（高峰轉折）：維持 90–95% 訓練量與 95% 專項強度，可安排最後一次專項模擬測驗。',
    mix: [
      { label: '速度／專項強度', pct: 35 },
      { label: '專項技術步點', pct: 25 },
      { label: '維持性體能', pct: 20 },
      { label: '主動恢復', pct: 20 },
    ],
    summary: '完成大賽前最後高峰刺激，準備進入三週階梯式減量。',
  },
  TAPER_3: {
    code: 'TAPER_3',
    name: '賽前減量 T-3 週（首次卸載）',
    shortLabel: '賽前3週',
    tone: 'sand',
    volumePct: '75–80%',
    intensityPct: '95%',
    taperDirective: '賽前 3 週（首次減量）：總跑量與觸地量下調至 75–80%，維持 95% 比賽強度並拉長組間休息。',
    mix: [
      { label: '高品質速度', pct: 35 },
      { label: '專項技術確認', pct: 25 },
      { label: '輕量肌力功率', pct: 15 },
      { label: '恢復與睡眠', pct: 25 },
    ],
    summary: '開始削減總量、保留高神經徵召品質，切勿因體感變輕而自行加量。',
  },
  TAPER_2: {
    code: 'TAPER_2',
    name: '比賽期 T-2 週（小量大強度）',
    shortLabel: '倒數2週',
    tone: 'track',
    volumePct: '60–65%',
    intensityPct: '95–100%',
    taperDirective: '倒數 2 週（小量大強度）：總量降至 60–65%，保留短趟比賽配速／全助跑高強度刺激，全面卸除累積疲勞。',
    mix: [
      { label: '比賽配速／爆發', pct: 35 },
      { label: '起跑／步點精修', pct: 25 },
      { label: '神經激活', pct: 10 },
      { label: '恢復伸展', pct: 30 },
    ],
    summary: '小量大強度黃金超補償窗口，重點在動作流暢與完全恢復。',
  },
  TAPER_1: {
    code: 'TAPER_1',
    name: '比賽週 T-1（小量中上強度）',
    shortLabel: '比賽週',
    tone: 'track',
    volumePct: '40–50%',
    intensityPct: '85–95%',
    taperDirective: '倒數 1 週／比賽週（小量中上強度）：總量降至 40–50%，以短距離神經喚醒、步點丈量與檢錄節奏為主，禁止力竭重訓與新動作。',
    mix: [
      { label: '神經喚醒漸速', pct: 25 },
      { label: '起跑／步點確認', pct: 25 },
      { label: '動態活動度', pct: 15 },
      { label: '完全恢復儲能', pct: 35 },
    ],
    summary: '確保中樞神經與肌糖原滿載上場，專注睡眠與比賽日熱身節奏。',
  },
  TRANS: {
    code: 'TRANS',
    name: '過渡期（賽後積極恢復）',
    shortLabel: '過渡期',
    tone: 'turf',
    mix: [
      { label: '積極恢復慢跑', pct: 45 },
      { label: '交叉活動度／遊戲', pct: 35 },
      { label: '傷病篩檢與檢討', pct: 20 },
    ],
    summary: '大賽後身心卸載與組織修復，重新檢測基準以銜接下一週期。',
  },
};

export const DEFAULT_RACE_DAY_CUES = {
  sprint: [
    '起跑前 30m 保持低頭推蹬加速，勿急著抬頭挺身。',
    '中段極速放鬆肩膀與下巴，維持高步頻前側擺腿。',
    '壓線前維持核心穩定直衝過終點後 5 公尺，不提前減速。',
  ],
  jumps: [
    '前 6 步穩定推蹬建立節奏，通過第 14 步 MARK 後不刻意跨大步。',
    '倒數第 2 步微降重心、最後一步積極扒地快速起跳，眼睛看向前上方。',
    '若遇逆風／順風超過 1.5 m/s，依教練指示微調起跑標記 ±15–25 cm，不低頭看起跳板。',
  ],
  distance: [
    '起跑前 200m 按預定目標秒數卡位，切勿被領跑集團帶爆前段配速。',
    '中段緊貼前車擋風、維持輕鬆擺臂與穩定步頻，過彎不外繞多跑第 2 道。',
    '最後 300m 提前啟動擺臂加速，進入直道全力衝刺到底。',
  ],
};

export const DEFAULT_QUALIFYING_STANDARDS = [
  { id: 'std-b-100m', label: '全中運國男參賽標準', sex: 'male', event: '100m', mark: '11.45' },
  { id: 'std-g-100m', label: '全中運國女參賽標準', sex: 'female', event: '100m', mark: '12.90' },
  { id: 'std-b-200m', label: '全中運國男參賽標準', sex: 'male', event: '200m', mark: '23.30' },
  { id: 'std-g-200m', label: '全中運國女參賽標準', sex: 'female', event: '200m', mark: '26.80' },
  { id: 'std-b-400m', label: '全中運國男參賽標準', sex: 'male', event: '400m', mark: '52.80' },
  { id: 'std-g-400m', label: '全中運國女參賽標準', sex: 'female', event: '400m', mark: '1:01.50' },
  { id: 'std-b-800m', label: '全中運國男參賽標準', sex: 'male', event: '800m', mark: '2:04.00' },
  { id: 'std-g-800m', label: '全中運國女參賽標準', sex: 'female', event: '800m', mark: '2:24.50' },
  { id: 'std-b-1500m', label: '全中運國男參賽標準', sex: 'male', event: '1500m', mark: '4:20.00' },
  { id: 'std-g-1500m', label: '全中運國女參賽標準', sex: 'female', event: '1500m', mark: '5:02.00' },
  { id: 'std-b-3000m', label: '全中運國男參賽標準', sex: 'male', event: '3000m', mark: '9:35.00' },
  { id: 'std-g-3000m', label: '全中運國女參賽標準', sex: 'female', event: '3000m', mark: '11:10.00' },
  { id: 'std-b-110mh', label: '全中運國男參賽標準', sex: 'male', event: '110mH', mark: '15.40' },
  { id: 'std-g-100mh', label: '全中運國女參賽標準', sex: 'female', event: '100mH', mark: '15.60' },
  { id: 'std-b-lj', label: '全中運國男參賽標準', sex: 'male', event: '跳遠', mark: '6.35' },
  { id: 'std-g-lj', label: '全中運國女參賽標準', sex: 'female', event: '跳遠', mark: '5.10' },
  { id: 'std-b-hj', label: '全中運國男參賽標準', sex: 'male', event: '跳高', mark: '1.81' },
  { id: 'std-g-hj', label: '全中運國女參賽標準', sex: 'female', event: '跳高', mark: '1.55' },
  { id: 'std-b-tj', label: '全中運國男參賽標準', sex: 'male', event: '三級跳', mark: '12.90' },
];

function parseIsoDateUtc(isoStr) {
  if (!isoStr) return null;
  const clean = String(isoStr).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

function formatIsoDateUtc(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

function getMondayUtc(dateObj) {
  const d = new Date(dateObj.getTime());
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function addDaysIso(isoStr, days) {
  const d = parseIsoDateUtc(isoStr);
  if (!d) return isoStr;
  d.setUTCDate(d.getUTCDate() + days);
  return formatIsoDateUtc(d);
}

/**
 * 模組 5：判定單一週次相對於目標賽事群的大週期階段與賽前 4 週減量規則
 */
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
      return dt ? { ...c, _dt: dt, _monday: getMondayUtc(dt) } : null;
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

  // 優先尋找本週或未來的重點賽事（A 級主賽事優先，若距離超過 18 週但中間有近程賽則取近程賽）
  const futureOrThisWeek = validComps.filter((c) => c._monday >= wkDate);
  const recentPast = validComps.filter((c) => c._monday < wkDate);

  // 檢查是否剛比完大賽 1–2 週內（且未來 3 週內沒有緊接下一場主賽）→ 過渡期
  const lastComp = recentPast[recentPast.length - 1];
  const nextComp = futureOrThisWeek[0] || null;
  const weeksSinceLast = lastComp
    ? Math.round((wkDate - lastComp._monday) / (7 * DAY_MS))
    : null;
  const weeksToNext = nextComp
    ? Math.round((nextComp._monday - wkDate) / (7 * DAY_MS))
    : null;

  if (
    weeksSinceLast !== null &&
    weeksSinceLast >= 1 &&
    weeksSinceLast <= 2 &&
    (weeksToNext === null || weeksToNext > 4)
  ) {
    return {
      ...MACRO_PHASE_SPECS.TRANS,
      targetCompetition: nextComp || lastComp,
      daysToMeet: nextComp ? Math.round((nextComp._dt - wkDate) / DAY_MS) : null,
      weeksToMeet: weeksToNext,
      isTaperWindow: false,
    };
  }

  // 鎖定目標賽事：若有未來 A 級重點賽且在 16 週內優先對齊，否則取最近一場未來賽事
  const primaryFutureA = futureOrThisWeek.find(
    (c) =>
      (c.priority === 'A' || c.level === 'A' || /全中運|全國|市中運|錦標賽/.test(c.name || '')) &&
      Math.round((c._monday - wkDate) / (7 * DAY_MS)) <= 16
  );
  const anchor = primaryFutureA || nextComp || lastComp;
  const weeksDiff = Math.round((anchor._monday - wkDate) / (7 * DAY_MS));
  const daysDiff = Math.round((anchor._dt - wkDate) / DAY_MS);

  let spec = MACRO_PHASE_SPECS.GPP;
  let isTaperWindow = false;

  if (weeksDiff < 0) {
    spec = weeksDiff >= -2 ? MACRO_PHASE_SPECS.TRANS : MACRO_PHASE_SPECS.GPP;
  } else if (weeksDiff <= 1) {
    spec = MACRO_PHASE_SPECS.TAPER_1;
    isTaperWindow = true;
  } else if (weeksDiff === 2) {
    spec = MACRO_PHASE_SPECS.TAPER_2;
    isTaperWindow = true;
  } else if (weeksDiff === 3) {
    spec = MACRO_PHASE_SPECS.TAPER_3;
    isTaperWindow = true;
  } else if (weeksDiff === 4) {
    spec = MACRO_PHASE_SPECS.TAPER_4;
    isTaperWindow = true;
  } else if (weeksDiff <= 10) {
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
  };
}

/**
 * 模組 5：展開整學期／賽季 16 週大週期甘特圖時間軸
 */
export function buildSeasonMacrocycle(activeWeekStartIso, competitions = [], totalWeeks = 16) {
  // 未指定週次時以台北「今天」為基準，避免週一 00:00–08:00 取到上週
  const baseDate = parseIsoDateUtc(activeWeekStartIso) || parseIsoDateUtc(todayTaipei());
  const mondayBase = formatIsoDateUtc(getMondayUtc(baseDate));
  // 往前顯示 3 週、往後展開至 totalWeeks 週，讓教練一眼看清前後脈絡與大賽落點
  const startWeek = addDaysIso(mondayBase, -3 * 7);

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
    const phaseInfo = getCurrentWeekMacroPhase(wkIso, competitions);
    const meetsInWeek = compMondayMap.get(wkIso) || [];
    weeks.push({
      index: i + 1,
      weekStart: wkIso,
      shortDate: wkIso.slice(5).replace('-', '/'),
      isCurrentActive: wkIso === mondayBase,
      phaseCode: phaseInfo.code,
      shortLabel: meetsInWeek.length > 0 ? '比賽日' : phaseInfo.shortLabel,
      tone: meetsInWeek.length > 0 ? 'track' : phaseInfo.tone,
      isTaperWindow: phaseInfo.isTaperWindow,
      weeksToMeet: phaseInfo.weeksToMeet,
      meets: meetsInWeek,
    });
  }

  const activePhase = getCurrentWeekMacroPhase(mondayBase, competitions);
  return {
    activeWeekStart: mondayBase,
    activePhase,
    weeks,
  };
}

function formatMinutesToClock(totalMins) {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * 模組 6：選手端「比賽日模式」檢錄倒推個人化熱身時間軸
 */
export function computeRaceDayTimeline({
  raceTime = '14:30',
  callRoomLeadMin = 20,
  groupId = 'sprint',
  eventName = '100m',
  customCues = null,
  hasTechMarks = false,
} = {}) {
  const match = String(raceTime || '14:30').match(/^(\d{1,2}):(\d{2})$/);
  const hh = match ? Math.min(23, Math.max(0, Number(match[1]))) : 14;
  const mm = match ? Math.min(59, Math.max(0, Number(match[2]))) : 30;
  const gunMinutes = hh * 60 + mm;
  const callLead = Math.min(60, Math.max(10, Number(callRoomLeadMin) || 20));

  const resolvedGroup =
    groupId === 'jumps' || /跳/.test(eventName)
      ? 'jumps'
      : groupId === 'sprint' || /^(60|100|200|400|100mH|110mH|400mH)/i.test(eventName) || /欄|接力/.test(eventName)
        ? 'sprint'
        : 'distance';

  const specStageDetail =
    resolvedGroup === 'jumps'
      ? `換穿跳部釘鞋 ＋ ${hasTechMarks ? '對照手機專屬場邊標記拉尺丈量步點' : '拉皮尺確認全助跑步點'} ＋ 短助跑起跳 1–2 次`
      : resolvedGroup === 'sprint'
        ? '換穿短跑釘鞋 ＋ 漸速跑 40–60m × 2–3 趟 ＋ 起跑器／過欄前 2 欄反應確認'
        : '換穿比賽鞋 ＋ 目標比賽配速漸速跑 80–100m × 2–3 趟（開肺喚醒不堆積乳酸）';

  const nodes = [
    {
      id: 'wakeup',
      offsetMin: -(callLead + 50),
      clock: formatMinutesToClock(gunMinutes - (callLead + 50)),
      tag: `T-${callLead + 50}m`,
      title: '進場喚醒與滾筒動態伸展',
      detail: '確認號碼布四角別妥、釘鞋釘長合規、補充小口電解質水並活動髖踝關節。',
      critical: false,
    },
    {
      id: 'jog_drills',
      offsetMin: -(callLead + 30),
      clock: formatMinutesToClock(gunMinutes - (callLead + 30)),
      tag: `T-${callLead + 30}m`,
      title: '慢跑熱身 10 分鐘 ＋ 田徑馬克操',
      detail: '慢跑至身體微出汗後執行 A-Skip、B-Skip、高抬腿與動態擺腿，拉升神經肌肉溫度。',
      critical: false,
    },
    {
      id: 'spikes_strides',
      offsetMin: -(callLead + 15),
      clock: formatMinutesToClock(gunMinutes - (callLead + 15)),
      tag: `T-${callLead + 15}m`,
      title: '換釘鞋與專項速度／步點確認',
      detail: specStageDetail,
      critical: false,
    },
    {
      id: 'call_room',
      offsetMin: -callLead,
      clock: formatMinutesToClock(gunMinutes - callLead),
      tag: `T-${callLead}m 檢錄`,
      title: '準時抵達檢錄處報到（Call Room）',
      detail: '攜帶選手證／號碼布報到，檢錄等待時務必穿上外套長褲保溫，原地小跳維持體溫。',
      critical: true,
    },
    {
      id: 'track_entry',
      offsetMin: -5,
      clock: formatMinutesToClock(gunMinutes - 5),
      tag: 'T-5m',
      title: '進場最後專注與深呼吸定錨',
      detail: '脫除外衣、踩穩起跑器或確認助跑起點標記，默念下方 3 條賽中技術提示。',
      critical: false,
    },
    {
      id: 'gun_start',
      offsetMin: 0,
      clock: formatMinutesToClock(gunMinutes),
      tag: 'T-0 起賽',
      title: `${eventName || '專項'} 正式起賽／第一跳`,
      detail: '相信平日訓練節奏，全神貫注執行技術動作！',
      critical: true,
    },
  ];

  const cues =
    Array.isArray(customCues) && customCues.filter(Boolean).length > 0
      ? customCues.filter(Boolean).slice(0, 3)
      : DEFAULT_RACE_DAY_CUES[resolvedGroup] || DEFAULT_RACE_DAY_CUES.distance;

  return {
    raceTime: formatMinutesToClock(gunMinutes),
    callRoomLeadMin: callLead,
    callRoomClock: formatMinutesToClock(gunMinutes - callLead),
    resolvedGroup,
    eventName: eventName || '專項',
    nodes,
    coachCues: cues,
  };
}

// ==========================================
// 模組 7：官方賽事成績解析、風速合規、PB/SB 與達標差距
// ==========================================

export function isFieldDistanceEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  return /跳遠|三級跳|跳高|撐竿跳|鉛球|鐵餅|標槍|鏈球|壘球|\b(lj|tj|hj|pv|sp|dt|jt|ht)\b/.test(s);
}

export function isCombinedPointsEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  return /全能|十項|七項|五項|\b(dec|hep|pent)\b/.test(s);
}

export function isHigherBetterEvent(event = '') {
  return isFieldDistanceEvent(event) || isCombinedPointsEvent(event);
}

export function isWindAffectedEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  if (/400/.test(s)) return false;
  return /^(60m|100m|200m|100mh|110mh)$/.test(s) || /100m欄|110m欄|跳遠|三級跳|\b(lj|tj)\b/.test(s);
}

/**
 * 將成績字串（如 "11.42", "4:15.30", "2'05\"40", "6.18m"）轉為可比較數值（秒或公尺）
 */
export function parseAthleticMark(rawMark, event = '') {
  if (rawMark === null || rawMark === undefined) return null;
  const str = String(rawMark).trim();
  if (!str) return null;

  // 分:秒 格式 (4:15.30 或 4'15"30 或 4分15秒30)
  const colonMatch = str.match(/^(\d+)\s*[:'分]\s*(\d+(?:\.\d+)?)\s*["秒]?$/);
  if (colonMatch) {
    const mins = Number(colonMatch[1]);
    const secs = Number(colonMatch[2]);
    if (Number.isFinite(mins) && Number.isFinite(secs)) {
      return Number((mins * 60 + secs).toFixed(2));
    }
  }

  const splitQuote = str.match(/^(\d+)'(\d+)"(\d+)$/);
  if (splitQuote) {
    const mins = Number(splitQuote[1]);
    const secs = Number(`${splitQuote[2]}.${splitQuote[3]}`);
    return Number((mins * 60 + secs).toFixed(2));
  }

  // 純秒數或公尺（移除尾端 s / m / 公尺 / 秒）
  const cleaned = str
    .replace(/公尺|秒/g, '')
    .replace(/[smSM]$/g, '')
    .replace('"', '.')
    .trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;

  // 若為田賽且輸入 > 50（例如 618 代表 618cm），且非標槍／鐵餅／鏈球，不自動亂除，僅對跳高/跳遠明顯公分值 (130~900) 轉換
  if (/跳高|跳遠/.test(event) && num >= 110 && num <= 950) {
    return Number((num / 100).toFixed(2));
  }

  return Number(num.toFixed(2));
}

export function formatAthleticMark(val, event = '') {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '--';
  if (isCombinedPointsEvent(event)) {
    return `${Math.round(num)} 分`;
  }
  if (isFieldDistanceEvent(event)) {
    return `${num.toFixed(2)}m`;
  }
  if (num >= 75) {
    const mins = Math.floor(num / 60);
    const secs = (num - mins * 60).toFixed(2).padStart(5, '0');
    return `${mins}:${secs}`;
  }
  return `${num.toFixed(2)}s`;
}

export function normalizeEventKey(event = '') {
  const base = String(event || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/公尺/g, 'm')
    .replace(/跨欄|欄架/g, '欄')
    .replace(/^110m欄$/i, '110mH')
    .replace(/^100m欄$/i, '100mH')
    .replace(/^400m欄$/i, '400mH')
    .replace(/^2000mSC$/i, '2000m障礙')
    .replace(/^3000mW$/i, '3000m競走')
    .replace(/^mixed4x100m$/i, '4x100m混合接力')
    .replace(/^mixed4x400m$/i, '4x400m混合接力')
    .replace(/^4x100m混合接力$/i, '4x100m混合接力')
    .replace(/^4x400m混合接力$/i, '4x400m混合接力')
    .replace(/^4x100m(接力)?$/i, '4x100m接力')
    .replace(/^4x400m(接力)?$/i, '4x400m接力')
    .replace(/^撐竿跳$/, '撐竿跳高')
    .replace(/三級跳遠/g, '三級跳');
  return base;
}

/**
 * 評估單一選手在各項目之官方賽事紀錄，自動標記合規風速、生涯 PB 與當季 SB
 */
export function evaluateAthleteResults(results = [], athlete = null, seasonYear = null) {
  const activeYear = String(seasonYear || new Date().getFullYear());
  const valid = (Array.isArray(results) ? results : [])
    .filter((r) => r && !r.deleted_at && !r.deletedAt && r.event)
    .map((r) => {
      const eventKey = normalizeEventKey(r.event);
      const val =
        Number.isFinite(Number(r.mark_value ?? r.markValue)) && Number(r.mark_value ?? r.markValue) > 0
          ? Number(r.mark_value ?? r.markValue)
          : parseAthleticMark(r.mark_raw ?? r.markRaw ?? r.mark, eventKey);
      if (!val) return null;
      const windNum =
        r.wind !== null && r.wind !== undefined && r.wind !== '' && Number.isFinite(Number(r.wind))
          ? Number(r.wind)
          : null;
      const windLegal = !isWindAffectedEvent(eventKey) || windNum === null || windNum <= 2.0;
      const dateStr = String(r.meet_date || r.meetDate || r.date || '').slice(0, 10) || `${activeYear}-01-01`;
      return {
        ...r,
        id: r.id || `res-${athlete?.id || 'ath'}-${eventKey}-${dateStr}-${val}`,
        athleteId: r.athlete_id || r.athleteId || athlete?.id || '',
        meetName: r.meet_name || r.meetName || '正式賽會',
        meetDate: dateStr,
        event: eventKey,
        markRaw: r.mark_raw || r.markRaw || r.mark || formatAthleticMark(val, eventKey),
        markValue: val,
        formattedMark: formatAthleticMark(val, eventKey),
        isField: isFieldDistanceEvent(eventKey),
        wind: windNum,
        isWindLegal: windLegal,
        place: r.place || '',
        round: r.round || '決賽',
        notes: r.notes || '',
      };
    })
    .filter(Boolean);

  // 依項目分組計算生涯最佳 (PB) 與賽季最佳 (SB)
  const byEvent = new Map();
  for (const item of valid) {
    const arr = byEvent.get(item.event) || [];
    arr.push(item);
    byEvent.set(item.event, arr);
  }

  const enriched = [];
  const bestByEvent = {};

  for (const [evt, list] of byEvent.entries()) {
    const higherBetter = isHigherBetterEvent(evt);
    const isBetter = (a, b) => (higherBetter ? a > b : a < b);

    // 依日期升冪計算歷程是否刷新當時 PB
    const chronological = [...list].sort((a, b) => a.meetDate.localeCompare(b.meetDate));
    let runningLegalBest = null;
    for (const row of chronological) {
      let brokePbOnDay = false;
      if (row.isWindLegal) {
        if (runningLegalBest === null || isBetter(row.markValue, runningLegalBest)) {
          brokePbOnDay = true;
          runningLegalBest = row.markValue;
        }
      }
      row.brokePbOnDay = brokePbOnDay;
    }

    const legalPool = list.filter((x) => x.isWindLegal);
    const pbPool = legalPool.length > 0 ? legalPool : list;
    const overallBestVal = pbPool.reduce(
      (best, cur) => (best === null || isBetter(cur.markValue, best) ? cur.markValue : best),
      null
    );

    const seasonPool = pbPool.filter((x) => x.meetDate.startsWith(activeYear));
    const seasonBestVal = seasonPool.reduce(
      (best, cur) => (best === null || isBetter(cur.markValue, best) ? cur.markValue : best),
      null
    );

    let bestRecord = null;
    for (const row of list) {
      const isPb =
        overallBestVal !== null &&
        row.markValue === overallBestVal &&
        (legalPool.length === 0 || row.isWindLegal);
      const isSb =
        seasonBestVal !== null &&
        row.meetDate.startsWith(activeYear) &&
        row.markValue === seasonBestVal &&
        (legalPool.length === 0 || row.isWindLegal);
      const itemOut = { ...row, isPb, isSb };
      if (isPb && !bestRecord) bestRecord = itemOut;
      enriched.push(itemOut);
    }

    if (bestRecord) {
      bestByEvent[evt] = bestRecord;
    }
  }

  // 若選手檔案內有靜態 personalBests 尚未登錄至賽事表，亦納入 bestByEvent 供達標對照
  if (Array.isArray(athlete?.personalBests)) {
    for (const pb of athlete.personalBests) {
      const evt = normalizeEventKey(pb?.event);
      const val = parseAthleticMark(pb?.mark, evt);
      if (!evt || !val) continue;
      const existing = bestByEvent[evt];
      const isField = isFieldDistanceEvent(evt);
      const higherBetter = isHigherBetterEvent(evt);
      const better = !existing || (higherBetter ? val > existing.markValue : val < existing.markValue);
      if (better) {
        bestByEvent[evt] = {
          id: `static-pb-${athlete.id}-${evt}`,
          athleteId: athlete.id,
          meetName: pb.date ? `檔案紀錄 (${pb.date})` : '選手檔案 PB',
          meetDate: pb.date || '',
          event: evt,
          markRaw: pb.mark,
          markValue: val,
          formattedMark: formatAthleticMark(val, evt),
          isField,
          wind: null,
          isWindLegal: true,
          isPb: true,
          isSb: false,
          isStaticFallback: true,
        };
      }
    }
  }

  enriched.sort((a, b) => b.meetDate.localeCompare(a.meetDate));
  return {
    records: enriched,
    bestByEvent,
  };
}

/**
 * 模組 7：計算選手最佳成績距離教練設定之「達標門檻（如全中運／市中運）」還差幾秒或幾公分
 */
export function evaluateQualifyingGap({
  athlete,
  event = null,
  bestMarkValue = null,
  results = [],
  standards = DEFAULT_QUALIFYING_STANDARDS,
} = {}) {
  const targetEvent = normalizeEventKey(event || athlete?.mainEvent || '');
  if (!targetEvent) return null;

  const stdList =
    Array.isArray(standards) && standards.length > 0 ? standards : DEFAULT_QUALIFYING_STANDARDS;
  const sex = athlete?.sex === 'female' ? 'female' : 'male';

  const matchedStd =
    stdList.find((s) => normalizeEventKey(s.event) === targetEvent && s.sex === sex) ||
    stdList.find((s) => normalizeEventKey(s.event) === targetEvent && (!s.sex || s.sex === 'all'));

  const evalRes = evaluateAthleteResults(results, athlete);
  const bestRec = evalRes.bestByEvent[targetEvent] || null;
  const actualVal =
    Number.isFinite(Number(bestMarkValue)) && Number(bestMarkValue) > 0
      ? Number(bestMarkValue)
      : bestRec?.markValue ?? null;

  if (!matchedStd) {
    return actualVal
      ? {
          hasStandard: false,
          event: targetEvent,
          bestMarkValue: actualVal,
          bestFormatted: formatAthleticMark(actualVal, targetEvent),
          qualified: false,
          gapText: '尚未設定該項達標線',
          shortBadge: formatAthleticMark(actualVal, targetEvent),
          progressPct: 0,
        }
      : null;
  }

  const stdVal = parseAthleticMark(matchedStd.mark, targetEvent);
  if (!stdVal) return null;

  if (!actualVal) {
    return {
      hasStandard: true,
      standardLabel: matchedStd.label || '達標門檻',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: null,
      bestFormatted: '--',
      qualified: false,
      gapText: `目標 ${formatAthleticMark(stdVal, targetEvent)}（尚無實測成績）`,
      shortBadge: '待登錄 PB',
      progressPct: 0,
    };
  }

  const isCombined = isCombinedPointsEvent(targetEvent);
  if (isCombined) {
    const diffPts = Math.round(actualVal - stdVal);
    const absPts = Math.abs(diffPts);
    const qualified = diffPts >= 0;
    const pct = Math.min(100, Math.max(25, Number(((actualVal / stdVal) * 100).toFixed(1))));
    return {
      hasStandard: true,
      isField: true,
      isCombined: true,
      standardLabel: matchedStd.label || '參賽達標線',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: actualVal,
      bestFormatted: formatAthleticMark(actualVal, targetEvent),
      bestRecord: bestRec,
      qualified,
      diffValue: diffPts,
      gapText: qualified
        ? `已達${matchedStd.label || '標準'}（超出 +${absPts} 分）`
        : `距${matchedStd.label || '達標'}還差 ${absPts} 分`,
      shortBadge: qualified ? `已達標 +${absPts}分` : `差 ${absPts}分`,
      progressPct: qualified ? 100 : pct,
    };
  }

  const isField = isFieldDistanceEvent(targetEvent);
  if (isField) {
    const diffMeters = Number((actualVal - stdVal).toFixed(2));
    const diffCm = Math.round(Math.abs(diffMeters) * 100);
    const qualified = diffMeters >= 0;
    const pct = Math.min(100, Math.max(25, Number(((actualVal / stdVal) * 100).toFixed(1))));
    return {
      hasStandard: true,
      isField: true,
      standardLabel: matchedStd.label || '參賽達標線',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: actualVal,
      bestFormatted: formatAthleticMark(actualVal, targetEvent),
      bestRecord: bestRec,
      qualified,
      diffValue: diffMeters,
      gapText: qualified
        ? `已達${matchedStd.label || '標準'}（超出 +${diffCm} cm）`
        : `距${matchedStd.label || '達標'}還差 ${diffCm} cm`,
      shortBadge: qualified ? `已達標 +${diffCm}cm` : `差 ${diffCm}cm`,
      progressPct: qualified ? 100 : pct,
    };
  }

  // 徑賽：秒數越低越快
  const diffSec = Number((actualVal - stdVal).toFixed(2));
  const qualified = diffSec <= 0;
  const pct = Math.min(100, Math.max(25, Number(((stdVal / actualVal) * 100).toFixed(1))));
  const absSec = Math.abs(diffSec).toFixed(2);
  return {
    hasStandard: true,
    isField: false,
    standardLabel: matchedStd.label || '參賽達標線',
    standardValue: stdVal,
    standardFormatted: formatAthleticMark(stdVal, targetEvent),
    event: targetEvent,
    bestMarkValue: actualVal,
    bestFormatted: formatAthleticMark(actualVal, targetEvent),
    bestRecord: bestRec,
    qualified,
    diffValue: diffSec,
    gapText: qualified
      ? `已達${matchedStd.label || '標準'}（快 ${absSec} 秒）`
      : `距${matchedStd.label || '達標'}還差 ${absSec} 秒`,
    shortBadge: qualified ? `已達標 -${absSec}s` : `差 ${absSec}s`,
    progressPct: qualified ? 100 : pct,
  };
}

/**
 * 模組 7：彙整全隊官方 PB 榮譽榜（依項目分組排序，附達標狀態）
 */
export function buildTeamPbWall(athletes = [], allResults = [], standards = DEFAULT_QUALIFYING_STANDARDS) {
  const resultsByAthlete = new Map();
  for (const r of Array.isArray(allResults) ? allResults : []) {
    const aid = r?.athlete_id || r?.athleteId;
    if (!aid) continue;
    const arr = resultsByAthlete.get(aid) || [];
    arr.push(r);
    resultsByAthlete.set(aid, arr);
  }

  const eventBuckets = new Map();
  for (const ath of Array.isArray(athletes) ? athletes : []) {
    const ownResults = [
      ...(resultsByAthlete.get(ath.id) || []),
      ...(Array.isArray(ath.specialtyMetrics?.competitionResults)
        ? ath.specialtyMetrics.competitionResults
        : []),
    ];
    // 依 id 去重
    const dedup = Array.from(
      new Map(ownResults.map((x, idx) => [x.id || `${idx}-${x.meet_date}-${x.mark_raw}`, x])).values()
    );
    const { bestByEvent } = evaluateAthleteResults(dedup, ath);
    for (const [evt, bestRec] of Object.entries(bestByEvent)) {
      const gap = evaluateQualifyingGap({
        athlete: ath,
        event: evt,
        bestMarkValue: bestRec.markValue,
        results: dedup,
        standards,
      });
      const list = eventBuckets.get(evt) || [];
      list.push({
        athleteId: ath.id,
        athleteName: ath.name,
        grade: ath.grade || '',
        classSeat: ath.classSeat || '',
        sex: ath.sex || 'male',
        groupId: ath.groupId || 'distance',
        event: evt,
        record: bestRec,
        qualifying: gap,
      });
      eventBuckets.set(evt, list);
    }
  }

  const sections = [];
  for (const [evt, entries] of eventBuckets.entries()) {
    const isField = isFieldDistanceEvent(evt);
    entries.sort((a, b) =>
      isField ? b.record.markValue - a.record.markValue : a.record.markValue - b.record.markValue
    );
    sections.push({
      event: evt,
      isField,
      entries,
    });
  }

  const EVENT_ORDER = [
    '100m',
    '200m',
    '400m',
    '800m',
    '1500m',
    '3000m',
    '2000m障礙',
    '100mH',
    '110mH',
    '400mH',
    '跳遠',
    '三級跳',
    '跳高',
    '撐竿跳',
  ];
  sections.sort((a, b) => {
    const ia = EVENT_ORDER.indexOf(a.event);
    const ib = EVENT_ORDER.indexOf(b.event);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.event.localeCompare(b.event);
  });

  return sections;
}
