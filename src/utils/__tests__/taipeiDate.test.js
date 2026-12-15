import { describe, it, expect } from 'vitest';
import { formatTaipeiDateTime, todayTaipei, toTaipeiDateKey } from '../taipeiDate';

describe('todayTaipei', () => {
  it('台北 00:30（UTC 前一天 16:30）取得隔天日期', () => {
    expect(todayTaipei(new Date('2026-12-13T16:30:00Z'))).toBe('2026-12-14');
  });
  it('格式為 YYYY-MM-DD', () => {
    expect(todayTaipei(new Date('2026-01-05T04:00:00Z'))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});


describe('台北時間顯示', () => {
  it('UTC 時間戳轉成台北時間（+8 小時，跨日）', () => {
    expect(formatTaipeiDateTime('2026-12-14T23:30:05Z')).toBe('2026-12-15 07:30:05');
    expect(formatTaipeiDateTime('2026-12-14T23:30:05+00:00', { withSeconds: false })).toBe('2026-12-15 07:30');
    expect(formatTaipeiDateTime('2026-12-14T23:30:05Z', { withSeconds: false, shortDate: true })).toBe('12-15 07:30');
  });
  it('無效值回傳預設文字', () => {
    expect(formatTaipeiDateTime(null)).toBe('-');
    expect(formatTaipeiDateTime('not a date', { fallback: '' })).toBe('');
  });
  it('時間戳轉台北日期；純日期字串不位移', () => {
    expect(toTaipeiDateKey('2026-12-14T23:30:00Z')).toBe('2026-12-15');
    expect(toTaipeiDateKey('2026-12-14')).toBe('2026-12-14');
    expect(toTaipeiDateKey(undefined)).toBe('');
  });
});
