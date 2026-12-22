import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { runVisualOf, shortSize } from '../runVisual';
import V2BlockCardList from '../components/V2BlockCardList';

const run = (over) => ({ id: 'r', type: 'run', title: '跑', runMode: 'standard', unit: 'dist', distanceM: 400, sets: 1, reps: 6, repRestSec: 90, setRestSec: 180, intensityMode: 'MAS', lowPct: 100, highPct: 105, ...over });
const step = (distanceM, over = {}) => ({ unit: 'dist', distanceM, reps: 1, mode: 'MAS', lowPct: 100, highPct: 100, restSec: 90, kind: 'fast', ...over });
const compound = (steps, over) => run({ runMode: 'compound', steps, ...over });
const html = (block, athlete) => renderToStaticMarkup(<V2BlockCardList workout={{ id: 'w', schemaVersion: 2, blocks: [block] }} athlete={athlete} />);
const barCount = (text) => (text.match(/data-bar=/g) || []).length;

describe('跑步小圖', () => {
  it('間歇一趟一塊；最後一趟後面不畫休息', () => {
    const v = runVisualOf(run());
    expect(v.kind).toBe('bars');
    expect(v.rows).toHaveLength(1);
    expect(v.rows[0].map((b) => b.restWeight > 0)).toEqual([true, true, true, true, true, false]);
    expect(barCount(html(run()))).toBe(6);
  });

  it('金字塔看得出長短，配速越快越高，浮動慢跑比較矮而且是輕鬆色', () => {
    const [row] = runVisualOf(compound([step(200, { lowPct: 110, highPct: 110 }), step(600), step(200, { kind: 'float', lowPct: 65, highPct: 65 })])).rows;
    expect(row[1].weight).toBeGreaterThan(row[0].weight);
    expect(row[0].height).toBeGreaterThan(row[1].height);
    expect(row[2].height).toBeLessThan(row[1].height);
    expect(row[2].level).toBe('easy');
  });

  it('趟數多時換列：每組一列、單組十趟一列、太多組只畫一組', () => {
    const hiit = runVisualOf(run({ runMode: 'hiit', unit: 'time', durationSec: 20, reps: 8, sets: 2, repRestSec: 10, lowPct: 115, highPct: 125 }));
    expect(hiit.perSet).toBe(true);
    expect(hiit.rows.map((r) => r.length)).toEqual([8, 8]);
    expect(runVisualOf(run({ reps: 20 })).rows.map((r) => r.length)).toEqual([10, 10]);
    const many = runVisualOf(run({ reps: 5, sets: 6 }));
    expect([many.rows.length, many.repeat]).toEqual([1, 6]);
    expect(runVisualOf(run({ reps: 45 })).hidden).toBe(5);
  });

  it('長跑畫路線條並用講話表示強度', () => {
    const easy = runVisualOf(run({ unit: 'time', durationSec: 1800, reps: 1, lowPct: 65, highPct: 72 }));
    expect([easy.kind, easy.talk]).toEqual(['route', 'easy']);
    const mixed = runVisualOf(compound([step(1000, { lowPct: 65, highPct: 65, restSec: 0 }), step(3000, { lowPct: 83, highPct: 85, restSec: 0 })]));
    expect(mixed.parts.map((p) => p.level)).toEqual(['easy', 'steady']);
    expect(mixed.talk).toBe('steady');
    expect(runVisualOf(run({ distanceM: 1000 })).talk).toBe('hard');
  });

  it('短衝刺畫速度曲線；飛躍跑的距離標在全速段', () => {
    const sprint = run({ distanceM: 30, reps: 4, intensityMode: 'PB_100m', lowPct: 98, highPct: 100 });
    expect(runVisualOf(sprint)).toMatchObject({ kind: 'speed', reps: 4, talk: null });
    expect(html(sprint)).toContain('起跑加速 30m');
    expect(html({ ...sprint, distanceM: 20, fly: true, intensityMode: 'MSS' })).toContain('全速 20m');
  });

  it('不畫：只有文字的複合課、In-and-Out、標誌物、短的單趟', () => {
    expect(runVisualOf(run({ runMode: 'compound', steps: [], compoundText: '變速跑' }))).toBeNull();
    expect(runVisualOf(run({ runMode: 'inout', zones: [] }))).toBeNull();
    expect(runVisualOf(run({ markerSetup: { enabled: true } }))).toBeNull();
    expect(runVisualOf(run({ distanceM: 200, reps: 1 }))).toBeNull();
  });

  it('缺主項成績判讀不了時仍畫得出趟數', () => {
    expect(barCount(html(run({ intensityMode: 'PB_MAIN' })))).toBe(6);
  });

  it('短跑節奏跑不標成快；每趟一樣快就不寫越高越快', () => {
    const tempo = run({ distanceM: 100, reps: 10, intensityMode: 'PB_200m', lowPct: 62, highPct: 68 });
    expect(runVisualOf(tempo).rows[0][0].level).toBe('steady');
    expect(html(tempo)).not.toContain('越高越快');
    expect(html(compound([step(200, { lowPct: 115, highPct: 115 }), step(600)]))).toContain('越高越快');
  });

  it('時間標籤', () => {
    expect([20, 60, 90, 240].map((durationSec) => shortSize({ unit: 'time', durationSec }))).toEqual(['20秒', '1分', '1:30', '4分']);
  });
});
