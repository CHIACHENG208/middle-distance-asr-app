// 選手端需要接資料的頁面
import { useApp } from '../../contexts/AppContext';
import { AthleteRecordsPage, MetricsGlossary } from '../lazyPages';

export function AthleteAnalyticsRoute() {
  const { currentAthlete } = useApp();
  return <AthleteRecordsPage key={currentAthlete?.id} />;
}

export function AthleteGlossaryRoute() {
  const { currentAthlete, appConfig } = useApp();
  return <MetricsGlossary athlete={currentAthlete} thresholds={appConfig.thresholds} />;
}
