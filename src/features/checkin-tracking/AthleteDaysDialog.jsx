import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../../components/common/ModalPortal';
import { REPLY_MAX } from '../../services/checkinTrackService';
import { STATUS, clockText, timeLines } from './trackingModel';

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
const dayText = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}（${WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()]}）`;

/** 一位選手近 7 天：幾點填、寫了什麼，下面直接回 */
export default function AthleteDaysDialog({ row, canDelete, onReply, onDelete, onOpenProfile, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const { athlete } = row;
  return (
    <ModalPortal>
      <div role="dialog" aria-modal="true" aria-label={`${athlete.name}的回報`} className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/70 sm:items-center sm:p-4">
        <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-lg shadow-2xl bg-surface">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-surface py-2 pl-4 pr-2">
            <div className="min-w-0">
              <h2 className="text-lg font-black text-ink">{athlete.name}</h2>
              <p className="text-sm text-muted">{[athlete.mainEvent, athlete.grade, `7 天填了 ${row.filled} 天`].filter(Boolean).join(' · ')}</p>
            </div>
            <div className="flex shrink-0 items-center">
              <button type="button" onClick={onOpenProfile} className="link-text h-11 px-2 text-sm font-bold text-track">看課表</button>
              <button type="button" aria-label="關閉" onClick={onClose} className="icon-btn flex h-11 w-11 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
            </div>
          </div>
          <ol className="divide-y divide-line px-4">
            {[...row.days].reverse().map((day) => (
              <Day key={day.date} day={day} canDelete={canDelete} onReply={(text) => onReply(athlete.id, day.date, text)} onDelete={onDelete} />
            ))}
          </ol>
        </div>
      </div>
    </ModalPortal>
  );
}

function Day({ day, canDelete, onReply, onDelete }) {
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { checkin, log } = day;
  const canReply = ['done', 'pre'].includes(day.status);
  const seen = day.replies.some((r) => !r.body);
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch {
      setError('沒有送出去，字還在，再按一次');
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="space-y-2 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-bold text-ink tabular-nums">{dayText(day.date)}</h3>
        <span className={`text-sm ${day.status === 'done' ? 'font-bold text-turf' : 'text-muted'}`}>{STATUS[day.status].label}</span>
      </div>
      {timeLines(day).map((line) => <p key={line} className="text-sm text-muted tabular-nums">{line}</p>)}
      {log && <p className="text-sm text-ink tabular-nums">{[log.durationMin ? `${Math.round(log.durationMin)} 分` : '', log.cr10 !== null && log.cr10 !== undefined ? `吃力 ${log.cr10}/10` : ''].filter(Boolean).join('　')}</p>}
      {checkin?.note && <p className="whitespace-pre-wrap break-words rounded-xs bg-subtle px-3 py-2 text-base text-ink">{checkin.note}</p>}
      {day.replies.map((r) => (
        <div key={r.id} className="flex items-start justify-between gap-2 border-l-2 border-track pl-3 text-sm">
          <div className="min-w-0">
            {r.body ? <p className="whitespace-pre-wrap break-words text-base text-ink">{r.body}</p> : <p className="text-ink">看過了</p>}
            <p className="text-muted tabular-nums">{r.coachName} {clockText(r.at, day.date)}{r.readAt ? '，他看到了' : ''}</p>
          </div>
          {canDelete(r) && <button type="button" disabled={busy} onClick={() => run(() => onDelete(r.id))} className="h-11 shrink-0 px-2 text-muted hover:text-track">收回</button>}
        </div>
      ))}
      {canReply && !checkin?.note && !writing && <button type="button" onClick={() => setWriting(true)} className="link-text -ml-2 h-11 px-2 text-sm font-bold text-track">回他一句</button>}
      {canReply && (checkin?.note || writing) && (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(async () => { await onReply(text); setText(''); setWriting(false); }); }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={REPLY_MAX} rows={text ? 3 : 1} aria-label={`回應 ${dayText(day.date)}`} autoFocus={writing} placeholder="回他一句" className="block w-full rounded-xs border border-line bg-surface px-3 py-2.5 text-base text-ink" />
          <div className="flex gap-2">
            {text.trim() && <button type="submit" disabled={busy} className="h-11 flex-1 rounded-xs bg-track px-4 text-sm font-bold text-white disabled:opacity-40">{busy ? '送出中…' : '送出回應'}</button>}
            {!seen && !text.trim() && <button type="button" disabled={busy} onClick={() => run(() => onReply(''))} className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-40">看過了</button>}
          </div>
          {error && <p role="alert" className="text-sm font-bold text-track">{error}</p>}
        </form>
      )}
    </li>
  );
}
