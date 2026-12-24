import { Check } from 'lucide-react';
import { HALF_LABEL, HALVES, halfKindMeta } from '../meetDayModel';

/** 半天一格。改過的格子右上角有一個小點 */
export function HalfCell({ cell, extra = '', selected = false, selecting = false, disabled = false, label, onClick }) {
  const results = cell.races.filter((r) => r.result).map((r) => r.result).join('、');
  return (
    <button type="button" disabled={disabled} aria-label={label} aria-pressed={selecting ? selected : undefined} onClick={onClick}
      className={`relative flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xs border px-2.5 py-1.5 text-left text-[0.8125rem] font-semibold leading-snug ${halfKindMeta(cell.kind).tone} ${selected ? 'outline outline-2 outline-ink' : ''} ${disabled ? 'cursor-default' : 'hover:border-ink'}`}>
      {selecting && <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${selected ? 'border-ink bg-ink text-white' : 'border-current'}`}>{selected && <Check className="h-3 w-3" />}</span>}
      <span className="min-w-0 flex-1">
        <span className="block break-words">{cell.text}</span>
        {results && <span className="block font-bold tabular-nums text-ink">成績 {results}</span>}
        {(cell.chaperone || extra) && <span className="block text-xs font-medium text-muted">{[extra, cell.chaperone].filter(Boolean).join('，')}</span>}
      </span>
      {cell.manual && <span title="手動改過" className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-mark" />}
    </button>
  );
}

/** 一人一列：上午、下午各一格。last 是最右邊那欄 */
export default function PeopleTable({ rows, lastHead = '', lastOf = null, extraOf = () => '', canEdit, selecting, selection, onCell }) {
  return (
    <div className="divide-y divide-line">
      <div className={`hidden items-center gap-3 px-4 py-2 text-xs font-bold text-muted sm:grid ${lastOf ? 'sm:grid-cols-[8rem_1fr_1fr_6.5rem]' : 'sm:grid-cols-[8rem_1fr_1fr]'}`}>
        <span>選手</span><span>上午</span><span>下午</span>{lastOf && <span>{lastHead}</span>}
      </div>
      {rows.map(({ athlete, day }) => (
        <div data-guide="cells" key={athlete.id} className={`grid grid-cols-2 items-center gap-x-2 gap-y-1.5 px-4 py-2.5 sm:gap-3 ${lastOf ? 'sm:grid-cols-[8rem_1fr_1fr_6.5rem]' : 'sm:grid-cols-[8rem_1fr_1fr]'}`}>
          <div className="col-span-2 flex items-baseline justify-between gap-2 sm:col-span-1 sm:block">
            <strong className="text-sm text-ink">{athlete.name}</strong>
            <span className="text-xs text-muted sm:block">{[athlete.grade, athlete.mainEvent].filter(Boolean).join('　')}</span>
          </div>
          {HALVES.map((half) => (
            <HalfCell key={half} cell={day[half]} extra={extraOf(athlete, half, day[half])} disabled={!canEdit} selecting={selecting} selected={selection.has(`${athlete.id}|${half}`)}
              label={`${athlete.name} ${HALF_LABEL[half]}：${day[half].text}`} onClick={() => onCell(athlete, half, day[half])} />
          ))}
          {lastOf && <span className="col-span-2 text-xs tabular-nums text-muted sm:col-span-1 sm:text-[0.8125rem]">{lastOf(day)}</span>}
        </div>
      ))}
    </div>
  );
}
