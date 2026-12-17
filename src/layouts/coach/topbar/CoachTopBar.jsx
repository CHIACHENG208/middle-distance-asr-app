import { useLocation } from 'react-router-dom';
import { useApp } from '../../../contexts/AppContext';
import { readLayoutSettings } from '../layoutSettings';
import AthleteMetrics from './AthleteMetrics';
import AthleteActions from './AthleteActions';
import WeeklyGuide from '../../../features/weekly-board/WeeklyGuide';
import HiddenStripBar from './HiddenStripBar';

// 頂部狀態條：有選手且設定為顯示時是完整列，否則是極簡列
export default function CoachTopBar({ onOpenMenu, onOpenQuickJump }) {
  const { appConfig, currentAthlete } = useApp();
  const { headerDensity, showAthleteStrip } = readLayoutSettings(appConfig);

  // 排課是整組的事，不需要單一選手的狀態列，把空間留給課表
  const { pathname } = useLocation();
  if (pathname.startsWith('/coach/weekly')) return <HiddenStripBar title="週課表" extra={<WeeklyGuide />} onOpenMenu={onOpenMenu} />;

  if (!(currentAthlete && showAthleteStrip)) {
    return <HiddenStripBar onOpenMenu={onOpenMenu} />;
  }

  return (
    <header
      className={`no-print safe-top shrink-0 border-b-2 border-track bg-ink px-3.5 text-white sm:px-4 lg:px-5 ${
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
