import { useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { HALF_KINDS, HALF_LABEL } from '../meetDayModel';
import { isRelayEvent } from '../../results/relayUtils';
import BoardDialog from './BoardDialog';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';
const NEED_MORE = new Set(['race', 'school_train']); // 選完還有東西可以填，視窗先不關

function RaceRow({ race, athleteId, date, days, onResult, onAdvance }) {
  const { entry } = race;
  const [mark, setMark] = useState(race.result || '');
  const [kept, setKept] = useState(race.result || '');
  const [next, setNext] = useState(null);
  const relay = isRelayEvent(entry.eventName);
  return (
    <div className="space-y-2 rounded-xs border border-line p-3">
      <div className="flex items-baseline justify-between gap-2">
        <strong>{entry.eventName} {entry.round}</strong>
        <span className="tabular-nums text-muted">{race.raceTime || '時間未定'}{race.checkinTime ? `，${race.checkinTime} 檢錄` : ''}</span>
      </div>
      <div className="flex gap-2">
        <input aria-label={`${entry.eventName}成績`} value={mark} onChange={(e) => setMark(e.target.value)} placeholder="成績，例：12.35、4:32.10、1.65" className={`${field} min-w-0 flex-1 tabular-nums`} />
        <button type="button" disabled={!mark.trim() || mark.trim() === kept} onClick={async () => (await onResult(entry, relay ? entry.athleteIds : [athleteId], mark.trim())) && setKept(mark.trim())}
          className="btn-sub h-11 shrink-0 rounded-xs bg-ink px-4 font-bold text-white disabled:opacity-40">{kept && mark.trim() === kept ? '已記' : '記成績'}</button>
      </div>
      {relay && <p className="text-xs text-muted">接力會一起記給 {(entry.athleteIds || []).length} 個人</p>}
      {next ? (
        <div className="flex flex-wrap items-end gap-2">
          <select aria-label="哪一天" value={next.date} onChange={(e) => setNext({ ...next, date: e.target.value })} className={`${field} w-auto`}>{days.filter((d) => d >= date).map((d) => <option key={d} value={d}>{Number(d.slice(5, 7))}/{Number(d.slice(8))}</option>)}</select>
          <input aria-label="幾點" type="time" value={next.time} onChange={(e) => setNext({ ...next, time: e.target.value })} className={`${field} w-32`} />
          <button type="button" onClick={() => onAdvance(entry, relay ? entry.athleteIds : [athleteId], { ...next, round: '決賽' })} className="h-11 rounded-xs bg-track px-4 font-bold text-white">排進決賽</button>
          <p className="w-full text-xs text-muted">時間還沒公布可以先空著，之後再補</p>
        </div>
      ) : (
        !/決賽/.test(entry.round || '') && <button type="button" onClick={() => setNext({ date, time: '' })} className="h-11 rounded-xs border border-line px-4 font-bold hover:border-ink">進決賽</button>
      )}
    </div>
  );
}

/** 點一格之後：選狀態，馬上生效。比賽可以記成績，在校練可以選課表 */
export default function CellSheet({ target, workouts, days, onPick, onRestore, onResult, onAdvance, onClose }) {
  const { date, half, people, cell } = target;
  const one = people.length === 1 ? people[0] : null;
  const [kind, setKind] = useState(cell?.kind || '');
  const [more, setMore] = useState({ note: cell?.note || '', chaperone: cell?.chaperone || '', workoutId: cell?.workoutId || '' });
  const applied = useRef({ kind, ...more });
  const commit = (next) => {
    const before = applied.current;
    if (!next.kind || ['kind', 'note', 'chaperone', 'workoutId'].every((k) => before[k] === next[k])) return;
    applied.current = next;
    onPick(next);
  };
  const pick = (id) => {
    setKind(id);
    const next = { kind: id, note: more.note.trim(), workoutId: id === 'school_train' ? more.workoutId : '', chaperone: id === 'school_train' || id === 'class' ? more.chaperone.trim() : '' };
    commit(next);
    if (!NEED_MORE.has(id)) onClose();
  };
  // 打完字直接關掉也要存，不能要求教練先點別的地方
  const save = (patch = {}) => {
    const next = { ...more, ...patch };
    setMore(next);
    commit({ kind, note: next.note.trim(), chaperone: next.chaperone.trim(), workoutId: next.workoutId });
  };
  const close = () => {
    save();
    onClose();
  };
  const groups = new Set(people.map((p) => p.groupId || 'distance'));
  const list = workouts.filter((w) => (w.groupIds || w.group_ids || []).some((g) => groups.has(g)));
  const title = one ? one.name : `${people.length} 人`;
  return (
    <BoardDialog title={title} sub={`${Number(date.slice(5, 7))}/${Number(date.slice(8))} ${HALF_LABEL[half]}`} onClose={close}>
      <div className="wk-seg grid grid-cols-3 rounded-lg p-1">
        {HALF_KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => pick(k.id)}
            className={`min-h-11 rounded-full font-bold ${kind === k.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{k.label}</button>
        ))}
      </div>

      {one && kind === 'race' && (cell?.races || []).map((r) => (
        <RaceRow key={r.entry.id} race={r} athleteId={one.id} date={date} days={days} onResult={onResult} onAdvance={onAdvance} />
      ))}
      {kind === 'race' && !(cell?.races || []).length && <p className="text-xs text-muted">他這個時段還沒有比賽項目。到「賽程」把他加進場次，時間和集合會自動帶過來。</p>}

      {kind === 'school_train' && (
        <label className="block space-y-1"><span className="text-xs font-bold text-muted">練什麼</span>
          <select value={more.workoutId} onChange={(e) => save({ workoutId: e.target.value })} className={field}>
            <option value="">照這週課表</option>
            {list.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </label>
      )}
      {(kind === 'school_train' || kind === 'class') && (
        <label className="block space-y-1"><span className="text-xs font-bold text-muted">負責的老師</span>
          <input value={more.chaperone} onChange={(e) => setMore({ ...more, chaperone: e.target.value })} onBlur={() => save()} placeholder="可以不填" className={field} />
        </label>
      )}
      {kind && (
        <label className="block space-y-1"><span className="text-xs font-bold text-muted">補充說明</span>
          <input value={more.note} onChange={(e) => setMore({ ...more, note: e.target.value })} onBlur={() => save()} placeholder="可以不填" className={field} />
          <span className="block text-xs text-muted">選手看得到，不要寫受傷或請假原因</span>
        </label>
      )}
      <div className="flex justify-between gap-2 border-t border-line pt-3">
        {cell?.manual || !one ? <button type="button" onClick={() => { onRestore(); onClose(); }} className="link-text flex h-11 items-center gap-1.5 rounded-xs px-2 font-bold text-muted hover:text-ink"><Undo2 className="h-4 w-4" />照賽程自動排</button> : <span />}
        <button type="button" onClick={close} className="h-11 rounded-xs border border-line px-5 font-bold hover:border-ink">完成</button>
      </div>
    </BoardDialog>
  );
}
