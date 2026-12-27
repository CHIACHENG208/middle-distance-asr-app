import { useState } from 'react';
import HomeCard, { smallBtn } from '../../coach-home/HomeCard';

const FIT = 3; // 和旁邊的區塊一樣高時放得下幾場（起始值）
const FIRST = 2; // 手機先列幾場（起始值）

function Row({ r, active, canEdit, onPick, onBuild }) {
  const away = r.daysLeft !== null && r.daysLeft < 0;
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-base font-bold leading-snug text-ink">{r.name}</span>
        <span className="flex flex-wrap gap-x-3 text-sm text-muted tabular-nums">{[r.date, r.place, r.scope, r.state].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</span>
      </span>
      {!away && <span className="shrink-0 whitespace-nowrap text-sm text-muted">{r.daysLeft === null ? '' : r.daysLeft ? <><strong className="mr-1 font-scoreboard text-[1.75rem] font-bold leading-none text-ink">{r.daysLeft}</strong>天</> : <strong className="text-base text-track">{r.during ? '比賽中' : '今天'}</strong>}</span>}
    </>
  );
  if (r.meetId) return <li data-on={active || undefined}><button type="button" aria-pressed={active} onClick={() => onPick(r.meetId)} className="flex min-h-[3.9375rem] w-full items-center gap-3 px-4 py-2 text-left hover:bg-subtle">{body}</button></li>;
  return <li className="flex min-h-[3.9375rem] items-center gap-3 px-4 py-2">{body}{canEdit && <button type="button" onClick={() => onBuild(r.draft)} className={smallBtn}>排名單</button>}</li>;
}

/** 所有比賽的倒數，點一場就看那一場。行事曆上有、還沒排名單的也列出來。full＝這一頁只有這張，全部攤開 */
export default function MeetCountdown({ list, activeId, roomy, full = false, canEdit, onPick, onBuild }) {
  const [all, setAll] = useState(false);
  const [old, setOld] = useState(false);
  const { ahead, past } = list;
  if (!ahead.length && !past.length) return null;
  const shown = roomy || full || all ? ahead : ahead.slice(0, FIRST);
  const scroll = roomy && !full;
  const rows = old ? [...shown, ...past] : shown;
  const more = 'min-h-11 border-t border-line text-sm font-bold text-ink underline underline-offset-4';
  return (
    <HomeCard block="races" guide="races" title="接下來的比賽" count={ahead.length || ''}>
      {rows.length ? (
        <ul tabIndex={scroll && rows.length > FIT ? 0 : undefined} aria-label="比賽倒數" className={`meet-list divide-y divide-line border-t border-line ${scroll && rows.length > FIT ? 'home-fill' : ''}`}>
          {rows.map((r) => <Row key={r.id} r={r} active={Boolean(r.meetId) && r.meetId === activeId} canEdit={canEdit} onPick={onPick} onBuild={onBuild} />)}
        </ul>
      ) : <p className="border-t border-line px-4 py-3 text-base text-ink">後面還沒有比賽。</p>}
      {shown.length < ahead.length && <button type="button" onClick={() => setAll(true)} className={more}>再看 {ahead.length - shown.length} 場</button>}
      {past.length > 0 && <button type="button" aria-expanded={old} onClick={() => setOld((v) => !v)} className={more}>{old ? '收起比完的' : `比完的 ${past.length} 場`}</button>}
    </HomeCard>
  );
}
