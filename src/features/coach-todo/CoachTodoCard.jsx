import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { fetchRaceMeets } from '../../services/raceDayService';
import { cancelLeaveLog, updateLeaveStatus } from '../../services/leaveService';
import HomeCard from '../coach-home/HomeCard';
import { buildTodos, hideKey, hideUntil, visibleTodos } from './todoModel';
import useTodoStore, { OWN_MAX } from './useTodoStore';

const PREVIEW = 3; // 起始值，和旁邊的區塊差不多高
const btn = 'h-11 shrink-0 rounded-xs border px-3 text-sm font-bold disabled:opacity-40';

/** 首頁的待辦：請假、課表、比賽名單，做完就自己消失。inbox 是 useCoachInbox 讀好的回報和同意書；選手回饋有顯示時，留言就不重複列 */
export default function CoachTodoCard({ today, leaves, athletes, groups, competitions, inbox, withReplies = false }) {
  const { athletes: everyone, weeklyAssignments, setActiveWeekStart, showToast } = useApp();
  const navigate = useNavigate();
  const store = useTodoStore();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [meets, setMeets] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchRaceMeets().then((rows) => alive && setMeets(rows || [])).catch(() => null); // 讀不到就先不列比賽的事
    return () => { alive = false; };
  }, []);

  const todos = useMemo(() => buildTodos({
    today, athletes, everyone, groups, assignments: weeklyAssignments, leaves, consents: inbox.consents,
    tracking: withReplies ? inbox.rows : [], competitions, meets: meets || [], meetsReady: meets !== null,
  }), [today, athletes, everyone, groups, weeklyAssignments, leaves, inbox.consents, inbox.rows, withReplies, competitions, meets]);
  const shown = visibleTodos(todos, store.hidden, today);
  const hiddenCount = todos.length - shown.length;
  const total = shown.length + store.own.length;

  const go = (t) => {
    if (t.week) setActiveWeekStart(t.week);
    navigate(t.to);
  };
  const answer = async (t, ok) => {
    setBusy(t.id);
    try {
      const saved = await (ok ? updateLeaveStatus(t.leave.id, 'approved') : cancelLeaveLog(t.leave.id));
      if (!saved) throw new Error('not saved');
      showToast(ok ? '已同意請假' : '沒有同意這次請假');
    } catch {
      showToast('還沒上傳，連上網路再按一次', 'error');
    } finally {
      setBusy('');
    }
  };
  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    store.add(text);
    setText('');
    setAdding(false);
  };
  const rows = [...shown.map((t) => ({ ...t, auto: true })), ...store.own];
  const list = open ? rows : rows.slice(0, PREVIEW);

  return (
    <HomeCard block="todo" guide="todo" title="待辦" count={total || ''} action={<button type="button" aria-expanded={adding} onClick={() => setAdding((v) => !v)} className="link-text inline-flex h-11 items-center gap-1 px-2 text-sm font-bold text-track">＋自己加</button>}>
      {adding && (
        <form onSubmit={add} className="space-y-1.5 border-t border-line px-4 py-3">
          <div className="flex gap-2">
            <input autoFocus value={text} maxLength={OWN_MAX} onChange={(e) => setText(e.target.value)} aria-label="要記的事" placeholder="例：跟學校借器材室鑰匙" className="h-11 min-w-0 flex-1 rounded-xs border border-line bg-surface px-3 text-base text-ink" />
            <button type="submit" disabled={!text.trim()} className={`${btn} border-track bg-track text-white`}>加上去</button>
          </div>
          <p className="text-sm text-muted">自己加的只存在這台裝置。</p>
        </form>
      )}
      {total === 0 ? <p className="border-t border-line px-4 py-4 text-base text-ink">目前沒有要處理的</p> : (
        <ul className="flex-1 divide-y divide-line border-t border-line">
          {list.map((t) => (
            <li key={t.id} data-tone={t.urgent ? 'hard' : undefined} className="wk-row flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 pl-4 pr-2">
              {t.auto ? (
                <div className="min-w-[9rem] flex-1">
                  <p className="flex items-start gap-2 text-base font-bold leading-snug text-ink">{t.urgent && <span role="img" aria-label="先處理" className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full bg-track" />}<span>{t.title}</span></p>
                  {t.detail && <p className="mt-0.5 text-sm text-muted">{t.detail}</p>}
                </div>
              ) : <p className="min-w-[9rem] flex-1 break-words text-base font-bold text-ink">{t.text}</p>}
              <div className="row-btns ml-auto flex items-center gap-1">
                {t.leave && <><button type="button" disabled={busy === t.id} onClick={() => answer(t, true)} className={`${btn} border-ink bg-ink text-white`}>同意</button><button type="button" disabled={busy === t.id} onClick={() => answer(t, false)} className={`${btn} border-line bg-surface text-ink`}>不同意</button></>}
                {t.to && <button type="button" onClick={() => go(t)} className={`${btn} border-line bg-surface text-ink hover:border-ink`}>{t.act}</button>}
                {!t.auto && <button type="button" onClick={() => store.done(t.id)} className={`${btn} border-line bg-surface text-ink hover:border-ink`}>做完了</button>}
                {t.auto && !t.leave && t.id !== 'reply' && <button type="button" aria-label={`這週先不提醒：${t.title}`} title="這週先不提醒" onClick={() => store.hide(hideKey(t), hideUntil(today), today)} className="flex h-11 w-9 items-center justify-center text-muted hover:text-ink"><X className="h-4 w-4" /></button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {(rows.length > PREVIEW || hiddenCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-line px-4">
          {rows.length > PREVIEW ? <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex h-11 items-center gap-1 text-sm font-bold text-ink">{open ? '收起來' : `還有 ${rows.length - PREVIEW} 件`}<ChevronDown className={`h-4 w-4 ${open ? 'rotate-180' : ''}`} /></button> : <span />}
          {hiddenCount > 0 && <button type="button" onClick={store.showAll} className="h-11 text-sm text-muted underline underline-offset-4">{hiddenCount} 件這週不提醒，叫回來</button>}
        </div>
      )}
    </HomeCard>
  );
}
