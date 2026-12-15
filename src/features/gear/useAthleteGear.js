import { useCallback, useEffect, useState } from 'react';
import { createAthleteGear, fetchAthleteGear } from '../../services/athleteSelfService';

// 不把資料庫原始英文錯誤顯示給選手
export function friendlyGearError(err) {
  const msg = String(err?.message || '');
  if (/permission denied|jwt|401|not authorized/i.test(msg)) {
    return '鞋款讀取失敗：登入可能已逾時，請重新登入後再試';
  }
  return '鞋款暫時讀取不到，請稍後再試';
}

// 讀取與新增選手自建鞋款。回報頁與首頁各自呼叫，資料一致來自同一張表。
export function useAthleteGear(athleteId) {
  const [state, setState] = useState({ rows: [], missing: false, loading: true, error: '' });

  const load = useCallback(async () => {
    try {
      const { rows, missing } = await fetchAthleteGear(athleteId);
      setState({ rows, missing, loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: friendlyGearError(err) }));
    }
  }, [athleteId]);

  useEffect(() => {
    load();
  }, [load]);

  const addShoe = useCallback(
    async (input) => {
      const row = await createAthleteGear(athleteId, input, 'athlete');
      await load();
      return row;
    },
    [athleteId, load]
  );

  return { ...state, addShoe, reload: load };
}
