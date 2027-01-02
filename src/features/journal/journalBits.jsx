import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftAt, spanLabel } from './reportKinds';

const arrow = 'icon-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xs border border-line bg-surface text-ink disabled:opacity-30';
export const mainBtn = 'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xs bg-track px-4 text-sm font-bold text-white disabled:opacity-40';

export function PeriodNav({ span, at, today, onChange }) {
  const next = shiftAt(span, at, 1);
  return (
    <div data-guide="journalperiod" className="flex items-center gap-1">
      <button type="button" aria-label="往前" onClick={() => onChange(shiftAt(span, at, -1))} className={arrow}><ChevronLeft className="h-4 w-4" /></button>
      <span className="min-w-[8rem] text-center text-base font-bold tabular-nums text-ink">{spanLabel(span, at)}</span>
      <button type="button" aria-label="往後" disabled={next > today} onClick={() => onChange(next)} className={arrow}><ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

/** 讀不到、還在讀的時候共用的畫面 */
export function Loading({ data }) {
  if (data.failed) return <p role="alert" className="field-sheet bg-sand-tint p-4 text-base text-ink">讀不到日誌的資料。<button type="button" onClick={data.reload} className="link-text min-h-11 px-2 font-bold text-track">再讀一次</button></p>;
  return <p role="status" className="field-sheet p-10 text-center text-base text-muted">整理中</p>;
}
