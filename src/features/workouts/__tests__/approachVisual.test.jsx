import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { approachVisualOf, eventOfItem, parseApproachSteps } from '../../../domain/workouts/approachVisual';
import { EXERCISES, toItem } from '../../../data/exerciseLibrary';
import V2BlockCardList from '../components/V2BlockCardList';

const item = (id) => toItem(EXERCISES.find((e) => e.id === id));
const hj = { type: 'tech', discipline: 'highJump', autoInjectTechMarks: true };
const lj = { ...hj, discipline: 'longJump' };
const athlete = (techMarks, takeoffFoot) => ({ id: 'a', specialtyMetrics: { techMarks, takeoffFoot } });
const PRESET = { method: 'preset', steps: 11, straightSteps: 6, curveSteps: 5, takeoffFoot: 'left', out: 3, curveBack: 4, back: 14 };

describe('跳高、跳遠助跑小圖', () => {
  it('讀步數：單一、範圍、全程；空白和 1–5 節奏不畫', () => {
    expect(parseApproachSteps('5')).toMatchObject({ count: 5, label: '5 步' });
    expect(parseApproachSteps('6–8')).toMatchObject({ count: 6, label: '6–8 步' });
    expect(parseApproachSteps('全程').full).toBe(true);
    for (const v of ['', undefined, '1–5', '很多']) expect(parseApproachSteps(v)).toBeNull();
  });

  it('跳高短助跑只畫弧線，最後一步是起跳腳', () => {
    const v = approachVisualOf(item('hj-pop'), hj, athlete(null, 'right'));
    expect([v.kind, v.points.length, v.split]).toEqual(['curve', 5, '只跑弧線']);
    expect(v.feet.join('')).toBe('RLRLR');
    expect(v.notes).toEqual([]);
  });

  it('全助跑用選手存的步數和距離；沒存就不寫數字', () => {
    const v = approachVisualOf(item('hj-full'), hj, athlete({ highJump: PRESET }));
    expect([v.points.length, v.label]).toEqual([11, '全程 11 步']);
    expect(v.notes).toEqual([`起跑離立柱 ${Math.hypot(3, 14).toFixed(2)}m`, '入彎離立柱 5.00m']);
    const none = approachVisualOf(item('hj-full'), hj, athlete(null));
    expect([none.missing, none.notes, none.split, none.feet.at(-1)]).toEqual([true, [], '', 'T']);
  });

  it('弧線步數照選手存的；高度對照表沒有弧線步數就不寫', () => {
    const v = approachVisualOf(item('hj-full'), hj, athlete({ highJump: { ...PRESET, method: 'footprint', steps: 8, straightSteps: 4, curveSteps: 4 } }));
    expect([v.points.length, v.split]).toEqual([8, '直線 4 步、弧線 4 步']);
    const table = approachVisualOf(item('hj-full'), hj, athlete({ highJump: { steps: 8, radius: 7.5, out: 3.4, back: 12.1 } }));
    expect([table.split, table.notes]).toEqual(['', ['外 3.40m', '後 12.10m']]);
  });

  it('教練關掉「選手看得到自己的步點」就不顯示距離', () => {
    expect(approachVisualOf(item('hj-full'), { ...hj, autoInjectTechMarks: false }, athlete({ highJump: PRESET })).notes).toEqual([]);
  });

  it('直線起跳、摸高不畫弧線；直線轉弧線要畫', () => {
    expect(approachVisualOf(item('hj-straight3'), hj)).toMatchObject({ kind: 'runway', pit: false, count: 3, drawn: null });
    expect(approachVisualOf(item('hj-touch'), hj).kind).toBe('runway');
    expect(approachVisualOf(item('hj-transition'), hj).kind).toBe('curve');
  });

  it('跳遠：存過步點標出記號；沒存不假設全程幾步', () => {
    const v = approachVisualOf(item('lj-full'), lj, athlete({ longJump: { fullDistance: 31.08, markDistanceFromStart: 23.72 } }, 'left'));
    expect([v.count, v.feet.at(-1), v.notes]).toEqual([18, 'L', ['全長 31.08m', '標記 23.72m']]);
    expect(v.markAt).toBeCloseTo(0.763, 2);
    expect(approachVisualOf(item('lj-full'), lj, athlete(null))).toMatchObject({ count: null, missing: true, notes: [] });
  });

  it('混在同一段的動作各看各的項目；跨欄不畫', () => {
    expect(eventOfItem(item('hj-pop'), lj)).toBe('highJump');
    expect(eventOfItem({ name: '三步過欄' }, { discipline: 'hurdle' })).toBeNull();
  });

  it('課表卡片畫得出動作庫裡每個有步數的跳高跳遠動作', () => {
    const items = EXERCISES.filter((e) => ['highjump', 'longjump'].includes(e.pattern)).map((e) => toItem(e));
    const drawn = items.filter((i) => approachVisualOf(i, hj));
    const html = renderToStaticMarkup(<V2BlockCardList workout={{ id: 'w', schemaVersion: 2, blocks: [{ ...hj, id: 'b', title: '技術', items }] }} athlete={athlete({ highJump: PRESET })} />);
    expect(drawn.length).toBeGreaterThan(10);
    expect((html.match(/助跑俯視圖|助跑圖：/g) || []).length).toBe(drawn.length);
  });
});
