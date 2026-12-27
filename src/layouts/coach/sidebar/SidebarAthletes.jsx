import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import GroupedAthleteSidebar from '../../../components/GroupedAthleteSidebar';
import { useApp } from '../../../contexts/AppContext';
import { useLeaveLogs } from '../../../services/leaveService';
import { buildLights } from '../../../features/status-light/statusLight';
import { usePainToday } from '../../../pages/coach/today/usePainToday';
import { todayTaipei } from '../../../utils/taipeiDate';
import { useAthletePanel } from '../../../features/athlete-panel/AthletePanelHost';
import { TEAM_FIRST, personPath } from '../../../features/team-first/useFocusAthlete';

// 這幾頁本來就是針對一位選手操作，點名字留在原頁換人；其他頁打開他的課表
const STAY = ['/coach/technical', '/coach/glossary', '/coach/results'];
// 要換人看的頁面才預設打開；主畫面已經有名單的頁面收起來，不要同一份名單看到兩次
const ONE_PERSON = ['/coach/glossary'];
const KEY = 'mdjh_sidebar_roster_v1';
const saved = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

/** 名單打開才讀今天的痛點和請假 */
function LitAthletes({ snapshots, ...props }) {
  const today = todayTaipei();
  const { byAthlete } = usePainToday(today);
  const { leaves } = useLeaveLogs();
  const lights = useMemo(() => buildLights(snapshots, { painByAthlete: byAthlete, leaves, today }), [snapshots, byAthlete, leaves, today]);
  return <GroupedAthleteSidebar teamSnapshots={snapshots} lights={lights} {...props} />;
}

/** 左邊的選手名單：看單一選手時打開，其他頁收起。教練自己開關過就記得 */
export default function SidebarAthletes({ collapsedView, onNavigate }) {
  const { trainingGroups, teamSnapshots, currentAthlete, setSelectedAthleteId, setAthleteModalState } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const panel = useAthletePanel();
  const [choice, setChoice] = useState(saved);
  if (collapsedView) return null;

  const stay = STAY.includes(pathname);
  const kind = ONE_PERSON.includes(pathname) || params.get('who') ? 'person' : 'list';
  const open = choice[kind] ?? kind === 'person';
  const toggle = () => setChoice((prev) => {
    const next = { ...prev, [kind]: !open };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 無痕模式存不了就算了 */ }
    return next;
  });
  const pick = (id) => {
    if (stay) setSelectedAthleteId(id);
    else if (panel) panel.openPanel(id, teamSnapshots.map((s) => s.athlete.id));
    else navigate(personPath(TEAM_FIRST.includes(pathname) ? pathname : '/coach/monitor', id));
    onNavigate?.();
  };
  const Arrow = open ? ChevronDown : ChevronRight;
  return (
    <>
      <button type="button" aria-expanded={open} onClick={toggle} className="flex min-h-11 shrink-0 items-center gap-2 px-4 text-left text-sm font-bold text-ink hover:bg-subtle">
        <Arrow className="h-4 w-4 text-muted" />選手名單<span className="font-normal text-muted">{teamSnapshots.length}</span>
      </button>
      {open && (
        <LitAthletes
          groups={trainingGroups}
          snapshots={teamSnapshots}
          selectedAthleteId={stay ? currentAthlete?.id : panel?.activeId || params.get('who')}
          onSelectAthlete={pick}
          onAddAthlete={() => { onNavigate?.(); setAthleteModalState({ open: true, athlete: null }); }}
        />
      )}
    </>
  );
}
