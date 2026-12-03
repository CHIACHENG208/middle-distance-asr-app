import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, UserPlus } from 'lucide-react';
import { GROUP_BADGE_DARK } from '../data/defaultGroups';

const READINESS_DOT = {
  green: 'bg-emerald-400',
  normal: 'bg-sky-400',
  amber: 'bg-amber-400',
  red: 'bg-rose-500',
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
  const [collapsed, setCollapsed] = useState({});

  const filteredSnapshots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamSnapshots.filter(({ athlete }) => {
      const gId = athlete.groupId || 'distance';
      const matchGroup = activeGroupFilter === 'all' || gId === activeGroupFilter;
      const matchText =
        !q ||
        athlete.name.toLowerCase().includes(q) ||
        String(athlete.mainEvent || '').toLowerCase().includes(q) ||
        String(athlete.grade || '').toLowerCase().includes(q);
      return matchGroup && matchText;
    });
  }, [teamSnapshots, search, activeGroupFilter]);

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
    <div className="p-3 flex-1 flex flex-col min-h-0">
      {/* 標題與新增選手鈕 */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-slate-400 tracking-wide">
          選手列表 ({filteredSnapshots.length})
        </span>
        <button
          type="button"
          onClick={onAddAthlete}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-400 hover:text-blue-300"
        >
          <UserPlus className="w-3 h-3" />
          新增
        </button>
      </div>

      {/* 搜尋框 */}
      <div className="relative mb-2">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="搜尋選手或項目..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* 組別快篩膠囊（全部 | 中長跑 | 短跑 | 跳部 ...） */}
      <div className="flex flex-wrap gap-1 mb-2.5">
        <button
          type="button"
          onClick={() => setActiveGroupFilter('all')}
          className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
            activeGroupFilter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          全部
        </button>
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setActiveGroupFilter(g.id)}
            className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
              activeGroupFilter === g.id
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {g.short_name}
          </button>
        ))}
      </div>

      {/* 可摺疊分組選手清單 */}
      <div className="space-y-2 overflow-y-auto flex-1 pr-0.5">
        {groupedList.map((group) => {
          const isClosed = Boolean(collapsed[group.id]);
          const badgeCls = GROUP_BADGE_DARK[group.color] || GROUP_BADGE_DARK.blue;

          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-1.5 py-1 rounded text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800/70 transition"
              >
                <span className="flex items-center gap-1 min-w-0">
                  {isClosed ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className="truncate">{group.name}</span>
                  {group.alertCount > 0 && (
                    <span
                      className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                      title={`本組有 ${group.alertCount} 位選手觸發疲勞／ACWR 警戒`}
                    />
                  )}
                </span>
                <span className={`px-1.5 py-0 rounded border text-[10px] tabular-nums ${badgeCls}`}>
                  {group.members.length}
                </span>
              </button>

              {!isClosed && (
                <div className="space-y-1 pl-1">
                  {group.members.length === 0 ? (
                    <div className="px-2.5 py-1.5 text-[11px] text-slate-500">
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
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs transition ${
                            active
                              ? 'bg-blue-600/20 text-blue-200 border border-blue-500/50'
                              : 'hover:bg-slate-800 text-slate-300 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`}
                              title={`準備度 ${phys.readinessEval.readinessScore}/100`}
                            />
                            <span className="font-bold truncate">{athlete.name}</span>
                            {athlete.grade && (
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {athlete.grade}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0 tabular-nums">
                            <span className="text-[10px] text-slate-400">
                              {phys.readinessEval.readinessScore}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold">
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
