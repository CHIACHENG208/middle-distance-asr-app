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
import FocusBar from '../../features/team-first/FocusBar';
import GroupTabs from '../../features/team-first/GroupTabs';
import { NO_ATHLETE } from '../../features/team-first/noAthlete';
import { personPath, useFocusAthlete } from '../../features/team-first/useFocusAthlete';
import { normalizeWorkoutToV2 } from '../../features/workouts/workoutAdapter';
import { WORKOUT_TYPE_FILTERS, matchesTypeFilter } from '../../features/workouts/workoutModel';
import { formatTaipeiDateTime } from '../../utils/taipeiDate';
import { formatHrvBand } from '../../engine/core/hrvMonitor';

const PHASE_TEXT = { GPP: '一般準備', SPP: '專項準備', COMP: '比賽期' };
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
    weeklyAssignments,
    trainingGroups,
    currentAthlete,
    currentGroup,
    currentMetrics,
    fullPhysiology,
    appConfig,
    updateAppConfig,
    readiness: savedReadiness,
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
  const focus = useFocusAthlete();
  const person = focus.athlete;
  const readiness = person ? savedReadiness : 'normal'; // 減量是看個人的，看全部時用原本的量
  const [more, setMore] = useState(false);

  const [selectedGoals, setSelectedGoals] = useState([]);
  const [selectedPhases, setSelectedPhases] = useState([]);
  const [onlyExtended, setOnlyExtended] = useState(false);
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

  const resetFilters = () => {
    setSelectedGoals([]);
    setSelectedPhases([]);
    setOnlyExtended(false);
    setTypeFilter('all');
    setSearchText('');
  };
  const extraCount = selectedGoals.length + selectedPhases.length + Number(onlyExtended);

  const activeGroupId = currentAthlete?.groupId || 'distance';

  const visibleWorkouts = useMemo(() => {
    const base = filterWorkouts(workouts, {
      goals: selectedGoals,
      phases: selectedPhases,
      readiness,
      onlyExtended,
    }).filter((w) => {
      if (focus.group !== 'all' && !getWorkoutGroupIds(w).includes(focus.group)) return false;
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
    focus.group,
    typeFilter,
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
              onClick={() => navigate(personPath('/coach/monitor', currentAthlete.id))}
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
              <span>手錶匯入檢查</span>
            </div>
            <div className="text-[0.6875rem] text-muted mt-0.5 truncate">
              {reportForCurrent
                ? `最近檢查 ${count} 筆檔案（${reportForCurrent.dateRange}）`
                : currentAthlete?.lastGarminSyncAt
                  ? `上次同步：${formatTaipeiDateTime(currentAthlete.lastGarminSyncAt, { withSeconds: false, shortDate: true })}`
                  : '尚未執行手錶同步檢查'}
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
            onClick={() => navigate(personPath('/coach/monitor', currentAthlete.id))}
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
              <span>HRV 個人範圍</span>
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
            {hrv.useAutoPersonal ? `近${hrv.sampleCount}筆` : '預設範圍'}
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
      {person && <FocusBar athlete={person} athletes={athletes} groups={trainingGroups} backLabel="全部課表" onBack={focus.backToTeam} onSwitch={focus.switchAthlete} />}

      {/* 教練自訂積木化工作區元件（可於「自訂工作區」自由隱藏或上下調整順序） */}
      {person && focus.ready && orderedWidgets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 empty:hidden">
          {orderedWidgets.map(renderModularWidget)}
        </div>
      )}

      <section className="field-sheet overflow-hidden text-xs">
        <div className="track-lane-bar" />
        <GroupTabs
          groups={trainingGroups}
          allLabel="全部課表"
          value={focus.group}
          onChange={focus.setGroup}
          countOf={(id) => (id === 'all' ? workouts.length : workouts.filter((w) => getWorkoutGroupIds(w).includes(id)).length)}
        />
        <div className="space-y-2.5 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input type="text" aria-label="搜尋課表" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="課表名稱或編號" className="h-10 w-full rounded-xs border border-line bg-surface pl-8 pr-2.5 text-ink" />
            </div>
            <div className="no-scrollbar flex max-w-full overflow-x-auto rounded-xs border border-line bg-surface p-0.5">
              {WORKOUT_TYPE_FILTERS.map((tf) => (
                <button key={tf.id} type="button" aria-pressed={typeFilter === tf.id} onClick={() => setTypeFilter(tf.id)} className={`min-h-9 shrink-0 rounded-xs px-2.5 font-bold ${typeFilter === tf.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>{tf.label}</button>
              ))}
            </div>
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-line bg-surface px-3 font-bold text-ink">
              <Filter className="h-3.5 w-3.5 text-track" />更多篩選{extraCount > 0 ? ` ${extraCount}` : ''}
            </button>
            <button type="button" onClick={() => setWorkoutEditorState({ open: true, workout: null })} className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-xs bg-track px-3.5 font-bold text-white hover:bg-track-dark">
              <Plus className="h-3.5 w-3.5" />新增課表
            </button>
          </div>

          {more && (
            <div className="space-y-2.5 border-t border-line pt-2.5">
              {[
                ['分類', GOAL_OPTIONS.map((g) => [g.id, g.short]), selectedGoals, setSelectedGoals],
                ['階段', PHASE_OPTIONS.map((p) => [p.id, PHASE_TEXT[p.id] || p.id]), selectedPhases, setSelectedPhases],
              ].map(([label, options, value, set]) => (
                <div key={label} className="flex items-start gap-2">
                  <span className="w-8 shrink-0 pt-2.5 font-bold text-muted">{label}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {options.map(([id, text]) => (
                      <button key={id} type="button" aria-pressed={value.includes(id)} onClick={() => set(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} className={`min-h-9 rounded-xs border px-2.5 font-bold ${value.includes(id) ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'}`}>{text}</button>
                    ))}
                    {label === '階段' && <button type="button" aria-pressed={onlyExtended} onClick={() => setOnlyExtended((v) => !v)} className={`min-h-9 rounded-xs border px-2.5 font-bold ${onlyExtended ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'}`}>只看進階</button>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-2.5">
            <span className="text-muted">顯示 <strong className="font-mono text-ink">{visibleWorkouts.length}</strong> 份</span>
            {(extraCount > 0 || typeFilter !== 'all' || searchText) && <button type="button" onClick={resetFilters} className="min-h-9 font-bold text-track">清除篩選</button>}
            {person ? (
              <div className="flex rounded-xs border border-line bg-surface p-0.5">
                {READINESS_OPTIONS.map((opt) => (
                  <button key={opt.id} type="button" aria-pressed={readiness === opt.id} onClick={() => setReadiness(opt.id)} className={`min-h-9 rounded-xs px-2.5 font-bold ${readiness === opt.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>{opt.label}</button>
                ))}
              </div>
            ) : (
              <label className="inline-flex items-center gap-1.5 text-muted">
                換算成誰的秒數
                <select value="" onChange={(e) => e.target.value && focus.openAthlete(e.target.value)} className="h-9 w-32 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
                  <option value="">不換算</option>
                  {trainingGroups.map((g) => (
                    <optgroup key={g.id} label={g.name}>
                      {athletes.filter((a) => (a.groupId || 'distance') === g.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            <div className="ml-auto flex items-center gap-1.5">
              {person && <button type="button" onClick={() => setLayoutStudioOpen(true)} className="min-h-9 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink">欄位 / 字體</button>}
              <div className="flex rounded-xs border border-line bg-surface p-0.5">
                {[['table', '表格', Table2], ['grid', '卡片', LayoutGrid]].map(([id, label, Icon]) => (
                  <button key={id} type="button" aria-pressed={viewMode === id} onClick={() => setViewMode(id)} className={`inline-flex min-h-9 items-center gap-1 rounded-xs px-2.5 font-bold ${viewMode === id ? 'bg-ink text-white' : 'text-muted'}`}><Icon className="h-3.5 w-3.5" />{label}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {readiness === 'fatigued' && (
        <div className="px-3.5 py-2.5 rounded-xs bg-sand-tint border-l-4 border-l-sand border border-sand/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-sand font-bold">
            <BatteryCharging className="w-4 h-4 text-sand shrink-0" />
            <span>
              減量中：組數自動減 20–30%，衝刺和很痠的課會特別標示。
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
        <div className="field-sheet space-y-3 p-8 text-center text-xs">
          <p className="text-sm font-bold text-ink">沒有符合的課表</p>
          <button type="button" onClick={() => { resetFilters(); focus.setGroup('all'); }} className="min-h-10 rounded-xs bg-track px-4 font-bold text-white">看全部課表</button>
        </div>
      ) : viewMode === 'table' ? (
        <CompactWorkoutTable
          workouts={visibleWorkouts}
          athlete={person}
          athletes={athletes}
          trainingGroups={trainingGroups}
          groupFilter={focus.group}
          weeklySheets={weeklySheets}
          weeklyAssignments={weeklyAssignments}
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
            const rx = calculateWorkoutPrescription(person || NO_ATHLETE, workout, readiness);
            const seg = rx.primarySegment;
            const goalMeta = GOAL_OPTIONS.find((g) => g.id === workout.goal);
            const allEx = rx.segments.flatMap((s) => s.exercises || []);

            return (
              <article
                key={workout.id}
                onClick={() => setDetailState({ workoutId: workout.id, team: !person })}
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
                ) : !person ? (
                  <p className="text-[0.6875rem] text-muted">{getWorkoutGroupIds(workout).map((id) => trainingGroups.find((g) => g.id === id)?.short_name || id).join('、')} · 恢復 {rx.recommendedRecovery}</p>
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
