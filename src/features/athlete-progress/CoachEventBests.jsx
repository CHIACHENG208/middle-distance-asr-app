import { useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { mergeResults } from '../athlete-records/recordsModel';
import EventBests from './EventBests';

/** 教練端：選好的存在選手資料裡，換 iPad 或電腦都一樣，選手沒自己選時也看這個 */
export default function CoachEventBests({ athlete, className }) {
  const { competitionResults, appConfig, handleInlineUpdateAthlete, coachProfile } = useApp();
  const results = useMemo(() => mergeResults(competitionResults, athlete), [competitionResults, athlete]);
  const save = (eventView) => handleInlineUpdateAthlete({ ...athlete, specialtyMetrics: { ...(athlete.specialtyMetrics || {}), eventView } });
  return <EventBests key={athlete.id} className={className} athlete={athlete} results={results} standards={appConfig.qualifying_standards} view={athlete.specialtyMetrics?.eventView} onChange={coachProfile?.role === 'physio' ? undefined : save} />;
}
