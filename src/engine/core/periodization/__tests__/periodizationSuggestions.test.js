import { describe, expect, it } from 'vitest';
import { buildWeeklyTemplate, normalizeWeeklyPlan } from '../../../../data/defaultWeeklyPlan';
import { PHASES, PROFILE_IDS } from '../periodRules';
import { DEFAULT_SLOTS, normalizePeriodSettings } from '../periodSettings';
import { draftWeek, evaluate, contextOf } from '../weekPlanner';
import { applyChanges, readWeek } from '../planReader';
import { optionsFor } from '../sessionFactory';
import { boardOf, fixFor, isBasicLevel, libraryItems, nextSteps, swapOptions } from '../suggestions';
import { full, workouts } from './periodizationHelpers';

describe('排課建議', () => {
  const after = (st, changes) => {
    const next = st.contents.slice();
    for (const c of changes) next[c.i] = c.from !== undefined ? st.contents[c.from] : c.items || [];
    return evaluate(next, st.slots, st.env.target, contextOf(st.env));
  };

  it('換課：不製造新的衝突、不超過上限、方向不同，也會列出課表庫的課', () => {
    let fromLibrary = 0;
    for (const profile of ['s100', 's400', 'm1500', 'horizontal', 'triple', 'vertical', 'h400']) for (const phase of ['GPP', 'SPP']) {
      const s = full({ profile, phase });
      const st = { slots: s.slots, env: s.env, contents: draftWeek(s).plan.map((p) => p || []) };
      s.slots.forEach((_, i) => {
        const { system, library } = swapOptions(i, st);
        expect(new Set(system.map((o) => o.items.map((x) => x.quality).join())).size).toBe(system.length);
        fromLibrary += library.length;
        for (const o of [...system, ...library]) {
          const r = after(st, o.changes);
          expect(r.issues).toEqual([]);
          expect(r.key).toBeLessThanOrEqual(4);
        }
      });
    }
    expect(fromLibrary).toBeGreaterThan(20);
  });

  it('從空白開始照「接下來」一堂一堂排，最後接近自動排的進度', () => {
    for (const profile of ['s100', 'm800', 'horizontal', 'triple']) {
      const s = full({ profile });
      const st = { slots: s.slots, env: s.env, contents: s.slots.map(() => []) };
      for (let n = 0; n < 12; n += 1) {
        const [first] = nextSteps(st, 3);
        if (!first) break;
        expect(st.contents[first.i]).toEqual([]);
        st.contents[first.i] = first.items;
      }
      const r = evaluate(st.contents, st.slots, st.env.target, contextOf(st.env));
      expect(r.issues).toEqual([]);
      expect(Math.max(...Object.keys(st.env.target).map((q) => st.env.target[q] - (r.got[q] || 0)))).toBeLessThan(1.1);
    }
  });

  it('間隔不夠、高強度太多時，給得出真的能解決的改法', () => {
    const s = full({ phase: 'SPP' });
    const speed = optionsFor('speed_endurance', { profile: 's100', phase: 'SPP', maxMin: 40 })[0];
    const st = { slots: s.slots, env: s.env, contents: s.slots.map((_, i) => ([2, 3].includes(i) ? [speed] : [])) };
    const now = evaluate(st.contents, st.slots, st.env.target, contextOf(st.env));
    expect(now.issues.length).toBeGreaterThan(0);
    const fix = fixFor({ kind: 'gap', slots: [2, 3] }, st);
    expect(after(st, fix.changes).issues.length).toBeLessThan(now.issues.length);
    expect(fix.text).toContain('移到'); // 先換時間，不先刪課

    const many = { ...st, env: { ...st.env, keyCap: 2 }, contents: s.slots.map((_, i) => ([0, 3, 7].includes(i) ? [speed] : [])) };
    const cut = fixFor({ kind: 'key' }, many);
    expect(after(many, cut.changes).key).toBe(2);
  });

  it('跳高的課不會推薦給短跑和跳遠', () => {
    const names = (profile) => libraryItems(workouts, { profile, phase: 'SPP' }).map((x) => x[0].workoutId);
    expect(names('vertical').some((id) => /h\d/.test(id))).toBe(true);
    expect(names('horizontal').some((id) => /-?h0\d$/.test(id))).toBe(false);
    expect(names('s100').some((id) => /-?[hl]0\d$/.test(id))).toBe(false);
  });

  it('三級跳沒單獨調過比重時，沿用教練調好的跳遠比重', () => {
    const horizontal = { GPP: { speed: 40, tech: 60 } };
    expect(normalizePeriodSettings({ weights: { horizontal } }).weights.triple).toEqual(horizontal);
    const triple = { GPP: { speed: 70, tech: 30 } };
    expect(normalizePeriodSettings({ weights: { horizontal, triple } }).weights.triple).toEqual(triple);
  });

  it('初學重訓不排上搏、硬舉與 %1RM，依年級自動判斷', () => {
    for (const profile of PROFILE_IDS) for (const { id: phase } of PHASES) for (const weekInPhase of [1, 2, 4, 6, 9]) {
      for (const type of ['strength', 'plyo']) for (const o of optionsFor(type, { profile, phase, weekInPhase, maxMin: 40, basic: true })) {
        for (const it of o.blocks.flatMap((b) => b.items)) {
          expect(it.name).not.toMatch(/上搏|高拉|硬舉|1\/4 蹲|下落跳|單腳 Pogo/);
          expect(it.loadMode === 'pct_1rm').toBe(false);
        }
      }
    }
    const grades = (...g) => g.map((grade) => ({ grade }));
    expect(isBasicLevel('auto', grades('國一', '國二', '國三'))).toBe(true);
    expect(isBasicLevel('auto', grades('國三', '國三', '國一'))).toBe(false);
    expect(isBasicLevel('trained', grades('國一'))).toBe(false);
  });

  it('套用建議只動指定的時段，對調時整堂內容一起走', () => {
    const plan = normalizeWeeklyPlan(buildWeeklyTemplate('gpp_pyramidal'));
    const map = new Map(workouts.map((w) => [w.id, w]));
    const board = boardOf(readWeek(plan, map), DEFAULT_SLOTS);
    const filled = board.slots.map((s, i) => i).filter((i) => board.contents[i].length);
    const [a, b] = filled;
    const next = applyChanges(plan, board.slots, [{ i: a, from: b }, { i: b, from: a }], { profile: 'm1500', groupIds: ['distance'] });
    const blocks = (p, s) => p.days[s.day].sessions.find((x) => x.id === s.id).blocks;
    expect(blocks(next, board.slots[a])).toEqual(blocks(plan, board.slots[b]));
    expect(blocks(next, board.slots[b])).toEqual(blocks(plan, board.slots[a]));
    plan.days.forEach((d, i) => { if (![board.slots[a].day, board.slots[b].day].includes(i)) expect(next.days[i]).toBe(d); });

    const free = board.slots.findIndex((s) => !s.exists);
    if (free >= 0) {
      const moved = applyChanges(plan, board.slots, [{ i: a, from: free }, { i: free, from: a }], { profile: 'm1500', groupIds: ['distance'] });
      const count = (p) => p.days.reduce((n, d) => n + d.sessions.length, 0);
      expect(count(moved)).toBe(count(plan));
      expect(moved.days.every((d) => d.sessionCount === d.sessions.length)).toBe(true);
    }
  });
});
