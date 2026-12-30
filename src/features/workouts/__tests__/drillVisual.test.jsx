import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DRILL_VISUAL_IDS, drillVisualOf } from '../drillVisual';
import { eventWorkouts } from '../../../domain/workouts/builtinWorkouts';
import { EXERCISE_MAP, toItem } from '../../../data/exerciseLibrary';
import V2BlockCardList from '../components/V2BlockCardList';

const item = (id) => toItem(EXERCISE_MAP.get(id));
const count = (html, re) => (html.match(re) || []).length;

describe('跨欄、小欄架的場地圖', () => {
  it('每個 id 都在動作庫裡，也都畫得出來', () => {
    for (const id of DRILL_VISUAL_IDS) {
      expect(EXERCISE_MAP.has(id), id).toBe(true);
      expect(drillVisualOf(item(id)).title, id).toBeTruthy();
    }
  });

  it('到第 1 欄 8 步、欄間 3 步，每一欄都用同一隻腳起跨', () => {
    const v = drillVisualOf(item('hurdle-three'), null, { sex: 'male' });
    expect(v.hurdles.map((h) => h.toFixed(2))).toEqual(['13.72', '22.86', '32.00']);
    const before = (h, from) => v.feet.filter((f) => f.x < h && f.x > from && !f.landing);
    expect([before(v.hurdles[0], 0).length, before(v.hurdles[1], v.hurdles[0]).length]).toEqual([8, 3]);
    for (const h of v.hurdles) expect(v.feet.filter((f) => f.x < h).at(-1).f).toBe('T');
  });

  it('距離照性別；不知道性別就兩種都寫', () => {
    const notes = (sex) => drillVisualOf(item('hurdle-five'), null, sex ? { sex } : null).notes;
    expect(notes('female')).toEqual(['100m 欄：起點到第 1 欄 13.00m，欄距 8.00–8.20m']);
    expect(notes('male')).toEqual(['110m 欄：起點到第 1 欄 13.72m，欄距 8.64–8.84m']);
    expect(notes()).toHaveLength(2);
  });

  it('400m 跨欄的第 1 欄是 45m，不套 100m 欄的 8 步', () => {
    const block = { items: [item('hurdle-start'), item('hurdle-400')] };
    const v = drillVisualOf(block.items[0], block, { sex: 'female' });
    expect([v.hurdles, v.feet, v.title]).toEqual([[45], [], '起點到第 1 欄 45m']);
  });

  it('舊課表沒有 id 時看名稱；其他動作不畫', () => {
    expect(drillVisualOf({ name: '走欄' }).kind).toBe('over');
    expect(drillVisualOf({ name: '走欄：5×8h' })).toBeNull();
    expect(drillVisualOf(item('lj-full'))).toBeNull();
  });

  it('跨欄和 Wicket 課表，每個動作都有圖；接力不放圖', () => {
    const html = (w) => renderToStaticMarkup(<V2BlockCardList workout={w} athlete={null} />);
    const all = eventWorkouts().filter((w) => /^(FU0|FJ01)/i.test(w.code));
    expect(all).toHaveLength(7);
    for (const w of all) expect(count(html(w), /aria-label="(場地圖|腳步圖)/g), w.code).toBe(w.blocks.flatMap((b) => b.items).length);
    for (const w of eventWorkouts().filter((x) => /^FR0/i.test(x.code))) expect(html(w)).not.toContain('<svg viewBox="0 0 340');
  });
});
