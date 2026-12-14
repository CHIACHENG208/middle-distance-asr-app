import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, KeyRound, RefreshCw, Trophy, Watch, X } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { useApp } from '../../contexts/AppContext';
import AthleteTodayWorkoutCard from '../../components/athlete/AthleteTodayWorkoutCard';
import AthleteTodayChartsRow from '../../components/athlete/AthleteTodayChartsRow';
import AthleteReadinessSummaryCard from '../../components/athlete/AthleteReadinessSummaryCard';
import RaceDayWarmupCard from '../../components/athlete/RaceDayWarmupCard';
import AthletePinModal from '../../components/modals/AthletePinModal';
import { SplitScoreboardBar } from '../../components/ui/TrackPrimitives';
import {
  clearAthleteGarminKeySecure,
  saveAthleteGarminKeySecure,
  toggleAthleteWearableSyncSecure,
} from '../../services/garminSecretService';
import { computeWeeklyCompliance } from '../../engine/analyticsEngine';
import { evaluateQualifyingGap } from '../../engine/seasonEngine';

export default function AthleteTodayPage() {
  const {
    currentAthlete,
    currentGroup,
    currentMetrics,
    fullPhysiology,
    activeConsentMap,
    consentSchemaReady,
    getAthleteWeeklySheet,
    workouts,
    appConfig,
    syncAthleteGarmin,
    syncingAthleteId,
    openSyncAuditDrawer,
    handleInlineUpdateAthlete,
    handleSetAthletePin,
    toggleSessionCompleted,
    isSessionCompleted,
    showToast,
  } = useApp();

  const navigate = useNavigate();
  const [showBindForm, setShowBindForm] = useState(false);
  const [icuId, setIcuId] = useState(currentAthlete?.intervalsAthleteId || '');
  const [icuKey, setIcuKey] = useState(currentAthlete?.intervalsApiKey || '');
  const [pinBannerDismissed, setPinBannerDismissed] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const ui = appConfig.athlete_ui;
  const thresholds = appConfig.thresholds;
  const currentWeekStart = useMemo(() => getWeekStartMonday(), []);
  const assignedSheet = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, currentWeekStart),
    [getAthleteWeeklySheet, currentAthlete?.id, currentWeekStart]
  );
  const myWeeklyPlan = assignedSheet?.payload || null;
  const weeklyCompliance = useMemo(
    () =>
      computeWeeklyCompliance(
        assignedSheet,
        currentAthlete?.trainingLog || [],
        currentAthlete,
        workouts,
        currentWeekStart
      ),
    [assignedSheet, currentAthlete, workouts, currentWeekStart]
  );

  const qualGap = useMemo(
    () =>
      evaluateQualifyingGap({
        athlete: currentAthlete,
        event: currentAthlete?.mainEvent,
        results: currentAthlete?.specialtyMetrics?.competitionResults || [],
        standards: appConfig?.qualifying_standards,
      }),
    [currentAthlete, appConfig?.qualifying_standards]
  );

  const todayKey = useMemo(() => getTodayDayKey(), []);
  const todayMeta = DAYS_OF_WEEK.find((d) => d.key === todayKey) || DAYS_OF_WEEK[0];
  const todayPlan = useMemo(
    () => myWeeklyPlan?.days?.find((d) => d.dayKey === todayKey) || myWeeklyPlan?.days?.[0] || null,
    [myWeeklyPlan, todayKey]
  );
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);

  const isBound = Boolean(currentAthlete?.hasGarminKey || currentAthlete?.intervalsApiKey);
  const isSyncing = syncingAthleteId === currentAthlete?.id;
  const activeConsent = activeConsentMap?.[currentAthlete?.id] || null;
  const wearableConsentGranted = !consentSchemaReady || Boolean(activeConsent?.allow_wearable_sync);

  const handleSaveBind = async (e) => {
    e.preventDefault();
    const cleanKey = icuKey.trim();
    if (!cleanKey) return;
    if (!wearableConsentGranted) {
      showToast('法定代理人同意書尚未勾選「穿戴裝置數據同步」授權，無法綁定金鑰', 'error');
      return;
    }
    const cleanId = icuId.trim() || '0';
    try {
      const secRes = await saveAthleteGarminKeySecure(currentAthlete.id, cleanKey, cleanId);
      await handleInlineUpdateAthlete({
        ...currentAthlete,
        intervalsAthleteId: cleanId,
        hasGarminKey: Boolean(secRes?.hasKey),
        wearableSyncEnabled: true,
        intervalsApiKey: '',
      });
      setIcuKey('');
      setShowBindForm(false);
      showToast('已以 AES-256-GCM 加密儲存穿戴金鑰並開啟主動同步');
    } catch (err) {
      showToast(err?.message || '儲存穿戴裝置金鑰失敗', 'error');
    }
  };

  const handleToggleWearableOptIn = async () => {
    const nextEnabled = !currentAthlete?.wearableSyncEnabled;
    try {
      const enabled = await toggleAthleteWearableSyncSecure(currentAthlete.id, nextEnabled);
      await handleInlineUpdateAthlete({
        ...currentAthlete,
        wearableSyncEnabled: enabled,
      });
      showToast(enabled ? '已開啟穿戴裝置主動同步 (Opt-in)' : '已暫停穿戴裝置自動同步 (Opt-out)');
    } catch (err) {
      showToast(err?.message || '切換穿戴同步狀態失敗', 'error');
    }
  };

  const handleRevokeWearableKey = async () => {
    if (!window.confirm('確定要撤銷並刪除雲端加密保存的 Intervals.icu API Key 嗎？')) return;
    try {
      await clearAthleteGarminKeySecure(currentAthlete.id);
      await handleInlineUpdateAthlete({
        ...currentAthlete,
        hasGarminKey: false,
        wearableSyncEnabled: false,
        intervalsApiKey: '',
      });
      showToast('已永久銷毀雲端穿戴裝置金鑰並停用同步');
    } catch (err) {
      showToast(err?.message || '撤銷金鑰失敗', 'error');
    }
  };

  const groupId = currentAthlete?.groupId || 'distance';
  const spec = currentAthlete?.specialtyMetrics || {};
  const scoreboardSplits = useMemo(() => {
    const score = fullPhysiology?.readinessEval?.readinessScore ?? '--';
    if (groupId === 'jumps') {
      return [
        { label: 'SQUAT 1RM', value: spec.rmSquat ? `${spec.rmSquat}kg` : '待測', accent: true },
        { label: 'MSS', value: `${currentMetrics.mss.toFixed(2)}`, accent: false },
        { label: 'READY', value: `${score}`, accent: false },
      ];
    }
    if (groupId === 'sprint') {
      return [
        { label: '30M FLY', value: `${spec.fly30m || currentAthlete?.mssValue}s`, accent: true },
        { label: 'MSS', value: `${currentMetrics.mss.toFixed(2)}`, accent: false },
        { label: 'READY', value: `${score}`, accent: false },
      ];
    }
    return [
      { label: 'MAS', value: currentMetrics.masPaceKm, accent: true },
      { label: 'MSS', value: `${currentMetrics.mss.toFixed(2)}`, accent: false },
      { label: 'READY', value: `${score}`, accent: false },
    ];
  }, [groupId, spec, currentMetrics, currentAthlete, fullPhysiology]);

  return (
    <div className="space-y-4">
      {/* 炭黑場邊計時條：大太陽下直覺讀秒與準備度 */}
      <div className="overflow-hidden border border-ink rounded-xs">
        <SplitScoreboardBar
          athleteName={currentAthlete?.name || '選手'}
          groupLabel={currentGroup?.short_name || '中長跑'}
          event={currentAthlete?.mainEvent || '1500m'}
          splits={scoreboardSplits}
        />
      </div>

      {/* 輕量可關閉之 4 碼 PIN 設定引導條 */}
      {!currentAthlete?.hasPin && !pinBannerDismissed && (
        <div className="rounded-xs bg-surface border border-line border-l-4 border-l-track px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-ink font-bold">
            <KeyRound className="w-4 h-4 text-track shrink-0" />
            <span>保護個人訓練資料：設定 4 碼專屬密碼</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPinModalOpen(true)}
              className="px-2.5 h-7 rounded-xs bg-track hover:bg-track-dark text-white font-bold"
            >
              立即設定
            </button>
            <button
              type="button"
              onClick={() => setPinBannerDismissed(true)}
              className="p-1 text-muted hover:text-ink"
              aria-label="關閉提示"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 【第 1 順位】今日指派課表 */}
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

      {/* 模組 6：比賽日模式（檢錄倒推個人化熱身時間軸 + 教練 3 條賽中提示） */}
      <RaceDayWarmupCard
        athlete={currentAthlete}
        competitions={appConfig?.competitions || []}
        raceDayCuesConfig={appConfig?.race_day_cues || {}}
      />

      {/* 模組 7：個人專項 PB 與達標門檻差距進度卡 */}
      {qualGap && qualGap.hasStandard && qualGap.bestMarkValue && (
        <section className="field-sheet p-3.5 space-y-2 text-xs num-precision">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-ink">
              <Trophy className="w-3.5 h-3.5 text-track" />
              {qualGap.event} 參賽達標進度（個人最佳 {qualGap.bestFormatted}）
            </span>
            <span
              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-xs border ${
                qualGap.qualified
                  ? 'bg-turf-tint text-turf border-turf/35'
                  : 'bg-track-tint text-track border-track/40'
              }`}
            >
              {qualGap.gapText}
            </span>
          </div>
          <div className="h-2 bg-subtle rounded-xs overflow-hidden">
            <div
              className={`h-full transition-all ${qualGap.qualified ? 'bg-turf' : 'bg-track'}`}
              style={{ width: `${qualGap.progressPct}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[11px] text-muted">
            <span>目前 PB：{qualGap.bestFormatted}</span>
            <span>
              {qualGap.standardLabel}：{qualGap.standardFormatted}
            </span>
          </div>
        </section>
      )}

      {/* 【專項場邊標記】教練於「技術訓練」儲存後自動同步至選手手機，方便拉尺直接丈量 */}
      {(spec.techMarks?.hurdle || spec.techMarks?.highJump || spec.techMarks?.longJump) && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="px-3.5 py-2 bg-ink text-white flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Compass className="w-3.5 h-3.5 text-split" />
              我的專屬場邊丈量標記
            </span>
            <span className="text-[11px] text-white/70">
              場邊丈量標記
            </span>
          </div>
          <div className="divide-y divide-line">
            {spec.techMarks?.hurdle && (
              <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] text-muted uppercase">HURDLES · 欄架設定</div>
                  <div className="font-bold text-ink mt-0.5">
                    第 {spec.techMarks.hurdle.heightLevel} 格（{spec.techMarks.hurdle.heightCm} cm）
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-bold text-track">
                    {spec.techMarks.hurdle.spacingMeters
                      ? `${Number(spec.techMarks.hurdle.spacingMeters).toFixed(2)} m`
                      : '9.14 m'}
                  </div>
                  <div className="text-[10px] text-muted">
                    {spec.techMarks.hurdle.speedPct}% · {spec.techMarks.hurdle.stridePattern}步→
                    {spec.techMarks.hurdle.practiceSteps}步
                  </div>
                </div>
              </div>
            )}

            {spec.techMarks?.highJump && (
              <div className="px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-[10px] text-muted uppercase">
                    HIGH JUMP · {spec.techMarks.highJump.steps} 步弧線（目標{' '}
                    {Number(spec.techMarks.highJump.targetHeight).toFixed(2)}m）
                  </div>
                  <div className="font-mono text-[10px] text-muted">
                    偏移 {Number(spec.techMarks.highJump.takeoffOffset || 0.85).toFixed(2)}m
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono">
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">RADIUS</div>
                    <div className="text-sm font-bold text-ink">
                      {Number(spec.techMarks.highJump.radius).toFixed(1)} m
                    </div>
                  </div>
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">OUT 橫向</div>
                    <div className="text-sm font-bold text-turf">
                      {Number(spec.techMarks.highJump.out).toFixed(1)} m
                    </div>
                  </div>
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">BACK 縱向</div>
                    <div className="text-sm font-bold text-track">
                      {Number(spec.techMarks.highJump.back).toFixed(2)} m
                    </div>
                  </div>
                </div>
              </div>
            )}

            {spec.techMarks?.longJump && (
              <div className="px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-[10px] text-muted uppercase">
                    LONG / TRIPLE JUMP · 18 步助跑（級距 {spec.techMarks.longJump.bracket}m）
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono">
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">18步全長</div>
                    <div className="text-sm font-bold text-ink">
                      {Number(spec.techMarks.longJump.fullDistance).toFixed(2)} m
                    </div>
                  </div>
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">14步 MARK</div>
                    <div className="text-sm font-bold text-sand">
                      {Number(spec.techMarks.longJump.markDistanceFromStart).toFixed(2)} m
                    </div>
                  </div>
                  <div className="p-2 bg-paper border border-line rounded-xs">
                    <div className="text-[10px] text-muted">CHECK 距板</div>
                    <div className="text-sm font-bold text-track">
                      {Number(spec.techMarks.longJump.coachesCheckFromBoard).toFixed(2)} m
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 模組 C：本週計畫 vs 實測執行進度條 */}
      {weeklyCompliance.hasPlan && (
        <section className="field-sheet p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink">本週課表執行進度（計畫 vs 實測）</span>
            <span
              className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-xs border ${
                weeklyCompliance.status === 'on_target'
                  ? 'bg-turf-tint text-turf border-turf/30'
                  : weeklyCompliance.status === 'over'
                    ? 'bg-track-tint text-track border-track/40'
                    : 'bg-sand-tint text-sand border-sand/40'
              }`}
            >
              {weeklyCompliance.compliancePct ?? 0}% · {weeklyCompliance.label}
            </span>
          </div>
          <div className="h-2 bg-subtle rounded-xs overflow-hidden">
            <div
              className="h-full bg-track transition-all"
              style={{ width: `${Math.min(100, weeklyCompliance.compliancePct || 0)}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[11px] text-muted num-precision">
            <span>
              跑量：{weeklyCompliance.actualKm} / {weeklyCompliance.plannedKm} km
            </span>
            <span>
              負荷：{weeklyCompliance.actualAu} / {weeklyCompliance.plannedAu} AU
            </span>
          </div>
        </section>
      )}

      {/* 【第 2 順位】可視化趨勢圖表（自動適配有無手錶） */}
      <AthleteTodayChartsRow
        fullPhysiology={fullPhysiology}
        ui={ui}
        thresholds={thresholds}
      />

      {/* 【第 3 順位】今日訓練準備度與生理摘要 */}
      <AthleteReadinessSummaryCard
        currentAthlete={currentAthlete}
        fullPhysiology={fullPhysiology}
        ui={ui}
        thresholds={thresholds}
      />

      {/* 【第 4 順位】Garmin 手錶同步（統一 Track Editorial 樣式） */}
      {ui.allow_self_sync !== false && (fullPhysiology.hasWearableData || showBindForm) ? (
        <section className="field-sheet px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Watch className="w-4 h-4 text-track shrink-0" />
              <span className="font-bold text-ink">Garmin 手錶同步</span>
              <span className="text-[11px] text-muted">
                {isBound
                  ? currentAthlete.lastGarminSyncAt
                    ? `上次：${currentAthlete.lastGarminSyncAt.slice(5, 16).replace('T', ' ')}`
                    : `已綁定 (${currentAthlete.intervalsAthleteId || '自動解析'})`
                  : '尚未綁定 Intervals.icu'}
              </span>
            </div>

            {isBound ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleWearableOptIn}
                  className={`px-2.5 h-8 rounded-xs border text-xs font-bold ${
                    currentAthlete.wearableSyncEnabled
                      ? 'bg-turf-tint text-turf border-turf/40'
                      : 'bg-paper text-muted border-line'
                  }`}
                >
                  {currentAthlete.wearableSyncEnabled ? '同步開啟中' : '同步已暫停'}
                </button>
                <button
                  type="button"
                  onClick={() => openSyncAuditDrawer(currentAthlete.id)}
                  className="px-2.5 h-8 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
                >
                  檢核報告
                </button>
                <button
                  type="button"
                  disabled={isSyncing || !currentAthlete.wearableSyncEnabled}
                  onClick={() => syncAthleteGarmin(currentAthlete.id)}
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold disabled:opacity-45"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? '同步中...' : '立即同步'}
                </button>
                <button
                  type="button"
                  onClick={handleRevokeWearableKey}
                  className="px-2 h-8 rounded-xs border border-line bg-paper text-[11px] font-bold text-muted hover:text-track"
                >
                  撤銷金鑰
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowBindForm(false)}
                className="px-2.5 h-7 rounded-xs border border-line text-xs font-bold text-muted"
              >
                收合
              </button>
            )}
          </div>

          {showBindForm && (
            <form onSubmit={handleSaveBind} className="pt-2 border-t border-line space-y-2 text-xs">
              <p className="text-[11px] text-muted">
                於 Intervals.icu 連結 Garmin Connect 後，至 Settings → Developer Settings 複製 API Key：
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={icuId}
                  onChange={(e) => setIcuId(e.target.value)}
                  placeholder="Athlete ID (選填)"
                  className="h-9 px-3 rounded-xs border border-line bg-surface font-mono outline-none focus:border-track"
                />
                <input
                  type="password"
                  required
                  value={icuKey}
                  onChange={(e) => setIcuKey(e.target.value)}
                  placeholder="API Key"
                  className="h-9 px-3 rounded-xs border border-line bg-surface font-mono outline-none focus:border-track"
                />
                <button type="submit" className="h-9 rounded-xs bg-track text-white font-bold hover:bg-track-dark">
                  儲存綁定
                </button>
              </div>
            </form>
          )}
        </section>
      ) : ui.allow_self_sync !== false ? (
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => setShowBindForm(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted hover:text-track"
          >
            <Watch className="w-3.5 h-3.5" />
            若有使用 Garmin 運動手錶，可點此綁定自動同步
          </button>
        </div>
      ) : null}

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
