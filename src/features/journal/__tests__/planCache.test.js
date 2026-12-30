import { describe, expect, it } from 'vitest';
import { makeSessionSlot, makeTrainingBlock } from '../../../data/defaultWeeklyPlan';
import { buildDay, buildJournalContext } from '../journalModel';

const WEEK = '2026-12-21';
const A = { id: 'a', name: '測試甲', groupId: 'distance', mainEvent: '1500m' };
const workouts = [{ id: 'w1', name: '內建課', phases: [], groupIds: ['distance'] }];
const slot = (block) => makeSessionSlot({ id: 's', blocks: [makeTrainingBlock({ id: 'b', category: 'main', ...block })] });
const payloadOf = (block) => ({ days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((dayKey) => ({ dayKey, sessions: [slot(block)] })) });
const custom = (customTitle) => payloadOf({ mode: 'custom', customTitle });
const planName = (payload, list = workouts) => buildDay(buildJournalContext({
  sheets: [{ id: 'same-id', payload }], assignments: [{ weekStart: WEEK, athleteId: 'a', sheetId: 'same-id' }], workouts: list, today: '2026-12-28',
}), A, WEEK).plan.titles[0].name;

describe('日誌沿用算好的課表', () => {
  it('同一份課表改了內容，日誌要跟著改，不能拿到舊的', () => {
    expect(planName(custom('舊的課'))).toContain('舊的課');
    expect(planName(custom('新的課'))).toContain('新的課');
  });
  it('課表庫改了名稱，日誌也跟著改', () => {
    const payload = payloadOf({ mode: 'workout', workoutId: 'w1' });
    expect(planName(payload)).toContain('內建課');
    expect(planName(payload, [{ ...workouts[0], name: '改過名的課' }])).toContain('改過名的課');
  });
  it('沒有改就沿用同一份結果', () => {
    const payload = custom('一樣的課');
    expect(planName(payload)).toBe(planName(payload));
  });
});
