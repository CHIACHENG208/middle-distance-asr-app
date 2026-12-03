import React, { useMemo, useState } from 'react';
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

const GOAL_BADGE_MAP = {
  vo2max: 'bg-blue-100 text-blue-800',
  threshold: 'bg-emerald-100 text-emerald-800',
  speed: 'bg-violet-100 text-violet-800',
  specific: 'bg-rose-100 text-rose-800',
  recovery: 'bg-amber-100 text-amber-900',
  strength_power: 'bg-rose-100 text-rose-800',
  contrast_pap: 'bg-orange-100 text-orange-800',
  eccentric_post: 'bg-indigo-100 text-indigo-800',
  circuit_core: 'bg-teal-100 text-teal-800',
  plyo_ankle: 'bg-amber-100 text-amber-900',
  mobility_control: 'bg-cyan-100 text-cyan-800',
  jump_tech: 'bg-purple-100 text-purple-800',
};

const DENSITY_ROW_PAD = {
  ultra_compact: 'py-1 px-2.5',
  compact: 'py-2 px-3',
  comfortable: 'py-3 px-3.5',
};

export default function CompactWorkoutTable({
  workouts,
  athlete,
  readiness,
  visibleColumns = DEFAULT_VISIBLE_WORKOUT_COLUMNS,
  tableDensity = 'compact',
  onAssignToWeekly,
  onEditWorkout,
  onDeleteWorkout,
  showToast,
}) {
  const [activeWorkoutId, setActiveWorkoutId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [checkedExerciseKeys, setCheckedExerciseKeys] = useState({});

  // 快速指派週課表表單狀態
  const [assignDay, setAssignDay] = useState('tue');
  const [assignPeriod, setAssignPeriod] = useState('下午');
  const [assignCategory, setAssignCategory] = useState('main');
  const [assignNote, setAssignNote] = useState('');

  const colSet = useMemo(
    () =>
      new Set(
        Array.isArray(visibleColumns) && visibleColumns.length > 0
          ? visibleColumns
          : DEFAULT_VISIBLE_WORKOUT_COLUMNS
      ),
    [visibleColumns]
  );

  const cellPad = DENSITY_ROW_PAD[tableDensity] || DENSITY_ROW_PAD.compact;

  const rows = useMemo(
    () =>
      workouts.map((workout) => ({
        workout,
        rx: calculateWorkoutPrescription(athlete, workout, readiness),
        goalMeta: GOAL_OPTIONS.find((g) => g.id === workout.goal),
      })),
    [workouts, athlete, readiness]
  );

  const activeRow = useMemo(
    () => rows.find((r) => r.workout.id === activeWorkoutId) || null,
    [rows, activeWorkoutId]
  );

  const toggleExerciseCheck = (key) => {
    setCheckedExerciseKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async (e, rx) => {
    e?.stopPropagation();
    await copyTextToClipboard(formatWorkoutForLine(rx));
    setCopiedId(rx.workout.id);
    showToast?.(`已複製課表：${rx.workout.name}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const openAssignModal = (e, workout) => {
    e?.stopPropagation();
    setAssignTarget(workout);
    setAssignNote('');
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
    });
    setAssignTarget(null);
  };

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {colSet.has('code') && <th className="py-2.5 px-3 w-28">編號 / 分類</th>}
                <th className="py-2.5 px-3">
                  {colSet.has('structure') ? '課表名稱 / 組數結構' : '課表名稱'}
                </th>
                {colSet.has('intensity') && <th className="py-2.5 px-3 w-36">強度 / 模式</th>}
                {colSet.has('t200') && <th className="py-2.5 px-3 w-24 text-right">200m</th>}
                {colSet.has('t400') && (
                  <th className="py-2.5 px-3 w-28 text-right text-blue-700">400m / 份量</th>
                )}
                {colSet.has('km') && <th className="py-2.5 px-3 w-32 text-right">每公里 / 類別</th>}
                {colSet.has('exercises') && <th className="py-2.5 px-3 min-w-[200px]">動作明細預覽</th>}
                {colSet.has('recovery') && <th className="py-2.5 px-3 w-24 text-center">恢復建議</th>}
                {colSet.has('copy') && <th className="py-2.5 px-3 w-32 text-right">操作</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm tabular-nums">
              {rows.map(({ workout, rx, goalMeta }) => {
                const seg = rx.primarySegment;
                const isSelected = activeWorkoutId === workout.id;
                const isNonPace = Boolean(seg.isNonPaceMode);
                const setsRepsLabel =
                  workout.structure?.sets && workout.structure?.reps
                    ? `${workout.structure.sets}×${workout.structure.reps}`
                    : seg.repTarget;
                const allExercises = rx.segments.flatMap((s) => s.exercises || []);

                return (
                  <tr
                    key={workout.id}
                    onClick={() => setActiveWorkoutId(workout.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/90'
                        : rx.isHighRiskWhenFatigued
                          ? 'bg-rose-50/40 hover:bg-rose-50/80'
                          : 'hover:bg-blue-50/50'
                    }`}
                  >
                    {colSet.has('code') && (
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-400">
                            #{workout.code}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                              GOAL_BADGE_MAP[workout.goal] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {goalMeta?.short || workout.goal}
                          </span>
                        </div>
                      </td>
                    )}

                    <td className={cellPad}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 leading-snug">
                          {workout.name}
                        </span>
                        {workout.isExtended && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-bold">
                            進階
                          </span>
                        )}
                        {rx.isHighRiskWhenFatigued && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                            <ShieldAlert className="w-3 h-3" />
                            高負荷
                          </span>
                        )}
                      </div>
                      {colSet.has('structure') && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {rx.structureInfo.display}
                          {rx.structureInfo.isAdjusted && (
                            <span className="ml-1.5 text-amber-700 font-bold">
                              ({rx.structureInfo.reductionLabel})
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {colSet.has('intensity') && (
                      <td className={cellPad}>
                        <div className="text-xs font-bold text-blue-700">{seg.formulaText}</div>
                        <div className="text-[10px] text-slate-500">{seg.pctMasText}</div>
                      </td>
                    )}

                    {colSet.has('t200') && (
                      <td
                        className={`${cellPad} text-right font-mono text-xs text-slate-700 whitespace-nowrap`}
                      >
                        {isNonPace ? setsRepsLabel : seg.unitType === 'hill' ? '--' : seg.t200Text}
                      </td>
                    )}

                    {colSet.has('t400') && (
                      <td
                        className={`${cellPad} text-right font-mono text-xs font-extrabold text-blue-700 whitespace-nowrap`}
                      >
                        {isNonPace
                          ? seg.formulaText
                          : seg.unitType === 'hill'
                            ? seg.repTarget
                            : seg.t400Text}
                      </td>
                    )}

                    {colSet.has('km') && (
                      <td
                        className={`${cellPad} text-right font-mono text-xs text-slate-700 whitespace-nowrap`}
                      >
                        {isNonPace
                          ? seg.pctMasText
                          : seg.unitType === 'hill'
                            ? '陡坡出力'
                            : seg.kmText}
                      </td>
                    )}

                    {colSet.has('exercises') && (
                      <td className={`${cellPad} text-[11px] text-slate-600 max-w-xs`}>
                        {allExercises.length > 0 ? (
                          <div className="truncate" title={allExercises.join(' / ')}>
                            {allExercises.slice(0, 2).join(' · ')}
                            {allExercises.length > 2 ? ` (+${allExercises.length - 2})` : ''}
                          </div>
                        ) : (
                          <span className="text-slate-400">依配速區間執行</span>
                        )}
                      </td>
                    )}

                    {colSet.has('recovery') && (
                      <td
                        className={`${cellPad} text-center text-[11px] text-slate-500 whitespace-nowrap`}
                      >
                        {rx.recommendedRecovery}
                      </td>
                    )}

                    {colSet.has('copy') && (
                      <td
                        className={`${cellPad} text-right whitespace-nowrap`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, rx)}
                            className={`inline-flex items-center gap-1 px-2 h-7 text-[11px] font-bold rounded-md border transition ${
                              copiedId === workout.id
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-900 hover:text-white'
                            }`}
                            title="複製 LINE 課表文字"
                          >
                            {copiedId === workout.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            複製
                          </button>
                          <button
                            type="button"
                            onClick={(e) => openAssignModal(e, workout)}
                            className="inline-flex items-center gap-1 px-2 h-7 text-[11px] font-bold rounded-md bg-blue-600 text-white hover:bg-blue-700"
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

      {/* ==================== 右側滑出詳細抽屜 (Detail Drawer + 動作核取清單) ==================== */}
      {activeRow && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setActiveWorkoutId(null)}
          />
          <aside className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-400 tabular-nums">
                    #{activeRow.workout.code}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-200 border border-blue-400/30">
                    {activeRow.goalMeta?.label}
                  </span>
                  {activeRow.rx.isHighRiskWhenFatigued && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/30">
                      偏疲勞高負荷注意
                    </span>
                  )}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold leading-tight">
                  {activeRow.workout.name}
                </h3>
                <p className="text-xs text-slate-300">
                  套用選手：{athlete.name}（{activeRow.rx.metrics.effectiveLabel}）｜
                  {activeRow.rx.structureInfo.display}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorkoutId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="關閉抽屜"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeRow.rx.structureInfo.isAdjusted && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
                  偏疲勞減量調節：{activeRow.rx.structureInfo.reductionLabel}（原結構：
                  {activeRow.workout.structure?.standardText || ''}）
                </div>
              )}

              {/* 各分段目標配速 / 動作核取清單 */}
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                  分段強度與動作執行清單
                </div>
                {activeRow.rx.segments.map((seg, sIdx) => {
                  const hasExercises = Array.isArray(seg.exercises) && seg.exercises.length > 0;
                  return (
                    <div
                      key={sIdx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">{seg.label}</span>
                        <span className="text-[11px] font-bold text-blue-700">
                          {seg.formulaText} ({seg.pctMasText})
                        </span>
                      </div>

                      {!seg.isNonPaceMode && seg.unitType !== 'hill' && (
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
                            <div className="text-[10px] text-slate-400">200m</div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {seg.t200Text}
                            </div>
                          </div>
                          <div className="bg-white rounded-lg py-2 px-1 border border-blue-200">
                            <div className="text-[10px] text-blue-600 font-bold">400m</div>
                            <div className="text-sm font-extrabold text-blue-700">
                              {seg.t400Text}
                            </div>
                          </div>
                          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
                            <div className="text-[10px] text-slate-400">每公里</div>
                            <div className="text-xs font-bold text-slate-800 mt-0.5">
                              {seg.kmText}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 動作核取清單 (Checklist) */}
                      {hasExercises && (
                        <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700 pb-1 border-b border-slate-100">
                            <ListChecks className="w-3.5 h-3.5 text-blue-600" />
                            <span>動作清單（可點擊逐項核對）</span>
                          </div>
                          <ul className="space-y-1">
                            {seg.exercises.map((ex, eIdx) => {
                              const chkKey = `${activeRow.workout.id}:${sIdx}:${eIdx}`;
                              const done = Boolean(checkedExerciseKeys[chkKey]);
                              return (
                                <li key={eIdx}>
                                  <button
                                    type="button"
                                    onClick={() => toggleExerciseCheck(chkKey)}
                                    className={`w-full flex items-start gap-2 text-left text-xs py-1 px-1.5 rounded hover:bg-slate-50 transition ${
                                      done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                                    }`}
                                  >
                                    {done ? (
                                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : (
                                      <Square className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                    )}
                                    <span>{ex}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1 border-t border-slate-200/80">
                        <span>
                          {seg.repTargetLabel}：
                          <strong className="text-slate-900">{seg.repTarget}</strong>
                        </span>
                        {activeRow.rx.structureInfo.restText && (
                          <span>組休：{activeRow.rx.structureInfo.restText}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 執行要點與注意事項 */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">執行要點與注意事項</span>
                  <span className="text-slate-500 font-semibold">
                    建議恢復：{activeRow.rx.recommendedRecovery}
                  </span>
                </div>
                {activeRow.workout.lactateRef && (
                  <p className="text-slate-600">
                    <strong>負荷參考：</strong>
                    {activeRow.workout.lactateRef}
                  </p>
                )}
                {activeRow.workout.cues && (
                  <p className="text-slate-700 leading-relaxed">
                    <strong>要點：</strong>
                    {activeRow.workout.cues}
                  </p>
                )}
                {activeRow.workout.mistakes && (
                  <p className="text-rose-800 leading-relaxed">
                    <strong>注意：</strong>
                    {activeRow.workout.mistakes}
                  </p>
                )}
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const w = activeRow.workout;
                    setActiveWorkoutId(null);
                    onEditWorkout?.(w);
                  }}
                  className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  編輯
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`確定刪除課表「${activeRow.workout.name}」嗎？`)) {
                      const id = activeRow.workout.id;
                      setActiveWorkoutId(null);
                      onDeleteWorkout?.(id);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-rose-200 bg-white text-xs font-bold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  刪除
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleCopy(e, activeRow.rx)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 hover:bg-slate-900 hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" />
                  複製 LINE 文字
                </button>
                <button
                  type="button"
                  onClick={(e) => openAssignModal(e, activeRow.workout)}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  指派至週課表
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ==================== 快速指派至週課表彈窗 ==================== */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={confirmAssign}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400">快速排入週課表</div>
                <h4 className="text-sm font-extrabold">{assignTarget.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">選擇星期</label>
                <div className="grid grid-cols-7 gap-1">
                  {DAYS_OF_WEEK.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setAssignDay(d.key)}
                      className={`h-9 rounded-lg font-bold border transition ${
                        assignDay === d.key
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {d.short}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">訓練時段</label>
                  <select
                    value={assignPeriod}
                    onChange={(e) => setAssignPeriod(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    {SESSION_LABEL_OPTIONS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">區塊類別</label>
                  <select
                    value={assignCategory}
                    onChange={(e) => setAssignCategory(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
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
                <label className="block font-bold text-slate-700 mb-1">課表執行備註（選填）</label>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="例如：穿訓練鞋、注意組休時間..."
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-3.5 h-9 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 h-9 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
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
