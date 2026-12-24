import { useRef } from 'react';
import { Pencil, Plus } from 'lucide-react';
import RankBadge from '../../components/common/RankBadge';
import { WindGaugeBadge } from '../../components/ui/TrackPrimitives';

const md = (iso) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '');

/** 成績一樣就同名次，下一位跳號（1、2、2、4）。超風的列在後面，不排名次 */
export function withRanks(entries) {
  let n = 0;
  let last = null;
  return entries.map((e) => {
    if (e.record.isWindLegal === false) return { ...e, rank: null };
    n += 1;
    const value = e.record.markValue;
    const rank = last && value !== undefined && last.value === value ? last.rank : n;
    last = { value, rank };
    return { ...e, rank };
  });
}

function Row({ e, year }) {
  const { record, qualifying: gap } = e;
  const names = e.isRelay && e.relayMembers?.length ? e.relayMembers.join('、') : e.athleteName;
  const when = year === 'all' ? record.meetDate : md(record.meetDate);
  return (
    <li className="flex items-start gap-3 px-4 py-2.5">
      <RankBadge rank={e.rank} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words text-base font-bold leading-snug text-ink">{names}{!e.isRelay && e.grade && <span className="ml-1.5 text-xs font-normal text-muted">{e.grade}</span>}</span>
          <strong className="shrink-0 font-scoreboard text-xl font-extrabold leading-7 tabular-nums text-ink">{record.formattedMark}</strong>
        </div>
        <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
          <span className="min-w-0">{[when, record.meetName].filter(Boolean).join('　')}{record.wind !== null && record.wind !== undefined && <span className="ml-1.5 inline-block align-middle"><WindGaugeBadge wind={record.wind} /></span>}</span>
          {gap?.hasStandard && <span className={`shrink-0 tabular-nums ${gap.qualified ? 'font-bold text-turf' : ''}`}>{gap.shortBadge}</span>}
        </div>
        {gap?.hasStandard && gap.progressPct > 0 && (
          <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-subtle"><span className={`block h-full ${gap.qualified ? 'bg-turf' : 'bg-track'}`} style={{ width: `${gap.progressPct}%` }} /></span>
        )}
      </div>
    </li>
  );
}

function EventCard({ sec, year, onEditTeam, onLog, cardRef }) {
  const { teamRecord } = sec;
  return (
    <section ref={cardRef} data-guide="event" aria-label={`${sec.event}排名`} className="field-sheet scroll-mt-3 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-2 bg-ink py-1.5 pl-4 pr-2 text-white">
        <h2 className="text-lg font-black leading-tight">{sec.event}<span className="ml-2 text-xs font-normal text-white/70">{sec.entries.length ? `${sec.entries.length} ${sec.isRelay ? '組' : '人'}` : ''}</span></h2>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {sec.standard?.mark && <span className="text-xs tabular-nums text-white/80">標準 <strong className="text-sm text-white">{sec.standard.mark}</strong></span>}
          <button type="button" data-guide="event-more" aria-label={`登錄 ${sec.event} 的成績`} onClick={() => onLog(sec.event)} className="inline-flex h-10 items-center gap-1 rounded-xs border border-white/40 px-2.5 text-xs font-bold text-white hover:bg-white/10"><Plus className="h-3.5 w-3.5" />成績</button>
        </div>
      </div>
      <button type="button" data-guide="team" aria-label={`${sec.event}，改隊史紀錄`} onClick={() => onEditTeam(sec)} className="flex min-h-11 w-full items-center gap-2 border-b border-line bg-paper px-4 py-1.5 text-left text-sm text-muted">
        <span className="shrink-0">隊史</span>
        {teamRecord ? <span className="min-w-0 flex-1 text-ink"><strong className="mr-2 font-scoreboard text-base tabular-nums">{teamRecord.mark || '—'}</strong>{[teamRecord.holderName, teamRecord.year].filter(Boolean).join(' ')}</span> : <span className="flex-1">還沒填</span>}
        <Pencil className="h-3.5 w-3.5 shrink-0 opacity-60" />
      </button>
      {sec.entries.length > 0 && <ol className="divide-y divide-line">{withRanks(sec.entries).map((e, i) => <Row key={`${e.athleteId}-${i}`} e={e} year={year} />)}</ol>}
    </section>
  );
}

/** 每個項目一張排名表：全部的人依成績排，看得到名次和離標準多少。沒成績的項目收在最下面 */
export default function RecordBoard({ board, year, onEditTeam, onLog }) {
  const cards = useRef({});
  const used = board.sections.filter((s) => s.entries.length);
  const empty = board.sections.filter((s) => !s.entries.length);
  const card = (sec) => <EventCard key={sec.teamRecordKey} sec={sec} year={year} onEditTeam={onEditTeam} onLog={onLog} cardRef={(el) => { cards.current[sec.teamRecordKey] = el; }} />;
  return (
    <div className="space-y-4">
      {used.length > 1 && (
        <nav aria-label="跳到項目" data-guide="jump" className="flex flex-wrap gap-1.5">
          {used.map((s) => <button key={s.teamRecordKey} type="button" onClick={() => cards.current[s.teamRecordKey]?.scrollIntoView({ block: 'start', behavior: 'smooth' })} className="h-10 rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink hover:border-ink">{s.event}</button>)}
        </nav>
      )}
      {used.length > 0 && <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{used.map(card)}</div>}
      {empty.length > 0 && (
        <details open={used.length === 0}>
          <summary className="field-sheet flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold text-ink">還沒有成績的項目<span className="ml-2 font-normal text-muted">{empty.length} 項</span></summary>
          <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">{empty.map(card)}</div>
        </details>
      )}
    </div>
  );
}
