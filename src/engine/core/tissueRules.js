/**
 * 規則版閉環配速（v4.2 試驗版，審查 #11、G2、D2，以及外部審查二「閉環自適應配速」的規則版）
 *
 * 原本疲勞時一律把組數打 7.5 折，不分部位。這裡改為依「哪個組織不舒服」調整：
 * - 只卸載受影響的組織，保留其他系統的訓練（例如腿後肌緊繃仍可做有氧與技術）。
 * - 回報不適時給「替代課表」，讓誠實回報換來「換一種練法」，不是坐冷板凳。
 * - 傷後回歸（RTP）分 5 階段閘門，未達階段的課表類型會被擋下。
 * - 考試週（段考／會考）自動降低總量、保留少量高品質刺激。
 *
 * 這些是一般運動防護原則的保守預設，不是醫療診斷；實際處置以防護員與教練判斷為準。
 */
import { isSprintPbSegment } from './pbIntensity';
import { isHopMarkerDrill } from './markerAndInOut';
import { isSuppOnly } from '../../features/workouts/moves';
import { BONE_CHECK_SITES } from '../../features/pain/painCatalog';

// 部位 → 組織規則。match 比對 injuryStatus.part 或痛點紀錄的部位文字。
export const TISSUE_RULES = [
  {
    id: 'hamstring',
    match: /膕繩|腿後|hamstring/i,
    tight: {
      speedCapPctMss: 85,
      volumeMultiplier: 0.9,
      blocks: ['max_sprint', 'block_start'],
      label: '腿後肌緊繃：衝刺封頂 85% 極速、不做起跑器，保留節奏跑與技術',
    },
    pain: {
      speedCapPctMss: 60,
      volumeMultiplier: 0.5,
      blocks: ['max_sprint', 'block_start', 'plyo', 'speed_endurance'],
      substitute: '上肢與核心肌力＋腳踏車或游泳有氧 20–30 分鐘',
      label: '腿後肌疼痛：停止衝刺，改替代課表並請防護員評估',
    },
  },
  {
    id: 'tibia',
    match: /脛骨|小腿前|shin|tibia/i,
    tight: {
      impactCutPct: 30,
      volumeMultiplier: 0.7,
      blocks: ['spikes', 'downhill', 'loaded_run'],
      surface: '草地或 PU 跑道外圈軟面',
      label: '小腿前側痠脹：衝擊量減 30%、不穿釘鞋，改草地或軟面',
    },
    pain: {
      impactCutPct: 100,
      volumeMultiplier: 0.5,
      blocks: ['running', 'plyo', 'spikes'],
      substitute: '水中跑或腳踏車（同時間、同自覺強度）＋上肢與核心',
      label: '小腿前側疼痛：暫停跑跳，改水中跑或腳踏車並請防護員評估',
    },
  },
  {
    id: 'achilles',
    match: /跟腱|阿基里斯|achilles/i,
    tight: {
      impactCutPct: 30,
      volumeMultiplier: 0.8,
      blocks: ['spikes', 'hills', 'plyo', 'loaded_run'],
      label: '跟腱緊繃：不穿釘鞋、不跑坡、不做增強式跳躍',
    },
    pain: {
      impactCutPct: 100,
      volumeMultiplier: 0.5,
      blocks: ['running', 'plyo', 'spikes', 'hills'],
      substitute: '腳踏車有氧＋小腿等長收縮（不痛範圍）＋上肢與核心',
      label: '跟腱疼痛：暫停跑跳，改替代課表並請防護員評估',
    },
  },
  {
    id: 'patellar',
    match: /髕|膝前|膝蓋|膝關節|patell|knee/i,
    tight: {
      volumeMultiplier: 0.85,
      blocks: ['plyo', 'downhill', 'deep_squat', 'loaded_run'],
      label: '膝前不適：減少跳躍與下坡，重訓避開深蹲',
    },
    pain: {
      volumeMultiplier: 0.5,
      blocks: ['plyo', 'downhill', 'deep_squat', 'speed_endurance'],
      substitute: '平地輕鬆跑或腳踏車＋股四頭肌等長收縮（不痛範圍）',
      label: '膝前疼痛：停止跳躍，改替代課表並請防護員評估',
    },
  },
  {
    id: 'foot',
    match: /足底|腳跟|踝|腳踝|foot|ankle|heel/i,
    tight: { volumeMultiplier: 0.85, blocks: ['spikes'], label: '足底／踝不適：不穿釘鞋，減量 15%' },
    pain: {
      volumeMultiplier: 0.5,
      blocks: ['running', 'spikes', 'plyo'],
      substitute: '腳踏車或游泳有氧＋上肢與核心',
      label: '足底／踝疼痛：暫停跑跳，改替代課表',
    },
  },
];

/**
 * 將近 48 小時的 athlete_pain_logs 轉成 planTissueAdjustments() 使用的 painSites：
 * - 骨骼壓力高風險部位（BONE_CHECK_SITES）只要 nrs >= 1 → pain（保守停跑跳）
 * - 其他部位 nrs >= 4 → pain；nrs 1–3 → tight（限速或減量）
 */
export function painLogsToTissueSites(entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const sites = [];
  for (const e of entries) {
    if (!e || e.deletedAt || e.deleted_at) continue;
    const nrs = Number(e.nrs);
    if (!Number.isFinite(nrs) || nrs < 1) continue;
    const siteCode = e.siteCode || e.site_code || '';
    const part = e.siteLabel || e.site_label || siteCode;
    if (!part) continue;
    const level = BONE_CHECK_SITES.has(siteCode) || nrs >= 4 ? 'pain' : 'tight';
    sites.push({ part, siteCode, level, nrs });
  }
  return sites;
}

// 課表 → 會用到的「負荷類型」，用來判斷是否被擋下
export function workoutLoadTags(workout = {}) {
  const tags = new Set();
  const goal = String(workout.goal || '');
  const risk = String(workout.fatigueRisk || '');
  const modes = (workout.segments || []).map((s) => String(s?.mode || ''));
  const text = `${workout.name || ''} ${workout.title || ''} ${workout.structure?.standardText || ''}`;
  // 只有拉力帶、推牆這類站著或躺著做的補強，不算跑；有基本操（量是公尺）就算
  const still = isSuppOnly(workout.blocks || []) && !workout.blocks.some((b) => (b.items || []).some((it) => it.unit === 'm'));
  if (workout.fatigueRisk !== 'recovery' && !still) tags.add('running');
  const isSprint =
    modes.some((m) => /MSS|SPRINT|FLY/i.test(m)) || (workout.segments || []).some(isSprintPbSegment);
  if (goal === 'speed' || risk === 'high_cns' || isSprint) tags.add('max_sprint');
  if (/起跑|block/i.test(text)) tags.add('block_start');
  if (modes.some((m) => /PLYO/i.test(m)) || /跳|plyo|bound/i.test(text)) tags.add('plyo');
  if (risk === 'high_lactate' || /速耐|speed endurance/i.test(text)) tags.add('speed_endurance');
  const blocks = Array.isArray(workout.blocks) ? workout.blocks : [];
  if (blocks.some((b) => b?.runMode === 'inout' && (b.zones || []).some((z) => z.zoneKind === 'SPRINT' || Number(z.pct) >= 90))) {
    tags.add('max_sprint');
  }
  if (blocks.some((b) => b?.markerSetup?.enabled && isHopMarkerDrill(b.markerSetup))) {
    tags.add('plyo');
  }
  const loads = blocks.flatMap((b) => [b.load, ...(b.steps || []).map((s) => s.load)]).filter((l) => l?.kind);
  if (loads.some((l) => l.kind !== 'hill')) tags.add('loaded_run');
  if (loads.some((l) => l.kind === 'hill') || /坡|hill/i.test(text)) tags.add('hills');
  if (/下坡|downhill/i.test(text)) tags.add('downhill');
  if (/釘鞋|spike/i.test(text) || tags.has('max_sprint')) tags.add('spikes');
  if (modes.some((m) => /STRENGTH|1RM/i.test(m)) && /深蹲|squat/i.test(text)) tags.add('deep_squat');
  return tags;
}

// RTP 五階段閘門：每一階段允許的負荷類型
export const RTP_STAGES = [
  { stage: 1, label: '等長與核心（不跑）', allows: [] },
  { stage: 2, label: '慢跑與墊步', allows: ['running'] },
  { stage: 3, label: '80% 節奏跑', allows: ['running', 'hills'] },
  { stage: 4, label: '90% 速度、單腳測試', allows: ['running', 'hills', 'speed_endurance', 'spikes', 'downhill'] },
  { stage: 5, label: '全速回歸', allows: null }, // null = 全部允許
];

function inExamWindow(todayKey, examWeeks = []) {
  return (Array.isArray(examWeeks) ? examWeeks : []).find(
    (w) => w?.start && w?.end && todayKey >= String(w.start).slice(0, 10) && todayKey <= String(w.end).slice(0, 10)
  );
}

/**
 * 依部位、RTP 階段與考試週，產生今天這份課表的調整。
 * context: { injuryStatus, painSites: [{ part, level }], rtpStage, examWeeks, todayKey }
 */
export function planTissueAdjustments(workout = {}, context = {}) {
  const tags = workoutLoadTags(workout);
  const sites = [
    ...(Array.isArray(context.injuryStatus) ? context.injuryStatus : []),
    ...(Array.isArray(context.painSites) ? context.painSites : []),
  ].filter((s) => s && (s.level === 'tight' || s.level === 'pain'));

  const adjustments = [];
  let volumeMultiplier = 1;
  let speedCapPctMss = null;
  let impactCutPct = 0;
  const blocked = new Set();
  const substitutes = [];
  let surface = null;

  for (const site of sites) {
    const rule = TISSUE_RULES.find((r) => r.match.test(String(site.part || '')));
    if (!rule) continue;
    const r = rule[site.level];
    if (!r || adjustments.some((a) => a.id === `${rule.id}-${site.level}`)) continue;
    adjustments.push({ id: `${rule.id}-${site.level}`, label: r.label });
    volumeMultiplier = Math.min(volumeMultiplier, r.volumeMultiplier ?? 1);
    if (r.speedCapPctMss) speedCapPctMss = Math.min(speedCapPctMss ?? 100, r.speedCapPctMss);
    impactCutPct = Math.max(impactCutPct, r.impactCutPct || 0);
    (r.blocks || []).forEach((b) => blocked.add(b));
    if (r.substitute) substitutes.push(r.substitute);
    if (r.surface) surface = r.surface;
  }

  const stage = Number(context.rtpStage);
  let rtp = null;
  if (stage >= 1 && stage <= 4) {
    const def = RTP_STAGES[stage - 1];
    const notAllowed = [...tags].filter((t) => !def.allows.includes(t));
    rtp = { stage, label: def.label, notAllowed };
    notAllowed.forEach((t) => blocked.add(t));
    adjustments.push({ id: `rtp-${stage}`, label: `傷後回歸第 ${stage} 階段（${def.label}）` });
    if (stage === 1) substitutes.push('等長收縮與核心訓練（防護員指定動作）');
  }

  const exam = context.todayKey ? inExamWindow(context.todayKey, context.examWeeks) : null;
  if (exam) {
    volumeMultiplier = Math.min(volumeMultiplier, 0.7);
    adjustments.push({
      id: 'exam',
      label: `${exam.label || '考試週'}：量減 30%，保留 1–2 趟快的，早點結束讓選手讀書和睡覺`,
    });
  }

  const conflicts = [...tags].filter((t) => blocked.has(t));
  const workoutBlocked = conflicts.includes('running') || conflicts.includes('max_sprint') || conflicts.includes('plyo');

  return {
    hasAdjustment: adjustments.length > 0,
    adjustments,
    volumeMultiplier: Number(volumeMultiplier.toFixed(2)),
    speedCapPctMss,
    impactCutPct,
    surface,
    blocked: [...blocked],
    conflicts,
    workoutBlocked,
    substitute: workoutBlocked ? substitutes[0] || '依防護員建議的替代課表' : null,
    rtp,
    examWeek: exam || null,
  };
}
