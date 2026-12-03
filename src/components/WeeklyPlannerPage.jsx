import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import {
  BLOCK_CATEGORIES,
  BLOCK_CUSTOM_PRESETS,
  CUSTOM_INTENSITY_OPTIONS,
  DAYS_OF_WEEK,
  SESSION_LABEL_OPTIONS,
  analyzeWeeklyPlan,
  buildWeeklyTemplate,
  getBlockCategoryLabel,
  makeTrainingBlock,
  normalizeWeeklyPlan,
  updateDaySessionCount,
} from '../data/defaultWeeklyPlan';
import { computeAthleteMetrics, fmtTime } from '../engine/physiology';
import { calculateWorkoutPrescription } from '../engine/paceCalculator';
import { computeWeeklyAnalytics } from '../engine/analyticsEngine';
import {
  copyTextToClipboard,
  formatWeeklyPlanForLine,
} from '../utils/clipboardFormatter';
import WorkoutPickerModal from './WorkoutPickerModal';

const CATEGORY_BADGE_MAP = {
  warmup: 'bg-amber-100 text-amber-900 border-amber-200',
  main: 'bg-blue-100 text-blue-800 border-blue-200',
  aux: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cooldown: 'bg-slate-200 text-slate-700 border-slate-300',
  strength: 'bg-violet-100 text-violet-800 border-violet-200',
  custom: 'bg-cyan-100 text-cyan-900 border-cyan-200',
};

const GOAL_BADGE_MAP = {
  vo2max: 'bg-blue-50 text-blue-800 border-blue-200',
  threshold: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  speed: 'bg-violet-50 text-violet-800 border-violet-200',
  specific: 'bg-rose-50 text-rose-800 border-rose-200',
  recovery: 'bg-amber-50 text-amber-900 border-amber-200',
};

export default function WeeklyPlannerPage({
  weeklyPlan: rawWeeklyPlan,
  onChangeWeeklyPlan,
  athletes,
  selectedAthleteId,
  onSelectAthlete,
  onOpenNewAthlete,
  onOpenEditAthlete,
  workouts,
  onOpenWorkoutDetail,
  onOpenCreateCustomWorkout,
  onArchiveAndGoAnalytics,
  showToast,
}) {
  const weeklyPlan = useMemo(() => normalizeWeeklyPlan(rawWeeklyPlan), [rawWeeklyPlan]);
  const [builderCollapsed, setBuilderCollapsed] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null); // { dayIndex, sessionIndex, blockIndex }
  const [copiedWeek, setCopiedWeek] = useState(false);

  const previewRef = useRef(null);

  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);

  const currentAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) || athletes[0],
    [athletes, selectedAthleteId]
  );

  const athleteMetrics = useMemo(
    () => computeAthleteMetrics(currentAthlete),
    [currentAthlete]
  );

  const planStats = useMemo(
    () => analyzeWeeklyPlan(weeklyPlan, workouts),
    [weeklyPlan, workouts]
  );

  const analytics = useMemo(
    () => computeWeeklyAnalytics(weeklyPlan, currentAthlete, workouts),
    [weeklyPlan, currentAthlete, workouts]
  );

  const updatePlan = (patch) => {
    onChangeWeeklyPlan({ ...weeklyPlan, ...patch });
  };

  const handleApplyTemplate = (templateId, label) => {
    onChangeWeeklyPlan(buildWeeklyTemplate(templateId));
    showToast?.(`已載入「${label}」`);
  };

  const handleDayCountChange = (dayIndex, nextCount) => {
    const nextDays = weeklyPlan.days.map((d, i) =>
      i === dayIndex ? updateDaySessionCount(d, nextCount) : d
    );
    updatePlan({ days: nextDays });
  };

  const handleDayRestNoteChange = (dayIndex, restNote) => {
    const nextDays = weeklyPlan.days.map((d, i) =>
      i === dayIndex ? { ...d, restNote } : d
    );
    updatePlan({ days: nextDays });
  };

  const handleSessionPeriodChange = (dayIndex, sessionIndex, periodLabel) => {
    const nextDays = weeklyPlan.days.map((d, i) => {
      if (i !== dayIndex) return d;
      const nextSessions = d.sessions.map((s, si) =>
        si === sessionIndex ? { ...s, periodLabel } : s
      );
      return { ...d, sessions: nextSessions };
    });
    updatePlan({ days: nextDays });
  };

  const handleBlockChange = (dayIndex, sessionIndex, blockIndex, patch) => {
    const nextDays = weeklyPlan.days.map((d, i) => {
      if (i !== dayIndex) return d;
      const nextSessions = d.sessions.map((s, si) => {
        if (si !== sessionIndex) return s;
        const nextBlocks = s.blocks.map((b, bi) =>
          bi === blockIndex ? { ...b, ...patch } : b
        );
        return { ...s, blocks: nextBlocks };
      });
      return { ...d, sessions: nextSessions };
    });
    updatePlan({ days: nextDays });
  };

  const handleAddBlock = (dayIndex, sessionIndex, category = 'aux') => {
    const defaultProps =
      category === 'warmup'
        ? {
            category: 'warmup',
            mode: 'custom',
            customTitle: '慢跑 2000m + 動態伸展 + 漸速跑',
            distanceM: 2200,
            durationMin: 20,
            intensityType: 'low',
          }
        : category === 'main'
          ? {
              category: 'main',
              mode: 'workout',
              workoutId: null,
            }
          : {
              category,
              mode: 'custom',
              customTitle: '',
              distanceM: 0,
              durationMin: 15,
              intensityType: category === 'strength' ? 'strength' : 'low',
            };

    const newBlock = makeTrainingBlock(defaultProps);
    const nextDays = weeklyPlan.days.map((d, i) => {
      if (i !== dayIndex) return d;
      const nextSessions = d.sessions.map((s, si) =>
        si === sessionIndex ? { ...s, blocks: [...s.blocks, newBlock] } : s
      );
      return { ...d, sessions: nextSessions };
    });
    updatePlan({ days: nextDays });
  };

  const handleRemoveBlock = (dayIndex, sessionIndex, blockIndex) => {
    const nextDays = weeklyPlan.days.map((d, i) => {
      if (i !== dayIndex) return d;
      const nextSessions = d.sessions.map((s, si) => {
        if (si !== sessionIndex) return s;
        if (s.blocks.length <= 1) return s;
        return { ...s, blocks: s.blocks.filter((_, bi) => bi !== blockIndex) };
      });
      return { ...d, sessions: nextSessions };
    });
    updatePlan({ days: nextDays });
  };

  const handleCopyWeeklyLine = async () => {
    const text = formatWeeklyPlanForLine(weeklyPlan, currentAthlete, workouts);
    await copyTextToClipboard(text);
    setCopiedWeek(true);
    showToast?.(`已複製 ${currentAthlete.name} 週課表文字`);
    setTimeout(() => setCopiedWeek(false), 2400);
  };

  const scrollToPreview = () => {
    previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* ==================== 排課編輯面板 ==================== */}
      <section className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold">週課表內容設定</h2>
            <p className="text-[11px] text-slate-300">
              設定每日訓練次數與各時段內容（熱身、主課表、輔助訓練或新增更多項目）
            </p>
          </div>

          <button
            type="button"
            onClick={() => setBuilderCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
          >
            {builderCollapsed ? (
              <>
                <ChevronDown className="w-4 h-4" />
                展開排課設定
              </>
            ) : (
              <>
                <ChevronUp className="w-4 h-4" />
                收合排課設定
              </>
            )}
          </button>
        </div>

        {!builderCollapsed && (
          <div className="p-4 sm:p-5 space-y-4">
            {/* 課表標題、所屬週期與範本列 */}
            <div className="space-y-3 pb-4 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500">載入標準週範本：</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('gpp_pyramidal', 'GPP 一般準備期範本')}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                  >
                    一般準備期 (GPP)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('spp_standard', 'SPP 專項準備期範本')}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                  >
                    專項準備期 (SPP)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('comp_taper', '比賽期減量週範本')}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
                  >
                    比賽期減量 (Comp)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('blank', '空白週課表')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
                  >
                    <RotateCcw className="w-3 h-3" />
                    清空重設
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    週課表名稱
                  </label>
                  <input
                    type="text"
                    value={weeklyPlan.title}
                    onChange={(e) => updatePlan({ title: e.target.value })}
                    placeholder="例如：第 8 週｜專項準備期"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-bold outline-none focus:border-blue-500"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    所屬訓練週期（供分析比對）
                  </label>
                  <select
                    value={weeklyPlan.targetPhase || 'SPP'}
                    onChange={(e) => updatePlan({ targetPhase: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  >
                    {PHASE_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    週課表備註（選填）
                  </label>
                  <input
                    type="text"
                    value={weeklyPlan.phaseNote || ''}
                    onChange={(e) => updatePlan({ phaseNote: e.target.value })}
                    placeholder="本週執行重點與注意事項"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* 週一 ～ 週日 排課列表 */}
            <div className="space-y-3.5">
              {DAYS_OF_WEEK.map((dayMeta, dayIndex) => {
                const dayPlan = weeklyPlan.days[dayIndex];
                const isRest = dayPlan.sessionCount === 0;

                return (
                  <div
                    key={dayMeta.key}
                    className={`rounded-xl border transition ${
                      isRest
                        ? 'bg-slate-50/80 border-slate-200'
                        : 'bg-white border-slate-300 shadow-sm'
                    }`}
                  >
                    {/* 單日標題列：星期 ＋ 休息 / 1練 / 2練 / 3練 */}
                    <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 rounded-t-xl">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                            isRest
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-slate-900 text-white'
                          }`}
                        >
                          {dayMeta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {isRest ? '休息日' : `本日 ${dayPlan.sessionCount} 次訓練`}
                        </span>
                      </div>

                      <div className="inline-flex rounded-xl bg-white p-0.5 border border-slate-200">
                        {[
                          { count: 0, text: '休息' },
                          { count: 1, text: '1 練' },
                          { count: 2, text: '2 練' },
                          { count: 3, text: '3 練' },
                        ].map((opt) => {
                          const active = dayPlan.sessionCount === opt.count;
                          return (
                            <button
                              key={opt.count}
                              type="button"
                              onClick={() => handleDayCountChange(dayIndex, opt.count)}
                              className={`px-3 h-8 rounded-lg text-xs font-extrabold transition ${
                                active
                                  ? opt.count === 0
                                    ? 'bg-slate-700 text-white'
                                    : 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 單日訓練內容 */}
                    {isRest ? (
                      <div className="px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-slate-600">休息日安排：</span>
                        <input
                          type="text"
                          value={dayPlan.restNote || ''}
                          onChange={(e) => handleDayRestNoteChange(dayIndex, e.target.value)}
                          placeholder="例如：完全休息、物理治療、伸展放鬆"
                          className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-blue-500"
                        />
                      </div>
                    ) : (
                      <div className="p-3 space-y-3 divide-y divide-slate-100">
                        {dayPlan.sessions.map((slot, sIdx) => (
                          <div key={slot.id || sIdx} className={sIdx > 0 ? 'pt-3 space-y-2' : 'space-y-2'}>
                            {/* 單次訓練時段標頭與新增區塊按鈕列 */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {dayPlan.sessionCount > 1 && (
                                  <span className="text-[11px] font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                                    第 {sIdx + 1} 練
                                  </span>
                                )}
                                <select
                                  value={slot.periodLabel}
                                  onChange={(e) =>
                                    handleSessionPeriodChange(dayIndex, sIdx, e.target.value)
                                  }
                                  className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                                >
                                  {SESSION_LABEL_OPTIONS.map((lbl) => (
                                    <option key={lbl} value={lbl}>
                                      {lbl}
                                    </option>
                                  ))}
                                </select>
                                <span className="text-[11px] text-slate-400">
                                  共 {slot.blocks.length} 項內容
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleAddBlock(dayIndex, sIdx, 'warmup')}
                                  className="inline-flex items-center gap-0.5 px-2 h-7 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
                                >
                                  <Plus className="w-3 h-3" />
                                  熱身
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddBlock(dayIndex, sIdx, 'main')}
                                  className="inline-flex items-center gap-0.5 px-2 h-7 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100"
                                >
                                  <Plus className="w-3 h-3" />
                                  主課表
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddBlock(dayIndex, sIdx, 'aux')}
                                  className="inline-flex items-center gap-0.5 px-2 h-7 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                                >
                                  <Plus className="w-3 h-3" />
                                  輔助訓練
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAddBlock(dayIndex, sIdx, 'cooldown')}
                                  className="inline-flex items-center gap-0.5 px-2 h-7 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200"
                                >
                                  <Plus className="w-3 h-3" />
                                  其他項目
                                </button>
                              </div>
                            </div>

                            {/* 該次訓練內的各區塊列表（熱身、主課表、輔助訓練...不限數量） */}
                            <div className="space-y-2 pl-0 sm:pl-2">
                              {slot.blocks.map((blk, bIdx) => {
                                const chosenWorkout =
                                  blk.mode === 'workout' ? workoutMap.get(blk.workoutId) : null;
                                const presetsForCategory =
                                  blk.category === 'warmup'
                                    ? BLOCK_CUSTOM_PRESETS.warmup
                                    : BLOCK_CUSTOM_PRESETS.aux;

                                return (
                                  <div
                                    key={blk.id || bIdx}
                                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                                  >
                                    {/* 第一列：分類選擇 ＋ 來源模式切換 ＋ 刪除鈕 */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <select
                                          value={blk.category}
                                          onChange={(e) =>
                                            handleBlockChange(dayIndex, sIdx, bIdx, {
                                              category: e.target.value,
                                            })
                                          }
                                          className={`h-8 px-2 rounded-lg border text-xs font-extrabold outline-none ${
                                            CATEGORY_BADGE_MAP[blk.category] ||
                                            'bg-slate-100 text-slate-800 border-slate-300'
                                          }`}
                                        >
                                          {BLOCK_CATEGORIES.map((c) => (
                                            <option key={c.id} value={c.id}>
                                              {c.label}
                                            </option>
                                          ))}
                                        </select>

                                        {blk.category === 'custom' && (
                                          <input
                                            type="text"
                                            value={blk.customCategoryLabel || ''}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                customCategoryLabel: e.target.value,
                                              })
                                            }
                                            placeholder="分類名稱 (如 技術欄架)"
                                            className="w-28 h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs font-bold outline-none focus:border-blue-500"
                                          />
                                        )}

                                        <div className="inline-flex rounded-lg bg-white p-0.5 border border-slate-200 text-[11px] font-bold">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                mode: 'workout',
                                              })
                                            }
                                            className={`px-2 py-1 rounded-md transition ${
                                              blk.mode === 'workout'
                                                ? 'bg-slate-900 text-white'
                                                : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                          >
                                            課表庫配速
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                mode: 'custom',
                                              })
                                            }
                                            className={`px-2 py-1 rounded-md transition ${
                                              blk.mode === 'custom'
                                                ? 'bg-slate-900 text-white'
                                                : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                          >
                                            自訂內容／跑量
                                          </button>
                                        </div>
                                      </div>

                                      {slot.blocks.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRemoveBlock(dayIndex, sIdx, bIdx)
                                          }
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                          title="移除此項目"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>

                                    {/* 第二列：依模式呈現課表選擇器 或 自訂描述＋跑量時間 */}
                                    {blk.mode === 'workout' ? (
                                      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPickerTarget({
                                              dayIndex,
                                              sessionIndex: sIdx,
                                              blockIndex: bIdx,
                                            })
                                          }
                                          className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-lg border text-left transition flex items-center justify-between gap-2 ${
                                            chosenWorkout
                                              ? 'bg-white border-slate-300 hover:border-blue-500'
                                              : 'bg-blue-50/70 border-dashed border-blue-400 text-blue-700 hover:bg-blue-50'
                                          }`}
                                        >
                                          {chosenWorkout ? (
                                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                                {chosenWorkout.name}
                                              </span>
                                              <span className="text-[11px] text-slate-500">
                                                （{chosenWorkout.structure.standardText}）
                                              </span>
                                            </div>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 text-xs font-bold">
                                              <Plus className="w-3.5 h-3.5" />
                                              選取課表庫項目
                                            </span>
                                          )}
                                          <span className="shrink-0 text-[11px] font-bold text-blue-600">
                                            {chosenWorkout ? '更換' : '選擇'}
                                          </span>
                                        </button>

                                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 lg:w-80 shrink-0">
                                          <select
                                            value={blk.readiness || 'normal'}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                readiness: e.target.value,
                                              })
                                            }
                                            className="h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 outline-none"
                                          >
                                            <option value="normal">標準量 100%</option>
                                            <option value="good">狀態佳（上限）</option>
                                            <option value="fatigued">減量 (-25%)</option>
                                          </select>
                                          <input
                                            type="text"
                                            value={blk.note || ''}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                note: e.target.value,
                                              })
                                            }
                                            placeholder="注意事項（選填）"
                                            className="flex-1 min-w-[120px] h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-blue-500"
                                          />
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-2">
                                        <div className="flex flex-col sm:flex-row gap-2">
                                          <input
                                            type="text"
                                            value={blk.customTitle || ''}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                customTitle: e.target.value,
                                              })
                                            }
                                            placeholder="輸入訓練內容（例如：慢跑 2000m + 馬克操 + 4×60m 漸速）"
                                            className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none focus:border-blue-500"
                                          />
                                          <select
                                            value=""
                                            onChange={(e) => {
                                              const idx = Number(e.target.value);
                                              const p = presetsForCategory[idx];
                                              if (p) {
                                                handleBlockChange(dayIndex, sIdx, bIdx, {
                                                  customTitle: p.customTitle,
                                                  distanceM: p.distanceM,
                                                  durationMin: p.durationMin,
                                                  intensityType: p.intensityType,
                                                });
                                              }
                                            }}
                                            className="sm:w-48 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 outline-none"
                                          >
                                            <option value="">套用常用項目...</option>
                                            {presetsForCategory.map((p, pi) => (
                                              <option key={pi} value={pi}>
                                                {p.label}
                                              </option>
                                            ))}
                                          </select>
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                          <div className="flex items-center gap-1.5 bg-white px-2.5 h-8 rounded-lg border border-slate-300">
                                            <span className="text-[11px] text-slate-500 shrink-0">
                                              跑量(m)
                                            </span>
                                            <input
                                              type="number"
                                              min="0"
                                              step="100"
                                              value={blk.distanceM}
                                              onChange={(e) =>
                                                handleBlockChange(dayIndex, sIdx, bIdx, {
                                                  distanceM: Number(e.target.value) || 0,
                                                })
                                              }
                                              className="w-full text-xs font-bold tabular-nums outline-none text-right"
                                            />
                                          </div>
                                          <div className="flex items-center gap-1.5 bg-white px-2.5 h-8 rounded-lg border border-slate-300">
                                            <span className="text-[11px] text-slate-500 shrink-0">
                                              時間(分)
                                            </span>
                                            <input
                                              type="number"
                                              min="0"
                                              value={blk.durationMin}
                                              onChange={(e) =>
                                                handleBlockChange(dayIndex, sIdx, bIdx, {
                                                  durationMin: Number(e.target.value) || 0,
                                                })
                                              }
                                              className="w-full text-xs font-bold tabular-nums outline-none text-right"
                                            />
                                          </div>
                                          <select
                                            value={blk.intensityType || 'low'}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                intensityType: e.target.value,
                                              })
                                            }
                                            className="h-8 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-700 outline-none"
                                          >
                                            {CUSTOM_INTENSITY_OPTIONS.map((opt) => (
                                              <option key={opt.id} value={opt.id}>
                                                {opt.label}
                                              </option>
                                            ))}
                                          </select>
                                          <input
                                            type="text"
                                            value={blk.note || ''}
                                            onChange={(e) =>
                                              handleBlockChange(dayIndex, sIdx, bIdx, {
                                                note: e.target.value,
                                              })
                                            }
                                            placeholder="注意事項（選填）"
                                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-blue-500"
                                          />
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {planStats.warnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
                {planStats.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-xs font-semibold text-amber-950"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                已排定：<strong>{planStats.trainingDays} 天訓練</strong>／
                <strong>{planStats.restDays} 天休息</strong>（共 {planStats.totalSessions} 次訓練）
              </span>
              <button
                type="button"
                onClick={scrollToPreview}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition"
              >
                <ArrowDown className="w-4 h-4" />
                選擇選手並檢視週課表
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ==================== 選手選擇與週課表總覽 ==================== */}
      <section ref={previewRef} className="space-y-4">
        {/* 選手選擇面板 */}
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                套用選手配速與檢視週課表
              </h2>
              <p className="text-xs text-slate-500">
                選擇選手以載入個人配速、預估跑量與分段秒數
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenEditAthlete(currentAthlete)}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                編輯選手資料
              </button>
              <button
                type="button"
                onClick={onOpenNewAthlete}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                <UserPlus className="w-3.5 h-3.5" />
                新增選手
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {athletes.map((ath) => {
              const m = computeAthleteMetrics(ath);
              const active = ath.id === currentAthlete.id;
              const pbs = Array.isArray(ath.personalBests) ? ath.personalBests : [];
              return (
                <button
                  key={ath.id}
                  type="button"
                  onClick={() => onSelectAthlete(ath.id)}
                  className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-200'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-blue-300 hover:bg-white'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold">{ath.name}</span>
                      <span
                        className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {ath.mainEvent} · {m.effectiveLabel}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      MAS {m.mas.toFixed(2)}｜MSS {m.mss.toFixed(2)}｜ASR {m.asr.toFixed(2)}
                    </div>
                    {pbs.length > 0 && (
                      <div
                        className={`text-[11px] truncate tabular-nums ${
                          active ? 'text-white/90' : 'text-slate-600'
                        }`}
                      >
                        PB：{pbs.map((p) => `${p.event} ${p.mark}`).join(' / ')}
                      </div>
                    )}
                  </div>
                  <UserCheck
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      active ? 'text-white' : 'text-slate-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* 週課表正式呈現區 */}
        <div className="bg-white rounded-2xl border-2 border-slate-900/10 shadow-sm overflow-hidden">
          {/* 頁首資訊欄 */}
          <div className="p-5 bg-slate-900 text-white space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-blue-300">
                  明德中長跑訓練課表管理系統 · 週課表
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold leading-snug">
                  {weeklyPlan.title || '週訓練課表'}
                </h3>
                {weeklyPlan.phaseNote && (
                  <p className="text-xs text-slate-300">備註：{weeklyPlan.phaseNote}</p>
                )}
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                {onArchiveAndGoAnalytics && (
                  <button
                    type="button"
                    onClick={onArchiveAndGoAnalytics}
                    className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
                  >
                    <BarChart3 className="w-4 h-4" />
                    儲存週紀錄並開啟訓練分析
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
                >
                  <Printer className="w-4 h-4" />
                  列印 / 存 PDF
                </button>
                <button
                  type="button"
                  onClick={handleCopyWeeklyLine}
                  className={`inline-flex items-center gap-1.5 px-4 h-10 rounded-xl text-xs sm:text-sm font-extrabold transition shadow-sm ${
                    copiedWeek
                      ? 'bg-emerald-500 text-white'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {copiedWeek ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedWeek ? '已複製週課表' : '複製週課表'}
                </button>
              </div>
            </div>

            {/* 選手數據與週總量摘要 */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-800 text-xs tabular-nums">
              <div className="col-span-2 sm:col-span-1 bg-white/10 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-300">選手姓名</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {currentAthlete.name}（{currentAthlete.mainEvent}）
                </div>
                <div className="text-[11px] text-cyan-300 font-semibold">
                  {athleteMetrics.effectiveLabel} · SRR {athleteMetrics.srr.toFixed(2)}
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-300">MAS 有氧速度</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {athleteMetrics.mas.toFixed(2)} m/s
                </div>
                <div className="text-[11px] text-emerald-300">{athleteMetrics.masPaceKm}</div>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-300">MSS 極速 / ASR</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {athleteMetrics.mss.toFixed(2)} m/s
                </div>
                <div className="text-[11px] text-violet-300">
                  ASR +{athleteMetrics.asr.toFixed(2)} m/s
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-300">配速目標</div>
                <div className="text-xs font-bold text-white mt-0.5">
                  800m：{fmtTime(currentAthlete.target800Sec)}
                </div>
                <div className="text-xs font-bold text-white">
                  1500m：{fmtTime(currentAthlete.target1500Sec)}
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-2.5">
                <div className="text-[11px] text-slate-300">預估週跑量 / 負荷</div>
                <div className="text-sm font-extrabold text-amber-300 mt-0.5">
                  {analytics.totalDistKm} km · {analytics.totalLoadAu} AU
                </div>
                <div className="text-[11px] text-slate-300">
                  {analytics.trainingDays} 天共 {analytics.totalSessions} 練
                </div>
              </div>
            </div>

            {Array.isArray(currentAthlete.personalBests) &&
              currentAthlete.personalBests.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 tabular-nums">
                  <span className="font-semibold text-slate-400">個人最佳紀錄 (PB)：</span>
                  {currentAthlete.personalBests.map((pb) => (
                    <span
                      key={pb.id}
                      className="px-2 py-0.5 rounded bg-white/10 text-white font-semibold"
                    >
                      {pb.event} {pb.mark}
                    </span>
                  ))}
                </div>
              )}
          </div>

          {/* 週一 ～ 週日 明細表 */}
          <div className="divide-y divide-slate-200">
            {DAYS_OF_WEEK.map((dayMeta, dayIdx) => {
              const dayPlan = weeklyPlan.days[dayIdx];
              const dayStat = analytics.dailyBreakdown[dayIdx];
              const isRest = !dayPlan || dayPlan.sessionCount === 0;

              return (
                <div
                  key={dayMeta.key}
                  className={`p-4 sm:p-5 print-break-avoid ${
                    isRest ? 'bg-slate-50/70' : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start gap-3 sm:gap-4">
                    {/* 左側星期與當日小計 */}
                    <div className="md:w-32 shrink-0 flex md:flex-col items-center md:items-start justify-between gap-1">
                      <span
                        className={`px-3 py-1 rounded-xl text-sm font-extrabold ${
                          isRest
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        {dayMeta.label}
                      </span>
                      <div className="text-right md:text-left tabular-nums">
                        <div
                          className={`text-xs font-bold ${
                            isRest ? 'text-slate-500' : 'text-blue-700'
                          }`}
                        >
                          {isRest ? '休息日' : `本日 ${dayPlan.sessionCount} 練`}
                        </div>
                        {!isRest && (
                          <div className="text-[11px] text-slate-500">
                            {dayStat.distKm} km｜{dayStat.loadAu} AU
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 右側各次訓練與各區塊內容 */}
                    <div className="flex-1 min-w-0">
                      {isRest ? (
                        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs sm:text-sm text-slate-700 font-semibold">
                          休息恢復{dayPlan?.restNote ? `：${dayPlan.restNote}` : ''}
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {dayPlan.sessions.map((slot, sIdx) => (
                            <div
                              key={slot.id || sIdx}
                              className="rounded-xl border border-slate-200 bg-slate-50/40 overflow-hidden"
                            >
                              <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                                <span className="text-xs font-extrabold text-slate-800">
                                  {dayPlan.sessionCount > 1
                                    ? `第 ${sIdx + 1} 練 · ${slot.periodLabel}`
                                    : slot.periodLabel}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {slot.blocks.length} 項訓練內容
                                </span>
                              </div>

                              <div className="p-3 space-y-2.5 divide-y divide-slate-200/70">
                                {slot.blocks.map((blk, bIdx) => {
                                  const catLabel = getBlockCategoryLabel(blk);
                                  const catBadge =
                                    CATEGORY_BADGE_MAP[blk.category] ||
                                    'bg-slate-100 text-slate-800 border-slate-300';

                                  if (blk.mode === 'workout') {
                                    const workout = workoutMap.get(blk.workoutId);
                                    if (!workout) {
                                      return (
                                        <div
                                          key={blk.id || bIdx}
                                          className={bIdx > 0 ? 'pt-2.5' : ''}
                                        >
                                          <div className="flex items-center justify-between text-xs text-amber-800 bg-amber-50 border border-dashed border-amber-300 rounded-lg px-3 py-2">
                                            <span className="font-bold">
                                              [{catLabel}] 尚未選取課表
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setPickerTarget({
                                                  dayIndex: dayIdx,
                                                  sessionIndex: sIdx,
                                                  blockIndex: bIdx,
                                                })
                                              }
                                              className="no-print px-2.5 py-1 rounded bg-blue-600 text-white font-bold"
                                            >
                                              選擇課表
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    }

                                    const rx = calculateWorkoutPrescription(
                                      currentAthlete,
                                      workout,
                                      blk.readiness || 'normal'
                                    );
                                    const goalMeta = GOAL_OPTIONS.find(
                                      (g) => g.id === workout.goal
                                    );

                                    return (
                                      <div
                                        key={blk.id || bIdx}
                                        className={`space-y-2 ${bIdx > 0 ? 'pt-2.5' : ''}`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                              className={`text-[11px] font-extrabold px-2 py-0.5 rounded border ${catBadge}`}
                                            >
                                              {catLabel}
                                            </span>
                                            <span
                                              className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                                                GOAL_BADGE_MAP[workout.goal] || ''
                                              }`}
                                            >
                                              {goalMeta?.short}
                                            </span>
                                            <span className="text-sm font-extrabold text-slate-900">
                                              {workout.name}
                                            </span>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-semibold text-slate-500">
                                              {rx.structureInfo.reductionLabel}
                                            </span>
                                            {onOpenWorkoutDetail && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onOpenWorkoutDetail(
                                                    workout.id,
                                                    blk.readiness || 'normal'
                                                  )
                                                }
                                                className="no-print inline-flex items-center gap-0.5 text-xs font-bold text-blue-600 hover:underline"
                                              >
                                                詳情
                                                <ExternalLink className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                                          <span className="font-bold">
                                            結構：{rx.structureInfo.display}
                                          </span>
                                          <span className="inline-flex items-center gap-1 text-slate-600">
                                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                                            {rx.structureInfo.restText}
                                          </span>
                                        </div>

                                        <div className="space-y-1.5">
                                          {rx.segments.map((seg, segIdx) => (
                                            <div
                                              key={segIdx}
                                              className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5 tabular-nums"
                                            >
                                              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                                                <span className="font-bold text-slate-800">
                                                  {seg.label}
                                                  <span className="ml-1 text-blue-700">
                                                    （{seg.formulaText}｜{seg.pctMasText}）
                                                  </span>
                                                </span>
                                                <span className="font-extrabold text-blue-700">
                                                  {seg.repTargetLabel}：{seg.repTarget}
                                                </span>
                                              </div>

                                              {seg.unitType !== 'hill' && (
                                                <div className="grid grid-cols-3 gap-2 text-center">
                                                  <div className="rounded bg-slate-900 text-white py-1 px-2">
                                                    <div className="text-[10px] text-slate-300">
                                                      200m
                                                    </div>
                                                    <div className="text-xs sm:text-sm font-extrabold">
                                                      {seg.t200Text}
                                                    </div>
                                                  </div>
                                                  <div className="rounded bg-blue-600 text-white py-1 px-2">
                                                    <div className="text-[10px] text-blue-100">
                                                      400m
                                                    </div>
                                                    <div className="text-xs sm:text-sm font-extrabold">
                                                      {seg.t400Text}
                                                    </div>
                                                  </div>
                                                  <div className="rounded bg-slate-100 text-slate-800 border border-slate-200 py-1 px-2">
                                                    <div className="text-[10px] text-slate-500">
                                                      每公里
                                                    </div>
                                                    <div className="text-xs sm:text-sm font-bold">
                                                      {seg.kmText}
                                                    </div>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          ))}
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                                          <span>執行要點：{workout.cues}</span>
                                          <span className="shrink-0 text-slate-500">
                                            建議恢復：{rx.recommendedRecovery}
                                          </span>
                                        </div>

                                        {blk.note && (
                                          <div className="px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
                                            注意：{blk.note}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }

                                  // 自訂訓練內容呈現
                                  return (
                                    <div
                                      key={blk.id || bIdx}
                                      className={`space-y-1 ${bIdx > 0 ? 'pt-2.5' : ''}`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            className={`text-[11px] font-extrabold px-2 py-0.5 rounded border ${catBadge}`}
                                          >
                                            {catLabel}
                                          </span>
                                          <span className="font-bold text-slate-800">
                                            {blk.customTitle?.trim() || '未填寫訓練內容'}
                                          </span>
                                        </div>
                                        <div className="text-xs text-slate-500 tabular-nums">
                                          {blk.distanceM > 0 && <span>{blk.distanceM} m</span>}
                                          {blk.distanceM > 0 && blk.durationMin > 0 && (
                                            <span> · </span>
                                          )}
                                          {blk.durationMin > 0 && (
                                            <span>{blk.durationMin} 分鐘</span>
                                          )}
                                        </div>
                                      </div>
                                      {blk.note && (
                                        <div className="px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
                                          注意：{blk.note}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {pickerTarget && (
        <WorkoutPickerModal
          dayLabel={DAYS_OF_WEEK[pickerTarget.dayIndex]?.label || ''}
          periodLabel={
            weeklyPlan.days[pickerTarget.dayIndex]?.sessions[pickerTarget.sessionIndex]
              ?.periodLabel || ''
          }
          workouts={workouts}
          currentWorkoutId={
            weeklyPlan.days[pickerTarget.dayIndex]?.sessions[pickerTarget.sessionIndex]?.blocks[
              pickerTarget.blockIndex
            ]?.workoutId
          }
          onSelect={(workoutId) => {
            handleBlockChange(
              pickerTarget.dayIndex,
              pickerTarget.sessionIndex,
              pickerTarget.blockIndex,
              { workoutId }
            );
            setPickerTarget(null);
          }}
          onCreateCustom={() => {
            setPickerTarget(null);
            onOpenCreateCustomWorkout?.();
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}
