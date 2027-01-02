import { useMemo, useState } from 'react';
import { Copy, Search } from 'lucide-react';
import { dayOf, md } from '../../coach-home/dateText';
import { smallBtn } from '../../coach-home/HomeCard';
import { formatParentSummary } from '../raceDayModel';
import { filterRosterRows, toggleAthleteInList } from '../raceRosterModel';

const field = 'h-11 rounded-xs border border-line bg-surface px-3 text-base text-ink outline-none focus:border-track';
const day = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || '') ? md(dayOf(d)) : d || '');
const Choice = ({ on, onClick, children }) => <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-11 rounded-xs px-3 py-1.5 text-left text-sm font-bold ${on ? 'bg-ink text-white' : 'tint-btn text-ink'}`}>{children}</button>;

/** 換個方向看：一個人比哪些項目。有出賽的排前面 */
export default function AthleteRosterMatrix({ meet, rosterRows = [], trainingGroups = [], canEditRace = false, onUpdateMeet, onCopyText }) {
  const [mode, setMode] = useState('all'); // 'all' | 'competing' | 'idle'
  const [groupFilter, setGroupFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);

  const list = useMemo(() => {
    const rows = filterRosterRows(rosterRows, { mode, groupFilter, query });
    return [...rows.filter((r) => r.hasRace), ...rows.filter((r) => !r.hasRace)];
  }, [rosterRows, mode, groupFilter, query]);
  const racing = useMemo(() => rosterRows.filter((r) => r.hasRace).length, [rosterRows]);
  const toggle = (key, itemId, athleteId) => canEditRace && onUpdateMeet({ ...meet, [key]: toggleAthleteInList(meet[key] || [], itemId, athleteId) });

  return (
    <section className="field-sheet overflow-hidden">
      <div data-guide="find" className="card-band flex flex-wrap items-center gap-2 px-4 py-2">
        <div role="group" aria-label="看誰" className="wk-seg flex rounded-full p-1">
          {[['all', '全隊', rosterRows.length], ['competing', '有出賽', racing], ['idle', '沒出賽', rosterRows.length - racing]].map(([id, text, n]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={`h-10 whitespace-nowrap rounded-full px-3.5 text-sm font-bold ${mode === id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{text} <span className="font-normal tabular-nums">{n}</span></button>
          ))}
        </div>
        <select aria-label="組別" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={`${field} sm:ml-auto`}><option value="all">全部組別</option>{trainingGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <label className="relative min-w-[10rem] flex-1 sm:flex-none"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input aria-label="找人" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="姓名、座號或項目" className={`${field} w-full pl-9 sm:w-52`} /></label>
      </div>
      {list.length === 0 ? <p className="border-t border-line p-6 text-center text-base text-muted">找不到符合的人。</p> : (
        <ul className="roster-cols">
          {list.map(({ athlete, hasRace, entryCount, entries, assemblies, conflicts }) => {
            const editing = editingId === athlete.id;
            return (
              <li data-guide="row" key={athlete.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-base font-bold text-ink">{athlete.name}<span className="ml-2 text-sm font-normal text-muted">{[athlete.classSeat, hasRace ? `${entryCount} 項` : '沒出賽'].filter(Boolean).join('　')}</span></p>
                  <span className="row-btns flex shrink-0 items-center gap-1.5">
                  {hasRace && <button type="button" aria-label={`複製 ${athlete.name} 個人通知`} title="複製個人通知" onClick={() => onCopyText(formatParentSummary(meet, athlete, { assemblies, entries, notices: meet?.notices || [] }), `已複製 ${athlete.name} 個人通知`)} className="tint-btn flex h-11 w-11 items-center justify-center rounded-xs text-ink"><Copy className="h-4 w-4" /></button>}
                  {canEditRace && <button type="button" aria-expanded={editing} onClick={() => setEditingId(editing ? null : athlete.id)} className={smallBtn}>{editing ? '好了' : '加項目'}</button>}
                  </span>
                </div>
                {hasRace && (
                  <ul className="space-y-1 text-base text-ink">
                    {entries.map(({ entry, times }) => <li key={entry.id} className="cell grid grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-2 rounded-xs px-2.5 py-1.5"><span className="text-muted tabular-nums">{day(entry.date)}</span><span className="font-bold">{entry.eventName}<span className="ml-1.5 font-normal">{entry.round}</span></span><span className="tabular-nums">{times.raceTime || '時間未定'}</span></li>)}
                    {assemblies.map((a) => <li key={a.id} className="px-2.5 text-sm text-muted">集合 {[a.dateLabel, a.time, a.location].filter(Boolean).join(' ')}</li>)}
                  </ul>
                )}
                {conflicts.map((c) => <p key={`${c.date}-${c.first}-${c.second}`} className="text-sm font-bold text-alert">撞場：{c.first}和{c.second}只差 {c.gapMins} 分鐘</p>)}
                {editing && (
                  <div className="space-y-3 rounded-xs bg-paper p-3">
                    <div role="group" aria-label="比哪幾場" className="flex flex-wrap gap-1.5">
                      {(meet.entries || []).length === 0 && <span className="text-sm text-muted">還沒有賽程，先到「賽程」加。</span>}
                      {(meet.entries || []).map((e) => <Choice key={e.id} on={(e.athleteIds || []).includes(athlete.id)} onClick={() => toggle('entries', e.id, athlete.id)}>{day(e.date)} {e.eventName} {e.round}</Choice>)}
                    </div>
                    {(meet.assemblies || []).length > 0 && (
                      <div role="group" aria-label="跟哪一車" className="flex flex-wrap gap-1.5">
                        {meet.assemblies.map((a) => <Choice key={a.id} on={(a.athleteIds || []).includes(athlete.id)} onClick={() => toggle('assemblies', a.id, athlete.id)}>集合 {[a.dateLabel, a.time, a.location].filter(Boolean).join(' ')}</Choice>)}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
