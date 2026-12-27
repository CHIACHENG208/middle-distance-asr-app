import { useEffect, useMemo, useState } from 'react';
import { fetchActiveConsentMap } from '../../services/supabase/consentsApi';
import { buildTrackingRows, windowDates } from '../checkin-tracking/trackingModel';
import { useTracking } from '../checkin-tracking/useTracking';

/** 近 7 天的回報、選手寫的話、同意書。選手回饋和待辦共用，只讀一次。防護員看不到，不讀 */
export function useCoachInbox({ today, athletes, leaves, enabled = true }) {
  const dates = useMemo(() => windowDates(today), [today]);
  const tracking = useTracking({ from: dates[0], to: today, enabled });
  const [consents, setConsents] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    fetchActiveConsentMap()
      .then(({ schemaReady, map }) => alive && schemaReady && Object.keys(map).length > 0 && setConsents(new Set(Object.keys(map))))
      .catch(() => null); // 讀不到同意書就不列，不亂說誰沒交
    return () => { alive = false; };
  }, [enabled]);
  const rows = useMemo(
    () => buildTrackingRows({ athletes, checkins: tracking.checkins, replies: tracking.replies, leaves, consents, date: today }),
    [athletes, tracking.checkins, tracking.replies, leaves, consents, today]
  );
  return { rows, consents, loaded: tracking.loaded, failed: tracking.failed, missing: tracking.missing, reload: tracking.reload };
}
