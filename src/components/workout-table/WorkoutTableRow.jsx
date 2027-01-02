import { Check } from 'lucide-react';
import { getWorkoutGroupIds } from '../../data/defaultGroups';

/**
 * 統一暖白細框＋左側 3px 田徑語意色條（取代五顏六色泡泡標籤）
 */
const GOAL_TEXT_MAP = {
  vo2max: 'text-track',
  threshold: 'text-turf',
  speed: 'text-ink',
  specific: 'text-track',
  recovery: 'text-turf',
  strength_power: 'text-track',
  contrast_pap: 'text-sand',
  eccentric_post: 'text-ink',
  circuit_core: 'text-turf',
  plyo_ankle: 'text-sand',
  mobility_control: 'text-turf',
  jump_tech: 'text-sand',
};

/** 課表庫清單的一列。wide 是手機不顯示的欄位要加的 class */
export default function WorkoutTableRow({ row, idx, colSet, cellPad, wide, typeFilter, groupNames, isSelected, copied, onOpen, onCopy, onClone, onAssign }) {
  const { workout, v2, planSummary, rx, goalMeta } = row;
  const seg = rx.primarySegment;
  const isNonPace = Boolean(seg.isNonPaceMode);
  const setsRepsLabel =
    workout.schemaVersion === 2 && rx.stepTargets.length > 0
      ? workout.structure?.standardText
      : workout.structure?.sets && workout.structure?.reps
      ? `${workout.structure.sets}×${workout.structure.reps}`
      : seg.repTarget;
  const allExercises = rx.segments.flatMap((s) => s.exercises || []);
  const goalCls = GOAL_TEXT_MAP[workout.goal] || 'text-ink';
  const laneCode = workout.code || `L${String(idx + 1).padStart(2, '0')}`;

  return (
    <tr data-guide="row"
      onClick={() => onOpen(workout.id)}
      className={`spec-table-row cursor-pointer ${
        isSelected
          ? '!bg-track-tint shadow-[inset_3px_0_0_0_rgb(var(--bg-track))]'
          : rx.isHighRiskWhenFatigued
            ? '!bg-track-tint/55 shadow-[inset_3px_0_0_0_rgb(var(--bg-track))] hover:!bg-track-tint'
            : 'hover:shadow-[inset_3px_0_0_0_rgb(var(--bg-track))]'
      }`}
    >
      {colSet.has('code') && (
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.6875rem] font-bold text-muted min-w-[2rem]">
              #{laneCode}
            </span>
            <span
              className={`text-[0.6875rem] px-1.5 py-0.5 tint ${goalCls} font-bold rounded-xs`}
            >
              {goalMeta?.short || workout.goal}
            </span>
          </div>
        </td>
      )}

      <td className={cellPad}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-ink leading-snug">{workout.name}</span>
          {v2.blocks.length > 1 && (
            <span className="font-mono text-[0.625rem] px-1.5 py-0.5 border border-track/35 bg-track-tint text-track font-bold rounded-xs">
              {v2.blocks.length} 區塊
            </span>
          )}
          {workout.isExtended && (
            <span className="font-mono text-[0.625rem] px-1 py-0.5 border border-line bg-paper text-muted font-bold rounded-xs">
              進階
            </span>
          )}
          {rx.isHighRiskWhenFatigued && (
            <span className="inline-flex items-center gap-0.5 text-[0.625rem] px-1.5 py-0.5 bg-track text-white font-bold rounded-xs">
              高負荷
            </span>
          )}
        </div>
        {colSet.has('structure') && (
          <div className="text-[0.6875rem] text-muted mt-0.5 leading-tight">
            {rx.structureInfo.display}
            {rx.structureInfo.isAdjusted && (
              <span className="ml-1.5 text-sand font-bold">
                [{rx.structureInfo.reductionLabel}]
              </span>
            )}
          </div>
        )}
      </td>

      {colSet.has('intensity') && (
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="font-mono text-xs font-bold text-ink">{seg.formulaText}</div>
          <div className="font-mono text-[0.625rem] text-muted">{seg.pctMasText}</div>
        </td>
      )}

      {colSet.has('groups') && <td className={`hidden md:table-cell ${cellPad} whitespace-nowrap text-xs text-ink`}>{getWorkoutGroupIds(workout).map((id) => groupNames.get(id) || id).join('、')}</td>}
      {colSet.has('time') && (
        <td className={`hidden md:table-cell ${cellPad} whitespace-nowrap text-right text-xs text-ink`}>
          {planSummary.estMinutes} 分
          <div className="text-[0.6875rem] text-muted">{planSummary.plannedSrpeAu}</div>
        </td>
      )}
      {colSet.has('t200') && (
        <td className={`${cellPad} text-right font-mono text-xs text-ink whitespace-nowrap`}>
          {typeFilter === 'plyo_tech' && planSummary.plannedPvl > 0
            ? `${planSummary.totalContacts}次`
            : isNonPace
              ? `${setsRepsLabel} (${planSummary.estMinutes}m)`
              : seg.unitType === 'hill'
                ? '—'
                : seg.t200Text}
        </td>
      )}

      {colSet.has('t400') && (
        <td className={`${cellPad} text-right font-mono text-[0.8125rem] font-bold text-track whitespace-nowrap`}>
          {typeFilter === 'plyo_tech' && planSummary.plannedPvl > 0
            ? `${planSummary.plannedPvl} WU`
            : isNonPace
              ? seg.formulaText
              : seg.unitType === 'hill'
                ? seg.repTarget
                : seg.sprintView
                  ? `${seg.unitVal}m ${seg.repTarget}`
                  : seg.t400Text}
        </td>
      )}

      {colSet.has('km') && (
        <td className={`${cellPad} text-right font-mono text-xs text-muted whitespace-nowrap`}>
          {isNonPace
            ? seg.pctMasText
            : seg.unitType === 'hill'
              ? '陡坡出力'
              : seg.sprintView
                ? seg.speedMsText
                : seg.kmText}
        </td>
      )}

      {colSet.has('exercises') && (
        <td className={`${cellPad} text-[0.6875rem] text-muted max-w-xs`}>
          {allExercises.length > 0 ? (
            <div className="truncate text-ink/85" title={allExercises.join(' / ')}>
              {allExercises.slice(0, 2).join(' · ')}
              {allExercises.length > 2 ? ` (+${allExercises.length - 2})` : ''}
            </div>
          ) : (
            <span className="text-muted/70">依配速區間執行</span>
          )}
        </td>
      )}

      {colSet.has('recovery') && (
        <td className={`${wide} ${cellPad} text-center font-mono text-[0.6875rem] text-muted whitespace-nowrap`}>
          {rx.recommendedRecovery}
        </td>
      )}

      {colSet.has('copy') && (
        <td
          className={`${wide} ${cellPad} text-right whitespace-nowrap`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="row-btns inline-flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => onCopy(e, rx)}
              className={`inline-flex items-center gap-1 px-2 h-7 text-[0.6875rem] font-bold rounded-xs border transition ${
                copied
                  ? 'bg-turf text-white border-turf'
                  : 'border-line bg-surface text-ink hover:bg-ink hover:text-white hover:border-ink'
              }`}
              title="複製課表文字"
            >
              {copied && <Check className="w-3 h-3" />}
              複製
            </button>
            {onClone && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClone(workout);
                }}
                className="inline-flex items-center px-2 h-7 text-[0.6875rem] font-bold rounded-xs border border-line bg-paper text-ink hover:bg-subtle"
                title="複製成新課表"
              >
                另存
              </button>
            )}
            <button
              type="button"
              onClick={(e) => onAssign(e, workout)}
              className="inline-flex items-center gap-1 px-2 h-7 text-[0.6875rem] font-bold rounded-xs bg-track text-white hover:bg-track-dark transition"
              title="指派至本週課表"
            >
              指派
            </button>
          </div>
        </td>
      )}
    </tr>
  );
}
