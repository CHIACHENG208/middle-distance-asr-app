import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, UserPlus } from 'lucide-react';
import { GROUP_BADGE_DARK } from '../data/defaultGroups';

const READINESS_DOT = {
  green: 'bg-[#5EEAD4]',
  normal: 'bg-white/75',
  amber: 'bg-split',
  red: 'bg-track',
};

export default function GroupedAthleteSidebar({
  groups,
  teamSnapshots,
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
      const alertCount = members.filter(({ phys }) => phys.readinessEval.isAlert).length;
      return { ...g, members, alertCount };
    });
  }, [groups, filteredSnapshots, activeGroupFilter]);

  const toggleGroup = (id) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="p-3">
      {/* 標題與新增選手鈕 */}
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-[0.625rem] font-bold uppercase tracking-wider text-white/55">
          選手 {filteredSnapshots.length}
        </span>
        <button
          type="button"
          onClick={onAddAthlete}
          className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-split hover:text-white"
        >
          <UserPlus className="w-3 h-3" />
          新增
        </button>
      </div>

      {/* 搜尋框（支援姓名、班級座號、主項） */}
      <div className="relative mb-2">
        <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="搜尋姓名、座號或項目..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white/5 border border-white/15 rounded-xs text-white placeholder-white/40 focus:outline-none focus:border-track"
        />
      </div>

      <div className="mb-2 grid grid-cols-2 gap-1.5">
        {[['組別', activeGroupFilter, setActiveGroupFilter, groups.map((g) => [g.id, g.short_name])], ['年級', activeGradeFilter, setActiveGradeFilter, availableGrades.map((g) => [g, g])]].map(([label, value, set, options]) => (
          <select key={label} aria-label={label} value={value} onChange={(e) => set(e.target.value)} className="h-8 rounded-xs border border-white/15 bg-ink px-1.5 text-xs font-bold text-white">
            <option value="all">全部{label}</option>
            {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        ))}
      </div>

      {/* 可摺疊分組選手清單 */}
      <div className="space-y-1.5">
        {groupedList.filter((g) => g.members.length).map((group) => {
          const isClosed = Boolean(collapsed[group.id]);
          const badgeCls = GROUP_BADGE_DARK[group.color] || GROUP_BADGE_DARK.blue;

          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-1.5 py-1 rounded-xs text-[0.6875rem] font-bold text-white/80 hover:text-white hover:bg-white/10 transition"
              >
                <span className="flex items-center gap-1 min-w-0">
                  {isClosed ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-white/50" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-white/50" />
                  )}
                  <span className="truncate">{group.name}</span>
                  {group.alertCount > 0 && (
                    <span
                      className="w-2 h-2 rounded-xs bg-split shrink-0"
                      title={`本組有 ${group.alertCount} 位選手觸發疲勞／ACWR 警戒`}
                    />
                  )}
                </span>
                <span className={`px-1.5 py-0 rounded-xs border font-mono text-[0.625rem] num-precision ${badgeCls}`}>
                  {group.members.length}
                </span>
              </button>

              {!isClosed && (
                <div className="pl-1">
                  {group.members.length === 0 ? (
                    <div className="px-2.5 py-1.5 text-[0.6875rem] text-white/45">
                      尚無此組選手
                    </div>
                  ) : (
                    group.members.map(({ athlete, phys }) => {
                      const active = athlete.id === selectedAthleteId;
                      const dotCls =
                        READINESS_DOT[phys.readinessEval.verdictStatus] || READINESS_DOT.green;

                      return (
                        <button
                          key={athlete.id}
                          type="button"
                          onClick={() => onSelectAthlete(athlete.id)}
                          className={`w-full flex items-center justify-between min-h-10 px-2 rounded-xs text-left text-xs transition lg:min-h-8 ${
                            active
                              ? 'bg-track/25 text-white border-l-2 border-l-track border border-track/60'
                              : 'hover:bg-white/10 text-white/80 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-xs shrink-0 ${dotCls}`}
                              title={`準備度 ${phys.readinessEval.scoreText}/100`}
                            />
                            <span className="font-bold truncate">{athlete.name}</span>
                            {athlete.grade && (
                              <span className="text-[0.625rem] text-white/50 shrink-0">
                                {athlete.grade}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0 num-precision">
                            <span className="font-mono text-[0.625rem] text-white/60">
                              {phys.readinessEval.scoreText}
                            </span>
                            <span className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded-xs bg-white/10 text-white/85 font-semibold">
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
