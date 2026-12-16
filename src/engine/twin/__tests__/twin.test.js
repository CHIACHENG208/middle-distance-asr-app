import { describe, expect, it } from 'vitest';
import {
  buildAthleteTwin,
  buildCohortPrior,
  isTwinEnabled,
  runMasFilter,
  sessionToObservation,
  suggestMasAdjustment,
} from '../index';

const day = (n) => new Date(Date.UTC(2026, 8, 1) + n * 86400000).toISOString().slice(0, 10);

describe('數位分身：開關', () => {
  it('預設關閉；只有開關為 true 且為總管才啟用', () => {
    expect(isTwinEnabled({}, 'super_admin')).toBe(false);
    expect(isTwinEnabled({ feature_flags: { digital_twin: true } }, 'coach')).toBe(false);
    expect(isTwinEnabled({ feature_flags: { digital_twin: true } }, 'super_admin')).toBe(true);
  });
});

describe('數位分身：MAS 貝氏估計', () => {
  it('同組實測不足 5 人時使用寬鬆先驗並標示來源', () => {
    const prior = buildCohortPrior([{ masStatus: 'measured', masMs: 4.8 }]);
    expect(prior.sd).toBeGreaterThanOrEqual(0.5);
    expect(prior.source).toMatch(/暫時估計/);
  });

  it('正式測驗讓估計快速收斂，區間變窄', () => {
    const prior = { mean: 4.4, sd: 0.6 };
    const est = runMasFilter(prior, [
      { date: day(0), value: 4.9, sd: 0.08, kind: 'test' },
      { date: day(2), value: 4.92, sd: 0.08, kind: 'test' },
    ]);
    expect(est.mean).toBeGreaterThan(4.85);
    expect(est.sd).toBeLessThan(0.07);
  });

  it('單次間歇課只會小幅推動估計（閉環但不躁進）', () => {
    const prior = { mean: 4.6, sd: 0.1 };
    const obs = sessionToObservation({ date: day(0), repDistanceM: 1000, repTimeSec: 225, cr10: 7 });
    expect(obs).not.toBeNull();
    const est = runMasFilter(prior, [obs]);
    expect(est.mean).toBeGreaterThan(4.6);
    expect(est.mean - 4.6).toBeLessThan(0.05);
  });

  it('明顯不合理的間歇課（例如 RPE 填錯）不採用', () => {
    const prior = { mean: 4.6, sd: 0.1 };
    const obs = sessionToObservation({ date: day(0), repDistanceM: 1000, repTimeSec: 170, cr10: 5 });
    const est = runMasFilter(prior, [obs]);
    expect(est.rejectedCount).toBe(1);
    expect(est.mean).toBe(4.6);
  });

  it('超出 2–6 分鐘的工作段不採用', () => {
    expect(sessionToObservation({ date: day(0), repDistanceM: 200, repTimeSec: 32, cr10: 8 })).toBeNull();
  });

  it('時間越久不確定性越大', () => {
    const prior = { mean: 4.6, sd: 0.1 };
    const obs = [{ date: day(0), value: 4.6, sd: 0.08, kind: 'test' }];
    const soon = runMasFilter(prior, obs, { asOf: day(1) });
    const later = runMasFilter(prior, obs, { asOf: day(120) });
    expect(later.sd).toBeGreaterThan(soon.sd);
  });

  it('差距超過誤差才建議調整，且只是建議', () => {
    expect(suggestMasAdjustment({ mean: 5.0, sd: 0.05 }, 4.7).suggest).toBe(true);
    expect(suggestMasAdjustment({ mean: 4.72, sd: 0.05 }, 4.7).suggest).toBe(false);
  });
});

describe('數位分身：組合', () => {
  it('buildAthleteTwin 回傳試驗標記、MAS 估計與模型狀態', () => {
    const twin = buildAthleteTwin({
      athlete: { sex: 'male', masStatus: 'measured', masMs: 4.7 },
      masTests: [{ date: day(0), masMs: 4.75 }],
      asOf: day(10),
    });
    expect(twin.experimental).toBe(true);
    expect(twin.mas.testCount).toBe(1);
    expect(twin.masAdvice).not.toBeNull();
  });
});
