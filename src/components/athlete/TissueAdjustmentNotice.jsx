import { useEffect, useMemo, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { useOptionalConfig } from '../../contexts/ConfigContext';
import { painLogsToTissueSites, planTissueAdjustments } from '../../engine/core/tissueRules';
import { fetchRecentPain } from '../../services/athleteSelfService';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';

// 48 小時痛點記憶體快取，避免同頁多張課表卡重複查詢
const recentPainCache = new Map();

// G2／#11：依身體部位（含近 48 小時 athlete_pain_logs）或考試週調整今天的課表；用「換一種練法」的語氣，而不是處罰
export default function TissueAdjustmentNotice({ athlete, workout, painLogs: externalPainLogs = null }) {
  const cfg = useOptionalConfig();
  const examWeeks = cfg?.appConfig?.exam_weeks;
  const todayKey = useMemo(() => todayTaipei(), []);
  const fromDate = useMemo(() => addDaysToDateKey(todayKey, -1), [todayKey]);
  const [fetchedPain, setFetchedPain] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPainUpdated = (e) => {
      const targetId = e?.detail?.athleteId;
      if (!targetId || targetId === athlete?.id) {
        recentPainCache.delete(`${athlete?.id}:${fromDate}`);
        setRefreshTick((t) => t + 1);
      }
    };
    window.addEventListener('mdjh-pain-updated', onPainUpdated);
    return () => window.removeEventListener('mdjh-pain-updated', onPainUpdated);
  }, [athlete?.id, fromDate]);

  useEffect(() => {
    if (Array.isArray(externalPainLogs)) return undefined;
    const athleteId = athlete?.id;
    if (!athleteId) return undefined;
    const cacheKey = `${athleteId}:${fromDate}`;
    const cached = recentPainCache.get(cacheKey);
    if (cached && refreshTick === 0) {
      setFetchedPain(cached);
      return undefined;
    }
    let alive = true;
    fetchRecentPain(athleteId, fromDate)
      .then((res) => {
        if (!alive) return;
        const rows = Array.isArray(res?.rows) ? res.rows : [];
        recentPainCache.set(cacheKey, rows);
        setFetchedPain(rows);
      })
      .catch(() => null); // 讀取近 48h 痛點失敗時降級回舊版 injuryStatus
    return () => {
      alive = false;
    };
  }, [athlete?.id, fromDate, externalPainLogs, refreshTick]);

  const effectivePainLogs = useMemo(() => {
    if (Array.isArray(externalPainLogs)) return externalPainLogs;
    const localPain = Array.isArray(athlete?.recentPainLogs) ? athlete.recentPainLogs : [];
    return [...fetchedPain, ...localPain];
  }, [externalPainLogs, fetchedPain, athlete?.recentPainLogs]);

  const plan = useMemo(
    () =>
      planTissueAdjustments(workout, {
        injuryStatus: athlete?.injuryStatus,
        painSites: painLogsToTissueSites(effectivePainLogs),
        rtpStage: athlete?.specialtyMetrics?.rtp?.stage,
        examWeeks,
        todayKey,
      }),
    [athlete, workout, examWeeks, effectivePainLogs, todayKey]
  );
  if (!plan.hasAdjustment) return null;

  return (
    <div className="rounded-xs border border-sand/40 bg-sand-tint px-2.5 py-2 text-[0.75rem] text-ink space-y-1">
      <div className="flex items-center gap-1 font-bold">
        <HeartHandshake className="h-3.5 w-3.5 text-sand" />
        {plan.workoutBlocked ? '今天換一種練法' : '今天的調整'}
      </div>
      {plan.workoutBlocked && plan.substitute && (
        <div className="font-bold">替代課表：{plan.substitute}</div>
      )}
      <ul className="list-disc pl-4 space-y-0.5">
        {plan.adjustments.map((a) => (
          <li key={a.id}>{a.label}</li>
        ))}
        {!plan.workoutBlocked && plan.volumeMultiplier < 1 && (
          <li>總量約為原本的 {Math.round(plan.volumeMultiplier * 100)}%</li>
        )}
      </ul>
      <div className="text-[0.6875rem] text-muted">照實回報不會被罰，課表才調得準。現場以教練和防護員說的為準。</div>
    </div>
  );
}
