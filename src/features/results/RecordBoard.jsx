import { Fragment, useState } from 'react';
import { ChevronDown, Pencil, Plus } from 'lucide-react';
import { WindGaugeBadge } from '../../components/ui/TrackPrimitives';

const COLS = 'lg:grid-cols-[8.5rem_6rem_minmax(9rem,1fr)_minmax(11rem,1.2fr)_minmax(7rem,0.8fr)_6.5rem]';
const md = (iso) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '');

function Ranking({ sec, year }) {
  return (
    <ol className="space-y-2 border-t border-line bg-paper px-4 py-3">
      {sec.entries.map((e, i) => (
        <li key={`${e.athleteId}-${i}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <span className="w-5 shrink-0 tabular-nums text-muted">{i + 1}</span>
          <strong className="min-w-[5rem] text-ink">{e.isRelay && e.relayMembers?.length ? e.relayMembers.join('、') : e.athleteName}</strong>
          <strong className="w-20 tabular-nums text-ink">{e.record.formattedMark}</strong>
          {e.record.wind !== null && <WindGaugeBadge wind={e.record.wind} />}
          <span className="min-w-0 flex-1 text-muted">{[e.record.meetName, year === 'all' ? e.record.meetDate : md(e.record.meetDate)].filter(Boolean).join('　')}</span>
          {e.qualifying?.hasStandard && <span className={e.qualifying.qualified ? 'font-bold text-turf' : 'text-muted'}>{e.qualifying.shortBadge}</span>}
        </li>
      ))}
    </ol>
  );
}

function EventRow({ sec, year, open, onToggle, onEditTeam, onLog }) {
  const best = sec.entries[0];
  const gap = best?.qualifying;
  const more = sec.entries.length > 1;
  return (
    <Fragment>
      <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 lg:gap-4 ${COLS}`}>
        <strong className="text-base text-ink">{sec.event}</strong>
        <span className="text-right text-sm tabular-nums text-muted lg:text-left"><span className="lg:hidden">標準 </span>{sec.standard?.mark || '—'}</span>
        <button type="button" onClick={() => onEditTeam(sec)} className="group col-span-2 flex min-h-11 items-center gap-2 rounded-xs text-left text-sm lg:col-span-1">
          <span className="w-16 shrink-0 text-muted lg:hidden">隊上最高</span>
          {sec.teamRecord ? <span className="min-w-0"><strong className="tabular-nums text-ink">{sec.teamRecord.mark || '—'}</strong><span className="ml-2 text-ink">{sec.teamRecord.holderName}</span><span className="ml-2 text-xs text-muted">{sec.teamRecord.year}</span></span> : <span className="text-muted">還沒填</span>}
          <Pencil className="h-3.5 w-3.5 shrink-0 text-muted/60 group-hover:text-ink" />
        </button>
        <button type="button" disabled={!more} aria-expanded={more ? open : undefined} onClick={onToggle} className="col-span-2 flex min-h-11 items-center gap-2 text-left text-sm lg:col-span-1">
          <span className="w-16 shrink-0 text-muted lg:hidden">{year === 'all' ? '歷年最好' : '今年最好'}</span>
          {best ? <span className="min-w-0 truncate"><strong className="text-base tabular-nums text-ink">{best.record.formattedMark}</strong><span className="ml-2 text-ink">{best.athleteName}</span>{best.record.isWindLegal === false && <span className="ml-2 text-xs text-muted">超風</span>}</span> : <span className="text-muted">還沒有成績</span>}
          {more && <span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-muted">{sec.entries.length} {sec.isRelay ? '組' : '人'}<ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} /></span>}
        </button>
        <div className="text-sm">
          {gap?.hasStandard ? <><span className={gap.qualified ? 'font-bold text-turf' : 'text-ink'}>{gap.shortBadge}</span><span className="mt-1 block h-1 overflow-hidden rounded-full bg-subtle"><span className={`block h-full ${gap.qualified ? 'bg-turf' : 'bg-ink/60'}`} style={{ width: `${gap.progressPct}%` }} /></span></> : <span className="hidden text-muted lg:inline">—</span>}
        </div>
        <button type="button" onClick={() => onLog(sec.event)} className="inline-flex h-10 items-center justify-center gap-1 rounded-xs border border-line px-3 text-sm font-bold text-ink hover:border-ink"><Plus className="h-3.5 w-3.5" />成績</button>
      </div>
      {open && more && <Ranking sec={sec} year={year} />}
    </Fragment>
  );
}

/** 每個項目一列：參賽標準、隊上最高、今年最好、還差多少。沒成績的項目收在下面 */
export default function RecordBoard({ board, year, onEditTeam, onLog }) {
  const [openKey, setOpenKey] = useState('');
  const used = board.sections.filter((s) => s.entries.length || s.teamRecord);
  const empty = board.sections.filter((s) => !s.entries.length && !s.teamRecord);
  const row = (sec) => <li key={sec.teamRecordKey}><EventRow sec={sec} year={year} open={openKey === sec.teamRecordKey} onToggle={() => setOpenKey((k) => (k === sec.teamRecordKey ? '' : sec.teamRecordKey))} onEditTeam={onEditTeam} onLog={onLog} /></li>;
  const head = (
    <div className={`hidden gap-4 border-b border-line px-4 py-2 text-xs text-muted lg:grid ${COLS}`}>
      <span>項目</span><span>參賽標準</span><span>隊上最高</span><span>{year === 'all' ? '歷年最好' : `${year} 最好`}</span><span>和標準比</span><span />
    </div>
  );
  return (
    <div className="space-y-4">
      {used.length > 0 && <section className="field-sheet overflow-hidden">{head}<ul className="divide-y divide-line">{used.map(row)}</ul></section>}
      {empty.length > 0 && (
        <details className="field-sheet overflow-hidden" open={used.length === 0}>
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold text-ink">還沒有成績的項目<span className="ml-2 font-normal text-muted">{empty.length} 項</span></summary>
          <div className="border-t border-line">{used.length === 0 && head}<ul className="divide-y divide-line">{empty.map(row)}</ul></div>
        </details>
      )}
    </div>
  );
}
