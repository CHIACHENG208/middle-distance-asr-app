import { computeAthleteMetrics } from '../../engine/physiology';
import { calculateSegment } from '../../engine/paceCalculator';
import { intensityUnit, isPbMode, resolvePbSpeed } from '../../engine/core/pbIntensity';
import { cutCount, isCutWhenTired, isSkippedWhenTired, reduceRunBlock } from '../../engine/core/fatigueReduction';
import { isStepped, runText, stepText, stepsOf } from '../../engine/core/runSteps';
import { DEFAULT_TRACK_M, lapPlan } from '../../engine/core/trackLaps';
import { highJumpMarkText } from '../../engine/highJumpApproach';
import { footPatternText, resolveFootPattern } from '../../engine/core/footPattern';
import { tiredSourceOf } from './tiredVersion';
import { restTextOf } from './workoutAdapter';
import { resolveStrengthLoadLabel } from './rmTableModel';
import { summarizeWorkoutPlan } from './workoutModel';
import { eventOfItem } from './approachVisual';
import { barTextOf, takeoffsOf, techDoseText, techRestText } from './jumpSession';
import { moveText } from './moves';
import { equipText, suppDose } from './supp';
import { DOSE_UNIT, fixedLoadText } from './strengthLoad';
import { isAsWritten, showsRest } from './legacyDose';
import { loadTargetFor } from '../../engine/core/runLoad';

/** 依選手性別取出該動作對應規格（如欄高／器材重量） */
export function resolveGenderSpec(item, sex) {
  if (!item) return '';
  if (sex === 'female' && item.femaleSpec) return ` [${item.femaleSpec}]`;
  if (sex !== 'female' && item.maleSpec) return ` [${item.maleSpec}]`;
  return '';
}

/** 換算跑步積木在特定選手身上的單趟秒數與 200m/400m 配速 */
export function resolveRunBlockTarget(block, athlete) {
  return resolveRunTargets(block, athlete)[0]?.rx || null;
}

/** 每一段各自的目標；標準間歇只有一段 */
export function resolveRunTargets(block, athlete) {
  if (!block || block.type !== 'run' || !athlete) return [];
  const metrics = computeAthleteMetrics(athlete);
  return stepsOf(block).map((step) => {
    if (step.load) return { step, rx: { loaded: true, isPendingBaseline: false, repTarget: loadTargetFor(step, athlete) } };
    // 缺哪一項測驗由 calculateSegment 判斷：有目標成績或 Flying 30m 就能算，不必先有 MAS
    const rx = step.lowPct > 0
      ? calculateSegment(
          metrics,
          {
            label: block.title || '跑步',
            mode: step.mode,
            lowPct: step.lowPct / 100,
            highPct: step.highPct / 100,
            unitType: step.hill ? 'hill' : step.unit,
            hillUnit: step.unit,
            unitVal: step.unit === 'time' ? step.durationSec : step.distanceM,
          },
          athlete
        )
      : null;
    return { step, rx };
  });
}

export const pctText = (s) => (s.lowPct === s.highPct ? `${s.lowPct}` : `${s.lowPct}–${s.highPct}`);

/** 這份課表用到 PB 強度時，列出缺少或格式有誤的選手 */
export function listMissingPb(workout, athletes = []) {
  const modes = [...new Set((workout?.blocks || []).flatMap((b) => stepsOf(b)).map((s) => s.mode).filter(isPbMode))];
  return athletes.flatMap((ath) => {
    const reasons = modes.map((mode) => resolvePbSpeed(mode, ath).reason).filter(Boolean);
    return reasons.length > 0 ? [{ id: ath.id, name: ath.name, reason: [...new Set(reasons)].join('；') }] : [];
  });
}

/** 自動擷取選手已儲存之專項技術步點 (techMarks) */
export function resolveTechMarkHint(block, athlete) {
  if (!block || block.type !== 'tech' || !block.autoInjectTechMarks) return '';
  const marks = athlete?.specialtyMetrics?.techMarks || {};
  // 一段裡可能混著不同項目的動作，用到哪個項目就給哪個步點
  const used = new Set([block.discipline, ...(block.items || []).map((it) => eventOfItem(it, block))]);
  const out = [];
  if (used.has('hurdle') && marks.hurdle) {
    const sp = marks.hurdle.spacingMeters ? ` · 間距 ${Number(marks.hurdle.spacingMeters).toFixed(2)}m` : '';
    out.push(`欄架第 ${marks.hurdle.heightLevel} 格 (${marks.hurdle.heightCm}cm)${sp}`);
  }
  if (used.has('highJump') && marks.highJump) out.push(`跳高 ${highJumpMarkText(marks.highJump)}`);
  if (used.has('longJump') && marks.longJump) {
    out.push(`跳遠 18 步全長 ${Number(marks.longJump.fullDistance).toFixed(2)}m · MARK ${Number(marks.longJump.markDistanceFromStart).toFixed(2)}m`);
  }
  return out.join('；');
}

/** #13：選手全部已儲存的技術步點（不分課表區塊），供場邊總表與 LINE 文字使用 */
export function summarizeAthleteTechMarks(athlete) {
  const out = [];
  for (const discipline of ['hurdle', 'highJump', 'longJump']) {
    const hint = resolveTechMarkHint({ type: 'tech', autoInjectTechMarks: true, discipline }, athlete);
    if (hint) out.push(hint);
  }
  return out.join('；');
}

/** 產生單一選手的 LINE 複製課表（依積木區塊自動分段） */
export function formatV2WorkoutForLine(source, athlete, { fatigued = false, trackM = DEFAULT_TRACK_M } = {}) {
  const workout = fatigued ? tiredSourceOf(source) : source;
  const sum = summarizeWorkoutPlan(workout);
  const codeTag = workout.code ? `#${workout.code} ` : '';
  const lines = [`【${codeTag}${workout.name}】${athlete?.name ? ` — ${athlete.name}` : ''}`];
  if (fatigued) lines.push('⚠️ 今天減量：已自動減少，跳躍可能略過');
  if (workout.tiredNote) lines.push(workout.tiredNote);

  (workout.blocks || []).forEach((b, idx) => {
    if (fatigued && isSkippedWhenTired(b)) {
      lines.push(`\n${idx + 1}. ${b.title}${b.skipText ? '（今天先不做）' : '（疲勞日略過，改足踝活化）'}`);
      return;
    }
    lines.push(`\n${idx + 1}. ${b.title}`);
    if (b.type === 'run' && workout.doing && b.compoundText) {
      b.compoundText.split('；').forEach((x) => lines.push(`• ${x}`)); // 專用的減量內容照原文列
    } else if (b.type === 'run') {
      const run = fatigued && isCutWhenTired(b) ? reduceRunBlock(b) : b;
      const targets = resolveRunTargets(run, athlete);
      const goalOf = (rx, step) => {
        if (!rx) return '';
        if (rx.loaded || rx.isPendingBaseline) return ` → ${rx.repTarget}`;
        if (step?.hill) return ` → ${rx.repTarget}`;
        const lap = step
          ? lapPlan({
              vLo: rx.vLo,
              vHi: rx.vHi,
              trackM,
              distanceM: step.unit === 'time' ? 0 : step.distanceM,
              durationSec: step.unit === 'time' ? step.durationSec : 0,
            })
          : null;
        const splitHint = lap ? `每圈 ${trackM}m ${lap.lapText}` : rx.sprintView ? rx.speedMsText : `400m ${rx.t400Text}`;
        return ` → 目標 ${rx.repTarget}（${splitHint}）`;
      };
      const unitOf = (step) => (step.load ? '' : `@ ${pctText(step)}${intensityUnit(step.mode, athlete)}`);
      if (isStepped(run)) {
        lines.push(`• ${runText(run)}`);
        targets.forEach(({ step, rx }) => lines.push(`  - ${stepText(step)} ${unitOf(step)}${goalOf(rx, step)}`));
        lines.push(`  ${restTextOf(run)}`);
      } else {
        const steps = stepsOf(run);
        lines.push(`• ${runText(run)}${steps.length ? ` ${unitOf(steps[0])}` : ''}${goalOf(targets[0]?.rx, targets[0]?.step)}（${restTextOf(run)}）`);
      }
    } else if (b.type === 'strength') {
      for (const it of b.items || []) {
        if (!it.name) continue;
        if (isAsWritten(it)) {
          lines.push(`• ${it.name}`);
          continue;
        }
        const sets = fatigued && isCutWhenTired(b) ? cutCount(it.sets) : it.sets;
        const load = resolveStrengthLoadLabel(it, athlete);
        const unit = it.measureMode === 'per_side' ? '/side' : DOSE_UNIT[it.measureMode] || '下';
        const spec = resolveGenderSpec(it, athlete?.sex);
        lines.push(
          `• ${it.pairedWithPrev ? '🔗 ' : ''}${it.name}${spec}：${sets}×${it.pyramidText || `${it.repsValue}${unit}`}${it.loadUnknown && it.loadMode === 'bodyweight' ? '' : `｜${load}`}${it.tempo ? `｜${it.tempo}` : ''}${it.cue ? `｜${it.cue}` : ''}`
        );
      }
    } else if (b.type === 'circuit') {
      if (b.mode === 'timed') {
        lines.push(`• 計時循環：每站 ${b.workSec}s${b.restUnknown ? '' : ` / 休 ${b.stationRestSec}s`} × ${b.rounds} 組`);
        (b.items || []).filter((it) => it.name).forEach((it, i) =>
          lines.push(`  ${i + 1}) ${it.name}${it.equip ? ` (${it.equip})` : ''}`)
        );
      } else {
        (b.items || []).filter((it) => it.name).forEach((it) =>
          lines.push(isAsWritten(it) ? `• ${it.name}` : `• ${it.name}：${it.sets}×${it.repsText}`)
        );
      }
    } else if (b.type === 'plyo') {
      (b.items || []).filter((it) => it.name).forEach((it) => {
        lines.push(isAsWritten(it) ? `• ${it.name}` : `• ${it.name}：${it.sets}×${it.value}${it.unit}${showsRest(it) ? `（休 ${it.restSec}s）` : ''}${it.cue ? `｜${it.cue}` : ''}`);
        const foot = footPatternText(resolveFootPattern(it.footPattern, athlete), { contacts: it.value, unit: it.unit });
        if (foot) lines.push(`  腳步：${foot}`);
      });
    } else if (b.type === 'supp') {
      const less = fatigued && isCutWhenTired(b);
      (b.items || []).filter((it) => it.name).forEach((it) => lines.push(`• ${[`${it.name}：${suppDose(it, less)}`, equipText(it), it.cue].filter(Boolean).join('｜')}`));
    } else if (b.type === 'moves') {
      (b.items || []).filter((it) => it.name).forEach((it) => lines.push(`• ${moveText(it)}${it.cue ? `｜${it.cue}` : ''}`));
    } else if (b.type === 'tech') {
      const hint = resolveTechMarkHint(b, athlete);
      if (hint) lines.push(`• 個人步點：${hint}`);
      const reduced = fatigued && isCutWhenTired(b);
      (b.items || []).filter((it) => it.name).forEach((it) => {
        const steps = eventOfItem(it, b) && it.approachSteps ? `助跑 ${it.approachSteps}${/\d$/.test(it.approachSteps) ? ' 步' : ''}` : '';
        const detail = [steps, barTextOf(it, athlete, reduced), techRestText(it), it.cue].filter(Boolean).map((x) => `｜${x}`).join('');
        lines.push(`• ${it.name}${resolveGenderSpec(it, athlete?.sex)}${isAsWritten(it) ? '' : `：${techDoseText(it, reduced)}`}${detail}`);
        const foot = footPatternText(resolveFootPattern(it.footPattern, athlete));
        if (foot) lines.push(`  腳步：${foot}`);
      });
      const takeoffs = takeoffsOf(b, reduced);
      if (takeoffs) lines.push(`  這段起跳共 ${takeoffs} 次`);
    }
  });

  if (sum.plannedPvl > 0) lines.push(`\n總觸地 ${sum.totalContacts} 次｜PVL ${sum.plannedPvl} WU`);
  return lines.join('\n');
}

/** 產生「全組配重對照矩陣」（重訓室 A4 / iPad / LINE 一次看全組每人公斤數） */
export function buildGroupStrengthMatrix(workout, athletes = []) {
  const strengthItems = (workout?.blocks || [])
    .filter((b) => b.type === 'strength')
    .flatMap((b) => b.items || [])
    .filter((it) => it.loadMode === 'pct_1rm' && it.name);

  return {
    columns: strengthItems.map((it) => ({ id: it.id, label: `${it.name} (${it.loadValue}%)` })),
    rows: athletes.map((ath) => ({
      athleteId: ath.id,
      name: ath.name,
      values: strengthItems.map((it) => resolveStrengthLoadLabel(it, ath)),
    })),
  };
}

/** 升級版「全組配速＋配重混合對照矩陣」：同時涵蓋跑步單趟秒數與重訓個人配重 */
export function buildGroupPrescriptionMatrix(workout, athletes = []) {
  const cols = [];
  for (const b of workout?.blocks || []) {
    if (b.type === 'run') {
      stepsOf(b).forEach((step, i) => {
        if (step.kind === 'float') return;
        cols.push({
          id: `${b.id}-${i}`,
          kind: 'run',
          label: `${b.title} (${stepText({ ...step, reps: 1 })}${step.load ? '' : ` @ ${pctText(step)}${intensityUnit(step.mode)}`})`,
          resolve: (ath) => resolveRunTargets(b, ath)[i]?.rx?.repTarget || '--',
        });
      });
    } else if (b.type === 'strength') {
      for (const it of b.items || []) {
        if (!it.name) continue;
        cols.push({
          id: it.id,
          kind: 'strength',
          label: `${it.name}${['pct_1rm', 'pct_bw'].includes(it.loadMode) ? fixedLoadText(it) : ''}`,
          resolve: (ath) => resolveStrengthLoadLabel(it, ath),
        });
      }
    }
  }
  return {
    columns: cols.map(({ id, kind, label }) => ({ id, kind, label })),
    rows: athletes.map((ath) => ({
      athleteId: ath.id,
      name: ath.name,
      groupId: ath.groupId || 'distance',
      values: cols.map((c) => c.resolve(ath)),
    })),
  };
}
