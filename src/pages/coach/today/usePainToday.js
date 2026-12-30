import { useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured } from '../../../services/supabaseClient';
import { fetchPainLogsForDate } from '../../../services/athleteSelfService';
import { readAndKeep, recall } from '../../../services/readMemory';

const EMPTY = { rows: [], missing: false };

// 讀取某一天（通常是今天）全隊的痛點（依選手分組）。RLS 會自動限制在教練授權的組別內
// 先顯示上次讀到的，同時重讀；重讀失敗照樣說讀不到，不把舊的當成現在的
export function usePainToday(date, { enabled = true } = {}) {
  const key = `pain|${date}`;
  const [state, setState] = useState(() => {
    const seen = isSupabaseConfigured && enabled ? recall(key) : undefined;
    return { data: seen || EMPTY, loaded: !isSupabaseConfigured || Boolean(seen && !seen.missing), error: '' };
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !enabled) return undefined;
    let alive = true;
    readAndKeep(key, () => fetchPainLogsForDate(date))
      .then((data) => alive && setState((s) => (s.data === data && s.loaded && !s.error ? s : { data, loaded: !data.missing, error: '' })))
      .catch((err) => {
        if (alive) setState((s) => ({ ...s, loaded: false, error: err?.message || '讀取痛點失敗' }));
      });
    return () => {
      alive = false;
    };
  }, [date, enabled, key]);

  const byAthlete = useMemo(() => {
    const map = new Map();
    for (const r of state.data.rows) {
      if (!map.has(r.athleteId)) map.set(r.athleteId, []);
      map.get(r.athleteId).push(r);
    }
    return map;
  }, [state.data]);
  return { byAthlete, loaded: state.loaded, missing: state.data.missing, error: state.error };
}
