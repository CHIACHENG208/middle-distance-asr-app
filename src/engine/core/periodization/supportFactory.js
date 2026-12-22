/** 依項目、階段、週次與時間，從動作庫組出肌力、跳躍、技術課；每三週換一批動作，同一批內逐週加量 */
import { addExercises, EXERCISE_MAP, pick } from '../../../data/exerciseLibrary';
import { LIMITS, SPRINT_PROFILES } from './periodRules';

// 每列是一個位置的候選動作；依輪替次序取用
const STRENGTH = {
  GPP: {
    A: [['half-squat', 'full-squat', 'goblet-squat'], ['nordic', 'slow-curl', 'single-curl'], ['calf-raise', 'iso-calf'], ['row', 'back-ext'], ['plank', 'deadbug'], ['copenhagen']],
    B: [['trap-deadlift', 'rdl', 'hip-thrust'], ['split-squat', 'step-up', 'walking-lunge'], ['single-curl', 'hang-kick'], ['single-bench', 'shoulder-press'], ['side-plank', 'anti-rotation'], ['copenhagen']],
  },
  SPP: {
    A: [['hang-clean', 'high-pull', 'push-press'], ['quarter-squat', 'half-squat'], ['nordic', 'single-curl'], ['iso-calf', 'calf-raise'], ['side-plank', 'deadbug']],
    B: [['trap-deadlift', 'hip-thrust'], ['step-up', 'kbox-split', 'split-squat'], ['kb-swing', 'split-push-press'], ['row', 'back-ext'], ['copenhagen', 'anti-rotation']],
  },
  COMP: {
    A: [['hang-clean', 'push-press'], ['quarter-squat', 'trap-deadlift'], ['nordic', 'single-curl'], ['iso-calf'], ['plank', 'side-plank']],
    B: [['trap-deadlift', 'quarter-squat'], ['step-up', 'split-squat'], ['iso-calf'], ['copenhagen']],
  },
};
// 有氧項目不做高技術門檻的爆發舉
const DISTANCE_SWAP = { 'hang-clean': 'kb-swing', 'high-pull': 'kb-swing', 'push-press': 'kb-swing', 'quarter-squat': 'half-squat', 'kbox-split': 'split-squat', 'split-push-press': 'hip-thrust' };
// 初學：先把動作做對，用自重、啞鈴、壺鈴，每組 8 下以上，不用 %1RM（Behm 2008、NSCA 2009）
const BASIC_SWAP = {
  'hang-clean': 'kb-swing', 'high-pull': 'kb-swing', 'push-press': 'shoulder-press', 'split-push-press': 'shoulder-press',
  'half-squat': 'goblet-squat', 'full-squat': 'goblet-squat', 'quarter-squat': 'goblet-squat', 'trap-deadlift': 'hip-thrust', rdl: 'glute-bridge',
  'kbox-split': 'split-squat', 'slow-curl': 'single-curl', 'hang-kick': 'single-curl',
};
const DOSE = { GPP: { sets: 3, reps: 8, pct: [62, 65, 68, 60] }, SPP: { sets: 3, reps: 5, pct: [70, 73, 76, 68] }, COMP: { sets: 2, reps: 4, pct: [73, 75, 75, 70] } };

const PLYO = {
  GPP: [['pogo:3x10', 'box-jump:3x5', 'broad-jump:3x5', 'skip-jump:2x5'], ['rope:2x20', 'pogo:2x10', 'box-jump:2x5', 'double-broad:2x4']],
  SPP: [['pogo:2x10', 'hurdle-hop:4x5', 'bound:3x8', 'broad-jump:3x4'], ['single-pogo:2x8', 'tuck-jump:3x6', 'bound:3x8', 'five-bound:3x5']],
  COMP: [['pogo:2x10', 'hurdle-hop:3x5', 'bound:2x8'], ['single-pogo:2x8', 'broad-jump:3x4', 'bound:2x8']],
};
const TECH = {
  horizontal: {
    GPP: [['a-skip', 'lj-drill', 'lj-four:1x8', 'lj-land:2x6'], ['b-skip', 'lj-cont:3x6', 'lj-four:1x6', 'lj-land:2x6']],
    SPP: [['a-skip:2x20', 'lj-drill:3x4', 'lj-short:1x8'], ['lj-cont:3x6', 'lj-mid:1x6'], ['a-skip:2x20', 'lj-run:1x6', 'lj-short:1x5']],
    COMP: [['a-skip:2x20', 'lj-run:1x3', 'lj-full:1x5'], ['a-skip:2x20', 'lj-run:1x6', 'lj-cont:2x5']],
  },
  triple: {
    GPP: [['a-skip', 'tj-hopstep:1x5', 'tj-four:1x5'], ['b-skip', 'tj-stand:1x6', 'tj-combo:1x4']],
    SPP: [['a-skip:2x20', 'tj-stand:1x4', 'tj-six:1x6'], ['a-skip:2x20', 'tj-combo:1x5', 'tj-four:1x6'], ['a-skip:2x20', 'tj-run:1x3', 'tj-six:1x5']],
    COMP: [['a-skip:2x20', 'tj-run:1x3', 'tj-full:1x4'], ['a-skip:2x20', 'tj-run:1x4', 'tj-hopstep:1x4']],
  },
  vertical: {
    GPP: [['a-skip', 'hj-curve', 'hj-scissor:1x8', 'hj-back:1x6'], ['a-skip', 'hj-curve:1x5', 'hj-touch:1x8', 'hj-back:1x6']],
    SPP: [['hj-curve:1x4', 'hj-back:1x6', 'hj-short:1x8'], ['hj-runby:1x4', 'hj-full:1x8'], ['hj-curve:1x5', 'hj-touch:1x8', 'hj-scissor:1x6']],
    COMP: [['hj-runby:1x3', 'hj-full:1x8'], ['a-skip:2x20', 'hj-runby:1x5', 'hj-touch:1x5']],
  },
  hurdles: {
    GPP: [['hurdle-walk', 'hurdle-under', 'lead-trail', 'three-step-hurdle:4x3'], ['hurdle-walk', 'hurdle-side', 'a-skip', 'three-step-hurdle:4x3']],
    SPP: [['hurdle-walk:3x8', 'lead-trail:3x5', 'three-step-hurdle:6x3'], ['hurdle-walk:3x8', 'three-step-hurdle:5x4']],
    COMP: [['hurdle-walk:2x8', 'three-step-hurdle:4x4']],
  },
};
const techKey = (profile) => (profile === 'h100' || profile === 'h400' ? 'hurdles' : profile);

const minutesOf = (x) => {
  if (x.type === 'strength') return (x.sets * (30 + x.restSec * 0.75)) / 60; // 配對做，休息重疊
  if (x.type === 'circuit') return x.sets * 0.9;
  if (x.type === 'plyo') return (x.sets * (15 + x.restSec * 0.8)) / 60;
  if (x.pattern === 'drill') return x.sets * 1.2;
  if (x.pattern === 'triplejump') return (x.sets * x.reps * (15 + x.restSec)) / 60;
  return x.sets * x.reps * (/(full|mid|short|run)/.test(x.id) ? 2.4 : 1);
};
export const contactsOf = (items = []) => items.reduce((sum, it) => sum + (Number(it.sets) || 0) * (it.unit === 'm' ? Math.round((Number(it.value) || 0) / 2) : Number(it.value) || 0), 0);

function fit(picks, maxMin) {
  const out = [];
  let used = 0;
  for (const x of picks) {
    const m = minutesOf(x);
    if (out.length >= 2 && used + m > maxMin) continue;
    out.push(x);
    used += m;
  }
  return { picks: out, minutes: Math.min(maxMin, Math.round(used)) };
}

function option(type, key, picks, maxMin, hours) {
  const r = fit(picks, maxMin);
  const blocks = addExercises([], r.picks);
  const plyo = blocks.find((b) => b.type === 'plyo');
  const dose = type === 'plyo' ? Math.min(1.5, contactsOf(plyo?.items) / LIMITS.plyoContacts) : 1;
  return { key, type, minutes: r.minutes, dose: Math.max(0.5, dose), hours, blocks };
}

/** 每種輔助課給兩種做法，讓同一週的兩堂不同 */
export function supportOptions(type, { profile, phase, weekInPhase = 1, maxMin = 40, basic = false }) {
  const turn = Math.floor((weekInPhase - 1) / 4); // 一個 4 週循環換一批
  const step = (weekInPhase - 1) % 4;
  if (type === 'strength') {
    if (maxMin < 20) return [];
    const { sets, reps, pct } = DOSE[phase];
    return ['A', 'B'].map((v) => {
      const picks = STRENGTH[phase][v].map((row) => {
        let id = row[turn % row.length];
        if (!SPRINT_PROFILES.has(profile)) id = DISTANCE_SWAP[id] || id;
        if (basic) id = BASIC_SWAP[id] || id;
        const ex = EXERCISE_MAP.get(id);
        if (ex.type !== 'strength') return { ...ex, sets: phase === 'COMP' ? 2 : 3 };
        const light = step === 3 ? 1 : 0; // 減量週少一組
        if (basic) return { ...ex, sets: Math.max(2, (turn || step ? 3 : 2) - light), ...(ex.measure === 'seconds' || ex.id === 'nordic' ? {} : { reps: Math.max(8, ex.reps) }) };
        return { ...ex, sets: Math.max(2, sets - light), ...(ex.pct ? { pct: Math.min(ex.pattern === 'power' ? 72 : 78, pct[step]), reps } : {}) };
      });
      const unique = [...new Map(picks.map((p) => [p.id, p])).values()];
      return option('strength', `strength-${phase}-${v}-${turn}${basic ? '-b' : ''}`, unique, Math.min(maxMin, 45), 48);
    });
  }
  if (type === 'plyo') {
    if (maxMin < 15) return [];
    const level = basic ? 'GPP' : phase; // 初學只做低衝擊的跳躍
    return PLYO[level].map((row, i) => option('plyo', `plyo-${level}-${i}`, row.map(pick), Math.min(maxMin, 30), 48));
  }
  const rows = TECH[techKey(profile)]?.[phase];
  if (!rows || maxMin < 20) return [];
  return rows.map((row, i) => option('tech', `tech-${techKey(profile)}-${phase}-${i}`, row.map(pick), Math.min(maxMin, 45), 24));
}
