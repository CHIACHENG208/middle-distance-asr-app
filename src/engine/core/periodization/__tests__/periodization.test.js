import { describe, expect, it } from 'vitest';
import { plainWording } from '../../../../data/workoutWording';
import { ALL_DEFAULT_WORKOUTS } from '../../../../data/defaultWorkouts';
import { EXERCISES, addExercises, pick } from '../../../../data/exerciseLibrary';
import { JUMP_WORKOUT_MOVES } from '../../../../data/jumpWorkoutMoves';
import { JUMP_WORKOUTS } from '../../../../data/jumpWorkouts';
import { eventWorkouts, mergeBuiltinWorkouts } from '../../../../features/workouts/builtinWorkouts';
import { normalizeWorkoutToV2 } from '../../../../features/workouts/workoutAdapter';
import { resolvePlanWorkout } from '../../../../features/workouts/planBlocks';
import { buildWeeklyTemplate, normalizeWeeklyPlan } from '../../../../data/defaultWeeklyPlan';
import { analyzeSession } from '../../sessionInsight';
import { LIMITS, PHASES, PROFILE_IDS, REFERENCE_WEEKS } from '../periodRules';
import { DEFAULT_SLOTS, defaultWeights, normalizePeriodSettings, rebalance, sumOf } from '../periodSettings';
import { draftWeek, evaluate, hoursOfStart, suggestFor, weekTarget, contextOf } from '../weekPlanner';
import { isCoachSession, mergeSlots, readWeek, writeDraft } from '../planReader';
import { fracOf, groupIdsFor, historyOf, phaseForWeek, previousSheets, weekInPhaseOf } from '../periodContext';

const timed = (slots) => slots.map((s) => ({ ...s, at: hoursOfStart(s.day, s.start) })).sort((a, b) => a.at - b.at);
function setup({ profile = 's100', phase = 'GPP', weekInPhase = 2, weeksToMeet = null, slots = DEFAULT_SLOTS, history = { fixed: [], recent: new Set() }, raceAt = null, keyCap = 4 } = {}) {
  const list = timed(slots);
  const t = weekTarget({ profile, phase, weekInPhase, weeksToMeet, slots: list, history });
  return { slots: list, env: { profile, phase, weekInPhase, target: t.target, light: t.light, wave: t.wave, frac: fracOf(weekInPhase, { light: t.light }), keyCap, fixed: history.fixed || [], recent: history.recent, raceAt, fill: t.wave < 0.6 ? 0.3 : 1 } };
}
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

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
      expect(w.sourceRef.url).toMatch(/^https/);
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

describe('整週排課', () => {
  it('隨機項目、階段、時段：沒有間隔衝突，高強度課不超過上限，時間放得下', () => {
    for (let n = 0; n < 400; n += 1) {
      const slots = DEFAULT_SLOTS.filter(() => rnd() > 0.3).map((s) => ({ ...s, lenMin: [45, 60, 90, 120][Math.floor(rnd() * 4)] }));
      if (!slots.length) continue;
      const keyCap = 2 + Math.floor(rnd() * 3);
      const s = setup({ profile: PROFILE_IDS[n % PROFILE_IDS.length], phase: PHASES[n % 3].id, weekInPhase: 1 + Math.floor(rnd() * 8), slots, keyCap });
      const r = draftWeek(s);
      expect(r.issues).toEqual([]);
      expect(r.key).toBeLessThanOrEqual(keyCap);
      expect(r.days).toBeLessThanOrEqual(6);
      r.plan.forEach((items, i) => {
        const min = (items || []).reduce((a, o) => a + o.minutes, 0);
        expect(min).toBeLessThanOrEqual(s.slots[i].lenMin - LIMITS.warmupMin - LIMITS.cooldownMin);
      });
    }
  }, 120000);
  it('預設時段下，每個項目每種能力都照顧到七成以上', () => {
    for (const profile of PROFILE_IDS) {
      for (const { id: phase } of PHASES) {
        const s = setup({ profile, phase });
        const r = draftWeek(s);
        const missing = Object.entries(s.env.target).reduce((a, [q, t]) => a + Math.max(0, t - (r.got[q] || 0)), 0);
        const total = Object.values(s.env.target).reduce((a, b) => a + b, 0);
        expect(missing / total, `${profile} ${phase}`).toBeLessThan(0.3);
      }
    }
  }, 60000);
  it('不同項目排出不同內容', () => {
    const seen = new Set(PROFILE_IDS.map((profile) => JSON.stringify(draftWeek(setup({ profile, phase: 'SPP' })).plan.map((p) => p?.map((o) => o.key)))));
    expect(seen.size).toBeGreaterThanOrEqual(PROFILE_IDS.length - 1);
  }, 30000);
  it('換一個循環，肌力動作跟著換', () => {
    const a = draftWeek(setup({ weekInPhase: 2 }));
    const b = draftWeek(setup({ weekInPhase: 6 }));
    const names = (r) => r.plan.flatMap((p) => p || []).filter((o) => o.type === 'strength').flatMap((o) => o.blocks.flatMap((x) => x.items.map((i) => i.name))).sort();
    expect(names(a)).not.toEqual(names(b));
  });
  it('教練排好的時段不動，其他時段配合它', () => {
    const s = setup();
    const locked = { 2: [{ type: 'sprint_endurance', dose: 1, minutes: 25, hours: 72, blocks: [] }] };
    const r = draftWeek({ ...s, locked });
    expect(r.plan[2]).toBe(locked[2]);
    expect(r.issues).toEqual([]);
  });
  it('上週六的高強度課會擋住這週一早上的高強度課', () => {
    const fixed = [{ o: { type: 'sprint_endurance', dose: 1, minutes: 25, hours: 72 }, at: hoursOfStart(5, '14:00') - 168 }];
    const s = setup({ history: { fixed, recent: new Set() } });
    expect(draftWeek(s).issues).toEqual([]);
    const speed = [{ type: 'acceleration', dose: 1, minutes: 12, hours: 48 }];
    expect(evaluate([speed], s.slots.slice(0, 1), s.env.target, contextOf(s.env)).issues).toHaveLength(1);
  });
  it('比賽週：量降、沒有肌力與跳躍、賽前 48 小時沒有高強度課', () => {
    for (const profile of PROFILE_IDS) {
      const raceAt = 5 * 24 + 8;
      const s = setup({ profile, phase: 'COMP', weekInPhase: 4, weeksToMeet: 0, raceAt, slots: DEFAULT_SLOTS.filter((x) => x.day < 5) });
      expect(s.env.target.strength).toBeUndefined();
      expect(s.env.target.plyo).toBeUndefined();
      expect(draftWeek(s).issues).toEqual([]);
    }
  }, 30000);
  it('800m 專項期練耐受，比賽期改練乳酸生成', () => {
    const types = (phase) => draftWeek(setup({ profile: 'm800', phase })).plan.flatMap((p) => p || []).map((o) => o.type);
    expect(types('SPP')).toContain('lactate_tolerance');
    expect(types('COMP')).toContain('lactate_production');
  });
  it('替代建議不會製造新的衝突，而且彼此不同', () => {
    const s = setup({ phase: 'SPP' });
    const r = draftWeek(s);
    s.slots.forEach((_, i) => {
      const list = suggestFor(i, { ...s, plan: r.plan });
      expect(list.length).toBeLessThanOrEqual(3);
      for (const x of list) {
        const next = evaluate(r.plan.map((p, k) => (k === i ? x.item : p)), s.slots, s.env.target, contextOf(s.env));
        expect(next.issues).toEqual([]);
        expect(next.key).toBeLessThanOrEqual(4);
      }
    });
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

describe('寫回週課表與長期使用', () => {
  const build = (opts) => {
    const s = setup(opts);
    const r = draftWeek(s);
    const plan = normalizeWeeklyPlan(writeDraft(buildWeeklyTemplate('clean_empty'), s.slots, r.plan, {}, { profile: s.env.profile, groupIds: groupIdsFor(s.env.profile) }));
    return { s, r, plan: { ...plan, periodization: { phase: s.env.phase, weekInPhase: s.env.weekInPhase, target: s.env.target, light: s.env.light } } };
  };
  it('存檔再讀回來，份數與時間不變', () => {
    for (const profile of PROFILE_IDS) {
      const { r, plan } = build({ profile });
      const again = readWeek(normalizeWeeklyPlan(JSON.parse(JSON.stringify(plan))), new Map(), { groupIds: groupIdsFor(profile) });
      const got = evaluate(again.contents, again.slots, {}).got;
      for (const [q, v] of Object.entries(r.got)) expect(got[q], `${profile} ${q}`).toBeCloseTo(v, 5);
    }
  });
  it('每堂都能換算成選手看得到的課表', () => {
    const { plan } = build({ profile: 'horizontal', phase: 'SPP' });
    const blocks = plan.days.flatMap((d) => d.sessions).flatMap((x) => x.blocks).filter((b) => b.content);
    expect(blocks.length).toBeGreaterThan(4);
    for (const b of blocks) expect(resolvePlanWorkout(b, new Map()).segments.length).toBeGreaterThan(0);
  });
  it('連續 14 週：每週都沒有衝突，量的增加不超過設定', () => {
    const competitions = [{ id: 'm', name: '賽', date: '2027-03-20' }];
    const sheets = [];
    const assignments = [];
    const start = Date.parse('2026-12-14T00:00:00Z');
    for (let w = 0; w < 14; w += 1) {
      const weekStart = new Date(start + w * 7 * 86400000).toISOString().slice(0, 10);
      const prev = previousSheets(sheets, assignments, weekStart, ['a']);
      const season = phaseForWeek(weekStart, competitions, prev);
      const weekInPhase = weekInPhaseOf(season.phase, weekStart, prev);
      const history = historyOf(prev, new Map(), { weekStart, athletes: [], groupIds: ['sprint'] });
      const race = season.weeksToMeet === 0;
      const s = setup({ profile: 's200', phase: season.phase, weekInPhase, weeksToMeet: season.weeksToMeet, history, raceAt: race ? 5 * 24 + 8 : null, slots: race ? DEFAULT_SLOTS.filter((x) => x.day < 5) : DEFAULT_SLOTS });
      const r = draftWeek(s);
      expect(r.issues, weekStart).toEqual([]);
      const plan = writeDraft(buildWeeklyTemplate('clean_empty'), s.slots, r.plan, {}, { profile: 's200', groupIds: ['sprint'] });
      sheets.push({ id: `w${w}`, weekStart, payload: normalizeWeeklyPlan({ ...plan, periodization: { phase: season.phase, weekInPhase, target: s.env.target, light: s.env.light } }) });
      assignments.push({ athleteId: 'a', sheetId: `w${w}`, weekStart });
    }
    expect(sheets.map((x) => x.payload.periodization.phase)).toEqual([...Array(5).fill('GPP'), ...Array(5).fill('SPP'), ...Array(4).fill('COMP')]);
  }, 60000);
  it('總量不超過參考週加上帶過來的部分', () => {
    const t = weekTarget({ profile: 's100', phase: 'GPP', weekInPhase: 3, slots: timed(DEFAULT_SLOTS), history: { avgDose: 3 } });
    expect(t.doses).toBeLessThanOrEqual(3 * LIMITS.weeklyRise * LIMITS.wave[2] + 1e-9);
    expect(REFERENCE_WEEKS.s100.GPP.speed).toBe(1);
  });
});
