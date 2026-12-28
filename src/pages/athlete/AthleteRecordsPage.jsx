import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import TextTabs from '../../components/common/TextTabs';
import { computeWeeklyCompliance } from '../../engine/analyticsEngine';
import AboutTab from '../../features/athlete-records/AboutTab';
import ResultsTab from '../../features/athlete-records/ResultsTab';
import TrainingTab from '../../features/athlete-records/TrainingTab';
import JournalTab from '../../features/journal/JournalTab';
import { mergeResults } from '../../features/athlete-records/recordsModel';
import { todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';

const TABS = [
  { id: 'training', label: '訓練' },
  { id: 'journal', label: '日誌' },
  { id: 'results', label: '成績' },
  { id: 'about', label: '我的資料' },
];

export default function AthleteRecordsPage() {
  const { currentAthlete, currentGroup, currentMetrics, fullPhysiology, competitionResults, getAthleteWeeklySheet, workouts, appConfig, showToast } = useApp();
  const [params, setParams] = useSearchParams();
  const weekStart = getWeekStartMonday(todayTaipei());
  const sheet = useMemo(() => getAthleteWeeklySheet(currentAthlete?.id, weekStart), [getAthleteWeeklySheet, currentAthlete?.id, weekStart]);
  const compliance = useMemo(() => computeWeeklyCompliance(sheet, currentAthlete?.trainingLog || [], currentAthlete, workouts, weekStart), [sheet, currentAthlete, workouts, weekStart]);
  const results = useMemo(() => mergeResults(competitionResults, currentAthlete), [competitionResults, currentAthlete]);
  // 還沒有練習紀錄、但有比賽成績的人，先看到有東西的那一頁
  const tab = TABS.some((x) => x.id === params.get('tab')) ? params.get('tab') : !currentAthlete?.trainingLog?.length && results.length ? 'results' : 'training';
  if (!currentAthlete) return null;

  return (
    <div className="space-y-4">
      <TextTabs label="我的紀錄" items={TABS} value={tab} onChange={(id) => setParams({ tab: id }, { replace: true })} />
      {tab === 'training' && <TrainingTab physiology={fullPhysiology} compliance={compliance} ui={appConfig.athlete_ui} thresholds={appConfig.thresholds} />}
      {tab === 'journal' && <JournalTab key={currentAthlete.id} athlete={currentAthlete} />}
      {tab === 'results' && <ResultsTab athlete={currentAthlete} results={results} standards={appConfig.qualifying_standards} />}
      {tab === 'about' && <AboutTab athlete={currentAthlete} group={currentGroup} metrics={currentMetrics} allowSelfSync={appConfig.athlete_ui?.allow_self_sync !== false} showToast={showToast} />}
    </div>
  );
}
