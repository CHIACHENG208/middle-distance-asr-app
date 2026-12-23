import { GOAL_OPTIONS, READINESS_OPTIONS } from '../data/defaultWorkouts';
import {
  DAYS_OF_WEEK,
  getBlockCategoryLabel,
  normalizeWeeklyPlan,
} from '../data/defaultWeeklyPlan';
import { computeAthleteMetrics, fmtTime } from '../engine/physiology';
import { fmtSpeedWithUnit } from '../engine/core/baselineStatus';
import { calculateWorkoutPrescription } from '../engine/paceCalculator';
import { resolvePlanWorkout } from '../features/workouts/planBlocks';
import { computeWeeklyAnalytics } from '../engine/analyticsEngine';

/**
 * 單堂課表純文字匯出（支援中長跑配速與跳部／重訓條列式動作清單）
 */
export function formatWorkoutForLine(prescription) {
  const {
    athlete,
    metrics,
    workout,
    readiness,
    segments,
    structureInfo,
    fatigueWarning,
    recommendedRecovery,
  } = prescription;

  const goalObj = GOAL_OPTIONS.find((g) => g.id === workout.goal);
  const readinessObj = READINESS_OPTIONS.find((r) => r.id === readiness);
  const hasExercises = segments.some((s) => Array.isArray(s.exercises) && s.exercises.length > 0);
  const headerTag =
    (athlete.groupId || 'distance') === 'jumps'
      ? '【明德跳部／專項訓練課表】'
      : (athlete.groupId || 'distance') === 'sprint'
        ? '【明德短跑訓練課表】'
        : '【明德中長跑訓練課表】';

  const lines = [
    `${headerTag}${athlete.name}（${metrics.effectiveLabel}｜${athlete.mainEvent}）`,
    `課表：${workout.name}（${goalObj?.short || workout.goal}｜${(workout.phases || []).join('/')}）`,
    `狀態設定：${readinessObj?.label || '標準'}（${structureInfo.reductionLabel}）`,
    `訓練結構：${structureInfo.display}`,
    `組間休息：${structureInfo.restText}`,
  ];

  if (fatigueWarning) {
    lines.push(`負荷提醒：${fatigueWarning}`);
  }

  lines.push(hasExercises ? '訓練動作與組數：' : '配速分段：');
  segments.forEach((seg, idx) => {
    const prefix = segments.length > 1 ? `[區段 ${idx + 1}] ${seg.label}` : seg.label;
    lines.push(`・${prefix}（${seg.formulaText}｜${seg.pctMasText}）`);

    if (Array.isArray(seg.exercises) && seg.exercises.length > 0) {
      seg.exercises.forEach((ex) => {
        lines.push(`  - ${ex}`);
      });
    } else {
      lines.push(`  - ${seg.repTargetLabel}：${seg.repTarget}`);
      if (seg.sprintView) {
        lines.push(`  - ${seg.speedMsText}`);
      } else if (seg.unitType !== 'hill' && !seg.isNonPaceMode) {
        lines.push(`  - 每 200m 秒數：${seg.t200Text}`);
        lines.push(`  - 每 400m 秒數：${seg.t400Text}`);
        lines.push(`  - 每公里配速：${seg.kmText}`);
      }
    }
  });

  if (workout.cues) lines.push(`怎麼做：${workout.cues}`);
  if (workout.mistakes) lines.push(`注意事項：${workout.mistakes}`);
  lines.push(`建議恢復：${recommendedRecovery}`);

  return lines.join('\n');
}

/**
 * 週課表純文字匯出（相容配速與跳部／重訓動作清單）
 */
export function formatWeeklyPlanForLine(rawWeeklyPlan, athlete, workouts) {
  const weeklyPlan = normalizeWeeklyPlan(rawWeeklyPlan);
  const metrics = computeAthleteMetrics(athlete);
  const analytics = computeWeeklyAnalytics(weeklyPlan, athlete, workouts);
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));

  const groupId = athlete.groupId || 'distance';
  const spec = athlete.specialtyMetrics || {};
  const weeklyHeaderTag =
    groupId === 'jumps'
      ? '【明德跳部週課表】'
      : groupId === 'sprint'
        ? '【明德短跑週課表】'
        : groupId === 'distance'
          ? '【明德中長跑週課表】'
          : '【明德田徑週課表】';

  const benchmarkLine =
    groupId === 'jumps'
      ? `專項基準：深蹲 1RM ${spec.rmSquat ? `${spec.rmSquat} kg` : '待測'}｜上搏 ${spec.rmClean ? `${spec.rmClean} kg` : '待測'}｜助跑 MSS ${fmtSpeedWithUnit(metrics.mss, metrics.pendingLabel)}`
      : groupId === 'sprint'
        ? `專項基準：Flying 30m ${spec.fly30m || athlete.mssValue ? `${spec.fly30m || athlete.mssValue}s` : '待測'}｜MSS ${fmtSpeedWithUnit(metrics.mss, metrics.pendingLabel)}｜主項 ${athlete.mainEvent}`
        : `生理基準：MAS ${fmtSpeedWithUnit(metrics.mas, metrics.pendingLabel)}${Number.isFinite(metrics.mas) ? ` (${metrics.masPaceKm})` : ''}｜MSS ${fmtSpeedWithUnit(metrics.mss, metrics.pendingLabel)}｜ASR ${fmtSpeedWithUnit(metrics.asr, metrics.pendingLabel)}`;

  const lines = [
    `${weeklyHeaderTag}${athlete.name}（${metrics.effectiveLabel}｜主項 ${athlete.mainEvent}）`,
    `課表名稱：${weeklyPlan.title || '週訓練課表'}`,
    benchmarkLine,
    ...(groupId === 'distance'
      ? [`目標成績：800m ${fmtTime(athlete.target800Sec)}｜1500m ${fmtTime(athlete.target1500Sec)}`]
      : []),
    `週量摘要：${analytics.trainingDays} 天訓練 / ${analytics.restDays} 天休息｜預估總跑量 ${analytics.totalDistKm} km｜負荷量 ${analytics.totalLoadAu} AU`,
  ];

  if (weeklyPlan.phaseNote) {
    lines.push(`備註：${weeklyPlan.phaseNote}`);
  }
  lines.push('────────────────────');

  DAYS_OF_WEEK.forEach((dayMeta, idx) => {
    const dayPlan = weeklyPlan.days[idx];
    if (!dayPlan || dayPlan.sessionCount === 0) {
      const restDesc = dayPlan?.restNote ? `（${dayPlan.restNote}）` : '';
      lines.push(`【${dayMeta.label}】休息${restDesc}`);
      return;
    }

    lines.push(
      `【${dayMeta.label}】（本日 ${dayPlan.sessionCount} 練｜約 ${analytics.dailyBreakdown[idx].distKm} km）`
    );
    dayPlan.sessions.forEach((slot, sIdx) => {
      const sessionHeader =
        dayPlan.sessionCount > 1
          ? `  [${sIdx + 1}] ${slot.periodLabel}`
          : `  [${slot.periodLabel}]`;
      lines.push(sessionHeader);

      (slot.blocks || []).forEach((blk) => {
        const catLabel = getBlockCategoryLabel(blk);
        if ((blk.mode === 'workout' && blk.workoutId) || blk.run || blk.content) {
          const workout = resolvePlanWorkout(blk, workoutMap);
          if (!workout) {
            lines.push(`    ・${catLabel}：未指定課表`);
            return;
          }
          const rx = calculateWorkoutPrescription(athlete, workout, blk.readiness || 'normal');
          lines.push(
            `    ・${catLabel}：${workout.name}（${rx.structureInfo.display}｜${rx.structureInfo.restText}）`
          );
          rx.segments.forEach((seg) => {
            if (Array.isArray(seg.exercises) && seg.exercises.length > 0) {
              lines.push(`      - ${seg.label}（${seg.formulaText}）：${seg.exercises.join('；')}`);
            } else if (seg.unitType === 'hill' || seg.isNonPaceMode) {
              lines.push(`      - ${seg.label}：${seg.repTarget}`);
            } else if (seg.sprintView) {
              lines.push(`      - ${seg.label}（${seg.formulaText}）：${seg.repTarget}｜${seg.speedMsText}`);
            } else {
              lines.push(
                `      - ${seg.label}（${seg.formulaText}）：${seg.repTarget}｜200m ${seg.t200Text}｜400m ${seg.t400Text}`
              );
            }
          });
          if (blk.note) {
            lines.push(`      - 注意：${blk.note}`);
          }
        } else if (blk.mode === 'custom') {
          const title = blk.customTitle?.trim() || '未填寫內容';
          const distStr = blk.distanceM > 0 ? `｜${blk.distanceM}m` : '';
          const durStr = blk.durationMin > 0 ? `｜${blk.durationMin}min` : '';
          lines.push(`    ・${catLabel}：${title}${distStr}${durStr}`);
          if (blk.note) {
            lines.push(`      - 注意：${blk.note}`);
          }
        } else {
          lines.push(`    ・${catLabel}：未指定內容`);
        }
      });
    });
  });

  return lines.join('\n');
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}
