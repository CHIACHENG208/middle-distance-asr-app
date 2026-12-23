import { describe, expect, it } from 'vitest';
import { applyResultToAthlete, competitionDedupKey, removeResultFromAthlete, sameRaceRecord } from '../competitionRecordModel';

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

  const pb = (a) => a.personalBests.map((p) => [p.event, p.mark.replace('s', ''), p.date]);
  it('打錯字刪掉後，最佳成績退回原本那一個', () => {
    const start = { id: 'a1', personalBests: [{ event: '100m', mark: '12.20', date: '2026-10-01' }] };
    const wrong = applyResultToAthlete(start, rec(), { higherBetter: false }).updatedAth;
    expect(pb(wrong)).toEqual([['100m', '11.40', '2026-12-01']]);
    expect(pb(removeResultFromAthlete(wrong, rec(), { higherBetter: false }))).toEqual([['100m', '12.20', '2026-10-01']]);
  });
  it('退回時看剩下的正式成績，超風的不算；沒有其他成績就清掉', () => {
    let a = { id: 'a1', personalBests: [] };
    for (const r of [rec({ id: 'x', mark_raw: '12.10', mark_value: 12.1, meet_date: '2026-11-01' }), rec({ id: 'y', mark_raw: '11.90', mark_value: 11.9, wind: 3, meet_date: '2026-11-02' }), rec()]) a = applyResultToAthlete(a, r, { higherBetter: false }).updatedAth;
    const back = removeResultFromAthlete(a, rec(), { higherBetter: false });
    expect(pb(back)).toEqual([['100m', '12.10', '2026-11-01']]);
    expect(pb(removeResultFromAthlete(back, rec({ id: 'x', mark_raw: '12.10', mark_value: 12.1, meet_date: '2026-11-01' }), { higherBetter: false }))).toEqual([]);
  });
  it('刪掉不是最佳的那筆，最佳不動；手動填的最佳也不動', () => {
    const a = { id: 'a1', personalBests: [{ event: '100m', mark: '11.20', date: '2026-10-01' }], specialtyMetrics: { competitionResults: [rec()] } };
    expect(pb(removeResultFromAthlete(a, rec(), { higherBetter: false }))).toEqual([['100m', '11.20', '2026-10-01']]);
  });
  it('同一場第二次記成績找得到原本那筆；隊內測驗每次都算新的', () => {
    const key = { athleteId: 'a1', meetName: '全中運', meetDate: '2026-12-01', event: '100m', round: '決賽' };
    expect(sameRaceRecord([rec()], key).id).toBe('r1');
    expect(sameRaceRecord([rec()], { ...key, round: '預賽' })).toBeNull();
    expect(sameRaceRecord([rec({ deleted_at: 'x' })], key)).toBeNull();
    expect(sameRaceRecord([rec({ round: '測驗賽' })], { ...key, round: '測驗賽' })).toBeNull();
  });
});
