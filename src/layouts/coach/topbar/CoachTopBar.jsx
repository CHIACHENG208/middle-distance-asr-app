import { useLocation } from 'react-router-dom';
import { useApp } from '../../../contexts/AppContext';
import { readLayoutSettings } from '../layoutSettings';
import AthleteMetrics from './AthleteMetrics';
import AthleteActions from './AthleteActions';
import { TEAM_FIRST } from '../../../features/team-first/useFocusAthlete';
import { useCopy } from '../../../features/site-copy/useCopy';
import { buildCoachNav } from '../coachNav';
import WeeklyGuide from '../../../features/weekly-board/WeeklyGuide';
import HiddenStripBar from './HiddenStripBar';

const PERSON_PAGES = ['/coach/technical', '/coach/glossary'];

// 頂部狀態條：有選手且設定為顯示時是完整列，否則是極簡列
export default function CoachTopBar({ onOpenMenu, onOpenQuickJump }) {
  const { appConfig, currentAthlete } = useApp();
  const { headerDensity, showAthleteStrip } = readLayoutSettings(appConfig);

  const t = useCopy();
  const { pathname, search } = useLocation();
  // 只有在看一位選手的時候才顯示他的狀態列，其他頁顯示頁名
  const onePerson = PERSON_PAGES.includes(pathname) || (TEAM_FIRST.includes(pathname) && new URLSearchParams(search).has('who'));
  if (!onePerson) {
    // 頂端顯示「分頁」名稱（今天／排課／選手…），頁面名稱交給下方子分頁與頁內標題，避免同一個字出現兩次
    const sections = buildCoachNav({ t, labels: appConfig?.custom_labels || {}, isSuperAdmin: true });
    const section = sections.find((x) => x.items.some((i) => pathname.startsWith(i.to)));
    return <HiddenStripBar title={section?.title || '明德田徑'} extra={pathname.startsWith('/coach/weekly') ? <WeeklyGuide /> : null} onOpenMenu={onOpenMenu} onOpenQuickJump={onOpenQuickJump} />;
  }

  if (!(currentAthlete && showAthleteStrip)) {
    return <HiddenStripBar onOpenMenu={onOpenMenu} />;
  }

  return (
    <header
      className={`no-print safe-top shrink-0 border-b border-line bg-paper px-3.5 text-ink sm:px-4 lg:px-5 ${
        headerDensity === 'full' ? 'pb-3 lg:pt-3' : 'pb-2.5'
      }`}
    >
      <div className="flex flex-col gap-2 text-xs tabular-nums lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <AthleteMetrics onOpenMenu={onOpenMenu} />
        <AthleteActions onOpenQuickJump={onOpenQuickJump} />
      </div>
    </header>
  );
}
