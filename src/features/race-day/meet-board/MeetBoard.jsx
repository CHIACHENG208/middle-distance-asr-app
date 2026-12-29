import { useCallback, useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import GlassTabs from '../../../components/common/GlassTabs';
import HomeCard, { linkCls } from '../../coach-home/HomeCard';
import { shiftMeetEntryTimes } from '../raceDayModel';
import { advanceTo, clearDelay, delayOf, HALF_LABEL, halfKindMeta, setCells, setGather, setResult } from '../meetDayModel';
import { tripNotice } from '../meetNotices';
import { weekdayOf } from '../raceCountdown';
import CellSheet from './CellSheet';
import MeetMatrix from './MeetMatrix';
import PeopleTable from './PeopleTable';
import TimingPanel from './TimingPanel';
import TripList from './TripList';

const ALL = 'all';
const short = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
const btn = 'inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink';

/** 多日比賽：一天看去比賽和留在學校的人，或整場一起看 */
export default function MeetBoard({ meet, boards, day: picked, onDay: setPicked, athletes, workouts, planText, canEdit, roomy, onUpdate, onCopy, onSaveResult }) {
  const days = useMemo(() => boards.map((b) => b.date), [boards]);
  const [target, setTarget] = useState(null); // 點開的格子
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState(new Set());
  const [showAll, setShowAll] = useState(false);
  const [undo, setUndo] = useState(null);
  const latest = useRef(meet);
  latest.current = meet;

  const view = picked === ALL || days.includes(picked) ? picked : days[0] || '';
  const board = boards.find((b) => b.date === view) || null;
  const nameOf = useMemo(() => new Map(workouts.map((w) => [w.id, w.name])), [workouts]);
  const workoutName = useCallback((id) => nameOf.get(id) || '', [nameOf]);

  /** 每次修改都留一份上一版，做錯可以按復原 */
  const change = (next, text) => {
    setUndo({ meet: latest.current, text });
    latest.current = next;
    onUpdate(next);
  };
  const stopSelecting = () => {
    setSelecting(false);
    setSelection(new Set());
  };
  const go = (id) => {
    stopSelecting();
    setPicked(id);
  };
  const openCell = (date, athlete, half, cell) => {
    if (!selecting) {
      setTarget({ date, half, people: [athlete], cell });
      return;
    }
    const key = `${athlete.id}|${half}`;
    setSelection((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  const byHalf = (half) => [...selection].filter((k) => k.endsWith(`|${half}`)).map((k) => k.slice(0, -3));
  const applyPatch = (patch) => {
    const label = patch === null ? '改回自動' : `改成${halfKindMeta(patch.kind).label}`;
    if (target.bulk) {
      const next = ['am', 'pm'].reduce((m, half) => (byHalf(half).length ? setCells(m, target.date, byHalf(half), half, patch) : m), latest.current);
      change(next, `${selection.size} 格${label}`);
      return;
    }
    const [person] = target.people;
    change(setCells(latest.current, target.date, [person.id], target.half, patch), `${person.name} ${HALF_LABEL[target.half]}${label}`);
  };

  // 練完或在校練要看的課表：有指定就用指定的，沒有就看這週課表那個時段排什麼
  const extraOf = (athlete, half, cell) => {
    if (cell.kind === 'school_train' && cell.workoutId) return workoutName(cell.workoutId);
    return cell.kind === 'school_train' || cell.kind === 'class' ? planText(athlete.id, view, half) : '';
  };
  const late = board ? delayOf(meet, view) : 0;

  if (!days.length) return <p className="field-sheet p-6 text-center text-sm text-muted">先填比賽日期，每天的安排就會出現在這裡。</p>;
  const common = { canEdit, selecting, selection, onCell: (a, half, cell) => openCell(view, a, half, cell), extraOf };
  const stay = board ? board.stay.filter((r) => showAll || ['am', 'pm'].some((h) => r.day[h].manual) || selecting) : [];
  const usual = board ? board.stay.length - board.stay.filter((r) => ['am', 'pm'].some((h) => r.day[h].manual)).length : 0;
  const racers = athletes.filter((a) => boards.some((b) => { const { day } = b.rows.find((r) => r.athlete.id === a.id); return day.away || day.am.manual || day.pm.manual; }));

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlassTabs guide="days" label="哪一天" value={view} onChange={go} items={[...boards.map((b) => ({ id: b.date, label: `${short(b.date)} ${weekdayOf(b.date).replace('週', '')}`, sub: b.away.length ? `${b.away.length} 人` : '' })), ...(days.length > 1 ? [{ id: ALL, label: '整場' }] : [])]} />
        {board && canEdit && <button type="button" aria-pressed={selecting} onClick={() => (selecting ? stopSelecting() : setSelecting(true))} className={btn}>{selecting ? '不選了' : '選多人'}</button>}
      </div>

      {undo && (
        <div className="flex items-center justify-between gap-3 rounded-xs border border-line bg-surface py-1 pl-4 pr-1 text-sm text-ink" role="status">
          <span>{undo.text}</span>
          <button type="button" onClick={() => { onUpdate(undo.meet); latest.current = undo.meet; setUndo(null); }} className="flex h-10 items-center gap-1 rounded-xs px-3 font-bold hover:bg-subtle"><Undo2 className="h-4 w-4" />復原</button>
        </div>
      )}

      {view === ALL && (
        <section className="field-sheet overflow-hidden">
          {racers.length ? <MeetMatrix boards={boards} athletes={racers} canEdit={canEdit} onDay={go} onCell={openCell} /> : <p className="p-6 text-center text-base text-muted">還沒有人排進場次。到「名單」或「賽程」把選手加進去。</p>}
        </section>
      )}

      {board && (
        <div className="day-grid">
          {(board.trips.length > 0 || board.unscheduled.length > 0) && (
            <HomeCard block="trips" guide="trips" title="幾點集合" count={board.trips.length ? `${board.trips.length} 車` : ''}>
              {board.trips.length > 0 && <TripList trips={board.trips} canEdit={canEdit} onGather={(key, time) => change(setGather(latest.current, view, key, time), time ? `集合改成 ${time}` : '集合時間改回自動')} onCopy={(t) => onCopy(tripNotice(meet, board, t), `已複製${t.label}通知`)} />}
              {board.unscheduled.length > 0 && <p className="border-t border-line px-4 py-2.5 text-sm text-ink">{board.unscheduled.map((a) => a.name).join('、')} 的比賽時間還沒填，先當全天公假。填好後會自動算集合時間。</p>}
              {canEdit && board.trips.length > 0 && (
                <div data-guide="late" className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2.5 text-sm">
                  <span className="mr-auto text-muted">{late ? `已延後 ${late} 分` : '大會賽程延後'}</span>
                  {[10, 20, 30].map((m) => <button key={m} type="button" onClick={() => change({ ...latest.current, entries: shiftMeetEntryTimes(latest.current.entries, { date: view, deltaMins: m }) }, `${short(view)} 全部延後 ${m} 分`)} className="tint-btn h-11 rounded-xs px-3 font-bold tabular-nums text-ink">+{m} 分</button>)}
                  {late > 0 && <button type="button" onClick={() => change(clearDelay(latest.current, view), '回到原本時間')} className="h-11 px-2 font-bold text-ink underline underline-offset-4">取消延後</button>}
                </div>
              )}
            </HomeCard>
          )}

          <HomeCard block="away" title="去比賽" count={`${board.away.length} 人`}>
            {board.away.length ? <div data-guide="away" className="border-t border-line"><PeopleTable rows={board.away} lastHead="公假" lastOf={(day) => <><span className="table-narrow">公假 </span>{day.leave}{day.trip && board.trips.length > 1 && <span className="trip-tag text-muted">{day.trip.label}</span>}</>} {...common} /></div> : <p className="border-t border-line px-4 py-4 text-base text-muted">這天沒有人比賽。</p>}
          </HomeCard>

          <HomeCard block="stay" guide="stay" title="留在學校" count={`${board.stay.length} 人`} action={usual > 0 && !selecting && <button type="button" onClick={() => setShowAll((v) => !v)} className={linkCls}>{showAll ? '只看有特別安排的' : `照常上課 ${usual} 人`}</button>}>
            <div className="border-t border-line">{stay.length ? <PeopleTable rows={stay} {...common} /> : <p className="px-4 py-3 text-base text-muted">{board.stay.length ? '都照常上課。要另外安排，按右上角打開名單。' : '全隊都去比賽。'}</p>}</div>
          </HomeCard>
          <TimingPanel meet={meet} open={roomy} onUpdate={(next) => { latest.current = next; onUpdate(next); }} />
        </div>
      )}

      {selecting && selection.size > 0 && (
        <div className="pointer-events-none sticky bottom-24 z-30 flex justify-center lg:bottom-4">
          <div className="liquid-glass pointer-events-auto relative flex items-center gap-1 rounded-full p-1.5 pl-5 text-sm">
            <strong className="mr-2 text-ink">已選 {selection.size} 格</strong>
            <button type="button" onClick={() => setTarget({ date: view, half: byHalf('am').length ? 'am' : 'pm', bulk: true, people: athletes.filter((a) => [...selection].some((k) => k.startsWith(`${a.id}|`))), cell: null })} className="h-11 rounded-full bg-track px-5 font-bold text-white">改成…</button>
            <button type="button" onClick={() => setSelection(new Set())} className="link-text h-11 rounded-full px-4 font-bold text-ink">清除</button>
          </div>
        </div>
      )}

      {target && (
        <CellSheet
          key={`${target.date}-${target.half}-${target.people[0]?.id}`}
          target={target} workouts={workouts} days={days}
          onPick={applyPatch}
          onRestore={() => applyPatch(null)}
          onResult={async (entry, ids, mark) => {
            if (!(await onSaveResult(entry, ids, mark))) return false;
            change(setResult(latest.current, entry.id, ids, mark), `${entry.eventName} 成績 ${mark}`);
            return true;
          }}
          onAdvance={(entry, ids, next) => { change(advanceTo(latest.current, entry.id, ids, next), `${entry.eventName} 排進${next.round}`); setTarget(null); }}
          onClose={() => { setTarget(null); if (target.bulk) stopSelecting(); }}
        />
      )}
    </div>
  );
}
