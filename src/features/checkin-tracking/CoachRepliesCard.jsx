import { useState } from 'react';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { markRepliesRead } from '../../services/checkinTrackService';
import { useTracking } from './useTracking';

const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 選手「今天」頁：教練看過或回了什麼。按「知道了」收起來，兩週內還翻得到 */
export default function CoachRepliesCard({ athleteId, today, preview = false }) {
  const { checkins, replies, reload } = useTracking({ from: addDaysToDateKey(today, -13), to: today, athleteId, enabled: Boolean(athleteId) });
  const [busy, setBusy] = useState(false);
  const noteOn = (d) => checkins.find((c) => c.date === d)?.note || '';
  // 同一天已經回了話，就不用再說「看過了」
  const newest = [...replies].reverse().filter((r) => r.body || !replies.some((x) => x.date === r.date && x.body));
  const unread = newest.filter((r) => !r.readAt);
  const old = newest.filter((r) => r.readAt && r.body);
  if (!unread.length && !old.length) return null;

  const done = async () => {
    setBusy(true);
    await markRepliesRead(athleteId).catch(() => null); // 沒標記到，下次打開還會再出現
    reload();
    setBusy(false);
  };
  const line = (r) => (
    <li key={r.id} className="space-y-1">
      {noteOn(r.date) && <p className="line-clamp-2 break-words text-sm text-muted">{md(r.date)} 你寫：{noteOn(r.date)}</p>}
      <p className="whitespace-pre-wrap break-words text-base text-ink">{r.body ? <><strong>{r.coachName}　</strong>{r.body}</> : `${r.coachName}看過 ${md(r.date)} 的回報了`}</p>
    </li>
  );
  if (!unread.length) {
    return (
      <details className="field-sheet px-4">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-bold text-ink">教練之前回你的</summary>
        <ul className="space-y-3 pb-4">{old.map(line)}</ul>
      </details>
    );
  }
  return (
    <section data-guide="replies" className="field-sheet space-y-3 p-4">
      <h2 className="band-top card-second text-base font-black text-ink">{unread.some((r) => r.body) ? '教練回你了' : '教練看過了'}</h2>
      <ul className="space-y-3">{unread.map(line)}</ul>
      {!preview && <button type="button" disabled={busy} onClick={done} className="h-11 w-full rounded-xs border border-line bg-surface text-sm font-bold text-ink hover:border-ink disabled:opacity-40">知道了</button>}
    </section>
  );
}
