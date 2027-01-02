import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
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
    <div className="home-wrap space-y-4">
      <section className="hero-block flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="space-y-1">
          <div className="text-sm text-[rgb(var(--hero-soft))]">
            {currentAthlete?.name || '選手'} · {effectivePhase} · {selectedEntry.label}
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-scoreboard text-4xl font-black leading-none text-[rgb(var(--hero-accent))] tabular-nums">
              {isStrengthOrSpeed ? a.totalLoadAu : a.totalDistKm}
            </span>
            <span className="text-base font-bold">
              {isStrengthOrSpeed ? `AU 預估週負荷（重的課 ${a.highCnsDays || 0} 天）` : `km 預估週跑量（總時長 ${a.totalDurationMin} 分）`}
            </span>
          </div>
        </div>
        <div role="group" aria-label="圖要看幾週" className="flex rounded-full bg-white/12 p-1">
          {[4, 6, 12].map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={windowWeeks === w}
              onClick={() => handleChangeWindowWeeks(w)}
              className={`min-h-10 rounded-full px-3.5 text-sm font-bold ${
                windowWeeks === w ? 'bg-[rgb(var(--hero-accent))] text-[rgb(var(--hero-on-accent))]' : 'text-white/80 hover:text-white'
              }`}
            >
              近 {w} 週
            </button>
          ))}
        </div>
      </section>

      <ServerSnapshotStrip athleteId={currentAthlete?.id} />

      {/* 模組 C：這週照課表練了多少 */}
      {weeklyCompliance.hasPlan && (
        <section data-guide="plan" className="field-sheet p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-ink text-sm">這週照課表練了多少</div>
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
                <span className="text-muted">跑量</span>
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
                <span className="text-muted">負荷（分鐘 × 吃力程度）</span>
                <span className="font-bold text-track">
                  {weeklyCompliance.actualAu} / {weeklyCompliance.plannedAu}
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
      <section data-guide="pick" className="field-sheet p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-muted mb-1">
              看哪一週（點圖也能換）
            </label>
            <select
              value={selectedEntry.id}
              onChange={(e) => setActiveSourceId(e.target.value)}
              className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-sm font-bold text-ink outline-none focus:border-track"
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
              className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-sm font-bold text-ink outline-none focus:border-track"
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
              aria-label="這一週的名稱"
              placeholder={`取個名字，例：第 ${(weeklyHistory?.length || 0) + 1} 週`}
              className="w-56 h-11 px-3 rounded-xs border border-line bg-surface text-ink text-sm outline-none focus:border-track"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xs bg-ink hover:bg-track text-white text-sm font-bold transition-colors"
            >
              把這週課表存起來比較
            </button>
          </form>

          {!selectedEntry.isCurrent && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLoadHistoryToEditor?.(selectedEntry.plan, selectedEntry.label)}
                className="inline-flex items-center gap-1 px-3.5 h-11 rounded-xs border border-line bg-surface text-sm font-bold text-ink hover:bg-subtle"
              >
                把這週拿回去編輯
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteHistoryItem?.(selectedEntry.id);
                  setActiveSourceId('current');
                }}
                className="btn-risk link-btn inline-flex items-center gap-1 px-3 h-11 rounded-xs border border-track/35 bg-track-tint text-sm font-bold text-track hover:bg-track hover:text-white transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪掉這週
              </button>
            </div>
          )}
        </div>
      </section>

      <div data-guide="kpi">
        <AnalyticsKpiRow
          analytics={a}
          volDeltaPct={volDeltaPct}
          loadDeltaPct={loadDeltaPct}
          isStrengthOrSpeed={isStrengthOrSpeed}
        />
      </div>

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
