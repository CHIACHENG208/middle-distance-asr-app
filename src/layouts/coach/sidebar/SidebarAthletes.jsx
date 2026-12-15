import GroupedAthleteSidebar from '../../../components/GroupedAthleteSidebar';
import { useApp } from '../../../contexts/AppContext';

// 選手清單：展開時依組別分段，摺疊時只顯示姓名兩字
export default function SidebarAthletes({ collapsedView, onNavigate }) {
  const { trainingGroups, teamSnapshots, currentAthlete, setSelectedAthleteId, setAthleteModalState } = useApp();
  return (
    <>
        {/* 分組可摺疊選手列表（摺疊圖示模式下依組別分段顯示，避免 49 人混疊） */}
        {collapsedView ? (
          <div className="flex-1 overflow-y-auto py-2 px-1.5 space-y-2.5">
            {trainingGroups.map((grp) => {
              const members = teamSnapshots.filter(
                ({ athlete }) => (athlete.groupId || 'distance') === grp.id
              );
              if (members.length === 0) return null;
              return (
                <div key={grp.id} className="space-y-1">
                  <div className="font-mono text-[0.5625rem] font-bold text-white/55 text-center truncate px-0.5">
                    {grp.short_name}({members.length})
                  </div>
                  {members.map(({ athlete, phys }) => {
                    const selected = athlete.id === currentAthlete?.id;
                    return (
                      <button
                        key={athlete.id}
                        type="button"
                        onClick={() => setSelectedAthleteId(athlete.id)}
                        title={`${athlete.name}${athlete.classSeat ? ` (${athlete.classSeat})` : ''} · ${grp.short_name} · 準備度 ${phys.readinessEval.readinessScore}/100`}
                        className={`relative w-full h-8 rounded-xs font-extrabold text-[0.6875rem] flex items-center justify-center transition ${
                          selected
                            ? 'bg-track text-white'
                            : 'bg-white/10 text-white/80 hover:bg-white/20'
                        }`}
                      >
                        {athlete.name.slice(0, 2)}
                        {phys.readinessEval.isAlert && (
                          <span className="absolute top-1 right-1 w-2 h-2 rounded-xs bg-split" />
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : (
          <GroupedAthleteSidebar
            groups={trainingGroups}
            teamSnapshots={teamSnapshots}
            selectedAthleteId={currentAthlete?.id}
            onSelectAthlete={(id) => {
              setSelectedAthleteId(id);
              onNavigate?.();
            }}
            onAddAthlete={() => {
              onNavigate?.();
              setAthleteModalState({ open: true, athlete: null });
            }}
          />
        )}

    </>
  );
}
