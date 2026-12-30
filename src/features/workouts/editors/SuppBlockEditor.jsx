import { useState } from 'react';
import { Check } from 'lucide-react';
import { suppExercises, toItem } from '../../../data/exerciseLibrary';
import { SUPP_PATTERNS } from '../../../data/suppExercises';
import { normalizePeriodSettings } from '../../../engine/core/periodization/periodSettings';
import { useOptionalConfig } from '../../../contexts/ConfigContext';
import TextTabs from '../../../components/common/TextTabs';
import { newMove, summarizeMoves } from '../../../domain/workouts/moves';
import { BAND_LEVELS, SUPP_EQUIP } from '../../../domain/workouts/supp';
import { suppSetItems, suppTitle } from '../../../domain/workouts/suppLibrary';
import useListMove from '../../../components/common/useListMove';
import MoveRow, { BOX, rowsOf } from './MoveRow';

// 帶子和輕重放在同一個選單，少點一次
const BAND_CHOICES = SUPP_EQUIP.flatMap((e) => (e.id ? ['', ...BAND_LEVELS] : ['']).map((band) => ({ equip: e.id, band, label: `${e.label} ${band}`.trim() })));
const pill = (on) => `inline-flex min-h-10 items-center gap-1 rounded-xs border px-3 font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-track'}`;

/** 平常的補強：上面點動作，下面改組數、帶子和輕重 */
export default function SuppBlockEditor({ block, onChange }) {
  const listRef = useListMove();
  const cfg = useOptionalConfig();
  const custom = normalizePeriodSettings(cfg?.appConfig?.period_settings).exercises;
  const [pattern, setPattern] = useState(SUPP_PATTERNS[0].id);
  const items = block.items || [];
  const setItems = (next) => onChange({ ...block, items: next, title: suppTitle(next, block.title) });
  const rows = rowsOf(items, setItems);
  const all = suppExercises('', custom);
  const shown = all.filter((x) => x.pattern === pattern);
  const has = (id) => items.some((it) => it.exerciseId === id);
  const filled = items.filter((it) => String(it.name || '').trim());
  const toggle = (x) => setItems(has(x.id) ? items.filter((it) => it.exerciseId !== x.id) : [...filled, toItem(x)]);
  const set = suppSetItems(pattern);
  const missing = set.filter((it) => !has(it.exerciseId));
  const banded = items.filter((it) => it.equip);
  const rename = (i, name) => {
    const x = all.find((e) => e.name === name);
    rows.set(i, x ? { ...toItem(x), id: items[i].id, band: items[i].band || '' } : { name });
  };

  return (
    <div className="space-y-2.5 text-xs num-precision">
      <datalist id={`sp-${block.id}`}>{all.map((x) => <option key={x.id} value={x.name} />)}</datalist>
      <TextTabs label="補強分類" value={pattern} onChange={setPattern} items={SUPP_PATTERNS} />
      <div className="flex flex-wrap gap-1.5">
        {shown.map((x) => <button key={x.id} type="button" aria-pressed={has(x.id)} onClick={() => toggle(x)} className={pill(has(x.id))}>{has(x.id) && <Check className="h-3.5 w-3.5" />}{x.name}</button>)}
        {missing.length > 1 && <button type="button" onClick={() => setItems([...filled, ...missing])} className="link-btn inline-flex min-h-10 items-center gap-1 rounded-xs border border-track/40 bg-track-tint px-3 font-bold text-track">常做的 {missing.length} 個一起加</button>}
      </div>

      {filled.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted">約 <strong className="text-ink">{summarizeMoves(items).minutes}</strong> 分。組數和次數是起始值，照平常的改。</span>
          {banded.length > 1 && (
            <span className="inline-flex items-center gap-1.5 text-muted">帶子全部用
              {BAND_LEVELS.map((lv) => {
                const on = banded.every((it) => it.band === lv);
                return <button key={lv} type="button" aria-pressed={on} onClick={() => setItems(items.map((it) => (it.equip ? { ...it, band: on ? '' : lv } : it)))} className={pill(on)}>{lv}</button>;
              })}
            </span>
          )}
        </div>
      )}
      {items.length > 0 && (
        <ul ref={listRef} className="divide-y divide-line rounded-xs border border-line bg-surface">
          {items.map((it, i) => (
            <MoveRow key={it.id || i} it={it} i={i} count={items.length} listId={`sp-${block.id}`} placeholder="動作名稱（如：腿後收）" onSet={(p) => rows.set(i, p)} onRename={(name) => rename(i, name)} onMove={(d) => rows.move(i, d)} onRemove={() => rows.remove(i)}>
              <select aria-label="帶子" value={`${it.equip || ''}|${it.band || ''}`} onChange={(e) => { const [equip, band] = e.target.value.split('|'); rows.set(i, { equip, band }); }} className={`${BOX} w-full px-1`}>{BAND_CHOICES.map((c) => <option key={`${c.equip}|${c.band}`} value={`${c.equip}|${c.band}`}>{c.label}</option>)}</select>
            </MoveRow>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setItems([...items, newMove({ sets: 2, equip: SUPP_PATTERNS.find((p) => p.id === pattern).equip, band: '', unit: SUPP_PATTERNS.find((p) => p.id === pattern).unit })])} className="inline-flex h-10 items-center gap-1 rounded-xs border border-dashed border-line bg-surface px-3 font-bold text-ink hover:border-track">自己寫一個動作</button>
    </div>
  );
}
