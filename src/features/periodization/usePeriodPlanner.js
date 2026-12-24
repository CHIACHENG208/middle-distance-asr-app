import { useDeferredValue, useMemo } from 'react';
import { LIMITS, PHASES, QUALITIES } from '../../engine/core/periodization/periodRules';
import { normalizePeriodSettings, weightsOf } from '../../engine/core/periodization/periodSettings';
import { contextOf, draftWeek, evaluate, weekTarget } from '../../engine/core/periodization/weekPlanner';
import { applyChanges, mergeSlots, nameOf, readWeek, typeLabel, writeDraft } from '../../engine/core/periodization/planReader';
import { amount, boardOf, fixFor, isBasicLevel, libraryItems, moveOptions, nextSteps, swapOptions, whenOf } from '../../engine/core/periodization/suggestions';
import { examIn, fracOf, groupIdsFor, historyOf, phaseForWeek, previousSheets, profileFromAthletes, weekInPhaseOf } from '../../engine/core/periodization/periodContext';
import { applyRaceDose, raceDoseOfWeek, raceLoads } from '../../engine/core/periodization/raceDose';
import { levelsOfType, overlapOf } from '../../engine/core/fatigueModel';
import { isPbMode, resolvePbSpeed } from '../../engine/core/pbIntensity';
import {
  detectAthletePeriodDivergence,
  detectStopPracticeDays,
  detectWeekMeets,
  filterCompetitionsForScope,
  profileToBlockGroupId,
  resolveCustomBlockForWeek,
} from './customPeriodBlocks';

const DAY = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
const round = (n) => Math.round(n * 10) / 10;

export function usePeriodPlanner({ weekStart, meets = [], plan, athletes, workouts, sheets, assignments, competitions, appConfig, savedPhase = null, onChangePlan }) {
  const settings = useMemo(() => normalizePeriodSettings(appConfig?.period_settings), [appConfig?.period_settings]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const own = plan.periodization || {};
  const athleteKey = athletes.map((a) => a.id).join();

  const previous = useMemo(
    () => previousSheets(sheets, assignments, weekStart, athletes.map((a) => a.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sheets, assignments, weekStart, athleteKey]
  );
  const fromAthletes = useMemo(() => profileFromAthletes(athletes), [athletes]);
  const profile = own.profile || fromAthletes.profile || 's100';
  const blockGroupId = useMemo(() => profileToBlockGroupId(profile), [profile]);
  const checkedAthleteIds = useMemo(
    () => (Array.isArray(athletes) ? athletes.map((a) => a.id).filter(Boolean) : []),
    [athletes]
  );
  const scopedCompetitions = useMemo(
    () =>
      filterCompetitionsForScope(competitions, {
        groupId: blockGroupId,
        athleteIds: checkedAthleteIds,
      }),
    [competitions, blockGroupId, checkedAthleteIds]
  );
  const customBlock = useMemo(
    () =>
      settings.phaseMode === 'custom'
        ? resolveCustomBlockForWeek(weekStart, settings.customBlocks, {
            groupId: blockGroupId,
            athleteIds: checkedAthleteIds,
          })
        : null,
    [settings.phaseMode, settings.customBlocks, weekStart, blockGroupId, checkedAthleteIds]
  );
  const periodDivergence = useMemo(
    () =>
      detectAthletePeriodDivergence(
        weekStart,
        settings.phaseMode === 'custom' ? settings.customBlocks : [],
        competitions,
        athletes
      ),
    [weekStart, settings.phaseMode, settings.customBlocks, competitions, athletes]
  );
  const season = useMemo(
    () => phaseForWeek(weekStart, scopedCompetitions, previous, { customBlock }),
    [weekStart, scopedCompetitions, previous, customBlock]
  );
  // 已發布的舊課表沒有週期設定時，用它當時標的階段；若有自訂週期區塊則優先對齊自訂區塊
  const phase = own.phase || (customBlock ? customBlock.plannerPhase : PHASES.some((p) => p.id === savedPhase) ? savedPhase : season.phase);
  const weekInPhase = own.weekInPhase || (customBlock ? customBlock.weekInPhase : weekInPhaseOf(phase, weekStart, previous));
  const weights = useMemo(() => own.weights || weightsOf(settings, profile, phase), [own.weights, settings, profile, phase]);
  const chosen = own.slots || settings.slots;
  const groupIds = groupIdsFor(profile);
  const history = useMemo(
    () => historyOf(previous, workoutMap, { weekStart, athletes, groupIds: groupIdsFor(profile) }),
    [previous, workoutMap, weekStart, athletes, profile]
  );
  const exam = examIn(weekStart, appConfig?.exam_weeks);
  const weekMeets = useMemo(
    () => detectWeekMeets(weekStart, scopedCompetitions),
    [weekStart, scopedCompetitions]
  );
  const stopPractice = useMemo(
    () =>
      detectStopPracticeDays(weekStart, appConfig?.team_calendar_events, {
        groupId: blockGroupId,
        athleteIds: checkedAthleteIds,
      }),
    [weekStart, appConfig?.team_calendar_events, blockGroupId, checkedAthleteIds]
  );
  // 教練自己換了階段時，不再套用賽程算出來的減量
  const auto = phase === season.phase;
  const weeksToMeet = customBlock
    ? customBlock.taperWeeksLeft
    : auto
      ? season.weeksToMeet
      : null;
  const raceDay =
    auto && season.weeksToMeet === 0 && season.meet
      ? (new Date(`${season.meet.date}T00:00:00Z`).getUTCDay() + 6) % 7
      : weekMeets.primaryAMeet
        ? weekMeets.primaryAMeet.dayIndex
        : null;
  // B 級熱身賽微週期避峰：不強制整週大減量，但比賽當日不排常規訓練、賽前 48–72h 避開高強度／最大肌力
  const effectiveRaceAt =
    raceDay !== null ? raceDay * 24 + 8 : weekMeets.firstBMeetAt;
  const isSlotDayOpen = (day) => {
    if (stopPractice.daySet.has(day)) return false;
    if (raceDay !== null && day >= raceDay) return false;
    if (weekMeets.bMeetDaySet.has(day)) return false;
    return true;
  };

  // B 級賽以賽代練：比賽抵掉這週的份數。A 級賽那週已經減量，再扣就沒有賽前喚醒的課了
  const raceWeek = useMemo(() => raceDoseOfWeek(meets, checkedAthleteIds, weekStart), [meets, checkedAthleteIds, weekStart]);
  const races = useMemo(() => raceLoads(meets, checkedAthleteIds, weekStart), [meets, checkedAthleteIds, weekStart]);
  const canCount = raceDay === null && raceWeek.enough;
  const raceDose = useMemo(() => (canCount && own.countRace !== false ? own.raceDose || raceWeek.dose : {}), [canCount, own.countRace, own.raceDose, raceWeek]);

  const basic = isBasicLevel(settings.strengthLevel, athletes);
  const library = useMemo(() => libraryItems(workouts, { profile, phase, basic }), [workouts, profile, phase, basic]);

  const env = useMemo(() => {
    const open = chosen.filter((s) => isSlotDayOpen(s.day));
    const t = weekTarget({
      profile,
      phase,
      weekInPhase,
      weeksToMeet,
      afterMeet: customBlock ? customBlock.afterMeet : auto && season.afterMeet,
      exam: Boolean(exam),
      weights,
      slots: open,
      history,
      customWave: customBlock ? customBlock.waveMultiplier : null,
    });
    return {
      basic, library,
      profile, phase, weekInPhase, weights, target: applyRaceDose(t.target, raceDose), light: t.light, wave: t.wave, doses: t.doses,
      frac: fracOf(weekInPhase, { light: t.light, hold: history.hold }),
      keyCap: own.keyCap || settings.keyCap, fixed: [...history.fixed, ...races], recent: history.recent,
      raceAt: effectiveRaceAt,
      fill: t.wave < 0.6 ? 0.3 : t.light ? 0.6 : 1,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, raceDay, effectiveRaceAt, weekMeets, stopPractice, customBlock, profile, phase, weekInPhase, weeksToMeet, auto, season.afterMeet, exam, weights, history, own.keyCap, settings.keyCap, basic, library, raceDose, races]);

  const deferred = useDeferredValue(plan);
  const read = useMemo(() => readWeek(deferred, workoutMap, { groupIds: groupIdsFor(profile) }), [deferred, workoutMap, profile]);
  const board = useMemo(() => boardOf(read, chosen, { raceDay }), [read, chosen, raceDay]);
  const state = useMemo(() => ({ slots: board.slots, contents: board.contents, env }), [board, env]);
  const review = useMemo(() => evaluate(board.contents, board.slots, env.target, contextOf(env)), [board, env]);
  const hasContent = read.contents.some((c) => c.length);
  const notes = useMemo(() => (hasContent ? notesOf(review, state) : []), [hasContent, review, state]);
  const conflicts = useMemo(() => new Set(review.issues.flatMap((i) => [i.from.i, i.to.i]).filter((i) => i !== undefined)), [review]);
  const missingPb = useMemo(() => missingPbOf(read.contents, workoutMap, athletes), [read, workoutMap, athletes]);

  const setPeriod = (patch) => onChangePlan({ ...plan, ...(patch.phase ? { targetPhase: patch.phase } : {}), periodization: { ...own, ...patch } });

  const makeDraft = () => {
    const slots = mergeSlots(chosen, plan).filter((s) => s.session || isSlotDayOpen(s.day));
    const locked = {};
    slots.forEach((s, i) => {
      if (s.session) locked[i] = readWeek({ days: [{ sessions: [s.session] }] }, workoutMap, { groupIds }).contents[0];
    });
    const result = draftWeek({ slots, env, locked });
    const next = writeDraft(plan, slots, result.plan, locked, { profile, groupIds });
    onChangePlan({
      ...next,
      targetPhase: phase,
      periodization: { ...own, profile, phase, weekInPhase, weights, slots: chosen, target: env.target, light: env.light, weeksToMeet },
    });
    return { placed: result.plan.filter((p) => p?.length).length, lockedCount: Object.keys(locked).length, empty: result.plan.filter((p, i) => !p?.length && !locked[i]).length };
  };

  const open = (i) => board.slots[i] && isSlotDayOpen(board.slots[i].day);
  const apply = (changes) => onChangePlan(applyChanges(plan, board.slots, changes, { profile, groupIds }));

  return {
    settings, season, customBlock, periodDivergence, scopedCompetitions, checkedAthleteIds, weekMeets, stopPractice, raceWeek, raceDose, canCountRace: canCount, countRace: own.countRace !== false, profile, phase, weekInPhase, weights, chosen, env, exam, history, previous, raceDay, weeksToMeet,
    others: fromAthletes.others.concat(own.profile && fromAthletes.profile && own.profile !== fromAthletes.profile ? [{ id: fromAthletes.profile, names: [] }] : []).filter((o) => o.id !== profile),
    basic, read, board, review, notes, conflicts, missingPb, hasContent, ready: athletes.length > 0, setPeriod, makeDraft, apply,
    swap: (i) => (athletes.length && open(i) ? swapOptions(i, state) : { system: [], library: [] }),
    moves: (i) => moveOptions(i, state).filter((m) => open(m.j)),
    next: (count) => (athletes.length ? nextSteps(state, count) : []),
    fix: (problem) => fixFor(problem, state),
  };
}

/** 用到某項 PB 強度、但選手沒有那項成績：看不到目標秒數 */
function missingPbOf(contents, workoutMap, athletes) {
  const blocks = contents.flat().flatMap((o) => o.blocks || []);
  const modes = [...new Set(blocks.flatMap((b) => [b.intensityMode, ...(b.steps || []).map((s) => s.intensityMode)]).filter(isPbMode))];
  const out = new Map();
  for (const a of athletes) {
    const lacking = modes.map((m) => resolvePbSpeed(m, a)).filter((r) => !r.v && r.event).map((r) => r.event);
    if (lacking.length) out.set(a.id, { athlete: a, events: [...new Set(lacking)] });
  }
  return [...out.values()];
}

/** 要注意的事，重要的在前面；problem 交給 fixFor 找解法 */
/** 為什麼要隔開：兩堂都很操同一個地方才說，不然只講時數 */
function whyClose(a, b) {
  const both = overlapOf({ levels: levelsOfType(a.type) }, { levels: levelsOfType(b.type) }).map((k) => k.label);
  return both.length ? `兩堂都很操${both.join('、')}。` : '';
}

function notesOf(review, { env, slots }) {
  const out = [];
  const seen = new Set();
  for (const i of review.issues) {
    const from = i.from.o.race
      ? `${i.from.at < 0 ? '上' : ''}${DAY[pastSlot(i.from.at).day]}${i.from.o.name}`
      : `${i.from.i === undefined ? '上週' : ''}${whenOf(i.from.i === undefined ? pastSlot(i.from.at) : slots[i.from.i])}「${typeLabel(i.from.o)}」`;
    const text = i.to.race
      ? `${from}離比賽只有 ${Math.round(i.gap)} 小時，建議至少 ${i.need} 小時。`
      : `${from}到${whenOf(slots[i.to.i])}「${typeLabel(i.to.o)}」只隔 ${Math.round(i.gap)} 小時，建議 ${i.need} 小時。${whyClose(i.from.o, i.to.o)}`;
    const key = `${i.from.i ?? i.from.at}-${i.to.i}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ level: 3, text, problem: { kind: 'gap', slots: [i.from.i, i.to.i].filter((x) => x !== undefined) } });
  }
  if (review.key > env.keyCap) out.push({ level: 3, text: `高強度課 ${review.key} 堂，超過你設定的 ${env.keyCap} 堂。`, problem: { kind: 'key' } });
  else if (review.key > LIMITS.keySoft) out.push({ level: 1, text: `高強度課 ${review.key} 堂，在上限內；這週多留意疲勞和痠痛回報。` });
  if (review.days > 7 - LIMITS.restDays) out.push({ level: 2, text: '這週沒有完整休息日。', problem: { kind: 'rest' } });
  const diff = [...new Set([...Object.keys(env.target), ...Object.keys(review.got)])].map((q) => ({ q, d: (env.target[q] || 0) - (review.got[q] || 0) }));
  for (const { q, d } of diff.filter((x) => x.d > 0.4).sort((a, b) => b.d - a.d)) out.push({ level: 1, text: `${QUALITIES[q].label}還差${amount(d)}。`, short: true, problem: { kind: 'amount', q } });
  for (const { q, d } of diff.filter((x) => (env.target[x.q] || QUALITIES[x.q].hard) && x.d < (QUALITIES[x.q].hard ? -0.8 : -1.5)).sort((a, b) => a.d - b.d)) out.push({ level: 1, text: `${QUALITIES[q].label}比目標多${amount(d)}。`, problem: { kind: 'amount', q } });
  return out.sort((a, b) => b.level - a.level);
}
function pastSlot(at) {
  const h = ((at % 24) + 24) % 24;
  return { day: ((Math.floor(at / 24) % 7) + 7) % 7, start: `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}` };
}

export { DAY, nameOf, round };
