import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  FolderOpen,
  HeartPulse,
  Info,
  Trash2,
} from 'lucide-react';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import {
  PHASE_TID_TARGETS,
  computeWeeklyAnalytics,
  generateNextWeekGuidance,
} from '../engine/analyticsEngine';
import { computeFullAthleteAnalytics } from '../engine/metricsEngine';

const SYSTEM_COLORS = {
  vo2max: 'bg-blue-600',
  threshold: 'bg-emerald-500',
  speed: 'bg-violet-500',
  specific: 'bg-rose-500',
  recovery: 'bg-slate-400',
};

const HR_ZONE_STYLES = [
  { id: 'Z1', bar: 'bg-slate-400', dot: 'bg-slate-400', badge: 'bg-slate-100 text-slate-700' },
  { id: 'Z2', bar: 'bg-emerald-500', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800' },
  { id: 'Z3', bar: 'bg-cyan-500', dot: 'bg-cyan-500', badge: 'bg-cyan-50 text-cyan-800' },
  { id: 'Z4', bar: 'bg-amber-500', dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-900' },
  { id: 'Z5', bar: 'bg-rose-500', dot: 'bg-rose-500', badge: 'bg-rose-50 text-rose-800' },
];

export default function AnalyticsPage({
  currentWeeklyPlan,
  weeklyHistory,
  athletes,
  selectedAthleteId,
  onSelectAthlete,
  workouts,
  onSaveCurrentToHistory,
  onDeleteHistoryItem,
  onLoadHistoryToEditor,
  onGoToWeeklyEditor,
}) {
  // 'current' 代表目前週課表，或選取某筆 hist.id
  const [activeSourceId, setActiveSourceId] = useState('current');
  const [phaseOverride, setPhaseOverride] = useState('');
  const [saveLabel, setSaveLabel] = useState('');

  // 圖表進階檢視控制：目標週跑量參考線 ＆ 雙軸折線指標切換 ('load' | 'ef')
  const currentAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) || athletes[0],
    [athletes, selectedAthleteId]
  );

  const defaultTargetKm =
    currentAthlete.mainEvent === '1500m' || currentAthlete.mainEvent === '5000m' ? 62 : 44;
  const [targetWeeklyKm, setTargetWeeklyKm] = useState(defaultTargetKm);
  const [chartLineMode, setChartLineMode] = useState('load'); // 'load' | 'ef'

  // 熱力圖指標切換：'distanceKm' | 'durationMin' | 'trimp'
  const [heatmapMetric, setHeatmapMetric] = useState('distanceKm');
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState(null);

  useEffect(() => {
    setTargetWeeklyKm(
      currentAthlete.mainEvent === '1500m' || currentAthlete.mainEvent === '5000m' ? 62 : 44
    );
    setSelectedHeatmapDate(null);
  }, [currentAthlete.id, currentAthlete.mainEvent]);

  const fullPhysiology = useMemo(
    () => computeFullAthleteAnalytics(currentAthlete),
    [currentAthlete]
  );

  // 計算所有歷週 ＋ 目前週課表之分析序列
  const timeline = useMemo(() => {
    const baseEf = fullPhysiology.ef.overallEf || 1.65;
    const histItems = (weeklyHistory || []).map((item, idx) => {
      const analytics = computeWeeklyAnalytics(item.plan, currentAthlete, workouts);
      const lowRatio = (analytics.tidPct?.low || 75) / 100;
      const estEf = Number((baseEf - 0.04 + idx * 0.015 + (lowRatio - 0.75) * 0.08).toFixed(2));
      return {
        id: item.id,
        label: item.label,
        isCurrent: false,
        savedAt: item.savedAt,
        plan: item.plan,
        analytics,
        efValue: estEf,
      };
    });

    const curAnalytics = computeWeeklyAnalytics(
      currentWeeklyPlan,
      currentAthlete,
      workouts
    );

    return [
      ...histItems,
      {
        id: 'current',
        label: '目前週課表',
        isCurrent: true,
        savedAt: '編輯中',
        plan: currentWeeklyPlan,
        analytics: curAnalytics,
        efValue: Number(baseEf.toFixed(2)),
      },
    ];
  }, [weeklyHistory, currentWeeklyPlan, currentAthlete, workouts, fullPhysiology.ef.overallEf]);

  const selectedIndex = useMemo(() => {
    const idx = timeline.findIndex((t) => t.id === activeSourceId);
    return idx >= 0 ? idx : timeline.length - 1;
  }, [timeline, activeSourceId]);

  const selectedEntry = timeline[selectedIndex];
  const prevEntry = selectedIndex > 0 ? timeline[selectedIndex - 1] : null;

  const effectivePhase =
    phaseOverride || selectedEntry.analytics.targetPhase || 'SPP';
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

  // Karvonen 心率五區分佈統計（依據選手實測訓練日誌）
  const hrZoneDistribution = useMemo(() => {
    const zones = fullPhysiology.karvonen.zones;
    const buckets = zones.map((z, idx) => ({
      ...z,
      style: HR_ZONE_STYLES[idx] || HR_ZONE_STYLES[0],
      minutes: 0,
      distKm: 0,
      sessions: 0,
    }));

    for (const log of fullPhysiology.pmc.history) {
      const hr = Number(log.avgHr) || 0;
      const dur = Number(log.durationMin) || 0;
      const dist = Number(log.distanceKm) || 0;
      let matchedIdx = 0;
      for (let i = zones.length - 1; i >= 0; i--) {
        if (hr >= zones[i].low) {
          matchedIdx = i;
          break;
        }
      }
      buckets[matchedIdx].minutes += dur;
      buckets[matchedIdx].distKm += dist;
      buckets[matchedIdx].sessions += 1;
    }

    const totalMin = buckets.reduce((acc, b) => acc + b.minutes, 0);
    const enriched = buckets.map((b) => ({
      ...b,
      distKm: Number(b.distKm.toFixed(1)),
      pct: totalMin > 0 ? Math.round((b.minutes / totalMin) * 100) : 0,
    }));

    const lowMin = (enriched[0]?.minutes || 0) + (enriched[1]?.minutes || 0);
    const lowPct = totalMin > 0 ? Math.round((lowMin / totalMin) * 100) : 0;
    const highPct = totalMin > 0 ? 100 - lowPct : 0;

    return {
      totalMin,
      lowPct,
      highPct,
      zones: enriched,
    };
  }, [fullPhysiology]);

  // 12 週（84 天）訓練穩定度熱力圖資料建構
  const heatmapData = useMemo(() => {
    const logs = fullPhysiology.pmc.history;
    const latestStr =
      logs.length > 0 ? logs[logs.length - 1].date : new Date().toISOString().slice(0, 10);

    const parseUtc = (str) => {
      const [y, m, d] = str.split('-').map(Number);
      return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
    };
    const fmtUtc = (dt) => dt.toISOString().slice(0, 10);

    const anchorDate = parseUtc(latestStr);
    // 對齊至該週週日（Monday=0 ... Sunday=6）
    const dowMon0 = (anchorDate.getUTCDay() + 6) % 7;
    const endSunday = new Date(anchorDate);
    endSunday.setUTCDate(endSunday.getUTCDate() + (6 - dowMon0));

    const byDate = new Map();
    for (const item of logs) {
      const prev = byDate.get(item.date);
      if (!prev) {
        byDate.set(item.date, {
          date: item.date,
          distanceKm: Number(item.distanceKm) || 0,
          durationMin: Number(item.durationMin) || 0,
          trimp: Number(item.trimp) || 0,
          avgHr: Number(item.avgHr) || 0,
          notes: [item.note || '訓練紀錄'],
          sources: [item.source || '手動紀錄'],
          count: 1,
        });
      } else {
        prev.distanceKm = Number((prev.distanceKm + (Number(item.distanceKm) || 0)).toFixed(2));
        prev.durationMin += Number(item.durationMin) || 0;
        prev.trimp = Number((prev.trimp + (Number(item.trimp) || 0)).toFixed(1));
        prev.avgHr = Math.round((prev.avgHr + (Number(item.avgHr) || 0)) / 2);
        prev.notes.push(item.note || '訓練紀錄');
        prev.count += 1;
      }
    }

    const weeks = [];
    const startMonday = new Date(endSunday);
    startMonday.setUTCDate(startMonday.getUTCDate() - 83); // 共 12 週 = 84 天

    let maxDist = 12;
    let maxDur = 60;
    let maxTrimp = 90;

    for (const v of byDate.values()) {
      if (v.distanceKm > maxDist) maxDist = v.distanceKm;
      if (v.durationMin > maxDur) maxDur = v.durationMin;
      if (v.trimp > maxTrimp) maxTrimp = v.trimp;
    }

    for (let w = 0; w < 12; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startMonday);
        cur.setUTCDate(startMonday.getUTCDate() + w * 7 + d);
        const dateStr = fmtUtc(cur);
        const record = byDate.get(dateStr) || null;
        days.push({
          date: dateStr,
          shortDate: dateStr.slice(5),
          dowIndex: d,
          isFuture: cur > anchorDate,
          record,
        });
      }
      weeks.push({
        weekIndex: w,
        headerLabel: days[0].shortDate,
        days,
      });
    }

    const totalLoggedKm = Number(
      logs.reduce((acc, x) => acc + (Number(x.distanceKm) || 0), 0).toFixed(1)
    );
    const totalLoggedTrimp = Math.round(
      logs.reduce((acc, x) => acc + (Number(x.trimp) || 0), 0)
    );
    const peakTrimp = logs.reduce((mx, x) => Math.max(mx, Number(x.trimp) || 0), 0);

    return {
      weeks,
      byDate,
      latestStr,
      maxDist,
      maxDur,
      maxTrimp,
      totalSessions: logs.length,
      activeDays: byDate.size,
      totalLoggedKm,
      totalLoggedTrimp,
      peakTrimp: Number(peakTrimp.toFixed(1)),
    };
  }, [fullPhysiology.pmc.history]);

  const activeHeatmapRecord = useMemo(() => {
    const targetDate = selectedHeatmapDate || heatmapData.latestStr;
    return heatmapData.byDate.get(targetDate) || null;
  }, [selectedHeatmapDate, heatmapData]);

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
    const label =
      saveLabel.trim() || `第 ${nextNum} 週 (${currentWeeklyPlan.targetPhase || 'SPP'})`;
    onSaveCurrentToHistory?.(label);
    setSaveLabel('');
  };

  // SVG 歷週結構圖尺寸與比例計算（納入目標週跑量參考線）
  const safeTargetKm = Math.max(5, Number(targetWeeklyKm) || 40);
  const maxWeekKm = Math.max(
    10,
    safeTargetKm * 1.18,
    ...timeline.map((t) => t.analytics.totalDistKm * 1.15)
  );
  const maxWeekLoad = Math.max(
    500,
    ...timeline.map((t) => t.analytics.totalLoadAu * 1.15)
  );
  const efValues = timeline.map((t) => t.efValue);
  const minEf = Math.max(0.8, Math.min(...efValues) - 0.12);
  const maxEf = Math.max(minEf + 0.25, Math.max(...efValues) + 0.1);

  const maxDailyKm = Math.max(
    5,
    ...selectedEntry.analytics.dailyBreakdown.map((d) => d.distKm * 1.15)
  );

  const checkRangeStatus = (val, [lo, hi]) => {
    if (val < lo) return { text: '偏低', cls: 'bg-amber-100 text-amber-900' };
    if (val > hi) return { text: '偏高', cls: 'bg-rose-100 text-rose-800' };
    return { text: '適中', cls: 'bg-emerald-100 text-emerald-800' };
  };

  const getHeatmapCellColor = (cell) => {
    if (cell.isFuture) return 'bg-slate-50 border-slate-100 opacity-50';
    if (!cell.record) return 'bg-slate-100 border-slate-200/80 hover:border-slate-400';

    const val =
      heatmapMetric === 'distanceKm'
        ? cell.record.distanceKm
        : heatmapMetric === 'durationMin'
          ? cell.record.durationMin
          : cell.record.trimp;
    const maxRef =
      heatmapMetric === 'distanceKm'
        ? heatmapData.maxDist
        : heatmapMetric === 'durationMin'
          ? heatmapData.maxDur
          : heatmapData.maxTrimp;

    const ratio = maxRef > 0 ? val / maxRef : 0;
    if (ratio >= 0.78) return 'bg-blue-700 border-blue-800 text-white';
    if (ratio >= 0.52) return 'bg-blue-500 border-blue-600 text-white';
    if (ratio >= 0.28) return 'bg-sky-400 border-sky-500 text-white';
    return 'bg-sky-200 border-sky-300 text-slate-900';
  };

  const a = selectedEntry.analytics;
  const targetLineY = 190 - (safeTargetKm / maxWeekKm) * 150;

  return (
    <div className="space-y-5">
      {/* ==================== 1. 頂部控制與週期歸檔面板 ==================== */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              訓練跑量、負荷量與強度比重分析
            </h2>
            <p className="text-xs text-slate-500">
              量化檢視每週跑量結構、心率極化分佈、訓練穩定度與五大系統比重，作為下週開立課表之依據
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToWeeklyEditor}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            前往週課表編輯
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 選手、檢視週次與評估週期選擇 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              分析對象選手
            </label>
            <select
              value={currentAthlete.id}
              onChange={(e) => onSelectAthlete(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 outline-none focus:border-blue-500"
            >
              {athletes.map((ath) => (
                <option key={ath.id} value={ath.id}>
                  {ath.name}（主項 {ath.mainEvent}）
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              檢視目標週次（點擊圖表亦可切換）
            </label>
            <select
              value={selectedEntry.id}
              onChange={(e) => setActiveSourceId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 outline-none focus:border-blue-500"
            >
              {timeline.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} — {item.plan.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              比重檢核基準週期
            </label>
            <select
              value={effectivePhase}
              onChange={(e) => setPhaseOverride(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-900 outline-none focus:border-blue-500"
            >
              {PHASE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 儲存當週紀錄 / 管理歷史週紀錄 */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <form onSubmit={handleSaveSnapshot} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={saveLabel}
              onChange={(e) => setSaveLabel(e.target.value)}
              placeholder={`輸入週次標籤（預設：第 ${(weeklyHistory?.length || 0) + 1} 週）`}
              className="w-56 h-9 px-3 rounded-lg border border-slate-300 text-xs outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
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
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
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
                className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除此週紀錄
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ==================== 2. 四大核心量化指標卡 ==================== */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>預估週總跑量</span>
            {volDeltaPct !== null && (
              <span
                className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                  volDeltaPct > 15
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {volDeltaPct >= 0 ? '+' : ''}
                {volDeltaPct.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="text-2xl font-extrabold text-slate-900">
            {a.totalDistKm} <span className="text-xs font-semibold text-slate-500">km</span>
          </div>
          <div className="text-[11px] text-slate-500">
            熱身 {a.partDistKm.warmup}｜主課 {a.partDistKm.main}｜輔助 {a.partDistKm.aux} km
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>週總訓練負荷 (sRPE)</span>
            {loadDeltaPct !== null && (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                {loadDeltaPct >= 0 ? '+' : ''}
                {loadDeltaPct.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="text-2xl font-extrabold text-blue-700">
            {a.totalLoadAu} <span className="text-xs font-semibold text-slate-500">AU</span>
          </div>
          <div className="text-[11px] text-slate-500">
            預估總訓練時間 {a.totalDurationMin} 分鐘
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
          <div className="text-xs font-semibold text-slate-500">中高強度跑量比重 (Z3+)</div>
          <div className="text-2xl font-extrabold text-slate-900">
            {a.qualityPct}%{' '}
            <span className="text-xs font-semibold text-slate-500">
              ({a.qualityDistKm} km)
            </span>
          </div>
          <div className="text-[11px] text-slate-500">
            閾值 {a.moderateDistKm} km｜無氧與極速 {a.highDistKm} km
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1">
          <div className="text-xs font-semibold text-slate-500">訓練頻率與負荷單調性</div>
          <div className="text-2xl font-extrabold text-slate-900">
            {a.trainingDays} 天{' '}
            <span className="text-xs font-semibold text-slate-500">
              / {a.totalSessions} 練
            </span>
          </div>
          <div className="text-[11px] text-slate-500">
            單調性 {a.monotony}｜峰值：{a.peakDay.dayLabel} ({a.peakDay.loadAu} AU)
          </div>
        </div>
      </section>

      {/* ==================== 3. 每週訓練量結構與雙軸趨勢圖 ==================== */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              每週訓練跑量結構與負荷／有氧效率追蹤圖
            </h3>
            <p className="text-xs text-slate-500">
              長條堆疊顯示各週強度區間跑量（km），虛線標示週目標跑量，折線可切換總負荷（AU）或有氧效率（EF）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
              <span>週目標</span>
              <input
                type="number"
                min="10"
                max="180"
                step="2"
                value={targetWeeklyKm}
                onChange={(e) => setTargetWeeklyKm(Number(e.target.value) || 40)}
                className="w-12 text-center font-extrabold text-slate-900 bg-white border border-slate-300 rounded px-1 py-0.5 outline-none focus:border-blue-500 tabular-nums"
              />
              <span>km</span>
            </label>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setChartLineMode('load')}
                className={`px-2.5 py-1 rounded-md transition ${
                  chartLineMode === 'load'
                    ? 'bg-white text-amber-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                折線：總負荷 AU
              </button>
              <button
                type="button"
                onClick={() => setChartLineMode('ef')}
                className={`px-2.5 py-1 rounded-md transition ${
                  chartLineMode === 'ef'
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                折線：有氧效率 EF
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
            Z1–Z2 低強度有氧
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Z3 閾值巡航
          </span>
          <span className="inline-flex items-center gap-1 text-blue-700">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
            Z4+ VO2max／專項／極速
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700">
            <span className="w-3.5 border-t-2 border-dashed border-rose-500" />
            目標跑量 ({safeTargetKm} km)
          </span>
          {chartLineMode === 'load' ? (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <span className="w-3 h-0.5 bg-amber-500" />
              週總負荷 (AU)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-violet-700">
              <span className="w-3 h-0.5 bg-violet-600" />
              有氧效率 EF (m/min/bpm)
            </span>
          )}
        </div>

        {/* 響應式 SVG 堆疊長條＋目標虛線＋雙軸折線圖 */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${Math.max(560, timeline.length * 130)} 240`}
            className="w-full min-w-[480px] h-60 select-none"
          >
            {/* 水平參考格線 */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = 190 - ratio * 150;
              const kmVal = Math.round(maxWeekKm * ratio);
              return (
                <g key={idx}>
                  <line
                    x1="44"
                    y1={y}
                    x2={Math.max(520, timeline.length * 130 - 30)}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                  />
                  <text
                    x="38"
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-semibold"
                  >
                    {kmVal}k
                  </text>
                </g>
              );
            })}

            {/* 目標週跑量參考虛線 */}
            <line
              x1="44"
              y1={targetLineY}
              x2={Math.max(520, timeline.length * 130 - 30)}
              y2={targetLineY}
              stroke="#f43f5e"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={Math.max(520, timeline.length * 130 - 34)}
              y={Math.max(14, targetLineY - 4)}
              textAnchor="end"
              className="fill-rose-600 text-[10px] font-bold"
            >
              目標 {safeTargetKm} km
            </text>

            {/* 堆疊長條 */}
            {timeline.map((item, idx) => {
              const chartWidth = Math.max(520, timeline.length * 130 - 30) - 44;
              const step = chartWidth / timeline.length;
              const cx = 44 + step * idx + step / 2;
              const barW = Math.min(54, step * 0.56);
              const x = cx - barW / 2;

              const hLow = (item.analytics.easyDistKm / maxWeekKm) * 150;
              const hMod = (item.analytics.moderateDistKm / maxWeekKm) * 150;
              const hHigh = (item.analytics.highDistKm / maxWeekKm) * 150;

              const yLow = 190 - hLow;
              const yMod = yLow - hMod;
              const yHigh = yMod - hHigh;
              const isSelected = item.id === selectedEntry.id;

              return (
                <g
                  key={item.id}
                  onClick={() => setActiveSourceId(item.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <rect
                      x={x - 6}
                      y="24"
                      width={barW + 12}
                      height="196"
                      rx="8"
                      fill="#eff6ff"
                      stroke="#93c5fd"
                    />
                  )}
                  <rect x={x} y={yLow} width={barW} height={Math.max(0, hLow)} fill="#cbd5e1" />
                  <rect x={x} y={yMod} width={barW} height={Math.max(0, hMod)} fill="#10b981" />
                  <rect
                    x={x}
                    y={yHigh}
                    width={barW}
                    height={Math.max(0, hHigh)}
                    rx="2"
                    fill="#2563eb"
                  />

                  <text
                    x={cx}
                    y={Math.max(16, yHigh - 6)}
                    textAnchor="middle"
                    className="fill-slate-800 text-[11px] font-bold"
                  >
                    {item.analytics.totalDistKm} km
                  </text>

                  <text
                    x={cx}
                    y="208"
                    textAnchor="middle"
                    className={`text-[11px] ${
                      isSelected ? 'fill-blue-700 font-extrabold' : 'fill-slate-600 font-semibold'
                    }`}
                  >
                    {item.label}
                  </text>
                  <text
                    x={cx}
                    y="222"
                    textAnchor="middle"
                    className={`text-[10px] font-bold ${
                      chartLineMode === 'load' ? 'fill-amber-700' : 'fill-violet-700'
                    }`}
                  >
                    {chartLineMode === 'load'
                      ? `${item.analytics.totalLoadAu} AU`
                      : `EF ${item.efValue.toFixed(2)}`}
                  </text>
                </g>
              );
            })}

            {/* 次座標折線與節點 */}
            {timeline.length > 1 && (
              <polyline
                fill="none"
                stroke={chartLineMode === 'load' ? '#f59e0b' : '#7c3aed'}
                strokeWidth="2.5"
                points={timeline
                  .map((item, idx) => {
                    const chartWidth = Math.max(520, timeline.length * 130 - 30) - 44;
                    const step = chartWidth / timeline.length;
                    const cx = 44 + step * idx + step / 2;
                    const cy =
                      chartLineMode === 'load'
                        ? 190 - (item.analytics.totalLoadAu / maxWeekLoad) * 145
                        : 190 - ((item.efValue - minEf) / (maxEf - minEf)) * 135;
                    return `${cx},${cy}`;
                  })
                  .join(' ')}
              />
            )}
            {timeline.map((item, idx) => {
              const chartWidth = Math.max(520, timeline.length * 130 - 30) - 44;
              const step = chartWidth / timeline.length;
              const cx = 44 + step * idx + step / 2;
              const cy =
                chartLineMode === 'load'
                  ? 190 - (item.analytics.totalLoadAu / maxWeekLoad) * 145
                  : 190 - ((item.efValue - minEf) / (maxEf - minEf)) * 135;
              return (
                <circle
                  key={`pt-${item.id}`}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="#ffffff"
                  stroke={chartLineMode === 'load' ? '#d97706' : '#6d28d9'}
                  strokeWidth="2.5"
                />
              );
            })}
          </svg>
        </div>
      </section>

      {/* ==================== 4. 單週每日跑量結構 ＋ 強度比重檢核 ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 左欄：單週每日跑量與負荷分佈（週一 ～ 週日） */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                單週每日跑量與負荷分佈（{selectedEntry.label}）
              </h3>
              <p className="text-[11px] text-slate-500">
                檢視高低負荷日是否維持強弱交替（熱身／主課／輔助構成）
              </p>
            </div>
          </div>

          <div className="space-y-2.5 tabular-nums">
            {a.dailyBreakdown.map((d) => {
              const wPct = (d.warmupDistM / 1000 / maxDailyKm) * 100;
              const mPct = (d.mainDistM / 1000 / maxDailyKm) * 100;
              const auxPct = (d.auxDistM / 1000 / maxDailyKm) * 100;

              return (
                <div key={d.dayKey} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">
                      {d.dayLabel}{' '}
                      <span className="font-normal text-slate-500">
                        {d.isRest ? '（休息）' : `（${d.sessionCount} 練）`}
                      </span>
                    </span>
                    <span className="font-bold text-slate-700">
                      {d.isRest ? '0 km｜0 AU' : `${d.distKm} km｜${d.loadAu} AU`}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
                    {wPct > 0 && (
                      <div
                        style={{ width: `${wPct}%` }}
                        className="bg-amber-400"
                        title={`熱身 ${(d.warmupDistM / 1000).toFixed(1)} km`}
                      />
                    )}
                    {mPct > 0 && (
                      <div
                        style={{ width: `${mPct}%` }}
                        className="bg-blue-600"
                        title={`主課表 ${(d.mainDistM / 1000).toFixed(1)} km`}
                      />
                    )}
                    {auxPct > 0 && (
                      <div
                        style={{ width: `${auxPct}%` }}
                        className="bg-emerald-500"
                        title={`輔助／緩和 ${(d.auxDistM / 1000).toFixed(1)} km`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-1 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              熱身跑量 ({a.partDistKm.warmup} km)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
              主課跑量 ({a.partDistKm.main} km)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              輔助／緩和 ({a.partDistKm.aux} km)
            </span>
          </div>
        </section>

        {/* 右欄：三區強度比重與五大訓練系統構成 */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              課表強度比重檢核（對照：{phaseTarget.label}）
            </h3>
            <p className="text-[11px] text-slate-500">{phaseTarget.desc}</p>
          </div>

          <div className="space-y-2.5 tabular-nums">
            {[
              {
                label: '低強度有氧 (Z1–Z2)',
                pct: a.tidPct.low,
                km: a.easyDistKm,
                range: phaseTarget.lowRange,
                barCls: 'bg-slate-500',
              },
              {
                label: '乳酸閾值／次閾值 (Z3)',
                pct: a.tidPct.moderate,
                km: a.moderateDistKm,
                range: phaseTarget.modRange,
                barCls: 'bg-emerald-500',
              },
              {
                label: '高強度間歇／專項／極速 (Z4+)',
                pct: a.tidPct.high,
                km: a.highDistKm,
                range: phaseTarget.highRange,
                barCls: 'bg-blue-600',
              },
            ].map((row, idx) => {
              const status = checkRangeStatus(row.pct, row.range);
              return (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{row.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        建議 {row.range[0]}–{row.range[1]}%
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {row.pct}% ({row.km} km)
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${status.cls}`}>
                        {status.text}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div style={{ width: `${Math.min(100, row.pct)}%` }} className={`h-full ${row.barCls}`} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* 五大訓練系統負荷比重 */}
          <div className="pt-2 border-t border-slate-100 space-y-2 tabular-nums">
            <div className="text-xs font-bold text-slate-700">五大訓練系統負荷佔比 (AU)</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {GOAL_OPTIONS.map((g) => {
                const st = a.systemStats[g.id] || { loadAu: 0, distM: 0, count: 0 };
                const loadPct =
                  a.totalLoadAu > 0 ? Math.round((st.loadAu / a.totalLoadAu) * 100) : 0;
                return (
                  <div
                    key={g.id}
                    className="p-2 rounded-lg border border-slate-200 bg-white flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                      <span className={`w-2 h-2 rounded-full ${SYSTEM_COLORS[g.id]}`} />
                      <span className="truncate">{g.short}</span>
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1">
                      {loadPct}%{' '}
                      <span className="text-[11px] font-normal text-slate-500">
                        ({st.loadAu} AU)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* ==================== 5. 實測心率五區極化分佈 ＋ 12 週訓練穩定度熱力圖 ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 左欄：Karvonen 心率五區與 80/20 極化檢視 */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-rose-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  實測心率五區分佈與 80/20 極化檢視
                </h3>
                <p className="text-[11px] text-slate-500">
                  依據 {currentAthlete.name} 之 Karvonen 儲備心率區間（HRmax {fullPhysiology.hrMax}／RHR {fullPhysiology.karvonen.rhr} bpm）統計訓練日誌時數
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border tabular-nums ${
                hrZoneDistribution.lowPct >= 65
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              低強度 {hrZoneDistribution.lowPct}% / 中高強度 {hrZoneDistribution.highPct}%
            </span>
          </div>

          {hrZoneDistribution.totalMin === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
              尚無實測心率訓練紀錄，可於「生理監控」頁面新增或匯入 CSV 活動資料。
            </div>
          ) : (
            <div className="space-y-3 tabular-nums">
              {/* 五區堆疊橫條 */}
              <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {hrZoneDistribution.zones.map(
                  (z) =>
                    z.pct > 0 && (
                      <div
                        key={z.id}
                        style={{ width: `${z.pct}%` }}
                        className={`${z.style.bar} transition-all`}
                        title={`${z.name}：${z.minutes} 分鐘 (${z.pct}%)`}
                      />
                    )
                )}
              </div>

              <div className="space-y-2">
                {hrZoneDistribution.zones.map((z) => (
                  <div
                    key={z.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${z.style.dot}`} />
                      <span className="font-bold text-slate-800">{z.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {z.low}–{z.high} bpm
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">
                        {z.minutes} min / {z.distKm} km
                      </span>
                      <span className={`px-1.5 py-0.5 rounded font-extrabold text-[11px] ${z.style.badge}`}>
                        {z.pct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 右欄：12 週（84 天）訓練穩定度熱力圖 */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  近期 12 週訓練穩定度熱力圖
                </h3>
                <p className="text-[11px] text-slate-500">
                  點擊任一日期格可檢視當日實測跑量、心率與 TRIMP 負荷明細
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-bold">
              {[
                { id: 'distanceKm', label: '跑量 km' },
                { id: 'durationMin', label: '時間 min' },
                { id: 'trimp', label: 'TRIMP' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHeatmapMetric(opt.id)}
                  className={`px-2 py-1 rounded-md transition ${
                    heatmapMetric === opt.id
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 12 週 × 7 天網格 */}
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex items-start gap-1.5 min-w-full">
              {/* 星期列標籤 */}
              <div className="flex flex-col gap-1 pt-5 pr-1 text-[10px] font-bold text-slate-400">
                {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
                  <div key={d} className="h-5 flex items-center">
                    {d}
                  </div>
                ))}
              </div>

              <div className="flex-1 grid grid-cols-12 gap-1">
                {heatmapData.weeks.map((wk, wIdx) => (
                  <div key={wk.weekIndex} className="flex flex-col gap-1">
                    <div className="h-4 text-[9px] font-semibold text-slate-400 text-center truncate tabular-nums">
                      {wIdx % 2 === 0 || wIdx === 11 ? wk.headerLabel : ''}
                    </div>
                    {wk.days.map((cell) => {
                      const isPicked =
                        (selectedHeatmapDate || heatmapData.latestStr) === cell.date;
                      const titleText = cell.record
                        ? `${cell.date}｜${cell.record.notes.join(' + ')}｜${cell.record.distanceKm} km｜${cell.record.durationMin} min｜TRIMP ${cell.record.trimp}`
                        : `${cell.date}｜無紀錄`;
                      return (
                        <button
                          key={cell.date}
                          type="button"
                          onClick={() => setSelectedHeatmapDate(cell.date)}
                          title={titleText}
                          className={`h-5 w-full rounded border transition ${getHeatmapCellColor(
                            cell
                          )} ${isPicked ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 選中日期明細列與累積摘要 */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 tabular-nums">
            {activeHeatmapRecord ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-slate-900">
                  {activeHeatmapRecord.date}：{activeHeatmapRecord.notes.join(' ＋ ')}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <span>{activeHeatmapRecord.distanceKm} km</span>
                  <span>｜{activeHeatmapRecord.durationMin} min</span>
                  <span>｜均心 {activeHeatmapRecord.avgHr} bpm</span>
                  <span className="text-blue-700 font-bold">
                    ｜TRIMP {activeHeatmapRecord.trimp}
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">
                {selectedHeatmapDate || heatmapData.latestStr}：當日無登錄訓練紀錄（休息或待匯入）
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/80 grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500">紀錄天數：</span>
                <strong className="text-slate-900">{heatmapData.activeDays} 天</strong>
              </div>
              <div>
                <span className="text-slate-500">累積跑量：</span>
                <strong className="text-slate-900">{heatmapData.totalLoggedKm} km</strong>
              </div>
              <div>
                <span className="text-slate-500">峰值 TRIMP：</span>
                <strong className="text-blue-700">{heatmapData.peakTrimp}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ==================== 6. 下次開立課表之調整依據 ==================== */}
      <section className="bg-white rounded-2xl border-2 border-slate-900/10 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                下次開立課表之量化調整依據
              </h3>
              <p className="text-[11px] text-slate-300">
                依據 {currentAthlete.name} 之能力輪廓（{a.metrics.effectiveLabel}，主項{' '}
                {currentAthlete.mainEvent}）與本週訓練比重自動檢核
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToWeeklyEditor}
            className="px-3.5 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            依分析結果調整週課表
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {guidanceList.map((item, idx) => {
            const style =
              item.level === 'warn'
                ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                : item.level === 'good'
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-slate-50 border-slate-200 text-slate-900';

            const Icon =
              item.level === 'warn'
                ? AlertTriangle
                : item.level === 'good'
                  ? CheckCircle2
                  : Info;

            const iconCls =
              item.level === 'warn'
                ? 'text-amber-600'
                : item.level === 'good'
                  ? 'text-emerald-600'
                  : 'text-blue-600';

            return (
              <div key={idx} className={`p-3.5 rounded-xl border ${style} space-y-1`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Icon className={`w-4 h-4 shrink-0 ${iconCls}`} />
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded bg-white/80 border border-black/10">
                    {item.category}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold">{item.title}</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed pl-6">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
