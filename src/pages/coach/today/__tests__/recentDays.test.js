import { describe, it, expect } from 'vitest';
import { buildRecentDays } from '../rosterModel';

describe('近 7 天圓點', () => {
  const athlete = { id: 'a1', trainingLog: [{ date: '2026-12-20' }, { date: '2026-12-15' }] };
  it('由舊到新 7 天，最後一天是今天', () => {
    const days = buildRecentDays(athlete, '2026-12-21');
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe('2026-12-15');
    expect(days[6].date).toBe('2026-12-21');
  });
  it('有紀錄標 done、今天沒紀錄標 today、其他標 none', () => {
    const s = buildRecentDays(athlete, '2026-12-21').map((d) => d.status);
    expect(s).toEqual(['done', 'none', 'none', 'none', 'none', 'done', 'today']);
  });
  it('沒有訓練紀錄的選手不會出錯', () => {
    expect(buildRecentDays({ id: 'x' }, '2026-12-21').every((d) => d.status !== 'done')).toBe(true);
  });
});
