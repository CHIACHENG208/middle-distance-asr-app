import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  ListChecks,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { GOAL_OPTIONS } from '../data/defaultWorkouts';
import { getWorkoutGroupIds } from '../data/defaultGroups';
import { NO_ATHLETE } from '../features/team-first/noAthlete';
import { sheetLabels } from '../features/weekly-board/sheetLabel';
import {
  BLOCK_CATEGORIES,
  DAYS_OF_WEEK,
  SESSION_LABEL_OPTIONS,
} from '../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../engine/paceCalculator';
import {
  copyTextToClipboard,
  formatWorkoutForLine,
} from '../utils/clipboardFormatter';
import { DEFAULT_VISIBLE_WORKOUT_COLUMNS } from '../utils/storage';
import { normalizeWorkoutToV2 } from '../features/workouts/workoutAdapter';
import { formatV2WorkoutForLine } from '../features/workouts/workoutFormatter';
import { useTrackLength } from '../features/workouts/useTrackLength';
import { summarizeWorkoutPlan } from '../features/workouts/workoutModel';
import GroupPrescriptionMatrixView from '../features/workouts/components/GroupPrescriptionMatrixView';
import V2BlockCardList from '../features/workouts/components/V2BlockCardList';

/**
 * 統一暖白細框＋左側 3px 田徑語意色條（取代五顏六色泡泡標籤）
 */
const GOAL_STRIPE_MAP = {
  vo2max: 'border-l-track',
  threshold: 'border-l-turf',
  speed: 'border-l-ink',
  specific: 'border-l-track',
  recovery: 'border-l-turf',
  strength_power: 'border-l-track',
  contrast_pap: 'border-l-sand',
  eccentric_post: 'border-l-ink',
  circuit_core: 'border-l-turf',
  plyo_ankle: 'border-l-sand',
  mobility_control: 'border-l-turf',
  jump_tech: 'border-l-sand',
};

const DENSITY_ROW_PAD = {
  ultra_compact: 'py-1 px-2.5',
  compact: 'py-2 px-3',
  comfortable: 'py-3 px-3.5',
};

const TEAM_COLUMNS = ['code', 'structure', 'groups', 'time', 'recovery', 'copy'];

/** athlete 沒給就是看全部課表：只看內容，不換算個人秒數 */
export default function CompactWorkoutTable({
  workouts,
  athlete: person = null,
  trainingGroups = [],
  groupFilter = 'all',
  athletes = [],
  weeklySheets = [],
  weeklyAssignments = [],
  activeWeekStart = null,
  readiness,
  typeFilter = 'all',
  visibleColumns = DEFAULT_VISIBLE_WORKOUT_COLUMNS,
  tableDensity = 'compact',
  onAssignToWeekly,
  onEditWorkout,
  onCloneWorkout,
  onDeleteWorkout,
  showToast,
}) {
  const trackM = useTrackLength();
  const athlete = person || NO_ATHLETE;
  const team = !person;
  const wide = team ? 'hidden md:table-cell' : ''; // 手機看全部時只留分類和名稱，其他點開看
  const groupNames = new Map(trainingGroups.map((g) => [g.id, g.short_name || g.name]));
  const [activeWorkoutId, setActiveWorkoutId] = useState(null);
  const [drawerTab, setDrawerTab] = useState('single'); // 'single' | 'matrix'
  const [copiedId, setCopiedId] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [checkedExerciseKeys, setCheckedExerciseKeys] = useState({});

  const [assignDay, setAssignDay] = useState('tue');
  const [assignPeriod, setAssignPeriod] = useState('下午');
  const [assignCategory, setAssignCategory] = useState('main');
  const [assignNote, setAssignNote] = useState('');
  const [assignTargetSheetId, setAssignTargetSheetId] = useState('');
  const [assignTargetAthleteIds, setAssignTargetAthleteIds] = useState([]);

  const sheetsInActiveWeek = useMemo(
    () =>
      activeWeekStart
        ? weeklySheets.filter((s) => s.weekStart === activeWeekStart)
        : weeklySheets,
    [weeklySheets, activeWeekStart]
  );

  const sheetNames = useMemo(
    () => sheetLabels(sheetsInActiveWeek, weeklyAssignments, athletes, trainingGroups, activeWeekStart),
    [sheetsInActiveWeek, weeklyAssignments, athletes, trainingGroups, activeWeekStart]
  );

  // Linear 鍵盤操作：Esc 依序關閉指派彈窗或抽屜
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (assignTarget) setAssignTarget(null);
      else if (activeWorkoutId) setActiveWorkoutId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [assignTarget, activeWorkoutId]);

  const colSet = useMemo(
    () =>
      new Set(
        team
          ? TEAM_COLUMNS
          : Array.isArray(visibleColumns) && visibleColumns.length > 0
            ? visibleColumns
            : DEFAULT_VISIBLE_WORKOUT_COLUMNS
      ),
    [visibleColumns, team]
  );

  const cellPad = DENSITY_ROW_PAD[tableDensity] || DENSITY_ROW_PAD.compact;

  const rows = useMemo(
    () =>
      (workouts || []).map((workout) => {
        const v2 = normalizeWorkoutToV2(workout);
        return {
          workout,
          v2,
          planSummary: summarizeWorkoutPlan(v2),
          rx: calculateWorkoutPrescription(athlete, workout, readiness),
          goalMeta: GOAL_OPTIONS.find((g) => g.id === workout.goal),
        };
      }),
    [workouts, athlete, readiness]
  );

  const activeRow = useMemo(
    () => rows.find((r) => r.workout.id === activeWorkoutId) || null,
    [rows, activeWorkoutId]
  );

  // 新格式的課表，上面已經把每一段寫完；下面只留「換算成某位選手」時的 200m、400m 秒數，不再列一次同樣的動作
  const pacedSegments = useMemo(() => {
    const all = (activeRow?.rx.segments || []).map((seg, sIdx) => ({ seg, sIdx }));
    if (activeRow?.workout.schemaVersion !== 2) return all;
    return team ? [] : all.filter(({ seg }) => !seg.isNonPaceMode);
  }, [activeRow, team]);

  const toggleExerciseCheck = (key) => {
    setCheckedExerciseKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async (e, rx) => {
    e?.stopPropagation();
    const text =
      team || rx.workout.schemaVersion === 2
        ? formatV2WorkoutForLine(normalizeWorkoutToV2(rx.workout), athlete, {
            fatigued: readiness === 'fatigued', trackM,
          })
        : formatWorkoutForLine(rx);
    await copyTextToClipboard(text);
    setCopiedId(rx.workout.id);
    showToast?.(`已複製課表：${rx.workout.name}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const openAssignModal = (e, workout) => {
    e?.stopPropagation();
    setAssignTarget(workout);
    setAssignNote('');
    setAssignTargetSheetId(sheetsInActiveWeek[0]?.id || '');
    setAssignTargetAthleteIds(athlete.id ? [athlete.id] : []);
  };

  const confirmAssign = (e) => {
    e.preventDefault();
    if (!assignTarget) return;
    onAssignToWeekly?.({
      dayKey: assignDay,
      periodLabel: assignPeriod,
      category: assignCategory,
      workoutId: assignTarget.id,
      readiness,
      note: assignNote.trim(),
      targetSheetId: assignTargetSheetId || null,
      targetAthleteIds: !assignTargetSheetId ? assignTargetAthleteIds : [],
    });
    setAssignTarget(null);
  };

  if (rows.length === 0) {
    return (
      <div className="field-sheet p-10 text-center space-y-1.5">
        <div className="font-mono text-xs font-bold tracking-widest uppercase text-muted">
          沒有符合的課表
        </div>
        <p className="text-sm font-medium text-ink">
          換一個組別或分類看看。
        </p>
      </div>
    );
  }

  return (
    <>
      {/* ==================== McMaster-Carr 高密度規格表 ==================== */}
      <div className="field-sheet overflow-hidden">
        <div className="px-3 py-1.5 bg-paper border-b border-line flex flex-wrap items-center justify-between gap-x-3 text-[0.6875rem] text-muted num-precision">
          <span>
            {team ? '每個人的秒數在點開後的「每個人的配速」' : `換算成 ${athlete.name}（${athlete.mainEvent || '—'}）的秒數`}
          </span>
          <span>
            共 <strong className="text-ink">{rows.length}</strong> 份 · 點一列看內容
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-left border-collapse ${team ? 'md:min-w-[740px]' : 'min-w-[740px]'}`}>
            <thead>
              <tr className="bg-subtle/70 border-b border-ink/25 font-mono text-[0.6875rem] font-bold text-muted uppercase tracking-wider">
                {colSet.has('code') && (
                  <th className="py-2 px-3 w-36 whitespace-nowrap">編號 / 分類</th>
                )}
                <th className="py-2 px-3">
                  {colSet.has('structure') ? '課表名稱 / 組數結構' : '課表名稱'}
                </th>
                {colSet.has('intensity') && (
                  <th className="py-2 px-3 w-36 whitespace-nowrap">強度 / 模式</th>
                )}
                {colSet.has('groups') && <th className="hidden md:table-cell py-2 px-3 w-28 whitespace-nowrap">適合組別</th>}
                {colSet.has('time') && <th className="hidden md:table-cell py-2 px-3 w-28 text-right whitespace-nowrap">時間 / 負荷</th>}
                {colSet.has('t200') && (
                  <th className="py-2 px-3 w-24 text-right whitespace-nowrap">
                    {typeFilter === 'plyo_tech' ? '觸地 / PVL' : ['strength', 'circuit', 'supp'].includes(typeFilter) ? '組數 / 預估' : '200m'}
                  </th>
                )}
                {colSet.has('t400') && (
                  <th className="py-2 px-3 w-28 text-right text-track whitespace-nowrap">
                    {typeFilter === 'strength' ? '1RM 強度' : typeFilter === 'plyo_tech' ? '衝擊負荷' : '400m / 份量'}
                  </th>
                )}
                {colSet.has('km') && (
                  <th className="py-2 px-3 w-32 text-right whitespace-nowrap">每公里 / 類別</th>
                )}
                {colSet.has('exercises') && (
                  <th className="py-2 px-3 min-w-[200px]">動作明細預覽</th>
                )}
                {colSet.has('recovery') && (
                  <th className={`${wide} py-2 px-3 w-24 text-center whitespace-nowrap`}>恢復建議</th>
                )}
                {colSet.has('copy') && (
                  <th className={`${wide} py-2 px-3 w-32 text-right whitespace-nowrap`}>操作</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-line text-[0.8125rem] num-precision">
              {rows.map(({ workout, v2, planSummary, rx, goalMeta }, idx) => {
                const seg = rx.primarySegment;
                const isSelected = activeWorkoutId === workout.id;
                const isNonPace = Boolean(seg.isNonPaceMode);
                const setsRepsLabel =
                  workout.schemaVersion === 2 && rx.stepTargets.length > 0
                    ? workout.structure?.standardText
                    : workout.structure?.sets && workout.structure?.reps
                    ? `${workout.structure.sets}×${workout.structure.reps}`
                    : seg.repTarget;
                const allExercises = rx.segments.flatMap((s) => s.exercises || []);
                const stripeCls = GOAL_STRIPE_MAP[workout.goal] || 'border-l-ink';
                const laneCode = workout.code || `L${String(idx + 1).padStart(2, '0')}`;

                return (
                  <tr data-guide="row"
                    key={workout.id}
                    onClick={() => setActiveWorkoutId(workout.id)}
                    className={`spec-table-row cursor-pointer ${
                      isSelected
                        ? '!bg-track-tint shadow-[inset_3px_0_0_0_rgb(var(--bg-track))]'
                        : rx.isHighRiskWhenFatigued
                          ? '!bg-track-tint/55 shadow-[inset_3px_0_0_0_#A12E1E] hover:!bg-track-tint'
                          : 'hover:shadow-[inset_3px_0_0_0_rgb(var(--bg-track))]'
                    }`}
                  >
                    {colSet.has('code') && (
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[0.6875rem] font-bold text-muted min-w-[2rem]">
                            #{laneCode}
                          </span>
                          <span
                            className={`text-[0.625rem] px-1.5 py-0.5 bg-surface border border-line border-l-[3px] ${stripeCls} font-bold text-ink rounded-xs`}
                          >
                            {goalMeta?.short || workout.goal}
                          </span>
                        </div>
                      </td>
                    )}

                    <td className={cellPad}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-ink leading-snug">{workout.name}</span>
                        {v2.blocks.length > 1 && (
                          <span className="font-mono text-[0.625rem] px-1.5 py-0.5 border border-track/35 bg-track-tint text-track font-bold rounded-xs">
                            {v2.blocks.length} 區塊
                          </span>
                        )}
                        {workout.isExtended && (
                          <span className="font-mono text-[0.625rem] px-1 py-0.5 border border-line bg-paper text-muted font-bold rounded-xs">
                            進階
                          </span>
                        )}
                        {rx.isHighRiskWhenFatigued && (
                          <span className="inline-flex items-center gap-0.5 text-[0.625rem] px-1.5 py-0.5 bg-track text-white font-bold rounded-xs">
                            <ShieldAlert className="w-3 h-3" />
                            高負荷
                          </span>
                        )}
                      </div>
                      {colSet.has('structure') && (
                        <div className="text-[0.6875rem] text-muted mt-0.5 leading-tight">
                          {rx.structureInfo.display}
                          {rx.structureInfo.isAdjusted && (
                            <span className="ml-1.5 text-sand font-bold">
                              [{rx.structureInfo.reductionLabel}]
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {colSet.has('intensity') && (
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <div className="font-mono text-xs font-bold text-ink">{seg.formulaText}</div>
                        <div className="font-mono text-[0.625rem] text-muted">{seg.pctMasText}</div>
                      </td>
                    )}

                    {colSet.has('groups') && <td className={`hidden md:table-cell ${cellPad} whitespace-nowrap text-xs text-ink`}>{getWorkoutGroupIds(workout).map((id) => groupNames.get(id) || id).join('、')}</td>}
                    {colSet.has('time') && (
                      <td className={`hidden md:table-cell ${cellPad} whitespace-nowrap text-right text-xs text-ink`}>
                        {planSummary.estMinutes} 分
                        <div className="text-[0.6875rem] text-muted">{planSummary.plannedSrpeAu}</div>
                      </td>
                    )}
                    {colSet.has('t200') && (
                      <td className={`${cellPad} text-right font-mono text-xs text-ink whitespace-nowrap`}>
                        {typeFilter === 'plyo_tech' && planSummary.plannedPvl > 0
                          ? `${planSummary.totalContacts}次`
                          : isNonPace
                            ? `${setsRepsLabel} (${planSummary.estMinutes}m)`
                            : seg.unitType === 'hill'
                              ? '—'
                              : seg.t200Text}
                      </td>
                    )}

                    {colSet.has('t400') && (
                      <td className={`${cellPad} text-right font-mono text-[0.8125rem] font-bold text-track whitespace-nowrap`}>
                        {typeFilter === 'plyo_tech' && planSummary.plannedPvl > 0
                          ? `${planSummary.plannedPvl} WU`
                          : isNonPace
                            ? seg.formulaText
                            : seg.unitType === 'hill'
                              ? seg.repTarget
                              : seg.sprintView
                                ? `${seg.unitVal}m ${seg.repTarget}`
                                : seg.t400Text}
                      </td>
                    )}

                    {colSet.has('km') && (
                      <td className={`${cellPad} text-right font-mono text-xs text-muted whitespace-nowrap`}>
                        {isNonPace
                          ? seg.pctMasText
                          : seg.unitType === 'hill'
                            ? '陡坡出力'
                            : seg.sprintView
                              ? seg.speedMsText
                              : seg.kmText}
                      </td>
                    )}

                    {colSet.has('exercises') && (
                      <td className={`${cellPad} text-[0.6875rem] text-muted max-w-xs`}>
                        {allExercises.length > 0 ? (
                          <div className="truncate text-ink/85" title={allExercises.join(' / ')}>
                            {allExercises.slice(0, 2).join(' · ')}
                            {allExercises.length > 2 ? ` (+${allExercises.length - 2})` : ''}
                          </div>
                        ) : (
                          <span className="text-muted/70">依配速區間執行</span>
                        )}
                      </td>
                    )}

                    {colSet.has('recovery') && (
                      <td className={`${wide} ${cellPad} text-center font-mono text-[0.6875rem] text-muted whitespace-nowrap`}>
                        {rx.recommendedRecovery}
                      </td>
                    )}

                    {colSet.has('copy') && (
                      <td
                        className={`${wide} ${cellPad} text-right whitespace-nowrap`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, rx)}
                            className={`inline-flex items-center gap-1 px-2 h-7 text-[0.6875rem] font-bold rounded-xs border transition ${
                              copiedId === workout.id
                                ? 'bg-turf text-white border-turf'
                                : 'border-line bg-surface text-ink hover:bg-ink hover:text-white hover:border-ink'
                            }`}
                            title="複製課表文字"
                          >
                            {copiedId === workout.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            複製
                          </button>
                          {onCloneWorkout && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCloneWorkout(workout);
                              }}
                              className="inline-flex items-center px-2 h-7 text-[0.6875rem] font-bold rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
                              title="複製成新課表"
                            >
                              另存
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => openAssignModal(e, workout)}
                            className="inline-flex items-center gap-1 px-2 h-7 text-[0.6875rem] font-bold rounded-xs bg-track text-white hover:bg-track-dark transition"
                            title="指派至本週課表"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            指派
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== 右側滑出賽事公報抽屜 (Detail Drawer) ==================== */}
      {activeRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`課表詳情：${activeRow.workout.name}`}
        >
          <div className="fixed inset-0 bg-ink/55" onClick={() => setActiveWorkoutId(null)} />

          <aside className="relative z-10 w-full max-w-lg bg-paper h-full border-l-2 border-ink flex flex-col overflow-hidden">
            <div className="track-lane-bar shrink-0" />

            <div className="px-5 safe-top pb-3.5 bg-ink text-white flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6875rem]">
                  <span className="px-1.5 py-0.5 bg-track text-white font-bold rounded-xs">
                    #{activeRow.workout.code}
                  </span>
                  <span className="px-1.5 py-0.5 border border-white/25 text-white/85 rounded-xs">
                    {activeRow.goalMeta?.label || activeRow.workout.goal}
                  </span>
                  {activeRow.rx.isHighRiskWhenFatigued && (
                    <span className="px-1.5 py-0.5 bg-split text-ink font-bold rounded-xs">
                      疲勞高負荷警示
                    </span>
                  )}
                </div>

                <h3 className="font-editorial-title text-lg sm:text-xl font-bold text-white leading-snug">
                  {activeRow.workout.name}
                </h3>

                <p className="font-mono text-[0.6875rem] text-white/75 num-precision">
                  {team ? '' : `${athlete.name}（${activeRow.rx.metrics.effectiveLabel}） · `}
                  {activeRow.rx.structureInfo.display}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveWorkoutId(null)}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-white/75 hover:text-white hover:bg-white/10 shrink-0 flex items-center justify-center"
                aria-label="關閉抽屜 (Esc)"
                title="關閉 (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="inline-flex rounded-xs border border-line bg-surface p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setDrawerTab('single')}
                  className={`px-3 py-1 rounded-xs ${drawerTab === 'single' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
                >
                  {team ? '內容' : '個人配速'}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('matrix')}
                  className={`px-3 py-1 rounded-xs ${drawerTab === 'matrix' ? 'bg-track text-white' : 'text-muted hover:text-ink'}`}
                >
                  每個人的配速
                </button>
              </div>

              {drawerTab === 'matrix' ? (
                <GroupPrescriptionMatrixView
                  workout={activeRow.workout}
                  key={activeRow.workout.id}
                  athletes={athletes}
                  defaultGroupId={team ? (groupFilter === 'all' ? getWorkoutGroupIds(activeRow.workout)[0] : groupFilter) : athlete.groupId}
                />
              ) : (
                <>
                  {activeRow.workout.schemaVersion === 2 && (
                    <V2BlockCardList
                      workout={activeRow.workout}
                      athlete={athlete}
                      readiness={readiness}
                    />
                  )}
              {activeRow.rx.structureInfo.isAdjusted && (
                <div className="border-l-4 border-sand bg-sand-tint px-3.5 py-2.5 text-xs text-ink">
                  <div className="font-bold text-sand">
                    偏疲勞減量調節：{activeRow.rx.structureInfo.reductionLabel}
                  </div>
                  {activeRow.workout.structure?.standardText && (
                    <div className="font-mono text-[0.6875rem] text-muted mt-0.5">
                      原標準結構：{activeRow.workout.structure.standardText}
                    </div>
                  )}
                </div>
              )}

              {pacedSegments.length > 0 && <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-1">
                  <span className="font-mono text-[0.6875rem] font-bold text-muted uppercase tracking-wider">
                    {team ? '分段內容' : '分段配速與執行清單'}
                  </span>
                  <span className="font-mono text-[0.6875rem] text-muted">
                    {pacedSegments.length} 段
                  </span>
                </div>

                {pacedSegments.map(({ seg, sIdx }) => {
                  const hasExercises = Array.isArray(seg.exercises) && seg.exercises.length > 0;
                  const doneCount = hasExercises
                    ? seg.exercises.filter((_, eIdx) =>
                        Boolean(checkedExerciseKeys[`${activeRow.workout.id}:${sIdx}:${eIdx}`])
                      ).length
                    : 0;

                  return (
                    <div
                      key={sIdx}
                      className="bg-surface border border-line border-t-2 border-t-ink rounded-xs overflow-hidden num-precision"
                    >
                      <div className="px-3.5 py-2 bg-subtle/60 border-b border-line flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ink">{seg.label}</span>
                        <span className="font-mono text-[0.6875rem] font-bold text-track">
                          {seg.formulaText}{(team && seg.isPendingBaseline) || !seg.pctMasText ? '' : ` · ${seg.pctMasText}`}
                        </span>
                      </div>

                      {!team && !seg.isNonPaceMode && seg.unitType !== 'hill' && (
                        <div className="grid grid-cols-3 divide-x divide-line border-b border-line text-center">
                          <div className="py-2.5 px-2">
                            <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted">
                              200m
                            </div>
                            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
                              {seg.t200Text}
                            </div>
                          </div>
                          <div className="py-2.5 px-2 bg-track-tint/60">
                            <div className="font-mono text-[0.625rem] uppercase tracking-wider text-track font-bold">
                              400m
                            </div>
                            <div className="font-scoreboard text-2xl font-extrabold text-track mt-0.5">
                              {seg.t400Text}
                            </div>
                          </div>
                          <div className="py-2.5 px-2">
                            <div className="font-mono text-[0.625rem] uppercase tracking-wider text-muted">
                              每公里
                            </div>
                            <div className="font-scoreboard text-xl font-bold text-ink mt-1">
                              {seg.kmText}
                            </div>
                          </div>
                        </div>
                      )}

                      {hasExercises && (
                        <div className="p-3 border-b border-line space-y-1.5">
                          <div className="flex items-center justify-between text-[0.6875rem] font-bold text-ink pb-1 border-b border-line">
                            <span className="inline-flex items-center gap-1.5">
                              <ListChecks className="w-3.5 h-3.5 text-track" />
                              動作核取清單
                            </span>
                            <span className="font-mono text-muted">
                              {doneCount}/{seg.exercises.length}
                            </span>
                          </div>
                          <ul className="divide-y divide-line/60">
                            {seg.exercises.map((ex, eIdx) => {
                              const chkKey = `${activeRow.workout.id}:${sIdx}:${eIdx}`;
                              const done = Boolean(checkedExerciseKeys[chkKey]);
                              return (
                                <li key={eIdx}>
                                  <button
                                    type="button"
                                    onClick={() => toggleExerciseCheck(chkKey)}
                                    className={`w-full flex items-start gap-2 text-left text-xs py-1.5 px-1 hover:bg-subtle/50 transition ${
                                      done ? 'line-through text-muted' : 'text-ink font-medium'
                                    }`}
                                  >
                                    {done ? (
                                      <CheckSquare className="w-3.5 h-3.5 text-turf shrink-0 mt-0.5" />
                                    ) : (
                                      <Square className="w-3.5 h-3.5 text-muted shrink-0 mt-0.5" />
                                    )}
                                    <span className="leading-snug">{ex}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      <div className="px-3.5 py-2 bg-paper/60 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        {!(team && seg.isPendingBaseline) && (
                          <span>
                            {seg.repTargetLabel}：
                            <strong className="font-mono text-ink ml-1">{seg.repTarget}</strong>
                          </span>
                        )}
                        {activeRow.rx.structureInfo.restText && (
                          <span className="text-ink/80">
                            組休：{activeRow.rx.structureInfo.restText}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>}

              <div className="bg-surface border border-line rounded-xs divide-y divide-line text-xs">
                <div className="px-3.5 py-2.5 flex items-center justify-between bg-subtle/40">
                  <span className="font-bold text-ink">怎麼做與強度參考</span>
                  <span className="font-mono text-[0.6875rem] font-bold text-ink">
                    恢復：{activeRow.rx.recommendedRecovery}
                  </span>
                </div>

                {(activeRow.workout.lactateRef || activeRow.workout.cues || activeRow.workout.mistakes) && <div className="p-3.5 space-y-2.5 leading-relaxed">
                  {activeRow.workout.lactateRef && (
                    <div className="text-muted">
                      <span className="font-bold text-ink">強度參考：</span>
                      {activeRow.workout.lactateRef}
                    </div>
                  )}
                  {activeRow.workout.cues && (
                    <div className="text-ink">
                      <span className="font-bold text-turf">怎麼做：</span>
                      {activeRow.workout.cues}
                    </div>
                  )}
                  {activeRow.workout.mistakes && (
                    <div className="border-l-4 border-track bg-track-tint px-3 py-2 text-ink">
                      <span className="font-bold text-track">容易犯的錯：</span>
                      {activeRow.workout.mistakes}
                    </div>
                  )}
                </div>}
              </div>
                </>
              )}
            </div>

            <div className="px-5 pt-3 safe-bottom bg-surface border-t border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const w = activeRow.workout;
                    setActiveWorkoutId(null);
                    onEditWorkout?.(w);
                  }}
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  編輯
                </button>
                {onCloneWorkout && (
                  <button
                    type="button"
                    onClick={() => {
                      const w = activeRow.workout;
                      setActiveWorkoutId(null);
                      onCloneWorkout(w);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    複製新課表
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`確定將課表「${activeRow.workout.name}」移至垃圾桶嗎？`)) {
                      const id = activeRow.workout.id;
                      setActiveWorkoutId(null);
                      onDeleteWorkout?.(id);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 h-9 rounded-xs border border-track/40 bg-surface text-xs font-bold text-track hover:bg-track-tint"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  刪除
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, activeRow.rx)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs border border-ink bg-surface text-xs font-bold text-ink hover:bg-ink hover:text-white transition"
                >
                  <Copy className="w-3.5 h-3.5" />
                  複製課表
                </button>
                <button
                  type="button"
                  onClick={(e) => openAssignModal(e, activeRow.workout)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark transition"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  指派至週課表
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ==================== 快速指派至週課表彈窗（保留 v3.0 多週表／多對象指派） ==================== */}
      {assignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="排入週課表"
        >
          <form
            onSubmit={confirmAssign}
            className="w-full max-w-md bg-surface border-2 border-ink rounded-xs overflow-hidden"
          >
            <div className="track-lane-bar" />
            <div className="px-5 py-3.5 bg-ink text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/65">
                  排進週課表 · #{assignTarget.code}
                </div>
                <h4 className="font-editorial-title text-base font-bold truncate mt-0.5">
                  {assignTarget.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="p-1 text-white/70 hover:text-white"
                aria-label="關閉指派視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs bg-paper/40 max-h-[70vh] overflow-y-auto">
              {(sheetsInActiveWeek.length > 0 || athletes.length > 0) && (
                <div className="space-y-2 p-3 bg-surface border border-line rounded-xs">
                  <label className="block font-bold text-ink">
                    排進哪一份課表
                  </label>
                  <select
                    value={assignTargetSheetId}
                    onChange={(e) => setAssignTargetSheetId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
                  >
                    {sheetsInActiveWeek.map((s) => (
                      <option key={s.id} value={s.id}>
                        {sheetNames.get(s.id) || s.title}
                      </option>
                    ))}
                    <option value="">＋ 新開一份，給下面勾選的選手</option>
                  </select>

                  {!assignTargetSheetId && athletes.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1 max-h-28 overflow-y-auto">
                      {athletes.map((ath) => {
                        const picked = assignTargetAthleteIds.includes(ath.id);
                        return (
                          <button
                            key={ath.id}
                            type="button"
                            onClick={() =>
                              setAssignTargetAthleteIds((prev) =>
                                prev.includes(ath.id)
                                  ? prev.filter((id) => id !== ath.id)
                                  : [...prev, ath.id]
                              )
                            }
                            className={`px-2 py-0.5 rounded-xs border text-[0.6875rem] font-bold transition ${
                              picked
                                ? 'bg-track text-white border-track'
                                : 'bg-paper text-ink border-line hover:bg-subtle'
                            }`}
                          >
                            {ath.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block font-bold text-ink mb-1.5">選擇星期</label>
                <div className="grid grid-cols-7 border border-line divide-x divide-line bg-surface rounded-xs overflow-hidden">
                  {DAYS_OF_WEEK.map((d) => {
                    const active = assignDay === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => setAssignDay(d.key)}
                        className={`h-9 font-bold transition ${
                          active ? 'bg-track text-white' : 'bg-surface text-ink hover:bg-subtle'
                        }`}
                      >
                        {d.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-ink mb-1">訓練時段</label>
                  <select
                    value={assignPeriod}
                    onChange={(e) => setAssignPeriod(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
                  >
                    {SESSION_LABEL_OPTIONS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">區塊類別</label>
                  <select
                    value={assignCategory}
                    onChange={(e) => setAssignCategory(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-bold"
                  >
                    {BLOCK_CATEGORIES.filter((c) => c.id !== 'custom').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-ink mb-1">執行備註（選填）</label>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="例如：穿訓練鞋、嚴格控制組休時間"
                  className="w-full h-9 px-3 rounded-xs border border-line bg-surface text-ink placeholder:text-muted/70"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-surface border-t border-line flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-3.5 h-9 rounded-xs border border-line bg-surface text-xs font-bold text-ink hover:bg-subtle"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!assignTargetSheetId && assignTargetAthleteIds.length === 0}
                className="px-4 h-9 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark transition disabled:opacity-40"
              >
                確認排入週課表
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
