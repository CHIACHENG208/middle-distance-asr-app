import { describe, expect, it } from 'vitest';
import { recordsOverview } from '../recordsOverview';

const entry = (athleteId, progressPct, over = {}) => ({ athleteId, athleteName: athleteId, record: { formattedMark: '1' }, qualifying: { hasStandard: true, qualified: progressPct === 100, progressPct, shortBadge: '' }, ...over });
const board = {
  recordedEvents: 2, totalEvents: 4, qualifiedEntries: 1,
  sections: [
    { event: '100m', category: 'track', standard: { mark: '11.58' }, entries: [entry('a', 100), entry('b', 97), entry('c', 99, { record: { isWindLegal: false } })] },
    { event: '100mH', category: 'hurdles', entries: [] },
    { event: '跳高', category: 'jumps', entries: [entry('d', 98.5), entry('e', 0)] },
    { event: '4x100m接力', category: 'relay', entries: [] },
  ],
};

describe('成績頁最上面', () => {
  it('差最少的排前面；達標、超風、沒成績的不列', () => {
    expect(recordsOverview(board).near.map((e) => [e.athleteId, e.event, e.standard])).toEqual([['d', '跳高', ''], ['b', '100m', '11.58']]);
  });
  it('跨欄算在徑賽；沒有的類別不列', () => {
    expect(recordsOverview(board).kinds).toEqual([{ name: '徑賽', total: 2, done: 1 }, { name: '跳部', total: 1, done: 1 }, { name: '接力', total: 1, done: 0 }]);
  });
});
