import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { GROUP_BADGE_LIGHT } from '../data/defaultGroups';
import { LIGHTS, LIGHT_ORDER, countLights } from '../features/status-light/statusLight';

const NO_LIGHTS = new Map();

function GroupedAthleteSidebar({
  groups,
  teamSnapshots,
  lights = NO_LIGHTS,
  selectedAthleteId,
  onSelectAthlete,
  onAddAthlete,
}) {
  const [search, setSearch] = useState('');
  const [activeGroupFilter, setActiveGroupFilter] = useState('all');
  const [activeGradeFilter, setActiveGradeFilter] = useState('all');
  const [collapsed, setCollapsed] = useState({});

  const availableGrades = useMemo(() => {
    const order = ['國一', '國二', '國三', '公開'];
    const found = new Set(teamSnapshots.map(({ athlete }) => athlete.grade).filter(Boolean));
    return order.filter((g) => found.has(g)).concat([...found].filter((g) => !order.includes(g)));
  }, [teamSnapshots]);

  const filteredSnapshots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamSnapshots.filter(({ athlete }) => {
      const gId = athlete.groupId || 'distance';
      const matchGroup = activeGroupFilter === 'all' || gId === activeGroupFilter;
      const matchGrade = activeGradeFilter === 'all' || (athlete.grade || '') === activeGradeFilter;
      const matchText =
        !q ||
        athlete.name.toLowerCase().includes(q) ||
        String(athlete.classSeat || '').toLowerCase().includes(q) ||
        String(athlete.mainEvent || '').toLowerCase().includes(q) ||
        String(athlete.grade || '').toLowerCase().includes(q);
      return matchGroup && matchGrade && matchText;
    });
  }, [teamSnapshots, search, activeGroupFilter, activeGradeFilter]);

  const groupedList = useMemo(() => {
    const visibleGroups =
      activeGroupFilter === 'all'
        ? groups
        : groups.filter((g) => g.id === activeGroupFilter);

    return visibleGroups.map((g) => {
      const members = filteredSnapshots.filter(
        ({ athlete }) => (athlete.groupId || 'distance') === g.id
      );
      const found = members.map(({ athlete }) => lights.get(athlete.id)?.light);
      return { ...g, members, stop: found.filter((x) => x === 'stop').length, care: found.filter((x) => x === 'care').length };
    });
  }, [groups, filteredSnapshots, activeGroupFilter, lights]);
  const totals = useMemo(() => countLights(lights), [lights]);

  const toggleGroup = (id) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="px-3 py-2">
      {/* 搜尋（姓名、班級座號、主項）與新增 */}
      <div className="mb-1.5 flex gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="text"
            aria-label="搜尋選手"
            placeholder={`搜尋 ${filteredSnapshots.length} 位選手`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full rounded-xs border border-line bg-surface pl-8 pr-2 text-xs text-ink placeholder-muted focus:border-track focus:outline-none"
          />
        </div>
        <button type="button" onClick={onAddAthlete} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xs border border-line px-2 text-xs font-bold text-track hover:text-ink">
          新增
        </button>
      </div>

      <div className="mb-1 grid grid-cols-2 gap-1.5">
        {[['組別', activeGroupFilter, setActiveGroupFilter, groups.map((g) => [g.id, g.short_name])], ['年級', activeGradeFilter, setActiveGradeFilter, availableGrades.map((g) => [g, g])]].map(([label, value, set, options]) => (
          <select key={label} aria-label={label} value={value} onChange={(e) => set(e.target.value)} className="h-8 rounded-xs border border-line bg-surface px-1.5 text-xs font-bold text-ink">
            <option value="all">全部{label}</option>
            {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        ))}
      </div>

      <ul aria-label="燈號說明" className="mb-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 px-1.5 text-[0.6875rem] text-muted">
        {LIGHT_ORDER.map((id) => <li key={id} className="flex items-center gap-1 whitespace-nowrap"><span aria-hidden="true" className={LIGHTS[id].dot} />{LIGHTS[id].label} {totals[id]}</li>)}
      </ul>

      {/* 可摺疊分組選手清單 */}
      <div className="space-y-1.5">
        {groupedList.filter((g) => g.members.length).map((group) => {
          const isClosed = Boolean(collapsed[group.id]);
          const badgeCls = GROUP_BADGE_LIGHT[group.color] || GROUP_BADGE_LIGHT.blue;

          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-1.5 py-1 rounded-xs text-[0.6875rem] font-bold text-ink/80 hover:text-ink hover:bg-subtle transition"
              >
                <span className="flex items-center gap-1 min-w-0">
                  {isClosed ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-muted" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-muted" />
                  )}
                  <span className="truncate">{group.name}</span>
                  {['stop', 'care'].filter((id) => group[id] > 0).map((id) => (
                    <span key={id} className={`flex shrink-0 items-center gap-1 ${LIGHTS[id].text}`}><span aria-hidden="true" className={LIGHTS[id].dot} />{LIGHTS[id].label} {group[id]}</span>
                  ))}
                </span>
                <span className={`px-1.5 py-0 rounded-xs border font-mono text-[0.625rem] num-precision ${badgeCls}`}>
                  {group.members.length}
                </span>
              </button>

              {!isClosed && (
                <div className="pl-1">
                  {group.members.length === 0 ? (
                    <div className="px-2.5 py-1.5 text-[0.6875rem] text-muted">
                      這組還沒有人
                    </div>
                  ) : (
                    group.members.map(({ athlete, phys }) => {
                      const active = athlete.id === selectedAthleteId;
                      const { light = 'off', why = '' } = lights.get(athlete.id) || {};
                      const lamp = LIGHTS[light];

                      return (
                        <button
                          key={athlete.id}
                          type="button"
                          onClick={() => onSelectAthlete(athlete.id)}
                          className={`w-full flex items-center justify-between min-h-10 px-2 rounded-xs text-left text-xs transition lg:min-h-8 ${
                            active
                              ? 'bg-track-tint text-ink border border-transparent'
                              : 'hover:bg-subtle text-ink/80 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span role="img" aria-label={lamp.label} title={why} className={lamp.dot} />
                            <span className="font-bold truncate">{athlete.name}</span>
                            {athlete.grade && (
                              <span className="text-[0.625rem] text-muted shrink-0">
                                {athlete.grade}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0 num-precision">
                            {(light === 'stop' || light === 'care') && <span aria-hidden="true" className={`text-[0.6875rem] font-bold ${lamp.text}`}>{lamp.label}</span>}
                            {phys.readinessEval.hasEvidence && (
                              <span title="準備度" className="font-mono text-[0.625rem] text-muted">{phys.readinessEval.scoreText}</span>
                            )}
                            <span className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded-xs bg-surface text-ink/80 font-semibold">
                              {athlete.mainEvent}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default React.memo(GroupedAthleteSidebar);
