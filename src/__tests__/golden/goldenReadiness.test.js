/**
 * 黃金測試（五）：狀態「良好」時的處方與估算，以及自訂課表疲勞時的預定趟數。
 * 說明與更新方式同 goldenWorkouts.test.js：npx vitest run src/__tests__/golden -u
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { estimateWorkoutVolumeAndLoad } from '../../engine/analyticsEngine';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { buildStructureText } from '../../engine/paceCalculator';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { sessionPlanOf } from '../../features/workouts/planBlocks';
import { FIXED_NOW, RAW_ATHLETES, SHORT_NAMES } from './goldenAthletes';
import { groupedLines, linesOf, matchGolden } from './goldenFormat';

const athletes = RAW_ATHLETES.map(normalizeAthleteTelemetry);

describe('狀態與自訂課表', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FIXED_NOW);
  });
  afterAll(() => vi.useRealTimers());

  it('狀態良好：每份課的估算和組數文字', async () => {
    const lines = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS).flatMap((w) => {
      const results = athletes.map((athlete, i) => {
        const { prescription: rx, ...estimate } = estimateWorkoutVolumeAndLoad(athlete, w, 'good');
        expect(rx.structureInfo).toEqual(buildStructureText(w, 'good'));
        const { structureInfo: { reductionLabel, isAdjusted }, fatigueWarning } = rx; // 組數和一般相同，已記在 workouts/
        return { athlete: SHORT_NAMES[i], state: '良好', value: { 估算: estimate, 處方: { reductionLabel, isAdjusted, fatigueWarning } } };
      });
      return groupedLines(results).map((l) => `${w.id} ${l}`);
    });
    await matchGolden(lines, 'readiness-good.txt');
  });

  it('自訂課表疲勞時的預定趟數', async () => {
    const run = (more) => ({ id: 'b', type: 'run', title: '虛構主課', fatigueRule: 'reduce', unit: 'dist', distanceM: 150, sets: 1, reps: 1, repRestSec: 60, setRestSec: 120, intensityMode: 'MSS', lowPct: 90, highPct: 95, ...more });
    const base = { id: 'x', code: 'X', name: '虛構自訂課', schemaVersion: 2, fatigueRisk: 'moderate', expectedRpe: 6 };
    const cases = {
      // structure 還是舊的 1×4，內容已改成別的趟數：走 planned × 0.75 那一行
      '組數欄位沒跟著改，12 趟': { ...base, blocks: [run({ reps: 12 })], structure: { sets: 1, reps: 4 } },
      '組數欄位沒跟著改，2 組 5 趟': { ...base, blocks: [run({ sets: 2, reps: 5 })], structure: { sets: 1, reps: 4 } },
      '沒有組數欄位，8 趟': { ...base, blocks: [run({ reps: 8 })] },
      '組數欄位一致，12 趟': { ...base, blocks: [run({ reps: 12 })], structure: { sets: 1, reps: 12 } },
      '恢復課不減': { ...base, fatigueRisk: 'recovery', blocks: [run({ reps: 12 })], structure: { sets: 1, reps: 4 } },
      '兩段跑步，一段不減': { ...base, blocks: [run({ reps: 8 }), run({ id: 'b2', reps: 4, fatigueRule: 'keep' })], structure: { sets: 1, reps: 8 } },
    };
    const lines = Object.entries(cases).flatMap(([name, workout]) => ['normal', 'fatigued'].flatMap((readiness) => {
      const slot = (more) => ({ id: 's', periodLabel: '下午', blocks: [{ id: 'b', category: 'main', mode: 'workout', workoutId: 'x', readiness, ...more }] });
      const map = new Map([['x', workout]]);
      return linesOf({ 照課表: sessionPlanOf(slot(), map), 教練自己填: sessionPlanOf(slot({ plannedReps: 3, expectedRpe: 9 }), map) }, `${name}·${readiness}`);
    }));
    await matchGolden(lines, 'custom-workout-planned-reps.txt');
  });
});
