import { useMemo } from 'react';
import { bestSession, isRanked, scoreSession } from '../../../engine/combinedSession';
import { COMBINED_DIVISIONS, DIVISION_ORDER, formatMark } from '../../../engine/combinedEvents';
import { isCombinedPointsEvent } from '../../../engine/seasonEngine';
import { signed, tone } from './LiveRow';

const btn = 'h-11 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink';
const cell = (i) => (i.status === 'nm' ? '沒成績' : i.status === 'dns' ? '沒出賽' : i.value === null ? '—' : formatMark(i.event, i.value, i.hand));

/** 全隊：每位選手最佳和最近一場。點了才進個人 */
function TeamHistory({ athletes, sessions, onOpen }) {
  const rows = useMemo(() => athletes.flatMap((a) => DIVISION_ORDER.flatMap((divisionId) => {
    const own = sessions.filter((s) => s.athlete_id === a.id && s.division_id === divisionId && isRanked(s)).sort((x, y) => y.start_date.localeCompare(x.start_date));
    return own.length ? [{ a, divisionId, n: own.length, best: scoreSession(bestSession(own)).total, last: own[0], lastTotal: scoreSession(own[0]).total }] : [];
  })).sort((x, y) => DIVISION_ORDER.indexOf(x.divisionId) - DIVISION_ORDER.indexOf(y.divisionId) || y.best - x.best), [athletes, sessions]);
  if (!rows.length) return <p className="field-sheet p-6 text-center text-sm text-muted">還沒有比完的全能成績。比完按「比完，存成績」，或用「補登」把以前的加進來。</p>;
  return (
    <section className="field-sheet divide-y divide-line overflow-hidden">
      {rows.map((r) => (
        <button key={`${r.a.id}-${r.divisionId}`} type="button" onClick={() => onOpen(r.a.id)} className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-4 py-3 text-left hover:bg-paper">
          <span><strong className="block text-sm text-ink">{r.a.name}</strong><span className="text-sm text-muted">{COMBINED_DIVISIONS[r.divisionId].name}｜{r.n} 場</span></span>
          <span className="text-right text-sm text-muted">最近 {r.last.start_date}<strong className="block text-base tabular-nums text-ink">{r.lastTotal}</strong></span>
          <span className="text-right text-sm text-muted">最佳<strong className="block font-scoreboard text-2xl font-extrabold tabular-nums text-ink">{r.best}</strong></span>
        </button>
      ))}
    </section>
  );
}

/** 一位選手的每一場：總分、和前一場差多少、各項成績和得分 */
function AthleteHistory({ athlete, sessions, results, onEdit, onDelete }) {
  const own = sessions.filter((s) => s.athlete_id === athlete.id && s.status === 'finished').sort((x, y) => y.start_date.localeCompare(x.start_date));
  const ids = new Set(sessions.map((s) => s.id));
  const others = results.filter((r) => isCombinedPointsEvent(r.event) && !ids.has(r.id));
  if (!own.length && !others.length) return <p className="field-sheet p-6 text-center text-sm text-muted">{athlete.name}還沒有全能成績。</p>;
  return (
    <div className="space-y-3">
      {own.map((s) => {
        const score = scoreSession(s);
        const ranked = isRanked(s);
        const peers = own.filter((x) => x.division_id === s.division_id && isRanked(x));
        const before = peers.find((x) => x.start_date < s.start_date);
        const prev = before ? scoreSession(before) : null;
        const isBest = ranked && bestSession(peers)?.id === s.id;
        return (
          <section key={s.id} className="field-sheet overflow-hidden">
            <header className="card-band flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
              <div className="mr-auto min-w-0"><h3 className="text-base font-black text-ink">{s.meet_name}{isBest && <span className="ml-2 rounded-xs bg-turf-tint px-2 py-0.5 text-sm text-turf">個人最佳</span>}</h3><p className="text-sm text-muted">{s.start_date}｜{score.division.name}</p></div>
              {ranked && prev && <span className="text-sm text-muted">比前一場 <strong className={`text-sm ${tone(score.total - prev.total)}`}>{signed(score.total - prev.total)}</strong></span>}
              <strong className="font-scoreboard text-3xl font-extrabold tabular-nums text-ink">{score.abandoned ? '棄賽' : score.total}</strong>
              <span className="row-btns flex gap-2">{(score.detailed || score.abandoned) && <button type="button" onClick={() => onEdit(s)} className={btn}>改成績</button>}<button type="button" onClick={() => onDelete(s)} className={btn}>刪除</button></span>
            </header>
            {score.detailed && (
              <div className="grid grid-cols-3 gap-px border-t border-line bg-line sm:grid-cols-5">
                {score.items.map((it, i) => (
                  <div key={it.event.id} className="bg-surface px-3 py-2 text-sm text-muted">{it.event.short}<strong className="block text-sm tabular-nums text-ink">{cell(it)}</strong><span className="tabular-nums">{it.points === null ? '—' : `${it.points} 分`}{prev?.complete && it.points !== null && <b className={`ml-1 ${tone(it.points - prev.items[i].points)}`}>{signed(it.points - prev.items[i].points)}</b>}</span></div>
                ))}
              </div>
            )}
            {!score.detailed && <p className="border-t border-line px-4 py-2 text-sm text-muted">只有總分，不能比單項</p>}
          </section>
        );
      })}
      {others.length > 0 && (
        <section className="field-sheet p-4">
          <h3 className="band-top text-base font-black text-ink">成績庫裡只有總分的</h3>
          <ul className="mt-2 divide-y divide-line text-sm">{others.map((r) => <li key={r.id} className="flex justify-between gap-3 py-2"><span className="text-muted">{String(r.meet_date || r.meetDate || '').slice(0, 10)}　{r.meet_name || r.meetName}</span><strong className="tabular-nums text-ink">{Math.round(Number(r.mark_value ?? r.markValue) || 0) || r.mark_raw || r.markRaw} 分</strong></li>)}</ul>
        </section>
      )}
    </div>
  );
}

export default function HistoryPanel({ athletes, athlete, sessions, results, showOne, onOpen, onBack, onAdd, onEdit, onDelete }) {
  return (
    <div className="space-y-3" data-guide="ce-body">
      <div className="flex flex-wrap items-center gap-2">
        {showOne && <button type="button" onClick={onBack} className={btn}>看全隊</button>}
        <h2 className="mr-auto text-base font-bold text-ink">{showOne ? `${athlete.name}的全能成績` : '全隊的全能成績'}</h2>
        <button type="button" onClick={onAdd} className={btn}>補登</button>
      </div>
      {showOne ? <AthleteHistory athlete={athlete} sessions={sessions} results={results} onEdit={onEdit} onDelete={onDelete} /> : <TeamHistory athletes={athletes} sessions={sessions} onOpen={onOpen} />}
    </div>
  );
}
