import { useCallback, useEffect, useState } from 'react';
import { normalizeView } from './eventCompare';

const keyOf = (id) => `mdjh_event_view_v1_${id || 'guest'}`;
function read(id) {
  try {
    return normalizeView(JSON.parse(localStorage.getItem(keyOf(id))));
  } catch {
    return normalizeView(null);
  }
}

/** 選手自己選的只存在這支手機，蓋過教練選的；沒選過就看教練選的 */
export function useOwnEventView(athlete) {
  const id = athlete?.id;
  const [own, setOwn] = useState(() => read(id));
  useEffect(() => setOwn(read(id)), [id]);
  const save = useCallback((next) => {
    const view = normalizeView(next);
    setOwn(view);
    try {
      localStorage.setItem(keyOf(id), JSON.stringify(view));
    } catch {
      /* 空間不足：只在這次有效 */
    }
  }, [id]);
  const coach = normalizeView(athlete?.specialtyMetrics?.eventView);
  return [{ events: own.events.length ? own.events : coach.events, compares: own.compares.length ? own.compares : coach.compares }, save];
}
