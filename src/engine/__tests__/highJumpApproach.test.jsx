import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HighJumpCalculatorPanel from '../../components/technical/HighJumpCalculatorPanel';
import HighJumpHeightTable from '../../components/technical/HighJumpHeightTable';
import HighJumpTrainingPlan from '../../components/technical/HighJumpTrainingPlan';
import { EXERCISE_MAP } from '../../data/exerciseLibrary';
import { APPROACH_MOVES, APPROACH_WORKOUTS } from '../../data/highJumpApproachPlan';
import { TAKEOFF_PLAN } from '../../data/highJumpTakeoffPlan';
import { eventWorkouts } from '../../features/workouts/builtinWorkouts';
import { resolveTechMarkHint } from '../../features/workouts/workoutFormatter';
import { angleFromOffsets, approachSensitivity, averageStep, checkRadiusBySpeed, computeApproach, highJumpMarkText, judgeTrials } from '../highJumpApproach';

const input = { curveSteps: 5, stepCm: 150, angleDeg: 25, alongCm: 70, awayCm: 75, straightSteps: 3, straightStepCm: 150 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('跳高助跑丈量', () => {
  it('和手算公式一致', () => {
    const r = computeApproach(input);
    expect(r.radius).toBeCloseTo(5.97, 2);
    expect(r.curveX).toBeCloseTo(4.14 - 0.7, 1);
    expect(r.curveY).toBeCloseTo(5.68 + 0.75, 1);
    expect(r.startY).toBeCloseTo(r.curveY + 4.5, 5);
    expect(r.totalSteps).toBe(8);
  });

  it('各種數字：腳印回推得到同樣的步長、最後一步角度和起跳點', () => {
    for (const curveSteps of [3, 4, 5, 6, 7]) for (const stepCm of [120, 160, 200]) for (const angleDeg of [20, 28, 35]) {
      const r = computeApproach({ ...input, curveSteps, stepCm, angleDeg });
      if (r.status !== 'ok') continue;
      const pts = [{ x: r.curveX, y: r.curveY }, ...r.contacts.filter((c) => c.part === 'curve')];
      expect(pts).toHaveLength(curveSteps + 1);
      pts.slice(1).forEach((p, i) => expect(dist(p, pts[i])).toBeCloseTo(stepCm / 100, 6));
      const [a, b] = pts.slice(-2);
      expect(angleFromOffsets((a.x - b.x) * 100, (a.y - b.y) * 100)).toBeCloseTo(angleDeg, 6);
      expect(dist(b, r.takeoff)).toBeCloseTo(0, 6);
    }
  });

  it('缺資料就說缺什麼，不推估；0 是有效的起跳點位置', () => {
    expect(computeApproach({ ...input, stepCm: null, awayCm: '' })).toEqual({ status: 'missing', missing: ['弧線平均步長', '起跳點離橫桿'] });
    expect(computeApproach({ ...input, alongCm: 0 }).status).toBe('ok');
    expect(computeApproach({ ...input, straightStepCm: '' })).toMatchObject({ status: 'ok', straightSteps: 0, totalSteps: 5 });
  });

  it('不合理的數字擋下來', () => {
    expect(computeApproach({ ...input, stepCm: 15 }).status).toBe('invalid');
    expect(computeApproach({ ...input, curveSteps: 3, angleDeg: 8 }).message).toContain('平行');
    expect(computeApproach({ ...input, curveSteps: 3, stepCm: 90, alongCm: 300 }).message).toContain('立柱內側');
    expect(computeApproach({ ...input, straightStepCm: 15 }).status).toBe('invalid');
  });

  it('平均步長、誤差與速度核對', () => {
    expect(averageStep(['150', '', 160])).toBe(155);
    expect(averageStep(['', null])).toBeNull();
    const e = approachSensitivity(input);
    expect(e.count.y).toBeGreaterThan(e.step.y);
    expect(checkRadiusBySpeed(5.97, 6.4, 'male').recheck).toBe(false);
    expect(checkRadiusBySpeed(5.97, 8, 'male').recheck).toBe(true);
    expect(checkRadiusBySpeed(5.97, 6, null)).toBeNull();
  });

  it('試跑沒填滿不下判斷；填滿才看 5 趟有沒有 4 趟', () => {
    const run = (takeoffCm, curveCm = '', timeSec = '') => ({ takeoffCm, curveCm, timeSec });
    expect(judgeTrials([run(5), run(0)])).toEqual({ takeoff: null, curve: null, time: null });
    expect(judgeTrials([5, -20, 0, 18, 45].map((v) => run(v))).takeoff).toBe(true);
    expect(judgeTrials([5, -21, 0, 18, 45].map((v) => run(v))).takeoff).toBe(false);
    expect(judgeTrials([3, 3.1, 3.2, 3.15, 3.05].map((t) => run(0, 0, t)))).toEqual({ takeoff: true, curve: true, time: true });
    expect(judgeTrials([3, 3.1, 3.3, 3.15, 3.05].map((t) => run(0, 0, t))).time).toBe(false);
  });
});

describe('跳高助跑的標記與訓練內容', () => {
  const mark = { method: 'footprint', steps: 9, straightSteps: 4, curveSteps: 5, radius: 5.97, out: 3.44, curveBack: 6.43, back: 12.43 };
  const old = { steps: 8, radius: 5.4, out: 3.4, back: 13.72 };

  it('新舊標記都看得懂', () => {
    expect(highJumpMarkText(mark)).toBe('9 步・起跑點 離近端立柱 12.90m、75°・入彎點 離近端立柱 7.29m、62°（或往外 3.44m，再往後 12.43m 起跑、6.43m 入彎）');
    expect(highJumpMarkText(old)).toBe('8 步・半徑 5.4m／外 3.4m／後 13.72m（高度參考表）');
    const block = { type: 'tech', autoInjectTechMarks: true, discipline: 'highJump' };
    expect(resolveTechMarkHint(block, { specialtyMetrics: { techMarks: { highJump: mark } } })).toContain('跳高 9 步');
  });

  it('存了 9 步的個人標記，參考表仍能開；舊標記也能開', () => {
    for (const highJump of [mark, old, undefined]) {
      const athlete = { id: 'a', name: '測試', sex: 'male', specialtyMetrics: { techMarks: { highJump } } };
      expect(renderToString(<HighJumpHeightTable athlete={athlete} />)).toContain('海綿墊');
      expect(renderToString(<HighJumpCalculatorPanel athlete={athlete} />)).toContain('播放節奏');
    }
  });

  it('訓練步驟裡的動作和課表都真的存在，趟數一致', () => {
    for (const m of [...APPROACH_MOVES, ...TAKEOFF_PLAN.moves]) expect(EXERCISE_MAP.has(m.id), m.id).toBe(true);
    const all = new Map(eventWorkouts().map((w) => [w.id, w]));
    const text = (i) => {
      const n = i.repsValue ?? i.value ?? i.reps;
      const unit = i.measureMode === 'per_side' ? `每腳 ${n} 次` : `${n} ${i.unit && i.unit !== 'reps' ? i.unit : '次'}`;
      return `${i.name} ${i.sets > 1 ? `${i.sets} 組 × ` : ''}${unit}`;
    };
    for (const w of [...APPROACH_WORKOUTS, ...TAKEOFF_PLAN.workouts]) {
      const items = all.get(w.id).blocks.flatMap((b) => b.items);
      expect([...w.plan].sort()).toEqual(items.map(text).sort());
    }
    expect(renderToString(<HighJumpTrainingPlan plan={TAKEOFF_PLAN} />)).toContain('走步放腳');
    expect(renderToString(<HighJumpTrainingPlan />)).toContain('三步節奏');
  });
});
