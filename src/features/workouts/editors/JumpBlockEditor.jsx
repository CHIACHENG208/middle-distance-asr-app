import { useState } from 'react';
import { ArrowDown, ArrowUp, Minus, Plus, Trash2 } from 'lucide-react';
import { EXERCISES, toItem } from '../../../data/exerciseLibrary';
import useListMove from '../../../components/common/useListMove';
import NumberInput from '../../../components/common/NumberInput';
import ApproachDiagram from '../components/ApproachDiagram';
import FootPatternFields from './FootPatternFields';
import { eventOfItem } from '../../../domain/workouts/approachVisual';
import {
  BAR_BELOW_CHOICES, JUMP_EVENTS, JUMP_TEMPLATES, REST_CHOICES, isJumpItem, jumpEventOf, switchJumpEvent, takeoffsOf, techMinutes, techUnit, templateItems,
} from '../../../domain/workouts/jumpSession';

const chip = (on) => `min-h-10 shrink-0 rounded-xs border px-3 font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`;
const input = 'h-10 rounded-xs border border-line bg-surface px-2 text-ink';
const step = 'flex h-10 w-10 items-center justify-center rounded-xs border border-line bg-surface text-ink disabled:opacity-40';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || lo)));

function Counter({ label, value, unit, onChange }) {
  const n = clamp(value, 1, 50);
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`${label}減一`} disabled={n <= 1} onClick={() => onChange(n - 1)} className={step}><Minus className="h-3.5 w-3.5" /></button>
      <span className="min-w-[3rem] text-center text-sm font-bold text-ink"><span className="font-mono">{n}</span> {unit}</span>
      <button type="button" aria-label={`${label}加一`} disabled={n >= 50} onClick={() => onChange(n + 1)} className={step}><Plus className="h-3.5 w-3.5" /></button>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-14 shrink-0 pt-3 text-muted">{label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

function BarFields({ item, onChange }) {
  const { bar } = item;
  const set = (partial) => onChange({ bar: { ...bar, ...partial } });
  return (
    <Row label="桿高">
      <button type="button" aria-pressed={!bar} onClick={() => onChange({ bar: undefined })} className={chip(!bar)}>不過桿</button>
      <button type="button" aria-pressed={bar?.mode === 'below'} onClick={() => onChange({ bar: { mode: 'below', cm: 15, rise: bar?.rise } })} className={chip(bar?.mode === 'below')}>比最佳低</button>
      <button type="button" aria-pressed={bar?.mode === 'fixed'} onClick={() => onChange({ bar: { mode: 'fixed', cm: 130, rise: bar?.rise } })} className={chip(bar?.mode === 'fixed')}>固定高度</button>
      {bar && (
        <div className="flex w-full flex-wrap items-center gap-1.5">
          {bar.mode === 'below' && BAR_BELOW_CHOICES.map((cm) => <button key={cm} type="button" aria-pressed={bar.cm === cm} onClick={() => set({ cm })} className={chip(bar.cm === cm)}>{cm} 公分</button>)}
          {bar.mode === 'fixed' && <label className="inline-flex items-center gap-1.5 text-muted"><NumberInput min="50" max="250" aria-label="桿高公分" value={bar.cm} onChange={(e) => set({ cm: Number(e.target.value) || 0 })} className={`${input} w-20 text-center font-mono font-bold`} />公分</label>}
          {Number(item.sets) > 1 && <label className="inline-flex items-center gap-1.5 text-muted">每組升<NumberInput min="0" max="20" aria-label="每組升高公分" value={bar.rise || 0} onChange={(e) => set({ rise: Number(e.target.value) || 0 })} className={`${input} w-16 text-center font-mono`} />公分</label>}
          {bar.mode === 'below' && <span className="w-full text-muted">選手資料有填跳高最佳成績，就會看到自己的桿高。</span>}
        </div>
      )}
    </Row>
  );
}

function JumpItem({ item, index, count, block, event, onChange, onMove, onRemove }) {
  const own = eventOfItem(item, block); // 跑姿動作沒有助跑、桿高
  const jumps = isJumpItem(item, block);
  const steps = String(item.approachSteps || '');
  const unit = techUnit(item.unit);
  const choices = JUMP_EVENTS.find((e) => e.id === own)?.steps || event.steps;
  return (
    <li data-row={item.id} className="space-y-2.5 rounded-xs border border-line bg-surface p-2.5">
      <div className="flex items-center gap-1">
        <span className="w-5 shrink-0 text-center font-mono font-bold text-muted">{index + 1}</span>
        <input type="text" aria-label={`第 ${index + 1} 個動作`} value={item.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="動作名稱" className={`${input} min-w-0 flex-1 text-sm font-bold`} />
        {[['上移', ArrowUp, () => onMove(-1), index === 0], ['下移', ArrowDown, () => onMove(1), index === count - 1], ['刪除', Trash2, onRemove, false]].map(([label, Icon, run, off]) => (
          <button key={label} type="button" aria-label={`${label}${item.name || `第 ${index + 1} 個動作`}`} disabled={off} onClick={run} className="flex h-10 w-8 shrink-0 items-center justify-center text-muted hover:text-track disabled:opacity-30"><Icon className="h-4 w-4" /></button>
        ))}
      </div>
      <ApproachDiagram item={item} block={block} />
      <Row label="做幾次">
        <Counter label="組數" value={item.sets} unit="組" onChange={(sets) => onChange({ sets })} />
        <Counter label="次數" value={item.reps} unit={unit} onChange={(reps) => onChange({ reps })} />
      </Row>
      {own && (
        <Row label="助跑">
          <button type="button" aria-pressed={!steps} onClick={() => onChange({ approachSteps: '' })} className={chip(!steps)}>不助跑</button>
          {choices.map((s) => <button key={s} type="button" aria-pressed={steps === s} onClick={() => onChange({ approachSteps: s })} className={chip(steps === s)}>{s}{s === '全程' ? '' : ' 步'}</button>)}
          <input type="text" aria-label="其他助跑步數" value={choices.includes(steps) ? '' : steps} onChange={(e) => onChange({ approachSteps: e.target.value })} placeholder="其他，如 6–8" className={`${input} w-28`} />
        </Row>
      )}
      {own === 'highJump' && jumps && <BarFields item={item} onChange={onChange} />}
      <Row label={`每${unit === '趟' ? '趟' : '次'}休息`}>
        <button type="button" aria-pressed={!item.restSec} onClick={() => onChange({ restSec: undefined })} className={chip(!item.restSec)}>不指定</button>
        {REST_CHOICES.map((sec) => <button key={sec} type="button" aria-pressed={item.restSec === sec} onClick={() => onChange({ restSec: sec })} className={chip(item.restSec === sec)}>{sec / 60} 分</button>)}
      </Row>
      {own === 'tripleJump' && !steps && <FootPatternFields item={{ ...item, once: true }} onChange={onChange} />}
      <div className="flex flex-wrap items-center gap-2">
        <input type="text" aria-label="提醒" value={item.cue || ''} onChange={(e) => onChange({ cue: e.target.value })} placeholder="給選手的提醒（可不填）" className={`${input} min-w-[12rem] flex-1`} />
        {own && <label className="inline-flex min-h-10 items-center gap-1.5 text-ink"><input type="checkbox" checked={jumps} onChange={(e) => onChange({ noJump: !e.target.checked, ...(e.target.checked ? {} : { bar: undefined }) })} className="h-4 w-4 accent-track" />會起跳（算起跳次數）</label>}
      </div>
    </li>
  );
}

/** 跳高、跳遠、三級跳開課表：選項目、點範本或動作，再調助跑、桿高、休息 */
export default function JumpBlockEditor({ block, onChange }) {
  const event = jumpEventOf(block);
  const items = block.items || [];
  const named = items.filter((it) => String(it.name || '').trim());
  const [adding, setAdding] = useState(false);
  const listRef = useListMove();
  const setItems = (next) => onChange({ ...block, items: next });
  const patch = (i, partial) => setItems(items.map((it, k) => (k === i ? { ...it, ...partial } : it)));
  const move = (i, dir) => {
    const next = [...items];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    setItems(next);
  };
  const library = EXERCISES.filter((x) => x.pattern === event.pattern);
  const groups = [['會起跳', library.filter((x) => !x.noJump)], ['只跑或分解', library.filter((x) => x.noJump)]];
  const showLibrary = adding || !named.length;

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="wk-seg flex rounded-full p-1" role="group" aria-label="項目">
        {JUMP_EVENTS.map((e) => <button key={e.id} type="button" aria-pressed={e.id === event.id} onClick={() => onChange(switchJumpEvent(block, e.id))} className={`min-h-10 flex-1 rounded-full font-bold ${e.id === event.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{e.label}</button>)}
      </div>

      {named.length > 0 && (
        <p className="rounded-xs border border-line bg-surface px-3 py-2 text-sm font-bold text-ink">起跳 <span className="font-mono text-track">{takeoffsOf(block)}</span> 次<span className="font-normal text-muted">，約 {techMinutes(block)} 分鐘</span></p>
      )}

      {!named.length && (
        <div className="space-y-1.5">
          <h4 className="font-bold text-ink">從範本開始</h4>
          <div className="grid grid-cols-2 gap-1.5">
            {JUMP_TEMPLATES[event.id].map((t) => (
              <button key={t.id} type="button" onClick={() => setItems(templateItems(t))} className="min-h-14 rounded-xs border border-line bg-surface px-3 py-2 text-left hover:border-track">
                <strong className="block text-sm text-ink">{t.label}</strong><span className="text-muted">{t.note}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {named.length > 0 && (
        <ol ref={listRef} className="space-y-2">
          {items.map((it, i) => (
            <JumpItem key={it.id || i} item={it} index={i} count={items.length} block={block} event={event} onChange={(p) => patch(i, p)} onMove={(d) => move(i, d)} onRemove={() => setItems(items.filter((_, k) => k !== i))} />
          ))}
        </ol>
      )}

      {named.length > 0 && (
        <button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track">{adding ? '收起動作' : '加動作'}</button>
      )}
      {showLibrary && (
        <div className="space-y-2.5">
          {groups.filter(([, list]) => list.length).map(([title, list]) => (
            <div key={title} className="space-y-1.5">
              <h4 className="font-bold text-ink">{named.length ? title : `或自己挑動作：${title}`}</h4>
              <div className="flex flex-wrap gap-1.5">
                {list.map((x) => <button key={x.id} type="button" onClick={() => setItems([...named, toItem(x)])} className="min-h-10 rounded-xs border border-line bg-surface px-3 text-left text-ink hover:border-track">＋{x.name}</button>)}
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setItems([...named, { id: `tc-${Date.now()}`, name: '自訂動作', sets: 1, reps: 6, unit: '次', approachSteps: '', maleSpec: '', femaleSpec: '', cue: '' }])} className="min-h-10 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track">＋自己寫動作</button>
        </div>
      )}

      <label className="flex min-h-10 items-center gap-1.5 text-ink">
        <input type="checkbox" checked={block.autoInjectTechMarks !== false} onChange={(e) => onChange({ ...block, autoInjectTechMarks: e.target.checked })} className="h-4 w-4 accent-track" />
        選手看得到自己的步點
      </label>
    </div>
  );
}
