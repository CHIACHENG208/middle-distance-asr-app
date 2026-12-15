import { describe, expect, it } from 'vitest';
import { assessDataConfidence, decideDailyAction } from '../core/dailyAction';

const today = '2026-12-15';
const logsFor = (n) =>
  Array.from({ length: n }, (_, i) => ({ date: `2026-12-${String(15 - i).padStart(2, '0')}`, cr10: 5, durationMin: 60 }));

describe('E1：每天一個行動建議', () => {
  it('局部紅旗優先於一切', () => {
    const a = decideDailyAction(
      { athlete: { trainingLog: logsFor(10) }, orchestratedReadiness: { isHardOverride: true, localRedFlags: { hardTriggers: ['脛骨單點壓痛'] } }, hooper: { status: 'red', total: 16 } },
      { todayKey: today }
    );
    expect(a.action).toBe('refer');
    expect(a.reasons[0]).toContain('脛骨');
  });

  it('兩個以上疲勞訊號 → 減量，只列 2 個主因', () => {
    const a = decideDailyAction(
      {
        athlete: { trainingLog: logsFor(12) },
        pmc: { acwrStatus: 'red', acwrLabel: '近期負荷大幅增加', daysOfData: 40 },
        hooper: { status: 'red', total: 15 },
        hrv: { hrvStatus: 'red' },
        subjective: { doms: 4 },
      },
      { todayKey: today }
    );
    expect(a.action).toBe('reduce');
    expect(a.reasons).toHaveLength(2);
    expect(a.confidence.level).toBe('high');
  });

  it('疼痛 → 改替代課表', () => {
    const a = decideDailyAction({ athlete: { trainingLog: logsFor(3), injuryStatus: [{ part: '右小腿', level: 'pain' }] } }, { todayKey: today });
    expect(a.action).toBe('modify');
  });

  it('近 3 天沒回報 → 請先回報', () => {
    const a = decideDailyAction({ athlete: { trainingLog: [{ date: '2026-11-20', cr10: 5, durationMin: 50 }] }, hooper: {} }, { todayKey: today });
    expect(a.action).toBe('checkin');
  });

  it('B3：資料不足時標示僅供參考', () => {
    const a = decideDailyAction({ athlete: { trainingLog: logsFor(2) }, hooper: { hasData: true, status: 'green' } }, { todayKey: today });
    expect(a.action).toBe('normal');
    expect(a.note).toContain('僅供參考');
    expect(assessDataConfidence({ trainingLog: logsFor(6), pmc: {}, todayKey: today }).level).toBe('medium');
  });
});
