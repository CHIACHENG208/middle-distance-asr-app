import { useMemo, useState } from 'react';
import { REPLY_MAX, replyCheckin } from '../../services/checkinTrackService';
import { clockText } from '../checkin-tracking/trackingModel';
import HomeCard, { linkCls, smallBtn } from './HomeCard';
import { md } from './dateText';
import { buildFeedback } from './feedbackModel';

const PREVIEW = 3; // 起始值

/** 選手練後寫給教練的話，在這裡直接回。沒有新的就列最近幾則 */
export default function FeedbackCard({ inbox, today, elsewhere = 0, onOpenAthlete, onOpenAll, onOpenConsent, showToast }) {
  const { waiting, seen } = useMemo(() => buildFeedback(inbox.rows), [inbox.rows]);
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState('');
  const list = all ? waiting : waiting.slice(0, PREVIEW);
  const active = list.find((n) => n.id === openId)?.id || list[0]?.id;
  const noConsent = inbox.consents ? inbox.rows.filter((r) => !inbox.consents.has(r.athlete.id)).length : 0;

  const reply = async (n, text) => {
    await replyCheckin(n.athlete.id, n.date, text);
    showToast(text.trim() ? '回應送出了' : '他會看到你看過了');
    inbox.reload();
  };

  return (
    <HomeCard block="feedback" guide="feedback" title="選手回饋" count={waiting.length ? `${waiting.length} 則沒看` : ''} action={<button type="button" onClick={onOpenAll} className={linkCls}>全部回報</button>}>
      <div className="flex-1 divide-y divide-line border-t border-line">
        {inbox.failed && <p role="alert" className="px-4 py-3 text-base text-ink">讀不到選手寫的話。<button type="button" onClick={inbox.reload} className="link-text min-h-11 px-2 font-bold text-track">再讀一次</button></p>}
        {inbox.missing && <p role="status" className="px-4 py-3 text-base text-ink">資料庫還沒更新，更新後才看得到選手寫的話。</p>}
        {list.map((n) => <Waiting key={n.id} note={n} today={today} open={n.id === active} onOpen={() => setOpenId(n.id)} onReply={(text) => reply(n, text)} onOpenAthlete={onOpenAthlete} />)}
        {waiting.length === 0 && seen.slice(0, 2).map((n) => (
          <div key={n.id} className="px-4 py-2.5">
            <NoteHead note={n} today={today} onOpenAthlete={onOpenAthlete} />
            <p className="line-clamp-2 break-words text-base text-ink">{n.note}</p>
            <p className="line-clamp-2 break-words text-sm text-muted">{n.answer?.body ? `${n.answer.coachName || '教練'}回：${n.answer.body}` : '看過了'}</p>
          </div>
        ))}
        {waiting.length === 0 && !inbox.failed && !inbox.missing && inbox.loaded && (
          <div className="px-4 py-3">
            <p className="text-base font-bold text-ink">{seen.length ? '沒有新的留言' : '這 7 天還沒有人留言'}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">選手填完回報，最下面可以寫話給你，寫了就會出現在這裡。</p>
            {noConsent > 0 && <p className="mt-1 text-sm text-ink">{noConsent} 人還沒有家長同意書，不能填回報，也就不能留言。<button type="button" onClick={onOpenConsent} className="min-h-11 px-1 font-bold underline underline-offset-4">看名單</button></p>}
          </div>
        )}
      </div>
      {(waiting.length > PREVIEW || elsewhere > 0) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-t border-line px-4 text-sm">
          {waiting.length > PREVIEW ? <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="h-11 font-bold text-ink">{all ? '收起來' : `還有 ${waiting.length - PREVIEW} 則`}</button> : <span />}
          {elsewhere > 0 && <button type="button" onClick={onOpenAll} className="min-h-11 text-left text-muted underline underline-offset-4">沒顯示的組別有 {elsewhere} 則沒看</button>}
        </div>
      )}
    </HomeCard>
  );
}

function NoteHead({ note, today, onOpenAthlete }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2.5 text-sm text-muted">
      <button type="button" onClick={() => onOpenAthlete(note.athlete.id)} className="text-base font-bold text-ink hover:underline">{note.athlete.name}</button>
      <span className="tabular-nums">{note.at ? clockText(note.at, today) : note.date === today ? '' : md(note.date)}</span>
    </p>
  );
}

function Waiting({ note, today, open, onOpen, onReply, onOpenAthlete }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (body) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onReply(body);
      setText('');
    } catch {
      setError('沒有送出去，字還在，再按一次');
    } finally {
      setBusy(false);
    }
  };
  const seenBtn = <button type="button" disabled={busy} aria-label={`看過了：${note.athlete.name}`} onClick={() => send('')} className={smallBtn}>看過了</button>;
  return (
    <div className="px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div className="min-w-[9rem] flex-1">
          <NoteHead note={note} today={today} onOpenAthlete={onOpenAthlete} />
          <p className={`row-btns whitespace-pre-wrap break-words text-base leading-snug text-ink ${open ? '' : 'line-clamp-2'}`}>{note.note}</p>
        </div>
        {!open && <div className="ml-auto flex gap-1.5"><button type="button" aria-label={`回${note.athlete.name}`} onClick={onOpen} className={smallBtn}>回他</button>{seenBtn}</div>}
      </div>
      {open && (
        <form className="mt-2 flex flex-wrap gap-1.5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(text); }}>
          <input value={text} maxLength={REPLY_MAX} onChange={(e) => setText(e.target.value)} aria-label={`回${note.athlete.name}一句`} placeholder="回他一句" className="h-11 min-w-[8rem] flex-1 rounded-xs border border-line bg-surface px-3 text-base text-ink" />
          <button type="submit" disabled={busy || !text.trim()} className="h-11 shrink-0 whitespace-nowrap rounded-xs bg-track px-4 text-sm font-bold text-white disabled:opacity-40">送出</button>
          {seenBtn}
        </form>
      )}
      {error && <p role="alert" className="mt-1 text-sm font-bold text-alert">{error}</p>}
    </div>
  );
}
