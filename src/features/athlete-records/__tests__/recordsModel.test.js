import { describe, expect, it } from 'vitest';
import { bestMarks, dailyLoads, resultRows, weekOverWeek } from '../recordsModel';
import { testRows } from '../AboutTab';

const r = (event, mark, date, extra = {}) => ({ id: `${event}${date}`, event, mark_raw: mark, meet_date: date, meet_name: '秋季賽', ...extra });

describe('我的紀錄', () => {
  it('成績新的在前，刪掉的不出現，超風有標記', () => {
    const rows = resultRows([r('100m', '12.31', '2026-11-20', { wind: 1.2 }), r('100m', '12.10', '2026-12-01', { wind: 2.6 }), r('100m', '11.00', '2026-12-02', { deleted_at: 'x' })]);
    expect(rows.map((x) => x.mark)).toEqual(['12.10', '12.31']);
    expect(rows.map((x) => x.overWind)).toEqual([true, false]);
  });

  it('最佳成績：檔案和比賽一起比，超風不算，主項排第一', () => {
    const athlete = { mainEvent: '200m', personalBests: [{ event: '100m', mark: '12.40' }, { event: '200m', mark: '25.10' }, { event: '跳遠', mark: '5.20' }] };
    const best = bestMarks(athlete, [r('100m', '12.31', '2026-11-20', { wind: 1.2 }), r('100m', '12.10', '2026-12-01', { wind: 2.6 }), r('跳遠', '5.45', '2026-12-01', { wind: 0.3 })]);
    expect(best[0].event).toBe('200m');
    expect(best.find((b) => b.event === '100m')).toMatchObject({ mark: '12.31', date: '2026-11-20' });
    expect(best.find((b) => b.event === '跳遠').val).toBeCloseTo(5.45);
  });

  it('每天練習量：一天兩堂加起來，沒有紀錄是空的，不補值', () => {
    const daily = dailyLoads([{ date: '2026-12-24', srpeLoad: 200 }, { date: '2026-12-24', srpeLoad: 100 }, { date: '2026-12-20', srpeLoad: null }], '2026-12-24');
    expect(daily).toHaveLength(14);
    expect(daily.at(-1)).toEqual({ date: '2026-12-24', load: 300, logged: true });
    expect(daily.at(-2)).toEqual({ date: '2026-12-23', load: 0, logged: false });
  });

  it('前一週紀錄不到 3 天就不比較', () => {
    const day = (load) => ({ load, logged: load > 0 });
    const few = [...Array(6).fill(day(0)), day(300), ...Array(7).fill(day(100))];
    expect(weekOverWeek(few).pct).toBeNull();
    const enough = [day(100), day(100), day(100), day(0), day(0), day(0), day(0), day(150), day(150), ...Array(5).fill(day(0))];
    expect(weekOverWeek(enough)).toMatchObject({ days: 2, last: 300, prev: 300, pct: 0 });
  });

  it('沒測過的項目不列數字，只說還沒測什麼', () => {
    expect(testRows({}, { hasMas: false, hasMss: false })).toEqual({ rows: [], missing: ['3000m', 'Flying 30m'] });
    const { rows, missing } = testRows({ mssMethod: '30m_fly', mssValue: 3.5 }, { hasMss: true, mss: 8.571 });
    expect(rows[0]).toMatchObject({ value: '8.57 m/s', note: 'Flying 30m 3.50 秒' });
    expect(missing).toEqual(['3000m']);
  });
});
