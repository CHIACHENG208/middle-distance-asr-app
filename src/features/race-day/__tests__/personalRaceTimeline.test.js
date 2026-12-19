import { describe, expect, it } from 'vitest';
import {
  buildPersonalDayTimeline,
  computeLiveRaceTicker,
  defaultLeadMinsForEvent,
  mergePersonalRaceEntries,
} from '../personalRaceTimeline';

describe('v6.0 選手多項目比賽日時間軸與空窗／兼項引擎', () => {
  it('大賽預設檢錄時間提升至徑賽 45 分、田賽 60 分，並支援自訂覆寫', () => {
    expect(defaultLeadMinsForEvent('100m')).toBe(45);
    expect(defaultLeadMinsForEvent('跳遠')).toBe(60);

    const entries = mergePersonalRaceEntries({
      selfEntries: [
        { id: 's1', date: '2027-03-02', eventName: '100m', round: '預賽', raceTime: '10:00', leadMins: 60 },
        { id: 's2', date: '2027-03-02', eventName: '跳遠', round: '決賽', raceTime: '11:30' },
      ],
    });
    expect(entries[0].checkinTime).toBe('09:00');
    expect(entries[1].leadMins).toBe(60);
    expect(entries[1].checkinTime).toBe('10:30');
  });

  it('多項目時間軸自動插入主熱身、長空窗保溫提示、兼項撞場警告與二次再喚醒', () => {
    const tightEntries = mergePersonalRaceEntries({
      selfEntries: [
        { id: 's1', date: '2027-03-02', eventName: '100m', round: '預賽', raceTime: '10:00', leadMins: 45 },
        { id: 's2', date: '2027-03-02', eventName: '200m', round: '預賽', raceTime: '10:45', leadMins: 45 },
      ],
    });
    const { nodes, conflicts } = buildPersonalDayTimeline(tightEntries);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].gapMins).toBe(45);
    expect(nodes.some((n) => n.type === 'warmup')).toBe(true);
    expect(nodes.some((n) => n.detail.includes('穿外套長褲保溫'))).toBe(true);

    const mediumGap = mergePersonalRaceEntries({
      selfEntries: [
        { id: 'm1', date: '2027-03-02', eventName: '100m', round: '預賽', raceTime: '09:30', leadMins: 45 },
        { id: 'm2', date: '2027-03-02', eventName: '4x100m接力', round: '預賽', raceTime: '11:15', leadMins: 45 },
      ],
    });
    const res2 = buildPersonalDayTimeline(mediumGap);
    expect(res2.conflicts).toHaveLength(0);
    expect(res2.nodes.some((n) => n.type === 'rewarmup')).toBe(true);
  });

  it('LIVE 即時秒數倒數自動鎖定下一場未完賽檢錄或起賽節點', () => {
    const entries = mergePersonalRaceEntries({
      selfEntries: [
        { id: 's1', date: '2027-03-02', eventName: '100m', round: '預賽', raceTime: '10:00', leadMins: 45 },
      ],
    });
    const { nodes } = buildPersonalDayTimeline(entries);
    // 09:00:00 (32400s) -> 距離 09:15 檢錄還有 15 分鐘 (900s)
    const ticker = computeLiveRaceTicker(nodes, 9 * 3600);
    expect(ticker.node.type).toBe('checkin');
    expect(ticker.clockText).toBe('00:15:00');
    expect(ticker.imminent).toBe(true);
  });
});
