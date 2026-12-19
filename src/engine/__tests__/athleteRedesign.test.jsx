import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  buildLeaderboards,
  displayMark,
  markValue,
  maskName,
  rowsFromAthletes,
} from '../../features/team-bests/teamBestsModel';
import {
  nextMeetOf,
  racePhaseOf,
  seasonSchedule,
  weekdayOf,
} from '../../features/race-day/raceCountdown';
import V2BlockCardList, { effortTextOf } from '../../features/workouts/components/V2BlockCardList';

describe('v5.8 全隊最佳成績', () => {
  it('看得懂各種成績寫法並正確格式化', () => {
    expect(markValue('100m', '11.38')).toBe(11.38);
    expect(markValue('100mH', '15.37s')).toBe(15.37);
    expect(markValue('400m', '1:15.42')).toBeCloseTo(75.42);
    expect(markValue('800m', `2'09"57`)).toBeCloseTo(129.57);
    expect(markValue('3000m', '11:19.04')).toBeCloseTo(679.04);
    expect(markValue('跳遠', '4.19m')).toBe(4.19);
    expect(markValue('跳高', '160')).toBe(1.6);
    expect(markValue('全能運動', '1863 分')).toBe(1863);
    expect(markValue('100m', '待測')).toBeNull();
    expect(displayMark('跳高', '1.6')).toBe('1.60m');
    expect(displayMark('100mH', '15.37s')).toBe('15.37');
  });

  it('徑賽越快越前、田賽越遠越前，每人只留最佳且同成績並列', () => {
    const rows = [
      { athleteKey: 'a', maskedName: '王○一', sex: 'male', event: '100m', mark: '12.10' },
      { athleteKey: 'a', maskedName: '王○一', sex: 'male', event: '100m', mark: '11.90' },
      { athleteKey: 'b', maskedName: '林○二', sex: 'female', event: '100m', mark: '13.00', isMe: true },
      { athleteKey: 'c', maskedName: '陳○三', sex: 'male', event: '100m', mark: '11.90' },
      { athleteKey: 'a', maskedName: '王○一', sex: 'male', event: '跳遠', mark: '5.10m' },
      { athleteKey: 'c', maskedName: '陳○三', sex: 'male', event: '跳遠', mark: '5.60m' },
    ];
    const boards = buildLeaderboards(rows);
    const b100 = boards.find((b) => b.event === '100m');
    expect(b100.entries.map((e) => [e.athleteKey, e.rank, e.display])).toEqual([
      ['a', 1, '11.90'],
      ['c', 1, '11.90'],
      ['b', 3, '13.00'],
    ]);
    const bLj = boards.find((b) => b.event === '跳遠');
    expect(bLj.entries.map((e) => e.athleteKey)).toEqual(['c', 'a']);
  });

  it('姓名遮罩與本機選手轉換', () => {
    expect(maskName('王小明')).toBe('王○明');
    expect(maskName('王明')).toBe('王○');
    expect(maskName('王')).toBe('選手');
    const rows = rowsFromAthletes(
      [
        {
          id: 'ath-1',
          name: '測試甲',
          sex: 'male',
          groupId: 'sprint',
          personalBests: [{ event: '100m', mark: '12.50' }],
        },
      ],
      'ath-1'
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].isMe).toBe(true);
    expect(rows[0].maskedName).toBe('測試甲');
  });
});

describe('v5.8 比賽日倒數與階段', () => {
  const comps = [
    { id: 'past', name: '過去賽', date: '2026-12-01', priority: 'B' },
    { id: 'b1', name: '春季盃', date: '2027-02-17', priority: 'B' },
    { id: 'a1', name: '市中運', date: '2027-03-02', priority: 'A' },
  ];

  it('找出最近一場未結束賽事並計算星期', () => {
    const next = nextMeetOf(comps, '2026-12-18');
    expect(next.id).toBe('b1');
    expect(weekdayOf('2027-02-17')).toBe('週三');
    expect(seasonSchedule(comps, '2026-12-18')).toHaveLength(3);
  });

  it('依天數回傳正確賽前階段', () => {
    expect(racePhaseOf(0, 'A').id).toBe('race');
    expect(racePhaseOf(1, 'B').id).toBe('eve');
    expect(racePhaseOf(10, 'A').id).toBe('taper');
    expect(racePhaseOf(20, 'B').id).toBe('sharpen');
    expect(racePhaseOf(60, 'A').id).toBe('build');
  });
});

describe('v5.8 選手課表一定看得到趟數、秒數、休息', () => {
  const workout = {
    id: 'w',
    name: '強節奏跑',
    schemaVersion: 2,
    blocks: [
      {
        id: 'b1',
        type: 'run',
        title: '主課',
        unit: 'dist',
        runMode: 'standard',
        steps: [],
        distanceM: 200,
        reps: 8,
        sets: 1,
        repRestSec: 120,
        setRestSec: 0,
        intensityMode: 'PB_100m',
        lowPct: 75,
        highPct: 77,
      },
    ],
  };

  it('有 PB：顯示 8×200m、每趟目標秒數與趟休標籤', () => {
    const html = renderToString(
      <V2BlockCardList
        workout={workout}
        athlete={{ id: 'a1', personalBests: [{ event: '100m', mark: '12.60' }] }}
      />
    );
    expect(html).toContain('8×200m');
    expect(html).toContain('趟休 2 分');
    expect(html).toContain('32.7s');
  });

  it('沒 PB：顯示幾成力提示與趟休標籤', () => {
    expect(effortTextOf({ lowPct: 75, highPct: 77 })).toBe('約 7–8 成力');
    expect(effortTextOf({ lowPct: 95, highPct: 100 })).toBe('全力跑');
    const html = renderToString(
      <V2BlockCardList workout={workout} athlete={{ id: 'a2', personalBests: [] }} />
    );
    expect(html).toContain('約 7–8 成力');
    expect(html).toContain('請教練補上就會算出每趟秒數');
    expect(html).toContain('趟休 2 分');
  });
});
