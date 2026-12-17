import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import HighJumpPresetPlanner from '../../components/technical/HighJumpPresetPlanner';
import HighJumpTeamMarks from '../../components/technical/HighJumpTeamMarks';
import { HEIGHT_RANGE, estimatedRun, markPolar, presetApproach, presetFormOf, rhythmOf } from '../highJumpPreset';

const NO_FIX = { curveCm: 0, awayCm: 0, alongCm: 0 };
const make = (over) => presetApproach({ steps: 9, heightCm: 165, sex: 'male', fix: NO_FIX, ...over });

describe('9／11 步建議標記', () => {
  it('每種身高、性別、步數都算得出來，落在教練教材的範圍', () => {
    for (const sex of ['male', 'female']) for (let h = HEIGHT_RANGE.min; h <= HEIGHT_RANGE.max; h += 1) {
      const nine = make({ heightCm: h, sex });
      const eleven = make({ heightCm: h, sex, steps: 11 });
      for (const r of [nine, eleven]) {
        expect(r.status).toBe('ok');
        expect(r.contacts).toHaveLength(r.totalSteps);
        expect(r.startX).toBeGreaterThan(2.3);
        expect(r.startX).toBeLessThan(4.9); // 美國教材 8–16 呎
      }
      expect(eleven.startY - nine.startY).toBeGreaterThan(1.5);
      expect(eleven.curveY).toBe(nine.curveY);
    }
    expect(make().startY).toBeCloseTo(12.2, 0);
  });

  it('第 4（6）步正好在入彎點，最後一步在起跳點', () => {
    for (const steps of [9, 11]) {
      const r = make({ steps });
      expect(r.contacts[steps - 6].y).toBeCloseTo(r.curveY, 6);
      expect(r.contacts[steps - 1].x).toBeCloseTo(r.takeoff.x, 6);
      expect(r.contacts[steps - 1].y).toBeCloseTo(r.takeoff.y, 6);
    }
  });

  it('微調方向：超過入彎點只退起跑點；離桿太近全部後退；太靠中間全部往外', () => {
    const base = make();
    const curve = make({ fix: { ...NO_FIX, curveCm: 20 } });
    expect(curve.startY - base.startY).toBeCloseTo(0.2, 6);
    expect(curve.curveY).toBeCloseTo(base.curveY, 6);
    const away = make({ fix: { ...NO_FIX, awayCm: 30 } });
    expect(away.startY - base.startY).toBeCloseTo(0.3, 6);
    expect(away.curveY - base.curveY).toBeCloseTo(0.3, 6);
    const along = make({ fix: { ...NO_FIX, alongCm: -10 } });
    expect(along.startX - base.startX).toBeCloseTo(-0.1, 6);
    expect(away.takeoff).toEqual(base.takeoff);
  });

  it('沒有身高或性別不代填', () => {
    expect(make({ heightCm: '' }).status).toBe('missing');
    expect(make({ sex: '' }).status).toBe('missing');
    expect(make({ heightCm: 16 }).status).toBe('invalid');
    expect(renderToString(<HighJumpPresetPlanner />)).toContain('填身高、選性別');
    expect(renderToString(<HighJumpPresetPlanner athlete={{ id: 'a', name: '測試', sex: 'female', heightCm: 158 }} onSaveTechMark={() => {}} />)).toContain('起跑點離近端立柱');
  });
});

describe('自動算助跑距離和角度', () => {
  it('距離、角度、兩條皮尺指到同一個點', () => {
    const { startX, startY } = make();
    const p = markPolar(startX, startY);
    const rad = (p.angleDeg * Math.PI) / 180;
    expect(p.distance * Math.cos(rad)).toBeCloseTo(startX, 6);
    expect(p.distance * Math.sin(rad)).toBeCloseTo(startY, 6);
    // 兩圓交會回推：近端立柱在 0、遠端在 -4
    const x = (p.farDistance ** 2 - p.distance ** 2 - 16) / 8;
    expect(x).toBeCloseTo(startX, 6);
    expect(p.angleDeg).toBeGreaterThan(70);
    expect(p.angleDeg).toBeLessThan(80);
  });

  it('填直線跑的總長：和估計一樣就不變，比較長就等比例放大；差太多不算', () => {
    const base = make();
    const same = make({ runM: estimatedRun(9, 165) });
    expect(same.startY).toBeCloseTo(base.startY, 6);
    expect(same.measured).toBe(true);
    expect(base.measured).toBe(false);
    const longer = make({ runM: estimatedRun(9, 165) * 1.1 });
    expect(longer.startY).toBeGreaterThan(base.startY);
    expect(longer.curveY).toBeGreaterThan(base.curveY);
    expect(make({ runM: 30 }).status).toBe('invalid');
    expect(make({ runM: 130 }).message).toContain('單位');
  });

  it('檔案身高優先，長高會提醒，微調保留', () => {
    const fix = { curveCm: 20, awayCm: 0, alongCm: 0 };
    const athlete = { id: 'a', name: '甲', sex: 'male', heightCm: 168, mainEvent: '跳高', specialtyMetrics: { techMarks: { highJump: { preset: { steps: 11, heightCm: 163, sex: 'male', fix } } } } };
    const { form, heightChanged } = presetFormOf(athlete);
    expect(form).toMatchObject({ steps: 11, heightCm: 168, fix });
    expect(heightChanged).toBe(163);
    expect(presetFormOf({ ...athlete, heightCm: 163 }).heightChanged).toBeNull();
    expect(presetFormOf(undefined).form).toMatchObject({ steps: 9, heightCm: '', sex: '' });
    expect(renderToString(<HighJumpPresetPlanner athlete={athlete} />)).toContain('標記已經重算');
    const html = renderToString(<HighJumpTeamMarks athletes={[athlete, { id: 'b', name: '乙', mainEvent: '跳高' }, { id: 'c', name: '丙', mainEvent: '100m' }]} />);
    expect(html).toContain('缺身高或性別');
    expect(html).not.toContain('丙');
  });
});

describe('助跑節奏', () => {
  it('越來越快，最後一拍最短；第一步和最後一步都是起跳腳', () => {
    for (const steps of [9, 11]) for (const speed of ['slow', 'normal', 'fast']) {
      const b = rhythmOf(steps, speed);
      const gaps = b.slice(1).map((x, i) => x.at - b[i].at);
      expect(b).toHaveLength(steps);
      gaps.slice(1).forEach((g, i) => expect(g).toBeLessThan(gaps[i]));
      expect(gaps.at(-1) / gaps.at(-2)).toBeCloseTo(0.19 / 0.27, 1);
      expect([b[0].takeoffFoot, b.at(-1).takeoffFoot]).toEqual([true, true]);
      expect(b.filter((x) => x.part === 'curve').map((x) => x.count)).toEqual([1, 2, 3, 4, 5]);
    }
    expect(rhythmOf(8)).toBeNull();
  });
});
