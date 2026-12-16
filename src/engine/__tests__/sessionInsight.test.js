import { describe, expect, it } from 'vitest';
import { analyzeBlock, analyzeRunBlock, analyzeSession, formatRest, listImpossibleTargets, plannedRepsOf, roundRest } from '../core/sessionInsight';
import { SESSION_TYPES } from '../core/sessionRules';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { compileV2WorkoutPayload } from '../../features/workouts/workoutAdapter';
import { initialManual, resolveAutoPlan, withAutoRest } from '../../features/workouts/autoPlan';
import { dayPlansOf, resolvePlanWorkout } from '../../features/workouts/planBlocks';
import { analyzeWeeklyPlan, makeTrainingBlock, normalizeWeeklyPlan } from '../../data/defaultWeeklyPlan';
import { prepareRun } from '../../components/weekly/WeeklyRunFields';
import { buildSessionResult, completionPctOf } from '../../features/checkin/sessionResult';
import { appLogToDb, dbLogToApp } from '../../services/supabaseClient';
import { formatWeeklyPlanForLine } from '../../utils/clipboardFormatter';

const run = (distanceM, reps, mode, low, high = low, over = {}) => ({
  id: 'r', type: 'run', title: '主課', runMode: 'standard', distanceM, sets: 1, reps, intensityMode: mode,
  lowPct: low, highPct: high, repRestSec: 90, setRestSec: 180, restAuto: true, ...over,
});
const athlete = (over = {}) => ({
  id: 'a', name: '虛構', groupId: 'distance', mainEvent: '400m',
  personalBests: [{ event: '200m', mark: '27.00' }, { event: '400m', mark: '60.00' }], ...over,
});

describe('課表判讀', () => {
  it.each([
    ['sprint', run(30, 5, 'PB_100m', 95, 100), 'acceleration', '3 分'],
    ['sprint', run(30, 3, 'MSS', 98, 100), 'max_velocity', '7 分'],
    ['sprint', run(100, 4, 'PB_100m', 95, 98), 'sprint_endurance', '12 分'],
    ['sprint', run(60, 5, 'PB_100m', 90, 94), 'speed_endurance', '2 分'],
    ['sprint', run(200, 8, 'PB_200m', 65, 70), 'tempo', '2 分'],
    ['distance', run(200, 4, 'PB_400m', 95), 'lactate_production', '3 分'],
    ['distance', run(400, 3, 'PB_400m', 95, 98), 'lactate_production', '11 分'],
    ['distance', run(200, 10, 'PB_800m', 100), 'lactate_tolerance', '1 分 15 秒'],
    ['distance', run(1000, 5, 'PB_3000m', 100), 'vo2max', '3 分'],
    ['distance', run(1000, 6, 'MAS', 84, 86), 'threshold', '45 秒'],
    ['distance', run(5000, 1, 'MAS', 65, 70), 'easy', '0 秒'],
  ])('%s %o → %s', (scheme, block, type, rest) => {
    const r = analyzeRunBlock(block, { scheme });
    expect(r.type).toBe(type);
    expect(formatRest(r.restSec)).toBe(rest);
  });

  it('跑 200m 用 400m PB：超過 100% 也合理，只有比 200m 最佳還快才警告', () => {
    expect(analyzeRunBlock(run(200, 4, 'PB_400m', 105)).warnings).toEqual([]);
    expect(analyzeRunBlock(run(200, 4, 'PB_400m', 115)).warnings[0]).toContain('還快');
    // 27.00 秒的選手：400m PB 60 秒的 112% 是 26.8 秒，比自己的 200m 還快
    expect(listImpossibleTargets([run(200, 4, 'PB_400m', 112)], [athlete()])).toEqual([{ id: 'a', name: '虛構', distanceM: 200 }]);
    expect(listImpossibleTargets([run(200, 4, 'PB_400m', 108)], [athlete()])).toEqual([]);
  });

  it('單趟越快，建議趟休不會變短；總在文獻範圍內', () => {
    for (const d of [200, 300, 400]) {
      let prev = 0;
      for (let pct = 92; pct <= 100; pct += 1) {
        const r = analyzeRunBlock(run(d, 3, 'PB_400m', pct));
        const [lo, hi] = SESSION_TYPES[r.type].rest;
        expect(r.restSec).toBeGreaterThanOrEqual(Math.max(prev, lo));
        expect(r.restSec).toBeLessThanOrEqual(hi);
        prev = r.restSec;
      }
    }
    expect(roundRest(100)).toBe(105);
  });

  it('總量偏多時拉長恢復並提醒', () => {
    const few = analyzeRunBlock(run(300, 3, 'PB_400m', 98));
    const many = analyzeRunBlock(run(300, 7, 'PB_400m', 98));
    expect([few.hours, many.hours]).toEqual([48, 72]);
    expect(many.expectedRpe).toBe(few.expectedRpe + 1);
  });

  it('同時給短跑與中長跑時各判讀一次，採恢復較久的', () => {
    const r = analyzeBlock(run(200, 6, 'PB_400m', 80), { groupIds: ['distance', 'sprint'] });
    expect(r.others).toHaveLength(1);
    expect(r.hours).toBe(48);
  });

  it('主項 PB 依選手主項判讀；沒有選手時不猜', () => {
    const block = run(300, 3, 'PB_MAIN', 95);
    expect(analyzeBlock(block, { groupIds: ['distance'] })).toBeNull();
    expect(analyzeBlock(block, { groupIds: ['distance'], athletes: [athlete()] }).type).toBe('lactate_production');
  });

  it('重訓與跳躍也算進恢復時數', () => {
    const heavy = { type: 'strength', items: [{ loadMode: 'pct_1rm', loadValue: 85 }] };
    const s = analyzeSession([run(1000, 6, 'MAS', 84, 86), heavy]);
    expect(s.nextHardHours).toBe(72);
    expect(s.primary.type).toBe('threshold');
    expect(plannedRepsOf([run(200, 4, 'MAS', 100, 100, { sets: 2 }), run(3000, 1, 'MAS', 70)])).toBe(8);
  });
});

describe('自動帶入與手動修改', () => {
  it('自動時跟著強度更新，教練改過就不動', () => {
    const auto = run(400, 3, 'PB_400m', 95, 98, { restAuto: true });
    expect(withAutoRest(auto, {}).repRestSec).toBe(660);
    expect(withAutoRest({ ...auto, restAuto: false }, {}).repRestSec).toBe(90);
  });

  it('既有課表保留原本分類，新課表自動判讀', () => {
    const blocks = [run(400, 3, 'PB_400m', 95, 98)];
    expect(resolveAutoPlan(blocks, {}, {}).plan).toEqual({ goal: 'specific', fatigueRisk: 'high_lactate', expectedRpe: 8, nextHardHours: 48 });
    const manual = initialManual({ goal: 'vo2max', fatigueRisk: 'low' });
    expect(resolveAutoPlan(blocks, {}, manual).plan).toMatchObject({ goal: 'vo2max', fatigueRisk: 'low', expectedRpe: 8 });
    expect(resolveAutoPlan(blocks, {}, { nextHardHours: 60 }).plan.nextHardHours).toBe(60);
  });
});

describe('短跑課表', () => {
  const sprinter = athlete({ groupId: 'sprint', mainEvent: '100m', personalBests: [{ event: '100m', mark: '12.40' }, { event: '400m', mark: '58.00' }] });
  const seg = (block) => calculateWorkoutPrescription(sprinter, compileV2WorkoutPayload({ id: 'w', name: 'w', blocks: [block] })).primarySegment;

  it('80m 以內不用平均速度換算秒數', () => {
    const s = seg(run(30, 5, 'PB_100m', 95, 100));
    expect(s.repTarget).toBe('全力跑');
    expect(s.speedMsText).toContain('慢 3%');
    expect(s.isPendingBaseline).toBe(false);
  });

  it('200m 用 400m PB 換算，並以速度呈現', () => {
    const s = seg(run(200, 4, 'PB_400m', 95));
    expect(s.repTarget).toBe('30.5s');
    expect(s.sprintView).toBe(true);
    expect(seg(run(400, 2, 'PB_400m', 90)).speedMsText).toContain('每 100m 16.1');
  });
});

describe('週課表自訂文字與預定趟數', () => {
  const custom = (over = {}) => makeTrainingBlock({
    id: 'c1', category: 'main', mode: 'custom', customTitle: '速耐 200',
    run: prepareRun(run(200, 4, 'PB_400m', 95, 95, { restAuto: true }), [athlete()]), ...over,
  });
  const plan = (days) => normalizeWeeklyPlan({
    title: '週', days: Array.from({ length: 7 }, (_, i) => days[i]
      ? { sessionCount: 1, sessions: [{ id: `s${i}`, periodLabel: '下午', blocks: [days[i]] }] } : { sessionCount: 0 }),
  });

  it('自訂文字設定 PB 後，LINE 文字有目標秒數與休息；純文字不受影響', () => {
    const text = formatWeeklyPlanForLine(plan([custom()]), athlete(), []);
    expect(text).toContain('31.6s');
    expect(text).toContain('趟休 3 分');
    expect(resolvePlanWorkout(makeTrainingBlock({ mode: 'custom', customTitle: '慢跑' }), new Map())).toBeNull();
  });

  it('預定趟數與強度：週課表填的優先，減量時跟著減', () => {
    const day = (blk) => plan([blk]).days[0];
    expect(dayPlansOf(day(custom()), new Map())[0]).toMatchObject({ plannedReps: 4, expectedRpe: 8 });
    expect(dayPlansOf(day(custom({ plannedReps: 3, expectedRpe: 6 })), new Map())[0]).toMatchObject({ plannedReps: 3, expectedRpe: 6 });
    expect(dayPlansOf(day(custom({ readiness: 'fatigued' })), new Map())[0].plannedReps).toBe(3);
  });

  it('依每堂建議時數檢查間隔，不只看連續兩天', () => {
    const workouts = [{ id: 'h', name: '高強度課', fatigueRisk: 'high_lactate', nextHardHours: 72, goal: 'specific', segments: [], structure: {} }];
    const wk = makeTrainingBlock({ category: 'main', mode: 'workout', workoutId: 'h' });
    expect(analyzeWeeklyPlan(plan([wk, null, wk]), workouts).warnings[0]).toContain('72 小時');
    expect(analyzeWeeklyPlan(plan([wk, null, null, wk]), workouts).warnings).toEqual([]);
  });

  it('回報存下預定與實際；沒填趟數不當成零', () => {
    const plans = [{ key: 'k', label: '下午 速耐', plannedReps: 6, expectedRpe: 8 }];
    const r = buildSessionResult(plans, { completedReps: 4, incompleteReason: 'tired' });
    expect(Math.round(completionPctOf(r))).toBe(67);
    expect(completionPctOf(buildSessionResult(plans, { completedReps: null }))).toBeNull();
    expect(completionPctOf(buildSessionResult(plans, { completedReps: 0 }))).toBe(0);
    expect(buildSessionResult([], {})).toBeNull();
    const row = appLogToDb('a', { date: '2026-12-16', cr10: 8, sessionResult: r });
    expect(dbLogToApp(row).sessionResult).toEqual(r);
    expect(appLogToDb('a', { sessionResult: r }, { includeSessionResult: false }).session_result).toBeUndefined();
  });
});
