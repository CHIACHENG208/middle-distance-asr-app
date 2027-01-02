import { Fragment, useMemo, useState } from 'react';
import { formatMark } from '../../../engine/combinedEvents';
import { bestSession, compareProgress, pastSessions, scoreSession } from '../../../engine/combinedSession';
import LiveRow from './LiveRow';
import LiveSide from './LiveSide';

const describe = (c, event) => (!c ? '沒有填' : c.status === 'nm' ? '沒成績' : c.status === 'dns' ? '沒出賽' : `${c.raw}${c.hand && event.hand ? '（手動計時）' : ''}`);

/** 一位選手這一場：左邊逐項輸入，右邊總分和差距 */
export default function LiveEditor({ session, athleteName, sessions, conflicts = [], store, onFinish, onDelete, onCopy }) {
  const [refId, setRefId] = useState('best');
  const [singles, setSingles] = useState({});
  const [saving, setSaving] = useState(false);
  const score = useMemo(() => scoreSession(session), [session]);
  const past = useMemo(() => pastSessions(sessions, { athleteId: session.athlete_id, divisionId: session.division_id, exceptId: session.id }), [sessions, session.athlete_id, session.division_id, session.id]);
  const detailed = past.filter((s) => scoreSession(s).complete);
  const ref = refId === 'best' ? bestSession(detailed) : detailed.find((s) => s.id === refId) || bestSession(detailed);
  const label = refId === 'best' ? '最佳那場' : '那場';
  const comparison = useMemo(() => compareProgress(score, ref), [score, ref]);
  const best = bestSession(past);
  const nextId = score.next?.event.id;
  // 手動計時的不當單項成績，避免和電動計時混在一起比
  const loggable = score.items.filter((i) => i.value !== null && !i.hand);

  const finish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onFinish(session, score, loggable.filter((i) => singles[i.event.id]));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="field-sheet overflow-hidden" data-guide="ce-body">
        <header className="card-band flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
          <div><h2 className="text-base font-black text-ink">{athleteName}　{session.meet_name}</h2><p className="text-sm text-muted">{score.division.name}｜{session.start_date} 開始｜填好 {score.completed}/{score.totalEvents} 項</p></div>
          {detailed.length > 0 && <label className="flex items-center gap-2 text-sm font-bold text-muted">對比<select value={ref ? refId : ''} onChange={(e) => setRefId(e.target.value)} className="h-11 max-w-[13rem] rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink"><option value="best">最佳那場</option>{detailed.map((s, i) => <option key={s.id} value={s.id}>{i === 0 ? '上一場 ' : ''}{s.start_date} {s.meet_name}</option>)}</select></label>}
        </header>

        {conflicts.map((c) => {
          const event = score.division.events.find((e) => e.id === c.id);
          return event && (
            <div key={c.id} role="alert" className="flex flex-wrap items-center gap-2 border-b border-line bg-alert-tint px-4 py-3 text-sm text-ink">
              <strong className="mr-auto">{event.name}在兩台裝置填得不一樣，要留哪一個？</strong>
              <button type="button" onClick={() => store.resolveConflict(session.id, c.id, 'mine')} className="h-11 rounded-xs border border-line bg-surface px-3 font-bold">這台：{describe(c.mine, event)}</button>
              <button type="button" onClick={() => store.resolveConflict(session.id, c.id, 'theirs')} className="h-11 rounded-xs border border-line bg-surface px-3 font-bold">另一台：{describe(c.theirs, event)}</button>
            </div>
          );
        })}

        {score.items.map((item, i) => (
          <Fragment key={item.event.id}>
            {(i === 0 || score.items[i - 1].event.day !== item.event.day) && <div className="flex justify-between bg-subtle px-4 py-1.5 text-sm font-bold text-ink"><span>第 {item.event.day} 天</span><span>小計 {item.event.day === 1 ? score.day1 : score.day2} 分</span></div>}
            <LiveRow item={item} index={i} versus={comparison?.items[i]} versusLabel={label} isNext={item.event.id === nextId} onChange={(change) => store.setMark(session.id, item.event.id, change)} />
          </Fragment>
        ))}

        <footer className="space-y-3 border-t border-line p-4">
          {score.complete && !conflicts.length && loggable.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-bold text-muted">單項也要記進成績庫的，勾起來（手動計時的不列）</legend>
              <div className="flex flex-wrap gap-2">{loggable.map((i) => <label key={i.event.id} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink"><input type="checkbox" checked={Boolean(singles[i.event.id])} onChange={(e) => setSingles((p) => ({ ...p, [i.event.id]: e.target.checked }))} className="h-4 w-4 accent-track" />{i.event.short} {formatMark(i.event, i.value)}</label>)}</div>
            </fieldset>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving || conflicts.length > 0 || !(score.complete || score.abandoned)} onClick={finish} className="h-11 rounded-xs bg-track px-5 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{saving ? '儲存中…' : score.abandoned ? '記成棄賽' : '比完，存成績'}</button>
            <button type="button" onClick={() => onCopy(session, score)} className="h-11 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink">複製戰報</button>
            {!score.complete && !score.abandoned && <span className="text-sm text-muted">還有 {score.totalEvents - score.completed} 項沒填，填的都存著</span>}
            <button type="button" onClick={() => onDelete(session)} className="btn-risk ml-auto h-11 px-2 text-sm font-bold text-muted hover:text-alert">刪掉這場</button>
          </div>
        </footer>
      </section>
      <LiveSide score={score} session={session} comparison={comparison} versusLabel={label} bestTotal={best ? scoreSession(best).total : 0} onTarget={(target) => store.patch(session.id, { target })} />
    </div>
  );
}
