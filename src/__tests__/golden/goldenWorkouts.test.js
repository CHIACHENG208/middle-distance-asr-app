/**
 * 黃金測試（一）：每一份內建課表 × 四位虛構選手 × 一般／疲勞，把現在算出來的結果記下來。
 *
 * 這不是在說「這些數字是對的」，只是重構時的防護網：數字或文字一變就會失敗。
 * 失敗時：測試名稱是哪份課，每行開頭 [甲·疲勞] 是哪位選手和狀態，後面是欄位。
 *
 * 更新快照（只有確定要改結果時才做，並在 commit 說明原因）：
 *   npx vitest run src/__tests__/golden -u
 * 沒有加 -u 時不會寫任何檔案；缺少快照一律失敗，CI 也一樣。
 *
 * 不重複記的欄位：
 * - 處方裡的 athlete、workout 是輸入本身；metrics 每份課都一樣，記在 athletes/ 底下，這裡只確認沒被改動。
 * - 處方的 primarySegment 是 segments 其中一段，只記是第幾段。
 * - 估算的 prescription 就是同一份處方，只確認兩者相同。
 */
import { existsSync, readdirSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { estimateWorkoutVolumeAndLoad } from '../../engine/analyticsEngine';
import { readWeek } from '../../engine/core/periodization/planReader';
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import { buildStructureText, calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { computeAthleteMetrics } from '../../engine/physiology';
import { mergeBuiltinWorkouts } from '../../features/workouts/builtinWorkouts';
import { sessionPlanOf, workoutPlanOf } from '../../features/workouts/planBlocks';
import { planDistance } from '../../features/workouts/planDistance';
import { normalizeWorkoutToV2 } from '../../features/workouts/workoutAdapter';
import { formatV2WorkoutForLine } from '../../features/workouts/workoutFormatter';
import { FIXED_NOW, RAW_ATHLETES, SHORT_NAMES } from './goldenAthletes';
import { groupedLines, linesOf, matchGolden } from './goldenFormat';

const STATES = [['一般', 'normal'], ['疲勞', 'fatigued']];
const workouts = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS);
const workoutMap = new Map(workouts.map((w) => [w.id, w]));
const athletes = RAW_ATHLETES.map(normalizeAthleteTelemetry);
const metricsOf = new Map(athletes.map((a) => [a.id, computeAthleteMetrics(a)]));

const slotOf = (workoutId, readiness) => ({ id: 'slot', periodLabel: '下午', blocks: [{ id: 'blk', category: 'main', mode: 'workout', workoutId, readiness }] });

/** 一位選手在一種狀態下，這份課所有會用到的結果 */
function resultOf(workout, v2, athlete, readiness) {
  const { athlete: rxAthlete, workout: rxWorkout, metrics, primarySegment, ...rx } = calculateWorkoutPrescription(athlete, workout, readiness);
  expect(rxAthlete).toBe(athlete);
  expect(rxWorkout).toBe(workout);
  expect(metrics).toEqual(metricsOf.get(athlete.id));
  const { prescription, ...estimate } = estimateWorkoutVolumeAndLoad(athlete, workout, readiness);
  expect(prescription).toEqual({ ...rx, athlete, workout, metrics, primarySegment });
  const fatigued = readiness === 'fatigued';
  return {
    處方: { ...rx, 主要段落: rx.segments.indexOf(primarySegment) },
    估算: estimate,
    距離: planDistance(workout, athlete, { fatigued }),
    預定: sessionPlanOf(slotOf(workout.id, readiness), workoutMap, athlete),
    // 疲勞版多一行提醒，行數會錯開，所以分開放，不和一般版逐行對照
    [fatigued ? 'LINE疲勞版' : 'LINE一般版']: formatV2WorkoutForLine(v2, athlete, { fatigued }),
  };
}

/** 和選手無關的部分：課表內容、組數文字、課表本身的預定趟數、排課引擎讀到的劑量 */
function commonLines(workout, v2) {
  const plan = { days: [{ sessions: STATES.map(([, readiness], i) => ({ ...slotOf(workout.id, readiness), id: `slot-${i}` })) }] };
  const { contents } = readWeek(plan, workoutMap);
  return [
    ...linesOf(v2, '課表'),
    ...STATES.flatMap(([label, readiness]) => linesOf(buildStructureText(workout, readiness), `組數文字·${label}`)),
    ...linesOf(workoutPlanOf(workout), '課表預定'),
    // 劑量裡的 blocks 就是上面課表的區塊，不重複記，只記有幾塊
    ...STATES.flatMap(([label], i) => linesOf(contents[i].map(({ blocks, ...o }) => ({ ...o, 區塊數: blocks.length })), `排課劑量·${label}`)),
  ];
}

describe('內建課表的計算結果', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FIXED_NOW);
  });
  afterAll(() => vi.useRealTimers());

  it('課表清單沒有增減，也沒有多餘的快照檔', async () => {
    await matchGolden(workouts.map((w) => `${w.id} ${w.code} ${w.name}`), 'workoutList.txt');
    const known = new Set(workouts.map((w) => `${w.id}.txt`));
    const dir = new URL('./snapshots/workouts', import.meta.url);
    const extra = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.txt') && !known.has(f)) : []; // 第一次產生時還沒有資料夾
    expect(extra, '這些快照已經沒有對應的課表，確認後請直接刪掉').toEqual([]);
  });

  it.each(workouts.map((w) => [w.id, w.name, w]))('%s %s', async (id, name, workout) => {
    const v2 = normalizeWorkoutToV2(workout);
    const results = athletes.flatMap((athlete, i) => STATES.map(([state, readiness]) => (
      { athlete: SHORT_NAMES[i], state, value: resultOf(workout, v2, athlete, readiness) })));
    await matchGolden([
      `# ${id} ${name}`,
      '',
      '## 和選手無關',
      ...commonLines(workout, v2),
      '',
      '## 每位選手（甲＝短跑、乙＝中長跑、丙＝跳躍、丁＝沒有測驗成績；只列名字代表一般和疲勞都一樣）',
      ...groupedLines(results),
    ], `workouts/${id}.txt`);
  });
});
