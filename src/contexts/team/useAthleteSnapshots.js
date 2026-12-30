import { useMemo, useRef } from 'react';
import { DEFAULT_TRAINING_GROUPS } from '../../data/defaultGroups';
import { computeFullAthleteAnalytics } from '../../engine/metricsEngine';
import { computeAthleteMetrics } from '../../engine/physiology';

/** 現在看的是哪一位，以及每個人的配速和負荷計算（沒變的人不重算） */
export function useAthleteSnapshots({
  session,
  athletes,
  selectedAthleteId,
  trainingGroups,
  thresholds,
}) {
  const effectiveAthleteId = useMemo(() => {
    if (session?.role === 'athlete') {
      return athletes.some((a) => a.id === session.athleteId) ? session.athleteId : athletes[0]?.id;
    }
    return athletes.some((a) => a.id === selectedAthleteId) ? selectedAthleteId : athletes[0]?.id;
  }, [session, athletes, selectedAthleteId]);

  const currentAthlete = useMemo(
    () => athletes.find((a) => a.id === effectiveAthleteId) || athletes[0],
    [athletes, effectiveAthleteId]
  );
  const currentGroup = useMemo(
    () =>
      trainingGroups.find((g) => g.id === (currentAthlete?.groupId || 'distance')) ||
      trainingGroups[0] ||
      DEFAULT_TRAINING_GROUPS[0],
    [trainingGroups, currentAthlete]
  );
  const currentMetrics = useMemo(() => computeAthleteMetrics(currentAthlete), [currentAthlete]);
  const fullPhysiology = useMemo(
    () => computeFullAthleteAnalytics(currentAthlete, { thresholds }),
    [currentAthlete, thresholds]
  );
  // 速度：只重算資料有變的選手。選手物件沒換（同一個參照）就沿用上次結果；門檻一改才全部重算
  const snapshotCacheRef = useRef({ thresholds: null, byAthlete: new WeakMap() });
  const teamSnapshots = useMemo(() => {
    const cache = snapshotCacheRef.current;
    if (cache.thresholds !== thresholds) {
      cache.thresholds = thresholds;
      cache.byAthlete = new WeakMap();
    }
    return athletes.map((ath) => {
      const hit = cache.byAthlete.get(ath);
      if (hit) return hit;
      const snap = {
        athlete: ath,
        mas: computeAthleteMetrics(ath),
        phys: computeFullAthleteAnalytics(ath, { thresholds }),
      };
      cache.byAthlete.set(ath, snap);
      return snap;
    });
  }, [athletes, thresholds]);

  return { effectiveAthleteId, currentAthlete, currentGroup, currentMetrics, fullPhysiology, teamSnapshots };
}
