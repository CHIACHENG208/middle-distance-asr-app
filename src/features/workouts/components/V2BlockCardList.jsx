import { useState } from 'react';
import { CheckSquare, Compass, Link2, Square, Timer } from 'lucide-react';
import { resolveStrengthLoadLabel } from '../../../domain/workouts/rmTableModel';
import { formatSeconds, isInOutMode, isStepped, runText, stepText } from '../../../engine/core/runSteps';
import { cutCount, isCutWhenTired, isSkippedWhenTired, reduceRunBlock } from '../../../engine/core/fatigueReduction';
import { DEFAULT_TRACK_M, normalizeTrackLength } from '../../../engine/core/trackLaps';
import { useTrackLength } from '../useTrackLength';
import { intensityUnit, resolvePbMode } from '../../../engine/core/pbIntensity';
import { normalizeWorkoutToV2, restTextOf } from '../../../domain/workouts/workoutAdapter';
import { tiredSourceOf } from '../../../domain/workouts/tiredVersion';
import FootPatternDiagram from './FootPatternDiagram';
import LapStrip from './LapStrip';
import MovePictures from './MovePictures';
import RunVisual from './RunVisual';
import TechItemList from './TechItemList';
import { InOutZoneDiagram, MarkerTrackDiagram } from './TrackMiniDiagram';
import {
  resolveGenderSpec,
  pctText,
  resolveRunTargets,
  resolveTechMarkHint,
} from '../../../domain/workouts/workoutFormatter';
import { BLOCK_TYPES, summarizeWorkoutPlan } from '../../../domain/workouts/workoutModel';
import { planDistance, planDistanceText, plannedBlocks } from '../../../domain/workouts/planDistance';
import { jumpEventOf } from '../../../domain/workouts/jumpSession';
import { moveDose } from '../../../domain/workouts/moves';
import { equipText, sameEquip, suppDose } from '../../../domain/workouts/supp';
import { BAND_CHECK, LOOP_CHECK } from '../../../data/exerciseSafety';
import { DOSE_UNIT } from '../../../domain/workouts/strengthLoad';
import { isMixedLine, pictureIdsOf } from '../movePictures';
import { isAsWritten, showsRest } from '../../../domain/workouts/legacyDose';

function readBlockChecks(storageKey) {
  if (!storageKey) return {};
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch {
    return {};
  }
}

/**
 * 還沒有成績、算不出秒數時，告訴選手怎麼跑。
 * 百分比的意思要看是對什麼的百分比：最快速度的 90% 約 9 成力，有氧速度和比賽配速不能這樣換。
 * 有氧速度用說話測試的說法（Woltmann 2015，doi 10.1519/JSC.0000000000000811）；分界 75%、90% 是起始值。
 */
export function effortTextOf(step) {
  const lo = Number(step?.lowPct) || 0;
  const hi = Math.max(lo, Number(step?.highPct) || lo);
  const mode = String(step?.mode || '');
  if (mode === 'ASR') return '比有氧速度快';
  if (!lo) return '用感覺跑';
  if (/^RP|^PB_(400|800|1500|3000|5000)m$/.test(mode)) {
    if (hi >= 95) return '照比賽配速的感覺跑';
    if (!/PB_400m/.test(mode)) return '比比賽配速慢';
  }
  const mid = (lo + hi) / 2;
  if (mode === 'MAS') return mid <= 75 ? '輕鬆跑，還能聊天' : mid <= 90 ? '有點喘，只能講短句' : '很喘，每趟一樣快';
  if (lo >= 95) return hi >= 100 ? '全力跑' : lo === hi ? `${hi}% 力跑` : `${lo}–${hi}% 力跑`;
  const a = Math.floor(lo / 10);
  const b = Math.min(10, Math.ceil(hi / 10));
  return a >= b ? `約 ${a} 成力` : `約 ${a}–${b} 成力`;
}

/** 「待測：MSS（Flying 30m）」改成選手看得懂的一句 */
function missingText(reason) {
  if (/^需重測/.test(reason)) return '測驗成績可能有誤，請教練重測，先照感覺跑。';
  if (/主項不是/.test(reason)) return '你的主項不能換算這堂的秒數，先照感覺跑。';
  const what = reason
    .replace(/^(待測：|缺\s*)/, '')
    .replace('MAS（3000m／2000m／6 分鐘跑）', '有氧測驗')
    .replace('MSS（Flying 30m）', 'Flying 30m')
    .replace(' 或 MAS', '或有氧測驗');
  return `還沒有${what}成績，先照感覺跑。補上成績就會算出秒數。`.replace('成績或有氧測驗成績', '成績或有氧測驗');
}

const SPEED_NAME = { MSS: '最快速度', MAS: '有氧速度', ASR: '速度儲備' };

/** 強度寫成一般人看得懂的話：最快速度的 90–98% */
export function plainIntensity(step, athlete) {
  const unit = intensityUnit(step.mode, athlete).replace(/^%\s*/, '');
  const pct = pctText(step);
  if (!pct) return '';
  return `${SPEED_NAME[unit] || unit.replace(/ PB$/, ' 最佳成績').replace(/^RP(\d+)$/, '$1m 比賽配速')}的 ${pct}%`;
}

function RunTarget({ rx, step, athlete, small = false }) {
  if (!rx) return null;
  if (rx.isPendingBaseline && !step?.hill) {
    return <span className="font-bold text-sand">{effortTextOf({ ...step, mode: resolvePbMode(step.mode, athlete) })}</span>;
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
      className={`inline-flex items-center gap-1 rounded-xs border px-2 py-0.5 font-mono text-xs font-bold ${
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
function RunBlockBody({ block, athlete, trackM = DEFAULT_TRACK_M }) {
  const targets = resolveRunTargets(block, athlete);
  const stepped = isStepped(block);
  const inout = isInOutMode(block);
  const hasMarkers = Boolean(block.markerSetup?.enabled);
  const markerPaceExempt = hasMarkers && block.markerSetup?.paceExempt !== false;
  const noOne = !athlete?.id; // 沒指定選手：只寫內容，不寫目標秒數
  const [first] = targets;
  const pendingReasons = !noOne && !markerPaceExempt && !inout
    ? [...new Set(targets.map((t) => !t.step.hill && t.rx?.isPendingBaseline && t.rx?.pendingReason).filter(Boolean))]
    : [];
  const restLabel = restTextOf(block);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <span className="run-head text-sm font-extrabold text-ink">
          {runText(block)}
        </span>
        {!stepped && !noOne && (
          markerPaceExempt || inout ? (
            first?.step ? (
              <span className="font-mono text-xs font-extrabold text-track">
                用力 {pctText(first.step)}%
              </span>
            ) : null
          ) : (
            <RunTarget rx={first?.rx} step={first?.step} athlete={athlete} />
          )
        )}
      </div>
      <RunVisual block={block} athlete={athlete} />
      {inout && <InOutZoneDiagram zones={block.zones} />}
      {hasMarkers && <MarkerTrackDiagram setup={block.markerSetup} compact />}
      {!stepped && first && !first.step.load && (
        <div className="font-mono text-xs text-muted">
          {plainIntensity(first.step, athlete)}
        </div>
      )}
      {block.restUnknown && block.compoundText
        ? <ul className="space-y-0.5 text-ink">{block.compoundText.split('；').map((x) => <li key={x}>{x}</li>)}</ul>
        : !block.restUnknown && block.cue && <p className="text-ink">{block.cue}</p>}
      {stepped && (
        <ul className="space-y-1">
          {targets.map(({ step, rx }, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-1 border-b border-line/50 pb-1 last:border-b-0 last:pb-0">
              <span className="text-ink">
                <strong className="font-bold">{i + 1}. {stepText(step)}</strong>{' '}
                {!step.load && <span className="text-xs text-muted">{plainIntensity(step, athlete)}</span>}
              </span>
              {!noOne && <RunTarget rx={rx} step={step} athlete={athlete} small />}
              {!noOne && !markerPaceExempt && !inout && step.kind !== 'float' && <div className="w-full"><LapStrip rx={rx} step={step} trackM={trackM} small /></div>}
            </li>
          ))}
        </ul>
      )}
      {!stepped && !markerPaceExempt && !inout && !noOne && first && <LapStrip rx={first.rx} step={first.step} trackM={trackM} />}
      {pendingReasons.length > 0 && (
        <div className="rounded-xs border border-sand/35 bg-sand-tint px-2 py-1 text-xs text-sand">
          {pendingReasons.map((r) => <p key={r}>{missingText(r)}</p>)}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <RestChip text={restLabel} />
        {block.isNonMotorized && (
          <span className="rounded-xs border border-line bg-paper px-1.5 py-0.5 text-xs text-muted">
            無動力跑步機
          </span>
        )}
      </div>
    </div>
  );
}

const hasMovePicture = (it) => Boolean(it?.name) && pictureIdsOf(it).length > 0;

export default function V2BlockCardList({
  workout,
  athlete,
  readiness = 'normal',
  checkStorageKey = '',
  trackM: trackMProp = null,
}) {
  const ownTrackM = useTrackLength();
  const trackM = trackMProp ? normalizeTrackLength(trackMProp) : ownTrackM;
  const fatigued = readiness === 'fatigued';
  const v2 = fatigued ? tiredSourceOf(workout) : normalizeWorkoutToV2(workout);
  const [checkedMap, setCheckedMap] = useState(() => readBlockChecks(checkStorageKey));
  // 只有選手自己的課表能打勾；只有一段的課，上面已經有「練完了」，不再放第二個勾

  if (!v2 || !Array.isArray(v2.blocks) || v2.blocks.length === 0) return null;
  const sum = summarizeWorkoutPlan(fatigued ? { ...v2, blocks: plannedBlocks(v2, true) } : v2); // 減量的日子，時間也跟著減
  const distance = planDistanceText(planDistance(workout, athlete, { fatigued }));
  const single = v2.blocks.length === 1;
  const canTick = Boolean(checkStorageKey) && !single;
  const canTickMoves = Boolean(checkStorageKey);
  const firstBand = v2.blocks.find((b) => b.type === 'supp' && (b.items || []).some((it) => it.name && it.equip));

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
    <div className="space-y-2 text-sm num-precision">
      {v2.tiredNote && <p className="font-bold text-sand">{v2.tiredNote}</p>}
      {v2.blocks.map((b, idx) => {
        const skipped = fatigued && isSkippedWhenTired(b);
        const done = Boolean(checkedMap[b.id || idx]);
        const typeLabel = b.type === 'supp' ? '補強' : jumpEventOf(b)?.label || BLOCK_TYPES.find((t) => t.id === b.type)?.label || b.type;
        const techHint = b.type === 'tech' ? resolveTechMarkHint(b, athlete) : '';

        return (
          <div
            key={b.id || idx}
            className={`space-y-1.5 ${single && !skipped ? '' : 'rounded-xs border p-3'} ${
              skipped
                ? 'border-sand/40 bg-sand-tint/50 opacity-75'
                : done
                  ? 'border-turf/40 bg-turf-tint/40'
                  : single ? '' : 'border-line bg-paper/70'
            }`}
          >
            {!single && (
              <div className="flex items-center justify-between gap-2">
                {canTick ? (
                  <button type="button" aria-pressed={done} onClick={() => toggleBlock(b.id || idx)} className="-my-1 flex min-h-11 flex-1 items-center gap-2 text-left font-bold text-ink">
                    {done ? <CheckSquare className="h-5 w-5 shrink-0 text-turf" /> : <Square className="h-5 w-5 shrink-0 text-muted" />}
                    <span className={done ? 'text-muted line-through' : ''}>{idx + 1}. {b.title}</span>
                  </button>
                ) : <span className="font-bold text-ink">{idx + 1}. {b.title}</span>}
                {typeLabel !== b.title && <span className="shrink-0 text-xs text-muted">{typeLabel}</span>}
              </div>
            )}

            {skipped ? (
              <div className="text-xs font-bold text-sand">
                {b.skipText || '今天比較累，這段跳躍先不做，改做輕的腳踝動作。'}
              </div>
            ) : b.type === 'run' ? (
              <RunBlockBody block={fatigued && isCutWhenTired(b) ? reduceRunBlock(b) : b} athlete={athlete} trackM={trackM} />
            ) : b.type === 'strength' ? (
              <ul className="space-y-1">
                {(b.items || []).filter((it) => it.name).map((it, i) => {
                  const sets = fatigued && isCutWhenTired(b) ? cutCount(it.sets) : it.sets;
                  const unit = it.measureMode === 'per_side' ? '/邊' : DOSE_UNIT[it.measureMode] || '下';
                  return (
                    <li key={it.id || i} className="flex flex-wrap items-center justify-between gap-1 border-b border-line/50 pb-1 last:border-b-0 last:pb-0">
                      <span className="font-bold text-ink">
                        {it.pairedWithPrev && <Link2 className="inline h-3 w-3 mr-1 text-track" />}
                        {it.name}
                        {resolveGenderSpec(it, athlete?.sex)}
                        {!isAsWritten(it) && <span className="ml-1.5 font-mono font-normal text-muted">
                          {sets}×{it.pyramidText || `${it.repsValue}${unit}`}
                        </span>}
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        {!(it.loadUnknown && it.loadMode === 'bodyweight') && <span className="rounded-xs bg-surface border border-line px-1.5 py-0.5 font-mono text-xs font-bold text-track">
                          {resolveStrengthLoadLabel(it, athlete)}
                        </span>}
                        {showsRest(it) && (
                          <span className="rounded-xs bg-paper border border-line px-1.5 py-0.5 font-mono text-xs text-muted">
                            休 {formatSeconds(it.restSec)}
                          </span>
                        )}
                      </span>
                      {(it.tempo || it.cue) && <span className="w-full text-muted">{[it.tempo, it.cue].filter(Boolean).join('；')}</span>}
                      {hasMovePicture(it) && <div className="w-full"><MovePictures item={it} block={b} athlete={athlete} drawn={Boolean(it.exerciseId)} /></div>}
                    </li>
                  );
                })}
              </ul>
            ) : b.type === 'circuit' ? (
              <div className="space-y-1">
                {b.mode === 'timed' && (
                  <div className="font-mono text-xs font-bold text-track">
                    {b.restUnknown ? `每站 ${b.workSec} 秒，做 ${b.rounds} 圈` : `每站 ${b.workSec} 秒，休 ${b.stationRestSec} 秒，做 ${b.rounds} 圈，圈間休 ${formatSeconds(b.roundRestSec)}`}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {(b.items || []).filter((it) => it.name).map((it, i) => (
                    <span key={it.id || i} className="rounded-xs border border-line bg-surface px-2 py-0.5 text-xs text-ink">
                      {b.mode === 'timed'
                        ? `${i + 1}. ${it.name}${it.equip ? ` (${it.equip})` : ''}`
                        : isAsWritten(it) ? it.name : `${it.name} ${it.sets}×${it.repsText}`}
                    </span>
                  ))}
                </div>
                {(b.items || []).filter(hasMovePicture).map((it, i) => (
                  <div key={it.id || i} className="space-y-1 pt-1">
                    {!isMixedLine(it) && <div className="text-xs font-bold text-ink">{it.name}</div>}
                    <MovePictures item={it} block={b} athlete={athlete} drawn={Boolean(it.exerciseId)} />
                  </div>
                ))}
              </div>
            ) : b.type === 'moves' || b.type === 'supp' ? (
              <ul className="space-y-0.5">
                {(b.items || []).some((it) => it.equip) && <li className="text-xs text-muted">{sameEquip(b.items) && <strong className="mr-1.5 text-ink">{sameEquip(b.items)}</strong>}{b === firstBand && (b.items.some((it) => it.equip === 'band') ? BAND_CHECK : LOOP_CHECK)}</li>}
                {(b.items || []).filter((it) => it.name).map((it, i) => {
                  const key = `${b.id || idx}:${it.id || i}`;
                  const ticked = done || Boolean(checkedMap[key]);
                  return (
                    <li key={key}>
                      <button type="button" disabled={!canTickMoves} aria-pressed={canTickMoves ? ticked : undefined} onClick={() => toggleBlock(key)} className="flex min-h-11 w-full items-start gap-2 py-2 text-left">
                        {canTickMoves && (ticked ? <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-turf" /> : <Square className="mt-0.5 h-5 w-5 shrink-0 text-muted" />)}
                        <span className="min-w-0 flex-1"><strong className={ticked ? 'text-muted line-through' : 'text-ink'}>{it.name}</strong>{equipText(it) && !sameEquip(b.items) && <span className="ml-1.5 text-muted">{equipText(it)}</span>}{it.cue && <span className="block text-muted">{it.cue}</span>}</span>
                        <span className="shrink-0 font-mono text-ink">{b.type === 'supp' ? suppDose(it, fatigued && isCutWhenTired(b)) : moveDose(it)}</span>
                      </button>
                      {b.type === 'supp' && hasMovePicture(it) && <div className="pb-2"><MovePictures item={it} block={b} athlete={athlete} /></div>}
                    </li>
                  );
                })}
              </ul>
            ) : b.type === 'plyo' ? (
              <div className="space-y-1.5">
                {b.markerSetup?.enabled && <MarkerTrackDiagram setup={b.markerSetup} compact />}
                <ul className="space-y-2">
                  {(b.items || []).filter((it) => it.name).map((it, i) => (
                    <li key={it.id || i} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink">{it.name}</span>
                        <span className="shrink-0 font-mono text-muted">
                          {[!isAsWritten(it) && `${it.sets}×${it.value}${it.unit === 'reps' ? ' 下' : it.unit === 'seconds' ? ' 秒' : it.unit}`, showsRest(it) && `休 ${formatSeconds(it.restSec)}`].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      {it.cue && <p className="text-muted">{it.cue}</p>}
                      {it.footPattern && <FootPatternDiagram pattern={it.footPattern} contacts={it.value} unit={it.unit} athlete={athlete} />}
                      <MovePictures item={it} block={b} athlete={athlete} drawn={Boolean(it.footPattern || it.exerciseId)} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-1.5">
                {b.markerSetup?.enabled && <MarkerTrackDiagram setup={b.markerSetup} compact />}
                {techHint && (
                  <div className="inline-flex items-center gap-1 rounded-xs bg-track-tint px-2 py-0.5 font-mono text-xs font-bold text-track">
                    <Compass className="h-3 w-3 shrink-0" />
                    {techHint}
                  </div>
                )}
                <TechItemList block={b} athlete={athlete} reduced={fatigued && isCutWhenTired(b)} />
              </div>
            )}
          </div>
        );
      })}

      {v2.restNote && <RestChip text={v2.restNote} />}

      {(distance || sum.types.includes('run') || sum.plannedKm > 0 || sum.plannedPvl > 0 || sum.takeoffs > 0) && (
        <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-xs text-muted">
          <span>大約 {sum.estMinutes} 分鐘</span>
          {distance && <span>{distance}</span>}
          {sum.takeoffs > 0 && <span>起跳 {sum.takeoffs} 次</span>}
          {sum.plannedPvl > 0 && <span>觸地 {sum.totalContacts} 次</span>}
        </div>
      )}
    </div>
  );
}
