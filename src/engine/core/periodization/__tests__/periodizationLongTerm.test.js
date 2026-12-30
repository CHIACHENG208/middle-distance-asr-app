import { describe, expect, it } from 'vitest';
import { resolvePlanWorkout } from '../../../../features/workouts/planBlocks';
import { buildWeeklyTemplate, normalizeWeeklyPlan } from '../../../../data/defaultWeeklyPlan';
import { LIMITS, PROFILE_IDS, REFERENCE_WEEKS } from '../periodRules';
import { DEFAULT_SLOTS } from '../periodSettings';
import { draftWeek, evaluate, weekTarget } from '../weekPlanner';
import { readWeek, writeDraft } from '../planReader';
import { groupIdsFor, historyOf, phaseForWeek, previousSheets, weekInPhaseOf } from '../periodContext';
import { setup, timed } from './periodizationHelpers';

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
