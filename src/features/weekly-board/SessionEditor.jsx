import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import useGlassLens from '../../components/common/useGlassLens';
import { Lock, Trash2 } from 'lucide-react';
import { SESSION_LABEL_OPTIONS } from '../../data/defaultWeeklyPlan';
import WeeklyBlockEditorRow from '../../components/weekly/WeeklyBlockEditorRow';
import { labelOfStart } from '../../engine/core/periodization/planReader';
import { nameOfAll, titleOfItems, whenOf } from '../../engine/core/periodization/suggestions';
import { resolvePlanWorkout } from '../../domain/workouts/planBlocks';
import { moveBlock } from './moveBlock';

const ADD = [['warmup', '熱身'], ['main', '主課'], ['strength', '肌力／跳躍'], ['aux', '輔助'], ['cooldown', '收操']];

function Option({ o, onPick }) {
  return (
    <li>
      <button type="button" onClick={onPick} className="w-full rounded-xs border border-line bg-surface p-2.5 text-left hover:border-track">
        <span className="flex items-baseline justify-between gap-2"><strong className="text-ink">{titleOfItems(o.items)}</strong><span className="shrink-0 font-bold text-track">用這個</span></span>
        <span className="block leading-relaxed text-ink">{nameOfAll(o.items)}</span>
        <span className="block text-muted">{o.why}</span>
      </button>
    </li>
  );
}

/** 換一堂：系統算的和課表庫現有的分開列 */
function SwapTab({ planner, index, hasItems, onPick, onOpenLibrary }) {
  const options = useMemo(() => planner.swap(index),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planner.board, planner.env, index]);
  const none = !options.system.length && !options.library.length;
  return (
    <div className="space-y-3">
      {none && <p className="leading-relaxed text-muted">{!planner.ready ? '先勾選手，才知道要照哪個項目和年級建議。也可以直接從課表庫挑。' : hasItems ? '換成其他課都會讓間隔不夠或量過多，維持現在的安排就好。' : '這週的量已經夠了，這個時段建議休息。想排也可以自己從課表庫挑。'}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {options.system.length > 0 && <div><h4 className="mb-1.5 font-bold text-muted">依目前進度算的</h4><ul className="space-y-1.5">{options.system.map((o) => <Option key={nameOfAll(o.items)} o={o} onPick={() => onPick(o.changes)} />)}</ul></div>}
        {options.library.length > 0 && <div><h4 className="mb-1.5 font-bold text-muted">課表庫裡適合的</h4><ul className="space-y-1.5">{options.library.map((o) => <Option key={o.workoutId} o={o} onPick={() => onPick(o.changes)} />)}</ul></div>}
      </div>
      <button type="button" onClick={onOpenLibrary} className="min-h-11 w-full rounded-xs border border-line bg-surface font-bold text-ink">打開課表庫自己挑</button>
    </div>
  );
}

function MoveTab({ planner, index, onMove }) {
  const moves = useMemo(() => planner.moves(index),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planner.board, planner.env, index]);
  return (
    <ul className="grid gap-1.5 md:grid-cols-2">
      {moves.map((m) => (
        <li key={m.j}>
          <button type="button" disabled={m.tooLong} onClick={() => onMove(m)} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xs border px-3 py-1.5 text-left disabled:opacity-40 ${m.ok ? 'border-line bg-surface' : 'border-sand/40 bg-sand-tint'}`}>
            <span><strong className="font-mono text-ink">{whenOf(m.slot)}</strong> <span className="text-muted">{m.withLabel ? `和「${m.withLabel}」對調` : '空著'}</span></span>
            <span className={`shrink-0 font-bold ${m.ok ? 'text-turf' : 'text-sand'}`}>{m.tooLong ? '時間不夠' : m.better ? '間隔更好' : m.ok ? '可以' : '間隔不夠'}</span>
          </button>
        </li>
      ))}
      {!moves.length && <li className="text-muted">沒有其他時段可以移。</li>}
    </ul>
  );
}

/** 點開一堂之後的操作，全部集中在這堂課下面 */
export default function SessionEditor({ planner, index, slot, session, athletes, workouts, workoutMap, onPatchSession, onPatchBlocks, onRemove, onCreateBlank, onApply, onMove, onOpenPicker, onSaveWorkout, warmups = [], cooldowns = [], supps = [], onSaveText }) {
  const hasItems = planner.board.contents[index]?.length > 0;
  const [tab, setTab] = useState('swap');
  const tabs = [['swap', hasItems ? '換一堂' : '選一堂'], ...(session ? [['edit', '改內容']] : []), ...(hasItems ? [['move', '移到別天']] : [])];
  const shown = tabs.some(([id]) => id === tab) ? tab : 'swap';
  const blocks = session?.blocks || [];
  // 換順序之後，畫面和焦點跟著剛移動的那一項，可以連按好幾下
  const listRef = useRef(null);
  const moved = useRef(null);
  useLayoutEffect(() => {
    if (!moved.current) return;
    const { id, dir } = moved.current;
    moved.current = null;
    const row = [...(listRef.current?.children || [])].find((el) => el.dataset.block === id);
    if (!row) return;
    const button = [dir, -dir].map((d) => row.querySelector(`[data-move="${d}"]`)).find((b) => b && !b.disabled);
    button?.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }, [session?.blocks]);
  const { containerRef, lens } = useGlassLens(tabs.findIndex(([id]) => id === shown));

  return (
    <div className="space-y-3 px-3 pb-3 pt-1 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div ref={containerRef} role="tablist" className="page-tabs liquid-glass relative flex min-w-0 flex-1 basis-60 rounded-full p-1">
          {lens}
          {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={shown === id} onClick={() => setTab(id)} data-lens-item className={`glass-item relative z-10 min-h-10 flex-1 rounded-full px-2 text-sm font-bold ${shown === id ? 'text-ink' : 'text-muted'}`}>{label}</button>)}
        </div>
        {session ? (
          <div className="flex gap-1.5">
            <button type="button" aria-pressed={!session.auto} onClick={() => onPatchSession({ auto: !session.auto })} title={session.auto ? '重排時會換新' : '重排時會保留'} className={`inline-flex min-h-10 items-center gap-1 rounded-xs border bg-surface px-2.5 font-bold ${session.auto ? 'border-line text-muted' : 'border-ink text-ink'}`}>
              {session.auto ? <>可重排</> : <><Lock className="h-3 w-3" />固定</>}
            </button>
            <button type="button" aria-label="刪掉這堂" onClick={onRemove} className="btn-risk flex h-10 w-10 items-center justify-center rounded-xs border border-line bg-surface text-muted hover:text-track"><Trash2 className="h-4 w-4" /></button>
          </div>
        ) : <button type="button" onClick={() => { onCreateBlank(); setTab('edit'); }} className="min-h-10 rounded-xs border border-line bg-surface px-3 font-bold text-ink">自己寫</button>}
      </div>

      {shown === 'swap' && <SwapTab planner={planner} index={index} hasItems={hasItems} onPick={onApply} onOpenLibrary={onOpenPicker} />}
      {shown === 'move' && <MoveTab planner={planner} index={index} onMove={onMove} />}
      {shown === 'edit' && session && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 font-bold text-muted">開始
              <input type="time" aria-label="開始時間" value={slot.start} onChange={(e) => e.target.value && onPatchSession({ startTime: e.target.value, periodLabel: labelOfStart(e.target.value), auto: false })} className="h-10 rounded-xs border border-line bg-surface px-1.5 font-mono font-bold text-ink" />
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold text-muted">名稱
              <select aria-label="時段名稱" value={session.periodLabel} onChange={(e) => onPatchSession({ periodLabel: e.target.value, startTime: slot.start, auto: false })} className="h-10 rounded-xs border border-line bg-surface px-1.5 font-bold text-ink">
                {SESSION_LABEL_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <div ref={listRef} className="space-y-2">
          {blocks.map((blk, i) => (
            <WeeklyBlockEditorRow
              key={blk.id} blk={blk} selectedWk={resolvePlanWorkout(blk, workoutMap)} athletes={athletes} workouts={workouts} onSaveWorkout={onSaveWorkout}
              canRemove={blocks.length > 1}
              position={{ no: i + 1, first: i === 0, last: i === blocks.length - 1 }}
              onMove={(dir) => {
                moved.current = { id: blk.id, dir };
                onPatchBlocks((bs) => moveBlock(bs, blk.id, dir));
              }}
              onChange={(patch) => onPatchBlocks((bs) => bs.map((b, k) => (k === i ? { ...b, ...patch } : b)))}
              onRemove={() => onPatchBlocks((bs) => bs.filter((_, k) => k !== i))}
              onOpenPicker={() => onOpenPicker(i)}
              quick={{ warmup: warmups, cooldown: cooldowns, aux: supps }[blk.category] || []}
              onSaveText={() => onSaveText?.(i, blk)}
            />
          ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted">加：</span>
            {ADD.map(([cat, label]) => <button key={cat} type="button" onClick={() => onPatchBlocks((bs) => [...bs, cat])} className="min-h-10 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink">＋{label}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}
