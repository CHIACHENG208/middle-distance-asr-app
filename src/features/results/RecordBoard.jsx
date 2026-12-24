import { useState } from 'react';
import { ChevronDown, Pencil, Plus } from 'lucide-react';
import { WindGaugeBadge } from '../../components/ui/TrackPrimitives';

const TOP = 3;
const md = (iso) => (iso ? `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}` : '');

/** 一個人一行：名次、成績、姓名、日期、和標準差多少。電腦上三個人並排。full 時多寫比賽和風速 */
function Entry({ e, rank, year, full }) {
  const { record, qualifying: gap } = e;
  const names = e.isRelay && e.relayMembers?.length ? e.relayMembers.join('、') : e.athleteName;
  const when = year === 'all' ? record.meetDate : md(record.meetDate);
  return (
    <li className="min-w-0 py-0.5 text-sm leading-5">
      <div className={`flex items-baseline gap-x-2 ${e.isRelay ? '' : 'lg:flex-wrap'}`}>
        <span className={`w-3 shrink-0 text-right text-xs tabular-nums ${rank === 1 ? 'font-bold text-ink' : 'text-muted'}`}>{rank}</span>
        <strong className={`w-16 shrink-0 tabular-nums text-ink ${e.isRelay ? '' : 'lg:w-auto'}`}>{record.formattedMark}</strong>
        <span className={`min-w-0 text-ink ${e.isRelay ? '' : 'max-w-[45%] shrink-0 truncate'}`}>{names}</span>
        <span className={`flex min-w-0 flex-1 items-baseline gap-2 text-xs text-muted ${e.isRelay ? '' : 'lg:w-full lg:flex-none lg:pl-5'}`}>
          <span className="shrink-0">{when}</span>
          {gap?.hasStandard && <span className={`ml-auto shrink-0 tabular-nums ${e.isRelay ? '' : 'lg:ml-0'} ${gap.qualified ? 'font-bold text-turf' : ''}`}>{gap.shortBadge}</span>}
        </span>
      </div>
      {full && (record.meetName || record.wind !== null) && <div className="flex flex-wrap items-center gap-x-2 pl-5 text-xs text-muted">{record.meetName}{record.wind !== null && <WindGaugeBadge wind={record.wind} />}</div>}
    </li>
  );
}

function EventRow({ sec, year, open, onToggle, onEditTeam, onLog }) {
  const { entries, teamRecord } = sec;
  const shown = open ? entries : entries.slice(0, TOP);
  return (
    <div data-guide="event" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-4 pb-2 pt-1.5 lg:grid-cols-[13rem_minmax(0,1fr)_auto] lg:gap-x-4">
      <button type="button" data-guide="team" aria-label={`${sec.event}，改隊史紀錄`} onClick={() => onEditTeam(sec)} className="group min-h-11 min-w-0 rounded-xs text-left">
        <span className="flex items-baseline gap-2"><strong className="text-base leading-6 text-ink">{sec.event}</strong>{sec.standard?.mark && <span className="text-xs tabular-nums text-muted">標準 {sec.standard.mark}</span>}</span>
        <span className="flex items-center gap-1.5 text-xs leading-5 text-muted">
          <span className={`min-w-0 ${open ? '' : 'truncate'}`}>隊史 {teamRecord ? <><span className="font-bold tabular-nums">{teamRecord.mark || '—'}</span> {[teamRecord.holderName, teamRecord.year].filter(Boolean).join(' ')}</> : '還沒填'}</span>
          <Pencil className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" />
        </span>
      </button>
      <div data-guide="event-more" className="flex items-center gap-1 lg:order-last">
        {entries.length > 0 && (
          <button type="button" aria-expanded={open} aria-label={open ? `${sec.event}，收起來` : `${sec.event}，看全部 ${entries.length} ${sec.isRelay ? '組' : '人'}和比賽名稱`} onClick={onToggle} className="flex h-10 items-center gap-0.5 rounded-xs px-2 text-xs text-muted hover:text-ink">{entries.length} {sec.isRelay ? '組' : '人'}<ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
        )}
        <button type="button" onClick={() => onLog(sec.event)} className="inline-flex h-10 items-center gap-1 rounded-xs border border-line px-2.5 text-xs font-bold text-ink hover:border-ink"><Plus className="h-3.5 w-3.5" />成績</button>
      </div>
      {entries.length > 0 && (
        <ol className={`col-span-2 min-w-0 lg:col-span-1 ${sec.isRelay ? '' : 'lg:grid lg:grid-cols-3 lg:gap-x-5'}`}>
          {shown.map((e, i) => <Entry key={`${e.athleteId}-${i}`} e={e} rank={i + 1} year={year} full={open} />)}
        </ol>
      )}
    </div>
  );
}

/** 每個項目一格：項目、標準、隊史一小行，下面直接列前三名。沒成績的項目收在最下面 */
export default function RecordBoard({ board, year, onEditTeam, onLog }) {
  const [openKey, setOpenKey] = useState('');
  const used = board.sections.filter((s) => s.entries.length || s.teamRecord);
  const empty = board.sections.filter((s) => !s.entries.length && !s.teamRecord);
  const row = (sec) => <li key={sec.teamRecordKey}><EventRow sec={sec} year={year} open={openKey === sec.teamRecordKey} onToggle={() => setOpenKey((k) => (k === sec.teamRecordKey ? '' : sec.teamRecordKey))} onEditTeam={onEditTeam} onLog={onLog} /></li>;
  return (
    <div className="space-y-4">
      {used.length > 0 && <section className="field-sheet overflow-hidden"><ul className="divide-y divide-line">{used.map(row)}</ul></section>}
      {empty.length > 0 && (
        <details className="field-sheet overflow-hidden" open={used.length === 0}>
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold text-ink">還沒有成績的項目<span className="ml-2 font-normal text-muted">{empty.length} 項</span></summary>
          <ul className="divide-y divide-line border-t border-line">{empty.map(row)}</ul>
        </details>
      )}
    </div>
  );
}
