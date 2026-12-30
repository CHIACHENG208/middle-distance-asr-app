import { useEffect, useMemo, useState } from 'react';
import useMoreOnScroll from '../hooks/useMoreOnScroll';
import { GOAL_OPTIONS } from '../data/defaultWorkouts';
import { NO_ATHLETE } from '../features/team-first/noAthlete';
import { sheetLabels } from '../features/weekly-board/sheetLabel';
import { calculateWorkoutPrescription } from '../engine/paceCalculator';
import {
  copyTextToClipboard,
  formatWorkoutForLine,
} from '../utils/clipboardFormatter';
import { DEFAULT_VISIBLE_WORKOUT_COLUMNS } from '../utils/storage';
import { normalizeWorkoutToV2 } from '../domain/workouts/workoutAdapter';
import { formatV2WorkoutForLine } from '../domain/workouts/workoutFormatter';
import { useTrackLength } from '../features/workouts/useTrackLength';
import { summarizeWorkoutPlan } from '../domain/workouts/workoutModel';
import AssignToWeeklyModal from './workout-table/AssignToWeeklyModal';
import WorkoutDrawer from './workout-table/WorkoutDrawer';
import WorkoutTableRow from './workout-table/WorkoutTableRow';
import useAssignToWeekly from './workout-table/useAssignToWeekly';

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
  const [checkedExerciseKeys, setCheckedExerciseKeys] = useState({});

  const sheetsInActiveWeek = useMemo(
    () =>
      activeWeekStart
        ? weeklySheets.filter((s) => s.weekStart === activeWeekStart)
        : weeklySheets,
    [weeklySheets, activeWeekStart]
  );

  const assign = useAssignToWeekly({ sheets: sheetsInActiveWeek, athleteId: athlete.id, readiness, onAssignToWeekly });
  const { target: assignTarget, close: closeAssign } = assign;

  const sheetNames = useMemo(
    () => sheetLabels(sheetsInActiveWeek, weeklyAssignments, athletes, trainingGroups, activeWeekStart),
    [sheetsInActiveWeek, weeklyAssignments, athletes, trainingGroups, activeWeekStart]
  );

  // Linear 鍵盤操作：Esc 依序關閉指派彈窗或抽屜
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (assignTarget) closeAssign();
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

  const [shownCount, endRef] = useMoreOnScroll(rows.length);

  const activeRow = useMemo(
    () => rows.find((r) => r.workout.id === activeWorkoutId) || null,
    [rows, activeWorkoutId]
  );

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

  if (rows.length === 0) {
    return (
      <div className="field-sheet p-10 text-center space-y-1.5">
        <div className="font-mono text-xs font-bold text-muted">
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
              <tr className="bg-subtle/70 border-b border-ink/25 font-mono text-[0.6875rem] font-bold text-muted">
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
              {rows.slice(0, shownCount).map((row, idx) => (
                <WorkoutTableRow
                  key={row.workout.id}
                  row={row}
                  idx={idx}
                  colSet={colSet}
                  cellPad={cellPad}
                  wide={wide}
                  typeFilter={typeFilter}
                  groupNames={groupNames}
                  isSelected={activeWorkoutId === row.workout.id}
                  copied={copiedId === row.workout.id}
                  onOpen={setActiveWorkoutId}
                  onCopy={handleCopy}
                  onClone={onCloneWorkout}
                  onAssign={assign.open}
                />
              ))}
            </tbody>
          </table>
        </div>
        {shownCount < rows.length && <div ref={endRef} aria-hidden="true" className="h-px" />}
      </div>

      {activeRow && (
        <WorkoutDrawer
          row={activeRow}
          team={team}
          athlete={athlete}
          athletes={athletes}
          groupFilter={groupFilter}
          readiness={readiness}
          tab={drawerTab}
          onTab={setDrawerTab}
          checkedKeys={checkedExerciseKeys}
          onToggle={toggleExerciseCheck}
          onClose={() => setActiveWorkoutId(null)}
          onCopy={handleCopy}
          onAssign={assign.open}
          onEdit={onEditWorkout}
          onClone={onCloneWorkout}
          onDelete={onDeleteWorkout}
        />
      )}

      {assign.target && <AssignToWeeklyModal form={assign} sheets={sheetsInActiveWeek} sheetNames={sheetNames} athletes={athletes} />}
    </>
  );
}
