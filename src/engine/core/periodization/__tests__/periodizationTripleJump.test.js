import { describe, expect, it } from 'vitest';
import { PHASES } from '../periodRules';
import { draftWeek } from '../weekPlanner';
import { optionsFor } from '../sessionFactory';
import { libraryItems } from '../suggestions';
import { full, workouts } from './periodizationHelpers';

// 這一項約 9 秒，自成一檔才能和別的檔平行跑
describe('排課建議', () => {
  it('三級跳選手排三級跳技術課，跳遠、跳高選手不會排到三級跳', () => {
    const idsOf = (items) => items.flatMap((o) => (o.blocks || []).flatMap((b) => (b.items || []).map((it) => it.exerciseId || '')));
    const libraryIds = (profile, phase) => libraryItems(workouts, { profile, phase }).flat().map((o) => o.workoutId);
    for (const { id: phase } of PHASES) {
      for (let weekInPhase = 1; weekInPhase <= 4; weekInPhase += 1) {
        const week = (profile) => {
          const s = full({ profile, phase, weekInPhase });
          const { plan, issues } = draftWeek(s);
          expect(issues, `${profile} ${phase} ${weekInPhase}`).toEqual([]);
          return idsOf(plan.flatMap((p) => p || []));
        };
        const triple = week('triple');
        expect(triple.some((id) => id.startsWith('tj-')), `${phase} ${weekInPhase}`).toBe(true);
        expect(triple.some((id) => /^[lh]j-/.test(id))).toBe(false);
        for (const other of ['horizontal', 'vertical']) expect(week(other).some((id) => id.startsWith('tj-'))).toBe(false);
      }
      for (const o of optionsFor('tech', { profile: 'triple', phase, maxMin: 40 })) expect(o.minutes).toBeLessThanOrEqual(40);
      for (const other of ['horizontal', 'vertical']) expect(libraryIds(other, phase).some((id) => /t0\d$/.test(id))).toBe(false);
    }
    expect(PHASES.some(({ id }) => libraryIds('triple', id).some((w) => /t0\d$/.test(w)))).toBe(true);
    expect(PHASES.flatMap(({ id }) => libraryIds('triple', id)).some((w) => /-?l0\d$/.test(w))).toBe(false);
  });
});
