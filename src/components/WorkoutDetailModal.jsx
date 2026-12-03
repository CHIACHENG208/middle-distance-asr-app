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
import { GOAL_OPTIONS } from '../data/defaultWorkouts';
import { copyTextToClipboard, formatWorkoutForLine } from '../utils/clipboardFormatter';

export default function WorkoutDetailModal({
  prescription,
  onClose,
  onEdit,
  onDelete,
  onSwitchToRecovery,
}) {
  const [copied, setCopied] = useState(false);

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
    const text = formatWorkoutForLine(prescription);
    await copyTextToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[94vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-900 text-white">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-500/25 text-blue-200">
                #{workout.code} {goalMeta?.short}
              </span>
              {workout.phases.map((p) => (
                <span key={p} className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/10 text-slate-200">
                  {p}
                </span>
              ))}
              {workout.isExtended && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-500/30 text-violet-200">
                  延伸課表
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold leading-snug">{workout.name}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              套用選手：{athlete.name}（{metrics.effectiveLabel}｜MAS {metrics.mas.toFixed(2)} m/s｜MSS {metrics.mss.toFixed(2)} m/s）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 負荷警示橫幅 */}
          {fatigueWarning && (
            <div
              className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-2 ${
                isHighRiskWhenFatigued
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2 font-semibold">
                {isHighRiskWhenFatigued ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>{fatigueWarning}</span>
              </div>
              {isHighRiskWhenFatigued && onSwitchToRecovery && (
                <button
                  type="button"
                  onClick={onSwitchToRecovery}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                >
                  <BatteryCharging className="w-4 h-4" />
                  切換為恢復課表（恢復跑 + 6×100m 漸速跑）
                </button>
              )}
            </div>
          )}

          {/* 課表結構與組間休息 */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">訓練結構</span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  structureInfo.isAdjusted
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                {structureInfo.reductionLabel}
              </span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900">{structureInfo.display}</div>
            <div className="flex items-center gap-1.5 text-sm text-slate-700">
              <Clock className="w-4 h-4 text-blue-600 shrink-0" />
              <span>組間休息：{structureInfo.restText}</span>
            </div>
            {workout.lactateRef && (
              <div className="text-xs text-slate-500 pt-0.5">強度指標參考：{workout.lactateRef}</div>
            )}
          </div>

          {/* 自動配速區 */}
          <div className="space-y-3">
            {segments.map((seg, idx) => (
              <div
                key={idx}
                className="rounded-2xl border-2 border-slate-900/10 bg-white overflow-hidden shadow-sm"
              >
                <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{seg.label}</span>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span className="px-2 py-0.5 rounded bg-blue-600 text-white">{seg.formulaText}</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700">
                      {seg.pctMasText}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-500">{seg.repTargetLabel}</span>
                    <span className="text-xl sm:text-2xl font-extrabold text-blue-700 tabular-nums">
                      {seg.repTarget}
                    </span>
                  </div>

                  {!seg.isNonPaceMode && seg.unitType !== 'hill' && (
                    <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                      <div className="p-2.5 rounded-xl bg-slate-900 text-white">
                        <div className="text-[11px] font-medium text-slate-300">每 200m 秒數</div>
                        <div className="text-base sm:text-lg font-extrabold mt-0.5 leading-tight">
                          {seg.t200Text}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-blue-600 text-white">
                        <div className="text-[11px] font-medium text-blue-100">每 400m 秒數</div>
                        <div className="text-base sm:text-lg font-extrabold mt-0.5 leading-tight">
                          {seg.t400Text}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-100 text-slate-900 border border-slate-200">
                        <div className="text-[11px] font-medium text-slate-500">每公里配速</div>
                        <div className="text-sm sm:text-base font-extrabold mt-0.5 leading-tight">
                          {seg.kmText}
                        </div>
                      </div>
                    </div>
                  )}

                  {Array.isArray(seg.exercises) && seg.exercises.length > 0 && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                      <div className="text-xs font-extrabold text-slate-700">動作執行清單</div>
                      <ul className="space-y-1 text-xs sm:text-sm text-slate-800">
                        {seg.exercises.map((ex, eIdx) => (
                          <li key={eIdx} className="flex items-start gap-2">
                            <span className="text-blue-600 font-bold">•</span>
                            <span>{ex}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!seg.isNonPaceMode && (
                    <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-1 tabular-nums">
                      <span>目標速度：{seg.vLo.toFixed(2)}–{seg.vHi.toFixed(2)} m/s</span>
                      <span>相對負荷：{seg.pctAsrText}｜{seg.pctMssLo}–{seg.pctMssHi}% MSS</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 訓練效益、執行要點、注意事項與恢復時間 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-xs font-bold text-emerald-800 mb-1">訓練效益</div>
              <p className="text-slate-700 leading-relaxed text-xs sm:text-sm">{workout.benefits}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200">
              <div className="text-xs font-bold text-blue-800 mb-1">
                建議恢復時間（{metrics.effectiveLabel}）
              </div>
              <p className="text-slate-900 font-bold text-base">{recommendedRecovery}</p>
              <p className="text-[11px] text-slate-600 mt-1">
                耐力型：{workout.recoveryHours.endurance}｜速度型：{workout.recoveryHours.speed}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-bold text-slate-800 mb-1">執行要點</div>
              <p className="text-slate-700 leading-relaxed text-xs sm:text-sm">{workout.cues}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200">
              <div className="text-xs font-bold text-rose-800 mb-1">注意事項</div>
              <p className="text-slate-700 leading-relaxed text-xs sm:text-sm">{workout.mistakes}</p>
            </div>
          </div>

          {profileTips.length > 0 && (
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                <Info className="w-4 h-4" />
                選手輪廓評估
              </div>
              {profileTips.map((tip, i) => (
                <p key={i} className="text-xs text-indigo-900/90 leading-relaxed">
                  ・{tip}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(workout)}
              className="inline-flex items-center gap-1 px-3 h-11 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="w-4 h-4" />
              編輯
            </button>
            <button
              type="button"
              onClick={() => onDelete(workout.id)}
              className="inline-flex items-center gap-1 px-3 h-11 rounded-xl border border-rose-200 text-xs sm:text-sm font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-4 h-4" />
              刪除
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 h-12 rounded-xl text-sm font-bold transition shadow-sm ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800'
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
