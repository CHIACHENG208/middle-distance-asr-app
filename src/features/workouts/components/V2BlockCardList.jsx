import { useState } from 'react';
import { CheckSquare, Compass, Link2, Square, Timer } from 'lucide-react';
import { resolveStrengthLoadLabel } from '../../technical/rmTableModel';
import { formatSeconds, isHiitMode, isInOutMode, isStepped, reduceRunBlock, runText, stepText } from '../../../engine/core/runSteps';
import { intensityUnit } from '../../../engine/core/pbIntensity';
import { normalizeWorkoutToV2, restTextOf } from '../workoutAdapter';
import ApproachDiagram from './ApproachDiagram';
import FootPatternDiagram from './FootPatternDiagram';
import RunVisual from './RunVisual';
import { InOutZoneDiagram, MarkerTrackDiagram } from './TrackMiniDiagram';
import {
  resolveGenderSpec,
  pctText,
  resolveRunTargets,
  resolveTechMarkHint,
} from '../workoutFormatter';
import { BLOCK_TYPES, summarizeWorkoutPlan } from '../workoutModel';
import { moveDose } from '../moves';
import { DOSE_UNIT } from '../strengthLoad';

function readBlockChecks(storageKey) {
  if (!storageKey) return {};
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch {
    return {};
  }
}

/** 沒有 PB 或 MAS 時，用幾成力告訴選手怎麼跑 */
export function effortTextOf(step) {
  const lo = Number(step?.lowPct) || 0;
  const hi = Math.max(lo, Number(step?.highPct) || lo);
  if (!lo) return '用感覺跑';
  if (lo >= 95) return '全力跑';
  const a = Math.floor(lo / 10);
  const b = Math.min(10, Math.ceil(hi / 10));
  return a >= b ? `約 ${a} 成力` : `約 ${a}–${b} 成力`;
}

function RunTarget({ rx, step, small = false }) {
  if (!rx) return null;
  if (rx.isPendingBaseline) {
    return <span className="font-bold text-sand">{effortTextOf(step)}</span>;
  }
  const size = small ? 'text-base' : 'text-xl';
  return (
    <span className={`font-scoreboard ${size} font-extrabold tabular-nums text-track`}>
      {rx.repTarget}
    </span>
  );
}

/** 休息時間做成醒目的小標籤，選手在操場一眼看得到 */
export function RestChip({ text }) {
  if (!text) return null;
  const continuous = /連續|CONTINUOUS/i.test(text);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 font-mono text-[0.6875rem] font-bold ${
        continuous
          ? 'border-turf/35 bg-turf-tint text-turf'
          : 'border-line bg-surface text-ink'
      }`}
    >
      <Timer className="h-3 w-3 shrink-0 text-track" />
      {text}
    </span>
  );
}

/** 跑步區塊：標準間歇一個目標，分段課每段各自的目標，支援 In-and-Out 色帶與標誌物示意圖 */
function RunBlockBody({ block, athlete }) {
  const targets = resolveRunTargets(block, athlete);
  const stepped = isStepped(block);
  const inout = isInOutMode(block);
  const hiit = isHiitMode(block);
  const hasMarkers = Boolean(block.markerSetup?.enabled);
  const markerPaceExempt = hasMarkers && block.markerSetup?.paceExempt !== false;
  const noOne = !athlete?.id; // 沒指定選手：只寫內容，不寫目標秒數
  const [first] = targets;
  const unitOf = (step) => `${pctText(step)}${intensityUnit(step.mode, athlete)}`;
  const pendingReasons = !noOne && !markerPaceExempt && !inout
    ? [...new Set(targets.map((t) => t.rx?.isPendingBaseline && t.rx?.pendingReason).filter(Boolean))]
    : [];
  const restLabel = restTextOf(block);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <span className="text-sm font-extrabold text-ink">
          {runText(block)}
        </span>
        {!stepped && !noOne && (
          markerPaceExempt || inout ? (
            first?.step ? (
              <span className="font-mono text-xs font-extrabold text-track">
                EFFORT {pctText(first.step)}%
              </span>
            ) : null
          ) : (
            <RunTarget rx={first?.rx} step={first?.step} />
          )
        )}
      </div>
      <RunVisual block={block} athlete={athlete} />
      {inout && <InOutZoneDiagram zones={block.zones} />}
      {hasMarkers && <MarkerTrackDiagram setup={block.markerSetup} compact />}
      {!stepped && first && !first.step.load && (
        <div className="font-mono text-[0.6875rem] text-muted">
          {inout || hiit ? `INTENSITY ${unitOf(first.step)}` : `強度 ${unitOf(first.step)}`}
        </div>
      )}
      {stepped && (
        <ul className="space-y-1">
          {targets.map(({ step, rx }, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-1 border-b border-line/50 pb-1 last:border-b-0 last:pb-0">
              <span className="text-ink">
                <strong className="font-bold">{i + 1}. {stepText(step)}</strong>{' '}
                {!step.load && <span className="font-mono text-[0.6875rem] text-muted">{unitOf(step)}</span>}
              </span>
              {!noOne && <RunTarget rx={rx} step={step} small />}
            </li>
          ))}
        </ul>
      )}
      {!stepped && !markerPaceExempt && !inout && first?.rx && !first.rx.loaded && !first.rx.isPendingBaseline && (
        <div className="font-mono text-[0.6875rem] text-muted">
          {first.rx.sprintView ? (
            <strong className="text-track">{first.rx.speedMsText}</strong>
          ) : (
            <>200m {first.rx.t200Text} ｜ 400m <strong className="text-track">{first.rx.t400Text}</strong> ｜ km {first.rx.kmText}</>
          )}
        </div>
      )}
      {pendingReasons.length > 0 && (
        <div className="rounded-xs border border-sand/35 bg-sand-tint px-2 py-1 text-[0.6875rem] text-sand">
          你還沒有 {pendingReasons.map((r) => r.replace(/^缺\s*/, '')).join('／')} 成績，先照「幾成力」跑；請教練補上就會算出每趟秒數。
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <RestChip text={restLabel} />
        {block.isNonMotorized && (
          <span className="rounded-xs border border-line bg-paper px-1.5 py-0.5 text-[0.625rem] text-muted">
            無動力跑步機
          </span>
        )}
      </div>
    </div>
  );
}

export default function V2BlockCardList({
  workout,
  athlete,
  readiness = 'normal',
  checkStorageKey = '',
}) {
  const v2 = normalizeWorkoutToV2(workout);
  const fatigued = readiness === 'fatigued';
  const [checkedMap, setCheckedMap] = useState(() => readBlockChecks(checkStorageKey));

  if (!v2 || !Array.isArray(v2.blocks) || v2.blocks.length === 0) return null;
  const sum = summarizeWorkoutPlan(v2);

  const toggleBlock = (blockId) => {
    const next = { ...checkedMap, [blockId]: !checkedMap[blockId] };
    setCheckedMap(next);
    if (checkStorageKey) {
      try {
        localStorage.setItem(checkStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
  };

  return (
    <div className="space-y-2 text-xs num-precision">
      {v2.blocks.map((b, idx) => {
        const skipped = fatigued && b.fatigueRule === 'skip_on_red';
        const done = Boolean(checkedMap[b.id || idx]);
        const typeLabel = BLOCK_TYPES.find((t) => t.id === b.type)?.label || b.type;
        const techHint = b.type === 'tech' ? resolveTechMarkHint(b, athlete) : '';

        return (
          <div
            key={b.id || idx}
            className={`rounded-xs border p-2.5 space-y-1.5 transition ${
              skipped
                ? 'border-sand/40 bg-sand-tint/50 opacity-75'
                : done
                  ? 'border-turf/40 bg-turf-tint/40'
                  : 'border-line bg-paper/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleBlock(b.id || idx)}
                className="flex items-center gap-1.5 text-left font-bold text-ink"
              >
                {done ? (
                  <CheckSquare className="h-3.5 w-3.5 shrink-0 text-turf" />
                ) : (
                  <Square className="h-3.5 w-3.5 shrink-0 text-muted" />
                )}
                <span className={done ? 'line-through text-muted' : ''}>
                  {idx + 1}. {b.title}
                </span>
              </button>
              <span className="rounded-xs border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] text-muted">
                {typeLabel}
              </span>
            </div>

            {skipped ? (
              <div className="text-[0.6875rem] font-bold text-sand">
                今天比較累，這段跳躍先不做，改做輕的腳踝動作。
              </div>
            ) : b.type === 'run' ? (
              <RunBlockBody block={fatigued && b.fatigueRule === 'reduce' ? reduceRunBlock(b) : b} athlete={athlete} />
            ) : b.type === 'strength' ? (
              <ul className="space-y-1">
                {(b.items || []).filter((it) => it.name).map((it, i) => {
                  const sets = fatigued && b.fatigueRule === 'reduce' ? Math.max(1, Math.round(it.sets * 0.75)) : it.sets;
                  const unit = it.measureMode === 'per_side' ? '/邊' : DOSE_UNIT[it.measureMode] || '下';
                  return (
                    <li key={it.id || i} className="flex flex-wrap items-center justify-between gap-1 border-b border-line/50 pb-1 last:border-b-0 last:pb-0">
                      <span className="font-bold text-ink">
                        {it.pairedWithPrev && <Link2 className="inline h-3 w-3 mr-1 text-track" />}
                        {it.name}
                        {resolveGenderSpec(it, athlete?.sex)}
                        <span className="ml-1.5 font-mono font-normal text-muted">
                          {sets}×{it.pyramidText || `${it.repsValue}${unit}`}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        <span className="rounded-xs bg-surface border border-line px-1.5 py-0.5 font-mono text-[0.6875rem] font-bold text-track">
                          {resolveStrengthLoadLabel(it, athlete)}
                        </span>
                        {Number(it.restSec) > 0 && (
                          <span className="rounded-xs bg-paper border border-line px-1.5 py-0.5 font-mono text-[0.625rem] text-muted">
                            休 {formatSeconds(it.restSec)}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : b.type === 'circuit' ? (
              <div className="space-y-1">
                {b.mode === 'timed' && (
                  <div className="font-mono text-[0.6875rem] font-bold text-track">
                    每站 {b.workSec}s / 休 {b.stationRestSec}s × {b.rounds} 循環（組休 {b.roundRestSec}s）
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {(b.items || []).filter((it) => it.name).map((it, i) => (
                    <span key={it.id || i} className="rounded-xs border border-line bg-surface px-2 py-0.5 text-[0.6875rem] text-ink">
                      {b.mode === 'timed'
                        ? `${i + 1}. ${it.name}${it.equip ? ` (${it.equip})` : ''}`
                        : `${it.name} ${it.sets}×${it.repsText}`}
                    </span>
                  ))}
                </div>
              </div>
            ) : b.type === 'moves' ? (
              <ul className="space-y-0.5">
                {(b.items || []).filter((it) => it.name).map((it, i) => {
                  const key = `${b.id || idx}:${it.id || i}`;
                  const ticked = done || Boolean(checkedMap[key]);
                  return (
                    <li key={key}>
                      <button type="button" aria-pressed={ticked} onClick={() => toggleBlock(key)} className="flex min-h-9 w-full items-start gap-2 py-1 text-left">
                        {ticked ? <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-turf" /> : <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />}
                        <span className="min-w-0 flex-1"><strong className={ticked ? 'text-muted line-through' : 'text-ink'}>{it.name}</strong>{it.cue && <span className="block text-muted">{it.cue}</span>}</span>
                        <span className="shrink-0 font-mono text-ink">{moveDose(it)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : b.type === 'plyo' ? (
              <div className="space-y-1.5">
                {b.markerSetup?.enabled && <MarkerTrackDiagram setup={b.markerSetup} compact />}
                <ul className="space-y-2">
                  {(b.items || []).filter((it) => it.name).map((it, i) => (
                    <li key={it.id || i} className="space-y-1 text-[0.6875rem]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink">{it.name}</span>
                        <span className="font-mono text-muted">
                          {it.sets}×{it.value}{it.unit === 'reps' ? ' 下' : it.unit === 'seconds' ? ' 秒' : it.unit}
                          {Number(it.restSec) > 0 ? ` · 休 ${formatSeconds(it.restSec)}` : ''}
                        </span>
                      </div>
                      {it.footPattern && <FootPatternDiagram pattern={it.footPattern} contacts={it.value} unit={it.unit} athlete={athlete} />}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-1.5">
                {b.markerSetup?.enabled && <MarkerTrackDiagram setup={b.markerSetup} compact />}
                {techHint && (
                  <div className="inline-flex items-center gap-1 rounded-xs bg-track-tint px-2 py-0.5 font-mono text-[0.6875rem] font-bold text-track">
                    <Compass className="h-3 w-3 shrink-0" />
                    {techHint}
                  </div>
                )}
                <ul className="space-y-0.5">
                  {(b.items || []).filter((it) => it.name).map((it, i) => (
                    <li key={it.id || i} className="text-[0.6875rem] text-ink">
                      • <strong>{it.name}</strong>{resolveGenderSpec(it, athlete?.sex)}：{it.sets}×{it.reps}{it.unit}
                      {it.cue ? <span className="text-muted">（{it.cue}）</span> : ''}
                      <ApproachDiagram item={it} block={b} athlete={athlete} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })}

      {(sum.plannedKm > 0 || sum.plannedPvl > 0) && (
        <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-[0.625rem] text-muted">
          <span>預估 {sum.estMinutes} 分鐘</span>
          {sum.plannedKm > 0 && <span>跑量 {sum.plannedKm} km</span>}
          {sum.plannedPvl > 0 && <span>觸地 {sum.totalContacts} 次 · PVL {sum.plannedPvl} WU</span>}
        </div>
      )}
    </div>
  );
}
