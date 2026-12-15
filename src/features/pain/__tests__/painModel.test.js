import { describe, it, expect } from 'vitest';
import {
  createPainEntry,
  validatePainEntry,
  addPainEntry,
  coachAttentionReasons,
  worseningAlerts,
  summarizePainDay,
} from '../painModel';
import { MAX_PAIN_ENTRIES, nrsBand, findSiteLabel } from '../painCatalog';

const base = (over = {}) =>
  createPainEntry({ siteCode: 'achilles', side: 'left', painTypes: ['ache'], nrs: 3, timing: 'after', ...over });

describe('痛點草稿與驗證', () => {
  it('標準部位會自動帶出中文名稱', () => {
    expect(base().siteLabel).toBe('阿基里斯腱');
    expect(findSiteLabel('custom')).toBe('其他（自行輸入）');
  });
  it('完整草稿沒有錯誤', () => {
    expect(validatePainEntry(base())).toEqual({});
  });
  it('至少要選一種痛的感覺', () => {
    expect(validatePainEntry(base({ painTypes: [] })).painTypes).toBeTruthy();
  });
  it('程度必須是 0–10 的整數', () => {
    expect(validatePainEntry(base({ nrs: 11 })).nrs).toBeTruthy();
    expect(validatePainEntry(base({ nrs: 2.5 })).nrs).toBeTruthy();
    expect(validatePainEntry(base({ nrs: null })).nrs).toBeTruthy();
    expect(validatePainEntry(base({ nrs: 0 }))).toEqual({});
  });
  it('自訂部位必須有名稱，且不超過 40 字', () => {
    expect(validatePainEntry(base({ siteCode: 'custom', siteLabel: '' })).siteLabel).toBeTruthy();
    expect(validatePainEntry(base({ siteCode: 'custom', siteLabel: 'x'.repeat(41) })).siteLabel).toBeTruthy();
  });
  it('痛感選項不能是目錄以外的值', () => {
    expect(validatePainEntry(base({ painTypes: ['unknown_type'] })).painTypes).toBeTruthy();
  });
});

describe('加入清單', () => {
  it('驗證失敗時不修改清單', () => {
    const r = addPainEntry([], base({ nrs: 99 }));
    expect(r.error).toBeTruthy();
    expect(r.list).toHaveLength(0);
  });
  it('超過上限時拒絕加入', () => {
    const full = Array.from({ length: MAX_PAIN_ENTRIES }, () => base());
    expect(addPainEntry(full, base()).error).toContain(String(MAX_PAIN_ENTRIES));
  });
});

describe('教練需要留意的理由', () => {
  it('輕微痛不列入', () => {
    expect(coachAttentionReasons([base({ nrs: 2 })])).toEqual([]);
  });
  it('7 分以上一定列入', () => {
    expect(coachAttentionReasons([base({ nrs: 7, painTypes: ['ache'] })])).toContain('痛感 7 分以上');
  });
  it('中等以上的刺痛或麻感列入', () => {
    expect(coachAttentionReasons([base({ nrs: 4, painTypes: ['sharp'] })])).toContain('刺痛或麻感（中等以上）');
  });
  it('夜間痛與隔天早上仍痛（中等以上）列入', () => {
    expect(coachAttentionReasons([base({ nrs: 5, timing: 'night' })])).toContain('夜間痛（中等以上）');
    expect(coachAttentionReasons([base({ nrs: 5, timing: 'morning' })])).toContain('隔天早上仍痛（中等以上）');
  });
  it('同一原因不會重複出現', () => {
    const reasons = coachAttentionReasons([base({ nrs: 8 }), base({ nrs: 9 })]);
    expect(reasons.filter((r) => r === '痛感 7 分以上')).toHaveLength(1);
  });
});

describe('三天內趨勢', () => {
  const h = (date, nrs) => ({ date, siteCode: 'achilles', siteLabel: '阿基里斯腱', nrs });
  it('三天內上升 2 分以上會警示', () => {
    const alerts = worseningAlerts([h('2026-12-12', 2), h('2026-12-13', 3), h('2026-12-14', 4)]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0].reason).toContain('2 分升到 4 分');
  });
  it('上升不到 2 分不警示', () => {
    expect(worseningAlerts([h('2026-12-12', 2), h('2026-12-14', 3)])).toEqual([]);
  });
  it('超過三天前的紀錄不納入比較', () => {
    expect(worseningAlerts([h('2026-12-09', 1), h('2026-12-14', 5)])).toEqual([]);
  });
  it('不同部位分開比較', () => {
    const other = { date: '2026-12-14', siteCode: 'calf', siteLabel: '小腿後側', nrs: 8 };
    expect(worseningAlerts([h('2026-12-12', 2), other])).toEqual([]);
  });
});

describe('程度白話與摘要', () => {
  it('程度分級', () => {
    expect(nrsBand(0).label).toBe('無痛');
    expect(nrsBand(3).label).toBe('輕微');
    expect(nrsBand(6).label).toBe('中等');
    expect(nrsBand(9).label).toBe('嚴重');
  });
  it('當日摘要', () => {
    expect(summarizePainDay([base({ nrs: 2 }), base({ nrs: 6, siteCode: 'calf' })])).toMatchObject({
      count: 2,
      maxNrs: 6,
    });
    expect(summarizePainDay([])).toEqual({ count: 0, maxNrs: 0, sites: [] });
  });
});
