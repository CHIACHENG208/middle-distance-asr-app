import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SessionTargetFields } from '../../../components/weekly/WeeklyRunFields';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { eventWorkouts } from '../../../domain/workouts/builtinWorkouts';
import V2BlockCardList, { effortTextOf } from '../components/V2BlockCardList';
import { formatV2WorkoutForLine, resolveRunTargets } from '../../../domain/workouts/workoutFormatter';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';

const W = (id) => [...ALL_DEFAULT_WORKOUTS, ...eventWorkouts()].find((w) => w.id === id);
const ath = (over = {}) => ({ id: 'a', name: '測試', groupId: 'distance', mainEvent: '1500m', ...over });
const tested = { masMethod: '3000m', masValue: 660 };
const run = (over) => ({ id: 'c', name: '自訂', schemaVersion: 2, blocks: [{ id: 'b', type: 'run', title: '主課', runMode: 'standard', sets: 1, reps: 3, unit: 'dist', repRestSec: 120, setRestSec: 0, ...over }] });
const html = (w, a) => renderToStaticMarkup(<V2BlockCardList workout={w} athlete={a} />);
const rxOf = (w, a) => resolveRunTargets(normalizeWorkoutToV2(w).blocks.find((b) => b.type === 'run'), a)[0].rx;

describe('沒有成績時不能寫錯強度', () => {
  it('速度儲備課沒有 Flying 30m：不寫「1–3 成力」', () => {
    for (const id of ['w02', 'w03']) {
      const text = html(W(id), ath(tested));
      expect(text).not.toMatch(/約 \d.{0,4}成力/);
      expect(text).toContain('比有氧速度快');
      expect(text).toContain('還沒有Flying 30m成績');
    }
  });
  it('沒做有氧測驗：有說明怎麼跑，也說缺什麼', () => {
    const text = html(W('w04'), ath());
    expect(text).toContain('很喘，每趟一樣快');
    expect(text).toContain('還沒有有氧測驗成績');
    expect(text).not.toContain('全力跑');
  });
  it('有目標成績或 Flying 30m 就算得出秒數，不必先有有氧測驗', () => {
    const rp = rxOf(run({ distanceM: 400, intensityMode: 'RP800', lowPct: 100, highPct: 100 }), ath({ target800Sec: 140 }));
    expect(rp.isPendingBaseline).toBeFalsy();
    expect(rp.repTarget).toBe('1:10.0');
    const mss = rxOf(run({ distanceM: 40, intensityMode: 'MSS', lowPct: 100, highPct: 100 }), ath({ mssMethod: '30m_fly', mssValue: 4 }));
    expect(mss.repTarget).toBe('5.3s');
  });
  it('百分比是對比賽配速或有氧速度時，不換成幾成力', () => {
    expect(effortTextOf({ mode: 'RP800', lowPct: 100, highPct: 100 })).toBe('照比賽配速的感覺跑');
    expect(effortTextOf({ mode: 'MAS', lowPct: 65, highPct: 72 })).toBe('輕鬆跑，還能聊天');
    expect(effortTextOf({ mode: 'MAS', lowPct: 84, highPct: 87 })).toBe('有點喘，只能講短句');
    expect(effortTextOf({ mode: 'MAS', lowPct: 86, highPct: 91 })).toBe('有點喘，只能講短句');
    expect(effortTextOf({ mode: 'PB_400m', lowPct: 98, highPct: 102 })).toBe('照比賽配速的感覺跑');
    expect(effortTextOf({ mode: 'MSS', lowPct: 95, highPct: 98 })).toBe('95–98% 力跑');
  });
});

describe('短跑和上坡照課表寫', () => {
  const sprinter = ath({ groupId: 'sprint', mainEvent: '100m', personalBests: [{ event: '100m', mark: '12.40' }] });
  it('90–95% 不寫成全力跑', () => {
    const t = (lowPct, highPct) => rxOf(run({ distanceM: 30, intensityMode: 'PB_100m', lowPct, highPct }), sprinter).repTarget;
    expect(t(90, 95)).toBe('90–95% 力跑');
    expect(t(95, 95)).toBe('95% 力跑');
    expect(t(95, 98)).toBe('95–98% 力跑');
    expect(t(98, 100)).toBe('全力跑');
  });
  it('上坡寫課表自己的秒數，沒有測驗成績也看得到，也不附平地配速', () => {
    const line = formatV2WorkoutForLine(normalizeWorkoutToV2(W('s02')), ath({ ...tested, mssMethod: '30m_fly', mssValue: 4 }));
    expect(line).toContain('上坡 5 秒用力衝');
    expect(line).not.toMatch(/8–10 秒|400m/);
    expect(html(W('s02'), ath())).toContain('上坡 5 秒用力衝');
    expect(html(W('w10'), ath(tested))).toContain('上坡 10 秒用力衝');
  });
});

describe('週課表的預定趟數', () => {
  const field = (plannedReps) => renderToStaticMarkup(<SessionTargetFields blk={{ plannedReps }} base={{ plannedReps: 7, plannedUnit: '趟', expectedRpe: 5 }} onChange={() => {}} />);
  it('和課表不同時提醒教練', () => {
    expect(field(3)).toContain('學生看到的課表是 7 趟');
    expect(field(7)).not.toContain('學生看到的課表');
    expect(field(null)).not.toContain('學生看到的課表');
  });
});
