import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  computeMarkerGeometry,
  createDefaultMarkerSetup,
  inferMarkerAutoIntensity,
  nextInOutZoneKind,
  parseInOutPattern,
  summarizeInOutZones,
} from '../../../engine/core/markerAndInOut';
import { runText } from '../../../engine/core/runSteps';
import { analyzeBlock } from '../../../engine/core/sessionInsight';
import { planTissueAdjustments } from '../../../engine/core/tissueRules';
import { blockLine } from '../blockSummary';
import V2BlockCardList from '../components/V2BlockCardList';
import { parseRunText } from '../runTextParser';
import { compileV2WorkoutPayload, restTextOf } from '../../../domain/workouts/workoutAdapter';
import { formatV2WorkoutForLine } from '../../../domain/workouts/workoutFormatter';
import { createEmptyBlock, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';

const sprinter = {
  id: 'ath-sprint-1',
  name: '陳測試',
  groupId: 'sprint',
  sex: 'male',
  mssValue: 9.2,
  personalBests: [{ event: '100m', mark: '11.50' }],
};

describe('小欄架／圓盤標誌物 (markerSetup) 幾何與自動強度判定', () => {
  it('計算每 N 格逐漸加大的欄間距與自動總距離，且預設正向不顯示贅字', () => {
    const setup = createDefaultMarkerSetup({
      equipName: '自訂軟式迷你欄',
      heightCm: 15,
      drillType: 'Wicket Run (1-step)',
      direction: 'forward',
      startDistM: 12,
      count: 7, // 6 格間距
      spacingMode: 'grouped',
      startGap: 1.6,
      stepAdd: 0.1,
      groupSize: 3,
      runOutM: 10,
    });
    const geo = computeMarkerGeometry(setup);
    expect(geo.rawGaps).toEqual([1.6, 1.6, 1.6, 1.7, 1.7, 1.7]);
    // 12 + (4.8 + 5.1) + 10 = 31.9m
    expect(geo.totalDistM).toBe(31.9);
    expect(geo.spacingText).toBe('1.6m×3格 → 1.7m×3格');
    expect(geo.headline).toContain('15cm 自訂軟式迷你欄 × 7｜Wicket Run (1-step)');
    // 預設正向不應出現「正向」字樣
    expect(geo.headline).not.toContain('正向');

    // 改為側向時才顯示方向
    const lateralGeo = computeMarkerGeometry({ ...setup, direction: 'left' });
    expect(lateralGeo.headline).toContain('側向左');
  });

  it('自動判定強度接通 analyzeBlock 與跳部 Hurdle Hops PVL 衝擊量', () => {
    const wicketSetup = createDefaultMarkerSetup({
      heightCm: 15,
      drillType: 'Wicket Run (1-step)',
      startDistM: 15,
      count: 8,
      runOutM: 10,
    });
    const auto = inferMarkerAutoIntensity(wicketSetup);
    expect(auto.category).toBe('max_velocity_wicket');
    expect(auto.lowPct).toBeGreaterThanOrEqual(90);

    const runBlk = {
      ...createEmptyBlock('run', { sprint: true }),
      reps: 6,
      sets: 1,
      intensityMode: auto.intensityMode,
      lowPct: auto.lowPct,
      highPct: auto.highPct,
      repRestSec: auto.repRestSec,
      markerSetup: wicketSetup,
    };
    const insight = analyzeBlock(runBlk, { groupIds: ['sprint'] });
    expect(insight.type).toBe('max_velocity');

    // 跳部／跑部共用：Hurdle Hops 自動計入觸地次數與 PVL (WU)，並觸發脛骨傷病保護
    const hopSetup = createDefaultMarkerSetup({
      equipName: '小欄架',
      heightCm: 30,
      drillType: 'Hurdle Hops (雙腳)',
      count: 6,
      startDistM: 0,
      runOutM: 0,
    });
    const plyoWorkout = {
      id: 'w-hop',
      schemaVersion: 2,
      blocks: [
        {
          id: 'b-plyo',
          type: 'plyo',
          title: '欄架連續跳',
          fatigueRule: 'skip_on_red',
          items: [],
          markerSetup: hopSetup,
        },
      ],
    };
    const sum = summarizeWorkoutPlan(plyoWorkout);
    expect(sum.totalContacts).toBe(18); // 預設 3 組 × 6 支欄
    expect(sum.plannedPvl).toBe(54); // 18 × WF 3.0

    const adj = planTissueAdjustments(plyoWorkout, {
      painSites: [{ part: '脛骨前側', level: 'pain' }],
    });
    expect(adj.workoutBlocked).toBe(true);
  });
});

describe('In-and-Out 連續變速跑與 HIIT (ON / OFF) 英文課表同步顯示', () => {
  it('解析 10-10-20-30-10 並將英文 ACC / SPRINT / FLOAT / EASY 同步輸出到課表卡、摘要與 LINE', () => {
    const zones = parseInOutPattern('10-10-20-30-10');
    expect(zones.map((z) => z.zoneKind)).toEqual(['ACC', 'SPRINT', 'FLOAT', 'SPRINT', 'EASY']);
    expect(nextInOutZoneKind('ACC')).toBe('SPRINT');

    const sumZones = summarizeInOutZones(zones);
    expect(sumZones.totalDistM).toBe(80);
    // ACC(10) + SPRINT(10) + SPRINT(30) = 50m 高速段
    expect(sumZones.sprint90DistM).toBe(50);
    expect(sumZones.coneMarksM).toEqual([0, 10, 20, 40, 70, 80]);

    const inoutBlock = {
      ...createEmptyBlock('run', { sprint: true }),
      title: '變速主課',
      runMode: 'inout',
      zones,
      reps: 3,
      sets: 2,
      repRestSec: 150,
      setRestSec: 360,
      intensityMode: 'PB_100m',
    };

    expect(runText(inoutBlock)).toBe(
      'In-and-Out [10m ACC - 10m SPRINT - 20m FLOAT - 30m SPRINT - 10m EASY] × 3 × 2'
    );
    expect(restTextOf(inoutBlock)).toBe('REST 2m30s / SET REST 6m');
    expect(blockLine(inoutBlock)).toContain('In-and-Out [10m ACC - 10m SPRINT - 20m FLOAT - 30m SPRINT - 10m EASY] × 3 × 2');
    expect(blockLine(inoutBlock)).toContain('REST 2m30s / SET REST 6m');

    const compiled = compileV2WorkoutPayload({
      id: 'w-inout',
      name: 'In-and-Out 速度轉換',
      schemaVersion: 2,
      blocks: [inoutBlock],
    });
    const planSum = summarizeWorkoutPlan(compiled);
    expect(planSum.plannedHssd90).toBe(300); // 50m × 3 reps × 2 sets

    const lineText = formatV2WorkoutForLine(compiled, sprinter);
    expect(lineText).toContain('In-and-Out [10m ACC - 10m SPRINT - 20m FLOAT - 30m SPRINT - 10m EASY] × 3 × 2');
    expect(lineText).toContain('REST 2m30s / SET REST 6m');

    const html = renderToStaticMarkup(<V2BlockCardList workout={compiled} athlete={sprinter} />);
    expect(html).toContain('In-and-Out');
    expect(html).toContain('SPRINT');
    expect(html).toContain('FLOAT');
    expect(html).toContain('CONES: 0m · 10m · 20m · 40m · 70m · 80m');
    expect(html).toContain('REST 2m30s / SET REST 6m');
  });

  it('HIIT 支援 30m ON / 90s OFF × 3 × 2 英文課表卡片與文字快輸 30m*3*2、20s/10s*8*2', () => {
    const hiitBlock = {
      ...createEmptyBlock('run', { sprint: true }),
      runMode: 'hiit',
      unit: 'dist',
      distanceM: 30,
      reps: 3,
      sets: 2,
      repRestSec: 90,
      setRestSec: 300,
      intensityMode: 'PB_100m',
      lowPct: 95,
      highPct: 99,
      markerSetup: createDefaultMarkerSetup({
        equipName: '圓盤',
        heightCm: 0,
        drillType: 'Acceleration Grid',
        direction: 'forward',
        startDistM: 5,
        count: 6,
        spacingMode: 'linear',
        startGap: 1.2,
        stepAdd: 0.15,
        runOutM: 15,
      }),
    };

    expect(runText(hiitBlock)).toBe('30m ON / 90s OFF × 3 × 2');
    expect(restTextOf(hiitBlock)).toBe('90s OFF / SET REST 5m');

    const html = renderToStaticMarkup(
      <V2BlockCardList
        workout={{ id: 'w-hiit', schemaVersion: 2, blocks: [hiitBlock] }}
        athlete={sprinter}
      />
    );
    expect(html).toContain('30m ON / 90s OFF × 3 × 2');
    expect(html).toContain('90s OFF / SET REST 5m');
    // 內建動態比例 SVG 示意圖同步渲染在課表卡中
    expect(html).toContain('<svg');
    expect(html).toContain('圓盤 × 6｜Acceleration Grid');
    expect(html).not.toContain('正向');

    const p1 = parseRunText('30m*3*2 組休5分');
    expect(p1).toMatchObject({
      ok: true,
      sets: 2,
      setRestSec: 300,
      steps: [{ unit: 'dist', distanceM: 30, reps: 3 }],
    });

    const p2 = parseRunText('20s/10s*8*2 組休3分');
    expect(p2).toMatchObject({
      ok: true,
      isHiit: true,
      sets: 2,
      setRestSec: 180,
      steps: [{ unit: 'time', durationSec: 20, reps: 8, restSec: 10 }],
    });
  });
});
