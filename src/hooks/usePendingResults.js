import { useEffect, useRef } from 'react';
import { isHigherBetterEvent, normalizeEventKey } from '../engine/seasonEngine';
import { applyResultToAthlete, removeResultFromAthlete } from '../features/results/competitionRecordModel';
import { fetchCompetitionResults, markResultPending, pendingCompetitionResults, upsertCompetitionResultCloud } from '../services/competitionService';
import { isSupabaseConfigured, isUuid, upsertAthlete } from '../services/supabaseClient';
import { tryWrite } from './useDeleteCompetitionResult';

/**
 * 還沒上傳的成績：連上雲端、恢復網路時自動補傳。
 * 雲端剛讀回來的選手資料裡沒有這筆，所以最佳成績也要重新套一次再存。
 */
export function usePendingResults({ sessionRole, athletes, setAthletes, setCompetitionResults, cloudStatus, showToast }) {
  const latest = useRef({});
  latest.current = { athletes, showToast };
  const busy = useRef(false);

  useEffect(() => {
    if (sessionRole !== 'coach' || !isSupabaseConfigured || cloudStatus !== 'connected') return undefined;
    const send = async () => {
      const waiting = pendingCompetitionResults();
      if (busy.current || waiting.length === 0) return;
      busy.current = true;
      let sent = 0;
      const people = new Map();
      try {
        // 舊的先傳，最佳成績的先後才對
        for (const rec of [...waiting].reverse()) {
          let ok = await tryWrite(upsertCompetitionResultCloud(rec));
          for (const id of ok ? rec.pendingAthleteIds || [rec.athlete_id] : []) {
            const found = people.get(id) || latest.current.athletes.find((a) => a.id === id);
            if (!found || !isUuid(id)) continue;
            const { unsynced: _unsynced, pendingAthleteIds: _ids, ...record } = rec;
            const higherBetter = isHigherBetterEvent(normalizeEventKey(rec.event));
            const old = (found.specialtyMetrics?.competitionResults || []).find((r) => r.id === rec.id);
            const base = old ? removeResultFromAthlete(found, old, { higherBetter }) : found;
            const { updatedAth } = applyResultToAthlete(base, { ...record, event: normalizeEventKey(rec.event) }, { higherBetter });
            people.set(id, updatedAth);
            if (!(await tryWrite(upsertAthlete(updatedAth)))) ok = false;
          }
          markResultPending([rec.id], !ok);
          if (ok) sent += 1;
        }
        if (people.size) setAthletes((prev) => prev.map((a) => {
          const next = people.get(a.id);
          return next ? { ...a, personalBests: next.personalBests, specialtyMetrics: { ...(a.specialtyMetrics || {}), competitionResults: next.specialtyMetrics.competitionResults } } : a;
        }));
        if (sent) {
          const rows = await fetchCompetitionResults();
          if (rows.length) setCompetitionResults(rows);
          latest.current.showToast(`剛剛還沒上傳的 ${sent} 筆成績傳好了`);
        }
      } finally {
        busy.current = false;
      }
    };
    send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [sessionRole, cloudStatus, setAthletes, setCompetitionResults]);
}
