import { useState } from 'react';
import { isWindAffectedEvent } from '../../../engine/seasonEngine';

export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
export const tone = (n) => (n > 0 ? 'text-turf' : n < 0 ? 'text-alert' : 'text-muted');

const STATUS = [['ok', '有成績'], ['nm', '沒成績，0 分'], ['dns', '沒出賽']];

/** 比賽中的一項：輸入、得分、和對比那場差幾分。點項目名稱才展開計時、風速、沒成績 */
export default function LiveRow({ item, index, versus, versusLabel, isNext, onChange }) {
  const [open, setOpen] = useState(false);
  const { event, raw, status, hand, wind, points } = item;
  const windy = isWindAffectedEvent(event.eventKey);
  const canHand = event.type === 'track' && event.hand > 0;
  const bad = status === 'ok' && raw && points === null;
  const notes = [event.spec, canHand && (hand ? `手動計時 +${event.hand} 秒` : '電動計時'), wind !== '' && `風速 ${wind}`].filter(Boolean).join('｜');
  return (
    <div className={`border-b border-line last:border-b-0 ${isNext ? 'bg-sand-tint' : ''}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem_3.75rem] items-center gap-x-3 gap-y-1 px-4 py-2.5 lg:grid-cols-[minmax(0,1fr)_8rem_4.5rem_8.5rem]">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="min-h-11 min-w-0 text-left">
          <span className="block text-sm font-bold text-ink underline decoration-line underline-offset-4">{index + 1}. {event.name}</span>
          <span className="block text-sm text-muted">{notes}</span>
        </button>
        {status === 'ok' ? (
          <input
            aria-label={`${event.name} 成績`}
            aria-invalid={Boolean(bad)}
            type="text"
            inputMode={event.mmss ? 'text' : 'decimal'}
            autoComplete="off"
            value={raw}
            onChange={(e) => onChange({ raw: e.target.value.slice(0, 16) })}
            placeholder={isNext ? '輸入成績' : '—'}
            className={`h-11 w-full rounded-xs border bg-surface px-2 text-center text-lg font-bold tabular-nums text-ink placeholder:text-sm placeholder:font-medium placeholder:text-muted focus:border-ink focus:outline-none ${bad ? 'border-track' : isNext ? 'border-ink' : 'border-line'}`}
          />
        ) : (
          <button type="button" onClick={() => onChange({ status: 'ok' })} className="h-11 rounded-xs border border-line bg-paper text-sm font-bold text-ink">{status === 'nm' ? '沒成績' : '沒出賽'}</button>
        )}
        <div className={`text-right font-scoreboard text-2xl font-extrabold tabular-nums ${points === null ? 'text-muted' : 'text-ink'}`}>{points ?? '—'}</div>
        <div className="col-span-3 text-right text-sm text-muted lg:col-span-1">
          {bad ? <span className="font-bold text-alert">看不懂，{event.mmss ? '打成 4:55.0' : `打成 ${event.placeholder}`}</span> : versus ? (
            <span className="inline-flex gap-2 lg:block">
              <span className="lg:block">{versusLabel} {versus.refItem.status === 'nm' ? '沒成績' : versus.refRaw}</span>
              {versus.diff === null ? <span>{versus.refPoints} 分</span> : <strong className={`text-sm ${tone(versus.diff)}`}>{signed(versus.diff)} 分</strong>}
            </span>
          ) : null}
        </div>
      </div>
      {open && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
          <div role="group" aria-label={`${event.name} 狀態`} className="wk-seg flex rounded-full p-1">
            {STATUS.map(([id, text]) => <button key={id} type="button" aria-pressed={status === id} onClick={() => onChange({ status: id, ...(id === 'ok' ? {} : { raw: '' }) })} className={`h-11 rounded-full px-3 text-sm font-bold ${status === id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{text}</button>)}
          </div>
          {canHand && <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink"><input type="checkbox" checked={hand} onChange={(e) => onChange({ hand: e.target.checked })} className="h-4 w-4 accent-track" />手動計時</label>}
          {windy && <label className="inline-flex items-center gap-2 text-sm font-bold text-muted">風速<input aria-label={`${event.name} 風速`} value={wind} onChange={(e) => onChange({ wind: e.target.value.replace(/[^\d.+-]/g, '').slice(0, 5) })} placeholder="+1.2" className="h-11 w-20 rounded-xs border border-line bg-surface px-2 text-center text-sm tabular-nums text-ink" /></label>}
        </div>
      )}
    </div>
  );
}
