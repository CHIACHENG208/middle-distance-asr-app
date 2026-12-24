import { useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Copy, Search, Users } from 'lucide-react';
import { formatParentSummary } from '../raceDayModel';
import { filterRosterRows, toggleAthleteInList } from '../raceRosterModel';

export default function AthleteRosterMatrix({
  meet,
  rosterRows = [],
  trainingGroups = [],
  canEditRace = false,
  onUpdateMeet,
  onCopyText,
}) {
  const [mode, setMode] = useState('all'); // 'all' | 'competing' | 'idle'
  const [groupFilter, setGroupFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editingAthleteId, setEditingAthleteId] = useState(null);

  const filtered = useMemo(
    () => filterRosterRows(rosterRows, { mode, groupFilter, query }),
    [rosterRows, mode, groupFilter, query]
  );

  const competingCount = useMemo(() => rosterRows.filter((r) => r.hasRace).length, [rosterRows]);
  const idleCount = rosterRows.length - competingCount;

  const handleToggleEntry = (entryId, athleteId) => {
    if (!canEditRace) return;
    const nextEntries = toggleAthleteInList(meet.entries || [], entryId, athleteId);
    onUpdateMeet({ ...meet, entries: nextEntries });
  };

  const handleToggleAssembly = (asmId, athleteId) => {
    if (!canEditRace) return;
    const nextAssemblies = toggleAthleteInList(meet.assemblies || [], asmId, athleteId);
    onUpdateMeet({ ...meet, assemblies: nextAssemblies });
  };

  return (
    <div className="space-y-3">
      <div data-guide="find" className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `全隊 (${rosterRows.length})` },
            { id: 'competing', label: `有出賽 (${competingCount})` },
            { id: 'idle', label: `無賽程／正常上課 (${idleCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`h-10 rounded border px-3 font-bold ${
                mode === tab.id ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="h-10 rounded border border-line bg-surface px-2.5 text-ink"
          >
            <option value="all">全部組別</option>
            {trainingGroups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋姓名、座號或項目"
              className="h-10 w-44 rounded border border-line bg-surface pl-8 pr-2.5 text-ink"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="field-sheet p-6 text-center text-xs text-muted">
          <Users className="mx-auto mb-1.5 h-5 w-5 opacity-50" />
          目前篩選條件下無隊員資料
        </div>
      ) : (
        <div className="divide-y divide-line field-sheet overflow-hidden text-xs">
          {filtered.map((row) => {
            const isEditing = editingAthleteId === row.athlete.id;
            const packet = {
              assemblies: row.assemblies,
              entries: row.entries,
              notices: meet?.notices || [],
            };
            return (
              <div data-guide="row" key={row.athlete.id} className="p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-ink">{row.athlete.name}</span>
                    {row.athlete.classSeat && (
                      <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted">
                        {row.athlete.classSeat}
                      </span>
                    )}
                    {row.hasRace ? (
                      <span className="rounded bg-turf-tint px-2 py-0.5 font-bold text-turf">
                        出賽 {row.entryCount} 項
                      </span>
                    ) : (
                      <span className="rounded bg-paper px-2 py-0.5 text-muted">無賽程（正常上課）</span>
                    )}
                    {row.conflicts.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded bg-sand-tint px-2 py-0.5 font-bold text-sand">
                        <AlertTriangle className="h-3 w-3" />
                        撞場：{row.conflicts.map((c) => `${c.first}↔${c.second} (${c.gapMins}分)`).join('、')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {row.hasRace && (
                      <button
                        type="button"
                        onClick={() => onCopyText(formatParentSummary(meet, row.athlete, packet), `已複製 ${row.athlete.name} 個人通知`)}
                        className="inline-flex h-10 items-center gap-1 rounded border border-line bg-surface px-2.5 font-bold text-ink hover:bg-subtle"
                      >
                        <Copy className="h-3 w-3" />
                        複製個人通知
                      </button>
                    )}
                    {canEditRace && (
                      <button
                        type="button"
                        onClick={() => setEditingAthleteId(isEditing ? null : row.athlete.id)}
                        className={`inline-flex h-10 items-center gap-1 rounded border px-2.5 font-bold ${
                          isEditing ? 'border-track bg-track text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
                        }`}
                      >
                        <CheckSquare className="h-3 w-3" />
                        {isEditing ? '收合派項' : '勾選項目'}
                      </button>
                    )}
                  </div>
                </div>

                {row.hasRace && (
                  <div className="flex flex-wrap gap-1.5">
                    {row.assemblies.map((a) => (
                      <span key={a.id} className="rounded border border-line bg-paper px-2 py-0.5 text-[0.6875rem] text-ink">
                        集合 {a.dateLabel} {a.time} {a.location}
                      </span>
                    ))}
                    {row.entries.map(({ entry, times }) => (
                      <span key={entry.id} className="rounded border border-track/30 bg-track-tint px-2 py-0.5 text-[0.6875rem] font-bold text-track">
                        {entry.date} {entry.eventName}({entry.round}) {times.raceTime}
                      </span>
                    ))}
                  </div>
                )}

                {isEditing && canEditRace && (
                  <div className="mt-2 rounded border border-line bg-paper p-3 space-y-2.5">
                    <div>
                      <div className="mb-1.5 font-bold text-ink">指派比賽場次</div>
                      <div className="flex flex-wrap gap-2">
                        {(meet.entries || []).length === 0 && <span className="text-muted">還沒有賽程，先到「賽程」加</span>}
                        {(meet.entries || []).map((e) => {
                          const checked = (e.athleteIds || []).includes(row.athlete.id);
                          return (
                            <label key={e.id} className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 cursor-pointer">
                              <input type="checkbox" checked={checked} onChange={() => handleToggleEntry(e.id, row.athlete.id)} />
                              <span>{e.date} {e.eventName}({e.round})</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    {(meet.assemblies || []).length > 0 && (
                      <div>
                        <div className="mb-1.5 font-bold text-ink">指派集合梯次</div>
                        <div className="flex flex-wrap gap-2">
                          {(meet.assemblies || []).map((a) => {
                            const checked = (a.athleteIds || []).includes(row.athlete.id);
                            return (
                              <label key={a.id} className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2.5 py-1 cursor-pointer">
                                <input type="checkbox" checked={checked} onChange={() => handleToggleAssembly(a.id, row.athlete.id)} />
                                <span>{a.dateLabel} {a.time} {a.location}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
