import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EXERCISES, addExercises, allExercises, pick, suppExercises, toItem } from '../../../data/exerciseLibrary';
import { SUPP_PATTERNS, SUPP_SETS, SUPP_SPECS } from '../../../data/suppExercises';
import { exerciseSafetyTags } from '../../../data/exerciseSafety';
import { makeTrainingBlock } from '../../../data/defaultWeeklyPlan';
import { evaluateTrainingBlock } from '../../../engine/analyticsEngine';
import { fatigueOf } from '../../../engine/core/fatigueModel';
import { itemsFromBlocks } from '../../../engine/core/periodization/planReader';
import { analyzeSession } from '../../../engine/core/sessionInsight';
import { workoutLoadTags } from '../../../engine/core/tissueRules';
import { resolveAutoPlan } from '../../../domain/workouts/autoPlan';
import { autoNameOf, blockLine } from '../blockSummary';
import { mergeBuiltinWorkouts } from '../../../domain/workouts/builtinWorkouts';
import V2BlockCardList from '../components/V2BlockCardList';
import SuppBlockEditor from '../editors/SuppBlockEditor';
import { isSuppOnly } from '../../../domain/workouts/moves';
import { isLightWorkout, rolesOf, workoutsForRole } from '../../../domain/workouts/roles';
import { equipText, suppLine } from '../../../domain/workouts/supp';
import { suppSetItems, suppTitle } from '../../../domain/workouts/suppLibrary';
import { compileV2WorkoutPayload } from '../../../domain/workouts/workoutAdapter';
import { formatV2WorkoutForLine } from '../../../domain/workouts/workoutFormatter';
import { createEmptyBlock, matchesTypeFilter, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';

const all = mergeBuiltinWorkouts([]);
const byId = (id) => all.find((w) => w.id === id);
const athlete = { id: 'a', name: '測試', groupId: 'sprint', mainEvent: '100m', personalBests: [], trainingLog: [] };
const block = (items, over = {}) => ({ id: 'b', type: 'supp', title: '彈力帶補強', fatigueRule: 'keep', items, ...over });

describe('補強的動作庫', () => {
  it('四類都有動作，教練點名的都在', () => {
    for (const p of SUPP_PATTERNS) expect(suppExercises(p.id).length).toBeGreaterThanOrEqual(4);
    const names = suppExercises().map((x) => x.name);
    for (const n of ['A Skip', '單腳 A Skip', '單腳 B Skip', '一腳踢一腳抬', '腿後收', '仰臥捲腹', '抬腿推牆']) expect(names).toContain(n);
    expect(new Set(names).size).toBe(names.length);
  });

  it('A Skip 不另外多開一個，原本的分類不變', () => {
    expect(EXERCISES.filter((x) => x.name === 'A Skip')).toHaveLength(1);
    expect(pick('a-skip')).toMatchObject({ type: 'tech', sets: 3 });
    expect(suppExercises('basic')[0]).toMatchObject({ id: 'a-skip', type: 'supp', equip: 'band' });
    expect(pick('wall-iso').type).toBe('strength');
  });

  it('整組的動作都找得到，輕重不先幫教練選', () => {
    for (const s of SUPP_SETS) {
      const items = suppSetItems(s.id);
      expect(items).toHaveLength(s.picks.length);
      expect(items.every((it) => it.name && it.amount > 0 && it.band === '')).toBe(true);
    }
  });

  it('從不同分類選 A Skip，放進不同的段落', () => {
    const next = addExercises([], [pick('a-skip'), suppExercises('basic')[0]]);
    expect(next.map((b) => b.type)).toEqual(['tech', 'supp']);
    expect(next[1].items[0]).toMatchObject({ amount: 20, unit: 'm', equip: 'band' });
  });

  it('教練自己加的動作，單位和器材會留著', () => {
    const [mine] = suppExercises('band', [{ id: 'my-1', name: '側拉', pattern: 'band', sets: 2, reps: 12, unit: 'per_side', equip: 'band' }]).filter((x) => x.custom);
    expect(toItem(mine)).toMatchObject({ name: '側拉', amount: 12, unit: 'per_side', equip: 'band' });
    expect(allExercises([{ id: 'my-2', name: '舊的', pattern: 'squat', sets: 3, reps: 8 }]).find((x) => x.id === 'my-2').unit).toBe('reps');
  });
});

describe('補強放進課表', () => {
  it('名稱跟著內容走，教練取過的不動', () => {
    expect(suppTitle(suppSetItems('band'))).toBe('拉力帶補強');
    expect(suppTitle([...suppSetItems('band'), ...suppSetItems('isowall')])).toBe('彈力帶補強');
    expect(suppTitle(suppSetItems('band'), '週三補強')).toBe('週三補強');
    expect(createEmptyBlock('supp')).toMatchObject({ type: 'supp', items: [] });
  });

  it('文字：同一種帶子只寫一次，輕重寫了才出現', () => {
    const items = [{ name: '腿後收', sets: 2, amount: 15, unit: 'reps', equip: 'band', band: '中' }, { name: '仰臥捲腹', sets: 2, amount: 15, unit: 'reps', equip: 'band', band: '中' }, { name: '抬腿推牆', sets: 2, amount: 20, unit: 'sec_side', equip: '' }];
    expect(suppLine(items)).toBe('拉力帶（中）：腿後收 2×15 下、仰臥捲腹 2×15 下；抬腿推牆 2×20 秒/邊');
    expect(equipText({ equip: 'loop', band: '' })).toBe('環形短拉力帶');
    expect(blockLine(block([]))).toBe('還沒填動作');
    expect(autoNameOf([block(items)])).toBe('彈力帶補強');
    const text = formatV2WorkoutForLine(compileV2WorkoutPayload({ id: 'x', code: 'X', name: '補強', schemaVersion: 2, blocks: [block(items)], structure: {} }), athlete);
    expect(text).toContain('• 腿後收：2×15 下｜拉力帶（中）');
  });

  it('疲勞的時候只有設成減量才減組數', () => {
    const items = [{ id: '1', name: '腿後收', sets: 4, amount: 15, unit: 'reps', equip: 'band' }];
    const html = (rule) => renderToStaticMarkup(<V2BlockCardList workout={{ id: 'x', schemaVersion: 2, blocks: [block(items, { fatigueRule: rule })] }} athlete={athlete} readiness="fatigued" />);
    expect(html('keep')).toContain('4×15 下');
    expect(html('reduce')).toContain('3×15 下');
  });

  it('選手看得到帶子、做法和檢查帶子的提醒；推牆沒有帶子就不寫', () => {
    const band = renderToStaticMarkup(<V2BlockCardList workout={byId('sp-band')} athlete={athlete} />);
    expect(band).toContain('拉力帶');
    expect(band).toContain('有沒有裂痕');
    const wall = renderToStaticMarkup(<V2BlockCardList workout={byId('sp-wall')} athlete={athlete} />);
    expect(wall).toContain('抬腿推牆');
    expect(wall).not.toContain('裂痕');
  });

  it('編輯畫面開得起來', () => {
    const html = renderToStaticMarkup(<SuppBlockEditor block={block(suppSetItems('basic'))} onChange={() => {}} />);
    for (const p of SUPP_PATTERNS) expect(html).toContain(p.label);
    expect(html).toContain('帶子全部用');
  });
});

describe('補強的負荷', () => {
  it('課表庫有四份，放在輔助，不會混進熱身的快速按鈕', () => {
    for (const s of SUPP_SPECS) {
      const w = byId(s.id);
      expect(isSuppOnly(w.blocks)).toBe(true);
      expect(rolesOf(w)[0]).toBe('aux');
      expect(isLightWorkout(rolesOf(w))).toBe(false);
      expect(matchesTypeFilter(w, 'supp')).toBe(true);
      expect(summarizeWorkoutPlan(w).estMinutes).toBeGreaterThan(2);
      expect(summarizeWorkoutPlan(w).estMinutes).toBeLessThan(20);
    }
    expect(workoutsForRole(all, 'aux').filter((w) => isSuppOnly(w.blocks))).toHaveLength(4);
    expect(new Set(all.map((w) => w.code)).size).toBe(all.length);
  });

  it('時間照動作算，不算跑量、不算重的課，也不當成一次重量訓練', () => {
    const w = byId('sp-band');
    const ev = evaluateTrainingBlock(makeTrainingBlock({ category: 'aux', mode: 'workout', workoutId: w.id }), athlete, new Map([[w.id, w]]));
    expect(ev.durationMin).toBe(summarizeWorkoutPlan(w).estMinutes);
    expect(ev.totalDistM).toBe(0);
    expect(fatigueOf(w).heavy).toBe(false);
    expect(itemsFromBlocks(w.blocks)).toEqual([]);
    expect(analyzeSession(w.blocks)).toMatchObject({ label: '補強', nextHardHours: 24 });
    expect(resolveAutoPlan(w.blocks, {}, {}).plan).toMatchObject({ goal: 'circuit_core', fatigueRisk: 'low' });
  });

  it('躺著、站著做的補強，小腿痛停跑時不會被擋；有基本操的會', () => {
    expect(workoutLoadTags(byId('sp-band')).has('running')).toBe(false);
    expect(workoutLoadTags(byId('sp-basic')).has('running')).toBe(true);
  });

  it('單獨的彈力帶動作提醒檢查帶子；槓鈴加彈力帶才講出力曲線', () => {
    expect(exerciseSafetyTags('彈力帶腿後收').map((t) => t.code)).toEqual(['band_check']);
    expect(exerciseSafetyTags('半蹲加彈力帶').map((t) => t.code)).toEqual(expect.arrayContaining(['variable', 'band_check']));
  });
});
