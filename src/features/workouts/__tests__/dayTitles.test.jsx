import { describe, expect, it } from 'vitest';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import { countedBlocks, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { dayTitle, sessionTitle } from '../dayTitles';
import { plainIntensity } from '../components/V2BlockCardList';

const wk = new Map([['a', { id: 'a', name: '6×1000m 閾值' }], ['b', { id: 'b', name: '慢跑 2400m' }]]);
const blk = (id, category) => ({ mode: 'workout', workoutId: id, category });

describe('一句話說明一堂課', () => {
  it('只寫主要內容；只有熱身時才寫熱身；空的也有字', () => {
    expect(sessionTitle({ blocks: [blk('b', 'warmup'), blk('a', 'main'), { mode: 'custom', category: 'strength', customTitle: '核心 20 分' }] }, wk)).toBe('6×1000m 閾值＋核心 20 分');
    expect(sessionTitle({ blocks: [blk('b', 'warmup')] }, wk)).toBe('慢跑 2400m');
    expect(sessionTitle({ blocks: [] }, wk)).toBe('還沒填內容');
  });
  it('一天兩堂標上時段，沒課是空字串', () => {
    expect(dayTitle({ sessions: [{ periodLabel: '早上', blocks: [blk('b', 'main')] }, { periodLabel: '下午', blocks: [blk('a', 'main')] }] }, wk)).toBe('早上 慢跑 2400m；下午 6×1000m 閾值');
    expect(dayTitle(null, wk)).toBe('');
  });
});

describe('課表時間估計', () => {
  it('J 系列「○○版」是二選一，只算第一種', () => {
    const plan = { id: 'j05', blocks: [{ title: '跳遠版' }, { title: '三級跳版' }, { title: '收操' }] };
    expect(countedBlocks(plan).map((b) => b.title)).toEqual(['跳遠版', '收操']);
    expect(countedBlocks({ ...plan, id: 'custom-1' })).toHaveLength(3);
  });
  it('每一份預設課表都在 3 小時內', () => {
    const long = ALL_DEFAULT_WORKOUTS.map((w) => [w.name, summarizeWorkoutPlan(normalizeWorkoutToV2(w)).estMinutes]).filter(([, m]) => !(m >= 0 && m <= 180));
    expect(long).toEqual([]);
  });
});

describe('強度寫成看得懂的話', () => {
  it('MSS 寫成最快速度，PB 寫成最佳成績', () => {
    expect(plainIntensity({ mode: 'MSS', lowPct: 90, highPct: 98 })).toBe('最快速度的 90–98%');
    expect(plainIntensity({ mode: 'MAS', lowPct: 100, highPct: 100 })).toBe('有氧速度的 100%');
  });
});
