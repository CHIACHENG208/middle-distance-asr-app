import { describe, it, expect } from 'vitest';
import { describePacingTone, findImminentMeet, summarizeAthleteStatus } from '../todayViewModel';

describe('todayViewModel', () => {
  it('紅旗優先回傳暫停跑跳，80 分以上照課表練', () => {
    expect(describePacingTone({ readinessEval: { readinessScore: 85, isHardOverride: true } }).tone).toBe('track');
    expect(describePacingTone({ readinessEval: { readinessScore: 86, isAlert: false } }).tone).toBe('turf');
  });
  it('3 天內賽事命中', () => {
    expect(findImminentMeet([{ name: '市中運', date: '2026-12-16' }], '2026-12-14', 3)?.name).toBe('市中運');
  });
  it('缺資料誠實顯示尚未填寫', () => {
    const items = summarizeAthleteStatus(
      { sleep: {} },
      { hasWearableData: false, hooper: { hasData: false }, pmc: { acwr: 1.0 } },
      { show_sleep: true, show_acwr: true }
    );
    expect(items.find((i) => i.id === 'sleep').value).toBe('尚未填寫');
  });
});
