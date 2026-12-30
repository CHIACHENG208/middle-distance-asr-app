import { useCallback, useEffect, useState } from 'react';
import { fetchTracking } from '../../services/checkinTrackService';
import { readAndKeep, recall } from '../../services/readMemory';

const EMPTY = { checkins: [], replies: [], missing: false };

/**
 * 讀一段日期的回報時間、心得、回應。enabled=false 時不讀。
 * remember：先顯示上次讀到的，同時重讀。填寫的表單不要開，免得帶出舊的內容
 */
export function useTracking({ from, to, athleteId = null, enabled = true, remember = false }) {
  const key = `tracking|${athleteId || 'all'}|${from}|${to}`;
  const [state, setState] = useState(() => {
    const seen = enabled && remember ? recall(key) : undefined;
    return { data: seen || EMPTY, loaded: Boolean(seen), failed: false };
  });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => fetchTracking({ from, to, athleteId });
    const show = (data) => alive && setState((s) => (s.data === data && s.loaded && !s.failed ? s : { data, loaded: true, failed: false }));
    const seen = remember && recall(key);
    if (seen) show(seen);
    (remember ? readAndKeep(key, load) : load())
      .then(show)
      .catch(() => alive && setState((s) => ({ ...s, loaded: true, failed: true })));
    return () => { alive = false; };
  }, [from, to, athleteId, enabled, remember, key, turn]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  return { ...state.data, loaded: state.loaded, failed: state.failed, reload };
}
