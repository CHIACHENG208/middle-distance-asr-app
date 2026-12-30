/** 複合、變速、金字塔與多區塊課表：判讀、換算、跑量。數字都可以手算核對 */
import { describe, expect, it } from 'vitest';
import { analyzeRunBlock, analyzeSession, plannedOf } from '../core/sessionInsight';
import { eventFitOf, eventProfileOf, indicatorsFor } from '../core/eventIndicators';
import { reduceRunBlock } from '../core/fatigueReduction';
import { runText, stepsOf } from '../core/runSteps';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { estimateWorkoutVolumeAndLoad } from '../analyticsEngine';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { compileV2WorkoutPayload, normalizeWorkoutToV2, restTextOf } from '../../domain/workouts/workoutAdapter';
import { formatV2WorkoutForLine, listMissingPb, resolveRunTargets } from '../../domain/workouts/workoutFormatter';
import { parseRunText } from '../../features/workouts/runTextParser';
import { applyParsed } from '../../features/workouts/editors/RunStepFields';
import { withAutoRest } from '../../domain/workouts/autoPlan';
import { workoutPlanOf } from '../../domain/workouts/planBlocks';
import { createEmptyBlock } from '../../domain/workouts/workoutModel';

const base = (over = {}) => ({ ...createEmptyBlock('run'), id: 'b', title: '主課', intensityMode: 'PB_800m', lowPct: 100, highPct: 100, ...over });
const fromText = (text, over) => {
  const block = base(over);
  const parsed = parseRunText(text);
  expect(parsed.ok).toBe(true);
  return { ...block, ...applyParsed(block, parsed, text) };
};
const runner = {
  id: 'a', name: '虛構', groupId: 'distance', mainEvent: '800m', sex: 'male', masMethod: '6min', masValue: 1620, mssMethod: '30m_fly', mssValue: 4.0,
  personalBests: [{ event: '400m', mark: '60.00' }, { event: '800m', mark: '2:20.00' }, { event: '1500m', mark: '4:50.00' }],
};
const workout = (blocks, over = {}) => compileV2WorkoutPayload({ id: 'x', name: 'x', restPlanned: true, fatigueRisk: 'moderate', blocks, ...over });

describe('文字轉分段', () => {
  it.each([
    ['3×(300m+200m) 休 60 秒，組休 5 分', 3, 300, [[300, 60], [200, 60]]],
    ['200-300-400-300-200 休3分', 1, null, [[200, 180], [300, 180], [400, 180], [300, 180], [200, 180]]],
    ['２組×６×２００ｍ 休1分30秒 組休5分', 2, 300, [[200, 90]]],
    ['4×300m @95% 休 5 分', 1, null, [[300, 300]]],
    ['1k+2×400m 休3分', 1, null, [[1000, 180], [400, 180]]],
  ])('%s', (text, sets, setRest, steps) => {
    const r = parseRunText(text);
    expect([r.sets, r.setRestSec]).toEqual([sets, setRest]);
    expect(r.steps.map((s) => [s.distanceM, s.restSec])).toEqual(steps);
  });
  it('看不懂就不猜', () => {
    for (const text of ['', '熱身跑一跑', '(200+200)', '200m 接力練習', '3×(200+abc)', '5000000m']) expect(parseRunText(text).ok).toBe(false);
  });
  it('浮動段與分鐘制', () => {
    const r = parseRunText('(200m 快 + 100m 浮動 + 200m 衝) × 4 組');
    expect([r.sets, r.steps.map((s) => s.kind)]).toEqual([4, ['fast', 'float', 'fast']]);
    expect(parseRunText('4×4分鐘 休3分').steps[0]).toMatchObject({ unit: 'time', durationSec: 240, reps: 4, restSec: 180 });
  });
});

describe('複合課判讀', () => {
  it('同樣 800m 配速，休息不同、練的不同', () => {
    const run300 = (restSec) => analyzeRunBlock({ ...base(), distanceM: 300, reps: 4, repRestSec: restSec, restAuto: false });
    expect(run300(60).type).toBe('lactate_tolerance');
    expect(run300(360).type).toBe('lactate_production');
    expect(run300(360).adjusted.label).toBe('乳酸耐受');
  });
  it('段間 30 秒視為連續一趟：800m 配速 400+400 等於全力 800m', () => {
    const r = analyzeRunBlock(fromText('2×(400+400) 休30秒 組休8分'));
    expect(r.boutRel).toBeCloseTo(1, 2);
    expect(r.warnings.join()).toContain('800m');
    expect(analyzeRunBlock(fromText('2×(400+400) 休3分 組休8分')).boutRel).toBe(0);
  });
  it('金字塔每段各自判讀，並合計總量', () => {
    const r = analyzeRunBlock(fromText('200-300-400-300-200 休2分'));
    expect(r.parts.reduce((s, p) => s + p.distanceM, 0)).toBe(1400);
    expect(r.type).toBe('lactate_tolerance');
  });
  it('混合配速列出主要與次要', () => {
    const block = fromText('4×1000m 休3分', { intensityMode: 'PB_3000m' });
    block.steps.push({ ...block.steps[0], distanceM: 300, reps: 4, mode: 'PB_400m', lowPct: 95, highPct: 95, restSec: 240 });
    const r = analyzeRunBlock(block);
    expect([r.type, ...r.types.slice(1)].sort()).toEqual(['lactate_production', 'vo2max']);
    expect(r.hours).toBe(48);
  });
  it('30/30 快慢交替是短間歇，不誤判成全力比賽', () => {
    const block = { ...base({ intensityMode: 'MAS', lowPct: 100, highPct: 105 }), unit: 'time', durationSec: 30, reps: 12, repRestSec: 30, restAuto: false };
    const r = analyzeRunBlock(block);
    expect([r.type, r.short, r.warnings]).toEqual(['vo2max', true, []]);
    expect(r.volume.value).toBe(12); // 快 6 分 ＋ 慢 5.5 分
  });
  it('只有文字的舊複合課不判讀，也不顯示錯的秒數', () => {
    const old = base({ runMode: 'compound', compoundText: '(200m 快 + 100m 浮動) × 4', steps: undefined });
    expect(analyzeRunBlock(old)).toBeNull();
    expect(stepsOf(old)).toEqual([]);
    expect(resolveRunTargets(old, runner)).toEqual([]);
  });
  it('自動休息填進每一段；手動就不動', () => {
    const auto = withAutoRest(fromText('300+200+200'), {});
    expect(auto.steps.every((s) => s.restSec >= 60 && s.restSec <= 180)).toBe(true);
    const manual = fromText('300+200 休45秒');
    expect(withAutoRest(manual, {}).steps[0].restSec).toBe(45);
  });
});

describe('換算與跑量', () => {
  it('每一段用自己的配速：800m PB 2:20 的 100% 跑 300m = 52.5 秒、200m = 35 秒', () => {
    const rx = calculateWorkoutPrescription(runner, workout([fromText('3×(300+200) 休60秒 組休5分')]));
    expect(rx.stepTargets.map((s) => s.target)).toEqual(['52.5s', '35.0s']);
    expect(rx.structureInfo.display).toBe('3 組 ×（300m ＋ 200m）');
    expect(rx.structureInfo.restText).toBe('300m 後休 1 分 / 組休 5 分');
  });
  it('跑量與時間逐段相加', () => {
    const est = estimateWorkoutVolumeAndLoad(runner, workout([fromText('3×(300+200) 休60秒 組休5分')]));
    expect(est.totalDistM).toBe(1500);
    // 3×87.5 秒跑 ＋ 3×60 秒段休 ＋ 2×300 秒組休 = 1042.5 秒
    expect(est.durationMin).toBe(17);
  });
  it('多區塊不只算第一段', () => {
    const easy = { ...base({ intensityMode: 'MAS', lowPct: 70, highPct: 70 }), unit: 'time', durationSec: 600, reps: 1 };
    const est = estimateWorkoutVolumeAndLoad(runner, workout([easy, { ...base(), distanceM: 400, reps: 4, repRestSec: 120, restAuto: false }]));
    expect(est.easyDistM).toBe(Math.round(4.5 * 0.7 * 600));
    expect(est.highDistM).toBe(1600);
  });
  it('疲勞日減量，預定數量與文字一致', () => {
    const block = fromText('4×(200 快+100 浮動) ');
    const cut = reduceRunBlock(block);
    expect(cut.sets).toBe(3);
    const rx = calculateWorkoutPrescription(runner, workout([block]), 'fatigued');
    expect(rx.structureInfo.display).toBe(runText(cut));
    expect(plannedOf([cut])).toEqual({ count: 3, unit: '組' });
  });
  it('LINE 文字列出每一段；缺 PB 也查得到各段', () => {
    const block = fromText('3×(300+200) 休60秒 組休5分');
    block.steps[1] = { ...block.steps[1], mode: 'PB_3000m' };
    const text = formatV2WorkoutForLine(workout([block]), runner);
    expect(text).toContain('300m @ 100% 800m PB → 目標 52.5s');
    expect(listMissingPb(workout([block]), [runner])[0].reason).toContain('3000m');
  });
});

describe('內建課表', () => {
  const plain = (id) => DEFAULT_WORKOUTS.find((w) => w.id === id);
  it('分鐘制不再變成 400m', () => {
    const [b] = normalizeWorkoutToV2(plain('w01')).blocks;
    expect([runText(b), restTextOf(b)]).toEqual(['4×4 分', '趟休 3 分']);
  });
  it('改過內容的課表不套用內建分段', () => {
    const w = plain('w01');
    const edited = { ...w, segments: w.segments.map((s) => ({ ...s, unitVal: 300 })) };
    expect(normalizeWorkoutToV2(edited).blocks[0]).toMatchObject({ unit: 'time', durationSec: 300, restUnknown: true });
  });
  it.each([
    ['w01', 'vo2max'], ['w02', 'vo2max'], ['w03', 'vo2max'], ['w04', 'vo2max'], ['w05', 'threshold'], ['w06', 'threshold'], ['w07', 'easy'],
    ['w08', 'max_velocity'], ['w09', 'max_velocity'], ['w10', 'acceleration'], ['w11', 'lactate_production'], ['w12', 'lactate_tolerance'],
    ['w13', 'lactate_tolerance'], ['w14', 'easy'], ['w15', 'lactate_tolerance'], ['w16', 'threshold'], ['w17', 'vo2max'], ['w18', 'vo2max'],
    ['w19', 'lactate_tolerance'], ['w20', 'lactate_tolerance'], ['w22', 'lactate_production'],
  ])('%s 判讀為 %s', (id, type) => {
    expect(analyzeSession(normalizeWorkoutToV2(plain(id)).blocks).primary.type).toBe(type);
  });
  it('漸速跑不算進主課趟數；連續跑沒有趟數', () => {
    expect(workoutPlanOf(plain('w22')).plannedReps).toBe(2);
    expect(workoutPlanOf(plain('w13'))).toMatchObject({ plannedReps: 3, plannedUnit: '組' });
    expect(workoutPlanOf(plain('w06')).plannedReps).toBeNull();
  });
});

describe('多種內容同一堂', () => {
  const heavy = { type: 'strength', title: '深蹲', items: [{ loadMode: 'pct_1rm', loadValue: 85 }] };
  const sprint = { ...base({ intensityMode: 'PB_100m', lowPct: 98, highPct: 100 }), title: '衝刺', distanceM: 30, reps: 5 };
  const hard = { ...base({ intensityMode: 'PB_1500m' }), title: '耐受', distanceM: 400, reps: 6 };
  it('標示全部內容，恢復取最長，並提醒順序', () => {
    const s = analyzeSession([heavy, sprint], { groupIds: ['sprint'] });
    expect(s.label).toBe('起跑加速＋大重量肌力');
    expect(s.nextHardHours).toBe(72);
    expect(s.notes[0]).toContain('3–7 分鐘');
    expect(analyzeSession([hard, sprint]).notes[0]).toContain('移到');
    expect(analyzeSession([sprint, hard]).notes).toEqual([]);
  });
});

describe('各項目參考指標', () => {
  it('項目對應與別名', () => {
    expect(eventProfileOf('100公尺跨欄').id).toBe('h100');
    expect(eventProfileOf('三級跳遠').id).toBe('triple');
    expect(eventProfileOf('跳遠').id).toBe('horizontal');
    expect(eventProfileOf('4x400m').id).toBe('s400');
    expect(eventProfileOf('鉛球')).toBeNull();
  });
  it('數值由成績算出，缺資料就說缺什麼', () => {
    const items = Object.fromEntries(indicatorsFor(runner).items.map((i) => [i.id, i]));
    expect(items.srr.value).toBe('1.67'); // 7.5 ÷ 4.5
    expect(items.gap400.value).toBe('慢 14.3%'); // 6.667 → 5.714 m/s
    const r400 = indicatorsFor({ ...runner, mainEvent: '400m' }).items.find((i) => i.id === 'gap200');
    expect([r400.value, r400.missing]).toEqual([null, '需要 200m、400m PB']);
  });
  it('同一堂課對不同項目的用途不同', () => {
    const fit = eventFitOf(['threshold'], [runner, { mainEvent: '1500m' }, { mainEvent: '100m' }]);
    expect(Object.fromEntries(fit.map((f) => [f.id, f.fit]))).toEqual({ m1500: 'core', m800: 'support', s100: 'other' });
  });
});
