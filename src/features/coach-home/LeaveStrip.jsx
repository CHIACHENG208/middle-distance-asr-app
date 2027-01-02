import { useMemo, useState } from 'react';
import { cancelLeaveLog, updateLeaveStatus } from '../../services/leaveService';
import HomeCard, { linkCls } from './HomeCard';
import { md, rangeText, weekdayText } from './dateText';
import { LEAVE_RULES, buildLeaveBoard } from './leaveBoard';

const SHOWN = 4; // 起始值
const btn = 'h-11 shrink-0 rounded-xs border px-3.5 text-sm font-bold disabled:opacity-40';

/** 只有一天寫星期幾，好幾天寫起訖 */
const dateText = (l, today) => (l.startDate === l.endDate ? `${rangeText(l.startDate, l.endDate, today)}（${weekdayText(l.startDate)}）` : rangeText(l.startDate, l.endDate, today));

/** 今天誰不來、接下來誰要請假。沒有人請假時只有一行。withWaiting：首頁沒有待辦時，等同意的也放這裡 */
export default function LeaveStrip({ leaves, people, everyone, today, failed = false, withWaiting = false, canAnswer = true, onOpenAthlete, onAdd, showToast }) {
  const board = useMemo(() => buildLeaveBoard({ leaves, people, everyone, today }), [leaves, people, everyone, today]);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState('');
  const answer = async (l, ok) => {
    setBusy(l.id);
    const saved = await (ok ? updateLeaveStatus(l.id, 'approved') : cancelLeaveLog(l.id)).catch(() => false);
    showToast(!saved ? '還沒上傳，連上網路再按一次' : ok ? `已同意${l.athlete.name}請假` : `沒有同意${l.athlete.name}請假`, saved ? undefined : 'error');
    setBusy('');
  };
  const { now, soon } = board;
  const waiting = withWaiting ? board.waiting : [];
  const empty = !waiting.length && !now.length && !soon.length;
  const more = !all && Math.max(now.length, soon.length) > SHOWN;
  const cut = (list) => (all ? list : list.slice(0, SHOWN));
  const hint = failed ? '讀不到最新的請假，先看上次的' : empty ? `今天和接下來 ${LEAVE_RULES.soonDays} 天沒有人請假` : '';
  const name = (l) => <button type="button" onClick={() => onOpenAthlete(l.athleteId)} className="-my-2 min-h-11 text-left text-base font-bold text-ink hover:underline">{l.athlete.name}</button>;

  return (
    <HomeCard block="leave" guide="leaveboard" title="請假" hint={hint} action={<button type="button" onClick={onAdd} className={linkCls}>幫選手登記</button>}>
      {!empty && (
        <div className="leave-cols border-t border-line">
          {waiting.length > 0 && (
            <Column title="等你同意" unit="件" count={waiting.length} tone="text-alert">
              {waiting.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5">
                  <div className="min-w-[9rem] flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">{name(l)}<span className="text-sm font-bold text-ink">{l.label}</span><span className="text-base font-bold text-ink tabular-nums">{dateText(l, today)}</span></p>
                    {l.past && <p className="text-sm font-bold text-alert">日期已經過了，問他是不是選錯天</p>}
                    {l.reason && <p className="break-words text-sm text-muted">{l.reason}</p>}
                  </div>
                  {canAnswer && (
                    <div className="row-btns ml-auto flex gap-1.5">
                      <button type="button" disabled={busy === l.id} aria-label={`同意${l.athlete.name}請假`} onClick={() => answer(l, true)} className={`${btn} border-ink bg-ink text-white`}>同意</button>
                      <button type="button" disabled={busy === l.id} aria-label={`不同意${l.athlete.name}請假`} onClick={() => answer(l, false)} className={`${btn} border-line bg-surface text-ink`}>不同意</button>
                    </div>
                  )}
                </li>
              ))}
            </Column>
          )}
          <Column title="今天請假" count={now.length} none="今天沒有人請假">
            {cut(now).map((l) => (
              <li key={l.id} className="py-1.5">
                <p className="flex flex-wrap items-baseline gap-x-2">{name(l)}<span className="text-sm font-bold text-ink">{l.label}</span>{l.endDate > today && <span className="text-sm text-muted tabular-nums">到 {md(l.endDate)}（{weekdayText(l.endDate)}）</span>}</p>
                {l.reason && <p className="break-words text-sm text-muted">{l.reason}</p>}
              </li>
            ))}
          </Column>
          <Column title={`接下來 ${LEAVE_RULES.soonDays} 天`} count={soon.length} none="還沒有人請假">
            {cut(soon).map((l) => (
              <li key={l.id} className="py-1.5">
                <p className="flex flex-wrap items-baseline gap-x-2"><span className="text-base font-bold text-ink tabular-nums">{dateText(l, today)}</span>{name(l)}<span className="text-sm font-bold text-ink">{l.label}</span></p>
                {l.reason && <p className="break-words text-sm text-muted">{l.reason}</p>}
              </li>
            ))}
          </Column>
        </div>
      )}
      {(more || all) && <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="h-11 border-t border-line px-4 text-left text-sm font-bold text-ink">{all ? '收起來' : '看全部請假的人'}</button>}
    </HomeCard>
  );
}

function Column({ title, count, none, unit = '人', tone = 'text-ink', children }) {
  return (
    <div className="min-w-0 px-4 py-2.5">
      <h3 className={`text-sm font-bold ${tone}`}>{title}{count > 0 && <span className="ml-1.5 tabular-nums">{count} {unit}</span>}</h3>
      {count > 0 ? <ul className="mt-0.5">{children}</ul> : <p className="mt-1 text-sm text-muted">{none}</p>}
    </div>
  );
}
