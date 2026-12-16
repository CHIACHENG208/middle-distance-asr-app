import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../../../services/supabaseClient';
import { fetchPainLogsForDate } from '../../../services/athleteSelfService';

// 讀取今天全隊的痛點（依選手分組）。RLS 會自動限制在教練授權的組別內
export function usePainToday(date) {
  const [state, setState] = useState({ byAthlete: new Map(), loaded: !isSupabaseConfigured, missing: false, error: '' });

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let alive = true;
    fetchPainLogsForDate(date)
      .then(({ rows, missing }) => {
        if (!alive) return;
        const byAthlete = new Map();
        for (const r of rows) {
          if (!byAthlete.has(r.athleteId)) byAthlete.set(r.athleteId, []);
          byAthlete.get(r.athleteId).push(r);
        }
        setState({ byAthlete, loaded: !missing, missing, error: '' });
      })
      .catch((err) => {
        if (alive) setState((s) => ({ ...s, loaded: false, error: err?.message || '讀取痛點失敗' }));
      });
    return () => {
      alive = false;
    };
  }, [date]);

  return state;
}
