import { useCallback, useEffect, useState } from 'react';
import { normalizeMind } from './mindModel';

const keyOf = (id) => `mdjh_race_mind_v1_${id || 'guest'}`;

function read(id, legacyCueKey) {
  try {
    const raw = JSON.parse(localStorage.getItem(keyOf(id)));
    if (raw) return normalizeMind(raw);
    // 以前那一句是跟著比賽存的，第一次打開時搬過來
    const old = legacyCueKey ? JSON.parse(localStorage.getItem(legacyCueKey)) : '';
    return normalizeMind({ cue: typeof old === 'string' ? old : '' });
  } catch {
    return normalizeMind(null);
  }
}

/** 只存在這支手機，不上傳：這些是選手自己的心情，教練端也看不到 */
export default function useMind(athleteId, legacyCueKey = '') {
  const [mind, setMind] = useState(() => read(athleteId, legacyCueKey));
  useEffect(() => setMind(read(athleteId, legacyCueKey)), [athleteId, legacyCueKey]);
  const update = useCallback((change) => {
    setMind((prev) => {
      const next = typeof change === 'function' ? change(prev) : { ...prev, ...change };
      try {
        localStorage.setItem(keyOf(athleteId), JSON.stringify(next));
      } catch {
        /* 空間不足：只在這次有效 */
      }
      return next;
    });
  }, [athleteId]);
  return [mind, update];
}
