import { describe, expect, it } from 'vitest';
import { sheetLabels, whoLabel } from '../sheetLabel';

const groups = [{ id: 'distance', name: '中長跑組' }, { id: 'sprint', name: '短跑組' }];
const make = (prefix, n, groupId, mainEvent) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix}${i}`, groupId, mainEvent }));
const week = '2026-12-14';
const assign = (sheetId, list) => list.map((a) => ({ athleteId: a.id, sheetId, weekStart: week }));

describe('課表分頁名稱', () => {
  it('人少寫名字，人多寫組別，混組兩個都寫', () => {
    const d = make('長', 5, 'distance', '1500m');
    const s = make('短', 5, 'sprint', '100m');
    expect(whoLabel(d.slice(0, 2), groups)).toBe('長0、長1');
    expect(whoLabel(d, groups)).toBe('中長跑組');
    expect(whoLabel([...d, ...s], groups)).toBe('中長跑組、短跑組');
  });
  it('同組兩份分得出來；沒有人的用課表名稱', () => {
    const a = make('甲', 4, 'sprint', '100m');
    const b = make('乙', 4, 'sprint', '400m');
    const c = make('丙', 4, 'distance', '1500m');
    const e = make('丁', 4, 'distance', '1500m');
    const sheets = ['a', 'b', 'c', 'e', 'x'].map((id) => ({ id, title: `課表${id}` }));
    const map = sheetLabels(sheets, [...assign('a', a), ...assign('b', b), ...assign('c', c), ...assign('e', e)], [...a, ...b, ...c, ...e], groups, week);
    expect([...map.values()]).toEqual(['短跑組 100m', '短跑組 400m', '中長跑組 1500m・課表c', '中長跑組 1500m・課表e', '課表x']);
  });
});
