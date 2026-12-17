import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';

/** 這幾頁預設看全隊；網址帶 who 才是看一個人，所以按返回就回到全隊 */
export const TEAM_FIRST = ['/coach/workouts', '/coach/monitor', '/coach/analytics'];
export const personPath = (path, id) => `${path}?who=${encodeURIComponent(id)}`;

export function useFocusAthlete() {
  const [params, setParams] = useSearchParams();
  const { athletes, currentAthlete, setSelectedAthleteId } = useApp();
  const who = params.get('who');
  const athlete = who ? athletes.find((a) => a.id === who) || null : null;
  const group = params.get('group') || 'all';

  useEffect(() => {
    if (athlete && currentAthlete?.id !== athlete.id) setSelectedAthleteId(athlete.id);
  }, [athlete, currentAthlete?.id, setSelectedAthleteId]);

  const change = useCallback((patch, options) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === 'all') next.delete(k);
      else next.set(k, v);
    }
    return next;
  }, options), [setParams]);

  return {
    athlete,
    ready: !athlete || currentAthlete?.id === athlete.id, // 全站的「目前選手」已經換成這個人
    group,
    openAthlete: (id) => change({ who: id }),
    switchAthlete: (id) => change({ who: id }, { replace: true }),
    backToTeam: () => change({ who: null }),
    setGroup: (id) => change({ group: id }, { replace: true }),
  };
}
