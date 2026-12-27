import { describe, expect, it } from 'vitest';
import { countWeekCheckins } from '../CheckinFeedbackCard';

describe('G1：回報後的即時回饋', () => {
  it('只計本週手動回報的天數（同一天多筆算一天）', () => {
    const logs = [
      { date: '2026-12-14', source: 'Manual' },
      { date: '2026-12-15', source: 'Manual' },
      { date: '2026-12-15', source: 'Manual' },
      { date: '2026-12-15', source: 'Garmin' },
      { date: '2026-12-12', source: 'Manual' },
    ];
    expect(countWeekCheckins(logs, '2026-12-15')).toBe(2);
  });
});
