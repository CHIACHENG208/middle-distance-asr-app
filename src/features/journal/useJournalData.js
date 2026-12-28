import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import { fetchJournalRange } from '../../services/journalService';
import { useLeaveLogs } from '../../services/leaveService';
import { getLookbackCutoffDate } from '../../services/supabaseClient';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { buildJournalContext } from './journalModel';

const EMPTY = { key: '', checkins: [], replies: [], pains: [], logs: [], noteMissing: false };

/**
 * 讀 from 到 to 的日誌資料，排成可以查的樣子。athlete 只看一個人時傳入。
 * 近 60 天的訓練紀錄本來就在手上，更早的才去補讀。
 */
export function useJournalData({ from, to, athlete = null }) {
  const { athletes, workouts, weeklySheets, weeklyAssignments, appConfig } = useApp();
  const { leaves } = useLeaveLogs(athlete ? { athleteId: athlete.id } : {});
  const today = todayTaipei();
  const [data, setData] = useState(EMPTY);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  const athleteId = athlete?.id || null;
  const cutoff = getLookbackCutoffDate();
  const key = `${athleteId || 'all'}|${from}|${to}`;

  useEffect(() => {
    let alive = true;
    setFailed(false);
    fetchJournalRange({ from, to, athleteId, logsTo: from < cutoff ? addDaysToDateKey(cutoff, -1) : null })
      .then((r) => alive && setData({ ...r, key }))
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [from, to, athleteId, cutoff, key, turn]);

  const ready = data.key === key;
  const ctx = useMemo(() => {
    const people = athlete ? [athlete] : athletes;
    const older = new Map();
    for (const { athleteId: id, log } of data.logs) {
      if (!older.has(id)) older.set(id, []);
      older.get(id).push(log);
    }
    const logs = new Map(people.map((a) => {
      const own = a.trainingLog || [];
      const ids = new Set(own.map((l) => l.id));
      return [a.id, [...(older.get(a.id) || []).filter((l) => !ids.has(l.id)), ...own]];
    }));
    return buildJournalContext({
      logs, checkins: data.checkins, replies: data.replies, pains: data.pains, leaves, today,
      sheets: weeklySheets, assignments: weeklyAssignments, workouts, teamEvents: appConfig?.team_calendar_events || [],
    });
  }, [athlete, athletes, data, leaves, today, weeklySheets, weeklyAssignments, workouts, appConfig?.team_calendar_events]);

  const reload = useCallback(() => setTurn((n) => n + 1), []);
  return { ctx, ready, failed, reload, checkins: data.checkins, noteMissing: data.noteMissing, today };
}
