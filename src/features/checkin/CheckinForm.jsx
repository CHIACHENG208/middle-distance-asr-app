import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NON_MEDICAL_NOTICE } from '../../constants/legalTexts';
import { getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { normalizeWorkoutToV2 } from '../workouts/workoutAdapter';
import { summarizeWorkoutPlan } from '../workouts/workoutModel';
import { dayPlansOf, resolvePlanWorkout } from '../workouts/planBlocks';
import { buildSessionResult } from './sessionResult';
import SessionResultSection from './sections/SessionResultSection';
import { insertPainEntries } from '../../services/athleteSelfService';
import { useAthleteGear } from '../gear/useAthleteGear';
import { buildShoeOptions, mergeGearList } from '../gear/gearModel';
import {
  buildPayload,
  computeExternalLoad,
  createDraft,
  validateDraft,
  withPreAnswers,
} from './checkinModel';
import TrainingSection from './sections/TrainingSection';
import HooperSection from './sections/HooperSection';
import PreAnsweredSection from './sections/PreAnsweredSection';
import PainSection from './sections/PainSection';
import ExternalLoadSection from './sections/ExternalLoadSection';
import ExtrasSection from './sections/ExtrasSection';
import { useCopy } from '../site-copy/useCopy';

// 回報表單的容器：只負責狀態、必填檢查與送出，各區塊的畫面在 sections/
// 痛點或回報寫入失敗時，給選手一句能理解、知道下一步的話
function describeSaveError(err) {
  if (err?.code === 'PAIN_TABLE_MISSING') return '痛點功能尚未啟用，回報尚未送出。請告訴教練。';
  return '痛點紀錄沒有送出（可能是網路不穩），回報尚未送出。請再試一次，或當面告訴教練。';
}

export default function CheckinForm({ athlete, locked, hasWearable }) {
  const t = useCopy();
  const { appConfig, workouts, getAthleteWeeklySheet, submitAthleteCheckin } = useApp();
  const navigate = useNavigate();
  const groupId = athlete?.groupId || 'distance';
  const hasExternal = groupId === 'jumps' || groupId === 'sprint';
  const shoeOptions = appConfig.shoe_options || [];
  const { rows: athleteGear, addShoe } = useAthleteGear(athlete?.id);

  const todayIso = useMemo(() => todayTaipei(), []);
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

  const [rawDraft, setDraft] = useState(() => {
    const base = createDraft({ athlete, today: todayIso });
    if (existingTodayLog) {
      return {
        ...base,
        durationMin: existingTodayLog.durationMin ? String(existingTodayLog.durationMin) : base.durationMin,
        cr10: existingTodayLog.cr10 ?? base.cr10,
        hooper: {
          sleep: existingTodayLog.hooperSleep ?? athlete?.todayCheck?.sleep ?? base.hooper.sleep,
          fatigue: existingTodayLog.hooperFatigue ?? athlete?.todayCheck?.fatigue ?? base.hooper.fatigue,
          doms: existingTodayLog.doms ?? athlete?.todayCheck?.doms ?? base.hooper.doms,
          stress: existingTodayLog.hooperStress ?? athlete?.todayCheck?.stress ?? base.hooper.stress,
        },
        hasPain: typeof athlete?.todayCheck?.hasPain === 'boolean' ? athlete.todayCheck.hasPain : false,
        sleepHours: existingTodayLog.sleepHours ? String(existingTodayLog.sleepHours) : base.sleepHours,
      };
    }
    if (todayGarminLog) {
      return {
        ...base,
        durationMin: todayGarminLog.durationMin ? String(Math.round(Number(todayGarminLog.durationMin))) : base.durationMin,
        distanceKm: todayGarminLog.distanceKm ? String(todayGarminLog.distanceKm) : base.distanceKm,
        cr10: todayGarminLog.cr10 ?? base.cr10,
      };
    }
    return base;
  });
  const isPreAnswered = Boolean(
    athlete?.todayCheck?.timing === 'pre' &&
      athlete?.todayCheck?.date === (rawDraft.date || todayIso)
  );
  const draft = useMemo(() => withPreAnswers(rawDraft, athlete?.todayCheck), [rawDraft, athlete?.todayCheck]);
  const isUpdatingToday = Boolean(existingTodayLog && draft.date === todayIso);
  const isMergingGarmin = Boolean(!existingTodayLog && todayGarminLog && draft.date === todayIso);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const mergedGear = useMemo(
    () => mergeGearList({ legacyGear: athlete?.gear, athleteGear, trainingLog: athlete?.trainingLog }),
    [athlete, athleteGear]
  );
  const shoeChoices = useMemo(() => buildShoeOptions(mergedGear, shoeOptions), [mergedGear, shoeOptions]);
  const errors = useMemo(() => validateDraft(draft), [draft]);
  const missingCount = Object.keys(errors).length;
  const external = useMemo(() => computeExternalLoad({ athlete, draft }), [athlete, draft]);

  // 彙算今日指派課表之計畫 PVL / HSSD_90（僅供選手主動點擊帶入，嚴守零預設原則）
  const plannedExternalRef = useMemo(() => {
    if (!athlete?.id || !getAthleteWeeklySheet) return null;
    const todayIso = todayTaipei();
    const sheet = getAthleteWeeklySheet(athlete.id, getWeekStartMonday(todayIso));
    const dayKey = getTaipeiDayKey();
    const dayPlan = sheet?.payload?.days?.find((d) => d.dayKey === dayKey);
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
  }, [athlete?.id, getAthleteWeeklySheet, workouts]);

  // 回報日期那天的主課計畫；改日期就換成那一天
  const sessionPlans = useMemo(() => {
    if (!athlete?.id || !getAthleteWeeklySheet) return [];
    const sheet = getAthleteWeeklySheet(athlete.id, getWeekStartMonday(draft.date));
    const dayIndex = (new Date(`${draft.date}T12:00:00Z`).getUTCDay() + 6) % 7;
    return dayPlansOf(sheet?.payload?.days?.[dayIndex], new Map((workouts || []).map((w) => [w.id, w])), athlete);
  }, [athlete, getAthleteWeeklySheet, workouts, draft.date]);

  useEffect(() => {
    return () => {
      window.__MDJH_FORM_DIRTY__ = false;
    };
  }, []);

  const patch = (partial) => {
    window.__MDJH_FORM_DIRTY__ = true;
    setDraft((d) => ({ ...d, ...partial }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (locked || saving) return;
    if (missingCount > 0) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      // 痛點寫不進去就不送出整份回報，避免「回報成功、痛點卻消失」
      if (draft.hasPain === true && draft.painEntries.length > 0) {
        await insertPainEntries(athlete.id, draft.date, draft.painEntries);
      }
      window.__MDJH_FORM_DIRTY__ = false;
      await submitAthleteCheckin(athlete.id, {
        ...buildPayload({ draft, groupId, shoeChoices, external }),
        ...(isMergingGarmin && todayGarminLog?.id ? { mergeGarminLogId: todayGarminLog.id } : {}),
        sessionResult: buildSessionResult(sessionPlans, draft),
      });
      // G1：回到今日頁時顯示「回報後得到什麼」的即時回饋
      navigate('/athlete/today', { state: { justCheckedIn: true, hadPain: draft.hasPain === true } });
    } catch (err) {
      setSaveError(describeSaveError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {isUpdatingToday && (
        <div className="rounded-xs border border-turf/40 bg-turf-tint px-3.5 py-2.5 text-xs font-bold text-turf">
          今日已完成回報 ✓ — 您現在修改並送出會直接更新今天的同一筆紀錄，不會重複計算負荷。
        </div>
      )}
      {isMergingGarmin && todayGarminLog && (
        <div className="rounded-xs border border-turf/40 bg-turf-tint px-3.5 py-2.5 text-xs font-bold text-turf">
          已偵測今日手錶紀錄（{Math.round(Number(todayGarminLog.durationMin) || 0)} 分
          {todayGarminLog.distanceKm ? ` · ${todayGarminLog.distanceKm} km` : ''}），已自動帶入並將體感合併至同一筆紀錄，不會重複加倍計算。
        </div>
      )}

      {/* 家長同意書未登錄時整區鎖定，包含所有輸入欄位 */}
      <fieldset disabled={locked} className="min-w-0 space-y-6">
        <TrainingSection
          draft={draft}
          patch={patch}
          errors={errors}
          showErrors={showErrors}
          plannedMinutes={plannedExternalRef?.plannedMinutes || 0}
          hasPlan={sessionPlans.length > 0}
        />
        <SessionResultSection plans={sessionPlans} draft={draft} patch={patch} />
        {isPreAnswered ? (
          <PreAnsweredSection hooper={draft.hooper} />
        ) : (
          <HooperSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} />
        )}
        <PainSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} />

        <details className="rounded-xs border border-line bg-paper p-3 text-xs">
          <summary className="cursor-pointer font-bold text-ink">
            展開選填項目（鞋款／里程／手錶與專項外負荷）
          </summary>
          <div className="mt-4 space-y-6">
            <ExternalLoadSection
              draft={draft}
              patch={patch}
              groupId={groupId}
              external={external}
              plannedRef={plannedExternalRef}
            />
            <ExtrasSection
              step={hasExternal ? '5' : '4'}
              draft={draft}
              patch={patch}
              shoeChoices={shoeChoices}
              onAddShoe={addShoe}
              hasWearable={hasWearable}
            />
          </div>
        </details>
      </fieldset>

      {saveError && (
        <p role="alert" className="max-w-[540px] rounded-xs border-l-4 border-track bg-track-tint p-3 text-sm font-bold text-track">
          {saveError}
        </p>
      )}

      {showErrors && missingCount > 0 && (
        <p role="alert" className="max-w-[540px] rounded-xs border-l-4 border-track bg-track-tint p-3 text-sm font-bold text-track">
          {t('athlete.checkin.missingRequired', { count: missingCount })}
        </p>
      )}

      <div className="max-w-[540px] space-y-2">
        <button
          type="submit"
          disabled={locked || saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-track text-base font-bold text-white transition hover:bg-track-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check className="h-5 w-5" />
          {locked ? '待登錄家長同意書後開放回報' : saving ? t('athlete.checkin.submitting') : t('athlete.checkin.submit')}
        </button>
        <p className="text-[0.6875rem] leading-relaxed text-muted">{NON_MEDICAL_NOTICE}</p>
      </div>
    </form>
  );
}
