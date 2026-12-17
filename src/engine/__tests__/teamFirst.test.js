import { describe, expect, it } from 'vitest';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';
import { calculateWorkoutPrescription } from '../paceCalculator';
import { NO_ATHLETE } from '../../features/team-first/noAthlete';
import { isLoadRising, lastLogDate, splitByRecent, summarizeWeek } from '../../features/team-first/teamModel';

const row = (id, dates, extra = {}) => ({ athlete: { id, trainingLog: dates.map((date) => ({ date })) }, attention: false, phys: { pmc: { weekLoad: 0 } }, ...extra });
const week = (hasPlan, logCount, compliancePct) => ({ result: { hasPlan, logCount, compliancePct } });

describe('先看全隊', () => {
  it('沒有指定選手時，任何課表都不會算出個人秒數', () => {
    for (const w of DEFAULT_WORKOUTS) {
      for (const seg of calculateWorkoutPrescription(NO_ATHLETE, w, 'normal').segments) {
        expect(seg.isNonPaceMode || seg.isPendingBaseline, w.code).toBe(true);
      }
    }
  });

  it('14 天內有紀錄的列在上面，要處理的人排最前', () => {
    const rows = [row('old', ['2026-12-03']), row('edge', ['2026-12-04']), row('none', []), row('alert', [], { attention: true })];
    const { active, quiet } = splitByRecent(rows, '2026-12-17');
    expect(active.map((r) => r.athlete.id)).toEqual(['alert', 'edge']);
    expect(quiet.map((r) => r.athlete.id)).toEqual(['old', 'none']);
  });

  it('最近日期不受紀錄順序影響', () => {
    expect(lastLogDate({ trainingLog: [{ date: '2026-12-10' }, { date: '2026-12-15' }, {}] })).toBe('2026-12-15');
    expect(lastLogDate({})).toBeNull();
  });

  it('資料還在累積時不判斷負荷增加太快', () => {
    expect(isLoadRising({ acwr: 2, buildingPhase: true })).toBe(false);
    expect(isLoadRising({ acwr: 1.6 })).toBe(true);
    expect(isLoadRising({ acwr: 1.6 }, { acwr_warning: 1.8 })).toBe(false);
  });

  it('完成率取中間值，只算有課表也有紀錄的人', () => {
    const s = summarizeWeek([week(true, 2, 80), week(true, 1, 100), week(true, 0, 0), week(false, 3, null)]);
    expect(s).toEqual({ total: 4, planned: 3, logged: 3, compared: 2, median: 90 });
    expect(summarizeWeek([week(true, 0, 0)]).median).toBeNull();
  });
});
