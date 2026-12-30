import { useCallback } from 'react';
import { fetchActiveConsentMap } from '../../services/supabaseClient';

/** 選手認領身分，以及同意書、PIN、刪除個資之後名單要跟著變的部分 */
export function useAthleteIdentity({
  setAthletes,
  setSelectedAthleteId,
  setActiveConsentMap,
  setConsentSchemaReady,
  persistAthleteSession,
  refreshFromCloud,
  showToast,
}) {
  const claimAthleteIdentity = useCallback(
    (athlete) => {
      if (!athlete?.id) return;
      setSelectedAthleteId(athlete.id);
      persistAthleteSession(athlete);
      showToast(`歡迎回來，${athlete.name}`);
    },
    [persistAthleteSession, showToast]
  );

  const handleAthleteLifecycleChanged = useCallback(
    async (evt) => {
      if (!evt?.athleteId) return;
      if (evt.type === 'consent_updated') {
        const res = await fetchActiveConsentMap().catch(() => null); // 讀取，失敗時顯示未知
        if (res) {
          setConsentSchemaReady(Boolean(res.schemaReady));
          setActiveConsentMap(res.map || {});
        }
      } else if (evt.type === 'pin_reset') {
        setAthletes((prev) =>
          prev.map((a) => (a.id === evt.athleteId ? { ...a, hasPin: false } : a))
        );
      } else if (evt.type === 'anonymize' || evt.type === 'hard_delete') {
        setAthletes((prev) => prev.filter((a) => a.id !== evt.athleteId));
        await refreshFromCloud({ silent: true });
      }
    },
    [refreshFromCloud]
  );

  return { claimAthleteIdentity, handleAthleteLifecycleChanged };
}
