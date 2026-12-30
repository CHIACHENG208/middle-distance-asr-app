// periodization*.test.js 共用的準備工作。檔名沒有 .test，Vitest 不會把它當測試檔。
import { describe, expect, it } from 'vitest';
import { mergeBuiltinWorkouts } from '../../../../features/workouts/builtinWorkouts';
import { LIMITS, PHASES, PROFILE_IDS } from '../periodRules';
import { DEFAULT_SLOTS } from '../periodSettings';
import { draftWeek, hoursOfStart, weekTarget } from '../weekPlanner';
import { libraryItems } from '../suggestions';
import { fracOf } from '../periodContext';

export const timed = (slots) => slots.map((s) => ({ ...s, at: hoursOfStart(s.day, s.start) })).sort((a, b) => a.at - b.at);
export function setup({ profile = 's100', phase = 'GPP', weekInPhase = 2, weeksToMeet = null, slots = DEFAULT_SLOTS, history = { fixed: [], recent: new Set() }, raceAt = null, keyCap = 4 } = {}) {
  const list = timed(slots);
  const t = weekTarget({ profile, phase, weekInPhase, weeksToMeet, slots: list, history });
  return { slots: list, env: { profile, phase, weekInPhase, target: t.target, light: t.light, wave: t.wave, frac: fracOf(weekInPhase, { light: t.light }), keyCap, fixed: history.fixed || [], recent: history.recent, raceAt, fill: t.wave < 0.6 ? 0.3 : 1 } };
}

export const workouts = mergeBuiltinWorkouts([]);
export const full = (over = {}, basic = false) => {
  const s = setup(over);
  s.env.basic = basic;
  s.env.library = libraryItems(workouts, { profile: s.env.profile, phase: s.env.phase, basic });
  return s;
};

// 固定種子的亂數：每次呼叫 makeRnd() 都從頭開始，抽到的數字固定
export const makeRnd = () => {
  let seed = 7;
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
};

// 隨機排課的 400 組案例。原本和「隨意調整後合計仍是 100」共用一串亂數，那一項先抽掉 500 × 9 個；
// 這裡照樣跳過，案例才會和拆檔前一模一樣。
const DRAWS_BEFORE = 500 * 9;
export const randomWeekCases = () => {
  const rnd = makeRnd();
  for (let i = 0; i < DRAWS_BEFORE; i += 1) rnd();
  const cases = [];
  for (let n = 0; n < 400; n += 1) {
    const slots = DEFAULT_SLOTS.filter(() => rnd() > 0.3).map((s) => ({ ...s, lenMin: [45, 60, 90, 120][Math.floor(rnd() * 4)] }));
    if (!slots.length) { cases.push(null); continue; } // 一個時段都沒抽到就略過這組
    const keyCap = 2 + Math.floor(rnd() * 3);
    cases.push({ profile: PROFILE_IDS[n % PROFILE_IDS.length], phase: PHASES[n % 3].id, weekInPhase: 1 + Math.floor(rnd() * 8), slots, keyCap });
  }
  return cases;
};

// 400 組很慢，分給 periodizationRandomWeeks1～12.test.js 平行跑。改份數時，檔案數要跟著改。
export const RANDOM_WEEK_SHARDS = 12;
export const shardOf = (n) => (n % RANDOM_WEEK_SHARDS) + 1;
export function testRandomWeeks(shard) {
  describe('整週排課', () => {
    it(`隨機項目、階段、時段：沒有間隔衝突，高強度課不超過上限，時間放得下（第 ${shard}／${RANDOM_WEEK_SHARDS} 份）`, () => {
      randomWeekCases().forEach((opts, n) => {
        if (!opts || shardOf(n) !== shard) return;
        const s = setup(opts);
        const r = draftWeek(s);
        expect(r.issues).toEqual([]);
        expect(r.key).toBeLessThanOrEqual(opts.keyCap);
        expect(r.days).toBeLessThanOrEqual(6);
        r.plan.forEach((items, i) => {
          const min = (items || []).reduce((a, o) => a + o.minutes, 0);
          expect(min).toBeLessThanOrEqual(s.slots[i].lenMin - LIMITS.warmupMin - LIMITS.cooldownMin);
        });
      });
    }, 120000);
  });
}
