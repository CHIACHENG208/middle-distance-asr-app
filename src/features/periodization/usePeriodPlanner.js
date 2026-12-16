import { useDeferredValue, useMemo } from 'react';
import { LIMITS, QUALITIES } from '../../engine/core/periodization/periodRules';
import { normalizePeriodSettings, weightsOf } from '../../engine/core/periodization/periodSettings';
import { contextOf, draftWeek, evaluate, hoursOfStart, suggestFor, weekTarget } from '../../engine/core/periodization/weekPlanner';
import { blocksFromItems, nameOf, readWeek, typeLabel, writeDraft } from '../../engine/core/periodization/planReader';
import { examIn, fracOf, groupIdsFor, historyOf, phaseForWeek, previousSheets, profileFromAthletes, weekInPhaseOf } from '../../engine/core/periodization/periodContext';

const DAY = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'];
const when = (s) => `${DAY[s.day]} ${s.start}`;
const round = (n) => Math.round(n * 10) / 10;

/** 有內容、而且不是系統排的時段，就是教練的決定 */
const isCoachSession = (s) => !s.auto && (s.blocks || []).some((b) => b.workoutId || b.run || b.content || (b.mode === 'custom' && !['warmup', 'cooldown', 'aux'].includes(b.category) && b.customTitle?.trim()));

/** 教練排好的課放進選定的時段；時間差 2 小時以上就另外算一堂 */
function mergeSlots(chosen, plan) {
  const slots = chosen.map((s) => ({ ...s }));
  plan.days.forEach((d, day) => d.sessions.forEach((session, k) => {
    if (!isCoachSession(session)) return;
    const { start, lenMin } = readWeek({ days: [{ sessions: [session] }] }, new Map()).slots[0];
    const at = hoursOfStart(day, start);
    const match = slots.find((s) => s.day === day && !s.session && Math.abs(hoursOfStart(day, s.start) - at) < 2);
    if (match) Object.assign(match, { start, lenMin, session, ref: [day, k] });
    else slots.push({ day, start, lenMin, session, ref: [day, k] });
  }));
  return slots.map((s) => ({ ...s, at: hoursOfStart(s.day, s.start) })).sort((a, b) => a.at - b.at);
}

export function usePeriodPlanner({ weekStart, plan, athletes, workouts, sheets, assignments, competitions, appConfig, onChangePlan }) {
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
  const season = useMemo(() => phaseForWeek(weekStart, competitions, previous), [weekStart, competitions, previous]);
  const phase = own.phase || season.phase;
  const weekInPhase = own.weekInPhase || weekInPhaseOf(phase, weekStart, previous);
  const weights = useMemo(() => own.weights || weightsOf(settings, profile, phase), [own.weights, settings, profile, phase]);
  const chosen = own.slots || settings.slots;
  const groupIds = groupIdsFor(profile);
  const history = useMemo(
    () => historyOf(previous, workoutMap, { weekStart, athletes, groupIds: groupIdsFor(profile) }),
    [previous, workoutMap, weekStart, athletes, profile]
  );
  const exam = examIn(weekStart, appConfig?.exam_weeks);
  // 教練自己換了階段時，不再套用賽程算出來的減量
  const auto = phase === season.phase;
  const weeksToMeet = auto ? season.weeksToMeet : null;
  const raceDay = auto && season.weeksToMeet === 0 && season.meet ? (new Date(`${season.meet.date}T00:00:00Z`).getUTCDay() + 6) % 7 : null;

  const env = useMemo(() => {
    const open = chosen.filter((s) => raceDay === null || s.day < raceDay);
    const t = weekTarget({ profile, phase, weekInPhase, weeksToMeet, afterMeet: auto && season.afterMeet, exam: Boolean(exam), weights, slots: open, history });
    return {
      profile, phase, weekInPhase, weights, target: t.target, light: t.light, wave: t.wave, doses: t.doses,
      frac: fracOf(weekInPhase, { light: t.light, hold: history.hold }),
      keyCap: own.keyCap || settings.keyCap, fixed: history.fixed, recent: history.recent,
      raceAt: raceDay === null ? null : raceDay * 24 + 8,
      fill: t.wave < 0.6 ? 0.3 : t.light ? 0.6 : 1,
    };
  }, [chosen, raceDay, profile, phase, weekInPhase, weeksToMeet, auto, season.afterMeet, exam, weights, history, own.keyCap, settings.keyCap]);

  const deferred = useDeferredValue(plan);
  const read = useMemo(() => readWeek(deferred, workoutMap, { groupIds: groupIdsFor(profile) }), [deferred, workoutMap, profile]);
  const review = useMemo(() => evaluate(read.contents, read.slots, env.target, contextOf(env)), [read, env]);

  const setPeriod = (patch) => onChangePlan({ ...plan, ...(patch.phase ? { targetPhase: patch.phase } : {}), periodization: { ...own, ...patch } });

  const makeDraft = () => {
    const slots = mergeSlots(chosen, plan).filter((s) => s.session || raceDay === null || s.day < raceDay);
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

  const suggest = (index) => {
    const slot = read.slots[index];
    if (!slot) return [];
    if (env.raceAt !== null && slot.at >= raceDay * 24) return [];
    return suggestFor(index, { plan: read.contents, slots: read.slots, env }).map((r) => ({ ...r, why: whyOf(r.item, env.target, reviewWithout(index)) }));
  };
  const reviewWithout = (index) => evaluate(read.contents.map((c, i) => (i === index ? [] : c)), read.slots, env.target, contextOf(env)).got;

  const applySuggestion = (index, item) => {
    const slot = read.slots[index];
    onChangePlan({
      ...plan,
      days: plan.days.map((d, day) => (day !== slot.day ? d : {
        ...d,
        sessions: d.sessions.map((s, k) => (k === slot.sessionIndex ? { ...s, auto: false, blocks: blocksFromItems(item, { profile, groupIds }) } : s)),
      })),
    });
  };

  return {
    settings, season, profile, phase, weekInPhase, weights, chosen, env, exam, history, previous, raceDay, weeksToMeet,
    others: fromAthletes.others.concat(own.profile && fromAthletes.profile && own.profile !== fromAthletes.profile ? [{ id: fromAthletes.profile, names: [] }] : []).filter((o) => o.id !== profile),
    read, review, notes: notesOf(review, env), setPeriod, makeDraft, suggest, applySuggestion,
    hasContent: read.contents.some((c) => c.length),
  };
}

function whyOf(item, target, got) {
  const reasons = item
    .map((o) => ({ q: o.quality, gap: (target[o.quality] || 0) - (got[o.quality] || 0) }))
    .filter((x) => x.gap > 0.2)
    .map((x) => `${QUALITIES[x.q].label}還差 ${round(x.gap)} 份`);
  return reasons.join('、') || '和前後的課間隔足夠';
}

/** 最多三件事，重要的在前面 */
function notesOf(review, env) {
  const out = [];
  for (const i of review.issues) {
    const from = `${i.from.i === undefined ? '上' : ''}${when({ day: ((Math.floor(i.from.at / 24) % 7) + 7) % 7, start: clock(i.from.at) })}「${typeLabel(i.from.o)}」`;
    if (i.to.race) out.push({ level: 3, text: `${from}離比賽只有 ${Math.round(i.gap)} 小時，建議至少 ${i.need} 小時。` });
    else out.push({ level: 3, text: `${from}到${when({ day: Math.floor(i.to.at / 24), start: clock(i.to.at) })}「${typeLabel(i.to.o)}」只隔 ${Math.round(i.gap)} 小時，建議 ${i.need} 小時。` });
  }
  if (review.key > env.keyCap) out.push({ level: 3, text: `硬課 ${review.key} 堂，超過你設定的 ${env.keyCap} 堂。` });
  else if (review.key > LIMITS.keySoft) out.push({ level: 1, text: `硬課 ${review.key} 堂，在上限內；這週請多留意疲勞與痠痛回報。` });
  if (review.days > 7 - LIMITS.restDays) out.push({ level: 2, text: '這週沒有完整休息日。' });
  const diff = Object.keys({ ...env.target, ...review.got }).map((q) => ({ q, d: (env.target[q] || 0) - (review.got[q] || 0) }));
  for (const { q, d } of diff.filter((x) => x.d > 0.4).sort((a, b) => b.d - a.d)) out.push({ level: 1, text: `${QUALITIES[q].label}還差約 ${round(d)} 份。` });
  for (const { q, d } of diff.filter((x) => x.d < -0.8).sort((a, b) => a.d - b.d)) out.push({ level: 1, text: `${QUALITIES[q].label}比目標多約 ${round(-d)} 份。` });
  return out.sort((a, b) => b.level - a.level);
}
const clock = (at) => {
  const h = ((at % 24) + 24) % 24;
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
};

export { DAY, when, nameOf, round };
