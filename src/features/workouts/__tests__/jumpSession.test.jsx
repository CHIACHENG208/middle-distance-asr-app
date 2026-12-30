import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { addExercises, EXERCISE_MAP, EXERCISES, pick } from '../../../data/exerciseLibrary';
import { resolveAutoPlan } from '../../../domain/workouts/autoPlan';
import { mergeBuiltinWorkouts } from '../../../domain/workouts/builtinWorkouts';
import { blockLine } from '../blockSummary';
import V2BlockCardList from '../components/V2BlockCardList';
import TechBlockEditor from '../editors/TechBlockEditor';
import {
  JUMP_EVENTS, JUMP_TEMPLATES, barTextOf, createJumpBlock, highJumpPbOf, switchJumpEvent, takeoffsOf, techDoseText, techMinutes, templateItems,
} from '../../../domain/workouts/jumpSession';
import { compileV2WorkoutPayload, normalizeWorkoutToV2 } from '../../../domain/workouts/workoutAdapter';
import { formatV2WorkoutForLine, resolveTechMarkHint } from '../../../domain/workouts/workoutFormatter';
import { ADD_CHOICES, createEmptyBlock, matchesTypeFilter, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';

const block = (discipline, ...picks) => ({ ...createJumpBlock(discipline), items: templateItems({ picks }) });
const workout = (...blocks) => ({ id: 'w', name: '課', schemaVersion: 2, blocks });
const jumper = { id: 'a', name: '甲', specialtyMetrics: { pbHighJump: '1.65m', takeoffFoot: 'left' } };
const card = (b, athlete, readiness) => renderToStaticMarkup(<V2BlockCardList workout={workout(b)} athlete={athlete} readiness={readiness} />);

describe('跳高、跳遠、三級跳開課表', () => {
  it('三個項目都有入口、範本和自己的動作', () => {
    for (const e of JUMP_EVENTS) {
      expect(ADD_CHOICES.some((c) => c.id === e.id)).toBe(true);
      expect(createEmptyBlock(e.id)).toMatchObject({ type: 'tech', discipline: e.id, title: e.label, items: [] });
      expect(EXERCISES.filter((x) => x.pattern === e.pattern).length).toBeGreaterThan(5);
      for (const t of JUMP_TEMPLATES[e.id]) {
        const items = templateItems(t);
        expect(items).toHaveLength(t.picks.length);
        expect(items.every((it) => EXERCISE_MAP.get(it.exerciseId).pattern === e.pattern)).toBe(true);
      }
    }
  });

  it('起跳次數不算只跑步點和跑姿動作', () => {
    expect(takeoffsOf(block('highJump', 'hj-runby:1x4', 'hj-full:1x10', 'a-skip:2x20'))).toBe(10);
    expect(summarizeWorkoutPlan(workout(block('tripleJump', 'tj-run:1x4', 'tj-full:1x4'))).takeoffs).toBe(4);
    expect(takeoffsOf({ type: 'tech', discipline: 'hurdle', items: [{ name: '走欄', sets: 4, reps: 8 }] })).toBe(0);
  });

  it('桿高依最佳成績換算，可以每組升高；沒有最佳成績不推估', () => {
    const it15 = { sets: 1, reps: 6, bar: { mode: 'below', cm: 15 } };
    expect(barTextOf(it15, jumper)).toBe('桿高 1.50 m（最佳 1.65 m）');
    expect(barTextOf(it15, { id: 'b' })).toBe('桿子比自己最佳低 15 公分');
    expect(barTextOf({ ...it15, sets: 3, bar: { mode: 'below', cm: 15, rise: 3 } }, jumper)).toBe('桿高 1.50、1.53、1.56 m（最佳 1.65 m）');
    expect(barTextOf({ sets: 1, bar: { mode: 'fixed', cm: 130 } }, jumper)).toBe('桿高 1.30 m');
    expect(['165', '1.65', '1m65?', ''].map((pbHighJump) => highJumpPbOf({ specialtyMetrics: { pbHighJump } }))).toEqual([1.65, 1.65, 1.65, null]);
    expect(highJumpPbOf({ specialtyMetrics: { pbHighJump: '1.50' }, personalBests: [{ event: '跳遠', mark: '5.20' }, { event: '跳高', mark: '1.62' }, { event: '跳高', mark: '1.70' }] })).toBe(1.7);
  });

  it('選手課表看得到助跑、桿高、休息，不再出現 reps 代號', () => {
    const b = block('highJump', 'hj-full:1x10');
    const html = card(b, jumper);
    for (const text of ['10 次', '桿高 1.50 m', '每次休 4 分', '助跑俯視圖', '起跳 10 次']) expect(html).toContain(text);
    expect(card({ ...b, items: [{ name: '舊動作', sets: 1, reps: 6, unit: 'reps' }] }, jumper)).not.toContain('reps');
  });

  it('疲勞日照減量規則，課表和 LINE 一致', () => {
    const b = block('longJump', 'lj-mid:1x8', 'lj-cont:4x6');
    expect(b.items.map((it) => techDoseText(it, true))).toEqual(['6 次', '3 組 × 6 次']);
    expect(card(b, jumper, 'fatigued')).toContain('3 組 × 6 次');
    const line = formatV2WorkoutForLine(workout(b), jumper, { fatigued: true });
    expect(line).toContain('8–12 步助跑跳遠：6 次｜助跑 8–12 步｜每次休 3 分');
    expect(line).toContain('這段起跳共 24 次');
  });

  it('三級跳畫出同腳、換腳、雙腳落坑，依起跳腳分左右', () => {
    const landings = (athlete) => [...card(block('tripleJump', 'tj-six'), athlete).matchAll(/data-landing="(\w)"/g)].map((m) => m[1]).join('');
    expect(landings(jumper)).toBe('LRB');
    expect(landings({ id: 'r', specialtyMetrics: { takeoffFoot: 'right' } })).toBe('RLB');
    expect(landings({ id: 'n' })).toBe('TSB');
    expect(formatV2WorkoutForLine(workout(block('tripleJump', 'tj-stand')), jumper)).toContain('腳步：站左左右雙');
  });

  it('自訂跳躍課歸在跳部技術；全程或過桿隔 48 小時，輕的 24 小時', () => {
    const plan = (b) => resolveAutoPlan([b], { groupIds: ['jumps'] }, {}).plan;
    expect(plan(block('highJump', 'hj-full'))).toMatchObject({ goal: 'jump_tech', nextHardHours: 48, fatigueRisk: 'high_cns' });
    expect(plan(block('highJump', 'hj-curve'))).toMatchObject({ goal: 'jump_tech', nextHardHours: 24, fatigueRisk: 'moderate' });
  });

  it('跑姿和跳高排在一起，仍是跳高課並帶出個人步點', () => {
    const [b] = addExercises([], ['a-skip', 'hj-curve'].map(pick));
    expect(b).toMatchObject({ discipline: 'highJump', autoInjectTechMarks: true });
    expect(addExercises([], [pick('a-skip')])[0]).toMatchObject({ discipline: 'hurdle', autoInjectTechMarks: false });
    const marks = { longJump: { fullDistance: 31, markDistanceFromStart: 23 }, highJump: { steps: 8, radius: 7, out: 3, back: 12 } };
    const hint = resolveTechMarkHint(block('highJump', 'hj-full', 'lj-full'), { specialtyMetrics: { techMarks: marks } });
    expect(hint).toMatch(/跳高.*；跳遠/);
  });

  it('存檔再打開，助跑、桿高、休息都還在；換項目時預設標題跟著換', () => {
    const b = block('highJump', 'hj-short');
    const saved = normalizeWorkoutToV2(JSON.parse(JSON.stringify(compileV2WorkoutPayload({ ...workout(b), goal: 'jump_tech', phases: ['SPP'], groupIds: ['jumps'], structure: {} }))));
    expect(saved.blocks[0].items[0]).toMatchObject({ approachSteps: '5', restSec: 120, bar: { mode: 'below', cm: 15 } });
    expect(switchJumpEvent(b, 'tripleJump').title).toBe('三級跳');
    expect(switchJumpEvent({ ...b, title: '主課' }, 'longJump').title).toBe('主課');
    expect(blockLine(b)).toContain('桿子比自己最佳低 15 公分');
  });

  it('課表庫可以篩跳高、跳遠、三級跳；內建三級跳課表能用', () => {
    const list = mergeBuiltinWorkouts([]);
    const ids = (f) => list.filter((w) => matchesTypeFilter(w, f)).map((w) => w.id);
    expect(ids('tripleJump')).toEqual(['t01', 't02', 't03']);
    expect(ids('highJump')).toContain('h05');
    expect(ids('longJump')).toContain('l04');
    expect(ids('longJump')).not.toContain('h05');
    expect(list.find((w) => w.id === 't03').nextHardHours).toBe(48);
  });

  it('編輯畫面：空的先給範本，有動作時顯示起跳次數；跨欄維持原本的編輯器', () => {
    const html = (b) => renderToStaticMarkup(<TechBlockEditor block={b} onChange={() => {}} />);
    expect(html(createJumpBlock('highJump'))).toContain('從範本開始');
    const full = html(block('highJump', 'hj-full:1x10'));
    for (const text of ['桿高', '每次休息', '比最佳低', '約 43 分鐘']) expect(full).toContain(text);
    expect(html(createEmptyBlock('tech'))).toContain('跨欄（欄架／欄間距）');
    expect(techMinutes(block('highJump', 'hj-curve'))).toBe(15);
  });
});
