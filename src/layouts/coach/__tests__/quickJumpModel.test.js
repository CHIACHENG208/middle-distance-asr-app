import { describe, it, expect } from 'vitest';
import { buildQuickJumpResults } from '../quickJumpModel';

const groups = [{ id: 'sprint', short_name: '短跑' }, { id: 'distance', short_name: '中長跑' }];
const athletes = [
  { id: '1', name: '王小明', classSeat: '80101', groupId: 'sprint', mainEvent: '100m', grade: '國二' },
  { id: '2', name: '林小華', classSeat: '90205', groupId: 'distance', mainEvent: '1500m', grade: '國三' },
];

describe('quickJumpModel', () => {
  it('可依座號與組別搜尋選手，並搜尋頁面關鍵字', () => {
    expect(buildQuickJumpResults({ query: '80101', athletes, trainingGroups: groups })[0].id).toBe('1');
    expect(buildQuickJumpResults({ query: '欄架', athletes, trainingGroups: groups }).some((r) => r.to === '/coach/technical')).toBe(true);
  });
});
