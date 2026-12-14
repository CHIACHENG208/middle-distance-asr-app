import { describe, it, expect } from 'vitest';
import { todayTaipei } from '../taipeiDate';

describe('todayTaipei', () => {
  it('台北 00:30（UTC 前一天 16:30）取得隔天日期', () => {
    expect(todayTaipei(new Date('2026-12-13T16:30:00Z'))).toBe('2026-12-14');
  });
  it('格式為 YYYY-MM-DD', () => {
    expect(todayTaipei(new Date('2026-01-05T04:00:00Z'))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
