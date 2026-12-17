import { describe, expect, it } from 'vitest';
import { makeTrainingBlock } from '../../data/defaultWeeklyPlan';
import { EXERCISES, addExercises } from '../../data/exerciseLibrary';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { movesFromText, moveText, summarizeMoves } from '../../features/workouts/moves';
import { LOADED_BLOCK_PRESETS } from '../../features/workouts/presets/actionPresets';
import { rolesOf, usageOf, workoutsForRole } from '../../features/workouts/roles';
import { compileV2WorkoutPayload } from '../../features/workouts/workoutAdapter';
import { buildGroupPrescriptionMatrix, formatV2WorkoutForLine } from '../../features/workouts/workoutFormatter';
import { matchesTypeFilter } from '../../features/workouts/workoutModel';
import { resolveStrengthLoadLabel } from '../../features/technical/rmTableModel';
import { computeWeeklyAnalytics, evaluateTrainingBlock } from '../analyticsEngine';
import { itemsFromBlocks, readWeek } from '../core/periodization/planReader';
import { loadKgOf, loadText } from '../core/runLoad';
import { analyzeSession } from '../core/sessionInsight';
import { planTissueAdjustments } from '../core/tissueRules';
import { calculateWorkoutPrescription } from '../paceCalculator';

const all = mergeBuiltinWorkouts([]);
const map = new Map(all.map((w) => [w.id, w]));
const athlete = { id: 'a', name: '測試', groupId: 'sprint', mainEvent: '100m', weightKg: 45, personalBests: [{ event: '100m', mark: '12.60' }], trainingLog: [] };
const blank = { ...athlete, weightKg: null, personalBests: [] };
const preset = (id) => ({ ...LOADED_BLOCK_PRESETS.find((p) => p.id === id).block, id: 'b1' });
const workoutOf = (blocks, over = {}) => compileV2WorkoutPayload({ id: 'x', code: 'X', name: '測試課', goal: 'speed', fatigueRisk: 'high_cns', phases: ['SPP'], groupIds: ['sprint'], schemaVersion: 2, restPlanned: true, blocks, structure: {}, ...over });

describe('熱身課表', () => {
  const warm = makeTrainingBlock({ category: 'warmup', mode: 'workout', workoutId: 'wu-speed' });

  it('跑的距離算進跑量，沒有測驗成績也一樣', () => {
    for (const a of [athlete, blank]) {
      const ev = evaluateTrainingBlock(warm, a, map);
      expect(ev.totalDistM).toBe(800 + 180);
      expect(ev.easyDistM).toBe(ev.totalDistM);
      expect(ev.volumePending).toBe(false);
    }
  });

  it('不算一堂訓練，也不算高強度日；熱身裡放跳躍也一樣', () => {
    const hop = workoutOf([{ id: 'p', type: 'plyo', title: '彈跳', items: [{ name: 'Pogo', sets: 2, value: 10, unit: 'reps', wf: 1.5, restSec: 60 }] }], { id: 'hop', goal: 'plyo_ankle' });
    const plan = { days: Array.from({ length: 7 }, (_, i) => ({ sessionCount: i ? 0 : 1, sessions: i ? [] : [{ id: 's', periodLabel: '下午', blocks: [warm, { ...warm, id: 'h', workoutId: 'hop' }] }] })) };
    expect(readWeek(plan, new Map([...map, ['hop', hop]]), { groupIds: ['sprint'] }).contents[0]).toEqual([]);
    const week = computeWeeklyAnalytics(plan, athlete, [...all, hop]);
    expect(week.highCnsDays).toBe(0);
    expect(week.partDistKm.warmup).toBe(1);
  });

  it('選熱身時只出現熱身課表，常用的在前', () => {
    const usage = usageOf([{ payload: { days: [{ sessions: [{ blocks: [{ mode: 'workout', workoutId: 'wu-morning' }] }] }] } }]);
    const list = workoutsForRole(all, 'warmup', { groupIds: ['sprint'], usage });
    expect(list[0].id).toBe('wu-morning');
    expect(list.every((w) => rolesOf(w).includes('warmup'))).toBe(true);
    expect(list.some((w) => w.id === 's01')).toBe(false);
  });

  it('教練標過的優先，沒標的舊課表不會被當成熱身', () => {
    expect(rolesOf({ goal: 'speed', blocks: [{ type: 'run' }] })).toEqual(['main']);
    expect(rolesOf({ goal: 'speed', roles: ['warmup'], blocks: [{ type: 'run' }] })).toEqual(['warmup']);
  });

  it('熱身文字拆成動作，看不懂的量只留名稱', () => {
    const items = movesFromText('慢跑 2000m + 馬克操 + 4×60m 漸速跑');
    expect(items.map(moveText)).toEqual(['慢跑 2000 公尺', '馬克操', '漸速跑 4×60 公尺']);
    expect(summarizeMoves(items).meters).toBe(2240);
    expect(movesFromText('慢跑 1.2km＋動態伸展 5 分鐘').map(moveText)).toEqual(['慢跑 1200 公尺', '動態伸展 5 分']);
  });
});

describe('負重訓練', () => {
  it('體重百分比換成公斤，沒有體重就不猜', () => {
    const load = { kind: 'sled_pull', unit: 'bw', value: 20 };
    expect(loadKgOf(load, athlete)).toBe(9);
    expect(loadKgOf(load, { weightKg: 52 })).toBe(10.5);
    expect(loadKgOf(load, blank)).toBeNull();
    expect(loadKgOf({ ...load, unit: 'kg', value: 7.5 }, blank)).toBe(7.5);
    expect(loadText({ ...load, dir: 'back' })).toBe('倒退拉雪橇 20% 體重');
    expect(loadText({ kind: 'hill', unit: 'level', level: '陡' })).toBe('上坡（陡）');
  });

  it('負重衝刺判為加速、要留恢復時間，各畫面都不給平地秒數', () => {
    const w = workoutOf([preset('preset-sled')]);
    const insight = analyzeSession(w.blocks, { groupIds: ['sprint'] });
    expect(insight.types).toContain('acceleration');
    expect(insight.nextHardHours).toBeGreaterThanOrEqual(48);
    const rx = calculateWorkoutPrescription(athlete, w, 'normal');
    expect(rx.primarySegment.isNonPaceMode).toBe(true);
    expect(rx.primarySegment.exercises[0]).toContain('9 公斤，用全力');
    expect(formatV2WorkoutForLine(w, athlete)).toContain('9 公斤，用全力');
    expect(buildGroupPrescriptionMatrix(w, [athlete, blank]).rows.map((r) => r.values[0])).toEqual(['9 公斤，用全力', '20% 體重（還沒填體重），用全力']);
  });

  it('負重跑的距離照算，沒有成績也不會變 0', () => {
    const w = workoutOf([preset('preset-sled')]);
    const ev = evaluateTrainingBlock({ id: 'm', category: 'main', mode: 'workout', workoutId: 'x' }, blank, new Map([['x', w]]));
    expect(ev.totalDistM).toBe(160);
    expect(ev.durationMin).toBeLessThan(40);
  });

  it('複合課每一段可以各自負重', () => {
    const w = workoutOf([preset('preset-sled-free')]);
    const rx = calculateWorkoutPrescription(athlete, w, 'normal');
    expect(rx.segments.map((s) => Boolean(s.load))).toEqual([true, false]);
    expect(w.structure.standardText).toBe('3 組 ×（2×20m 拉雪橇 20% 體重 ＋ 30m）');
  });

  it('扛走類算肌力，單位可以是公尺', () => {
    const blocks = addExercises([], [EXERCISES.find((x) => x.id === 'farmer')]);
    const w = workoutOf(blocks);
    expect(w.segments[0].exercises[0]).toBe('農夫走路 3×20 公尺 (20% 體重)');
    expect(resolveStrengthLoadLabel(blocks[0].items[0], athlete)).toBe('9 kg（20% 體重）');
    expect(itemsFromBlocks(blocks, ['sprint'])[0].type).toBe('strength');
    expect(matchesTypeFilter(w, 'loaded')).toBe(true);
  });

  it('跟腱緊繃時提醒避開負重跑和上坡', () => {
    const w = workoutOf([preset('preset-sled')]);
    expect(planTissueAdjustments(w, { injuryStatus: [{ part: '跟腱', level: 'tight' }] }).conflicts).toContain('loaded_run');
  });
});
