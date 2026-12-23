import React, { useMemo } from 'react';
import { Copy, Printer, X } from 'lucide-react';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { DEFAULT_TRACK_M, lapPlan } from '../../engine/core/trackLaps';
import { useTrackLength } from '../../features/workouts/useTrackLength';
import { StepTargets } from '../../features/workouts/components/PaceSummary';
import { summarizeAthleteTechMarks } from '../../features/workouts/workoutFormatter';

/**
 * 產生場邊多人對照配速／配重總表純資料列（供列印表與 LINE 群發共用）
 */
export function buildTracksidePaceRows(athletes = [], workout, readiness = 'normal', trackM = DEFAULT_TRACK_M) {
  if (!workout || !Array.isArray(athletes)) return [];
  return athletes.map((ath) => {
    const rx = calculateWorkoutPrescription(ath, workout, readiness);
    const seg = rx.primarySegment;
    const paced = seg && !seg.isNonPaceMode && !seg.isPendingBaseline && seg.unitType !== 'hill';
    const laps = paced
      ? lapPlan({ vLo: seg.vLo, vHi: seg.vHi, trackM, distanceM: seg.unitType === 'time' ? 0 : Number(seg.unitVal) || 0, durationSec: seg.unitType === 'time' ? Number(seg.unitVal) || 0 : 0 })
      : null;
    const structureText =
      rx.structureInfo?.display || workout.structure?.standardText || '--';
    const restText =
      rx.structureInfo?.restText ||
      workout.structure?.restText ||
      rx.recommendedRecovery ||
      workout.recovery ||
      '--';
    return {
      id: ath.id,
      classSeat: ath.classSeat || '',
      name: ath.name,
      grade: ath.grade || '',
      groupId: ath.groupId || 'distance',
      structure: structureText,
      isNonPace: Boolean(seg?.isNonPaceMode),
      lap: laps?.lapText || '',
      crossings: (laps?.crossings || []).map((c) => `${c.atM} ${c.text}`).join('　'),
      t200: seg?.t200Text || '--',
      t400: seg?.t400Text || '--',
      kmPace: seg?.kmText || '--',
      repTarget: seg?.repTarget || '--',
      steps: seg?.isNonPaceMode ? [] : rx.stepTargets,
      sprintView: Boolean(seg?.sprintView),
      speedMs: seg?.speedMsText || '',
      techMarks: summarizeAthleteTechMarks(ath),
      recovery: restText,
    };
  });
}

export function formatTracksideSheetForLine(workout, rows = [], trackM = DEFAULT_TRACK_M) {
  if (!workout) return '';
  const recoverySummary =
    rows[0]?.recovery || workout.structure?.restText || workout.recovery || '--';
  const lines = [
    `【明德田徑・場邊分組配速／配重總表】`,
    `課表：${workout.code || ''} ${workout.name}`.trim(),
    `組休／恢復：${recoverySummary}`,
    '--------------------------------',
    ...rows.map((r) => {
      const who = `${r.classSeat ? `[${r.classSeat}] ` : ''}${r.name}`;
      const body = r.isNonPace
        ? `${r.structure}｜目標：${r.repTarget}`
        : r.steps?.length
          ? r.steps.map((s) => `${s.label} ${s.target}`).join('、')
          : r.lap
          ? `單趟 ${r.repTarget}｜每圈 ${trackM}m ${r.lap}${r.crossings ? `｜過線 ${r.crossings}` : ''}`
          : r.sprintView
          ? `單趟 ${r.repTarget}｜${r.speedMs}`
          : `200m ${r.t200}｜400m ${r.t400}｜配速 ${r.kmPace}`;
      return `${who}｜${body}${r.techMarks ? `｜步點：${r.techMarks}` : ''}`;
    }),
  ];
  return lines.join('\n');
}

/**
 * 場邊「一頁式分組配速／配重總表」列印與 LINE 群發彈窗 (P1-4 + BUG-P0-6)
 */
export default function TracksidePaceSheetModal({
  open,
  workout,
  scheduledBlocks = [],
  selectedBlockKey = '',
  onSelectBlock,
  athletes = [],
  readiness = 'normal',
  onClose,
  showToast,
}) {
  const trackM = useTrackLength();
  const rows = useMemo(
    () => (open && workout ? buildTracksidePaceRows(athletes, workout, readiness, trackM) : []),
    [open, athletes, workout, readiness, trackM]
  );

  if (!open || !workout) return null;

  const isNonPace = rows.some((r) => r.isNonPace);
  const recoveryText =
    rows[0]?.recovery || workout.structure?.restText || workout.recovery || '--';

  const handleCopyLine = async () => {
    const text = formatTracksideSheetForLine(workout, rows, trackM);
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(`已複製 ${rows.length} 人場邊總表，可直接貼到 LINE 群組`);
    } catch {
      showToast?.('瀏覽器未授權剪貼簿，請改用列印匯出', 'error');
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/70 p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[92vh] bg-surface rounded-sm shadow-2xl border border-line flex flex-col overflow-hidden">
        <div className="track-lane-bar no-print" />
        <div className="no-print px-5 py-3.5 bg-ink text-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="font-editorial-title text-base font-bold">
              場邊秒數表（{rows.length} 人）
            </h2>
            <p className="text-[0.6875rem] font-mono text-white/75 mt-0.5">
              {workout.code} {workout.name} · 組休：{recoveryText}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {scheduledBlocks.length > 1 && onSelectBlock && (
              <select
                value={selectedBlockKey}
                onChange={(e) => {
                  const found = scheduledBlocks.find((b) => b.key === e.target.value);
                  if (found) onSelectBlock(found);
                }}
                aria-label="切換本週課表"
                className="h-8 px-2.5 rounded-xs bg-white/10 border border-white/25 text-white text-xs font-bold outline-none focus:border-split"
              >
                {scheduledBlocks.map((b) => (
                  <option key={b.key} value={b.key} className="text-ink bg-surface">
                    {b.dayLabel} {b.periodLabel} · {b.workout.code} {b.workout.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleCopyLine}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xs bg-turf hover:bg-turf/90 text-white text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              複製 LINE 總表
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" />
              橫式列印 / 存 PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xs text-white/60 hover:text-white hover:bg-white/10"
              aria-label="關閉"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5 bg-paper/40">
          <div className="mb-3 hidden print:block border-b-2 border-ink pb-2">
            <h1 className="font-editorial-title text-lg font-bold text-ink">
              場邊秒數表：{workout.code} {workout.name}
            </h1>
            <p className="text-xs font-mono text-muted">
              人數：{rows.length} 人 ｜ 組休／恢復：{recoveryText}
            </p>
          </div>

          <table className="w-full text-xs border-collapse border border-line bg-surface">
            <thead>
              <tr className="bg-ink text-white font-mono text-[0.6875rem] uppercase tracking-wider">
                <th className="border border-line/40 px-2.5 py-2 text-left">座號</th>
                <th className="border border-line/40 px-2.5 py-2 text-left">姓名</th>
                <th className="border border-line/40 px-2.5 py-2 text-left">結構</th>
                {isNonPace ? (
                  <th className="border border-line/40 px-2.5 py-2 text-left">
                    個人 1RM 配重 / 執行目標
                  </th>
                ) : (
                  <>
                    <th className="border border-line/40 px-2.5 py-2 text-right">單趟目標</th>
                    <th className="border border-line/40 px-2.5 py-2 text-right">每圈 {trackM}m</th>
                    <th className="border border-line/40 px-2.5 py-2 text-left">過線時間</th>
                    <th className="border border-line/40 px-2.5 py-2 text-right">每公里</th>
                  </>
                )}
                <th className="border border-line/40 px-2.5 py-2 text-left">組間休息</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="spec-table-row num-precision">
                  <td className="border border-line px-2.5 py-1.5 font-mono text-muted">
                    {r.classSeat || '--'}
                  </td>
                  <td className="border border-line px-2.5 py-1.5 font-bold text-ink">
                    {r.name}
                    {r.grade && <span className="ml-1 text-[0.625rem] text-muted">{r.grade}</span>}
                    {r.techMarks && <div className="text-[0.625rem] font-medium text-split">步點：{r.techMarks}</div>}
                    {r.sprintView && <div className="text-[0.625rem] font-medium text-track">{r.speedMs}</div>}
                  </td>
                  <td className="border border-line px-2.5 py-1.5 font-medium text-ink">
                    {r.structure}
                  </td>
                  {isNonPace ? (
                    <td className="border border-line px-2.5 py-1.5 font-mono font-bold text-sand">
                      {r.repTarget}
                    </td>
                  ) : r.steps.length > 0 ? (
                    <td colSpan={4} className="border border-line px-2.5 py-1.5"><StepTargets items={r.steps} /></td>
                  ) : (
                    <>
                      <td className="border border-line px-2.5 py-1.5 text-right text-sm font-bold tabular-nums text-ink">{r.repTarget}</td>
                      <td className="border border-line px-2.5 py-1.5 text-right font-scoreboard text-xl font-extrabold tabular-nums text-track">{r.lap || '—'}</td>
                      <td className="border border-line px-2.5 py-1.5 text-sm tabular-nums text-ink">{r.crossings || '—'}</td>
                      <td className="border border-line px-2.5 py-1.5 text-right tabular-nums text-muted">{r.sprintView ? '—' : r.kmPace}</td>
                    </>
                  )}
                  <td className="border border-line px-2.5 py-1.5 text-muted">
                    {r.recovery}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
