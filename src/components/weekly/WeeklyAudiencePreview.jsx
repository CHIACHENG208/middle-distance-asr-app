import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Columns2,
  Copy,
  Edit3,
  ExternalLink,
  Printer,
  UserCheck,
} from 'lucide-react';
import { DAYS_OF_WEEK, getBlockCategoryLabel } from '../../data/defaultWeeklyPlan';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import PaceSummary, { StepTargets } from '../../features/workouts/components/PaceSummary';
import { resolvePlanWorkout } from '../../features/workouts/planBlocks';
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
      <section className="field-sheet border-dashed p-8 text-center space-y-1.5">
        <div className="font-editorial-title text-sm font-bold text-ink">
          步驟 3 個人配速／1RM 配重預覽
        </div>
        <p className="text-xs text-muted">
          請先於步驟 1 勾選至少 1 位排課對象，此處將即時呈現該批選手的 200m / 400m 秒數或 1RM 目標公斤數對照。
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
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-xs bg-track text-white font-mono text-xs font-extrabold">
            3
          </span>
          <div>
            <h2 className="font-editorial-title text-sm font-bold text-ink">
              即時對照所選選手群（{selectedAthletes.length} 人）配速與配重
            </h2>
            <p className="text-[0.6875rem] text-muted">
              僅列出本次勾選對象，快速確認同一課表換算到各人身上的秒數與 1RM 公斤數
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="inline-flex rounded-xs bg-surface border border-line p-0.5 font-bold">
            <button
              type="button"
              onClick={() => setPreviewMode('tabs')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs ${
                previewMode === 'tabs' ? 'bg-ink text-white' : 'text-muted'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              單人週表
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('compare')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xs ${
                previewMode === 'compare' ? 'bg-track text-white' : 'text-muted'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              並排對照 ({selectedAthletes.length})
            </button>
          </div>

          <button
            type="button"
            onClick={previewMode === 'compare' ? handleCopyAllSelected : handleCopySingle}
            className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-ink hover:bg-ink/90 text-white font-bold"
          >
            {copiedKey ? (
              <Check className="w-3.5 h-3.5 text-split" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {previewMode === 'compare' ? '批次複製 LINE' : '複製個人 LINE'}
          </button>

          {scheduledWorkoutBlocks.length > 0 && (
            <button
              type="button"
              onClick={() => setTracksideWorkout(scheduledWorkoutBlocks[0])}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-turf/40 bg-turf-tint hover:bg-turf-tint/80 text-turf font-bold"
              title="產生全組一頁式橫向配速／配重總表"
            >
              <Printer className="w-3.5 h-3.5" />
              場邊配速總表
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-line bg-surface hover:bg-subtle text-ink font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            列印
          </button>

          {onGoAnalytics && (
            <button
              type="button"
              onClick={onGoAnalytics}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xs border border-track/40 bg-track-tint hover:bg-track-tint/80 text-track font-bold"
            >
              <BarChart3 className="w-3.5 h-3.5" />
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
        <div className="p-4 sm:p-5 space-y-4 bg-surface">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
            <div className="flex flex-wrap gap-1.5">
              {selectedAthletes.map((ath) => (
                <button
                  key={ath.id}
                  type="button"
                  onClick={() => setActiveAthId(ath.id)}
                  className={`px-3 py-1.5 rounded-xs text-xs font-bold border transition ${
                    ath.id === activeAthlete?.id
                      ? 'bg-track text-white border-track'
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
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-line bg-paper hover:bg-subtle font-bold text-ink"
                  >
                    <Edit3 className="w-3 h-3" />
                    編輯基準
                  </button>
                )}
              </div>
            )}
          </div>

          {activeAthlete && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-2.5">
              {DAYS_OF_WEEK.map((dMeta, idx) => {
                const day = draftPlan.days[idx];
                const isRest = !day || day.sessionCount === 0;
                return (
                  <div
                    key={dMeta.key}
                    className={`rounded-xs border p-3 space-y-2 ${
                      isRest ? 'bg-paper border-line' : 'bg-surface border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-line pb-1.5">
                      <span className="text-xs font-bold text-ink">{dMeta.label}</span>
                      <span className="font-mono text-[0.625rem] font-bold text-muted">
                        {isRest ? '休息' : `${day.sessionCount} 練`}
                      </span>
                    </div>

                    {isRest ? (
                      <div className="text-[0.6875rem] text-muted py-2">
                        {day?.restNote || '休息恢復'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {day.sessions.map((slot) => (
                          <div key={slot.id} className="space-y-1.5">
                            <span className="inline-block px-1.5 py-0.5 rounded-xs bg-ink text-white text-[0.625rem] font-bold">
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
                                  className="p-2 rounded-xs bg-paper border border-line text-[0.6875rem] space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-bold text-track">
                                      {getBlockCategoryLabel(blk)}
                                    </span>
                                    {blk.mode === 'workout' && wk && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenWorkoutDetail?.(wk.id, blk.readiness || 'normal')
                                        }
                                        className="no-print text-muted hover:text-track"
                                        title="檢視完整課表"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                  <div className="font-bold text-ink leading-snug">
                                    {wk ? wk.name : blk.customTitle || '自訂項目'}
                                  </div>
                                  {seg ? (
                                    seg.isNonPaceMode ? (
                                      <div className="font-mono text-[0.625rem] text-ink space-y-0.5">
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
                                      <div className="font-mono text-[0.625rem] text-muted num-precision">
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
                                    <div className="font-mono text-[0.625rem] text-muted">
                                      {blk.distanceM > 0 ? `${(blk.distanceM / 1000).toFixed(1)}km ` : ''}
                                      {blk.durationMin > 0 ? `${blk.durationMin}min` : ''}
                                    </div>
                                  )}
                                  {blk.content && rx?.segments.flatMap((x) => (x.isNonPaceMode ? x.exercises || [] : [])).map((ex) => (
                                    <div key={ex} className="text-[0.625rem] text-ink">{ex}</div>
                                  ))}
                                  {blk.note && (
                                    <div className="text-[0.625rem] text-sand">注意：{blk.note}</div>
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
