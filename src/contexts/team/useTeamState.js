import { useCallback, useEffect, useState } from 'react';
import { getWorkoutGroupIds } from '../../data/defaultGroups';
import { loadLocalCompetitionResults } from '../../services/competitionService';
import { isSupabaseConfigured, isUuid, maskDisplayName } from '../../services/supabaseClient';
import { queueOf } from '../../utils/offlineQueue';

/** 全隊資料的狀態。先用這台裝置上次存的，雲端讀到後再換掉 */
export function useTeamState(initialState, queueOwner = '') {
  const [trainingGroups, setTrainingGroups] = useState(initialState.trainingGroups);
  const [hasGroupsSchema, setHasGroupsSchema] = useState(false);
  const [athletes, setAthletes] = useState(initialState.athletes);
  const [workouts, setWorkouts] = useState(() =>
    initialState.workouts.map((w) => ({ ...w, groupIds: getWorkoutGroupIds(w) }))
  );
  const [selectedAthleteId, setSelectedAthleteId] = useState(initialState.selectedAthleteId);
  const [weeklyPlan, setWeeklyPlanState] = useState(initialState.weeklyPlan);
  const [weeklyHistory, setWeeklyHistory] = useState(initialState.weeklyHistory);
  const [competitionResults, setCompetitionResults] = useState(() => loadLocalCompetitionResults());
  // 有接雲端時，本機的示範選手不先放進登入名單，免得還在讀取就被點到
  const [loginRoster, setLoginRoster] = useState(() =>
    (initialState.athletes || []).filter((a) => !isSupabaseConfigured || isUuid(a.id)).map((a) => ({
      id: a.id,
      name: maskDisplayName(a.name),
      maskedName: maskDisplayName(a.name),
      groupId: a.groupId || 'distance',
      hasPin: Boolean(a.hasPin),
      hasConsent: false,
    }))
  );
  const [activeConsentMap, setActiveConsentMap] = useState({});
  const [consentSchemaReady, setConsentSchemaReady] = useState(false);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(() => queueOf(queueOwner).length);

  const refreshQueueCount = useCallback(() => {
    setPendingOfflineCount(queueOf(queueOwner).length);
  }, [queueOwner]);
  useEffect(() => refreshQueueCount(), [refreshQueueCount]); // 換人登入就換成那個人的

  return {
    trainingGroups,
    setTrainingGroups,
    hasGroupsSchema,
    setHasGroupsSchema,
    athletes,
    setAthletes,
    workouts,
    setWorkouts,
    selectedAthleteId,
    setSelectedAthleteId,
    weeklyPlan,
    setWeeklyPlanState,
    weeklyHistory,
    setWeeklyHistory,
    competitionResults,
    setCompetitionResults,
    loginRoster,
    setLoginRoster,
    activeConsentMap,
    setActiveConsentMap,
    consentSchemaReady,
    setConsentSchemaReady,
    pendingOfflineCount,
    setPendingOfflineCount,
    refreshQueueCount,
  };
}
