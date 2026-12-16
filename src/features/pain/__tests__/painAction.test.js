import { describe, expect, it } from 'vitest';
import { DAILY_ACTIONS } from '../../../engine/core/dailyAction';
import { summarizeRoster } from '../../../pages/coach/today/rosterModel';
import { BONE_CHECK_SITES, INJURY_SITE_GROUPS } from '../painCatalog';
import { applyPainToAction } from '../painModel';

const action = (key) => ({ action: key, ...DAILY_ACTIONS[key], reasons: [], confidence: {} });
const pain = (siteCode, nrs) => [{ siteCode, siteLabel: siteCode, nrs, painTypes: ['ache'], timing: 'during' }];

describe('痛點併入今日建議', () => {
  it('骨骼相關部位不論幾分都要先確認', () => {
    for (const nrs of [1, 3, 8]) {
      expect(applyPainToAction(action('normal'), pain('shin_front', nrs)).action).toBe('confirm');
    }
  });

  it('其他部位依分數調整；0 分不影響', () => {
    expect(applyPainToAction(action('normal'), pain('calf', 2)).action).toBe('watch');
    expect(applyPainToAction(action('normal'), pain('calf', 4)).action).toBe('modify');
    expect(applyPainToAction(action('normal'), pain('shin_front', 0)).action).toBe('normal');
  });

  it('只會更保守：轉介不會被疼痛規則降級', () => {
    expect(applyPainToAction(action('refer'), pain('shin_front', 2)).action).toBe('refer');
    expect(applyPainToAction(action('reduce'), pain('calf', 1)).action).toBe('reduce');
  });

  it('全隊 KPI 把骨痛選手算進需要留意', () => {
    const snaps = [{ athlete: { id: 'a' }, phys: { dailyAction: action('normal'), readinessEval: { readinessScore: 90 } } }];
    expect(summarizeRoster(snaps, '2026-12-16', new Map([['a', pain('ankle', 1)]])).alertCount).toBe(1);
  });

  it('清單上的代碼都存在', () => {
    const codes = INJURY_SITE_GROUPS.flatMap((g) => g.sites.map((s) => s.code));
    BONE_CHECK_SITES.forEach((c) => expect(codes).toContain(c));
  });
});
