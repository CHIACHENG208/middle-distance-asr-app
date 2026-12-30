import { describe, expect, it } from 'vitest';
import { PROFILE_IDS } from '../periodRules';
import { DEFAULT_SLOTS } from '../periodSettings';
import { draftWeek, evaluate, hoursOfStart, contextOf } from '../weekPlanner';
import { setup } from './periodizationHelpers';

describe('整週排課', () => {
  it('不同項目排出不同內容', () => {
    const seen = new Set(PROFILE_IDS.map((profile) => JSON.stringify(draftWeek(setup({ profile, phase: 'SPP' })).plan.map((p) => p?.map((o) => o.key)))));
    expect(seen.size).toBeGreaterThanOrEqual(PROFILE_IDS.length - 1);
  }, 30000);
  it('換一個循環，肌力動作跟著換', () => {
    const a = draftWeek(setup({ weekInPhase: 2 }));
    const b = draftWeek(setup({ weekInPhase: 6 }));
    const names = (r) => r.plan.flatMap((p) => p || []).filter((o) => o.type === 'strength').flatMap((o) => o.blocks.flatMap((x) => x.items.map((i) => i.name))).sort();
    expect(names(a)).not.toEqual(names(b));
  });
  it('教練排好的時段不動，其他時段配合它', () => {
    const s = setup();
    const locked = { 2: [{ type: 'sprint_endurance', dose: 1, minutes: 25, hours: 72, blocks: [] }] };
    const r = draftWeek({ ...s, locked });
    expect(r.plan[2]).toBe(locked[2]);
    expect(r.issues).toEqual([]);
  });
  it('上週六的高強度課會擋住這週一早上的高強度課', () => {
    const fixed = [{ o: { type: 'sprint_endurance', dose: 1, minutes: 25, hours: 72 }, at: hoursOfStart(5, '14:00') - 168 }];
    const s = setup({ history: { fixed, recent: new Set() } });
    expect(draftWeek(s).issues).toEqual([]);
    const speed = [{ type: 'acceleration', dose: 1, minutes: 12, hours: 48 }];
    expect(evaluate([speed], s.slots.slice(0, 1), s.env.target, contextOf(s.env)).issues).toHaveLength(1);
  });
  it('比賽週：量降、沒有肌力與跳躍、賽前 48 小時沒有高強度課', () => {
    for (const profile of PROFILE_IDS) {
      const raceAt = 5 * 24 + 8;
      const s = setup({ profile, phase: 'COMP', weekInPhase: 4, weeksToMeet: 0, raceAt, slots: DEFAULT_SLOTS.filter((x) => x.day < 5) });
      expect(s.env.target.strength).toBeUndefined();
      expect(s.env.target.plyo).toBeUndefined();
      expect(draftWeek(s).issues).toEqual([]);
    }
  }, 30000);
  it('800m 專項期練耐受，比賽期改練乳酸生成', () => {
    const types = (phase) => draftWeek(setup({ profile: 'm800', phase })).plan.flatMap((p) => p || []).map((o) => o.type);
    expect(types('SPP')).toContain('lactate_tolerance');
    expect(types('COMP')).toContain('lactate_production');
  });
});
