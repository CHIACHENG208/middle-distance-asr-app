import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { normalizeWorkoutToV2 } from '../../domain/workouts/workoutAdapter';
import { summarizeWorkoutPlan } from '../../domain/workouts/workoutModel';
import { dayPlansOf, resolvePlanWorkout } from '../../domain/workouts/planBlocks';
import { buildSessionResult, resultDraft } from './sessionResult';
import SessionResultSection from './sections/SessionResultSection';
import { useAthleteGear } from '../gear/useAthleteGear';
import { buildShoeOptions, mergeGearList } from '../gear/gearModel';
import {
  buildPayload,
  computeExternalLoad,
  createDraft,
  validateDraft,
  withPreAnswers,
} from './checkinModel';
import TrainingSection, { DistanceField } from './sections/TrainingSection';
import PainSection from './sections/PainSection';
import ExternalLoadSection from './sections/ExternalLoadSection';
import { isReportedLog } from './reportedLog';
import { readCheckinDraft, writeCheckinDraft } from './checkinDraft';
import NoteSection from './sections/NoteSection';
import { useTracking } from '../checkin-tracking/useTracking';
import ExtrasSection from './sections/ExtrasSection';
import { useCopy } from '../site-copy/useCopy';

// 回報表單的容器：只負責狀態、必填檢查與送出，各區塊的畫面在 sections/
// 痛點或回報寫入失敗時，給選手一句能理解、知道下一步的話
function describeSaveError(err) {
  if (err?.code === 'PAIN_TABLE_MISSING') return '痛點現在存不進去，回報還沒送出。請告訴教練。';
  return '沒有送出去。你填的還在，再按一次送出；還是不行就直接跟教練說。';
}

/** date：從日誌的「補寫」進來時是那一天，沒有就是今天。afterSave：送出後要去哪裡，沒有就回今天頁 */
export default function CheckinForm({ athlete, locked, date = '', afterSave = null }) {
  const t = useCopy();
  const { session, appConfig, workouts, getAthleteWeeklySheet, submitAthleteCheckin, savePain } = useApp();
  const navigate = useNavigate();
  const groupId = athlete?.groupId || 'distance';
  const hasExternal = groupId === 'jumps' || groupId === 'sprint';
  const shoeOptions = appConfig.shoe_options || [];
  const { rows: athleteGear, addShoe } = useAthleteGear(athlete?.id);

  const realToday = useMemo(() => todayTaipei(), []);
  const todayIso = date || realToday; // 要填的那一天
  const todayCheck = todayIso === realToday ? athlete?.todayCheck : null; // 今天的身體狀況不能帶到補寫的那天
  const existingTodayLog = useMemo(
    () => (athlete?.trainingLog || []).find((l) => l && l.source === 'Manual' && l.date === todayIso) || null,
    [athlete?.trainingLog, todayIso]
  );
  const todayGarminLog = useMemo(
    () =>
      (athlete?.trainingLog || []).find(
        (l) => l && l.source !== 'Manual' && l.date === todayIso && (Number(l.durationMin) > 0 || Number(l.distanceKm) > 0)
      ) || null,
    [athlete?.trainingLog, todayIso]
  );

  const [restored] = useState(() => readCheckinDraft(athlete?.id, todayIso)); // 上次填到一半的
  const [rawDraft, setDraft] = useState(() => {
    if (restored) return { ...createDraft({ athlete, today: todayIso }), ...restored };
    const base = createDraft({ athlete, today: todayIso });
    if (existingTodayLog) {
      return {
        ...base,
        durationMin: existingTodayLog.durationMin ? String(existingTodayLog.durationMin) : base.durationMin,
        cr10: existingTodayLog.cr10 ?? base.cr10,
        hooper: {
          sleep: existingTodayLog.hooperSleep ?? todayCheck?.sleep ?? base.hooper.sleep,
          fatigue: existingTodayLog.hooperFatigue ?? todayCheck?.fatigue ?? base.hooper.fatigue,
          doms: existingTodayLog.doms ?? todayCheck?.doms ?? base.hooper.doms,
          stress: existingTodayLog.hooperStress ?? todayCheck?.stress ?? base.hooper.stress,
        },
        // 不知道那天答過什麼就空著請他再答，不當成不痛
        hasPain: typeof todayCheck?.hasPain === 'boolean' ? todayCheck.hasPain : null,
        painSaved: todayCheck?.hasPain === true,
        redflags: todayCheck?.redflags || base.redflags,
        // 只改一格時，原本填的其他格要留著
        distanceKm: existingTodayLog.distanceKm ? String(existingTodayLog.distanceKm) : base.distanceKm,
        avgHr: existingTodayLog.avgHr ? String(existingTodayLog.avgHr) : base.avgHr,
        shoeName: existingTodayLog.shoeName || base.shoeName,
        ...resultDraft(existingTodayLog.sessionResult),
        sleepHours: existingTodayLog.sleepHours ? String(existingTodayLog.sleepHours) : base.sleepHours,
      };
    }
    if (todayGarminLog) {
      return {
        ...base,
        durationMin: todayGarminLog.durationMin ? String(Math.round(Number(todayGarminLog.durationMin))) : base.durationMin,
        distanceKm: todayGarminLog.distanceKm ? String(todayGarminLog.distanceKm) : base.distanceKm,
        cr10: todayGarminLog.cr10 ?? base.cr10,
        // 已經把感覺補進手錶紀錄的，再打開來改不用重答
        ...(isReportedLog(todayGarminLog) ? {
          hooper: {
            sleep: todayGarminLog.hooperSleep ?? base.hooper.sleep,
            fatigue: todayGarminLog.hooperFatigue ?? base.hooper.fatigue,
            doms: todayGarminLog.doms ?? base.hooper.doms,
            stress: todayGarminLog.hooperStress ?? base.hooper.stress,
          },
          hasPain: typeof todayCheck?.hasPain === 'boolean' ? todayCheck.hasPain : base.hasPain,
          painSaved: todayCheck?.hasPain === true,
          redflags: todayCheck?.redflags || base.redflags,
          shoeName: todayGarminLog.shoeName || base.shoeName,
          ...resultDraft(todayGarminLog.sessionResult),
        } : {}),
      };
    }
    return base;
  });
  // 那天練前答過的四題跟著這筆一起存，不在這裡再問
  const answered = athlete?.todayCheck?.date === rawDraft.date ? athlete.todayCheck : (athlete?.preChecks || []).find((c) => c.date === rawDraft.date) || null;
  const draft = useMemo(() => withPreAnswers(rawDraft, answered), [rawDraft, answered]);
  const isCoach = session?.role === 'coach';
  const tracked = useTracking({ from: draft.date, to: draft.date, athleteId: athlete?.id, enabled: Boolean(athlete?.id && draft.date) });
  const savedNote = tracked.checkins.find((c) => c.date === draft.date)?.note || '';
  const isUpdatingToday = Boolean(existingTodayLog && draft.date === todayIso);
  const isMergingGarmin = Boolean(!existingTodayLog && todayGarminLog && draft.date === todayIso);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savedPain = useRef(new Set());
  const formRef = useRef(null);

  const mergedGear = useMemo(
    () => mergeGearList({ legacyGear: athlete?.gear, athleteGear, trainingLog: athlete?.trainingLog }),
    [athlete, athleteGear]
  );
  const shoeChoices = useMemo(() => buildShoeOptions(mergedGear, shoeOptions), [mergedGear, shoeOptions]);
  const errors = useMemo(() => validateDraft(draft), [draft]);
  const missingCount = Object.keys(errors).length;
  const external = useMemo(() => computeExternalLoad({ athlete, draft }), [athlete, draft]);

  // 彙算那天指派課表之計畫 PVL / HSSD_90（僅供選手主動點擊帶入，嚴守零預設原則）
  const plannedExternalRef = useMemo(() => {
    if (!athlete?.id || !getAthleteWeeklySheet) return null;
    const sheet = getAthleteWeeklySheet(athlete.id, getWeekStartMonday(draft.date));
    const dayPlan = sheet?.payload?.days?.[(new Date(`${draft.date}T12:00:00Z`).getUTCDay() + 6) % 7];
    if (!dayPlan) return null;
    const wkMap = new Map((workouts || []).map((w) => [w.id, w]));
    let plannedPvl = 0;
    let plannedHssd90 = 0;
    let plannedMinutes = 0;
    for (const s of dayPlan.sessions || []) {
      for (const b of s.blocks || []) {
        const wk = resolvePlanWorkout(b, wkMap);
        if (!wk) {
          plannedMinutes += Number(b.durationMin) || 0;
          continue;
        }
        const sum = summarizeWorkoutPlan(normalizeWorkoutToV2(wk));
        plannedPvl += sum.plannedPvl;
        plannedHssd90 += sum.plannedHssd90;
        plannedMinutes += Number(sum.estMinutes) || 0;
      }
    }
    return { plannedPvl, plannedHssd90, plannedMinutes: Math.round(plannedMinutes) };
  }, [athlete?.id, getAthleteWeeklySheet, workouts, draft.date]);

  // 回報日期那天的主課計畫；改日期就換成那一天
  const sessionPlans = useMemo(() => {
    if (!athlete?.id || !getAthleteWeeklySheet) return [];
    const sheet = getAthleteWeeklySheet(athlete.id, getWeekStartMonday(draft.date));
    const dayIndex = (new Date(`${draft.date}T12:00:00Z`).getUTCDay() + 6) % 7;
    return dayPlansOf(sheet?.payload?.days?.[dayIndex], new Map((workouts || []).map((w) => [w.id, w])), athlete);
  }, [athlete, getAthleteWeeklySheet, workouts, draft.date]);

  // 改以前那筆、那天又有好幾堂課時，用課名找回原本填的是哪一堂
  const result = useMemo(
    () => (draft.sessionPlanKey || !draft.resultTitle ? draft : { ...draft, sessionPlanKey: sessionPlans.find((p) => p.label === draft.resultTitle)?.key || '' }),
    [draft, sessionPlans]
  );

  useEffect(() => {
    return () => {
      window.__MDJH_FORM_DIRTY__ = false;
    };
  }, []);

  const dirty = useRef(Boolean(restored));
  useEffect(() => {
    if (dirty.current) writeCheckinDraft(athlete?.id, todayIso, rawDraft);
  }, [athlete?.id, todayIso, rawDraft]);

  const patch = (partial) => {
    window.__MDJH_FORM_DIRTY__ = true;
    dirty.current = true;
    setDraft((d) => ({ ...d, ...partial }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (locked || saving) return;
    if (missingCount > 0) {
      setShowErrors(true);
      // 直接捲到第一題還沒填的，不用自己往上找
      requestAnimationFrame(() => formRef.current?.querySelector('fieldset [role="alert"]')?.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      // 沒網路：痛的地方和整份回報一起存在手機，有網路自動傳。
      // 重送也不會成功的（沒有同意書等）就不送出整份回報，避免「回報成功、痛點卻消失」
      // 痛點存好、後面才失敗時，再按一次只送還沒存過的，不會變成兩筆
      const newPain = draft.hasPain === true ? draft.painEntries.filter((x) => !savedPain.current.has(x.uid)) : [];
      let painQueued = false;
      if (newPain.length > 0) {
        painQueued = (await savePain(athlete.id, draft.date, newPain)) === 'queued';
        newPain.forEach((x) => savedPain.current.add(x.uid));
      }
      window.__MDJH_FORM_DIRTY__ = false;
      await submitAthleteCheckin(athlete.id, {
        ...buildPayload({ draft, groupId, shoeChoices, external }),
        ...(isMergingGarmin && todayGarminLog?.id ? { mergeGarminLogId: todayGarminLog.id } : {}),
        sessionResult: buildSessionResult(sessionPlans, result),
        // 沒動過就不送，不會洗掉之前寫的
        ...(isCoach ? {} : { note: draft.note }),
        painQueued,
      });
      dirty.current = false;
      writeCheckinDraft(athlete.id, todayIso, null);
      // G1：回到今日頁時顯示「回報後得到什麼」的即時回饋
      if (afterSave) navigate(afterSave, { replace: true });
      else if (!date) navigate('/athlete/today', { state: { justCheckedIn: true, hadPain: draft.hasPain === true } });
    } catch (err) {
      setSaveError(describeSaveError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-8">
      {restored && <p className="text-sm text-muted">上次填到一半的還在，接著填就好。</p>}
      {(isUpdatingToday || (isMergingGarmin && isReportedLog(todayGarminLog))) && (
        <p className="text-sm text-muted">{date ? '這天填過了' : '今天填過了'}。改完再送出，會蓋掉原本那一筆。</p>
      )}
      {isMergingGarmin && todayGarminLog && !isReportedLog(todayGarminLog) && (
        <div className="text-sm text-muted">
          手錶有{date ? '這天' : '今天'}的紀錄（{Math.round(Number(todayGarminLog.durationMin) || 0)} 分
          {todayGarminLog.distanceKm ? ` · ${todayGarminLog.distanceKm} km` : ''}），已經幫你填好，補上感覺就可以送出。
        </div>
      )}

      {/* 家長同意書未登錄時整區鎖定，包含所有輸入欄位 */}
      <fieldset disabled={locked} className="min-w-0 space-y-8">
        <TrainingSection
          draft={draft}
          patch={patch}
          errors={errors}
          showErrors={showErrors}
          plannedMinutes={plannedExternalRef?.plannedMinutes || 0}
          plannedReps={sessionPlans.length === 1 ? sessionPlans[0].plannedReps : null}
          hasPlan={sessionPlans.length > 0}
          showDistance={groupId === 'distance'}
        />
        <SessionResultSection plans={sessionPlans} draft={result} patch={patch} />
        <PainSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} step="2" />

        <details data-guide="extra" className="rounded-xs border border-line bg-paper px-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold text-ink">
            {hasExternal ? '跳了幾下、衝了多遠、鞋子、睡眠（可以不填）' : '鞋子、睡眠、心率（可以不填）'}
          </summary>
          <div className="mt-2 space-y-6 pb-3">
            {groupId !== 'distance' && <DistanceField draft={draft} patch={patch} />}
            <ExternalLoadSection
              draft={draft}
              patch={patch}
              groupId={groupId}
              external={external}
              plannedRef={plannedExternalRef}
            />
            <ExtrasSection
              draft={draft}
              patch={patch}
              shoeChoices={shoeChoices}
              onAddShoe={addShoe}
            />
          </div>
        </details>
        {!isCoach && !tracked.missing && <NoteSection key={draft.date} value={draft.note} saved={savedNote} onChange={(note) => patch({ note })} />}
      </fieldset>

      {saveError && (
        <p role="alert" className="rounded bg-track-tint p-3 text-sm font-bold text-track">
          {saveError}
        </p>
      )}

      <div data-guide="send" className="space-y-2">
        <button
          type="submit"
          disabled={locked || saving}
          className={`flex h-14 w-full items-center justify-center gap-2 rounded-xs border text-base font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${missingCount ? 'border-line bg-surface text-ink' : 'border-track bg-track text-white hover:bg-track-dark'}`}
        >
          {!missingCount && <Check className="h-5 w-5" />}
          {locked ? '交了家長同意書才能填' : saving ? t('athlete.checkin.submitting') : missingCount ? `還差 ${missingCount} 題` : t('athlete.checkin.submit')}
        </button>
      </div>
    </form>
  );
}
