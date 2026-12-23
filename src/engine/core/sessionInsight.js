/**
 * 課表判讀：看距離（或時間）、強度、休息與趟數，判斷在練什麼，並給休息、預期強度與下次高強度課的間隔。
 * 規則與文獻在 sessionRules.js。純函式；教練手動填的值由畫面層優先採用。
 */
import { loadKindOf, loadSpeedFactor } from './runLoad';
import { MAIN_PB_MODE, isPbMode, resolvePbMode } from './pbIntensity';
import { formatSeconds, isContinuousSets, isStepped, plannedUnitsOf, setsOf, stepSize, stepsOf } from './runSteps';
import { MAX_VELOCITY_RATIO, buildSpeedCurve, racePaceDistance } from './speedCurve';
import { PACED_TYPES, isSprintRest, pacedRestSec, submaxFactor } from './restModel';
import { EFFORT_LIMITS, PACE_LIMITS, REST_LIMITS, SECONDARY_SHARE, SESSION_TYPES, SMALL_DOSE, SUPPORT_RULES } from './sessionRules';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const HARD_HOURS = 48;

/** 取好記的數字：3 分鐘內取 15 秒、5 分鐘內取 30 秒，以上取整分鐘 */
export function roundRest(sec) {
  const step = sec <= 180 ? 15 : sec <= 300 ? 30 : 60;
  return Math.round(sec / step) * step;
}

export const formatRest = formatSeconds;

/** 短跑與跳部用短跑規則；其餘用中長跑規則。同時適用兩邊時各判讀一次 */
export function schemesOf(groupIds = []) {
  const ids = groupIds.length ? groupIds : ['distance'];
  const sprint = ids.some((g) => g === 'sprint' || g === 'jumps');
  const distance = ids.some((g) => g !== 'sprint' && g !== 'jumps');
  return [...(distance ? ['distance'] : []), ...(sprint ? ['sprint'] : [])];
}

const masOf = (curve) => curve.speedAt(PACE_LIMITS.tolerance); // MAS 約是能維持 6–7 分鐘的速度
const mssOf = (curve) => curve.speedAt(400) * MAX_VELOCITY_RATIO;

function speedOf(mode, pct, curve) {
  const mas = masOf(curve);
  if (isPbMode(mode)) return curve.speedAt(parseInt(mode.slice(3), 10)) * pct;
  if (mode === 'RP800') return curve.speedAt(800) * pct;
  if (mode === 'RP1500') return curve.speedAt(1500) * pct;
  if (mode === 'MSS') return mssOf(curve) * pct;
  if (mode === 'ASR') return mas + (mssOf(curve) - mas) * pct;
  return mas * pct;
}

/** 這個距離的全力速度。MSS 指助跑後的 Flying Run，上限比站立起跑高；60m 以後逐漸下降 */
function ceilingOf(mode, distanceM, curve) {
  const standing = curve.speedAt(distanceM);
  if (mode !== 'MSS' || distanceM > 150) return standing;
  return Math.max(standing, mssOf(curve) * (1 - Math.max(0, distanceM - 60) * 0.0012));
}

/** 起跑加速佔很大比例的短趟，用平均速度換算沒有意義，直接看設定的百分比 */
export const isStartDominated = (mode, distanceM) =>
  isPbMode(mode) && mode !== MAIN_PB_MODE && parseInt(mode.slice(3), 10) <= 200 && distanceM <= 80;

function classify({ distanceM, rel, speed, pct, mode, scheme, curve }) {
  if (distanceM <= 150) {
    if (mode === 'MSS' && pct >= EFFORT_LIMITS.maximal && distanceM <= 60) return distanceM < 30 ? 'acceleration' : 'max_velocity';
    if (rel >= EFFORT_LIMITS.maximal) return distanceM <= 60 ? 'acceleration' : 'sprint_endurance';
    if (rel >= EFFORT_LIMITS.fast) return mode === 'MSS' && distanceM <= 60 ? 'max_velocity' : distanceM < 50 ? 'acceleration' : 'speed_endurance';
  }
  if (distanceM > 150 && speed >= curve.speedAt(PACE_LIMITS.production)) return 'lactate_production';
  if (scheme === 'sprint' && distanceM <= 600) {
    if (rel >= EFFORT_LIMITS.fast) return 'lactate_production';
    if (rel >= EFFORT_LIMITS.intensive) return 'intensive_tempo';
    if (rel >= EFFORT_LIMITS.tempo) return 'tempo';
  }
  if (speed >= masOf(curve)) return 'lactate_tolerance';
  if (speed >= curve.speedAt(PACE_LIMITS.vo2max)) return 'vo2max';
  if (speed >= masOf(curve) * PACE_LIMITS.thresholdShare) return 'threshold';
  return 'easy';
}

/** 單看強度與距離的判讀；不含休息 */
function viewStep(step, { scheme, athlete, curve }) {
  const mode = resolvePbMode(step.mode, athlete);
  if (mode === MAIN_PB_MODE || !(step.lowPct > 0)) return null;
  const pct = (step.lowPct + step.highPct) / 200;
  // 上坡同樣用力時，速度約是平地的七成（設計值）
  const speed = speedOf(mode, pct, curve) * (step.load ? loadSpeedFactor(step.load) : step.hill ? 0.72 : 1);
  const distanceM = step.unit === 'time' ? speed * step.durationSec : step.distanceM;
  const startDominated = isStartDominated(mode, distanceM);
  const ceiling = ceilingOf(mode, distanceM, curve);
  const rel = startDominated ? pct : speed / ceiling;
  const relHigh = startDominated ? step.highPct / 100 : speedOf(mode, step.highPct / 100, curve) / ceiling;
  const hillSprint = step.hill && step.unit === 'time' && step.durationSec <= 15 && step.highPct >= 88;
  const flying = step.fly && mode === 'MSS' && pct >= EFFORT_LIMITS.maximal && distanceM <= 60;
  // 負重、阻力的短衝刺練的是加速，不用變慢後的速度判斷
  const loadedSprint = step.load && step.kind === 'fast' && step.highPct >= 88 && (step.unit === 'time' ? step.durationSec <= 15 : step.distanceM <= 60);
  const type = step.kind === 'strides' ? 'strides' : loadedSprint ? 'acceleration' : flying ? 'max_velocity' : hillSprint ? 'acceleration' : classify({ distanceM, rel, speed, pct, mode, scheme, curve });
  return {
    step, type, rel, relHigh, speed, distanceM, startDominated,
    workSec: step.unit === 'time' ? step.durationSec : distanceM / Math.min(speed, ceiling),
    raceM: racePaceDistance(curve, speed),
    ofMas: speed / masOf(curve),
  };
}

/** 畫圖用：一段的類別、速度與秒數；判讀不了回 null */
export function viewRunStep(step, athlete = null) {
  const scheme = schemesOf([athlete?.groupId || 'distance'])[0];
  return viewStep(step, { scheme, athlete, curve: buildSpeedCurve(athlete) });
}

/** 單看一段屬於哪一類（不含休息）；判讀不了視為高強度以外的一般跑 */
export function typeOfStep(step, athlete = null) {
  return viewRunStep(step, athlete)?.type || 'easy';
}

const suggestRest = (view, type = view.type) => {
  const rule = SESSION_TYPES[type];
  // 上坡衝刺速度慢、距離短，用時間算：約 16 倍，最少 2 分鐘
  if (view.step.hill && type === 'acceleration') return Math.max(120, roundRest(view.workSec * 16));
  if (PACED_TYPES.has(type)) return roundRest(clamp(pacedRestSec(view), type === 'vo2max' ? rule.rest : [30, 900]));
  if (isSprintRest(type)) return roundRest(clamp(rule.restOf(view) * submaxFactor(view.rel), [120, rule.rest[1]]));
  return roundRest(clamp(rule.restOf(view), rule.rest));
};

/** 一組內展開成連續的趟，gap 是這趟之後到下一趟快跑的休息秒數；float 表示中間是慢跑 */
function expandSet(steps, views, jogSpeed) {
  const out = [];
  steps.forEach((step, i) => {
    if (step.kind === 'float') {
      const last = out[out.length - 1];
      if (last) {
        last.float = true;
        last.gap += views[i].workSec * step.reps;
        last.gapM += views[i].distanceM * step.reps;
      }
      return;
    }
    for (let r = 0; r < step.reps; r += 1) out.push({ view: views[i], gap: step.restSec, gapM: step.restFloat ? step.restSec * jogSpeed : 0, float: step.restFloat });
  });
  if (out.length) out[out.length - 1].last = true;
  return out;
}

/** 段間休息太短（或只是慢跑）的趟，合併成一趟來看總長與難度 */
function boutsOf(reps, curve) {
  const bouts = [];
  let open = null;
  for (const rep of reps) {
    if (!open) {
      open = { distanceM: 0, workSec: 0, parts: 0 };
      bouts.push(open);
    }
    open.distanceM += rep.view.distanceM;
    open.workSec += rep.view.workSec;
    open.parts += 1;
    const linked = !rep.last && (rep.float || rep.gap <= REST_LIMITS.linkedSec);
    if (linked && rep.float) {
      // 慢跑恢復也是這一趟的一部分，用整段平均速度看難度
      open.distanceM += rep.gapM;
      open.workSec += rep.gap;
    }
    if (!linked) open = null;
  }
  return bouts.map((b) => ({ ...b, rel: b.parts > 1 ? b.distanceM / b.workSec / curve.speedAt(b.distanceM) : null }));
}

function isShortInterval(reps) {
  const [lo, hi] = REST_LIMITS.shortSpeed;
  return (
    reps.length >= REST_LIMITS.shortMinReps &&
    reps.reduce((sum, r) => sum + r.view.workSec, 0) / reps.length <= REST_LIMITS.shortWorkSec &&
    reps.every(({ view, gap, last }) =>
      view.workSec <= REST_LIMITS.shortWorkSec * 1.5 && view.ofMas >= lo - 0.005 && view.ofMas <= hi && (last || gap <= view.workSec * 1.25)
    )
  );
}

/** 教練自己定了休息時，用實際休息修正：同樣配速，長休練速度、短休練耐受 */
function typeWithRest(view, gap) {
  const ratio = gap / view.workSec;
  if (view.type === 'lactate_tolerance' && view.distanceM <= 600 && view.raceM <= 1000 && ratio >= REST_LIMITS.longRestRatio) return 'lactate_production';
  if (view.type === 'lactate_production' && ratio < REST_LIMITS.productionMinRatio) return 'lactate_tolerance';
  return view.type;
}

function volumeOf(rule, totalM, workMin) {
  if (!rule.volume) return null;
  const { unit, range } = rule.volume;
  const value = unit === 'm' ? totalM : workMin;
  const middle = (range[0] + range[1]) / 2;
  const status = value > range[1] * 1.1 ? 'over' : value > middle ? 'upper' : value < range[0] ? 'below' : 'ok';
  return { unit, range, value: Math.round(value), status, share: value / range[0] };
}

/** 判讀單一跑步區塊（標準、複合、金字塔都走這裡）；判讀不了回傳 null */
export function analyzeRunBlock(block, { scheme = 'distance', athlete = null } = {}) {
  const steps = stepsOf(block);
  if (!steps.length) return null;
  const curve = buildSpeedCurve(athlete);
  const views = steps.map((step) => viewStep(step, { scheme, athlete, curve }));
  if (views.some((v) => v === null) || steps.every((s) => s.kind === 'float')) return null;

  const sets = setsOf(block);
  const auto = block.restAuto === true;
  const known = !auto && !block.restUnknown;
  // 自動休息時先用建議值補上，再看整組結構
  // 分鐘制、每趟 60 秒以內、8 趟以上：文獻做法是休息等於運動時間
  const autoShort = auto && steps.length === 1 && steps[0].unit === 'time' && steps[0].reps >= 8 && steps[0].durationSec <= REST_LIMITS.shortWorkSec;
  const filled = steps.map((s, i) => {
    if (!auto || s.kind === 'float' || s.restFloat) return s;
    return { ...s, restSec: autoShort ? s.durationSec : suggestRest(views[i]) };
  });
  const continuous = isContinuousSets(block);
  const jogSpeed = masOf(curve) * 0.65;
  const oneSet = expandSet(filled, views, jogSpeed);
  const short = (known || autoShort) && isShortInterval(oneSet);
  // 組與組之間沒停：攤開成一整組來看
  const reps = continuous ? Array.from({ length: sets }, () => expandSet(filled, views, jogSpeed)).flat() : oneSet;
  if (continuous) reps.forEach((rep, i) => { rep.last = i === reps.length - 1; });
  const groups = continuous ? 1 : sets;
  const bouts = boutsOf(reps, curve);

  // 每一類各做了多少：同一區塊可以同時練到兩種能力
  const byType = new Map();
  for (const rep of reps) {
    const type = short ? 'vo2max' : known && !rep.last && !rep.float ? typeWithRest(rep.view, rep.gap) : rep.view.type;
    rep.type = type;
  }
  // 最後一趟後面沒有組內休息，跟同配速的前一趟歸同一類
  reps.forEach((rep, i) => {
    if (rep.last && i > 0 && reps[i - 1].view === rep.view) rep.type = reps[i - 1].type;
  });
  for (const rep of reps) {
    const item = byType.get(rep.type) || { type: rep.type, distanceM: 0, workSec: 0 };
    // 短間歇的慢跑段也在高攝氧量，文獻以整段時間計
    item.distanceM += rep.view.distanceM * groups;
    item.workSec += (rep.view.workSec + (short && !rep.last ? rep.gap : 0)) * groups;
    byType.set(rep.type, item);
  }
  const parts = [...byType.values()].map((p) => {
    const rule = SESSION_TYPES[p.type];
    // 極速的建議量是指全力跑；95% 以下的步頻跑與上坡不適用
    const onHill = reps.some((r) => r.type === p.type && r.view.step.hill);
    const submaxSpeed = p.type === 'max_velocity' && Math.max(...reps.filter((r) => r.type === p.type).map((r) => r.view.rel)) < EFFORT_LIMITS.maximal;
    return { ...p, rule, label: rule.label, volume: submaxSpeed || onHill ? null : volumeOf(rule, p.distanceM, p.workSec / 60) };
  });
  const rank = (p) => (p.rule.hours[0] >= HARD_HOURS ? 10 : 0) + (p.volume ? Math.min(9, p.volume.share) : 0);
  const main = [...parts].sort((a, b) => rank(b) - rank(a))[0];
  const secondary = parts.filter((p) => p !== main && (p.volume?.share ?? 0) >= SECONDARY_SHARE);

  const mainReps = reps.filter((r) => r.type === main.type);
  const lead = mainReps.reduce((a, b) => (b.view.rel > a.view.rel ? b : a)).view;
  const rule = main.rule;
  const small = !short && main.volume !== null && rule.hours[0] >= HARD_HOURS && main.volume.share < SMALL_DOSE.share && lead.rel < SMALL_DOSE.rel && !secondary.length;
  const heavy = main.volume?.status === 'upper' || main.volume?.status === 'over';
  const multi = isStepped(block);

  const restFor = (view, type) => (short ? Math.round(view.workSec / 5) * 5 : suggestRest(view, type));
  const restSec = oneSet.length > 1 ? restFor(lead, main.type) : 0;
  const stepRests = steps.map((s, i) => (s.kind === 'float' ? 0 : s.restFloat ? s.restSec : restFor(views[i], views[i].type)));
  const setWork = bouts.reduce((a, b) => (b.workSec > a.workSec ? b : a));
  const setBase = multi ? rule.restOf({ ...lead, workSec: setWork.workSec, distanceM: setWork.distanceM, rel: setWork.rel ?? lead.rel }) : restSec * 2;
  const setRestSec = groups > 1 ? Math.max(multi ? 0 : restSec, roundRest(clamp(setBase, rule.setRest))) : 0;

  const warnings = [];
  const tooFast = views.find((v) => v.step.kind === 'fast' && v.relHigh > 1.005);
  const hardBout = bouts.find((b) => b.rel !== null && b.rel >= 0.97);
  if (tooFast) {
    warnings.push(`單趟 ${stepSize(tooFast.step)}的目標比${curve.personal ? '他' : '一般'}估計的最佳還快，請降低百分比或改選較長距離的 PB`);
  } else if (hardBout && !short) {
    warnings.push(`段間幾乎沒恢復，連起來約 ${Math.round(hardBout.distanceM / 10) * 10}m，已接近全力比賽`);
  } else if (reps.length * groups > 5 && lead.rel >= 0.95 && lead.distanceM >= 200) {
    warnings.push('強度接近全力但趟數偏多，後幾趟可能達不到');
  }
  if (known && !multi && sets * reps.length > 1 && reps.length > 1 && !short) {
    const given = steps[0].restSec;
    if (given > 0 && rule.hours[0] >= HARD_HOURS && given < rule.rest[0] * 0.75 && main.type === lead.type && (main.type !== 'max_velocity' || lead.rel >= EFFORT_LIMITS.maximal)) {
      warnings.push(`休息比${rule.label}建議的短很多，後面會掉速，練到的會偏向耐受而不是速度`);
    }
  }
  if (main.volume?.status === 'over') warnings.push('總量超過成人菁英的常見上限，請減少趟數');
  else if (main.volume?.status === 'upper') warnings.push('總量已在成人菁英常見範圍的後半，國中生建議取前半');
  if (scheme === 'sprint' && steps.some((s) => ['MAS', 'ASR', 'RP800', 'RP1500'].includes(s.mode) && s.kind === 'fast')) {
    warnings.push('短跑組建議改用 PB 或 MSS 百分比，不用有氧速度換算');
  }

  return {
    type: main.type, label: short ? '最大攝氧量（短間歇）' : small ? `${rule.label}（少量）` : lead.step.load ? `${rule.label}（${loadKindOf(lead.step.load).label}）` : rule.label, loaded: Boolean(lead.step.load), trains: rule.trains, scheme, rule,
    small, continuous,
    secondary: secondary.map((p) => p.label), types: [main.type, ...secondary.map((p) => p.type)], parts, multi, short,
    // 照強度原本屬於另一類，但教練定的休息讓它變了
    adjusted: known && !short && main.type !== lead.type ? { label: SESSION_TYPES[lead.type].label, restSec: suggestRest(lead) } : null,
    distanceM: Math.round(lead.distanceM), sizeText: stepSize(lead.step), sets, reps: reps.length,
    rel: lead.rel, relHigh: Math.max(...views.filter((v) => v.step.kind === 'fast').map((v) => v.relHigh), 0),
    raceM: lead.raceM, workSec: lead.workSec, startDominated: lead.startDominated, estimated: !curve.personal,
    boutRel: Math.max(0, ...bouts.map((b) => b.rel ?? 0)),
    restSec, stepRests, setRestSec,  volume: main.volume, share: rank(main),
    hours: small ? SMALL_DOSE.hours : Math.max(heavy ? rule.hours[1] : rule.hours[0], ...secondary.map((p) => p.rule.hours[0])),
    expectedRpe: Math.min(10, Math.max(1, rule.rpe + (small ? -SMALL_DOSE.rpeDrop : heavy ? 1 : main.volume?.status === 'below' && !secondary.length ? -1 : 0))),
    warnings,
  };
}

/** 一個區塊對所有適用組別（與主項）各判讀一次，取需要恢復較久的當代表；有選手成績時同步算個人休息分佈 */
export function analyzeBlock(block, { groupIds = [], athletes = [] } = {}) {
  if (block?.type && block.type !== 'run') return null;
  const perMain = stepsOf(block).some((s) => s.mode === MAIN_PB_MODE);
  const views = schemesOf(groupIds).flatMap((scheme) => {
    if (!perMain) return [analyzeRunBlock(block, { scheme })];
    const inScheme = athletes.filter((a) => schemesOf([a.groupId || 'distance'])[0] === scheme);
    return inScheme.map((athlete) => analyzeRunBlock(block, { scheme, athlete }));
  }).filter(Boolean);
  if (!views.length) return null;
  const primary = [...views].sort((a, b) => b.hours - a.hours || b.restSec - a.restSec)[0];
  const others = [...new Set(views.map((v) => v.label))].filter((label) => label !== primary.label);

  // A5：對有個人成績的選手各算一次休息，取中位數與 min/max 供分組出發；短間歇維持固定休息
  let restRange = null;
  let restSec = primary.restSec;
  if (!primary.short && Array.isArray(athletes) && athletes.length > 0 && primary.restSec > 0) {
    const personalRests = athletes
      .map((athlete) => analyzeRunBlock(block, { scheme: primary.scheme, athlete }))
      .filter((r) => r && !r.estimated && r.restSec > 0)
      .map((r) => r.restSec)
      .sort((a, b) => a - b);
    if (personalRests.length > 0) {
      const mid = Math.floor(personalRests.length / 2);
      const median =
        personalRests.length % 2
          ? personalRests[mid]
          : roundRest((personalRests[mid - 1] + personalRests[mid]) / 2);
      restRange = {
        min: personalRests[0],
        max: personalRests[personalRests.length - 1],
        median,
        count: personalRests.length,
      };
      restSec = median;
    }
  }
  return { ...primary, restSec, restRange, others };
}

/** 接近全程助跑的跳躍衝擊大，和高強度課一樣看待；教練自己寫的動作看有沒有桿高或全程助跑 */
const HARD_JUMP = /^(lj-(full|mid|short)|hj-(full|short)|tj-(stand|hopstep|combo|four|six|full))/;
export const isHardJumpItem = (it) => HARD_JUMP.test(it?.exerciseId || '') || (!it?.noJump && !it?.exerciseId && Boolean(it?.bar || String(it?.approachSteps || '').trim() === '全程'));

/** 全速的接棒和跨欄：負擔和最高速度跑一樣，不能當成一般技術課 */
const HARD_SPEED = /^(relay-(full|bend)|hurdle-(start|three|five|seven|400))$/;
export const isHardSpeedItem = (it) => HARD_SPEED.test(it?.exerciseId || '') || (!it?.exerciseId && /全速|全力/.test(it?.name || ''));

function supportRuleOf(block) {
  if (block.type === 'strength') {
    const heavy = (block.items || []).some((it) => it.loadMode === 'pct_1rm' && num(it.loadValue) >= 80);
    return heavy ? SUPPORT_RULES.strength_heavy : SUPPORT_RULES.strength;
  }
  if (block.type === 'tech' && (block.items || []).some(isHardJumpItem)) return SUPPORT_RULES.tech_jump;
  if (block.type === 'tech' && (block.items || []).some(isHardSpeedItem)) return SUPPORT_RULES.tech_speed;
  return SUPPORT_RULES[block.type] || null;
}

const SPEED_TYPES = new Set(['acceleration', 'max_velocity', 'sprint_endurance', 'speed_endurance']);

/** 多個區塊排在同一堂時的順序與銜接提醒 */
function sequenceNotes(parts) {
  const notes = [];
  parts.forEach((part, i) => {
    const before = parts.slice(0, i);
    const isSpeed = SPEED_TYPES.has(part.type);
    const prev = before[before.length - 1];
    if (prev && ['strength_heavy', 'plyo'].includes(prev.type) && (isSpeed || part.type === 'plyo') && prev.type !== part.type) {
      notes.push(`「${prev.title}」後接「${part.title}」：間隔 3–7 分鐘，太短反而跳不高、跑不快`);
    }
    if (isSpeed && before.some((p) => !SPEED_TYPES.has(p.type) && p.run && p.hours >= HARD_HOURS)) {
      notes.push(`「${part.title}」要求速度，建議移到高乳酸或攝氧量課之前`);
    }
    if (part.type?.startsWith('strength') && before.some((p) => p.run && ['vo2max', 'threshold', 'easy', 'lactate_tolerance'].includes(p.type))) {
      notes.push('肌力排在耐力跑之後，力量進步會打折；以肌力為重點時，請移到前面或分開練');
    }
  });
  return [...new Set(notes)];
}

/** 整份課表：主要與次要內容、預期強度、下次高強度課間隔 */
export function analyzeSession(blocks = [], context = {}) {
  const parts = blocks.flatMap((block) => {
    if (block.type === 'run') {
      const insight = analyzeBlock(block, context);
      return insight
        ? [{ run: true, insight, id: block.id, title: block.title || insight.label, type: insight.type, label: insight.label, hours: insight.hours, rpe: insight.expectedRpe, share: insight.share }]
        : [];
    }
    const rule = supportRuleOf(block);
    if (!rule) return [];
    const type = block.type === 'strength' && rule === SUPPORT_RULES.strength_heavy ? 'strength_heavy' : block.type;
    return [{ run: false, title: block.title || rule.label, type, label: rule.shortLabel, hours: rule.hours, rpe: rule.rpe, share: 0 }];
  });
  if (!parts.length) return null;
  const runs = parts.filter((p) => p.run);
  const primaryPart = [...runs].sort((a, b) => b.share - a.share)[0] || null;
  const primary = primaryPart?.insight || null;
  const lead = primaryPart || [...parts].sort((a, b) => b.hours - a.hours || b.rpe - a.rpe)[0];
  const extra = [
    ...(primary?.secondary || []),
    ...parts.filter((p) => p !== lead && (p.run ? p.hours >= HARD_HOURS || p.type === 'threshold' : p.hours >= HARD_HOURS)).map((p) => p.label),
  ];
  const secondary = [...new Set(extra)].filter((label) => label !== lead.label);
  const hardCount = parts.filter((p) => p.hours >= HARD_HOURS).length;
  const planned = plannedOf(blocks);
  return {
    runs: runs.map(({ id, insight }) => ({ id, insight })),
    primary,
    label: [lead.label, ...secondary].join('＋'),
    secondary,
    types: [...new Set(parts.flatMap((p) => (p.run ? p.insight.types : [p.type])))],
    goal: primary?.rule.goal || null,
    fatigueRisk: primary?.small ? 'moderate' : primary?.rule.risk || null,
    expectedRpe: Math.min(10, Math.max(...parts.map((p) => p.rpe)) + (hardCount >= 2 ? 1 : 0)),
    // 同一堂有兩種以上高強度內容時，取範圍內較長的時數
    nextHardHours: Math.max(...parts.map((p) => (hardCount >= 2 && p.run && !p.insight.small ? Math.max(p.hours, p.insight.rule.hours[1]) : p.hours))),
    notes: sequenceNotes(parts),
    plannedReps: planned?.count ?? null,
    plannedUnit: planned?.unit ?? '趟',
  };
}

/** 主課預定量：只有一個跑步區塊且段間連續時數「組」，其餘合計趟數 */
export function plannedOf(blocks = []) {
  const all = blocks.filter((b) => b.type === 'run').map(plannedUnitsOf).filter(Boolean);
  if (!all.length) return null;
  // 有主課時，漸速跑不算進主課趟數
  const main = all.filter((u) => !u.strides);
  const units = main.length ? main : all;
  if (units.length === 1) return { count: units[0].count, unit: units[0].unit };
  return { count: units.reduce((sum, u) => sum + u.count, 0), unit: units.every((u) => u.unit === '組') ? '組' : '趟' };
}
export const plannedRepsOf = (blocks = []) => plannedOf(blocks)?.count ?? null;

/** 依選手自己的成績檢查：目標是否比他該距離的最佳還快 */
export function listImpossibleTargets(blocks = [], athletes = []) {
  return athletes.flatMap((athlete) => {
    const curve = buildSpeedCurve(athlete);
    for (const block of blocks) {
      for (const step of stepsOf(block)) {
        if (step.kind !== 'fast' || step.unit !== 'dist' || !isPbMode(step.mode) || !curve.knows(step.distanceM)) continue;
        const view = viewStep(step, { scheme: 'distance', athlete, curve });
        if (view && !view.startDominated && view.relHigh > 1.005) return [{ id: athlete.id, name: athlete.name, distanceM: step.distanceM }];
      }
    }
    return [];
  });
}
