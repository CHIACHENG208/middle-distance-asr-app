import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, KeyRound, RefreshCw, Watch, X } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { useApp } from '../../contexts/AppContext';
import AthleteTodayWorkoutCard from '../../components/athlete/AthleteTodayWorkoutCard';
import AthleteTodayChartsRow from '../../components/athlete/AthleteTodayChartsRow';
import RaceDayWarmupCard from '../../components/athlete/RaceDayWarmupCard';
import AthletePinModal from '../../components/modals/AthletePinModal';
import {
  describePacingTone,
  findImminentMeet,
  summarizeAthleteStatus,
} from '../../features/athlete-today/todayViewModel';

const TONE_CARD = {
  track: 'border-l-4 border-l-track bg-track-tint text-track',
  sand: 'border-l-4 border-l-sand bg-sand-tint text-sand',
  turf: 'border-l-4 border-l-turf bg-turf-tint text-turf',
  ink: 'border-l-4 border-l-ink bg-surface text-ink',
};

export default function AthleteTodayPage() {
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
  const statusItems = useMemo(
    () => summarizeAthleteStatus(currentAthlete, fullPhysiology, ui),
    [currentAthlete, fullPhysiology, ui]
  );
  const imminentMeet = useMemo(
    () => findImminentMeet(appConfig?.competitions, todayIso, 3),
    [appConfig?.competitions, todayIso]
  );

  const spec = currentAthlete?.specialtyMetrics || {};
  const hasTechMarks = Boolean(spec.techMarks?.hurdle || spec.techMarks?.highJump || spec.techMarks?.longJump);
  const isBound = Boolean(currentAthlete?.hasGarminKey || currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;

  return (
    <div className="space-y-4">
      <div className={`field-sheet px-4 py-3 ${TONE_CARD[pacingTone.tone] || TONE_CARD.ink}`}>
        <div className="text-sm font-bold">{pacingTone.headline}</div>
        <div className="mt-0.5 text-xs text-ink/80">{pacingTone.detail}</div>
      </div>

      {!currentAthlete?.hasPin && !pinBannerDismissed && (
        <div className="field-sheet flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
          <span className="flex items-center gap-2 font-bold text-ink">
            <KeyRound className="h-4 w-4 shrink-0 text-track" />
            設定個人 PIN 碼保護訓練紀錄
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setPinModalOpen(true)} className="h-7 rounded bg-track px-2.5 font-bold text-white">
              設定
            </button>
            <button type="button" onClick={() => setPinBannerDismissed(true)} aria-label="關閉" className="p-1 text-muted">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {imminentMeet && (
        <RaceDayWarmupCard
          athlete={currentAthlete}
          competitions={appConfig?.competitions || []}
          raceDayCuesConfig={appConfig?.race_day_cues || {}}
        />
      )}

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
        onGoCheckin={() => navigate('/athlete/checkin')}
      />

      {hasTechMarks && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center gap-1.5 border-b border-line bg-paper px-3.5 py-2 font-bold text-ink">
            <Compass className="h-3.5 w-3.5 text-track" />
            我的場邊丈量步點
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
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-ink">跳高 {spec.techMarks.highJump.steps} 步弧線</span>
                <span className="font-mono font-bold text-ink">
                  R {Number(spec.techMarks.highJump.radius).toFixed(1)} · Out {Number(spec.techMarks.highJump.out).toFixed(1)} · Back {Number(spec.techMarks.highJump.back).toFixed(2)}m
                </span>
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
              <div className="text-[11px] text-muted">{it.label}</div>
              <div className="mt-1 font-scoreboard text-xl font-bold text-ink">{it.value}</div>
              <div className="mt-0.5 truncate text-[10px] text-muted">{it.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 平時真正收合比賽日熱身計算器 */}
      {!imminentMeet && (
        <details className="field-sheet overflow-hidden text-xs">
          <summary className="cursor-pointer select-none px-4 py-3 font-bold text-ink hover:bg-paper">
            比賽日熱身倒推計算（點此展開）
          </summary>
          <div className="border-t border-line p-3">
            <RaceDayWarmupCard
              athlete={currentAthlete}
              competitions={appConfig?.competitions || []}
              raceDayCuesConfig={appConfig?.race_day_cues || {}}
            />
          </div>
        </details>
      )}

      {ui.allow_self_sync !== false && isBound && (
        <div className="field-sheet flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <span className="flex items-center gap-1.5 font-bold text-ink">
            <Watch className="h-4 w-4 text-track" />
            Garmin 手錶同步
          </span>
          <button
            type="button"
            disabled={isSyncing || !currentAthlete.wearableSyncEnabled}
            onClick={() => syncAthleteGarmin(currentAthlete.id)}
            className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-3 font-bold text-ink hover:bg-subtle disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? '同步中…' : '立即同步'}
          </button>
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
