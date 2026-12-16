import { computeAthleteMetrics } from '../../engine/physiology';
import { calculateSegment } from '../../engine/paceCalculator';
import { intensityUnit, isPbMode, resolvePbSpeed } from '../../engine/core/pbIntensity';
import { formatRest } from '../../engine/core/sessionInsight';
import { resolveStrengthLoadLabel } from '../technical/rmTableModel';
import { summarizeWorkoutPlan } from './workoutModel';

/** 依選手性別取出該動作對應規格（如欄高／器材重量） */
export function resolveGenderSpec(item, sex) {
  if (!item) return '';
  if (sex === 'female' && item.femaleSpec) return ` [${item.femaleSpec}]`;
  if (sex !== 'female' && item.maleSpec) return ` [${item.maleSpec}]`;
  return '';
}

/** 換算跑步積木在特定選手身上的單趟秒數與 200m/400m 配速 */
export function resolveRunBlockTarget(block, athlete) {
  if (!block || block.type !== 'run' || !athlete) return null;
  // PB 強度不需要 MAS 測驗
  if (!isPbMode(block.intensityMode) && !(Number(athlete.masValue) > 0)) return null;
  const metrics = computeAthleteMetrics(athlete);
  const seg = calculateSegment(
    metrics,
    {
      label: block.title || '跑步',
      mode: block.intensityMode || 'MAS',
      lowPct: (Number(block.lowPct) || 95) / 100,
      highPct: (Number(block.highPct) || Number(block.lowPct) || 100) / 100,
      unitType: 'dist',
      unitVal: Number(block.distanceM) || 400,
    },
    athlete
  );
  return seg;
}

/** 這份課表用到 PB 強度時，列出缺少或格式有誤的選手 */
export function listMissingPb(workout, athletes = []) {
  const blocks = (workout?.blocks || []).filter((b) => b.type === 'run' && isPbMode(b.intensityMode));
  return athletes.flatMap((ath) => {
    const reasons = blocks.map((b) => resolvePbSpeed(b.intensityMode, ath).reason).filter(Boolean);
    return reasons.length > 0 ? [{ id: ath.id, name: ath.name, reason: [...new Set(reasons)].join('；') }] : [];
  });
}

/** 自動擷取選手已儲存之專項技術步點 (techMarks) */
export function resolveTechMarkHint(block, athlete) {
  if (!block || block.type !== 'tech' || !block.autoInjectTechMarks) return '';
  const marks = athlete?.specialtyMetrics?.techMarks || {};
  if (block.discipline === 'hurdle' && marks.hurdle) {
    const sp = marks.hurdle.spacingMeters ? ` · 間距 ${Number(marks.hurdle.spacingMeters).toFixed(2)}m` : '';
    return `欄架第 ${marks.hurdle.heightLevel} 格 (${marks.hurdle.heightCm}cm)${sp}`;
  }
  if (block.discipline === 'highJump' && marks.highJump) {
    return `跳高 ${marks.highJump.steps} 步 · R ${marks.highJump.radius}m / Out ${marks.highJump.out}m / Back ${Number(marks.highJump.back).toFixed(2)}m`;
  }
  if (block.discipline === 'longJump' && marks.longJump) {
    return `跳遠 18 步全長 ${Number(marks.longJump.fullDistance).toFixed(2)}m · MARK ${Number(marks.longJump.markDistanceFromStart).toFixed(2)}m`;
  }
  return '';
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
export function formatV2WorkoutForLine(workout, athlete, { fatigued = false } = {}) {
  const sum = summarizeWorkoutPlan(workout);
  const codeTag = workout.code ? `#${workout.code} ` : '';
  const lines = [`【${codeTag}${workout.name}】${athlete?.name ? ` — ${athlete.name}` : ''}`];
  if (fatigued) lines.push('⚠️ 疲勞降階模式：已自動減量或略過高衝擊區塊');

  (workout.blocks || []).forEach((b, idx) => {
    if (fatigued && b.fatigueRule === 'skip_on_red') {
      lines.push(`\n${idx + 1}. ${b.title}（疲勞日略過，改足踝活化）`);
      return;
    }
    lines.push(`\n${idx + 1}. ${b.title}`);
    if (b.type === 'run') {
      const sets = fatigued && b.fatigueRule === 'reduce' && b.sets > 1 ? Math.max(1, Math.round(b.sets * 0.75)) : b.sets;
      const reps = fatigued && b.fatigueRule === 'reduce' && b.sets <= 1 ? Math.max(1, Math.round(b.reps * 0.75)) : b.reps;
      const desc =
        b.runMode === 'compound' && b.compoundText
          ? b.compoundText
          : `${sets}×${reps}×${b.distanceM}m @ ${b.lowPct}–${b.highPct}${intensityUnit(b.intensityMode, athlete)}`;
      const rx = resolveRunBlockTarget(b, athlete);
      const paceSuffix = !rx ? '' : rx.isPendingBaseline ? ` → ${rx.repTarget}` : ` → 目標 ${rx.repTarget}（${rx.sprintView ? rx.speedMsText : `400m ${rx.t400Text}`}）`;
      lines.push(`• ${desc}${paceSuffix}（趟休 ${formatRest(b.repRestSec)}${b.sets > 1 ? ` / 組休 ${formatRest(b.setRestSec)}` : ''}）`);
    } else if (b.type === 'strength') {
      for (const it of b.items || []) {
        if (!it.name) continue;
        const sets = fatigued && b.fatigueRule === 'reduce' ? Math.max(1, Math.round(it.sets * 0.75)) : it.sets;
        const load = resolveStrengthLoadLabel(it, athlete);
        const unit = it.measureMode === 'per_side' ? '/side' : it.measureMode === 'seconds' ? '秒' : '下';
        const spec = resolveGenderSpec(it, athlete?.sex);
        lines.push(
          `• ${it.pairedWithPrev ? '🔗 ' : ''}${it.name}${spec}：${sets}×${it.pyramidText || `${it.repsValue}${unit}`}｜${load}${it.tempo ? `｜${it.tempo}` : ''}`
        );
      }
    } else if (b.type === 'circuit') {
      if (b.mode === 'timed') {
        lines.push(`• 計時循環：每站 ${b.workSec}s / 休 ${b.stationRestSec}s × ${b.rounds} 組`);
        (b.items || []).filter((it) => it.name).forEach((it, i) =>
          lines.push(`  ${i + 1}) ${it.name}${it.equip ? ` (${it.equip})` : ''}`)
        );
      } else {
        (b.items || []).filter((it) => it.name).forEach((it) =>
          lines.push(`• ${it.name}：${it.sets}×${it.repsText}`)
        );
      }
    } else if (b.type === 'plyo') {
      (b.items || []).filter((it) => it.name).forEach((it) =>
        lines.push(`• ${it.name}：${it.sets}×${it.value}${it.unit}（休 ${it.restSec}s）`)
      );
    } else if (b.type === 'tech') {
      const hint = resolveTechMarkHint(b, athlete);
      if (hint) lines.push(`• 個人步點：${hint}`);
      (b.items || []).filter((it) => it.name).forEach((it) =>
        lines.push(`• ${it.name}${resolveGenderSpec(it, athlete?.sex)}：${it.sets}×${it.reps}${it.unit}${it.cue ? `｜${it.cue}` : ''}`)
      );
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
      cols.push({
        id: b.id,
        kind: 'run',
        label: `${b.title} (${b.distanceM}m @ ${b.lowPct}–${b.highPct}${intensityUnit(b.intensityMode)})`,
        resolve: (ath) => resolveRunBlockTarget(b, ath)?.repTarget || '--',
      });
    } else if (b.type === 'strength') {
      for (const it of b.items || []) {
        if (!it.name) continue;
        cols.push({
          id: it.id,
          kind: 'strength',
          label: it.loadMode === 'pct_1rm' ? `${it.name} (${it.loadValue}%)` : it.name,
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
