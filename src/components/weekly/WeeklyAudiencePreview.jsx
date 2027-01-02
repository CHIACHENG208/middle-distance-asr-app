import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
} from 'lucide-react';
import { DAYS_OF_WEEK, getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import PaceSummary, { StepTargets } from '../../features/workouts/components/PaceSummary';
import { resolvePlanWorkout } from '../../domain/workouts/planBlocks';
import { needsRepTarget } from '../../engine/core/pbIntensity';
import { computeWeeklyAnalytics } from '../../engine/analyticsEngine';
import {
  copyTextToClipboard,
  formatWeeklyPlanForLine,
} from '../../utils/clipboardFormatter';
import { compute1RmTargetsForAthlete } from '../../utils/weeklySheetsEngine';
import WeeklyCompareTable from './WeeklyCompareTable';
import TracksidePaceSheetModal from '../common/TracksidePaceSheetModal';

export default function WeeklyAudiencePreview({
  draftPlan,
  selectedAthletes = [],
  workouts = [],
  onOpenWorkoutDetail,
  onOpenEditAthlete,
  onGoAnalytics,
  showToast,
}) {
  const [previewMode, setPreviewMode] = useState('tabs'); // 'tabs' | 'compare'
  const [activeAthId, setActiveAthId] = useState(selectedAthletes[0]?.id || '');
  const [copiedKey, setCopiedKey] = useState(null);
  const [tracksideWorkout, setTracksideWorkout] = useState(null);

  useEffect(() => {
    if (selectedAthletes.length > 0 && !selectedAthletes.some((a) => a.id === activeAthId)) {
      setActiveAthId(selectedAthletes[0].id);
    }
  }, [selectedAthletes, activeAthId]);

  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);

  const activeAthlete = useMemo(
    () => selectedAthletes.find((a) => a.id === activeAthId) || selectedAthletes[0] || null,
    [selectedAthletes, activeAthId]
  );

  const scheduledWorkoutBlocks = useMemo(() => {
    const out = [];
    (draftPlan.days || []).forEach((day, dIdx) => {
      if (day.sessionCount === 0) return;
      (day.sessions || []).forEach((slot) => {
        (slot.blocks || []).forEach((blk) => {
          const workout = resolvePlanWorkout(blk, workoutMap);
          if (workout) {
            out.push({
              key: `${day.dayKey}-${slot.id}-${blk.id}`,
              dayLabel: DAYS_OF_WEEK[dIdx]?.label,
              periodLabel: slot.periodLabel,
              workout,
              readiness: blk.readiness || 'normal',
            });
          }
        });
      });
    });
    return out;
  }, [draftPlan, workoutMap]);

  if (selectedAthletes.length === 0) {
    return (
      <section className="field-sheet p-8 text-center space-y-1.5">
        <div className="font-editorial-title text-sm font-bold text-ink">
          每個人的配速與重量
        </div>
        <p className="text-xs text-muted">
          先勾選手，這裡會列出每個人的秒數和重量。
        </p>
      </section>
    );
  }

  const activeAnalytics = activeAthlete
    ? computeWeeklyAnalytics(draftPlan, activeAthlete, workouts)
    : null;

  const handleCopySingle = async () => {
    if (!activeAthlete) return;
    await copyTextToClipboard(formatWeeklyPlanForLine(draftPlan, activeAthlete, workouts));
    setCopiedKey(activeAthlete.id);
    showToast?.(`已複製 ${activeAthlete.name} 週課表 LINE 文字`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyAllSelected = async () => {
    const joined = selectedAthletes
      .map((ath) => formatWeeklyPlanForLine(draftPlan, ath, workouts))
      .join('\n\n====================\n\n');
    await copyTextToClipboard(joined);
    setCopiedKey('all');
    showToast?.(`已一次複製 ${selectedAthletes.length} 位選手週課表文字`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <section className="field-sheet overflow-hidden">
      <div className="no-print px-4 sm:px-5 py-3 bg-paper border-b border-line flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              看每個人的配速與重量（{selectedAthletes.length} 人）
            </h2>
            <p className="text-[0.6875rem] text-muted">
              同一份課表，每個人的秒數和公斤數
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="wk-seg inline-flex rounded-full p-1 font-bold">
            <button
              type="button"
              onClick={() => setPreviewMode('tabs')}
              className={`min-h-9 rounded-full px-3 ${
                previewMode === 'tabs' ? 'wk-seg-on text-ink' : 'text-muted'
              }`}
            >
              單人週表
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('compare')}
              className={`min-h-9 rounded-full px-3 ${
                previewMode === 'compare' ? 'wk-seg-on text-ink' : 'text-muted'
              }`}
            >
              並排對照 ({selectedAthletes.length})
            </button>
          </div>

          <button
            type="button"
            onClick={previewMode === 'compare' ? handleCopyAllSelected : handleCopySingle}
            className="btn-sub inline-flex items-center gap-1 px-3.5 h-11 rounded-xs bg-ink hover:bg-ink/90 text-white font-bold"
          >
            {copiedKey && <Check className="w-3.5 h-3.5 text-split" />}
            {previewMode === 'compare' ? '批次複製 LINE' : '複製個人 LINE'}
          </button>

          {scheduledWorkoutBlocks.length > 0 && (
            <button
              type="button"
              onClick={() => setTracksideWorkout(scheduledWorkoutBlocks[0])}
              className="inline-flex items-center gap-1 px-3 h-11 rounded-xs border border-line bg-surface text-ink font-bold"
              title="產生全組一頁式橫向配速／配重總表"
            >
              場邊配速總表
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-3 h-11 rounded-xs border border-line bg-surface text-ink font-bold"
          >
            列印
          </button>

          {onGoAnalytics && (
            <button
              type="button"
              onClick={onGoAnalytics}
              className="inline-flex items-center gap-1 px-3 h-11 rounded-xs border border-line bg-surface text-ink font-bold"
            >
              訓練分析
            </button>
          )}
        </div>
      </div>

      {previewMode === 'compare' ? (
        <WeeklyCompareTable
          scheduledWorkoutBlocks={scheduledWorkoutBlocks}
          selectedAthletes={selectedAthletes}
          onOpenWorkoutDetail={onOpenWorkoutDetail}
        />
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
            <div className="pick-bar flex flex-wrap gap-1.5">
              {selectedAthletes.map((ath) => (
                <button
                  key={ath.id}
                  type="button"
                  onClick={() => setActiveAthId(ath.id)}
                  aria-pressed={ath.id === activeAthlete?.id} className={`min-h-10 px-3 rounded-xs text-xs font-bold border transition ${
                    ath.id === activeAthlete?.id
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {ath.name}
                  {ath.grade ? ` (${ath.grade})` : ''}
                </button>
              ))}
            </div>

            {activeAthlete && (
              <div className="flex items-center gap-2 text-xs text-muted num-precision">
                <span className="font-mono">
                  預估週量 <strong className="text-ink">{activeAnalytics?.totalDistKm} km</strong> · 負荷{' '}
                  <strong className="text-ink">{activeAnalytics?.totalLoadAu} AU</strong>
                </span>
                {onOpenEditAthlete && (
                  <button
                    type="button"
                    onClick={() => onOpenEditAthlete(activeAthlete)}
                    className="inline-flex items-center gap-1 px-3 min-h-10 rounded-xs border border-line bg-paper font-bold text-ink"
                  >
                    編輯測驗數據
                  </button>
                )}
              </div>
            )}
          </div>

          {activeAthlete && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-x-4 gap-y-3">
              {DAYS_OF_WEEK.map((dMeta, idx) => {
                const day = draftPlan.days[idx];
                const isRest = !day || day.sessionCount === 0;
                return (
                  <div
                    key={dMeta.key}
                    className="space-y-1.5 border-t border-line pt-3 first:border-t-0 first:pt-0 md:first:border-t md:first:pt-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-ink">{dMeta.label}</span>
                      <span className="font-mono text-xs text-muted">
                        {isRest ? '休息' : `${day.sessionCount} 練`}
                      </span>
                    </div>

                    {isRest ? (
                      <div className="text-xs text-muted">
                        {day?.restNote || '休息恢復'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {day.sessions.map((slot) => (
                          <div key={slot.id}>
                            <span className="text-xs font-bold text-muted">
                              {slot.periodLabel}
                            </span>
                            {(slot.blocks || []).map((blk) => {
                              const wk = resolvePlanWorkout(blk, workoutMap);
                              const rx = wk
                                ? calculateWorkoutPrescription(
                                    activeAthlete,
                                    wk,
                                    blk.readiness || 'normal'
                                  )
                                : null;
                              const seg = rx?.primarySegment;
                              const rmTargets = seg
                                ? compute1RmTargetsForAthlete(activeAthlete, seg)
                                : [];

                              return (
                                <div
                                  key={blk.id}
                                  className="space-y-0.5 py-1.5 text-sm xl:text-xs"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-track">
                                      {getBlockCategoryLabel(blk)}
                                    </span>
                                    {blk.mode === 'workout' && wk && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenWorkoutDetail?.(wk.id, blk.readiness || 'normal')
                                        }
                                        className="no-print -my-3 -mr-2 flex h-10 w-10 items-center justify-center text-muted hover:text-track"
                                        aria-label="看完整課表"
                                        title="看完整課表"
                                      >
                                        <ExternalLink className="w-4 h-4" />
                                      </button>
                                    )}
                                  </div>
                                  <div className="font-bold text-ink leading-snug">
                                    {wk ? wk.name : blk.customTitle || '自訂項目'}
                                  </div>
                                  {seg ? (
                                    seg.isNonPaceMode ? (
                                      <div className="font-mono text-xs text-ink space-y-0.5">
                                        <div className="font-bold text-track">
                                          {seg.formulaText}
                                        </div>
                                        {rmTargets.map((t) => (
                                          <div key={t.key}>
                                            {t.label}：{t.targetText}
                                          </div>
                                        ))}
                                      </div>
                                    ) : rx.stepTargets.length > 0 ? (
                                      <StepTargets items={rx.stepTargets} />
                                    ) : seg.sprintView ? (
                                      <PaceSummary seg={seg} />
                                    ) : (
                                      <div className="font-mono text-xs text-muted num-precision">
                                        {needsRepTarget(seg) && (
                                          <strong className="block text-track">
                                            單趟 {seg.unitVal}m {seg.repTarget}
                                          </strong>
                                        )}
                                        200m {seg.t200Text} ·{' '}
                                        <strong className="text-track">
                                          400m {seg.t400Text}
                                        </strong>
                                      </div>
                                    )
                                  ) : (
                                    <div className="font-mono text-xs text-muted">
                                      {blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)}km ` : ''}
                                      {blk.durationMin > 0 ? `${blk.durationMin}min` : ''}
                                    </div>
                                  )}
                                  {blk.content && rx?.segments.flatMap((x) => (x.isNonPaceMode ? x.exercises || [] : [])).map((ex) => (
                                    <div key={ex} className="text-xs text-ink">{ex}</div>
                                  ))}
                                  {blk.note && (
                                    <div className="text-xs text-sand">注意：{blk.note}</div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* P1-4 + BUG-P0-6：場邊一頁式分組配速／配重總表（內建本週多堂課表切換選單） */}
      <TracksidePaceSheetModal
        open={Boolean(tracksideWorkout)}
        workout={tracksideWorkout?.workout}
        scheduledBlocks={scheduledWorkoutBlocks}
        selectedBlockKey={tracksideWorkout?.key || ''}
        onSelectBlock={(blk) => setTracksideWorkout(blk)}
        athletes={selectedAthletes}
        readiness={tracksideWorkout?.readiness || 'normal'}
        onClose={() => setTracksideWorkout(null)}
        showToast={showToast}
      />
    </section>
  );
}
