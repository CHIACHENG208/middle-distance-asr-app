import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Check,
  Clock,
  Copy,
  Edit3,
  Info,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { getWorkoutGroupIds } from '../data/defaultGroups';
import { GOAL_OPTIONS } from '../data/defaultWorkouts';
import { fmtSpeedWithUnit } from '../engine/core/baselineStatus';
import { copyTextToClipboard, formatWorkoutForLine } from '../utils/clipboardFormatter';
import { normalizeWorkoutToV2 } from '../features/workouts/workoutAdapter';
import { useTrackLength } from '../features/workouts/useTrackLength';
import { formatV2WorkoutForLine } from '../features/workouts/workoutFormatter';
import GroupPrescriptionMatrixView from '../features/workouts/components/GroupPrescriptionMatrixView';
import V2BlockCardList from '../features/workouts/components/V2BlockCardList';

export default function WorkoutDetailModal({
  prescription,
  athletes = [],
  readiness = 'normal',
  onClose,
  onEdit,
  onClone,
  onDelete,
  onSwitchToRecovery,
}) {
  const [copied, setCopied] = useState(false);
  const [viewTab, setViewTab] = useState('single'); // 'single' | 'matrix'
  const trackM = useTrackLength();
  const team = !prescription?.athlete?.id; // 從全部課表點進來，沒有指定選手

  if (!prescription) return null;

  const {
    athlete,
    metrics,
    workout,
    segments,
    structureInfo,
    isHighRiskWhenFatigued,
    fatigueWarning,
    recommendedRecovery,
    profileTips,
  } = prescription;

  const goalMeta = GOAL_OPTIONS.find((g) => g.id === workout.goal);

  const handleCopy = async () => {
    const text =
      team || workout.schemaVersion === 2
        ? formatV2WorkoutForLine(normalizeWorkoutToV2(workout), athlete, {
            fatigued: readiness === 'fatigued', trackM,
          })
        : formatWorkoutForLine(prescription);
    await copyTextToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl h-[100dvh] sm:h-auto sm:max-h-[92dvh] flex flex-col field-sheet overflow-hidden">
        <div className="track-lane-bar shrink-0" />
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 safe-top sm:pt-4 pb-3.5 border-b border-white/15 bg-ink text-white shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1 font-mono text-[0.6875rem]">
              <span className="font-bold px-2 py-0.5 rounded-xs bg-track text-white">
                #{workout.code} {goalMeta?.short}
              </span>
              {workout.phases.map((p) => (
                <span key={p} className="font-semibold px-2 py-0.5 rounded-xs bg-white/15 text-white/90">
                  {p}
                </span>
              ))}
              {workout.isExtended && (
                <span className="font-bold px-2 py-0.5 rounded-xs bg-split/25 text-split">
                  進階課表
                </span>
              )}
            </div>
            <h2 className="font-editorial-title text-lg sm:text-xl font-bold leading-snug">
              {workout.name}
            </h2>
            {!team && (
            <p className="font-mono text-xs text-white/70 mt-0.5 num-precision">
              套用選手：{athlete.name}（{metrics.effectiveLabel}｜MAS {fmtSpeedWithUnit(metrics.mas, metrics.pendingLabel)}｜MSS {fmtSpeedWithUnit(metrics.mss, metrics.pendingLabel)}）
            </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] p-2 rounded-xs text-white/75 hover:bg-white/10 hover:text-white shrink-0 flex items-center justify-center"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-surface">
          <div className="inline-flex rounded-xs border border-line bg-paper p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewTab('single')}
              className={`px-3 py-1 rounded-xs ${viewTab === 'single' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
            >
              {team ? '內容' : '個人配速與重量'}
            </button>
            <button
              type="button"
              onClick={() => setViewTab('matrix')}
              className={`px-3 py-1 rounded-xs ${viewTab === 'matrix' ? 'bg-track text-white' : 'text-muted hover:text-ink'}`}
            >
              每個人的配速與重量
            </button>
          </div>

          {viewTab === 'matrix' ? (
            <GroupPrescriptionMatrixView
              workout={workout}
              athletes={athletes}
              defaultGroupId={team ? getWorkoutGroupIds(workout)[0] : athlete.groupId}
            />
          ) : (
            <>
              {workout.schemaVersion === 2 && (
                <V2BlockCardList workout={workout} athlete={athlete} readiness={readiness} />
              )}
          {/* 負荷警示橫幅 */}
          {fatigueWarning && (
            <div
              className={`p-3.5 rounded-xs border-l-4 border text-xs sm:text-sm space-y-2 ${
                isHighRiskWhenFatigued
                  ? 'bg-track-tint border-l-track border-track/35 text-ink'
                  : 'bg-sand-tint border-l-sand border-sand/40 text-ink'
              }`}
            >
              <div className="flex items-start gap-2 font-semibold">
                {isHighRiskWhenFatigued ? (
                  <ShieldAlert className="w-5 h-5 text-track shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-sand shrink-0 mt-0.5" />
                )}
                <span className="whitespace-pre-line">{fatigueWarning}</span>
              </div>
              {isHighRiskWhenFatigued && onSwitchToRecovery && (
                <button
                  type="button"
                  onClick={onSwitchToRecovery}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark"
                >
                  <BatteryCharging className="w-4 h-4" />
                  切換為恢復課表（恢復跑 + 6×100m 漸速跑）
                </button>
              )}
            </div>
          )}

          {/* 課表結構與組間休息 */}
          <div className="p-4 rounded-xs bg-paper border border-line space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-muted uppercase tracking-wider">訓練結構</span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-xs border ${
                  structureInfo.isAdjusted
                    ? 'bg-sand-tint text-sand border-sand/40'
                    : 'bg-track-tint text-track border-track/35'
                }`}
              >
                {structureInfo.reductionLabel}
              </span>
            </div>
            <div className="text-base sm:text-lg font-bold text-ink">{structureInfo.display}</div>
            <div className="flex items-center gap-1.5 text-sm text-ink">
              <Clock className="w-4 h-4 text-track shrink-0" />
              <span>組間休息：{structureInfo.restText}</span>
            </div>
            {workout.lactateRef && (
              <div className="text-xs text-muted pt-0.5">
                {workout.sourceRef?.url ? <a href={workout.sourceRef.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{workout.lactateRef}</a> : workout.sourceRef ? workout.lactateRef : <>強度指標參考：{workout.lactateRef}</>}
              </div>
            )}
          </div>

          {/* 自動配速區 */}
          <div className="space-y-3">
            {segments.map((seg, idx) => (
              <div
                key={idx}
                className="rounded-xs border border-line border-t-2 border-t-ink bg-surface overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-paper border-b border-line flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">{seg.label}</span>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
                    <span className="px-2 py-0.5 rounded-xs bg-track text-white">{seg.formulaText}</span>
                    {!(team && seg.isPendingBaseline) && seg.pctMasText && (
                    <span className="px-2 py-0.5 rounded-xs bg-surface border border-line text-ink">
                      {seg.pctMasText}
                    </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3 empty:hidden">
                  {!(team && seg.isPendingBaseline) && (
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-line">
                    <span className="text-xs font-semibold text-muted">{seg.repTargetLabel}</span>
                    <span className="font-scoreboard text-2xl sm:text-3xl font-extrabold text-track num-precision">
                      {seg.repTarget}
                    </span>
                  </div>
                  )}

                  {!team && seg.sprintView && (
                    <div className="p-2.5 rounded-xs bg-track text-white text-center num-precision">
                      <div className="font-mono text-[0.6875rem] font-medium text-white/85">{seg.effortOnly ? '停課線' : '目標速度'}</div>
                      <div className="font-scoreboard text-xl sm:text-2xl font-extrabold mt-0.5 leading-tight">{seg.speedMsText}</div>
                    </div>
                  )}

                  {!team && !seg.isNonPaceMode && !seg.sprintView && seg.unitType !== 'hill' && (
                    <div className="grid grid-cols-3 gap-2.5 text-center num-precision">
                      <div className="p-2.5 rounded-xs bg-ink text-white">
                        <div className="font-mono text-[0.6875rem] font-medium text-white/70">每 200m 秒數</div>
                        <div className="font-scoreboard text-xl sm:text-2xl font-bold mt-0.5 leading-tight text-split">
                          {seg.t200Text}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xs bg-track text-white">
                        <div className="font-mono text-[0.6875rem] font-medium text-white/85">每 400m 秒數</div>
                        <div className="font-scoreboard text-xl sm:text-2xl font-extrabold mt-0.5 leading-tight">
                          {seg.t400Text}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xs bg-paper text-ink border border-line">
                        <div className="font-mono text-[0.6875rem] font-medium text-muted">每公里配速</div>
                        <div className="font-scoreboard text-lg sm:text-xl font-bold mt-0.5 leading-tight">
                          {seg.kmText}
                        </div>
                      </div>
                    </div>
                  )}

                  {Array.isArray(seg.exercises) && seg.exercises.length > 0 && (
                    <div className="rounded-xs bg-paper border border-line p-3 space-y-1.5">
                      <div className="text-xs font-bold text-ink">動作執行清單</div>
                      <ul className="space-y-1 text-xs sm:text-sm text-ink">
                        {seg.exercises.map((ex, eIdx) => (
                          <li key={eIdx} className="flex items-start gap-2">
                            <span className="text-track font-bold">•</span>
                            <span>{ex}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!team && !seg.isNonPaceMode && seg.isPendingBaseline && (
                    <div className="font-mono text-[0.6875rem] text-muted pt-1">{seg.pendingReason}</div>
                  )}
                  {!seg.isNonPaceMode && !seg.isPendingBaseline && (
                    <div className="flex flex-wrap items-center justify-between font-mono text-[0.6875rem] text-muted pt-1 num-precision">
                      <span>目標速度：{seg.vLo.toFixed(2)}–{seg.vHi.toFixed(2)} m/s</span>
                      <span>
                        相對負荷：{seg.pctAsrText}
                        {seg.pctMssLo !== null && seg.pctMssHi !== null
                          ? `｜${seg.pctMssLo}–${seg.pctMssHi}% MSS`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 練什麼、怎麼做、注意事項與恢復時間 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {workout.benefits && (
            <div className="p-3.5 rounded-xs bg-turf-tint/60 border border-turf/30">
              <div className="text-xs font-bold text-turf mb-1">練什麼</div>
              <p className="text-ink leading-relaxed text-xs sm:text-sm">{workout.benefits}</p>
            </div>
            )}
            <div className="p-3.5 rounded-xs bg-sand-tint/70 border border-sand/35">
              <div className="text-xs font-bold text-sand mb-1">
                建議恢復時間{team ? '' : `（${metrics.effectiveLabel}）`}
              </div>
              <p className="text-ink font-bold text-base">{recommendedRecovery}</p>
              <p className="text-[0.6875rem] text-muted mt-1">
                耐力型：{workout.recoveryHours.endurance}｜速度型：{workout.recoveryHours.speed}
              </p>
            </div>
            {workout.cues && (
            <div className="p-3.5 rounded-xs bg-paper border border-line">
              <div className="text-xs font-bold text-ink mb-1">怎麼做</div>
              <p className="text-muted leading-relaxed text-xs sm:text-sm">{workout.cues}</p>
            </div>
            )}
            {workout.mistakes && (
            <div className="p-3.5 rounded-xs bg-track-tint/60 border border-track/30">
              <div className="text-xs font-bold text-track mb-1">注意事項</div>
              <p className="text-ink leading-relaxed text-xs sm:text-sm">{workout.mistakes}</p>
            </div>
            )}
          </div>

          {!team && profileTips.length > 0 && (
            <div className="p-3.5 rounded-xs bg-paper border-l-4 border-l-ink border border-line space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Info className="w-4 h-4 text-track" />
                選手類型
              </div>
              {profileTips.map((tip, i) => (
                <p key={i} className="text-xs text-muted leading-relaxed">
                  ・{tip}
                </p>
              ))}
            </div>
          )}
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 pt-3.5 safe-bottom sm:pb-3.5 bg-paper border-t border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(workout)}
              className="inline-flex items-center gap-1 px-3 h-10 rounded-xs border border-line bg-surface text-xs sm:text-sm font-bold text-ink hover:bg-subtle"
            >
              <Edit3 className="w-4 h-4" />
              編輯
            </button>
            {onClone && (
              <button
                type="button"
                onClick={() => onClone(workout)}
                className="inline-flex items-center gap-1 px-3 h-10 rounded-xs border border-line bg-surface text-xs sm:text-sm font-bold text-ink hover:bg-subtle"
              >
                <Copy className="w-4 h-4" />
                複製成新課表
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(workout.id)}
              className="inline-flex items-center gap-1 px-3 h-10 rounded-xs border border-track/40 bg-track-tint text-xs sm:text-sm font-bold text-track hover:bg-track hover:text-white transition"
            >
              <Trash2 className="w-4 h-4" />
              刪除
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 h-10 rounded-xs text-sm font-bold transition ${
              copied
                ? 'bg-turf text-white'
                : 'bg-ink text-white hover:bg-ink/90'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? '已複製課表文字' : '複製課表文字'}
          </button>
        </div>
      </div>
    </div>
  );
}
