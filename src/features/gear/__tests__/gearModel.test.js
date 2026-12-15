import { describe, it, expect } from 'vitest';
import {
  validateNewShoe,
  mergeGearList,
  usageByShoeName,
  buildShoeOptions,
  usagePct,
  suggestedMaxKm,
} from '../gearModel';

describe('新增鞋款驗證', () => {
  it('名稱必填、不超過 40 字', () => {
    expect(validateNewShoe({ name: '  ', kind: 'road', maxKm: 800 }).name).toBeTruthy();
    expect(validateNewShoe({ name: 'x'.repeat(41), kind: 'road', maxKm: 800 }).name).toBeTruthy();
  });
  it('同名不分大小寫都會擋下', () => {
    const e = validateNewShoe({ name: ' pegasus 41 ', kind: 'road', maxKm: 800 }, ['Pegasus 41']);
    expect(e.name).toContain('同名');
  });
  it('種類與壽命範圍', () => {
    expect(validateNewShoe({ name: 'A', kind: 'sandal', maxKm: 800 }).kind).toBeTruthy();
    expect(validateNewShoe({ name: 'A', kind: 'road', maxKm: 50 }).maxKm).toBeTruthy();
    expect(validateNewShoe({ name: 'A', kind: 'road', maxKm: 2500 }).maxKm).toBeTruthy();
  });
  it('合法輸入沒有錯誤', () => {
    expect(validateNewShoe({ name: 'Dragonfly', kind: 'road', maxKm: 800 }, ['Pegasus'])).toEqual({});
  });
  it('建議壽命依種類給預設值', () => {
    expect(suggestedMaxKm('spike')).toBe(500);
    expect(suggestedMaxKm('unknown')).toBe(600);
  });
});

describe('里程由訓練紀錄加總', () => {
  const log = [
    { shoeName: 'Dragonfly', distanceKm: 8.2 },
    { shoeName: ' dragonfly ', distanceKm: 5 },
    { shoeName: 'Pegasus', distanceKm: 10 },
    { shoeName: '', distanceKm: 99 },
    { distanceKm: 3 },
  ];
  it('同名不分大小寫與空白加總，無鞋款的紀錄不計入', () => {
    const m = usageByShoeName(log);
    expect(m.get('dragonfly')).toBe(13.2);
    expect(m.get('pegasus')).toBe(10);
    expect(m.has('')).toBe(false);
  });
  it('選手自建鞋款的里程來自紀錄，不是儲存的計數器', () => {
    const merged = mergeGearList({
      athleteGear: [{ id: 'g1', name: 'Dragonfly', kind: 'road', maxKm: 800, retired: false }],
      trainingLog: log,
    });
    expect(merged[0]).toMatchObject({ name: 'Dragonfly', distanceKm: 13.2, source: 'athlete' });
  });
  it('教練既有鞋款沿用儲存里程', () => {
    const merged = mergeGearList({
      legacyGear: [{ id: 'old', name: 'Old Pair', distanceKm: 120, maxKm: 600 }],
      trainingLog: [{ shoeName: 'Old Pair', distanceKm: 50 }],
    });
    expect(merged[0]).toMatchObject({ distanceKm: 120, source: 'coach' });
  });
  it('使用百分比不超過 100', () => {
    expect(usagePct(120, 800)).toBe(15);
    expect(usagePct(900, 800)).toBe(100);
    expect(usagePct(10, 0)).toBe(0);
  });
});

describe('選單選項', () => {
  it('退役鞋款不出現在選單，共用類別不與個人鞋款重複', () => {
    const merged = [
      { id: 'a', name: 'Dragonfly', distanceKm: 10, maxKm: 800, retired: false },
      { id: 'b', name: 'Old', distanceKm: 500, maxKm: 500, retired: true },
    ];
    const opts = buildShoeOptions(merged, ['dragonfly', 'Nike Pegasus']);
    expect(opts.map((o) => o.name)).toEqual(['Dragonfly', 'Nike Pegasus']);
    expect(opts[0].sub).toBe('10/800 km');
  });
});
