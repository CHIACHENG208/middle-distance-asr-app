import { describe, expect, it } from 'vitest';
import {
  computeCheckinTriage,
  hooperTotalOrNull,
  nextStoredHooper,
  readHooperFromPayload,
} from '../checkinTriage';

const full = { hooperSleep: 4, hooperFatigue: 4, doms: 3, hooperStress: 3 };

describe('S6：回報的 Hooper 判定不補預設值', () => {
  it('四題完整才有總分', () => {
    expect(hooperTotalOrNull(readHooperFromPayload(full))).toBe(14);
    expect(hooperTotalOrNull(readHooperFromPayload({ ...full, hooperStress: undefined }))).toBeNull();
  });

  it('超出 1–5 或非整數的分數視為沒填', () => {
    const h = readHooperFromPayload({ ...full, hooperSleep: 0, hooperFatigue: 6, doms: 2.5 });
    expect(h.sleep).toBeUndefined();
    expect(h.fatigue).toBeUndefined();
    expect(h.doms).toBeUndefined();
    expect(h.stress).toBe(3);
  });

  it('總分 ≥14 為黃燈；紅旗優先於 Hooper', () => {
    const hooper = readHooperFromPayload(full);
    expect(computeCheckinTriage({ hooper }).triageLevel).toBe('yellow');
    expect(computeCheckinTriage({ hooper, hasHardOverride: true }).triageLevel).toBe('red');
    const low = readHooperFromPayload({ hooperSleep: 1, hooperFatigue: 2, doms: 1, hooperStress: 1 });
    expect(computeCheckinTriage({ hooper: low }).triageLevel).toBe('green');
  });

  it('Hooper 不完整時不以補值判黃燈（舊寫法會把缺項補 2）', () => {
    // 只填三題且都偏高：舊寫法 5+5+2(補)+5 = 17 → 黃燈
    const partial = readHooperFromPayload({ hooperSleep: 5, hooperFatigue: 5, hooperStress: 5 });
    const res = computeCheckinTriage({ hooper: partial });
    expect(res.hooperTotal).toBeNull();
    expect(res.hooperComplete).toBe(false);
    expect(res.triageLevel).toBe('green');
  });

  it('不完整時保留原本紀錄，不與舊答案混合', () => {
    const previous = { sleep: 2, fatigue: 2, doms: 2, stress: 2, updatedAt: 'old' };
    const partial = readHooperFromPayload({ hooperSleep: 5 });
    expect(nextStoredHooper(previous, partial)).toBe(previous);

    const next = nextStoredHooper(previous, readHooperFromPayload(full), 'now');
    expect(next).toEqual({ sleep: 4, fatigue: 4, doms: 3, stress: 3, updatedAt: 'now' });
  });
});
