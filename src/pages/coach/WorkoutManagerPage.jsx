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
import CompactWorkoutTable from '../../components/CompactWorkoutTable';

const GRID_COL_CLASS = {
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
};

export default function WorkoutManagerPage() {
  const {
    workouts,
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
      if (showAllGroups) return true;
      return getWorkoutGroupIds(w).includes(activeGroupId);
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
    activeGroupId,
    searchText,
  ]);

  const orderedWidgets = useMemo(
    () =>
      [...(layout.dashboardWidgets || [])]
        .filter((w) => w.enabled !== false && w.id !== 'athlete_strip')
        .sort((a, b) => a.order - b.order),
    [layout.dashboardWidgets]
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
          className="col-span-full p-3.5 rounded-xl bg-rose-50 border border-rose-300 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-rose-900">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                準備度紅燈警戒（{currentAthlete.name} {readinessEval.readinessScore}/100 &lt;{' '}
                {readinessEval.alertLine} 分）：建議切換偏疲勞減量或恢復課表
              </span>
            </div>
            {readinessEval.alerts.length > 0 && (
              <div className="text-xs text-rose-800 space-y-0.5 pl-6">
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
              className="px-3 h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              套用偏疲勞減量
            </button>
            <button
              type="button"
              onClick={() => navigate('/coach/monitor')}
              className="px-3 h-8 rounded-lg border border-rose-300 bg-white text-rose-800 hover:bg-rose-100 text-xs font-bold"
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
          className="rounded-xl bg-white border border-slate-200 p-3 shadow-sm flex items-center justify-between gap-2 text-xs"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
              <FileCheck2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>手錶匯入檢核狀態</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {reportForCurrent
                ? `最近檢核 ${count} 筆檔案（${reportForCurrent.dateRange}）`
                : currentAthlete?.lastGarminSyncAt
                  ? `上次同步：${currentAthlete.lastGarminSyncAt.slice(5, 16).replace('T', ' ')}`
                  : '尚未執行手錶同步檢核'}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openSyncAuditDrawer(currentAthlete.id)}
              className="px-2.5 h-7 rounded-md border border-slate-200 hover:bg-slate-50 font-bold text-slate-700"
            >
              檢核表
            </button>
            <button
              type="button"
              disabled={syncingAthleteId === currentAthlete?.id}
              onClick={() => syncAthleteGarmin(currentAthlete.id)}
              className="px-2.5 h-7 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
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
          className="rounded-xl bg-white border border-slate-200 p-3 shadow-sm flex items-center justify-between gap-2 text-xs tabular-nums"
        >
          <div>
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
              <Activity className="w-3.5 h-3.5 text-blue-600" />
              <span>PMC 體能與疲勞負荷</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              CTL <strong className="text-slate-900">{pmc.ctl}</strong> · ATL{' '}
              <strong className="text-slate-900">{pmc.atl}</strong> · TSB{' '}
              <strong className={pmc.tsb < -25 ? 'text-rose-600' : 'text-slate-900'}>
                {pmc.tsb >= 0 ? '+' : ''}
                {pmc.tsb}
              </strong>{' '}
              · ACWR <strong>{pmc.acwr.toFixed(2)}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/coach/monitor')}
            className="px-2.5 h-7 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold shrink-0"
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
          className="rounded-xl bg-white border border-slate-200 p-3 shadow-sm flex items-center justify-between gap-2 text-xs tabular-nums"
        >
          <div>
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
              <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
              <span>HRV 個人平均通道</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              今日{' '}
              <strong className="text-slate-900">
                {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
              </strong>{' '}
              ｜正常綠區{' '}
              <strong className="text-emerald-700">
                {hrv.swcLow}–{hrv.swcHigh} ms
              </strong>
              {hrv.rolling7d ? `｜7日均 ${hrv.rolling7d}` : ''}
            </div>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold shrink-0">
            {hrv.useAutoPersonal ? `近${hrv.sampleCount}筆` : '預設通道'}
          </span>
        </div>
      );
    }

    if (w.id === 'specialty_metrics') {
      return (
        <div
          key={w.id}
          className="rounded-xl bg-white border border-slate-200 p-3 shadow-sm flex items-center justify-between gap-2 text-xs tabular-nums"
        >
          <div>
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>分組專項指標（{currentGroup?.short_name || '中長跑'}）</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {activeGroupId === 'jumps' ? (
                <>
                  助跑 MSS <strong>{spec.approachMss || currentMetrics.mss.toFixed(2)} m/s</strong> ·
                  LSS <strong>{biomechanics.effectiveLss ?? '--'} kN/m</strong> · DOMS{' '}
                  <strong>{subjective.doms}/5</strong>
                </>
              ) : activeGroupId === 'sprint' ? (
                <>
                  MSS <strong>{currentMetrics.mss.toFixed(2)} m/s</strong> · 30m飛躍{' '}
                  <strong>{spec.fly30m || currentAthlete.mssValue}s</strong> · GCT{' '}
                  <strong>{biomechanics.gctMs || '--'} ms</strong>
                </>
              ) : (
                <>
                  MAS <strong>{currentMetrics.mas.toFixed(2)} m/s</strong> · MSS{' '}
                  <strong>{currentMetrics.mss.toFixed(2)} m/s</strong> · ASR{' '}
                  <strong>{currentMetrics.asr.toFixed(2)} m/s</strong>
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
          className="rounded-xl bg-white border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-1.5 font-extrabold text-slate-800">
            <CalendarPlus className="w-3.5 h-3.5 text-blue-600" />
            <span>快速指派週課表</span>
          </div>
          <div className="flex items-center gap-1.5 flex-1 min-w-[220px] justify-end">
            <select
              value={quickDay}
              onChange={(e) => setQuickDay(e.target.value)}
              className="h-7 px-2 rounded border border-slate-300 bg-white font-bold"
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
              className="h-7 px-2 rounded border border-slate-300 bg-white max-w-[160px] truncate"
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
              className="px-2.5 h-7 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold shrink-0 disabled:opacity-40"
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
    <div className="space-y-3.5">
      {/* 教練自訂積木化工作區元件（可於「自訂工作區」自由隱藏或上下調整順序） */}
      {orderedWidgets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {orderedWidgets.map(renderModularWidget)}
        </div>
      )}

      {/* 精簡型單區篩選控制列 */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Filter className="w-4 h-4 text-blue-600" />
              <span>
                課表管理（{visibleWorkouts.length} / {workouts.length} 組）
              </span>
            </div>

            {/* 訓練狀態 3 段快速切換 */}
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-xs font-bold">
              {READINESS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReadiness(opt.id)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    readiness === opt.id
                      ? opt.id === 'fatigued'
                        ? 'bg-amber-500 text-white shadow-sm'
                        : opt.id === 'good'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="搜尋課表名稱或編號 (如 J01)..."
                className="w-44 sm:w-52 h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="精簡表格模式"
              >
                <Table2 className="w-3.5 h-3.5" />
                表格
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold ${
                  viewMode === 'grid'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="卡片檢視模式"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                卡片
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLayoutStudioOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              title="自訂表格顯示欄位與版面配置"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-blue-600" />
              欄位/版面
            </button>

            <button
              type="button"
              onClick={() => setWorkoutEditorState({ open: true, workout: null })}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              新增課表
            </button>
          </div>
        </div>

        {/* 系統分類 ＋ 週期濾器 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {GOAL_OPTIONS.map((g) => {
              const active = selectedGoals.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleFilterValue(selectedGoals, setSelectedGoals, g.id)}
                  className={`px-2.5 h-7 rounded-lg text-xs font-bold border transition ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {g.short}
                </button>
              );
            })}
            <span className="text-slate-300 mx-0.5">|</span>
            {PHASE_OPTIONS.map((p) => {
              const active = selectedPhases.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleFilterValue(selectedPhases, setSelectedPhases, p.id)}
                  className={`px-2.5 h-7 rounded-lg text-xs font-bold border transition ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p.id}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setOnlyExtended((v) => !v)}
              className={`px-2.5 h-7 rounded-lg text-xs font-bold border transition ${
                onlyExtended
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100'
              }`}
            >
              進階 ({workouts.filter((w) => w.isExtended).length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer select-none px-2 py-1 rounded-lg bg-slate-100 border border-slate-200">
              <input
                type="checkbox"
                checked={showAllGroups}
                onChange={(e) => setShowAllGroups(e.target.checked)}
                className="w-3.5 h-3.5 rounded text-blue-600"
              />
              <span>
                {showAllGroups
                  ? '顯示全部組別課表'
                  : `依組別篩選（${currentGroup?.short_name || '中長跑'}）`}
              </span>
            </label>
            <label className="inline-flex items-center gap-1 font-semibold text-slate-600 cursor-pointer select-none">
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
                className="w-3.5 h-3.5 rounded text-blue-600"
              />
              複選
            </label>
            {(selectedGoals.length > 0 ||
              selectedPhases.length > 0 ||
              onlyExtended ||
              searchText) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedGoals([]);
                  setSelectedPhases([]);
                  setOnlyExtended(false);
                  setSearchText('');
                }}
                className="font-bold text-blue-600 hover:underline"
              >
                清除篩選
              </button>
            )}
          </div>
        </div>
      </section>

      {readiness === 'fatigued' && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-950 font-semibold">
            <BatteryCharging className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              偏疲勞減量調節已啟用：自動下修訓練組數 20–30%，高神經與高乳酸課表已標示負荷警示。
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setDetailState({ workoutId: activeGroupId === 'jumps' ? 'j11' : 'w14' })
            }
            className="px-3 h-7 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700"
          >
            檢視恢復/調整課表
          </button>
        </div>
      )}

      {/* 課表清單主體：高密度精簡表格 或 2–4 欄自訂卡片網格 */}
      {visibleWorkouts.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-slate-200 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">無符合篩選條件之課表</p>
          <div className="flex items-center justify-center gap-2">
            {!showAllGroups && (
              <button
                type="button"
                onClick={() => setShowAllGroups(true)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold"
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
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
            >
              重置篩選條件
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <CompactWorkoutTable
          workouts={visibleWorkouts}
          athlete={currentAthlete}
          readiness={readiness}
          visibleColumns={visibleColumns}
          tableDensity={tableDensity}
          onAssignToWeekly={handleAssignWorkoutToWeekly}
          onEditWorkout={(w) => setWorkoutEditorState({ open: true, workout: w })}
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
                className="cursor-pointer rounded-xl bg-white border border-slate-200 hover:border-blue-400 p-3.5 shadow-sm transition space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-400">#{workout.code}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                        {goalMeta?.short || workout.goal}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-blue-700">{seg.formulaText}</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{workout.name}</h3>
                    <p className="text-xs text-slate-500">{rx.structureInfo.display}</p>
                  </div>
                </div>

                {seg.isNonPaceMode ? (
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 text-[11px] text-slate-700 space-y-0.5">
                    {allEx.slice(0, 3).map((ex, i) => (
                      <div key={i} className="truncate">
                        • {ex}
                      </div>
                    ))}
                    {allEx.length > 3 && (
                      <div className="text-[10px] text-blue-600 font-bold">
                        + 其餘 {allEx.length - 3} 項動作明細
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs tabular-nums bg-slate-50 p-2 rounded-lg border border-slate-200/80">
                    <div>
                      <div className="text-[10px] text-slate-400">200m</div>
                      <div className="font-bold text-slate-900">{seg.t200Text}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-blue-600 font-bold">400m</div>
                      <div className="font-extrabold text-blue-700">{seg.t400Text}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">每公里</div>
                      <div className="font-bold text-slate-700">{seg.kmText}</div>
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
