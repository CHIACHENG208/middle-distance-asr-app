import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { computeWeeklyCompliance } from '../analyticsEngine';
import { buildSeasonMacrocycle } from '../seasonEngine';
import { getLookbackCutoffDate } from '../../services/supabaseClient';
import { buildWeeklyTemplate } from '../../data/defaultWeeklyPlan';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { normalizeAthleteTelemetry } from '../metricsEngine';

// 模擬在台灣的瀏覽器：本地時間為 UTC+8
const originalTz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Asia/Taipei';
});
afterAll(() => {
  process.env.TZ = originalTz;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('S6：日期字串運算', () => {
  it('addDaysToDateKey 跨月、跨年與負數天數', () => {
    expect(addDaysToDateKey('2026-12-07', 6)).toBe('2026-12-13');
    expect(addDaysToDateKey('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysToDateKey('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysToDateKey('not-a-date', 3)).toBe('not-a-date');
  });

  it('週合規率包含週日的訓練紀錄（台北時區）', () => {
    const ath = normalizeAthleteTelemetry(DEFAULT_ATHLETES[0]);
    const sheet = { weekStart: '2026-12-07', payload: buildWeeklyTemplate('SPP') };
    const res = computeWeeklyCompliance(
      sheet,
      [
        { date: '2026-12-08', distanceKm: 5, durationMin: 30, cr10: 4 },
        { date: '2026-12-13', distanceKm: 7, durationMin: 40, cr10: 5 },
        { date: '2026-12-14', distanceKm: 100, durationMin: 400, cr10: 9 },
      ],
      ath,
      DEFAULT_WORKOUTS,
      '2026-12-07'
    );
    // 週一到週日（12/7–12/13）共 12 km；下週一 12/14 不算
    expect(res.actualKm).toBe(12);
  });

  it('未指定週次時，週一清晨 07:30 仍以本週為準', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T23:30:00Z')); // 台北 12/14（週一）07:30
    const gantt = buildSeasonMacrocycle(null, [], 16);
    const active = gantt.weeks.find((w) => w.isCurrentActive);
    expect(active?.weekStart).toBe('2026-12-14');
  });

  it('全隊紀錄回溯起點以台北日期計算', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T23:30:00Z')); // 台北 12/14 07:30
    expect(getLookbackCutoffDate(30)).toBe('2026-11-14');
  });
});
