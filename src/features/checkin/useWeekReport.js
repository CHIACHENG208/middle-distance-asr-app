import { useMemo } from 'react';
import { useApp } from '../../contexts/AppContext';
import { getMondayDateKey } from '../../utils/taipeiDate';
import { weekReport } from './weekReport';

/** at 那一週的回報狀況 */
export function useWeekReport({ athlete, at, today, leaves }) {
  const { getAthleteWeeklySheet, appConfig } = useApp();
  const teamEvents = appConfig?.team_calendar_events;
  return useMemo(
    () => weekReport({ athlete, sheet: getAthleteWeeklySheet?.(athlete?.id, getMondayDateKey(at)), leaves, teamEvents, at, today }),
    [athlete, getAthleteWeeklySheet, leaves, teamEvents, at, today]
  );
}
