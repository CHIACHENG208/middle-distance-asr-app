import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { fmtPaceKm } from '../../engine/physiology';

const PAGE = 12;
const sourceOf = (row) => (!row.source || row.source === 'Manual' ? '回報' : row.source === '手動登錄' ? '教練補登' : row.source);

/** 每一筆訓練，新的在上面。有手錶跑姿資料的可以點開帶到「身體」 */
export default function PmcActivityTable({ history = [], gear = [], mode = 'srpe', onInspectRow, onDeleteRow }) {
  const [limit, setLimit] = useState(PAGE);
  const shoes = new Map((gear || []).map((g) => [g.id, g.name]));
  const rows = [...history].reverse();
  return (
    <section data-guide="logs" className="field-sheet overflow-hidden">
      <h3 className="border-b border-line px-4 py-3 text-base font-bold text-ink">訓練紀錄<span className="ml-2 text-sm font-normal text-muted">{rows.length} 筆，右邊是負荷（吃力程度 × 分鐘）</span></h3>
      <ul className="divide-y divide-line">
        {rows.slice(0, limit).map((row) => {
          const pace = row.distanceKm && row.durationMin ? fmtPaceKm((row.distanceKm * 1000) / (row.durationMin * 60)).replace('.0/', '/') : '';
          const form = [row.cadenceSpm && `步頻 ${row.cadenceSpm}`, row.gctMs && `觸地 ${row.gctMs} 毫秒`, row.powerW && `${row.powerW} 瓦`].filter(Boolean);
          return (
            <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto_2.25rem] items-center gap-x-3 px-4 py-2.5 text-sm lg:grid-cols-[4rem_minmax(10rem,1.4fr)_minmax(9rem,1fr)_minmax(9rem,1fr)_7rem_auto]">
              <span className="order-2 tabular-nums text-muted lg:order-none">{Number(row.date.slice(5, 7))}/{Number(row.date.slice(8, 10))}</span>
              <span className="min-w-0"><strong className="block truncate text-ink">{row.note}</strong><span className="text-xs text-muted">{[sourceOf(row), row.mergedLogIds?.length && `和手錶 ${row.mergedLogIds.length} 筆合併`, shoes.get(row.shoeId)].filter(Boolean).join('　')}</span></span>
              <span className="order-3 tabular-nums text-ink lg:order-none">{[row.distanceKm && `${row.distanceKm} km`, row.durationMin && `${row.durationMin} 分`].filter(Boolean).join('　')}<span className="block text-xs text-muted">{pace}</span></span>
              <span className="order-5 col-span-3 min-w-0 text-xs tabular-nums text-muted empty:hidden lg:order-none lg:col-span-1 lg:empty:block">{row.avgHr > 0 && <span className="block">心率 {row.avgHr}{row.maxHr ? `，最高 ${row.maxHr}` : ''}</span>}{form.length > 0 && <button type="button" onClick={() => onInspectRow(row)} className="min-h-9 text-left underline underline-offset-2 hover:text-ink">{form.join('　')}</button>}</span>
              <span className="order-4 text-right tabular-nums lg:order-none lg:text-left"><strong className="text-ink">{Math.round(mode === 'srpe' ? row.srpeLoad : row.effectiveLoad) || '—'}</strong><span className="block text-xs text-muted">{row.srpeLoad === null ? '沒填吃力程度' : `吃力 ${row.cr10}`}</span></span>
              <button type="button" aria-label={`刪除 ${row.date} 的紀錄`} onClick={() => onDeleteRow(row.id)} className="order-2 row-span-2 flex h-11 w-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-track lg:order-none lg:row-span-1 lg:w-10"><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
      {rows.length > limit && <button type="button" onClick={() => setLimit((n) => n + 24)} className="h-12 w-full border-t border-line text-sm font-bold text-ink hover:bg-subtle">看更早的</button>}
    </section>
  );
}
