import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarOff, Compass, KeyRound, RefreshCw, Watch, X } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { highJumpMarkText } from '../../engine/highJumpApproach';
import { STEP_OPTIONS } from '../../engine/highJumpPreset';
import HighJumpRhythmPlayer from '../../components/technical/HighJumpRhythmPlayer';
import { useApp } from '../../contexts/AppContext';
import AthleteTodayWorkoutCard from '../../components/athlete/AthleteTodayWorkoutCard';
import AthleteTodayChartsRow from '../../components/athlete/AthleteTodayChartsRow';
import PreCheckCard from '../../components/athlete/PreCheckCard';
import CheckinFeedbackCard from '../../components/athlete/CheckinFeedbackCard';
import AthleteRaceDayCard from '../../features/race-day/athlete/AthleteRaceDayCard';
import AthleteGearCard from '../../features/gear/AthleteGearCard';
import PushNotificationCard from '../../components/athlete/PushNotificationCard';
import AthletePinModal from '../../components/modals/AthletePinModal';
import {
  evaluateReturnToLoadBuffer,
  isAthleteOnLeave,
} from '../../features/calendar/leaveModel';
import { useLeaveLogs } from '../../services/leaveService';
import {
  describePacingTone,
  summarizeAthleteStatus,
} from '../../features/athlete-today/todayViewModel';
import { useCopy } from '../../features/site-copy/useCopy';

const TONE_CARD = {
  track: 'border-l-4 border-l-track bg-track-tint text-track',
  sand: 'border-l-4 border-l-sand bg-sand-tint text-sand',
  turf: 'border-l-4 border-l-turf bg-turf-tint text-turf',
  ink: 'border-l-4 border-l-ink bg-surface text-ink',
};

export default function AthleteTodayPage() {
  const t = useCopy();
  const {
    currentAthlete,
    fullPhysiology,
    getAthleteWeeklySheet,
    workouts,
    appConfig,
    syncAthleteGarmin,
    syncingAthleteId,
    handleSetAthletePin,
    toggleSessionCompleted,
    isSessionCompleted,
    showToast,
  } = useApp();

  const navigate = useNavigate();
  const [pinBannerDismissed, setPinBannerDismissed] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const ui = appConfig.athlete_ui;
  const thresholds = appConfig.thresholds;
  const todayIso = useMemo(() => todayTaipei(), []);
  const todayKey = useMemo(() => getTaipeiDayKey(), []);
  const currentWeekStart = useMemo(() => getWeekStartMonday(todayIso), [todayIso]);

  const assignedSheet = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, currentWeekStart),
    [getAthleteWeeklySheet, currentAthlete?.id, currentWeekStart]
  );
  const myWeeklyPlan = assignedSheet?.payload || null;
  const todayMeta = DAYS_OF_WEEK.find((d) => d.key === todayKey) || DAYS_OF_WEEK[0];
  const todayPlan = useMemo(
    () => myWeeklyPlan?.days?.find((d) => d.dayKey === todayKey) || myWeeklyPlan?.days?.[0] || null,
    [myWeeklyPlan, todayKey]
  );
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);

  const pacingTone = useMemo(() => describePacingTone(fullPhysiology), [fullPhysiology]);
  const { leaves: myLeaves } = useLeaveLogs({ athleteId: currentAthlete?.id });
  const todayLeave = useMemo(
    () => isAthleteOnLeave(myLeaves, currentAthlete?.id, todayIso),
    [myLeaves, currentAthlete?.id, todayIso]
  );
  const returnBuffer = useMemo(
    () => evaluateReturnToLoadBuffer(myLeaves, currentAthlete?.id, todayIso),
    [myLeaves, currentAthlete?.id, todayIso]
  );
  const location = useLocation();
  const [feedbackOpen, setFeedbackOpen] = useState(Boolean(location.state?.justCheckedIn));
  const statusItems = useMemo(
    () => summarizeAthleteStatus(currentAthlete, fullPhysiology, ui),
    [currentAthlete, fullPhysiology, ui]
  );

  const spec = currentAthlete?.specialtyMetrics || {};
  const hasTechMarks = Boolean(spec.techMarks?.hurdle || spec.techMarks?.highJump || spec.techMarks?.longJump);
  const isBound = Boolean(currentAthlete?.hasGarminKey || currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;

  return (
    <div className="space-y-4">
      {feedbackOpen && (
        <CheckinFeedbackCard
          dailyAction={fullPhysiology?.dailyAction}
          trainingLog={currentAthlete?.trainingLog}
          hadPain={Boolean(location.state?.hadPain)}
          onClose={() => setFeedbackOpen(false)}
        />
      )}

      <PreCheckCard athlete={currentAthlete} today={todayIso} />

      {todayLeave && (
        <div className="field-sheet border-l-4 border-l-sand bg-sand-tint px-4 py-3 text-xs text-ink">
          <div className="text-sm font-extrabold text-sand">
            今日已登記請假（{todayLeave.fullLabel}）
          </div>
          <div className="mt-0.5 text-ink">
            期間：{todayLeave.startDate} 至 {todayLeave.endDate}
            {todayLeave.reason ? ` · ${todayLeave.reason}` : ''}（自動免除回報催填與週完成率扣分）
          </div>
        </div>
      )}

      {returnBuffer && (
        <div className="field-sheet border-l-4 border-l-track bg-track-tint px-4 py-3 text-xs text-ink">
          <div className="text-sm font-extrabold text-track">{returnBuffer.headline}</div>
          <div className="mt-0.5 leading-relaxed text-ink">{returnBuffer.detail}</div>
        </div>
      )}

      {/* 「先花 20 秒回報」與上方練前快篩是同一件事，只留一個入口 */}
      {!pacingTone.isReportPrompt && (
      <div className={`field-sheet px-4 py-3 ${TONE_CARD[pacingTone.tone] || TONE_CARD.ink}`}>
        <div className="text-sm font-bold">{pacingTone.headline}</div>
        <div className="mt-0.5 text-xs text-ink/80">{pacingTone.detail}</div>
        {pacingTone.note && <div className="mt-0.5 text-[0.6875rem] text-muted">{pacingTone.note}</div>}
      </div>
      )}

      <AthleteRaceDayCard athlete={currentAthlete} showToast={showToast} />

      {/* 【卡 1】今日課表 */}
      <AthleteTodayWorkoutCard
        currentAthlete={currentAthlete}
        currentWeekStart={currentWeekStart}
        todayMeta={todayMeta}
        todayKey={todayKey}
        myWeeklyPlan={myWeeklyPlan}
        todayPlan={todayPlan}
        workoutMap={workoutMap}
        isSessionCompleted={isSessionCompleted}
        toggleSessionCompleted={toggleSessionCompleted}
      />

      {hasTechMarks && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center gap-1.5 border-b border-line bg-paper px-3.5 py-2 font-bold text-ink">
            <Compass className="h-3.5 w-3.5 text-track" />
            {t('athlete.today.marksTitle')}
          </div>
          <div className="divide-y divide-line px-3.5">
            {spec.techMarks?.hurdle && (
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-ink">欄架：第 {spec.techMarks.hurdle.heightLevel} 格 ({spec.techMarks.hurdle.heightCm} cm)</span>
                <span className="font-mono font-bold text-track">
                  {spec.techMarks.hurdle.spacingMeters ? `${Number(spec.techMarks.hurdle.spacingMeters).toFixed(2)} m` : '9.14 m'}
                </span>
              </div>
            )}
            {spec.techMarks?.highJump && (
              <div className="py-2.5">
                <span className="font-bold text-ink">跳高助跑</span>
                <p className="mt-0.5 font-bold text-ink leading-relaxed">{highJumpMarkText(spec.techMarks.highJump)}</p>
                {STEP_OPTIONS.includes(spec.techMarks.highJump.steps) && (
                  <details className="mt-2">
                    <summary className="cursor-pointer font-bold text-track py-2">聽助跑節奏</summary>
                    <HighJumpRhythmPlayer steps={spec.techMarks.highJump.steps} initialSpeed={spec.techMarks.highJump.preset?.speed} />
                  </details>
                )}
              </div>
            )}
            {spec.techMarks?.longJump && (
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-ink">跳遠 18 步（{spec.techMarks.longJump.bracket}m）</span>
                <span className="font-mono font-bold text-track">
                  全長 {Number(spec.techMarks.longJump.fullDistance).toFixed(2)}m · MARK {Number(spec.techMarks.longJump.markDistanceFromStart).toFixed(2)}m
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 【卡 2】近期體能與負荷趨勢 */}
      <AthleteTodayChartsRow fullPhysiology={fullPhysiology} ui={ui} thresholds={thresholds} />

      {/* 【卡 3】精簡 3 格今日狀態 */}
      <section className="field-sheet overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-line text-center text-xs num-precision">
          {statusItems.map((it) => (
            <div key={it.id} className="p-3">
              <div className="text-[0.6875rem] text-muted">{it.label}</div>
              <div className="mt-1 font-scoreboard text-xl font-bold text-ink">{it.value}</div>
              <div className="mt-0.5 truncate text-[0.625rem] text-muted">{it.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {ui.allow_self_sync !== false && isBound && (
        <div className="field-sheet flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <span className="flex items-center gap-1.5 font-bold text-ink">
            <Watch className="h-4 w-4 text-track" />
            {t('athlete.today.garminTitle')}
          </span>
          <button
            type="button"
            disabled={isSyncing || !currentAthlete.wearableSyncEnabled}
            onClick={() => syncAthleteGarmin(currentAthlete.id)}
            className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? t('athlete.today.syncing') : t('athlete.today.syncNow')}
          </button>
        </div>
      )}

      {/* 偶爾才用的設定放最下面：請假、PIN、推播、鞋款 */}
      {!todayLeave && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => navigate('/athlete/plan?tab=calendar&leave=1')}
            className="inline-flex h-8 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:border-track hover:text-track"
          >
            <CalendarOff className="h-3.5 w-3.5 text-track" />
            我要請假（公假／病假／傷休）
          </button>
        </div>
      )}

      {!currentAthlete?.hasPin && !pinBannerDismissed && (
        <div className="field-sheet flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
          <span className="flex items-center gap-2 font-bold text-ink">
            <KeyRound className="h-4 w-4 shrink-0 text-track" />
            {t('athlete.today.pinBanner')}
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setPinModalOpen(true)} className="h-7 rounded bg-track px-2.5 font-bold text-white">
              {t('athlete.today.pinButton')}
            </button>
            <button type="button" onClick={() => setPinBannerDismissed(true)} aria-label="關閉" className="p-1 text-muted">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <PushNotificationCard showToast={showToast} />

      <AthleteGearCard athlete={currentAthlete} showToast={showToast} />


      {pinModalOpen && (
        <AthletePinModal
          mode="set"
          athleteName={currentAthlete?.name}
          onSubmitPin={async (pin) => {
            const ok = await handleSetAthletePin(currentAthlete.id, pin);
            if (ok) setPinModalOpen(false);
            return ok;
          }}
          onClose={() => setPinModalOpen(false)}
        />
      )}
    </div>
  );
}
