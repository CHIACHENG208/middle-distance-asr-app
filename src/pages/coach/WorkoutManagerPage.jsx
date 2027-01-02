import { useMemo, useState } from 'react';
import { useArrival } from '../../hooks/useArrival';
import { useNavigate } from 'react-router-dom';
import { Search, ShieldAlert } from 'lucide-react';
import {
  GOAL_OPTIONS,
  PHASE_OPTIONS,
  READINESS_OPTIONS,
} from '../../data/defaultWorkouts';
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import {
  calculateWorkoutPrescription,
  filterWorkouts,
} from '../../engine/paceCalculator';
import { useApp } from '../../contexts/AppContext';
import { InTopBar, useTopBarSlot } from '../../layouts/coach/topbar/TopBarSlot';
import CompactWorkoutTable from '../../components/CompactWorkoutTable';
import FocusBar from '../../features/team-first/FocusBar';
import GroupTabs from '../../features/team-first/GroupTabs';
import { NO_ATHLETE } from '../../features/team-first/noAthlete';
import { personPath, useFocusAthlete } from '../../features/team-first/useFocusAthlete';
import { searchWords, workoutText } from '../../domain/workouts/searchText';
import { normalizeWorkoutToV2 } from '../../domain/workouts/workoutAdapter';
import { WORKOUT_TYPE_FILTERS, matchesTypeFilter } from '../../domain/workouts/workoutModel';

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
    fullPhysiology,
    appConfig,
    updateAppConfig,
    readiness: savedReadiness,
    setReadiness,
    setDetailState,
    setWorkoutEditorState,
    handleDeleteWorkout,
    handleAssignWorkoutToWeekly,
    setLayoutStudioOpen,
    showToast,
  } = useApp();

  const navigate = useNavigate();
  const slot = useTopBarSlot();
  const focus = useFocusAthlete();
  const person = focus.athlete;
  const readiness = person ? savedReadiness : 'normal'; // 減量是看個人的，看全部時用原本的量
  const [more, setMore] = useState(false);

  const [selectedGoals, setSelectedGoals] = useState([]);
  const [selectedPhases, setSelectedPhases] = useState([]);
  const [onlyExtended, setOnlyExtended] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [searchText, setSearchText] = useState('');

  useArrival('workouts', (job) => {
    resetFilters();
    focus.setGroup('all');
    setSearchText(job.query || '');
  });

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
    const q = searchText.normalize('NFKC').trim().toLowerCase();
    const words = searchWords(q);
    return q ? base.filter((w) => words.some((x) => workoutText(w).includes(x))) : base;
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

  const alert = person && focus.ready && readiness !== 'fatigued' && fullPhysiology.readinessEval.isAlert ? fullPhysiology.readinessEval : null;

  return (
    <div className="home-wrap space-y-4">
      {slot && (
        <InTopBar>
          <button
            type="button"
            onClick={() => setLayoutStudioOpen(true)}
            className="inline-flex h-10 items-center rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink"
          >
            選欄位
          </button>
          <button
            type="button"
            onClick={() => setWorkoutEditorState({ open: true, workout: null })}
            className="inline-flex h-10 items-center rounded-xs bg-track px-3.5 text-sm font-bold text-white hover:bg-track-dark"
          >
            新增課表
          </button>
        </InTopBar>
      )}
      {person && <FocusBar athlete={person} athletes={athletes} groups={trainingGroups} backLabel="全部課表" onBack={focus.backToTeam} onSwitch={focus.switchAthlete} />}

      {/* 身體狀況的細節在選手頁，這裡只提醒要不要減量 */}
      {alert && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-track/35 bg-track-tint p-3.5">
          <p className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink"><ShieldAlert className="h-4 w-4 shrink-0 text-track" /><span><strong>{person.name}今天比較累，建議減量。</strong>{alert.alerts[0]?.message}</span></p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setReadiness('fatigued')} className="btn-sub h-11 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark">改看減量版</button>
            <button type="button" onClick={() => navigate(personPath('/coach/monitor', person.id))} className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink">看身體狀況</button>
          </div>
        </div>
      )}

      <section className="field-sheet overflow-hidden text-sm">
        <GroupTabs
          groups={trainingGroups}
          allLabel="全部課表"
          value={focus.group}
          onChange={focus.setGroup}
          countOf={(id) => (id === 'all' ? workouts.length : workouts.filter((w) => getWorkoutGroupIds(w).includes(id)).length)}
        />
        <div className="space-y-3 p-3.5">
          <div data-guide="search" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="text" aria-label="搜尋課表" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="課表名稱或編號" className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-ink" />
            </div>
            <div className="wk-seg no-scrollbar flex max-w-full flex-wrap rounded-full p-1 sm:flex-nowrap sm:overflow-x-auto">
              {WORKOUT_TYPE_FILTERS.map((tf) => (
                <button key={tf.id} type="button" aria-pressed={typeFilter === tf.id} onClick={() => setTypeFilter(tf.id)} className={`min-h-10 shrink-0 rounded-full px-3.5 font-bold ${typeFilter === tf.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{tf.label}</button>
              ))}
            </div>
            <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 font-bold text-ink hover:border-ink">
              更多篩選{extraCount > 0 ? ` ${extraCount}` : ''}
            </button>
            <button data-guide="new" type="button" onClick={() => setWorkoutEditorState({ open: true, workout: null })} className={`ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark ${slot ? 'hidden' : ''}`}>
              新增課表
            </button>
          </div>

          {more && (
            <div className="space-y-2.5 border-t border-line pt-3">
              {[
                ['分類', GOAL_OPTIONS.map((g) => [g.id, g.short]), selectedGoals, setSelectedGoals],
                ['階段', PHASE_OPTIONS.map((p) => [p.id, PHASE_TEXT[p.id] || p.id]), selectedPhases, setSelectedPhases],
              ].map(([label, options, value, set]) => (
                <div key={label} className="flex items-start gap-2">
                  <span className="w-10 shrink-0 pt-2.5 font-bold text-muted">{label}</span>
                  <div className="pick-bar flex flex-wrap gap-1.5">
                    {options.map(([id, text]) => (
                      <button key={id} type="button" aria-pressed={value.includes(id)} onClick={() => set(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} className={`min-h-10 rounded-xs border px-3 font-bold ${value.includes(id) ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'}`}>{text}</button>
                    ))}
                    {label === '階段' && <button type="button" aria-pressed={onlyExtended} onClick={() => setOnlyExtended((v) => !v)} className={`min-h-10 rounded-xs border px-3 font-bold ${onlyExtended ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-paper'}`}>只看進階</button>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
            <span className="text-muted">顯示 <strong className="font-mono text-ink">{visibleWorkouts.length}</strong> 份</span>
            {(extraCount > 0 || typeFilter !== 'all' || searchText) && <button type="button" onClick={resetFilters} className="link-text min-h-10 px-1 font-bold text-track">清除篩選</button>}
            {person ? (
              <div data-guide="readiness" className="wk-seg flex rounded-full p-1">
                {READINESS_OPTIONS.map((opt) => (
                  <button key={opt.id} type="button" aria-pressed={readiness === opt.id} onClick={() => setReadiness(opt.id)} className={`min-h-10 rounded-full px-3.5 font-bold ${readiness === opt.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{opt.label}</button>
                ))}
              </div>
            ) : (
              <label data-guide="who" className="inline-flex items-center gap-2 text-muted">
                換算成誰的秒數
                <select value="" onChange={(e) => e.target.value && focus.openAthlete(e.target.value)} className="h-11 w-36 rounded-xs border border-line bg-surface px-2 font-bold text-ink">
                  <option value="">不換算</option>
                  {trainingGroups.map((g) => (
                    <optgroup key={g.id} label={g.name}>
                      {athletes.filter((a) => (a.groupId || 'distance') === g.id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
            <div data-guide="view" className="ml-auto flex items-center gap-2">
              {!slot && <button type="button" onClick={() => setLayoutStudioOpen(true)} className="min-h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink">選欄位</button>}
              <div className="wk-seg flex rounded-full p-1">
                {[['table', '表格'], ['grid', '卡片']].map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={viewMode === id} onClick={() => setViewMode(id)} className={`min-h-10 rounded-full px-3.5 font-bold ${viewMode === id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{label}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {readiness === 'fatigued' && (
        <div className="px-3.5 py-2.5 rounded bg-sand-tint flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-sand font-bold">
            <span>
              減量中：組數自動減 20–30%，衝刺和很痠的課會特別標示。
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setDetailState({ workoutId: activeGroupId === 'jumps' ? 'j11' : 'w14' })
            }
            className="btn-sub h-10 rounded-xs bg-sand px-4 font-bold text-white hover:opacity-90"
          >
            看恢復課表
          </button>
        </div>
      )}

      {/* 課表清單：表格或卡片 */}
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
