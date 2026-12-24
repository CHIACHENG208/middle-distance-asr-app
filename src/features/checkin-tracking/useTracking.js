import { useCallback, useEffect, useState } from 'react';
import { fetchTracking } from '../../services/checkinTrackService';

/** 讀一段日期的回報時間、心得、回應。enabled=false 時不讀 */
export function useTracking({ from, to, athleteId = null, enabled = true }) {
  const [state, setState] = useState({ checkins: [], replies: [], missing: false, loaded: false, failed: false });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    fetchTracking({ from, to, athleteId })
      .then((r) => alive && setState({ ...r, loaded: true, failed: false }))
      .catch(() => alive && setState((s) => ({ ...s, loaded: true, failed: true })));
    return () => { alive = false; };
  }, [from, to, athleteId, enabled, turn]);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  return { ...state, reload };
}
