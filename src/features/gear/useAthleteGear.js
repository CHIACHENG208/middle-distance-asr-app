import { useCallback, useEffect, useState } from 'react';
import { createAthleteGear, fetchAthleteGear } from '../../services/athleteSelfService';

// 讀取與新增選手自建鞋款。回報頁與首頁各自呼叫，資料一致來自同一張表。
export function useAthleteGear(athleteId) {
  const [state, setState] = useState({ rows: [], missing: false, loading: true, error: '' });

  const load = useCallback(async () => {
    try {
      const { rows, missing } = await fetchAthleteGear(athleteId);
      setState({ rows, missing, loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err?.message || '讀取鞋款失敗' }));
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
