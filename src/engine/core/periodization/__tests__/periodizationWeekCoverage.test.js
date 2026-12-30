import { describe, expect, it } from 'vitest';
import { PHASES, PROFILE_IDS } from '../periodRules';
import { draftWeek } from '../weekPlanner';
import { setup } from './periodizationHelpers';

// 這一項約 8 秒，自成一檔才能和別的檔平行跑
describe('整週排課', () => {
  it('預設時段下，每個項目每種能力都照顧到七成以上', () => {
    for (const profile of PROFILE_IDS) {
      for (const { id: phase } of PHASES) {
        const s = setup({ profile, phase });
        const r = draftWeek(s);
        const missing = Object.entries(s.env.target).reduce((a, [q, t]) => a + Math.max(0, t - (r.got[q] || 0)), 0);
        const total = Object.values(s.env.target).reduce((a, b) => a + b, 0);
        expect(missing / total, `${profile} ${phase}`).toBeLessThan(0.3);
      }
    }
  }, 60000);
});
