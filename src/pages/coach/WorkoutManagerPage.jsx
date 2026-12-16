import { formatLoadRatio } from '../../engine/core/loadUnification';
import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BatteryCharging,
  CalendarPlus,
  FileCheck2,
  Filter,
  HeartPulse,
  LayoutDashboard,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Table2,
  Zap,
} from 'lucide-react';
import {
  GOAL_OPTIONS,
  PHASE_OPTIONS,
  READINESS_OPTIONS,
} from '../../data/defaultWorkouts';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import {
  calculateWorkoutPrescription,
  filterWorkouts,
} from '../../engine/paceCalculator';
import { useApp } from '../../contexts/AppContext';
import { fmtSpeedWithUnit } from '../../engine/core/baselineStatus';
import CompactWorkoutTable from '../../components/CompactWorkoutTable';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
import { normalizeWorkoutToV2 } from '../../features/workouts/workoutAdapter';
import { WORKOUT_TYPE_FILTERS, matchesTypeFilter } from '../../features/workouts/workoutModel';
import { formatTaipeiDateTime } from '../../utils/taipeiDate';
import { formatHrvBand } from '../../engine/core/hrvMonitor';

const GRID_COL_CLASS = {
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
};

export default function WorkoutManagerPage() {
  const {
    workouts,
    athletes,
    weeklySheets,
    activeWeekStart,
    currentAthlete,
    currentGroup,
    currentMetrics,
    fullPhysiology,
    appConfig,
    updateAppConfig,
    readiness,
    setReadiness,
    setDetailState,
    setWorkoutEditorState,
    handleDeleteWorkout,
    handleAssignWorkoutToWeekly,
    syncAthleteGarmin,
    syncingAthleteId,
    openSyncAuditDrawer,
    activeSyncAuditReport,
    setLayoutStudioOpen,
    showToast,
  } = useApp();

  const navigate = useNavigate();

  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [selectedPhases, setSelectedPhases] = useState([]);
  const [onlyExtended, setOnlyExtended] = useState(false);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [quickDay, setQuickDay] = useState('tue');
  const [quickWorkoutId, setQuickWorkoutId] = useState('');

  const layout = appConfig?.coach_ui_layout || {};
  const viewMode = layout.workoutViewMode === 'grid' ? 'grid' : 'table';
  const gridCols = Number(layout.gridColumns) || 3;
  const visibleColumns = layout.visibleWorkoutColumns;
  const tableDensity = layout.tableDensity || 'compact';

  const setViewMode = (mode) => {
    updateAppConfig(
      {
        coach_ui_layout: {
          ...layout,
          workoutViewMode: mode,
        },
      },
      { silent: true }
    );
  };

  const toggleFilterValue = (list, setList, val) => {
    if (multiSelect) {
      setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
    } else {
      setList(list.includes(val) ? [] : [val]);
    }
  };

  const activeGroupId = currentAthlete?.groupId || 'distance';

  const visibleWorkouts = useMemo(() => {
    const base = filterWorkouts(workouts, {
      goals: selectedGoals,
      phases: selectedPhases,
      readiness,
      onlyExtended,
    }).filter((w) => {
      if (!showAllGroups && !getWorkoutGroupIds(w).includes(activeGroupId)) return false;
      if (typeFilter !== 'all' && !matchesTypeFilter(normalizeWorkoutToV2(w), typeFilter)) return false;
      return true;
    });
    const q = searchText.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        String(w.code).toLowerCase().includes(q) ||
        String(w.structure?.standardText || w.structure || '').toLowerCase().includes(q)
    );
  }, [
    workouts,
    selectedGoals,
    selectedPhases,
    readiness,
    onlyExtended,
    showAllGroups,
    typeFilter,
    activeGroupId,
    searchText,
  ]);

  const isAdvancedMode = appConfig?.ui_mode === 'advanced';
  const orderedWidgets = useMemo(
    () =>
      [...(layout.dashboardWidgets || [])]
        .filter((w) => {
          if (w.enabled === false || w.id === 'athlete_strip') return false;
          if (!isAdvancedMode) return w.id === 'readiness_banner';
          return true;
        })
        .sort((a, b) => a.order - b.order),
    [layout.dashboardWidgets, isAdvancedMode]
  );

  const renderModularWidget = (w) => {
    const { pmc, hrv, biomechanics, subjective, readinessEval } = fullPhysiology;
    const spec = currentAthlete?.specialtyMetrics || {};

    if (w.id === 'readiness_banner') {
      // 嚴格低於警示線（預設 60 分）才彈出紅燈警示條
      if (!readinessEval.isAlert || readiness === 'fatigued') return null;
      return (
        <div
          key={w.id}
          className="col-span-full p-3.5 rounded-xs bg-track-tint border-l-4 border-l-track border border-track/35 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-track">
              <ShieldAlert className="w-4 h-4 text-track shrink-0" />
              <span>
                準備度紅燈警戒（{currentAthlete.name} {readinessEval.readinessScore}/100 &lt;{' '}
                {readinessEval.alertLine} 分）：建議切換偏疲勞減量或恢復課表
              </span>
            </div>
            {readinessEval.alerts.length > 0 && (
              <div className="text-xs text-ink space-y-0.5 pl-6">
                {readinessEval.alerts.map((al, idx) => (
                  <div key={idx}>
                    • [{al.source}] {al.message}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReadiness('fatigued');
                showToast('已啟用「偏疲勞」減量調節模式');
              }}
              className="px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
            >
              套用偏疲勞減量
            </button>
            <button
              type="button"
              onClick={() => navigate('/coach/monitor')}
              className="px-3 h-8 rounded-xs border border-line bg-surface text-ink hover:bg-subtle text-xs font-bold"
            >
              檢視監控明細
            </button>
          </div>
        </div>
      );
    }

    if (w.id === 'watch_sync_audit') {
      const reportForCurrent =
        activeSyncAuditReport?.athleteId === currentAthlete?.id ? activeSyncAuditReport : null;
      const count = reportForCurrent?.items?.length || 0;
      return (
        <div
          key={w.id}
          className="field-sheet p-3 flex items-center justify-between gap-2 text-xs"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-bold text-ink">
              <FileCheck2 className="w-3.5 h-3.5 text-track shrink-0" />
              <span>手錶匯入檢核狀態</span>
            </div>
            <div className="text-[0.6875rem] text-muted mt-0.5 truncate">
              {reportForCurrent
                ? `最近檢核 ${count} 筆檔案（${reportForCurrent.dateRange}）`
                : currentAthlete?.lastGarminSyncAt
                  ? `上次同步：${formatTaipeiDateTime(currentAthlete.lastGarminSyncAt, { withSeconds: false, shortDate: true })}`
                  : '尚未執行手錶同步檢核'}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openSyncAuditDrawer(currentAthlete.id)}
              className="px-2.5 h-7 rounded-xs border border-line bg-surface hover:bg-subtle font-bold text-ink"
            >
              檢核表
            </button>
            <button
              type="button"
              disabled={syncingAthleteId === currentAthlete?.id}
              onClick={() => syncAthleteGarmin(currentAthlete.id)}
              className="px-2.5 h-7 rounded-xs bg-track hover:bg-track-dark text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  syncingAthleteId === currentAthlete?.id ? 'animate-spin' : ''
                }`}
              />
              同步
            </button>
          </div>
        </div>
      );
    }

    if (w.id === 'pmc_chart') {
      return (
        <div
          key={w.id}
          className="field-sheet p-3 flex items-center justify-between gap-2 text-xs num-precision"
        >
          <div>
            <div className="flex items-center gap-1.5 font-bold text-ink">
              <Activity className="w-3.5 h-3.5 text-track" />
              <span>PMC 體能與疲勞負荷</span>
            </div>
            <div className="font-mono text-[0.6875rem] text-muted mt-0.5">
              CTL <strong className="text-ink">{pmc.ctl}</strong> · ATL{' '}
              <strong className="text-ink">{pmc.atl}</strong> · TSB{' '}
              <strong className={pmc.tsb < -25 ? 'text-track' : 'text-ink'}>
                {pmc.tsb >= 0 ? '+' : ''}
                {pmc.tsb}
              </strong>{' '}
              · ACWR <strong className="text-ink">{formatLoadRatio(pmc)}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/coach/monitor')}
            className="px-2.5 h-7 rounded-xs border border-line bg-paper hover:bg-subtle text-ink font-bold shrink-0"
          >
            趨勢圖
          </button>
        </div>
      );
    }

    if (w.id === 'hrv_personal_band') {
      return (
        <div
          key={w.id}
          className="field-sheet p-3 flex items-center justify-between gap-2 text-xs num-precision"
        >
          <div>
            <div className="flex items-center gap-1.5 font-bold text-ink">
              <HeartPulse className="w-3.5 h-3.5 text-track" />
              <span>HRV 個人平均通道</span>
            </div>
            <div className="font-mono text-[0.6875rem] text-muted mt-0.5">
              今日{' '}
              <strong className="text-ink">
                {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
              </strong>{' '}
              ｜正常綠區{' '}
              <strong className="text-turf">
                {formatHrvBand(hrv)}
              </strong>
              {hrv.rolling7d ? `｜7日均 ${hrv.rolling7d}` : ''}
            </div>
          </div>
          <span className="font-mono text-[0.625rem] px-2 py-0.5 rounded-xs bg-paper border border-line text-muted font-bold shrink-0">
            {hrv.useAutoPersonal ? `近${hrv.sampleCount}筆` : '預設通道'}
          </span>
        </div>
      );
    }

    if (w.id === 'specialty_metrics') {
      return (
        <div
          key={w.id}
          className="field-sheet p-3 flex items-center justify-between gap-2 text-xs num-precision"
        >
          <div>
            <div className="flex items-center gap-1.5 font-bold text-ink">
              <Zap className="w-3.5 h-3.5 text-sand" />
              <span>分組專項指標（{currentGroup?.short_name || '中長跑'}）</span>
            </div>
            <div className="font-mono text-[0.6875rem] text-muted mt-0.5">
              {activeGroupId === 'jumps' ? (
                <>
                  助跑 MSS <strong className="text-ink">{spec.approachMss ? `${spec.approachMss} m/s` : fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}</strong> ·
                  LSS <strong className="text-ink">{biomechanics.effectiveLss ?? '--'} kN/m</strong> · DOMS{' '}
                  <strong className="text-ink">{subjective.doms ?? '—'}/5</strong>
                </>
              ) : activeGroupId === 'sprint' ? (
                <>
                  MSS <strong className="text-ink">{fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}</strong> · 30m飛躍{' '}
                  <strong className="text-ink">{spec.fly30m || currentAthlete.mssValue ? `${spec.fly30m || currentAthlete.mssValue}s` : '待測'}</strong> · GCT{' '}
                  <strong className="text-ink">{biomechanics.gctMs || '--'} ms</strong>
                </>
              ) : (
                <>
                  MAS <strong className="text-ink">{fmtSpeedWithUnit(currentMetrics.mas, currentMetrics.pendingLabel)}</strong> · MSS{' '}
                  <strong className="text-ink">{fmtSpeedWithUnit(currentMetrics.mss, currentMetrics.pendingLabel)}</strong> · ASR{' '}
                  <strong className="text-ink">{fmtSpeedWithUnit(currentMetrics.asr, currentMetrics.pendingLabel)}</strong>
                </>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (w.id === 'quick_assign') {
      const targetId = quickWorkoutId || visibleWorkouts[0]?.id || '';
      return (
        <div
          key={w.id}
          className="field-sheet p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <CalendarPlus className="w-3.5 h-3.5 text-track" />
            <span>快速指派週課表</span>
          </div>
          <div className="flex items-center gap-1.5 flex-1 min-w-[220px] justify-end">
            <select
              value={quickDay}
              onChange={(e) => setQuickDay(e.target.value)}
              className="h-7 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              value={targetId}
              onChange={(e) => setQuickWorkoutId(e.target.value)}
              className="h-7 px-2 rounded-xs border border-line bg-surface text-ink max-w-[160px] truncate"
            >
              {visibleWorkouts.map((wk) => (
                <option key={wk.id} value={wk.id}>
                  #{wk.code} {wk.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!targetId}
              onClick={() =>
                targetId &&
                handleAssignWorkoutToWeekly({
                  dayKey: quickDay,
                  periodLabel: '下午',
                  category: 'main',
                  workoutId: targetId,
                  readiness,
                })
              }
              className="px-2.5 h-7 rounded-xs bg-track hover:bg-track-dark text-white font-bold shrink-0 disabled:opacity-40"
            >
              排入
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-4">
      <TrackMasthead
        kicker={`課表總覽 · ${currentGroup?.short_name || '全隊'}`}
        title={`課表庫與個人負荷換算（${currentAthlete?.name || '選手'}）`}
        subtitle={`共 ${visibleWorkouts.length} 組課表`}
        mark={activeGroupId === 'jumps' ? 'jump' : activeGroupId === 'sprint' ? 'sprint' : 'track'}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLayoutStudioOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-ink text-xs font-bold transition"
              title="自訂表格顯示欄位、字體組合與版面配置"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-track" />
              欄位 / 字體
            </button>
            <button
              type="button"
              onClick={() => setWorkoutEditorState({ open: true, workout: null })}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              新增課表
            </button>
          </div>
        }
      />

      {/* 教練自訂積木化工作區元件（可於「自訂工作區」自由隱藏或上下調整順序） */}
      {orderedWidgets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {orderedWidgets.map(renderModularWidget)}
        </div>
      )}

      {/* 精簡型單區篩選控制列 */}
      <section className="field-sheet p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink uppercase tracking-wider">
              <Filter className="w-3.5 h-3.5 text-track" />
              <span>
                篩選列（{visibleWorkouts.length} / {workouts.length}）
              </span>
            </div>

            {/* 訓練狀態 3 段快速切換 */}
            <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line text-xs font-bold">
              {READINESS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReadiness(opt.id)}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    readiness === opt.id
                      ? opt.id === 'fatigued'
                        ? 'bg-sand text-white'
                        : opt.id === 'good'
                          ? 'bg-turf text-white'
                          : 'bg-ink text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 積木型態快篩列 */}
            <div className="inline-flex rounded-xs bg-paper p-0.5 border border-line text-xs font-bold">
              {WORKOUT_TYPE_FILTERS.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTypeFilter(tf.id)}
                  className={`px-2.5 py-1 rounded-xs transition ${
                    typeFilter === tf.id
                      ? 'bg-track text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜尋課表名稱或編號 (如 J01)..."
                className="w-44 sm:w-52 h-8 pl-8 pr-2.5 rounded-xs border border-line bg-paper text-xs text-ink outline-none focus:border-ink focus:bg-surface"
              />
            </div>

            <div className="inline-flex rounded-xs bg-subtle p-0.5 border border-line">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs text-[0.6875rem] font-bold ${
                  viewMode === 'table'
                    ? 'bg-ink text-white'
                    : 'text-muted hover:text-ink'
                }`}
                title="精簡表格模式"
              >
                <Table2 className="w-3.5 h-3.5" />
                表格
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs text-[0.6875rem] font-bold ${
                  viewMode === 'grid'
                    ? 'bg-ink text-white'
                    : 'text-muted hover:text-ink'
                }`}
                title="卡片檢視模式"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                卡片
              </button>
            </div>
          </div>
        </div>

        {/* 系統分類 ＋ 週期濾器 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
          <div className="flex flex-wrap items-center gap-1.5">
            {GOAL_OPTIONS.map((g) => {
              const active = selectedGoals.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleFilterValue(selectedGoals, setSelectedGoals, g.id)}
                  className={`px-2.5 h-7 rounded-xs text-xs font-bold border transition ${
                    active
                      ? 'bg-track text-white border-track'
                      : 'bg-surface text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {g.short}
                </button>
              );
            })}
            <span className="text-line mx-0.5">|</span>
            {PHASE_OPTIONS.map((p) => {
              const active = selectedPhases.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleFilterValue(selectedPhases, setSelectedPhases, p.id)}
                  className={`px-2.5 h-7 rounded-xs font-mono text-xs font-bold border transition ${
                    active
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {p.id}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setOnlyExtended((v) => !v)}
              className={`px-2.5 h-7 rounded-xs text-xs font-bold border transition ${
                onlyExtended
                  ? 'bg-sand text-white border-sand'
                  : 'bg-sand-tint text-sand border-sand/40 hover:bg-sand-tint/80'
              }`}
            >
              進階 ({workouts.filter((w) => w.isExtended).length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="inline-flex items-center gap-1.5 font-bold text-ink cursor-pointer select-none px-2 py-1 rounded-xs bg-paper border border-line">
              <input
                type="checkbox"
                checked={showAllGroups}
                onChange={(e) => setShowAllGroups(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#C83E2B]"
              />
              <span>
                {showAllGroups
                  ? '顯示全部組別課表'
                  : `依組別篩選（${currentGroup?.short_name || '中長跑'}）`}
              </span>
            </label>
            <label className="inline-flex items-center gap-1 font-semibold text-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={multiSelect}
                onChange={(e) => {
                  setMultiSelect(e.target.checked);
                  if (!e.target.checked) {
                    setSelectedGoals((g) => g.slice(0, 1));
                    setSelectedPhases((p) => p.slice(0, 1));
                  }
                }}
                className="w-3.5 h-3.5 accent-[#C83E2B]"
              />
              複選
            </label>
            {(selectedGoals.length > 0 ||
              selectedPhases.length > 0 ||
              typeFilter !== 'all' ||
              onlyExtended ||
              searchText) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedGoals([]);
                  setSelectedPhases([]);
                  setTypeFilter('all');
                  setOnlyExtended(false);
                  setSearchText('');
                }}
                className="font-bold text-track hover:underline"
              >
                清除篩選
              </button>
            )}
          </div>
        </div>
      </section>

      {readiness === 'fatigued' && (
        <div className="px-3.5 py-2.5 rounded-xs bg-sand-tint border-l-4 border-l-sand border border-sand/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-sand font-bold">
            <BatteryCharging className="w-4 h-4 text-sand shrink-0" />
            <span>
              偏疲勞減量調節已啟用：自動下修訓練組數 20–30%，高神經與高乳酸課表已標示負荷警示。
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setDetailState({ workoutId: activeGroupId === 'jumps' ? 'j11' : 'w14' })
            }
            className="px-3 h-7 rounded-xs bg-sand text-white font-bold hover:opacity-90"
          >
            檢視恢復/調整課表
          </button>
        </div>
      )}

      {/* 課表清單主體：高密度精簡表格 或 2–4 欄自訂卡片網格 */}
      {visibleWorkouts.length === 0 ? (
        <div className="p-10 field-sheet text-center space-y-2">
          <p className="text-sm font-bold text-ink">無符合篩選條件之課表</p>
          <div className="flex items-center justify-center gap-2">
            {!showAllGroups && (
              <button
                type="button"
                onClick={() => setShowAllGroups(true)}
                className="px-4 py-2 rounded-xs border border-line bg-surface text-ink text-xs font-bold"
              >
                顯示跨組別全部課表
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedGoals([]);
                setSelectedPhases([]);
                setOnlyExtended(false);
                setSearchText('');
              }}
              className="px-4 py-2 rounded-xs bg-track text-white text-xs font-bold"
            >
              重置篩選條件
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <CompactWorkoutTable
          workouts={visibleWorkouts}
          athlete={currentAthlete}
          athletes={athletes}
          weeklySheets={weeklySheets}
          activeWeekStart={activeWeekStart}
          readiness={readiness}
          typeFilter={typeFilter}
          visibleColumns={visibleColumns}
          tableDensity={tableDensity}
          onAssignToWeekly={handleAssignWorkoutToWeekly}
          onEditWorkout={(w) => setWorkoutEditorState({ open: true, workout: w })}
          onCloneWorkout={(w) =>
            setWorkoutEditorState({
              open: true,
              workout: { ...w, id: undefined, code: undefined, name: `${w.name} (副本)` },
            })
          }
          onDeleteWorkout={handleDeleteWorkout}
          showToast={showToast}
        />
      ) : (
        <div className={`grid ${GRID_COL_CLASS[gridCols] || GRID_COL_CLASS[3]} gap-3`}>
          {visibleWorkouts.map((workout) => {
            const rx = calculateWorkoutPrescription(currentAthlete, workout, readiness);
            const seg = rx.primarySegment;
            const goalMeta = GOAL_OPTIONS.find((g) => g.id === workout.goal);
            const allEx = rx.segments.flatMap((s) => s.exercises || []);

            return (
              <article
                key={workout.id}
                onClick={() => setDetailState({ workoutId: workout.id })}
                className="cursor-pointer field-sheet hover:border-track p-3.5 transition space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[0.6875rem] font-bold text-muted">#{workout.code}</span>
                      <span className="text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-track-tint text-track border border-track/30">
                        {goalMeta?.short || workout.goal}
                      </span>
                    </div>
                    <span className="font-mono text-[0.6875rem] font-bold text-ink">{seg.formulaText}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-ink">{workout.name}</h3>
                    <p className="text-xs text-muted">{rx.structureInfo.display}</p>
                  </div>
                </div>

                {seg.isNonPaceMode ? (
                  <div className="bg-paper p-2.5 rounded-xs border border-line text-[0.6875rem] text-ink space-y-0.5">
                    {allEx.slice(0, 3).map((ex, i) => (
                      <div key={i} className="truncate">
                        • {ex}
                      </div>
                    ))}
                    {allEx.length > 3 && (
                      <div className="text-[0.625rem] text-track font-bold">
                        + 其餘 {allEx.length - 3} 項動作明細
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs num-precision bg-paper p-2 rounded-xs border border-line">
                    <div>
                      <div className="font-mono text-[0.625rem] text-muted">200m</div>
                      <div className="font-scoreboard text-base font-bold text-ink">{seg.t200Text}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[0.625rem] text-track font-bold">400m</div>
                      <div className="font-scoreboard text-base font-extrabold text-track">{seg.t400Text}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[0.625rem] text-muted">每公里</div>
                      <div className="font-scoreboard text-base font-bold text-ink">{seg.kmText}</div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
