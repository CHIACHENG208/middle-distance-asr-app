import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import TextTabs from '../../components/common/TextTabs';
import { computeWeeklyCompliance } from '../../engine/analyticsEngine';
import AboutTab from '../../features/athlete-records/AboutTab';
import ResultsTab from '../../features/athlete-records/ResultsTab';
import TrainingTab from '../../features/athlete-records/TrainingTab';
import { todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';

const TABS = [
  { id: 'training', label: '訓練' },
  { id: 'results', label: '成績' },
  { id: 'about', label: '我的資料' },
];

/** 正式成績表＋選手檔案裡的舊成績，同一筆只算一次 */
function mergeResults(table, athlete) {
  const byId = new Map();
  const own = (table || []).filter((r) => r && (r.athlete_id === athlete?.id || r.athleteId === athlete?.id));
  for (const r of [...own, ...(athlete?.specialtyMetrics?.competitionResults || [])]) {
    if (!r || r.deleted_at || r.deletedAt) continue;
    const key = r.id || `${r.meet_date || r.meetDate}-${r.event}-${r.mark_raw || r.markRaw}`;
    if (!byId.has(key)) byId.set(key, r);
  }
  return [...byId.values()];
}

export default function AthleteRecordsPage() {
  const { currentAthlete, currentGroup, currentMetrics, fullPhysiology, competitionResults, getAthleteWeeklySheet, workouts, appConfig, showToast } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((x) => x.id === params.get('tab')) ? params.get('tab') : 'training';
  const weekStart = getWeekStartMonday(todayTaipei());
  const sheet = useMemo(() => getAthleteWeeklySheet(currentAthlete?.id, weekStart), [getAthleteWeeklySheet, currentAthlete?.id, weekStart]);
  const compliance = useMemo(() => computeWeeklyCompliance(sheet, currentAthlete?.trainingLog || [], currentAthlete, workouts, weekStart), [sheet, currentAthlete, workouts, weekStart]);
  const results = useMemo(() => mergeResults(competitionResults, currentAthlete), [competitionResults, currentAthlete]);
  if (!currentAthlete) return null;

  return (
    <div className="space-y-4">
      <TextTabs label="我的紀錄" items={TABS} value={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} />
      {tab === 'training' && <TrainingTab physiology={fullPhysiology} compliance={compliance} ui={appConfig.athlete_ui} thresholds={appConfig.thresholds} />}
      {tab === 'results' && <ResultsTab athlete={currentAthlete} results={results} standards={appConfig.qualifying_standards} />}
      {tab === 'about' && <AboutTab athlete={currentAthlete} group={currentGroup} metrics={currentMetrics} allowSelfSync={appConfig.athlete_ui?.allow_self_sync !== false} showToast={showToast} />}
    </div>
  );
}
