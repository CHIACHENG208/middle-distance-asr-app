import React, { useMemo, useState } from 'react';
import { AlertTriangle, Copy, Send, Sliders } from 'lucide-react';
import { PHASE_OPTIONS } from '../../data/defaultWorkouts';
import {
  DAYS_OF_WEEK,
  analyzeWeeklyPlan,
  makeTrainingBlock,
} from '../../data/defaultWeeklyPlan';
import WorkoutPickerModal from '../WorkoutPickerModal';
import WeeklyDaySessionCard from './WeeklyDaySessionCard';

const QUICK_TEMPLATES = [
  { id: 'clean_empty', label: '從空白排' },
  { id: 'gpp_pyramidal', label: 'GPP 有氧範本' },
  { id: 'spp_standard', label: 'SPP 專項範本' },
  { id: 'comp_taper', label: 'Comp 賽前範本' },
  { id: 'jumps_spp', label: '跳部 / 重訓範本' },
];

export default function WeeklyDayEditor({
  draftPlan,
  onChangeDraftPlan,
  selectedAthletes = [],
  workouts = [],
  prevWeekSheet = null,
  hasUnsavedChanges = false,
  conflictCount = 0,
  onApplyTemplate,
  onCopyPreviousWeek,
  onPublish,
  onOpenCreateCustomWorkout,
}) {
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [showAllDays, setShowAllDays] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null);

  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const planStats = useMemo(() => analyzeWeeklyPlan(draftPlan, workouts), [draftPlan, workouts]);

  const updatePlan = (patch) => onChangeDraftPlan({ ...draftPlan, ...patch });

  const mutateDay = (dayIndex, fn) => {
    updatePlan({ days: draftPlan.days.map((d, i) => (i === dayIndex ? fn(d) : d)) });
  };

  const handleBlockChange = (dayIndex, sessionIndex, blockIndex, patch) => {
    mutateDay(dayIndex, (d) => ({
      ...d,
      sessions: d.sessions.map((s, si) =>
        si !== sessionIndex
          ? s
          : { ...s, blocks: s.blocks.map((b, bi) => (bi === blockIndex ? { ...b, ...patch } : b)) }
      ),
    }));
  };

  const handleAddBlock = (dayIndex, sessionIndex, category = 'aux') => {
    const newBlock = makeTrainingBlock(
      category === 'main'
        ? { category: 'main', mode: 'workout', workoutId: null }
        : {
            category,
            mode: 'custom',
            customTitle:
              category === 'warmup'
                ? '動態熱身 + 馬克操 + 漸速跑'
                : category === 'strength'
                  ? '肌力／核心穩定補強'
                  : '',
            distanceM: category === 'warmup' ? 2000 : 0,
            durationMin: 18,
            intensityType: category === 'strength' ? 'strength' : 'low',
          }
    );
    mutateDay(dayIndex, (d) => ({
      ...d,
      sessions: d.sessions.map((s, si) =>
        si === sessionIndex ? { ...s, blocks: [...s.blocks, newBlock] } : s
      ),
    }));
  };

  const handleRemoveBlock = (dayIndex, sessionIndex, blockIndex) => {
    mutateDay(dayIndex, (d) => ({
      ...d,
      sessions: d.sessions.map((s, si) =>
        si === sessionIndex && s.blocks.length > 1
          ? { ...s, blocks: s.blocks.filter((_, bi) => bi !== blockIndex) }
          : s
      ),
    }));
  };

  const visibleDayIndices = showAllDays ? [0, 1, 2, 3, 4, 5, 6] : [activeDayIdx];

  return (
    <section className="no-print field-sheet overflow-hidden">
      <div className="px-4 sm:px-5 py-3 bg-paper border-b border-line flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-xs bg-track text-white font-mono text-xs font-extrabold">
            2
          </span>
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              為已勾選對象編排 7 天課表
              {selectedAthletes.length > 0 && (
                <span className="ml-2 font-sans text-xs font-bold text-track">
                  （{selectedAthletes.map((a) => a.name).join('、')}）
                </span>
              )}
            </h2>
            <p className="text-[0.6875rem] text-muted">
              支援從空白排、套用週期／跳部範本，或一鍵複製這批選手上週課表微調
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAllDays((v) => !v)}
          className="px-2.5 h-8 rounded-xs border border-line bg-surface hover:bg-subtle text-xs font-bold text-ink"
        >
          {showAllDays ? '切換為單日分頁檢視' : '展開全部 7 天同時編輯'}
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4 bg-surface">
        {/* 課表標題、週期與 3 種起手式 */}
        <div className="space-y-3 pb-4 border-b border-line">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
            <div className="md:col-span-5">
              <label className="block font-bold text-muted mb-1">本份週課表名稱</label>
              <input
                type="text"
                value={draftPlan.title || ''}
                onChange={(e) => updatePlan({ title: e.target.value })}
                placeholder="例如：中長跑男A組・專項強化週 或 跳部爆發重訓週"
                className="w-full h-9 px-3 rounded-xs border border-line bg-paper font-bold text-ink outline-none focus:border-track focus:bg-surface"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-bold text-muted mb-1">訓練週期</label>
              <select
                value={draftPlan.targetPhase || 'SPP'}
                onChange={(e) => updatePlan({ targetPhase: e.target.value })}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                {PHASE_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block font-bold text-muted mb-1">本週訓練重點備註</label>
              <input
                type="text"
                value={draftPlan.phaseNote || ''}
                onChange={(e) => updatePlan({ phaseNote: e.target.value })}
                placeholder="例如：主課間隔 48 小時，週三雨備改室內核心"
                className="w-full h-9 px-3 rounded-xs border border-line bg-paper text-ink outline-none focus:border-track focus:bg-surface"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-muted mr-1">
              <Sliders className="w-3.5 h-3.5 text-track" />
              快速起手：
            </span>
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl.id, tpl.label)}
                className="px-2.5 py-1 rounded-xs border border-line bg-paper hover:bg-track-tint hover:border-track/40 hover:text-track font-bold text-ink transition"
              >
                {tpl.label}
              </button>
            ))}
            <button
              type="button"
              disabled={!prevWeekSheet}
              onClick={() => prevWeekSheet && onCopyPreviousWeek(prevWeekSheet)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs border border-sand/40 bg-sand-tint hover:bg-sand-tint/80 text-sand font-bold disabled:opacity-40"
            >
              <Copy className="w-3 h-3" />
              {prevWeekSheet ? `複製上週《${prevWeekSheet.title}》` : '無上週課表可複製'}
            </button>
          </div>
        </div>

        {planStats.warnings.length > 0 && (
          <div className="p-3 rounded-xs bg-sand-tint border-l-4 border-l-sand border border-sand/40 text-xs text-sand space-y-1">
            {planStats.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-sand shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {!showAllDays && (
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS_OF_WEEK.map((d, idx) => {
              const dayPlan = draftPlan.days[idx];
              const active = idx === activeDayIdx;
              const isRest = !dayPlan || dayPlan.sessionCount === 0;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setActiveDayIdx(idx)}
                  className={`py-2 px-1 rounded-xs border text-center transition ${
                    active
                      ? 'bg-ink text-white border-ink'
                      : isRest
                        ? 'bg-paper text-muted border-line hover:bg-subtle'
                        : 'bg-track-tint/70 text-ink border-track/35 hover:bg-track-tint'
                  }`}
                >
                  <div className="text-xs font-bold">{d.label}</div>
                  <div className={`font-mono text-[0.625rem] font-bold mt-0.5 ${active ? 'text-split' : 'text-muted'}`}>
                    {isRest ? '休息' : `${dayPlan.sessionCount} 練`}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* 每日訓練區塊 */}
        <div className="space-y-3">
          {visibleDayIndices.map((dayIndex) => (
            <WeeklyDaySessionCard
              key={DAYS_OF_WEEK[dayIndex].key}
              dayIndex={dayIndex}
              dayMeta={DAYS_OF_WEEK[dayIndex]}
              dayPlan={draftPlan.days[dayIndex]}
              workoutMap={workoutMap}
              selectedAthletes={selectedAthletes}
              onMutateDay={mutateDay}
              onAddBlock={handleAddBlock}
              onBlockChange={handleBlockChange}
              onRemoveBlock={handleRemoveBlock}
              onOpenPicker={setPickerTarget}
            />
          ))}
        </div>

        {/* 步驟 4 發布列 */}
        <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-muted space-y-0.5">
            <div className="font-bold text-ink">
              步驟 4 發布確認：目標共{' '}
              <strong className="text-track">{selectedAthletes.length}</strong> 位選手 · 訓練{' '}
              {planStats.trainingDays} 天（{planStats.totalSessions} 場）
            </div>
            {conflictCount > 0 ? (
              <div className="text-sand font-bold">
                注意：所選名單中有 {conflictCount} 位選手本週已歸屬他份課表，按下發布將跳出覆蓋確認提醒。
              </div>
            ) : hasUnsavedChanges ? (
              <div className="text-track font-semibold">尚有未發布的編輯變更，請按右側發布儲存。</div>
            ) : (
              <div className="text-turf font-semibold">所有對象與課表內容已準備就緒。</div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedAthletes.length === 0}
            onClick={onPublish}
            className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xs bg-track hover:bg-track-dark disabled:opacity-40 text-white text-xs sm:text-sm font-bold"
          >
            <Send className="w-4 h-4" />
            發布週課表給已勾選 {selectedAthletes.length} 位選手
          </button>
        </div>
      </div>

      {pickerTarget && (
        <WorkoutPickerModal
          dayLabel={DAYS_OF_WEEK[pickerTarget.dayIndex]?.label}
          periodLabel={
            draftPlan.days[pickerTarget.dayIndex]?.sessions[pickerTarget.sessionIndex]?.periodLabel
          }
          workouts={workouts}
          currentWorkoutId={
            draftPlan.days[pickerTarget.dayIndex]?.sessions[pickerTarget.sessionIndex]?.blocks[
              pickerTarget.blockIndex
            ]?.workoutId
          }
          onSelect={(workoutId) => {
            handleBlockChange(
              pickerTarget.dayIndex,
              pickerTarget.sessionIndex,
              pickerTarget.blockIndex,
              { mode: 'workout', workoutId }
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
    </section>
  );
}
