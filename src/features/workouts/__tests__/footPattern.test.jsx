import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FOOT_PRESETS, countFeet, footPatternText, normalizeFootPattern, parseFootText, resolveFootPattern, takeoffFootOf } from '../../../engine/core/footPattern';
import { EXERCISE_MAP, toItem } from '../../../data/exerciseLibrary';
import V2BlockCardList from '../components/V2BlockCardList';
import PlyoBlockEditor from '../editors/PlyoBlockEditor';
import { formatV2WorkoutForLine } from '../../../domain/workouts/workoutFormatter';
import { summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';

const LLRR = parseFootText('左左右右').pattern;
const REL = parseFootText('正正正反反正').pattern;
const workoutOf = (item) => ({ id: 'w', name: '跳步', schemaVersion: 2, blocks: [{ id: 'b', type: 'plyo', title: '跳躍', items: [{ id: 'i', name: '跳步', sets: 4, value: 8, unit: 'reps', wf: 2, restSec: 120, ...item }] }] });
const drawn = (html) => [...html.matchAll(/data-foot="(\w)"/g)].map((m) => m[1]).join('');

describe('跳步左右腳', () => {
  it('打字：左左右右、墊步同腳與換腳、正反腳、重複次數', () => {
    expect(footPatternText(LLRR, { contacts: 8 })).toBe('左左右右×2');
    expect(parseFootText('左 墊左 右 墊右 ×3')).toEqual({ times: 3, pattern: { steps: [{ f: 'L' }, { f: 'L', small: true }, { f: 'R' }, { f: 'R', small: true }] } });
    expect(parseFootText('左墊右').pattern.steps).toEqual([{ f: 'L' }, { f: 'R', small: true }]);
    expect(REL.rel).toBe(true);
  });

  it('看不懂、左右正反混用、超過 12 步都不套用', () => {
    for (const bad of ['', '左前右', '左正', '墊', '左右'.repeat(7)]) expect(parseFootText(bad)).toBeNull();
    expect(normalizeFootPattern({ steps: [{ f: 'X' }] })).toBeNull();
  });

  it('顯示的文字可以再打回去，內建組合都成立', () => {
    for (const { pattern } of FOOT_PRESETS) expect(parseFootText(footPatternText(pattern)).pattern).toEqual(pattern);
  });

  it('正反腳依起跳腳換左右；基本資料優先於跳高步點；沒填不猜', () => {
    const left = { specialtyMetrics: { techMarks: { highJump: { takeoffFoot: 'left' } } } };
    const right = { specialtyMetrics: { takeoffFoot: 'right', techMarks: left.specialtyMetrics.techMarks } };
    expect(footPatternText(resolveFootPattern(REL, left))).toBe('左左左右右左');
    expect(footPatternText(resolveFootPattern(REL, right))).toBe('右右右左左右');
    expect(takeoffFootOf({})).toBeNull();
    expect(footPatternText(resolveFootPattern(REL, {}))).toBe('正正正反反正');
    expect(footPatternText(resolveFootPattern(LLRR, right))).toBe('左左右右');
  });

  it('總次數不是整數輪時照次數截斷，不寫 ×', () => {
    expect(countFeet(LLRR, 6)).toEqual({ L: 4, R: 2, B: 0 });
    expect(footPatternText(LLRR, { contacts: 6 })).toBe('左左右右');
  });

  it('選手課表直接看到圖；沒排的動作和以前一樣', () => {
    const html = renderToStaticMarkup(<V2BlockCardList workout={workoutOf({ footPattern: LLRR })} athlete={{ id: 'a' }} />);
    expect(drawn(html)).toBe('LLRRLLRR');
    expect(html).toContain('左腳 4 次、右腳 4 次');
    expect(renderToStaticMarkup(<V2BlockCardList workout={workoutOf({})} athlete={{ id: 'a' }} />)).not.toContain('data-foot');
  });

  it('公尺制畫出順序並寫重複到幾公尺', () => {
    const html = renderToStaticMarkup(<V2BlockCardList workout={workoutOf({ footPattern: LLRR, unit: 'm', value: 30 })} />);
    expect(html).toContain('重複到 30 公尺');
    expect(drawn(html)).toBe('LLRRLLRR');
  });

  it('不改觸地數與負荷，LINE 文字多一行腳步', () => {
    expect(summarizeWorkoutPlan(workoutOf({ footPattern: LLRR }))).toEqual(summarizeWorkoutPlan(workoutOf({})));
    expect(formatV2WorkoutForLine(workoutOf({ footPattern: LLRR }), null)).toContain('腳步：左左右右×2');
  });

  it('動作庫的跨步跳、墊步跳、立定五步跳自帶腳步；編輯器可以排', () => {
    for (const id of ['bound', 'skip-jump', 'five-bound']) {
      const item = toItem(EXERCISE_MAP.get(id));
      expect(item.value % item.footPattern.steps.length).toBe(0);
    }
    expect(toItem(EXERCISE_MAP.get('pogo')).footPattern).toBeUndefined();
    expect(renderToStaticMarkup(<PlyoBlockEditor block={workoutOf({}).blocks[0]} onChange={() => {}} />)).toContain('排左右腳');
  });
});
