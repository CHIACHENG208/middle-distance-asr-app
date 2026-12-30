import { formatSeconds as formatRest, isHiitMode, isInOutMode, isStepped, runText, setsOf, stepText, stepsOf } from '../../engine/core/runSteps';
import { isSkippedWhenTired, reduceRunBlock } from '../../engine/core/fatigueReduction';
import { computeMarkerGeometry, formatHiitRestEn, formatInOutRestEn } from '../../engine/core/markerAndInOut';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { libraryBlocksOf } from './libraryBlocks';
import { inferLiftKey } from './workoutTextParser';
import { moveText } from './moves';
import { suppLine, suppText } from './supp';
import { fixedLoadText } from './strengthLoad';
import { LEGACY_REST, hasOwnDose, isAsWritten, markAsWritten, readDoseLine } from './legacyDose';
import { EXERCISES } from '../../data/exerciseLibrary';

const LEGACY_MODE_MAP = {
  RM: 'strength',
  CIRCUIT: 'circuit',
  PLYO: 'plyo',
  TECH: 'tech',
};

/** 舊課表的一行重訓：拆得開就拆成組、次、%1RM；拆不開就照原文，不猜 */
function legacyStrengthItem(line, id, { sets, reps }) {
  const d = readDoseLine(line);
  const base = {
    id, name: d?.name || line, sets: d?.sets || sets, measureMode: d?.unit || 'reps', repsValue: d?.reps || reps,
    loadMode: d?.pct ? 'pct_1rm' : 'bodyweight', loadValue: d?.pct || '', loadUnknown: !d?.pct,
    refLift: inferLiftKey(d?.name || line), restSec: d?.restSec || LEGACY_REST, restUnknown: !d?.restSec, pairedWithPrev: false, tempo: '',
    pyramidText: d?.repsText || '', maleSpec: '', femaleSpec: '', cue: d?.note || '',
  };
  return !d && hasOwnDose(line) ? markAsWritten(base) : base;
}

/** 舊課表的一行跳躍或技術：同上；名稱和動作庫一樣時，帶出動作庫的腳步圖 */
function legacyMoveItem(line, base, key) {
  const d = readDoseLine(line);
  const foot = EXERCISES.find((x) => x.name === (d?.name || line) && x.footPattern)?.footPattern;
  const item = { ...base, name: d?.name || line, ...(foot ? { footPattern: foot } : {}) };
  if (!d) return hasOwnDose(line) ? markAsWritten(item) : item;
  const side = d.unit === 'per_side' ? '左右各做' : '';
  return { ...item, ...(d.restSec ? { restSec: d.restSec, restUnknown: false } : {}), sets: d.sets, [key]: d.reps, unit: d.unit === 'per_side' ? 'reps' : d.unit, cue: [side, d.repsText && `每組 ${d.repsText}`, d.note].filter(Boolean).join('；') };
}

/** 舊課表沒存是哪個跳躍項目，看段落名稱；圓盤跑、欄架、輕鬆跑不是跳遠 */
const disciplineOf = (label = '') => (/跳高/.test(label) ? 'highJump' : /三級跳/.test(label) ? 'tripleJump' : /跳遠|起跳|空中|落地/.test(label) ? 'longJump' : 'hurdle');

/** 「1. 後踢 ｜ 2. 推髖」是兩站寫在同一行，拆開並拿掉編號（畫面會自己編） */
const stationsOf = (line) => {
  const parts = String(line).split(/\s*｜\s*/);
  return parts.every((x) => /^\d+\.\s/.test(x)) ? parts.map((x) => x.replace(/^\d+\.\s*/, '')) : [line];
};

/** 舊編輯器按「加區塊」留下的空白預設段：沒有內容，數字全是預設值。不是教練排的 200m */
const isLeftover = (seg, idx, all) =>
  idx > 0 && all[0].mode in LEGACY_MODE_MAP && seg.label === `區塊 ${idx + 1}` && seg.mode === 'MAS' && !seg.exercises?.length &&
  seg.unitType === 'dist' && Number(seg.unitVal) === 200 && Number(seg.lowPct) === 0.9 && Number(seg.highPct) === 0.95;

/** 讀取任何課表時皆經此函式：v2 原樣回傳；v1 舊課表自動轉為 blocks[]，不破壞原欄位 */
export function normalizeWorkoutToV2(workout) {
  if (!workout) return workout;
  if (workout.schemaVersion === 2 && Array.isArray(workout.blocks)) return workout;

  const library = libraryBlocksOf(workout, DEFAULT_WORKOUTS);
  if (library) return { ...workout, schemaVersion: 2, blocks: library, rainBackupWorkoutId: workout.rainBackupWorkoutId || '' };

  const segments = Array.isArray(workout.segments) ? workout.segments : [];
  const blocks = segments.filter((seg, idx) => !isLeftover(seg, idx, segments)).map((seg, idx) => {
    const mappedType = LEGACY_MODE_MAP[seg.mode] || 'run';
    const id = `legacy-${workout.id || 'w'}-${idx}`;

    // 距離填 0、單位寫「次」的是徒手動作（例如背肌 2×12 次），不是跑步
    if (mappedType === 'run' && seg.unitType === 'dist' && seg.unitVal !== undefined && Number(seg.unitVal) === 0 && workout.structure?.unitDesc === '次') {
      return {
        id, type: 'moves', title: workout.name || seg.label, fatigueRule: 'keep',
        items: [{ id: `${id}-m0`, name: workout.name || seg.label, sets: Number(workout.structure?.sets) || 1, amount: Number(workout.structure?.reps) || 0, unit: 'reps', run: false, cue: '' }],
      };
    }

    if (mappedType === 'run') {
      return {
        id,
        type: 'run',
        title: seg.label || '跑步配速',
        fatigueRule: 'reduce',
        runMode: 'standard',
        unit: seg.unitType === 'time' ? 'time' : 'dist',
        durationSec: seg.unitType === 'time' ? Number(seg.unitVal) || 0 : undefined,
        distanceM: seg.unitType === 'dist' ? Number(seg.unitVal) || 400 : 400,
        restNote: workout.structure?.restText || '',
        restUnknown: true, // 舊格式只有文字說明，下面的秒數是預設值，不能拿來判讀
        sets: Number(workout.structure?.sets) || 1,
        reps: Number(workout.structure?.reps) || 4,
        repRestSec: 90,
        setRestSec: 180,
        intensityMode: seg.mode || 'MAS',
        lowPct: Math.round((Number(seg.lowPct) || 0.9) * 100),
        highPct: Math.round((Number(seg.highPct) || 1.0) * 100),
        fixedSec: '',
        compoundText: (seg.exercises || []).join('；'),
        isNonMotorized: false,
        cue: workout.cues || '',
      };
    }

    if (mappedType === 'strength') {
      return {
        id,
        type: 'strength',
        title: seg.label || '重量訓練',
        fatigueRule: 'reduce',
        items: (seg.exercises || []).map((ex, i) => legacyStrengthItem(ex, `${id}-s${i}`, { sets: Number(workout.structure?.sets) || 4, reps: Number(seg.unitVal) || 8 })),
      };
    }

    if (mappedType === 'circuit') {
      return {
        id,
        type: 'circuit',
        title: seg.label || '核心／循環',
        fatigueRule: 'keep',
        mode: seg.unitType === 'sec' ? 'timed' : 'list',
        workSec: seg.unitType === 'sec' ? Number(seg.unitVal) || 30 : 30,
        restUnknown: true, // 站間和圈間休息是預設值，畫面改寫原課表的休息說明
        stationRestSec: 15,
        rounds: Number(workout.structure?.sets) || 3,
        roundRestSec: 120,
        items: (seg.exercises || []).flatMap(stationsOf).map((ex, i) => {
          const item = { id: `${id}-c${i}`, name: ex, sets: 3, repsText: String(seg.unitVal || 12), equip: '' };
          return seg.unitType !== 'sec' && hasOwnDose(ex) ? markAsWritten(item) : item;
        }),
      };
    }

    if (mappedType === 'plyo') {
      return {
        id,
        type: 'plyo',
        title: seg.label || '增強式／足踝',
        fatigueRule: 'skip_on_red',
        items: (seg.exercises || []).map((ex, i) => legacyMoveItem(ex, {
          id: `${id}-p${i}`,
          sets: Number(workout.structure?.sets) || 4,
          value: Number(seg.unitVal) || 8,
          unit: seg.unitType === 'dist' ? 'm' : 'reps',
          wf: 2.0,
          restSec: LEGACY_REST,
          restUnknown: true,
          equip: '',
          cue: '',
        }, 'value')),
      };
    }

    return {
      id,
      type: 'tech',
      title: seg.label || '專項技術',
      fatigueRule: 'reduce',
      discipline: disciplineOf(seg.label),
      autoInjectTechMarks: true,
      items: (seg.exercises || []).map((ex, i) => legacyMoveItem(ex, {
        id: `${id}-t${i}`,
        sets: Number(workout.structure?.sets) || 1,
        reps: Number(seg.unitVal) || 6,
        unit: 'reps',
        approachSteps: '',
        maleSpec: '',
        femaleSpec: '',
        cue: '',
      }, 'reps')),
    };
  });

  return {
    ...workout,
    restNote: blocks.some((b) => b.type === 'run') ? '' : workout.structure?.restText || '',
    schemaVersion: 2,
    blocks: blocks.length > 0 ? blocks : [],
    rainBackupWorkoutId: workout.rainBackupWorkoutId || '',
  };
}

/** 休息說明；In-and-Out 與 HIIT 同步顯示英文 REST / OFF / SET REST */
export function restTextOf(block) {
  if (isInOutMode(block)) return formatInOutRestEn(block);
  if (isHiitMode(block)) return formatHiitRestEn(block);
  if (block.restUnknown) return block.restNote || ''; // 舊課表照原文，不拿預設秒數充數
  const setRest = setsOf(block) > 1 ? (Number(block.setRestSec) > 0 ? `組休 ${formatRest(block.setRestSec)}` : '組間不停') : '';
  if (!isStepped(block)) {
    if (!(Number(block.reps) > 1)) return setRest || '連續跑';
    return [`趟休 ${formatRest(block.repRestSec)}`, setRest].filter(Boolean).join(' / ');
  }
  const steps = stepsOf(block);
  const rests = steps
    .filter((s, i) => s.kind !== 'float' && s.restSec > 0 && (s.reps > 1 || i < steps.length - 1))
    .map((s) => `${stepText(s)} 後${s.restFloat ? '慢跑' : '休'} ${formatRest(s.restSec)}`);
  return [...rests, setRest].filter(Boolean).join(' / ') || '段間連續';
}

/** 儲存 v2 課表時同步反編譯出相容 segments[] 與 structure，確保週課表／備份檔／舊配速引擎零斷裂 */
/** 整堂只有一段計時連續跑時的分鐘數 */
function continuousMinsOf(blocks) {
  const [b] = blocks;
  if (blocks.length !== 1 || b.type !== 'run' || b.unit !== 'time' || isStepped(b)) return undefined;
  return setsOf(b) * (Number(b.reps) || 1) === 1 ? Math.round(Number(b.durationSec) / 60) || undefined : undefined;
}

/** 疲勞日的課表文字：單一標準間歇由配速引擎處理，多區塊或分段課在這裡先算好 */
function fatiguedTextOf(blocks) {
  if (!blocks.some((b) => b.type === 'run')) return undefined;
  if (blocks.length === 1 && !isStepped(blocks[0])) return undefined;
  return blocks
    .filter((b) => !isSkippedWhenTired(b))
    .map((b) => (b.type === 'run' ? runText(b.fatigueRule === 'keep' ? b : reduceRunBlock(b)) : b.title))
    .join(' ＋ ') || undefined;
}

/** 有負重的段落帶著重量一起存，各畫面才換得出每個人的公斤數 */
const loadFields = (s) => (s?.load ? { load: s.load, loadStep: { lowPct: s.lowPct, highPct: s.highPct, kind: s.kind }, loadLabel: stepText(s) } : {});

export function compileV2WorkoutPayload(v2Workout) {
  const blocks = Array.isArray(v2Workout?.blocks) ? v2Workout.blocks : [];
  const segments = blocks.flatMap((b, idx) => {
    if (b.type === 'run') {
      const ex = [];
      if (isInOutMode(b) || isHiitMode(b)) ex.push(`${runText(b)} (${restTextOf(b)})`);
      else if (!isStepped(b) && b.runMode !== 'standard' && b.compoundText) ex.push(b.compoundText);
      if (b.markerSetup?.enabled) {
        const geo = computeMarkerGeometry(b.markerSetup);
        ex.push(`${geo.headline} · ${geo.layoutText}`);
      }
      if (b.isNonMotorized) ex.push('無動力跑步機執行');
      // 複合課每一段各自換算目標
      if (isStepped(b)) {
        return stepsOf(b).map((s, i) => ({
          label: `${b.title || '跑步'} 第 ${i + 1} 段 ${stepText(s)}`,
          ...loadFields(s),
          mode: s.mode,
          lowPct: s.lowPct / 100,
          highPct: s.highPct / 100,
          unitType: s.unit,
          unitVal: s.unit === 'time' ? s.durationSec : s.distanceM,
          exercises: ex,
        }));
      }
      return {
        ...loadFields(stepsOf(b)[0]),
        label: b.title || `跑步區段 ${idx + 1}`,
        mode: b.intensityMode || 'MAS',
        lowPct: (Number(b.lowPct) || 95) / 100,
        highPct: (Number(b.highPct) || Number(b.lowPct) || 100) / 100,
        unitType: b.hill ? 'hill' : b.unit === 'time' ? 'time' : 'dist',
        ...(b.hill ? { hillUnit: b.unit === 'time' ? 'time' : 'dist' } : {}),
        unitVal: b.unit === 'time' ? Number(b.durationSec) || 60 : Number(b.distanceM) || 400,
        exercises: ex,
      };
    }
    if (b.type === 'strength') {
      const pcts = (b.items || [])
        .filter((it) => it.loadMode === 'pct_1rm' && Number(it.loadValue) > 0)
        .map((it) => Number(it.loadValue));
      const lo = pcts.length > 0 ? Math.min(...pcts) / 100 : 0.7;
      const hi = pcts.length > 0 ? Math.max(...pcts) / 100 : 0.85;
      return {
        label: b.title || '重量訓練',
        mode: 'RM',
        ...(pcts.length ? {} : { noPct: true }), // 沒有用 1RM 百分比，不要顯示預設的 70–85%
        lowPct: lo,
        highPct: hi,
        unitType: 'reps',
        unitVal: Number(b.items?.[0]?.repsValue) || 8,
        exercises: (b.items || [])
          .filter((it) => it.name)
          .map((it) => isAsWritten(it) ? it.name : `${it.name} ${it.sets}×${it.pyramidText || `${it.repsValue}${{ meters: ' 公尺', seconds: ' 秒' }[it.measureMode] || ''}`}${fixedLoadText(it)}`),
      };
    }
    if (b.type === 'circuit') {
      return {
        label: b.title || '核心／循環',
        mode: 'CIRCUIT',
        lowPct: 0.7,
        highPct: 0.8,
        unitType: b.mode === 'timed' ? 'sec' : 'reps',
        unitVal: b.mode === 'timed' ? Number(b.workSec) || 30 : 12,
        exercises: (b.items || [])
          .filter((it) => it.name)
          .map((it) => (b.mode === 'timed' ? `${it.name}${it.equip ? ` (${it.equip})` : ''}` : `${it.name} ${it.sets}×${it.repsText}`)),
      };
    }
    if (b.type === 'plyo') {
      return {
        label: b.title || '增強式／足踝',
        mode: 'PLYO',
        lowPct: 0.85,
        highPct: 0.95,
        unitType: b.items?.[0]?.unit === 'm' ? 'dist' : 'reps',
        unitVal: Number(b.items?.[0]?.value) || 8,
        exercises: (b.items || [])
          .filter((it) => it.name)
          .map((it) => isAsWritten(it) ? it.name : `${it.name} ${it.sets}×${it.value}${it.unit} (WF ${it.wf})`),
      };
    }
    if (b.type === 'supp') {
      return { label: b.title || '彈力帶補強', mode: 'CIRCUIT', noPct: true, lowPct: 0.5, highPct: 0.6, unitType: 'reps', unitVal: 1, exercises: (b.items || []).filter((it) => it.name).map(suppText) };
    }
    if (b.type === 'moves') {
      return { label: b.title || '活動動作', mode: 'TECH', noPct: true, lowPct: 0.5, highPct: 0.6, unitType: 'reps', unitVal: 1, exercises: (b.items || []).filter((it) => it.name).map((it) => `${moveText(it)}${it.cue ? `（${it.cue}）` : ''}`) };
    }
    return {
      label: b.title || '專項技術',
      mode: 'TECH',
      lowPct: 0.9,
      highPct: 0.95,
      unitType: 'reps',
      unitVal: Number(b.items?.[0]?.reps) || 6,
      exercises: (b.items || [])
        .filter((it) => it.name)
        .map((it) => isAsWritten(it) ? it.name : `${it.name} ${it.sets}×${it.reps}${it.unit}${it.cue ? ` (${it.cue})` : ''}`),
    };
  });

  const safeSegments =
    segments.length > 0
      ? segments
      : [{ label: '主課段', mode: 'MAS', lowPct: 0.9, highPct: 0.95, unitType: 'dist', unitVal: 400, exercises: [] }];

  const firstRun = blocks.find((b) => b.type === 'run');
  const autoStandardText =
    blocks
      .map((b) => {
        if (b.type === 'run') {
          return runText(b);
        }
        if (b.type === 'moves') return (b.items || []).filter((it) => it.name).map(moveText).join('、') || b.title;
        if (b.type === 'supp') return suppLine(b.items) || b.title;
        return `${b.title} (${(b.items || []).length}項)`;
      })
      .join(' ＋ ') || '自訂積木課表';

  return {
    ...v2Workout,
    schemaVersion: 2,
    blocks,
    segments: safeSegments,
    structure: {
      ...(v2Workout.structure || {}),
      // 依目前的區塊重算，避免改過內容後仍沿用舊課表的值
      fatiguedTemplate: fatiguedTextOf(blocks),
      continuousMins: continuousMinsOf(blocks),
      sets: Number(firstRun?.sets) || Number(v2Workout.structure?.sets) || 1,
      reps: isStepped(firstRun) ? 1 : Number(firstRun?.reps) || Number(v2Workout.structure?.reps) || 4,
      unitDesc: isStepped(firstRun)
        ? stepsOf(firstRun).map(stepText).join(' ＋ ')
        : firstRun ? stepText({ ...stepsOf(firstRun)[0], reps: 1 }) : v2Workout.structure?.unitDesc || '多區塊',
      standardText: v2Workout.structure?.standardText?.trim() || autoStandardText,
      restText: firstRun
        ? restTextOf(firstRun)
        : v2Workout.structure?.restText || '照每個動作的休息時間',
    },
  };
}
