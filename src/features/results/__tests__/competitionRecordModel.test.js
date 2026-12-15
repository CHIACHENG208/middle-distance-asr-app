import { describe, expect, it } from 'vitest';
import { applyResultToAthlete, competitionDedupKey } from '../competitionRecordModel';

const rec = (over = {}) => ({
  id: 'r1', athlete_id: 'a1', meet_name: '全中運', meet_date: '2026-12-01',
  event: '100m', mark_raw: '11.40', mark_value: 11.4, wind: 1.2, round: '決賽', ...over,
});

describe('competitionRecordModel', () => {
  it('首筆成績建立 PB', () => {
    const { updatedAth, brokePb } = applyResultToAthlete({ id: 'a1', personalBests: [] }, rec(), { higherBetter: false });
    expect(brokePb).toBe(true);
    expect(updatedAth.personalBests).toHaveLength(1);
    expect(updatedAth.specialtyMetrics.competitionResults[0].id).toBe('r1');
  });

  it('超風（>2.0）不更新 PB', () => {
    const { brokePb } = applyResultToAthlete({ id: 'a1', personalBests: [] }, rec({ wind: 2.5 }), { higherBetter: false });
    expect(brokePb).toBe(false);
  });

  it('較慢的徑賽成績不刷新 PB', () => {
    const ath = { id: 'a1', personalBests: [{ event: '100m', mark: '11.20', date: '2026-10-01' }] };
    const { brokePb } = applyResultToAthlete(ath, rec(), { higherBetter: false });
    expect(brokePb).toBe(false);
  });

  it('去重鍵同時接受兩種欄位命名', () => {
    const a = competitionDedupKey(rec());
    const b = competitionDedupKey({ athleteId: 'a1', meetName: '全中運', meetDate: '2026-12-01', event: '100m', round: '決賽', markRaw: '11.40' });
    expect(a).toBe(b);
  });
});
