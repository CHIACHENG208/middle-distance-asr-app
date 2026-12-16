import { describe, expect, it } from 'vitest';
import { parseBatchPasteText } from '../../services/assessmentService';
import { buildDailyAttendanceSummary } from '../../components/coach/DailyAttendanceCard';
import { getNextCompetition } from '../../components/common/CompetitionCountdownBanner';
import {
  buildTracksidePaceRows,
  formatTracksideSheetForLine,
} from '../../components/common/TracksidePaceSheetModal';
import { DEFAULT_ATHLETES } from '../../data/defaultAthletes';
import { DEFAULT_WORKOUTS } from '../../data/defaultWorkouts';

describe('Phase 7：P1 全數教學現場功能驗算', () => {
  it('1. 測驗日 Excel 貼上解析器支援座號與姓名精準配對', () => {
    const roster = [
      { id: 'a1', name: '王小明', classSeat: '80101' },
      { id: 'a2', name: '陳小華', classSeat: '80102' },
    ];
    const res = parseBatchPasteText('80101\t王小明\t3.45\n陳小華, 3.60\n不存在\t4.00', roster);
    expect(res.matchedCount).toBe(2);
    expect(res.unmatchedCount).toBe(1);
    expect(res.matched.a1).toBe('3.45');
    expect(res.matched.a2).toBe('3.60');
  });

  it('2. 今日回報與完訓點名板正確計算回報率、缺交名單與完訓人數', () => {
    const snaps = [
      {
        athlete: { id: 'a1', name: '王小明', trainingLog: [{ date: '2026-12-07', source: 'Manual' }], injuryStatus: [] },
        phys: { orchestratedReadiness: { isHardOverride: false } },
      },
      {
        athlete: { id: 'a2', name: '陳小華', trainingLog: [{ date: '2026-12-06', source: 'Manual' }, { date: '2026-12-07', source: 'Garmin' }], injuryStatus: ['左腳踝'] },
        phys: { orchestratedReadiness: { isHardOverride: false } },
      },
    ];
    // 2026-12-07 是星期一 (mon)
    const completed = {
      'a1:2026-12-07:mon:s1': { completed: true, weekStart: '2026-12-07' },
      'a2:2026-11-30:mon:s1': { completed: true, weekStart: '2026-11-30' }, // 上週同課次不算本週
    };
    const sum = buildDailyAttendanceSummary(snaps, completed, '2026-12-07');
    expect(sum.checkedIn).toHaveLength(1);
    expect(sum.missingCheckin).toHaveLength(1);
    expect(sum.completedWorkout).toHaveLength(1);
    expect(sum.injuredOrRedFlag).toHaveLength(1);
    expect(sum.checkinRatePct).toBe(50);
  });

  it('3. 賽季目標賽事倒數正確排除過期賽事並找出最近一場', () => {
    const meets = [
      { id: 'm1', name: '春季盃', date: '2026-11-01' },
      { id: 'm2', name: '全中運', date: '2026-12-20' },
      { id: 'm3', name: '青年盃', date: '2027-03-10' },
    ];
    const next = getNextCompetition(meets, '2026-12-07');
    expect(next.name).toBe('全中運');
    expect(next.daysLeft).toBe(13);
  });

  it('4. 場邊一頁式分組配速總表正確換算多人秒數與 LINE 文字輸出', () => {
    const w01 = DEFAULT_WORKOUTS.find((w) => w.id === 'w01');
    const rows = buildTracksidePaceRows(DEFAULT_ATHLETES.slice(0, 3), w01, 'normal');
    expect(rows).toHaveLength(3);
    expect(rows[0].t400).toBeTruthy();
    const lineText = formatTracksideSheetForLine(w01, rows);
    expect(lineText).toContain('場邊分組配速');
    expect(lineText).toContain(DEFAULT_ATHLETES[0].name);
  });
});
