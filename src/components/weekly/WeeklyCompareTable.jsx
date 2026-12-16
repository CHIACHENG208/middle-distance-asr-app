import React from 'react';
import PaceSummary, { StepTargets } from '../../features/workouts/components/PaceSummary';
import { needsRepTarget } from '../../engine/core/pbIntensity';
import { calculateWorkoutPrescription } from '../../engine/paceCalculator';
import { computeAthleteMetrics } from '../../engine/physiology';
import { fmtSpeedValue } from '../../engine/core/baselineStatus';
import { compute1RmTargetsForAthlete } from '../../utils/weeklySheetsEngine';

export default function WeeklyCompareTable({
  scheduledWorkoutBlocks = [],
  selectedAthletes = [],
  onOpenWorkoutDetail,
}) {
  if (scheduledWorkoutBlocks.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-muted">
        本份週課表尚未排入「課表庫」主課表項目，選取主課表後即可於此並排對照所有勾選選手的目標配速與 1RM 配重。
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[680px]">
        <thead>
          <tr className="bg-subtle border-b border-line font-mono text-[0.6875rem] text-muted">
            <th className="py-2.5 px-3 font-extrabold">星期 / 課表項目</th>
            {selectedAthletes.map((ath) => {
              const m = computeAthleteMetrics(ath);
              return (
                <th key={ath.id} className="py-2.5 px-3 font-extrabold border-l border-line">
                  <div className="text-ink font-sans">{ath.name}</div>
                  <div className="text-[0.625rem] font-semibold text-muted">
                    {ath.groupId === 'jumps'
                      ? `跳部 · ${ath.mainEvent}`
                      : `MAS ${fmtSpeedValue(m.mas, m.pendingLabel)} · MSS ${fmtSpeedValue(m.mss, m.pendingLabel)}`}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {scheduledWorkoutBlocks.map((item) => (
            <tr key={item.key} className="hover:bg-paper">
              <td className="py-2.5 px-3 align-top">
                <div className="font-mono text-[0.625rem] font-bold text-muted">
                  {item.dayLabel} · {item.periodLabel}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenWorkoutDetail?.(item.workout.id, item.readiness)}
                  className="font-extrabold text-track hover:underline text-left"
                >
                  #{item.workout.code} {item.workout.name}
                </button>
              </td>

              {selectedAthletes.map((ath) => {
                const rx = calculateWorkoutPrescription(ath, item.workout, item.readiness);
                const seg = rx.primarySegment;
                const rmTargets = compute1RmTargetsForAthlete(ath, seg);

                return (
                  <td
                    key={ath.id}
                    className="py-2.5 px-3 border-l border-line align-top space-y-0.5 font-mono"
                  >
                    {seg.isNonPaceMode ? (
                      <>
                        <div className="font-extrabold text-track">{seg.formulaText}</div>
                        {rmTargets.length > 0 ? (
                          rmTargets.slice(0, 2).map((t) => (
                            <div key={t.key} className="text-[0.6875rem] text-ink">
                              {t.label}：<strong>{t.targetText}</strong>
                            </div>
                          ))
                        ) : (
                          <div className="text-[0.6875rem] text-muted font-sans">
                            {seg.repTarget}（選手資料填 1RM 可自動換 kg）
                          </div>
                        )}
                      </>
                    ) : rx.stepTargets.length > 0 ? (
                      <StepTargets items={rx.stepTargets} />
                    ) : seg.sprintView ? (
                      <PaceSummary seg={seg} />
                    ) : (
                      <>
                        {needsRepTarget(seg) && <div className="font-extrabold text-track">單趟 {seg.unitVal}m {seg.repTarget}</div>}
                        <div className="font-extrabold text-track">400m {seg.t400Text}</div>
                        <div className="text-[0.6875rem] text-muted">
                          200m {seg.t200Text} ｜ {seg.kmText}
                        </div>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
