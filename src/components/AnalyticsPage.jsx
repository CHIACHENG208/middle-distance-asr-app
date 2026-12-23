import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookmarkPlus, FolderOpen, SlidersHorizontal, Trash2 } from 'lucide-react';
import { PHASE_OPTIONS } from '../data/defaultWorkouts';
import {
  PHASE_TID_TARGETS,
  computeWeeklyAnalytics,
  computeWeeklyCompliance,
  generateNextWeekGuidance,
} from '../engine/analyticsEngine';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';
import {
  getAssignedHistoryForAthlete,
  getAssignedSheetForAthleteWeek,
  getWeekStartMonday,
} from '../utils/weeklySheetsEngine';
import AnalyticsKpiRow from './analytics/AnalyticsKpiRow';
import ServerSnapshotStrip from './analytics/ServerSnapshotStrip';
import WeeklyVolumeTrendChart from './analytics/WeeklyVolumeTrendChart';
import IntensityBreakdownCard from './analytics/IntensityBreakdownCard';
import FatigueWeekCard from './analytics/FatigueWeekCard';
import HrZoneOrSubjectiveCard from './analytics/HrZoneOrSubjectiveCard';
import ConsistencyHeatmap from './analytics/ConsistencyHeatmap';
import NextWeekGuidanceCard from './analytics/NextWeekGuidanceCard';
import {
  SprintVelocityLossBar,
  TrackMasthead,
  TripleJumpRatioRuler,
} from './ui/TrackPrimitives';

/**
 * 依該週真實訓練日誌計算實測有氧效率 EF (m/min/bpm)；無實測心率+距離時回傳 null（絕不偽造數值）
 */
function computeRealWeeklyEf(logs = [], weekStartStr = null) {
  if (!Array.isArray(logs) || logs.length === 0 || !weekStartStr || !/^\d{4}-\d{2}-\d{2}$/.test(weekStartStr)) {
    return null;
  }
  const startMs = Date.parse(`${weekStartStr}T00:00:00Z`);
  if (!Number.isFinite(startMs)) return null;
  const endMs = startMs + 7 * 86400000;
  const validEfs = [];
  for (const log of logs) {
    const dMs = Date.parse(`${String(log.date || '').slice(0, 10)}T00:00:00Z`);
    if (!Number.isFinite(dMs) || dMs < startMs || dMs >= endMs) continue;
    const distKm = Number(log.distanceKm);
    const durMin = Number(log.durationMin);
    const avgHr = Number(log.avgHr);
    if (distKm > 1 && durMin > 10 && avgHr > 90) {
      validEfs.push((distKm * 1000) / durMin / avgHr);
    }
  }
  if (validEfs.length === 0) return null;
  const avg = validEfs.reduce((s, v) => s + v, 0) / validEfs.length;
  return Number(avg.toFixed(2));
}

export default function AnalyticsPage({
  currentWeeklyPlan,
  weeklyHistory,
  weeklySheets = [],
  weeklyAssignments = [],
  thresholds = {},
  chartPresets = {},
  onUpdateChartPresets,
  athletes,
  selectedAthleteId,
  onSelectAthlete,
  workouts,
  onSaveCurrentToHistory,
  onDeleteHistoryItem,
  onLoadHistoryToEditor,
  onGoToWeeklyEditor,
}) {
  const [activeSourceId, setActiveSourceId] = useState('current');
  const [phaseOverride, setPhaseOverride] = useState('');
  const [saveLabel, setSaveLabel] = useState('');
  const [chartLineMode, setChartLineMode] = useState(chartPresets?.analyticsOverlay || 'load');
  const [windowWeeks, setWindowWeeks] = useState(Number(chartPresets?.analyticsWindowWeeks) || 6);
  const [showPresetBar, setShowPresetBar] = useState(false);

  const handleChangeWindowWeeks = (w) => {
    setWindowWeeks(w);
    onUpdateChartPresets?.({ analyticsWindowWeeks: w });
  };
  const handleChangeChartLineMode = (m) => {
    setChartLineMode(m);
    onUpdateChartPresets?.({ analyticsOverlay: m });
  };

  const currentAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) || athletes[0],
    [athletes, selectedAthleteId]
  );

  const defaultTargetKm =
    currentAthlete.mainEvent === '1500m' || currentAthlete.mainEvent === '5000m' ? 62 : 44;
  const [targetWeeklyKm, setTargetWeeklyKm] = useState(defaultTargetKm);
  const [targetWeeklyAu, setTargetWeeklyAu] = useState(1200);
  const isStrengthOrSpeed =
    currentAthlete?.groupId === 'jumps' || currentAthlete?.groupId === 'sprint';

  useEffect(() => {
    setTargetWeeklyKm(
      currentAthlete.mainEvent === '1500m' || currentAthlete.mainEvent === '5000m' ? 62 : 44
    );
  }, [currentAthlete.id, currentAthlete.mainEvent]);

  const fullPhysiology = useMemo(
    () => computeFullAthleteAnalytics(currentAthlete, { thresholds }),
    [currentAthlete, thresholds]
  );

  // 優先依該選手每週實際被指派的 sheet_id 建構時間軸；EF 僅取真實心率日誌（無數據回傳 null，絕不偽造）
  const timeline = useMemo(() => {
    const assignedSeries = getAssignedHistoryForAthlete(weeklySheets, weeklyAssignments, currentAthlete.id);
    const currentWeekMon = getWeekStartMonday();
    const assignedThisWeek = getAssignedSheetForAthleteWeek(
      weeklySheets,
      weeklyAssignments,
      currentAthlete.id,
      currentWeekMon
    );

    if (assignedSeries.length > 0) {
      return assignedSeries.map((item) => {
        const analytics = computeWeeklyAnalytics(item.plan, currentAthlete, workouts);
        return {
          id: item.weekStart === currentWeekMon ? 'current' : item.id,
          label: item.label,
          isCurrent: item.weekStart === currentWeekMon,
          savedAt: item.savedAt,
          plan: item.plan,
          analytics,
          efValue: computeRealWeeklyEf(currentAthlete.trainingLog, item.weekStart),
        };
      });
    }

    const histItems = (weeklyHistory || []).map((item) => {
      const analytics = computeWeeklyAnalytics(item.plan, currentAthlete, workouts);
      return {
        id: item.id,
        label: item.label,
        isCurrent: false,
        savedAt: item.savedAt,
        plan: item.plan,
        analytics,
        efValue: computeRealWeeklyEf(currentAthlete.trainingLog, item.savedAt),
      };
    });

    const fallbackPlan = assignedThisWeek?.payload || currentWeeklyPlan;
    return [
      ...histItems,
      {
        id: 'current',
        label: assignedThisWeek ? assignedThisWeek.title : '這週沒有課表',
        isCurrent: true,
        savedAt: assignedThisWeek ? currentWeekMon : '未指派',
        plan: fallbackPlan,
        analytics: computeWeeklyAnalytics(fallbackPlan, currentAthlete, workouts),
        efValue: computeRealWeeklyEf(currentAthlete.trainingLog, currentWeekMon),
      },
    ];
  }, [
    weeklySheets,
    weeklyAssignments,
    weeklyHistory,
    currentWeeklyPlan,
    currentAthlete,
    workouts,
  ]);

  const selectedIndex = useMemo(() => {
    const idx = timeline.findIndex((t) => t.id === activeSourceId);
    return idx >= 0 ? idx : timeline.length - 1;
  }, [timeline, activeSourceId]);

  const selectedEntry = timeline[selectedIndex];
  const prevEntry = selectedIndex > 0 ? timeline[selectedIndex - 1] : null;
  const effectivePhase = phaseOverride || selectedEntry.analytics.targetPhase || 'SPP';
  const phaseTarget = PHASE_TID_TARGETS[effectivePhase] || PHASE_TID_TARGETS.SPP;

  const guidanceList = useMemo(
    () =>
      generateNextWeekGuidance(
        selectedEntry.analytics,
        effectivePhase,
        prevEntry ? prevEntry.analytics : null
      ),
    [selectedEntry, effectivePhase, prevEntry]
  );

  const volDeltaPct =
    prevEntry && prevEntry.analytics.totalDistKm > 0
      ? ((selectedEntry.analytics.totalDistKm - prevEntry.analytics.totalDistKm) /
          prevEntry.analytics.totalDistKm) *
        100
      : null;

  const loadDeltaPct =
    prevEntry && prevEntry.analytics.totalLoadAu > 0
      ? ((selectedEntry.analytics.totalLoadAu - prevEntry.analytics.totalLoadAu) /
          prevEntry.analytics.totalLoadAu) *
        100
      : null;

  const handleSaveSnapshot = (e) => {
    e.preventDefault();
    const nextNum = (weeklyHistory?.length || 0) + 1;
    const label = saveLabel.trim() || `第 ${nextNum} 週 (${currentWeeklyPlan.targetPhase || 'SPP'})`;
    onSaveCurrentToHistory?.(label);
    setSaveLabel('');
  };

  const a = selectedEntry.analytics;

  const currentWeekStart = useMemo(() => getWeekStartMonday(), []);
  const currentAssignedSheet = useMemo(
    () => getAssignedSheetForAthleteWeek(weeklySheets, weeklyAssignments, currentAthlete?.id, currentWeekStart),
    [weeklySheets, weeklyAssignments, currentAthlete?.id, currentWeekStart]
  );
  const weeklyCompliance = useMemo(
    () =>
      computeWeeklyCompliance(
        currentAssignedSheet,
        currentAthlete?.trainingLog || [],
        currentAthlete,
        workouts,
        currentWeekStart
      ),
    [currentAssignedSheet, currentAthlete, workouts, currentWeekStart]
  );
  const visibleTimeline = useMemo(
    () => timeline.slice(-Math.max(2, windowWeeks)),
    [timeline, windowWeeks]
  );

  return (
    <div className="space-y-4">
      <TrackMasthead
        eyebrow={`訓練分析 · ${effectivePhase}`}
        title={isStrengthOrSpeed ? '負荷與高強度天數' : '週跑量、負荷與強度比重'}
        mark={currentAthlete?.groupId === 'jumps' ? 'jump' : 'track'}
        metaRight={`${currentAthlete.name} · ${currentAthlete.mainEvent}`}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPresetBar((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold"
              title="調整圖表時間窗口與折線指標預設"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-track" />
              圖表設定
            </button>
            <button
              type="button"
              onClick={onGoToWeeklyEditor}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
            >
              前往週課表編輯
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      />

      <ServerSnapshotStrip athleteId={currentAthlete?.id} />

      {/* 模組 D：圖表配置器快速列 (chart_presets) */}
      {showPresetBar && (
        <div className="field-sheet bg-paper p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono font-bold text-ink">圖表顯示設定（自動儲存）</div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted">顯示窗口：</span>
            {[4, 6, 12].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => handleChangeWindowWeeks(w)}
                className={`px-2.5 h-7 rounded-xs font-mono font-bold border ${
                  windowWeeks === w ? 'bg-ink text-white border-ink' : 'bg-surface text-ink border-line'
                }`}
              >
                近 {w} 週
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 模組 C：本週計畫 vs 實測執行合規率雙條對照卡 */}
      {weeklyCompliance.hasPlan && (
        <section className="field-sheet p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[0.625rem] font-bold uppercase tracking-wider text-muted">
                計畫與實際 · {weeklyCompliance.weekStart} 這一週
              </div>
              <div className="font-bold text-ink text-sm">
                本週計畫 vs 實測執行合規率（{currentAthlete.name}）
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-xs font-mono font-bold border ${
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 num-precision">
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[0.6875rem]">
                <span className="text-muted">計畫 vs 實測跑量</span>
                <span className="font-bold text-ink">
                  {weeklyCompliance.actualKm} / {weeklyCompliance.plannedKm} km
                </span>
              </div>
              <div className="h-2 bg-subtle rounded-xs overflow-hidden">
                <div
                  className="h-full bg-mark"
                  style={{
                    width: `${Math.min(100, weeklyCompliance.plannedKm > 0 ? Math.round((weeklyCompliance.actualKm / weeklyCompliance.plannedKm) * 100) : 0)}%`,
                  }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[0.6875rem]">
                <span className="text-muted">計畫 vs 實測負荷 (AU)</span>
                <span className="font-bold text-track">
                  {weeklyCompliance.actualAu} / {weeklyCompliance.plannedAu} AU
                </span>
              </div>
              <div className="h-2 bg-subtle rounded-xs overflow-hidden">
                <div
                  className="h-full bg-track"
                  style={{
                    width: `${Math.min(100, weeklyCompliance.plannedAu > 0 ? Math.round((weeklyCompliance.actualAu / weeklyCompliance.plannedAu) * 100) : 0)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 組別專項微視覺（串接真實實測值，無實測誠實標示尚未登錄） */}
      {currentAthlete?.groupId === 'jumps' && (
        <TripleJumpRatioRuler
          pHop={currentAthlete?.specialtyMetrics?.tjHopPct ?? null}
          pStep={currentAthlete?.specialtyMetrics?.tjStepPct ?? null}
          pJump={currentAthlete?.specialtyMetrics?.tjJumpPct ?? null}
          measuredAt={currentAthlete?.specialtyMetrics?.tjMeasuredAt || null}
        />
      )}
      {currentAthlete?.groupId === 'sprint' && (
        <SprintVelocityLossBar
          mss={currentAthlete?.mssValue > 0 ? 30 / Number(currentAthlete.mssValue) : null}
          fly30Sec={currentAthlete?.specialtyMetrics?.fly30m || currentAthlete?.mssValue}
          vlPct={currentAthlete?.specialtyMetrics?.latestVlPct ?? null}
          measuredAt={currentAthlete?.specialtyMetrics?.latestVlDate || null}
        />
      )}

      {/* 1. 週次與歸檔控制條 */}
      <section className="field-sheet p-4 space-y-3">

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-muted mb-1">分析對象選手</label>
            <select
              value={currentAthlete.id}
              onChange={(e) => onSelectAthlete(e.target.value)}
              className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-xs sm:text-sm font-bold text-ink outline-none focus:border-track"
            >
              {athletes.map((ath) => (
                <option key={ath.id} value={ath.id}>
                  {ath.name}（主項 {ath.mainEvent}）
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-muted mb-1">
              檢視目標週次（點圖表也能換）
            </label>
            <select
              value={selectedEntry.id}
              onChange={(e) => setActiveSourceId(e.target.value)}
              className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-xs sm:text-sm font-bold text-ink outline-none focus:border-track"
            >
              {timeline.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} — {item.plan.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-muted mb-1">用哪個階段比較</label>
            <select
              value={effectivePhase}
              onChange={(e) => setPhaseOverride(e.target.value)}
              className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-xs sm:text-sm font-bold text-ink outline-none focus:border-track"
            >
              {PHASE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
          <form onSubmit={handleSaveSnapshot} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              placeholder={`輸入週次標籤（預設：第 ${(weeklyHistory?.length || 0) + 1} 週）`}
              className="w-56 h-9 px-3 rounded-xs border border-line bg-surface text-ink text-xs outline-none focus:border-track"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs bg-ink hover:bg-track text-white text-xs font-bold transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              將「目前週課表」存入週期追蹤紀錄
            </button>
          </form>

          {!selectedEntry.isCurrent && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLoadHistoryToEditor?.(selectedEntry.plan, selectedEntry.label)}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                載入此週至編輯器
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteHistoryItem?.(selectedEntry.id);
                  setActiveSourceId('current');
                }}
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xs border border-track/35 bg-track-tint text-xs font-bold text-track hover:bg-track hover:text-white transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除此週紀錄
              </button>
            </div>
          )}
        </div>
      </section>

      <AnalyticsKpiRow
        analytics={a}
        volDeltaPct={volDeltaPct}
        loadDeltaPct={loadDeltaPct}
        isStrengthOrSpeed={isStrengthOrSpeed}
      />

      <FatigueWeekCard analytics={selectedEntry.analytics} />

      <WeeklyVolumeTrendChart
        timeline={visibleTimeline}
        selectedEntryId={selectedEntry.id}
        onSelectEntry={setActiveSourceId}
        isStrengthOrSpeed={isStrengthOrSpeed}
        targetWeeklyKm={targetWeeklyKm}
        onChangeTargetWeeklyKm={setTargetWeeklyKm}
        targetWeeklyAu={targetWeeklyAu}
        onChangeTargetWeeklyAu={setTargetWeeklyAu}
        chartLineMode={chartLineMode}
        onChangeChartLineMode={handleChangeChartLineMode}
      />

      <IntensityBreakdownCard
        selectedEntry={selectedEntry}
        phaseTarget={phaseTarget}
        isStrengthOrSpeed={isStrengthOrSpeed}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HrZoneOrSubjectiveCard currentAthlete={currentAthlete} fullPhysiology={fullPhysiology} />
        <ConsistencyHeatmap
          athleteId={currentAthlete.id}
          historyLogs={fullPhysiology.pmc.history}
        />
      </div>

      <NextWeekGuidanceCard
        currentAthlete={currentAthlete}
        effectiveLabel={a.metrics.effectiveLabel}
        guidanceList={guidanceList}
        onGoToWeeklyEditor={onGoToWeeklyEditor}
      />
    </div>
  );
}
