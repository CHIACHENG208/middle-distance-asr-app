import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { addDaysToDateKey, getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { highJumpMarkText } from '../../engine/highJumpApproach';
import { STEP_OPTIONS } from '../../engine/highJumpPreset';
import HighJumpRhythmPlayer from '../../components/technical/HighJumpRhythmPlayer';
import { useApp } from '../../contexts/AppContext';
import AthleteTodayWorkoutCard from '../../components/athlete/AthleteTodayWorkoutCard';
import PreCheckCard from '../../components/athlete/PreCheckCard';
import CheckinFeedbackCard from '../../components/athlete/CheckinFeedbackCard';
import ProgressStrip from '../../features/athlete-progress/ProgressStrip';
import EventBests from '../../features/athlete-progress/EventBests';
import { useOwnEventView } from '../../features/athlete-progress/useEventView';
import { earnedText, weekSessions } from '../../features/athlete-progress/progressModel';
import CoachRepliesCard from '../../features/checkin-tracking/CoachRepliesCard';
import { mergeResults } from '../../features/athlete-records/recordsModel';
import { hasCheckedInToday } from '../coach/today/rosterModel';
import RaceSoonCard from '../../features/race-day/athlete/RaceSoonCard';
import { myDay } from '../../features/race-day/athlete/raceTodayModel';
import { addWin } from '../../features/race-mind/mindModel';
import useMind from '../../features/race-mind/useMind';
import useMyMeet from '../../features/race-day/athlete/useMyMeet';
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
  track: 'bg-track-tint text-track',
  sand: 'bg-sand-tint text-sand',
  turf: 'bg-turf-tint text-turf',
  ink: 'bg-surface text-ink',
};

const ACTION = 'inline-flex h-12 items-center justify-center gap-2 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-45';
const PIN_KEY = 'mdjh_pin_snooze_until';
const pinSnoozed = () => {
  try {
    return (window.localStorage.getItem(PIN_KEY) || '') > todayTaipei();
  } catch {
    return false;
  }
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
    competitionResults,
    session,
    pendingOfflineCount,
  } = useApp();
  const [mind, setMind] = useMind(currentAthlete?.id);

  const navigate = useNavigate();
  const [pinBannerDismissed, setPinBannerDismissed] = useState(() => pinSnoozed());
  const [pinModalOpen, setPinModalOpen] = useState(false);

  // 按叉叉就一週後再問，不要每次打開都跳
  const dismissPin = () => {
    setPinBannerDismissed(true);
    try {
      window.localStorage.setItem(PIN_KEY, addDaysToDateKey(todayTaipei(), 7));
    } catch { /* 無痕模式存不了，這次先關 */ }
  };

  const ui = appConfig.athlete_ui;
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

  // 今天去比賽：不叫他照課表練，課表收起來，要看再打開
  const { meet, plans: racePlans } = useMyMeet(currentAthlete?.id);
  const awayToday = useMemo(() => Boolean(currentAthlete?.id && myDay(meet, todayIso, currentAthlete.id, racePlans)?.away), [meet, todayIso, currentAthlete?.id, racePlans]);

  const myResults = useMemo(() => mergeResults(competitionResults, currentAthlete), [competitionResults, currentAthlete]);
  const [eventView, setEventView] = useOwnEventView(currentAthlete);
  const isDone = (dayKey, slotId) => isSessionCompleted(currentAthlete?.id, dayKey, slotId, currentWeekStart);
  const week = weekSessions(myWeeklyPlan, isDone);
  const todays = todayPlan?.sessions || [];
  const checkedIn = hasCheckedInToday(currentAthlete || {}, todayIso);
  const readyToReport = todays.length > 0 && todays.every((s) => isDone(todayKey, s.id)) && !checkedIn;
  // 練完或回報完、或今天根本沒排課，又沒有要改課表，就不用說「照課表練」
  const showTone = !pacingTone.isReportPrompt && !awayToday && !((checkedIn || readyToReport) && ['turf', 'ink'].includes(pacingTone.tone)) && !(todays.length === 0 && pacingTone.tone === 'turf');

  const spec = currentAthlete?.specialtyMetrics || {};
  const hasTechMarks = Boolean(spec.techMarks?.hurdle || spec.techMarks?.highJump || spec.techMarks?.longJump);
  const isBound = Boolean(currentAthlete?.hasGarminKey || currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;

  const workoutCard = (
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
      week={week}
      todayIso={todayIso}
      readyToReport={readyToReport}
    />
  );

  return (
    <div className="space-y-4">
      {feedbackOpen && (
        <CheckinFeedbackCard
          dailyAction={fullPhysiology?.dailyAction}
          trainingLog={currentAthlete?.trainingLog}
          earned={earnedText({ logs: currentAthlete?.trainingLog, today: todayIso, hadPain: Boolean(location.state?.hadPain) })}
          hadPain={Boolean(location.state?.hadPain)}
          waiting={pendingOfflineCount > 0}
          onWin={session?.role === 'coach' ? null : (text) => setMind((prev) => addWin(prev, text, todayIso))}
          onClose={() => setFeedbackOpen(false)}
        />
      )}

      <CoachRepliesCard athleteId={currentAthlete?.id} today={todayIso} preview={session?.role === 'coach'} />

      {/* 剛送出時上面那張卡已經說了 */}
      {!feedbackOpen && <PreCheckCard key={`check|${currentAthlete?.id}`} athlete={currentAthlete} today={todayIso} trained={readyToReport} leaves={myLeaves} />}

      {todayLeave && (
        <div className="field-sheet bg-sand-tint px-4 py-3 text-sm text-ink">
          <div className="font-bold text-sand">
            今天請假（{todayLeave.fullLabel}）
          </div>
          <div className="mt-0.5 text-ink">
            {todayLeave.startDate === todayLeave.endDate ? '只有今天' : `${todayLeave.startDate} 到 ${todayLeave.endDate}`}{todayLeave.reason ? `，${todayLeave.reason}` : ''}。這幾天不用填回報。
          </div>
        </div>
      )}

      {returnBuffer && (
        <div className="field-sheet bg-track-tint px-4 py-3 text-sm text-ink">
          <div className="font-bold text-track">{returnBuffer.headline}</div>
          <div className="mt-0.5 leading-relaxed text-ink">{returnBuffer.detail}</div>
        </div>
      )}

      {/* 「先花 20 秒回報」與上方練前快篩是同一件事，只留一個入口 */}
      {showTone && (
      <div className={`field-sheet px-4 py-3 ${TONE_CARD[pacingTone.tone] || TONE_CARD.ink}`}>
        <div className="text-base font-black">{pacingTone.headline}</div>
        <div className="mt-0.5 text-sm text-ink">{pacingTone.detail}</div>
        {pacingTone.why && <div className="mt-0.5 text-sm text-muted">{pacingTone.why}</div>}
      </div>
      )}

      <RaceSoonCard athlete={currentAthlete} meet={meet} plans={racePlans} />

      {awayToday ? (
        <details className="field-sheet">
          <summary className="flex min-h-14 cursor-pointer items-center px-4 text-base font-bold text-ink">今天的課表</summary>
          <div className="[&>section]:shadow-none">{workoutCard}</div>
        </details>
      ) : workoutCard}

      {!awayToday && mind.cue && <p className="field-sheet px-4 py-3 text-base text-ink"><span className="text-sm text-muted">練的時候對自己說　</span><strong>{mind.cue}</strong></p>}

      {hasTechMarks && (
        <section data-guide="marks" className="field-sheet overflow-hidden text-sm num-precision">
          <h2 className="px-4 pt-4 text-base font-black text-ink">{t('athlete.today.marksTitle')}</h2>
          <div className="divide-y divide-line px-4">
            {spec.techMarks?.hurdle && (
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-ink">欄架第 {spec.techMarks.hurdle.heightLevel} 格（{spec.techMarks.hurdle.heightCm} cm）</span>
                <span className="font-mono font-bold text-track">
                  {spec.techMarks.hurdle.spacingMeters ? `欄距 ${Number(spec.techMarks.hurdle.spacingMeters).toFixed(2)} m` : ''}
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
                <span className="font-bold text-ink">跳遠 18 步</span>
                <span className="font-mono font-bold text-track">
                  起跑 {Number(spec.techMarks.longJump.fullDistance).toFixed(2)} m　中間標記 {Number(spec.techMarks.longJump.markDistanceFromStart).toFixed(2)} m
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      <EventBests key={currentAthlete?.id} athlete={currentAthlete} results={myResults} standards={appConfig.qualifying_standards} view={eventView} allHref="/athlete/analytics?tab=results" onChange={session?.role === 'coach' ? undefined : setEventView} />
      <ProgressStrip status={statusItems} />

      <div className="grid grid-cols-1 gap-2 empty:hidden sm:grid-cols-2">
        {!todayLeave && (
          <button data-guide="leave" type="button" onClick={() => navigate('/athlete/plan?tab=calendar&leave=1')} className={ACTION}>
            我要請假
          </button>
        )}
        {ui.allow_self_sync !== false && isBound && currentAthlete.wearableSyncEnabled && (
          <button type="button" disabled={isSyncing} onClick={() => syncAthleteGarmin(currentAthlete.id)} className={ACTION}>
            {isSyncing ? t('athlete.today.syncing') : t('athlete.today.syncNow')}
          </button>
        )}
      </div>

      {!currentAthlete?.hasPin && !pinBannerDismissed && (
        <div className="field-sheet flex items-center gap-2 py-1.5 pl-4 pr-1.5 text-sm">
          <span className="min-w-0 flex-1 font-bold text-ink">{t('athlete.today.pinBanner')}</span>
          <button type="button" onClick={() => setPinModalOpen(true)} className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink">{t('athlete.today.pinButton')}</button>
          <button type="button" onClick={dismissPin} aria-label="這週先不要提醒" className="flex h-11 w-9 shrink-0 items-center justify-center text-muted"><X className="h-4 w-4" /></button>
        </div>
      )}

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
