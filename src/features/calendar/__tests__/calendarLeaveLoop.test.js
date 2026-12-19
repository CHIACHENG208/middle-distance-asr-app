import { describe, expect, it } from 'vitest';
import { computeWeeklyCompliance } from '../../../engine/analyticsEngine';
import {
  buildActiveLeaveByAthlete,
  evaluateReturnToLoadBuffer,
  isAthleteOnLeave,
  leaveDayKeysInWeek,
} from '../leaveModel';
import { buildMonthCalendarGrid } from '../calendarModel';
import { buildSeasonIcs } from '../icsExporter';

describe('v6.0 全隊賽季行事曆 × 請假系統閉環', () => {
  const sampleLeaves = [
    {
      id: 'lv-1',
      athleteId: 'ath-1',
      leaveType: 'official',
      startDate: '2026-12-23', // 週三
      endDate: '2026-12-25',   // 週五
      reason: '參加市級代表隊集訓公假',
      status: 'approved',
    },
    {
      id: 'lv-2',
      athleteId: 'ath-2',
      leaveType: 'injury',
      startDate: '2026-12-10',
      endDate: '2026-12-17', // 連續 8 天傷休
      reason: '右腿後肌輕微拉傷休養',
      status: 'approved',
    },
    {
      id: 'lv-3',
      athleteId: 'ath-3',
      leaveType: 'sick',
      startDate: '2026-12-14',
      endDate: '2026-12-18', // 連續 5 天病假
      reason: '流感發燒休養',
      status: 'approved',
    },
  ];

  it('請假自動扣除週完成率分母：週三至週五公假時，僅以週一／週二課表計分母，不會誤判執行不足', () => {
    expect(isAthleteOnLeave(sampleLeaves, 'ath-1', '2026-12-24')?.label).toBe('公假');
    expect(buildActiveLeaveByAthlete(sampleLeaves, '2026-12-24').has('ath-1')).toBe(true);

    const leaveKeys = leaveDayKeysInWeek(sampleLeaves, 'ath-1', '2026-12-21');
    expect([...leaveKeys]).toEqual(['wed', 'thu', 'fri']);

    const athlete = {
      id: 'ath-1',
      name: '測試短跑生',
      groupId: 'sprint',
      mainEvent: '100m',
      personalBests: [{ event: '100m', mark: '11.80' }],
    };

    const mkDay = (dayKey) => ({
      dayKey,
      sessionCount: 1,
      sessions: [
        {
          id: `s-${dayKey}`,
          periodLabel: '下午',
          blocks: [
            {
              id: `b-${dayKey}`,
              category: 'main',
              mode: 'custom',
              customTitle: '技術與節奏課',
              durationMin: 60,
              intensityType: 'moderate',
            },
          ],
        },
      ],
    });

    const sheet = {
      weekStart: '2026-12-21',
      payload: {
        title: '測試週',
        days: [
          mkDay('mon'),
          mkDay('tue'),
          mkDay('wed'),
          mkDay('thu'),
          mkDay('fri'),
          { dayKey: 'sat', sessionCount: 0, sessions: [] },
          { dayKey: 'sun', sessionCount: 0, sessions: [] },
        ],
      },
    };

    // 選手在週一與週二皆如實完成訓練（moderate 預設 RPE 6 => 360 AU），週三～週五因公假未練
    const logs = [
      { id: 'l1', date: '2026-12-21', durationMin: 60, cr10: 6, srpeLoad: 360 },
      { id: 'l2', date: '2026-12-22', durationMin: 60, cr10: 6, srpeLoad: 360 },
    ];

    const rawComp = computeWeeklyCompliance(sheet, logs, athlete, [], '2026-12-21');
    const leaveAdjustedComp = computeWeeklyCompliance(sheet, logs, athlete, [], '2026-12-21', {
      leaveDayKeys: leaveKeys,
    });

    expect(rawComp.compliancePct).toBeLessThan(60); // 未扣請假日會被誤判執行不足
    expect(leaveAdjustedComp.compliancePct).toBeGreaterThanOrEqual(95); // 扣除請假日後精準達標
    expect(leaveAdjustedComp.status).toBe('on_target');
  });

  it('病／傷休養歸隊漸進緩衝（Mujika & Padilla 2000 / Gabbett 2016）：4–6 天與 >= 7 天分別觸發不同降量等級', () => {
    // ath-2 連續 8 天傷休，於 12/17 結束，12/19 歸隊第 2 天應觸發 high 級緩衝 (0.65)
    const highBuf = evaluateReturnToLoadBuffer(sampleLeaves, 'ath-2', '2026-12-19');
    expect(highBuf).not.toBeNull();
    expect(highBuf.level).toBe('high');
    expect(highBuf.durationDays).toBe(8);
    expect(highBuf.volumeFactor).toBe(0.65);

    // ath-3 連續 5 天病假，於 12/18 結束，12/19 歸隊第 1 天應觸發 moderate 級適應 (0.8)
    const modBuf = evaluateReturnToLoadBuffer(sampleLeaves, 'ath-3', '2026-12-19');
    expect(modBuf).not.toBeNull();
    expect(modBuf.level).toBe('moderate');
    expect(modBuf.durationDays).toBe(5);
    expect(modBuf.volumeFactor).toBe(0.8);

    // 仍在請假當日不提前彈出歸隊緩衝
    expect(evaluateReturnToLoadBuffer(sampleLeaves, 'ath-3', '2026-12-18')).toBeNull();
  });

  it('月曆網格整合與 RFC 5545 .ics 匯出：正確串聯賽事、段考、停練日、課表數與請假名單', () => {
    const competitions = [{ id: 'c1', name: '市中運', date: '2026-12-26', priority: 'A', location: '台北' }];
    const examWeeks = [{ start: '2026-12-28', end: '2026-12-29', label: '期末考' }];
    const teamEvents = [
      { id: 'ev1', type: 'stop_practice', title: '聖誕補休停練', startDate: '2026-12-25', endDate: '2026-12-25' },
    ];
    const weeklySheets = [{ id: 'sh1', weekStart: '2026-12-21', payload: {} }];

    const grid = buildMonthCalendarGrid({
      year: 2026,
      month: 12,
      todayIso: '2026-12-19',
      competitions,
      examWeeks,
      teamEvents,
      weeklySheets,
      leaveLogs: sampleLeaves,
    });

    const targetWeek = grid.weeks.find((w) => w.weekStart === '2026-12-21');
    expect(targetWeek.sheetCount).toBe(1);

    const dec25 = targetWeek.days.find((d) => d.dateIso === '2026-12-25');
    expect(dec25.isStopPractice).toBe(true);
    expect(dec25.leaves).toHaveLength(1);

    const dec26 = targetWeek.days.find((d) => d.dateIso === '2026-12-26');
    expect(dec26.meets[0].name).toBe('市中運');

    const ics = buildSeasonIcs({
      competitions,
      examWeeks,
      teamEvents,
      stampIso: '2026-12-19',
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:[A級賽] 市中運');
    expect(ics).toContain('SUMMARY:[學業] 期末考');
    expect(ics).toContain('SUMMARY:[停練] 聖誕補休停練');
    expect(ics).toContain('END:VCALENDAR');
  });
});
