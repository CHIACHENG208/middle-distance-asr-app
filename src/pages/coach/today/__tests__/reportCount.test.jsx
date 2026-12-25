import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { buildDailyAttendanceSummary } from '../../../../components/coach/DailyAttendanceCard';
import { reportStatusOf } from '../../../../features/checkin/reportedLog';
import { decideDailyAction } from '../../../../engine/core/dailyAction';
import { validateBackupPayload } from '../../../../utils/storage';
import BottomTabBar from '../../../../layouts/coach/sections/BottomTabBar';
import AttentionList from '../AttentionList';
import { buildRosterRows, filterRows, summarizeRoster } from '../rosterModel';

const today = '2026-12-14';
const mk = (id, extra = {}) => ({
  athlete: { id, name: id, mainEvent: '100m', trainingLog: [], specialtyMetrics: {}, ...extra },
  phys: { readinessEval: { readinessScore: 80 }, pmc: {} },
});
const snaps = [
  mk('練後', { trainingLog: [{ date: today, source: 'Manual' }] }),
  mk('練前', { todayCheck: { date: today, timing: 'pre' } }),
  mk('手錶', { trainingLog: [{ date: today, source: 'Garmin' }] }),
  mk('沒填'),
];

describe('回報人數：每一頁同一個數字', () => {
  const rows = buildRosterRows(snaps, { today, weekStart: today, workouts: [], getSheet: () => null, competitionResults: [], standards: {} });
  it('練前或練後填一種就算，手錶同步不算', () => {
    expect(snaps.map((s) => reportStatusOf(s.athlete, today))).toEqual(['done', 'pre', 'missing', 'missing']);
    const card = buildDailyAttendanceSummary(snaps, {}, today);
    const listed = rows.filter((r) => r.reportStatus !== 'missing').length;
    expect([card.checkedIn.length, listed, summarizeRoster(snaps, today).checkedInCount]).toEqual([2, 2, 2]);
    expect([card.postCount, card.preOnlyCount]).toEqual([1, 1]);
    expect(filterRows(rows, { missingOnly: true })).toHaveLength(card.missingCheckin.length);
  });
  it('填過練前的人，不寫「近 3 天沒有回報」', () => {
    const say = (athlete) => decideDailyAction({ athlete: { trainingLog: [], ...athlete }, hooper: {} }, { todayKey: today });
    expect(say({ todayCheck: { date: today, timing: 'pre' } })).toMatchObject({ action: 'checkin', label: '練完再填練後回報', reasons: ['今天只填練前，還沒有練後回報'] });
    expect(say({ preChecks: [{ date: '2026-12-13', timing: 'pre' }] }).reasons[0]).toBe('近 3 天只填過練前，沒有練後回報');
    expect(say({}).reasons[0]).toContain('近 3 天沒有回報');
  });
});

describe('沒有人要留意時的那句話', () => {
  const html = (p) => renderToStaticMarkup(<AttentionList rows={[]} total={0} onOpen={() => {}} {...p} />);
  it('沒人回報、有人回報、全部回報，三種說法', () => {
    expect(html({ reported: 0, missing: 50 })).toContain('還沒有人回報');
    expect(html({ reported: 1, missing: 49 })).toContain('有回報的 1 人沒有要特別留意的，49 人還沒回報');
    expect(html({ reported: 50, missing: 0 })).toContain('今天沒有需要特別留意的選手');
  });
});

describe('週課表手機底部', () => {
  it('不放教練主要分頁', () => {
    expect(renderToStaticMarkup(<MemoryRouter initialEntries={['/coach/weekly']}><BottomTabBar /></MemoryRouter>)).toBe('');
  });
});

describe('備份還原', () => {
  it('沒測過的選手也能還原', () => {
    const athletes = [{ id: 'a', name: '測試甲', masMethod: '3000m', masValue: null, mssMethod: '30m_fly', mssValue: null }];
    const workouts = [{ id: 'w', name: 'w', goal: 'g', segments: [{}] }];
    expect(validateBackupPayload({ athletes, workouts }).error || '').not.toContain('選手資料欄位不完整');
  });
});
