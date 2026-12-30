import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ATHLETES } from '../../../data/defaultAthletes';
import { ALL_DEFAULT_WORKOUTS, DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { estimateWorkoutVolumeAndLoad, evaluateTrainingBlock } from '../../../engine/analyticsEngine';
import { setsOf } from '../../../engine/core/runSteps';
import V2BlockCardList from '../components/V2BlockCardList';
import { planDistance, planDistanceText, plannedBlocks } from '../../../domain/workouts/planDistance';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { resolveRunTargets } from '../../../domain/workouts/workoutFormatter';

const W = (id) => ALL_DEFAULT_WORKOUTS.find((w) => w.id === id);
const FIVE = DEFAULT_ATHLETES.slice(0, 5);
const custom = (step) => ({ id: 'c1', name: '自訂', schemaVersion: 2, restPlanned: true, structure: { sets: 1, reps: 1 }, segments: [], blocks: [{ id: 'b', type: 'run', title: '主課', fatigueRule: 'reduce', runMode: 'standard', sets: 1, reps: 1, repRestSec: 0, setRestSec: 0, intensityMode: 'MAS', lowPct: 65, highPct: 72, ...step }] });
const footer = (workout, athlete) => renderToStaticMarkup(<V2BlockCardList workout={workout} athlete={athlete} />);

/** 上面寫的範圍：每一段最慢到最快各跑多遠，加起來 */
function rangeOf(workout, athlete) {
  let [lo, hi] = [0, 0];
  for (const b of plannedBlocks(normalizeWorkoutToV2(workout)).filter((x) => x.type === 'run')) {
    for (const { step, rx } of resolveRunTargets(b, athlete)) {
      const n = setsOf(b) * step.reps;
      const k = step.unit === 'time' ? step.durationSec * (step.hill ? 0.72 : 1) : 0;
      lo += n * (k ? rx.vLo * k : step.distanceM);
      hi += n * (k ? rx.vHi * k : step.distanceM);
    }
  }
  return [lo, hi];
}

describe('公里數照選手自己的速度算', () => {
  it('20 分鐘輕鬆跑：上面寫多遠，底下就在那個範圍裡', () => {
    const easy = custom({ unit: 'time', durationSec: 1200 });
    const [lo, hi] = rangeOf(easy, FIVE[0]);
    const d = planDistance(easy, FIVE[0]);
    expect(Math.round(lo)).toBe(3689);
    expect(Math.round(hi)).toBe(4086);
    expect(planDistanceText(d)).toBe('約 3.9 km');
    expect(footer(easy, FIVE[0])).toContain('約 3.9 km');
    expect(footer(easy, FIVE[0])).not.toContain('4.8 km');
  });
  it('課表庫每一份、每一位選手，底部公里數都落在上面的範圍內', () => {
    let checked = 0;
    for (const w of DEFAULT_WORKOUTS.filter((x) => x.id !== 'w20')) for (const a of FIVE) {
      const d = planDistance(w, a);
      if (!d?.mainM || !normalizeWorkoutToV2(w).blocks.some((b) => b.type === 'run')) continue;
      const [lo, hi] = rangeOf(w, a);
      expect(d.mainM, `${w.id} ${a.mainEvent}`).toBeGreaterThanOrEqual(Math.floor(lo));
      expect(d.mainM, `${w.id} ${a.mainEvent}`).toBeLessThanOrEqual(Math.ceil(hi));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(90);
  });
  it('主課加上組間慢跑，等於週跑量統計的數字', () => {
    for (const w of DEFAULT_WORKOUTS) for (const a of FIVE) {
      const d = planDistance(w, a);
      const week = estimateWorkoutVolumeAndLoad(a, w);
      if (!d || week.volumePending || !normalizeWorkoutToV2(w).blocks.some((b) => b.type === 'run')) continue;
      expect(Math.abs(d.mainM + d.extraM - week.totalDistM), `${w.id} ${d.mainM}+${d.extraM} 週統計 ${week.totalDistM}`).toBeLessThan(50);
    }
  });
  it('有組間慢跑的分開寫', () => {
    expect(planDistanceText(planDistance(W('w01'), FIVE[0]))).toBe('主課約 4.1 km＋組間慢跑 1.6 km');
    expect(planDistanceText(planDistance(W('w04'), FIVE[0]))).toBe('主課約 4.0 km＋組間慢跑 800 m');
    expect(planDistanceText(planDistance(W('w08'), FIVE[0]))).toBe('主課約 160 m＋助跑 100 m');
  });
  it('有氧恢復跑在課表和週統計都用 30 分鐘', () => {
    expect(W('w07').structure.continuousMins).toBe(30);
    expect(estimateWorkoutVolumeAndLoad(FIVE[0], W('w07')).durationMin).toBe(30);
    // 雲端存的舊資料還寫著 35，也要用課表上的 30 分
    expect(estimateWorkoutVolumeAndLoad(FIVE[0], { ...W('w07'), structure: { ...W('w07').structure, continuousMins: 35 } }).durationMin).toBe(30);
  });
  it('沒有選手，或還沒有測驗成績，只寫分鐘', () => {
    const nobody = { ...FIVE[0], masValue: null, mssValue: null, personalBests: [], target800Sec: null, target1500Sec: null, specialtyMetrics: {} };
    for (const id of ['w01', 'w06', 'w07', 'w14']) {
      for (const a of [null, nobody]) {
        expect(planDistance(W(id), a), id).toBe(null);
        const html = footer(W(id), a);
        expect(html).toMatch(/大約 \d+ 分鐘/);
        expect(html).not.toMatch(/[\d.]+ km/);
      }
    }
  });
  it('熱身用時間開的慢跑，週統計也照選手的速度', () => {
    const w = custom({ unit: 'time', durationSec: 600 });
    const est = evaluateTrainingBlock({ id: 'x', category: 'warmup', mode: 'workout', workoutId: 'c1' }, FIVE[0], new Map([['c1', w]]));
    expect(est.totalDistM).toBe(planDistance(w, FIVE[0]).mainM);
    expect(est.totalDistM).toBeLessThan(2100);
  });
  it('疲勞日減量：分鐘和公里數一起減，週統計也一樣', () => {
    const html = renderToStaticMarkup(<V2BlockCardList workout={W('w07')} athlete={FIVE[0]} readiness="fatigued" />);
    expect(html).toContain('大約 23 分鐘');
    expect(html).toContain('約 4.4 km');
    expect(estimateWorkoutVolumeAndLoad(FIVE[0], W('w07'), 'fatigued')).toMatchObject({ durationMin: 23 });
    expect(Math.abs(estimateWorkoutVolumeAndLoad(FIVE[0], W('w07'), 'fatigued').totalDistM - planDistance(W('w07'), FIVE[0], { fatigued: true }).mainM)).toBeLessThan(50);
  });
  it('以分鐘開的課減量後變短', () => {
    expect(planDistance(custom({ unit: 'time', durationSec: 1200 }), FIVE[0], { fatigued: true }).mainM).toBeLessThan(planDistance(custom({ unit: 'time', durationSec: 1200 }), FIVE[0]).mainM);
  });
});
