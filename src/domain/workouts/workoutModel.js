import { isInOutMode, setsOf, stepsOf } from '../../engine/core/runSteps';
import { computeMarkerGeometry, inferMarkerAutoIntensity, isHopMarkerDrill } from '../../engine/core/markerAndInOut';
import { newMove, summarizeMoves } from './moves';
import { isLightWorkout, rolesOf } from './roles';
import { eventOfItem } from './approachVisual';
import { JUMP_EVENTS, createJumpBlock, takeoffsOf, techMinutes } from './jumpSession';

export const BLOCK_TYPES = [
  { id: 'run', label: '跑步／配速' },
  { id: 'strength', label: '重量訓練' },
  { id: 'circuit', label: '核心／循環' },
  { id: 'supp', label: '彈力帶補強／推牆' },
  { id: 'plyo', label: '增強式／足踝' },
  { id: 'tech', label: '專項技術／欄架' },
  { id: 'moves', label: '熱身／活動動作' },
];

/** 開課表時「加內容」的選單：跳高、跳遠、三級跳直接有自己的入口 */
export const ADD_CHOICES = [
  ...BLOCK_TYPES.filter((t) => t.id !== 'tech' && t.id !== 'moves'),
  ...JUMP_EVENTS,
  { id: 'tech', label: '跨欄／跑姿' },
  BLOCK_TYPES.find((t) => t.id === 'moves'),
];

export const WORKOUT_TYPE_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'run', label: '跑步' },
  { id: 'strength', label: '重訓' },
  { id: 'circuit', label: '核心／循環' },
  { id: 'supp', label: '彈力帶補強' },
  { id: 'plyo_tech', label: '跳躍／技術' },
  { id: 'highJump', label: '跳高' },
  { id: 'longJump', label: '跳遠' },
  { id: 'tripleJump', label: '三級跳' },
  { id: 'loaded', label: '負重' },
  { id: 'light', label: '熱身／收操' },
];

export const FATIGUE_RULE_OPTIONS = [
  { id: 'reduce', label: '疲勞日自動減量 (-25%)' },
  { id: 'keep', label: '疲勞日維持原量' },
  { id: 'skip_on_red', label: '紅燈疲勞日略過此區塊' },
];

export function createEmptyBlock(type, { sprint = false } = {}) {
  if (JUMP_EVENTS.some((e) => e.id === type)) return createJumpBlock(type);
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
  if (type === 'supp') return { id, type: 'supp', title: '彈力帶補強', fatigueRule: 'keep', items: [] };
  if (type === 'plyo') {
    return {
      id,
      type: 'plyo',
      title: '跳躍／腳踝彈性',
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
  if (type === 'moves') return { id, type: 'moves', title: '熱身動作', fatigueRule: 'keep', items: [newMove({ name: '慢跑', amount: 800, unit: 'm', run: true }), newMove()] };
  return {
    id,
    type: 'tech',
    title: '跨欄／跑姿',
    fatigueRule: 'reduce',
    discipline: 'hurdle',
    autoInjectTechMarks: true,
    items: [
      {
        id: `tc-${id}`,
        name: '',
        sets: 1,
        reps: 6,
        unit: '趟',
        approachSteps: '',
        maleSpec: '',
        femaleSpec: '',
        cue: '',
      },
    ],
  };
}

/** 彙算整張多區塊課表的計畫負荷：跑量（只算以公尺開的）、全速衝刺、觸地數、PVL (WU)、預估分鐘、sRPE AU 與 PHV 預警 */
// 一次重訓最多算 60 分鐘。國中生重訓抓 60 分以內，隊上課表也常把替代動作一起列出來
const STRENGTH_MAX_MIN = 60;
/** 隊上 J 系列把不同做法（○○版）和不同項目（跳遠／三級跳／跳高）放在同一份，實際只會做其中一種，時間和量只算第一種 */
export function countedBlocks(workout) {
  const blocks = Array.isArray(workout?.blocks) ? workout.blocks : [];
  if (!/^j\d\d$/.test(workout?.id || '')) return blocks;
  let used = false;
  return blocks.filter((b) => {
    if (!/版(本)?(（|$)|^(跳遠|三級跳|跳高)（/.test(b.title || '')) return true;
    const first = !used;
    used = true;
    return first;
  });
}

export function summarizeWorkoutPlan(workout, { expectedRpe = 6, phvCapWu = 112 } = {}) {
  const blocks = countedBlocks(workout);
  let strengthMin = 0;
  let plannedKm = 0;
  let plannedHssd90 = 0;
  let totalContacts = 0;
  let plannedPvl = 0;
  let estMinutes = 0;
  let takeoffs = 0;

  for (const b of blocks) {
    if (b.type === 'run') {
      const steps = stepsOf(b);
      const sets = setsOf(b);
      let sec = 0;
      steps.forEach((s, i) => {
        // 用時間開的跑多遠，要看是誰跑：公里數在 planDistance 照選手算，這裡不猜。4 公尺只用來分辨是不是短衝
        const meters = s.unit === 'time' ? s.durationSec * 4 : s.distanceM;
        if (s.unit !== 'time') plannedKm += (sets * s.reps * meters) / 1000;
        if (isInOutMode(b) && Number(s.sprint90DistM) > 0) {
          plannedHssd90 += sets * s.reps * Number(s.sprint90DistM);
        } else if ((s.mode === 'MSS' || s.mode === 'PB_100m') && s.kind === 'fast' && s.highPct >= 90 && meters <= 120) {
          plannedHssd90 += sets * s.reps * meters;
        }
        // 每組最後一趟之後是組休，不算趟休
        const rests = s.reps - (i === steps.length - 1 ? 1 : 0);
        sec += sets * (s.reps * (s.unit === 'time' ? s.durationSec : s.distanceM / 4) + rests * s.restSec);
      });
      if (b.markerSetup?.enabled && isHopMarkerDrill(b.markerSetup)) {
        const geo = computeMarkerGeometry(b.markerSetup);
        const auto = inferMarkerAutoIntensity(b.markerSetup);
        const contacts = sets * (Number(b.reps) || 1) * geo.count;
        totalContacts += contacts;
        plannedPvl += Math.round(contacts * (auto.wf || 2.0));
      }
      sec += (sets - 1) * (Number(b.setRestSec) || 0);
      estMinutes += Math.max(5, Math.round(sec / 60));
    } else if (b.type === 'strength') {
      const setsSum = (b.items || []).reduce((s, it) => s + (Number(it.sets) || 0), 0);
      strengthMin += setsSum * 2.5;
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
      if (b.markerSetup?.enabled) {
        const geo = computeMarkerGeometry(b.markerSetup);
        const auto = inferMarkerAutoIntensity(b.markerSetup);
        const repFactor = (b.items || []).reduce((acc, it) => acc + (Number(it.sets) || 1), 0) || 3;
        if (geo.isHop) {
          const contacts = repFactor * geo.count;
          totalContacts += contacts;
          plannedPvl += Math.round(contacts * (auto.wf || 2.0));
        }
      }
      estMinutes += Math.max(10, (b.items || []).length * 4);
    } else if (b.type === 'moves' || b.type === 'supp') {
      const sum = summarizeMoves(b.items);
      plannedKm += sum.meters / 1000;
      estMinutes += sum.minutes;
    } else if (b.type === 'tech') {
      if (b.markerSetup?.enabled) {
        const geo = computeMarkerGeometry(b.markerSetup);
        const auto = inferMarkerAutoIntensity(b.markerSetup);
        const totalTrips = (b.items || []).reduce(
          (acc, it) => acc + (Number(it.sets) || 1) * (Number(it.reps) || 1),
          0
        ) || 4;
        if (geo.isHop) {
          const contacts = totalTrips * geo.count;
          totalContacts += contacts;
          plannedPvl += Math.round(contacts * (auto.wf || 2.0));
        } else {
          plannedKm += (totalTrips * geo.totalDistM) / 1000;
        }
      }
      estMinutes += techMinutes(b);
      takeoffs += takeoffsOf(b);
    }
  }

  estMinutes += Math.min(STRENGTH_MAX_MIN, Math.round(strengthMin));

  return {
    blockCount: (workout?.blocks || []).length,
    types: [...new Set(blocks.map((b) => b.type))],
    plannedKm: Math.round(plannedKm * 10) / 10,
    plannedMeters: Math.round(plannedKm * 1000),
    plannedHssd90: Math.round(plannedHssd90),
    totalContacts,
    plannedPvl,
    exceedsPhvCap: plannedPvl > phvCapWu,
    estMinutes,
    takeoffs,
    plannedSrpeAu: Math.round(estMinutes * (Number(workout?.expectedRpe) || expectedRpe)),
  };
}

/** 判斷課表歸屬哪個快篩類別 */
export function matchesTypeFilter(workout, filterId) {
  if (!filterId || filterId === 'all') return true;
  const types = (workout?.blocks || []).map((b) => b.type);
  if (filterId === 'light') return types.includes('moves') || isLightWorkout(rolesOf(workout));
  if (filterId === 'loaded') return (workout?.blocks || []).some((b) => stepsOf(b).some((s) => s.load) || (b.items || []).some((it) => it.loadMode === 'pct_bw' || it.measureMode === 'meters'));
  if (['highJump', 'longJump', 'tripleJump'].includes(filterId)) return (workout?.blocks || []).some((b) => b.type === 'tech' && (b.items || []).some((it) => eventOfItem(it, b) === filterId));
  if (filterId === 'plyo_tech') return types.includes('plyo') || types.includes('tech');
  return types.includes(filterId);
}
