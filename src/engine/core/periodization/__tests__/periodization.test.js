import { describe, expect, it } from 'vitest';
import { plainWording } from '../../../../data/workoutWording';
import { ALL_DEFAULT_WORKOUTS } from '../../../../data/defaultWorkouts';
import { EXERCISES, addExercises, pick } from '../../../../data/exerciseLibrary';
import { JUMP_WORKOUT_MOVES } from '../../../../data/jumpWorkoutMoves';
import { JUMP_WORKOUTS } from '../../../../data/jumpWorkouts';
import { eventWorkouts, mergeBuiltinWorkouts } from '../../../../features/workouts/builtinWorkouts';
import { normalizeWorkoutToV2 } from '../../../../features/workouts/workoutAdapter';
import { buildWeeklyTemplate, normalizeWeeklyPlan } from '../../../../data/defaultWeeklyPlan';
import { analyzeSession } from '../../sessionInsight';
import { PHASES, PROFILE_IDS } from '../periodRules';
import { DEFAULT_SLOTS, defaultWeights, normalizePeriodSettings, rebalance, sumOf } from '../periodSettings';
import { draftWeek } from '../weekPlanner';
import { isCoachSession, mergeSlots, writeDraft } from '../planReader';
import { makeRnd, setup } from './periodizationHelpers';

describe('動作庫', () => {
  it('每個動作都是單一項目，id 不重複，劑量完整', () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(e.sets).toBeGreaterThan(0);
      expect(e.reps).toBeTruthy();
      expect(e.name).not.toMatch(/[：;；×]/);
    }
  });
  it('原課表不動，單一動作版另外新增', () => {
    const list = mergeBuiltinWorkouts(JUMP_WORKOUTS);
    for (const w of JUMP_WORKOUTS) {
      const shown = list.find((x) => x.id === w.id);
      // 只換說明文字；組數、次數、動作與強度一律不變
      expect(shown.segments.map(({ label: _label, ...s }) => s)).toEqual(w.segments.map(({ label: _label, ...s }) => s));
      expect(shown.structure.standardText).toBe(w.structure.standardText);
      expect(normalizeWorkoutToV2(w).blocks.flatMap((b) => b.items || []).some((it) => it.exerciseId)).toBe(false);
    }
    for (const id of Object.keys(JUMP_WORKOUT_MOVES)) {
      const items = normalizeWorkoutToV2(list.find((x) => x.id === `${id}-split`)).blocks.flatMap((b) => b.items);
      expect(items).toHaveLength(JUMP_WORKOUT_MOVES[id].length);
      expect(items.every((it) => it.exerciseId && !/×/.test(it.name))).toBe(true);
    }
  });
  it('加入動作時，同類接在同一個區塊', () => {
    const first = addExercises([], [pick('half-squat'), pick('box-jump')]);
    const next = addExercises(first, [pick('nordic')]);
    expect(next.map((b) => b.type)).toEqual(['plyo', 'strength']);
    expect(next[1].items.map((i) => i.name)).toEqual(['半蹲', 'Nordic 腿後離心']);
  });
});

describe('短跑、跳遠、跳高課表', () => {
  it('每份都判讀得出來、有出處、沒有超量或休息不足', () => {
    for (const w of eventWorkouts()) {
      const a = analyzeSession(w.blocks, { groupIds: w.groupIds });
      expect(a, w.code).toBeTruthy();
      expect(a.runs.flatMap((r) => r.insight.warnings), w.code).toEqual([]);
      // 沒有對應文獻的要明講是起始值，不能掛一個不相干的出處
      if (w.sourceRef.url) expect(w.sourceRef.url).toMatch(/^https/);
      else expect(w.sourceRef.label, w.code).toContain('起始值');
      expect(w.segments.length).toBeGreaterThan(0);
    }
  });
  it('補進清單時，教練改過的同 id 課表保留', () => {
    const mine = { id: 's01', name: '我的起跑課' };
    const list = mergeBuiltinWorkouts([mine]);
    expect(list.filter((w) => w.id === 's01')).toEqual([mine]);
    expect(mergeBuiltinWorkouts(list)).toHaveLength(list.length);
  });
});

// 堆疊名詞、看不懂的說法；新增課表時不要再出現
const JARGON = /神經徵召|傳導效率|剛性|代償|輸出品質|最大化|高質|無縫|固化|雕塑|鞏固|拉升|誘發|預載|閉環|賦能|力矩|經濟性|粒線體|幫浦|MCT|SEP|SEM|PAP|RSI|TUT|CNS/;
describe('課表說明用白話', () => {
  it('所有內建課表的名稱與說明沒有術語堆疊', () => {
    for (const w of mergeBuiltinWorkouts(ALL_DEFAULT_WORKOUTS)) {
      const text = [w.benefits, w.cues, w.mistakes, w.lactateRef, w.name, w.structure?.restText].join(' ');
      expect(text, w.code).not.toMatch(JARGON);
    }
  });
  it('教練自己寫的說明照原樣；系統以前自動塞的句子不顯示', () => {
    const mine = { ...JUMP_WORKOUTS[0], cues: '我自己寫的提醒', name: '我改的名字' };
    expect(plainWording(mine)).toMatchObject({ cues: '我自己寫的提醒', name: '我改的名字' });
    expect(plainWording({ id: 'custom-1', benefits: '提升專項體能與目標控制能力。', cues: '膝蓋抬高' })).toMatchObject({ benefits: '', cues: '膝蓋抬高' });
  });
});

// 每次都從同一個種子開始，抽到的數字固定
const rnd = makeRnd();

describe('比重設定', () => {
  it('預設值合計都是 100', () => {
    for (const p of PROFILE_IDS) for (const { id } of PHASES) expect(sumOf(defaultWeights(p, id))).toBe(100);
  });
  it('隨意調整後合計仍是 100，鎖住的不變', () => {
    for (let n = 0; n < 500; n += 1) {
      const p = PROFILE_IDS[Math.floor(rnd() * PROFILE_IDS.length)];
      let row = defaultWeights(p, 'GPP');
      const keys = Object.keys(row);
      for (let k = 0; k < 4; k += 1) {
        const q = keys[Math.floor(rnd() * keys.length)];
        const lock = keys.find((x) => x !== q);
        const before = row[lock];
        row = rebalance(row, q, rnd() * 120, [lock]);
        expect(sumOf(row)).toBe(100);
        expect(row[lock]).toBe(before);
        expect(Object.values(row).every((v) => v >= 0)).toBe(true);
      }
    }
  });
  it('壞掉的設定還原成可用的值', () => {
    const s = normalizePeriodSettings({ weights: { s100: { GPP: { speed: 30, bad: 9 } } }, slots: [{ day: 9 }], keyCap: 99 });
    expect(s.weights.s100.GPP).toEqual({ speed: 100 });
    expect(s.slots).toEqual(DEFAULT_SLOTS);
    expect(s.keyCap).toBe(5);
  });
});

describe('重排不動教練的內容', () => {
  const blk = (o) => ({ id: 'b', category: 'warmup', mode: 'custom', customTitle: '', ...o });
  it('只有熱身、輔助或備註也算教練排的；預填文字不算', () => {
    expect(isCoachSession({ blocks: [blk({ customTitle: '自己寫的熱身' })] })).toBe(true);
    expect(isCoachSession({ blocks: [blk({ category: 'aux', customTitle: '核心 20 分' })] })).toBe(true);
    expect(isCoachSession({ blocks: [blk({ category: 'main', mode: 'workout', note: '看天氣' })] })).toBe(true);
    expect(isCoachSession({ blocks: [blk({ customTitle: '慢跑 2000m + 馬克操 + 4×60m 漸速跑' }), blk({ category: 'main', mode: 'workout', workoutId: null })] })).toBe(false);
  });
  it('舊課表按重排，每一堂原封不動', () => {
    for (const id of ['gpp_pyramidal', 'spp_standard', 'comp_taper', 'jumps_spp']) {
      const plan = normalizeWeeklyPlan(buildWeeklyTemplate(id));
      const s = setup();
      const slots = mergeSlots(DEFAULT_SLOTS, plan);
      const locked = Object.fromEntries(slots.map((x, i) => [i, x.session ? [] : null]).filter(([, v]) => v));
      const r = draftWeek({ slots, env: s.env, locked });
      const next = writeDraft(plan, slots, r.plan, locked, { profile: 's100', groupIds: ['sprint'] });
      plan.days.forEach((d, i) => d.sessions.filter(isCoachSession).forEach((x) => expect(next.days[i].sessions).toContainEqual(x)));
    }
  });
});
