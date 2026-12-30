import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { isMixedLine, pictureIdsOf } from '../movePictures';
import { POSES, heightOf, skeletonOf } from '../poseVisual';
import { mergeBuiltinWorkouts } from '../../../domain/workouts/builtinWorkouts';
import { normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { ALL_DEFAULT_WORKOUTS } from '../../../data/defaultWorkouts';
import V2BlockCardList from '../components/V2BlockCardList';

const all = mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS);
const byCode = (code) => all.find((w) => w.code === code);
const pictures = (code) => (renderToStaticMarkup(<V2BlockCardList workout={byCode(code)} athlete={null} />).match(/aria-label="(場地圖|腳步圖|動作圖|助跑圖|三級跳助跑圖|跳高助跑俯視圖)/g) || []).length;

describe('動作要配哪些圖', () => {
  it('舊課表一行寫好幾個動作，照出現順序找出認得的', () => {
    const line = { name: '走欄：5×8h ｜ 穿欄：5×8h（進階 7/28 加側欄、單腳側欄腳不放下來）' };
    expect(pictureIdsOf(line)).toEqual(['hurdle-walk', 'hurdle-under', 'hurdle-side']);
    expect(isMixedLine(line)).toBe(true);
  });

  it('只有一個動作的直接顯示，不用點開', () => {
    const line = { name: '圓盤跑：30m 慢節奏支撐 ＋ 30m 快節奏加速跑 × 6 趟' };
    expect([pictureIdsOf(line), isMixedLine(line)]).toEqual([['disc-run'], false]);
  });

  it('名稱像但不是同一個動作的不配圖；看不懂的不猜', () => {
    expect(pictureIdsOf({ name: '踮腳跨步走：3×30m' })).toEqual([]);
    expect(pictureIdsOf({ name: '跪姿提髖跳' })).toEqual(['kneel-jump']);
    expect(pictureIdsOf({ name: '半蹲滾動支撐' })).toEqual([]);
    expect(pictureIdsOf({ name: '深蹲', exerciseId: 'custom-1' })).toEqual([]);
  });

  it('原本沒圖的 10 份跳躍課表都有圖了', () => {
    for (const code of ['J11', 'J12', 'J12-1', 'J13', 'J13-1', 'J15', 'J16', 'L02', 'H12', 'FD01']) expect(pictures(code), code).toBeGreaterThan(0);
  });

  it('重訓、核心、補強 23 份都有圖；熱身和收操不放圖', () => {
    const codes = ['J01', 'J02', 'J03', 'J04', 'J06', 'J07', 'J08', 'J09', 'J10', 'J01-1', 'J02-1', 'J03-1', 'J04-1', 'J06-1', 'J07-1', 'J08-1', 'J10-1', 'P01', 'P02', 'B01', 'B02', 'B03', 'B04'];
    for (const code of codes) expect(pictures(code), code).toBeGreaterThan(0);
    for (const code of ['U01', 'U02', 'U03', 'U04', 'U05', 'U06']) expect(pictures(code), code).toBe(0);
  });

  it('重訓名稱接近的動作各配各的圖', () => {
    const of = (name) => pictureIdsOf({ name });
    expect(of('Kbox 分腿 1/4 蹲')).toEqual(['kbox-split']);
    expect(of('分腿蹲推舉')).toEqual(['split-push-press']);
    expect(of('分腿借力推舉')).toEqual(['split-push-press']);
    expect(of('頸後借力推舉')).toEqual(['back-push-press']);
    expect(of('等長 Kbox 硬舉：5 秒 × 3 次 × 3 組')).toEqual(['iso-kbox']);
    expect(of('羅馬尼亞硬舉 (RDL)')).toEqual(['rdl']);
    expect(of('單腳單手臥推')).toEqual(['single-bench']);
    expect(of('Hang Power Clean')).toEqual(['hang-clean']);
    expect(of('分腿蹲／分腿蹲跳')).toEqual(['split-squat', 'split-jump']);
    for (const name of ['藥球屈髖 BOSU 側拋', '羅馬尼亞分腿蹲腳踝藥球', '藥球背肌前丟', '腹背肌等長維持']) expect(of(name), name).toEqual([]);
  });

  it('J02 腹背肌等長維持照原文顯示，不補預設的 5 下', () => {
    const html = renderToStaticMarkup(<V2BlockCardList workout={byCode('J02')} athlete={null} />);
    expect(html).toContain('腹背肌等長維持：3×Hold 1min');
    expect(html.split('3×Hold 1min')[1].slice(0, 200)).not.toMatch(/3×5/);
  });

  it('姿勢圖：每個姿勢最低點都在地面上，也不會超出圖框', () => {
    for (const [id, pose] of Object.entries(POSES)) {
      const wide = pose.frames.some((f) => f.wide);
      for (const f of pose.frames) {
        const pts = Object.values(skeletonOf(f)).flat();
        expect(Math.max(...pts.map((p) => p[1])), id).toBeCloseTo(-(f.on || 0) - (f.up || 0), 5);
        expect(Math.max(...pts.map((p) => Math.abs(p[0]))), id).toBeLessThanOrEqual(wide ? 68 : 56);
      }
      expect(heightOf(pose), id).toBeLessThan(130);
    }
  });

  it('舊課表的三級跳、跳高段落不再標成跳遠', () => {
    expect(normalizeWorkoutToV2(byCode('J16')).blocks.map((b) => b.discipline)).toEqual(['hurdle', 'longJump', 'tripleJump', 'highJump']);
    expect(normalizeWorkoutToV2(byCode('J13')).blocks.every((b) => b.discipline === 'hurdle')).toBe(true);
  });
});
