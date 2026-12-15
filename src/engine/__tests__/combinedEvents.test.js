import { describe, expect, it } from 'vitest';
import {
  COMBINED_DIVISIONS,
  buildConversionCsv,
  buildConversionTable,
  evaluateDivision,
  evenSplit,
  formatCombinedForLine,
  formatMark,
  guessDivisionForAthlete,
  markForPoints,
  parseMark,
  scoreEvent,
} from '../combinedEvents';

const find = (div, short) => COMBINED_DIVISIONS[div].events.find((e) => e.short === short);

describe('全能計分：規格（113 全中運技術手冊）', () => {
  it('項目數與兩日分配正確', () => {
    const days = (d) => COMBINED_DIVISIONS[d].events.map((e) => e.day).join('');
    expect(days('jm5')).toBe('11122');
    expect(days('jw5')).toBe('11122');
    expect(days('hw7')).toBe('1111222');
    expect(days('hm10')).toBe('1111122222');
  });

  it('依性別與年級推測組別', () => {
    expect(guessDivisionForAthlete({ sex: 'female', grade: '國二' })).toBe('jw5');
    expect(guessDivisionForAthlete({ sex: 'male', grade: '高一' })).toBe('hm10');
  });
});

describe('全能計分：World Athletics 官方 1000 分成績驗算', () => {
  const cases = [
    ['hm10', '100m', '10.395', 1000],
    ['hm10', '跳遠', '7.76', 1000],
    ['hm10', '鉛球', '18.40', 1000],
    ['hm10', '400m', '46.17', 1000],
    ['hm10', '110mH', '13.80', 1000],
    ['hm10', '鐵餅', '56.17', 1000],
    ['hm10', '標槍', '77.19', 1000],
    ['hm10', '1500m', '3:53.79', 1000],
    ['hw7', '100mH', '13.85', 1000],
    ['hw7', '鉛球', '17.07', 1000],
    ['hw7', '200m', '23.80', 1000],
    ['hw7', '標槍', '57.18', 1000],
    ['hw7', '800m', '2:07.63', 1000],
  ];
  it.each(cases)('%s %s %s = %i 分', (div, short, mark, pts) => {
    expect(scoreEvent(find(div, short), mark)).toBe(pts);
  });

  it('手計：100m 加 0.24 秒、400m 加 0.14 秒、1500m 不加', () => {
    expect(scoreEvent(find('hm10', '100m'), '10.40', true)).toBe(scoreEvent(find('hm10', '100m'), '10.64'));
    expect(scoreEvent(find('hm10', '400m'), '50.0', true)).toBe(scoreEvent(find('hm10', '400m'), '50.14'));
    expect(scoreEvent(find('hm10', '1500m'), '4:30.0', true)).toBe(scoreEvent(find('hm10', '1500m'), '4:30.0'));
  });

  it('跳部公尺與公分輸入皆可；分秒多種寫法皆可', () => {
    expect(scoreEvent(find('hm10', '跳高'), '2.00')).toBe(scoreEvent(find('hm10', '跳高'), '200'));
    expect(parseMark("4'55\"5", find('jm5', '1500m'))).toBeCloseTo(295.5, 3);
    expect(parseMark('4分55秒5', find('jm5', '1500m'))).toBeCloseTo(295.5, 3);
    expect(parseMark('4:75', find('jm5', '1500m'))).toBeNull();
  });
});

describe('全能計分：反推成績無進位誤差', () => {
  const targets = [150, 400, 600, 800, 1000];
  for (const div of Object.values(COMBINED_DIVISIONS)) {
    for (const ev of div.events) {
      it(`${div.name} ${ev.short}：反推成績代回 ≥ 目標，且再差一格就不夠`, () => {
        for (const pts of targets) {
          for (const hand of ev.type === 'track' ? [false, true] : [false]) {
            const m = markForPoints(ev, pts, hand);
            expect(m).not.toBeNull();
            expect(scoreEvent(ev, m, hand)).toBeGreaterThanOrEqual(pts);
            const res = ev.type === 'track' ? (hand ? 0.1 : 0.01) : 0.01;
            const worse = ev.type === 'track' ? m + res : m - res;
            expect(scoreEvent(ev, Number(worse.toFixed(2)), hand)).toBeLessThan(pts);
          }
        }
      });
    }
  }
});

describe('全能計分：彙總、換算表、匯出', () => {
  it('國男五項彙總、兩日小計與最值得加強項目', () => {
    const r = evaluateDivision('jm5', { jm_110h: '16.50', jm_sp: '11.50', jm_hj: '1.70', jm_lj: '5.80', jm_1500: '4:55.0' });
    expect(r.completed).toBe(5);
    expect(r.day1 + r.day2).toBe(r.total);
    expect(r.bestGain).not.toBeNull();
    expect(formatCombinedForLine(r, '測試甲')).toContain('總分');
  });

  it('平均配分加總等於目標', () => {
    const split = evenSplit('hm10', 6003);
    expect(Object.values(split).reduce((a, b) => a + b, 0)).toBe(6003);
  });

  it('換算表列數與 CSV 表頭', () => {
    expect(buildConversionTable('jw5', { min: 200, max: 800, step: 100 })).toHaveLength(7);
    const csv = buildConversionCsv('hm10', { min: 500, max: 700, step: 100 });
    expect(csv.startsWith('﻿分數,')).toBe(true);
    expect(csv.split('\n')).toHaveLength(4);
  });

  it('分秒顯示不會出現 :60', () => {
    expect(formatMark(find('jm5', '1500m'), 299.999)).toBe('5:00.00');
    expect(formatMark(find('jm5', '1500m'), 299.96, true)).toBe('5:00.0');
  });
});

describe('全能計分：帶入選手個人最佳', () => {
  it('依項目名稱對應（含「110公尺跨欄」等寫法）', async () => {
    const { marksFromPersonalBests } = await import('../../features/combined/CombinedEventsPanel');
    const athlete = {
      personalBests: [
        { event: '110公尺跨欄', mark: '16.20' },
        { event: '跳遠', mark: '5.95' },
        { event: '1500m', mark: '4:50.10' },
        { event: '100m', mark: '12.0' },
      ],
    };
    expect(marksFromPersonalBests(athlete, 'jm5')).toEqual({ jm_110h: '16.20', jm_lj: '5.95', jm_1500: '4:50.10' });
  });
});
