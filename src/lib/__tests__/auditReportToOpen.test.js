import { describe, expect, it } from 'vitest';
import { auditReportToOpen } from '../garminSyncService';

const a = { id: 'a', name: '測試甲' };
const b = { id: 'b', name: '測試乙', lastGarminSyncAt: '2026-12-01T00:00:00Z' };
const row = { id: 'h1', date_range: '近 14 天', synced_at: '2026-12-29T02:00:00Z', items: [{ external_id: 'x' }] };

describe('打開手錶匯入檢查時顯示哪一份', () => {
  it('第一次打開就看得到最近一次同步的紀錄', () => {
    expect(auditReportToOpen(null, a, [row])).toEqual({
      id: 'h1', athleteId: 'a', athleteName: '測試甲', dateRange: '近 14 天', syncedAt: row.synced_at, items: row.items,
    });
  });
  it('先前開過空的，後來有紀錄了也看得到', () => {
    expect(auditReportToOpen(auditReportToOpen(null, a, []), a, [row]).items).toHaveLength(1);
  });
  it('正在看的那份留著，改過或移除過的標記不會不見', () => {
    const now = { athleteId: 'a', items: [{ external_id: 'x', status: 'removed' }] };
    expect(auditReportToOpen(now, a, [row])).toBe(now);
  });
  it('換一位沒有紀錄的選手，不會留著上一位的', () => {
    const next = auditReportToOpen(auditReportToOpen(null, a, [row]), b, []);
    expect(next).toEqual({ athleteId: 'b', athleteName: '測試乙', dateRange: '', syncedAt: b.lastGarminSyncAt, items: [] });
  });
});
