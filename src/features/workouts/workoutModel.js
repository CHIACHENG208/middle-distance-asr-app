import { setsOf, stepsOf } from '../../engine/core/runSteps';

export const BLOCK_TYPES = [
  { id: 'run', label: '跑步／配速' },
  { id: 'strength', label: '重量訓練' },
  { id: 'circuit', label: '核心／循環' },
  { id: 'plyo', label: '增強式／足踝' },
  { id: 'tech', label: '專項技術／欄架' },
];

export const WORKOUT_TYPE_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'run', label: '跑步' },
  { id: 'strength', label: '重訓' },
  { id: 'circuit', label: '核心／循環' },
  { id: 'plyo_tech', label: '跳躍／技術' },
];

export const FATIGUE_RULE_OPTIONS = [
  { id: 'reduce', label: '疲勞日自動減量 (-25%)' },
  { id: 'keep', label: '疲勞日維持原量' },
  { id: 'skip_on_red', label: '紅燈疲勞日略過此區塊' },
];

export function createEmptyBlock(type, { sprint = false } = {}) {
  const id = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  if (type === 'run') {
    return {
      id,
      type: 'run',
      title: '跑步主課表',
      fatigueRule: 'reduce',
      runMode: 'standard', // standard | compound（複合、變速、金字塔；舊資料可能是 pyramid）
      unit: 'dist', // dist 用 distanceM；time 用 durationSec
      durationSec: 60,
      steps: [],
      distanceM: sprint ? 60 : 400,
      sets: 1,
      reps: sprint ? 5 : 6,
      restAuto: true, // 趟休、組休依強度自動建議；教練改過就變 false
      repRestSec: 90,
      setRestSec: 180,
      intensityMode: sprint ? 'PB_100m' : 'MAS',
      lowPct: sprint ? 95 : 100,
      highPct: sprint ? 100 : 105,
      fixedSec: '',
      compoundText: '',
      isNonMotorized: false,
      cue: '',
    };
  }
  if (type === 'strength') {
    return {
      id,
      type: 'strength',
      title: '重量訓練',
      fatigueRule: 'reduce',
      items: [
        {
          id: `ex-${id}`,
          name: '',
          sets: 4,
          measureMode: 'reps',
          repsValue: 8,
          loadMode: 'pct_1rm',
          loadValue: 75,
          refLift: '',
          restSec: 150,
          pairedWithPrev: false,
          tempo: '',
          pyramidText: '',
          maleSpec: '',
          femaleSpec: '',
          cue: '',
        },
      ],
    };
  }
  if (type === 'circuit') {
    return {
      id,
      type: 'circuit',
      title: '核心／補強循環',
      fatigueRule: 'keep',
      mode: 'timed', // timed | list
      workSec: 30,
      stationRestSec: 15,
      rounds: 3,
      roundRestSec: 120,
      items: [{ id: `ci-${id}`, name: '', sets: 3, repsText: '12', equip: '地墊' }],
    };
  }
  if (type === 'plyo') {
    return {
      id,
      type: 'plyo',
      title: '增強式／足踝剛性',
      fatigueRule: 'skip_on_red',
      items: [
        {
          id: `pl-${id}`,
          name: '',
          sets: 4,
          value: 8,
          unit: 'reps',
          wf: 2.0,
          restSec: 120,
          equip: '',
          cue: '',
        },
      ],
    };
  }
  return {
    id,
    type: 'tech',
    title: '專項技術／欄架',
    fatigueRule: 'reduce',
    discipline: 'longJump',
    autoInjectTechMarks: true,
    items: [
      {
        id: `tc-${id}`,
        name: '',
        sets: 1,
        reps: 6,
        unit: 'reps',
        approachSteps: '',
        maleSpec: '',
        femaleSpec: '',
        cue: '',
      },
    ],
  };
}

/** 彙算整張多區塊課表的計畫負荷：跑量、高質衝刺、觸地數、PVL (WU)、預估分鐘、sRPE AU 與 PHV 預警 */
export function summarizeWorkoutPlan(workout, { expectedRpe = 6, phvCapWu = 112 } = {}) {
  const blocks = Array.isArray(workout?.blocks) ? workout.blocks : [];
  let plannedKm = 0;
  let plannedHssd90 = 0;
  let totalContacts = 0;
  let plannedPvl = 0;
  let estMinutes = 0;

  for (const b of blocks) {
    if (b.type === 'run') {
      const steps = stepsOf(b);
      const sets = setsOf(b);
      let sec = 0;
      steps.forEach((s, i) => {
        // 沒有選手時以每秒 4 公尺粗估
        const meters = s.unit === 'time' ? s.durationSec * 4 : s.distanceM;
        plannedKm += (sets * s.reps * meters) / 1000;
        if (s.mode === 'MSS' && s.kind === 'fast' && s.highPct >= 90) plannedHssd90 += sets * s.reps * meters;
        // 每組最後一趟之後是組休，不算趟休
        const rests = s.reps - (i === steps.length - 1 ? 1 : 0);
        sec += sets * (s.reps * (s.unit === 'time' ? s.durationSec : s.distanceM / 4) + rests * s.restSec);
      });
      sec += (sets - 1) * (Number(b.setRestSec) || 0);
      estMinutes += Math.max(5, Math.round(sec / 60));
    } else if (b.type === 'strength') {
      const setsSum = (b.items || []).reduce((s, it) => s + (Number(it.sets) || 0), 0);
      estMinutes += Math.round(setsSum * 2.5);
    } else if (b.type === 'circuit') {
      if (b.mode === 'timed') {
        const n = (b.items || []).length;
        const sec =
          (Number(b.rounds) || 1) *
          (n * ((Number(b.workSec) || 30) + (Number(b.stationRestSec) || 15)) +
            (Number(b.roundRestSec) || 120));
        estMinutes += Math.round(sec / 60);
      } else {
        estMinutes += Math.max(8, (b.items || []).length * 3);
      }
    } else if (b.type === 'plyo') {
      for (const it of b.items || []) {
        const contacts = (Number(it.sets) || 0) * (Number(it.value) || 0);
        totalContacts += contacts;
        plannedPvl += Math.round(contacts * (Number(it.wf) || 1.0));
      }
      estMinutes += Math.max(10, (b.items || []).length * 4);
    } else if (b.type === 'tech') {
      estMinutes += Math.max(15, (b.items || []).length * 6);
    }
  }

  return {
    blockCount: blocks.length,
    types: [...new Set(blocks.map((b) => b.type))],
    plannedKm: Math.round(plannedKm * 10) / 10,
    plannedHssd90: Math.round(plannedHssd90),
    totalContacts,
    plannedPvl,
    exceedsPhvCap: plannedPvl > phvCapWu,
    estMinutes,
    plannedSrpeAu: Math.round(estMinutes * (Number(workout?.expectedRpe) || expectedRpe)),
  };
}

/** 判斷課表歸屬哪個快篩類別 */
export function matchesTypeFilter(workout, filterId) {
  if (!filterId || filterId === 'all') return true;
  const types = (workout?.blocks || []).map((b) => b.type);
  if (filterId === 'plyo_tech') return types.includes('plyo') || types.includes('tech');
  return types.includes(filterId);
}
