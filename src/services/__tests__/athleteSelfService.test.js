import { describe, it, expect } from 'vitest';
import { painEntryToRow, mapGearRow, mapPainRow } from '../athleteSelfService';

describe('資料列轉換', () => {
  it('痛點草稿轉成資料表欄位', () => {
    const row = painEntryToRow('11111111-1111-1111-1111-111111111111', '2026-12-14', {
      siteCode: 'achilles',
      siteLabel: '阿基里斯腱',
      side: 'left',
      painTypes: ['ache', 'stiff'],
      nrs: 4,
      timing: 'morning',
    });
    expect(row).toEqual({
      athlete_id: '11111111-1111-1111-1111-111111111111',
      log_date: '2026-12-14',
      site_code: 'achilles',
      site_label: '阿基里斯腱',
      side: 'left',
      pain_types: ['ache', 'stiff'],
      nrs: 4,
      timing: 'morning',
    });
  });
  it('鞋款與痛點列轉回應用程式格式', () => {
    expect(mapGearRow({ id: 'g', athlete_id: 'a', kind: 'road', name: 'X', max_km: '800.0', retired: false, created_by: 'athlete' }))
      .toMatchObject({ maxKm: 800, retired: false, createdBy: 'athlete' });
    expect(mapPainRow({ id: 'p', athlete_id: 'a', log_date: '2026-12-14', site_code: 'calf', site_label: '小腿', side: 'right', pain_types: null, nrs: '5', timing: 'after' }))
      .toMatchObject({ nrs: 5, painTypes: [], date: '2026-12-14' });
  });
});
