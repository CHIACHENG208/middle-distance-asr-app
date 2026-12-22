import { useCallback, useEffect, useState } from 'react';
import {
  callProtectedApi,
  isSchemaMissingError,
  isSupabaseConfigured,
  isUuid,
  supabase,
} from './supabase/core';
import { todayTaipei } from '../utils/taipeiDate';

const snapshotCache = new Map();

export async function fetchLatestServerSnapshot(athleteId) {
  if (!isSupabaseConfigured || !supabase || !isUuid(athleteId)) return null;
  const { data, error } = await supabase
    .from('athlete_computed_snapshots')
    .select('athlete_id, snapshot_date, engine_version, metrics, computed_at')
    .eq('athlete_id', athleteId)
    .order('snapshot_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  if (!data) return null;
  return {
    athleteId: data.athlete_id,
    snapshotDate: String(data.snapshot_date || '').slice(0, 10),
    engineVersion: data.engine_version || 'v6.1-server',
    metrics: data.metrics || {},
    computedAt: data.computed_at || null,
  };
}

export async function triggerComputeServerSnapshot(athleteId) {
  if (!isUuid(athleteId)) return null;
  const res = await callProtectedApi('/api/compute-snapshot', {
    athleteId,
    asOfDate: todayTaipei(),
  });
  if (!res.ok || !res.data?.snapshot) return null;
  const snap = {
    athleteId,
    snapshotDate: res.data.snapshot.snapshotDate,
    engineVersion: res.data.snapshot.engineVersion,
    metrics: res.data.snapshot.metrics || {},
    computedAt: new Date().toISOString(),
  };
  snapshotCache.set(athleteId, snap);
  return snap;
}

/**
 * 讀取選手最新伺服器端黑箱預計算快照（public.athlete_computed_snapshots）；
 * 若今天尚未產出快照，會於背景呼叫 /api/compute-snapshot 補算並快取。
 */
export function useServerSnapshot(athleteId) {
  const [snapshot, setSnapshot] = useState(() => (athleteId ? snapshotCache.get(athleteId) || null : null));
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(
    async ({ forceCompute = false } = {}) => {
      if (!isUuid(athleteId)) {
        setSnapshot(null);
        return;
      }
      setLoading(true);
      try {
        if (forceCompute) {
          const fresh = await triggerComputeServerSnapshot(athleteId);
          if (fresh) setSnapshot(fresh);
          return;
        }
        const existing = await fetchLatestServerSnapshot(athleteId).catch(() => null); // 快照表未就緒或離線時安全降級
        const today = todayTaipei();
        if (existing) {
          snapshotCache.set(athleteId, existing);
          setSnapshot(existing);
        }
        if (!existing || existing.snapshotDate < today) {
          const computed = await triggerComputeServerSnapshot(athleteId).catch(() => null); // 離線或未登入時沿用既有快照
          if (computed) setSnapshot(computed);
        }
      } finally {
        setLoading(false);
      }
    },
    [athleteId]
  );

  useEffect(() => {
    if (!isUuid(athleteId)) {
      setSnapshot(null);
      return;
    }
    const cached = snapshotCache.get(athleteId);
    if (cached && cached.snapshotDate === todayTaipei()) {
      setSnapshot(cached);
      return;
    }
    refresh({ forceCompute: false });
  }, [athleteId, refresh]);

  return { snapshot, loading, refresh };
}
