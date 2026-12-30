import { useEffect, useMemo, useState } from 'react';
import { fetchActiveConsentMap } from '../../services/supabase/consentsApi';
import { readAndKeep, recall } from '../../services/readMemory';
import { buildTrackingRows, windowDates } from '../checkin-tracking/trackingModel';
import { useTracking } from '../checkin-tracking/useTracking';

const CONSENTS = 'consents';
const consentSet = (r) => (r?.schemaReady && Object.keys(r.map).length > 0 ? new Set(Object.keys(r.map)) : null);

/** 近 7 天的回報、選手寫的話、同意書。選手回饋和待辦共用，只讀一次。防護員看不到，不讀 */
export function useCoachInbox({ today, athletes, leaves, enabled = true }) {
  const dates = useMemo(() => windowDates(today), [today]);
  const tracking = useTracking({ from: dates[0], to: today, enabled, remember: true });
  const [consents, setConsents] = useState(() => (enabled ? consentSet(recall(CONSENTS)) : null));
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const seen = recall(CONSENTS);
    readAndKeep(CONSENTS, fetchActiveConsentMap)
      .then((r) => {
        const next = alive && (r !== seen || !seen) ? consentSet(r) : null; // 和上次一樣就不換
        if (next) setConsents(next);
      })
      .catch(() => null); // 讀不到同意書就不列，不亂說誰沒交
    return () => { alive = false; };
  }, [enabled]);
  const rows = useMemo(
    () => buildTrackingRows({ athletes, checkins: tracking.checkins, replies: tracking.replies, leaves, consents, date: today }),
    [athletes, tracking.checkins, tracking.replies, leaves, consents, today]
  );
  return { rows, consents, loaded: tracking.loaded, failed: tracking.failed, missing: tracking.missing, reload: tracking.reload };
}
