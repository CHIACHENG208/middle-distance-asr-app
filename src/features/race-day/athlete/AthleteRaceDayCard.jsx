import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Backpack, Copy, Flag, MapPin, WifiOff } from 'lucide-react';
import {
  buildGearChecklist,
  detectRaceConflicts,
  formatParentSummary,
  resolveEffectiveTimes,
} from '../raceDayModel';
import {
  fetchRaceMeets,
  fetchRacePlans,
  saveAthleteRacePlan,
} from '../../../services/raceDayService';
import AthleteWarmupPlanner from './AthleteWarmupPlanner';

function readGearDone(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}

export default function AthleteRaceDayCard({ athlete, showToast }) {
  const [meet, setMeet] = useState(null);
  const [plans, setPlans] = useState([]);
  const [gearDone, setGearDone] = useState({});
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  useEffect(() => {
    if (!athlete?.id) return;
    let alive = true;
    fetchRaceMeets().then((list) => {
      if (!alive) return;
      const mine = (list || []).find(
        (m) =>
          (m.status || 'published') === 'published' &&
          ((m.entries || []).some((e) => (e.athleteIds || []).includes(athlete.id)) ||
            (m.assemblies || []).some((a) => (a.athleteIds || []).includes(athlete.id)))
      );
      setMeet(mine || null);
      if (mine) {
        setGearDone(readGearDone(`mdjh_gear_chk_${mine.id}_${athlete.id}`));
        fetchRacePlans(mine.id).then((pl) => {
          if (alive) setPlans((pl || []).filter((p) => p.athlete_id === athlete.id));
        });
      }
    });
    return () => { alive = false; };
  }, [athlete?.id]);

  const packet = useMemo(() => {
    if (!meet || !athlete?.id) return null;
    const planMap = new Map(plans.map((p) => [p.entry_id, p]));
    const myEntries = (meet.entries || [])
      .filter((e) => (e.athleteIds || []).includes(athlete.id))
      .map((entry) => {
        const plan = planMap.get(entry.id) || null;
        const times = resolveEffectiveTimes(entry, plan, meet.default_checkin_mins);
        return { entry, plan, times };
      })
      .sort((a, b) =>
        `${a.entry.date || ''} ${a.times.raceTime || ''}`.localeCompare(
          `${b.entry.date || ''} ${b.times.raceTime || ''}`
        )
      );
    const myAssemblies = (meet.assemblies || []).filter((a) =>
      (a.athleteIds || []).includes(athlete.id)
    );
    return {
      assemblies: myAssemblies,
      entries: myEntries,
      notices: meet.notices || [],
      conflicts: detectRaceConflicts(myEntries),
      gear: buildGearChecklist(myAssemblies, meet.notices || []),
    };
  }, [meet, athlete?.id, plans]);

  if (!meet || !packet) return null;

  const toggleGear = (item) => {
    const next = { ...gearDone, [item]: !gearDone[item] };
    setGearDone(next);
    try {
      localStorage.setItem(`mdjh_gear_chk_${meet.id}_${athlete.id}`, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleCopyParent = async () => {
    const text = formatParentSummary(meet, athlete, packet);
    try {
      await navigator.clipboard.writeText(text);
      showToast?.('已複製比賽通知，可直接貼給家長');
    } catch {
      showToast?.('無法自動複製，請手動截圖或複製');
    }
  };

  const handleSavePlan = async (payload) => {
    const saved = await saveAthleteRacePlan(payload);
    setPlans((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
    showToast?.('已儲存個人熱身與檢錄排程');
  };

  return (
    <section className="field-sheet overflow-hidden border-l-4 border-l-track text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-track-tint px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 font-bold text-track">
          <Flag className="h-4 w-4 shrink-0" />
          <span className="text-sm">{meet.name}・個人比賽通知單</span>
          {isOffline && (
            <span className="inline-flex items-center gap-0.5 rounded bg-surface px-1.5 py-0.5 text-[0.625rem] text-muted">
              <WifiOff className="h-3 w-3" />離線快取
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopyParent}
          className="inline-flex h-7 items-center gap-1 rounded bg-track px-2.5 font-bold text-white hover:bg-track-dark"
        >
          <Copy className="h-3 w-3" />
          複製給家長
        </button>
      </div>

      <div className="space-y-3 p-3.5">
        {packet.assemblies.length > 0 && (
          <div className="space-y-1.5 rounded border border-line bg-paper p-2.5">
            {packet.assemblies.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-2 text-ink">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-track" />
                <span className="font-bold">集合：{a.dateLabel} {a.time}</span>
                <span>{a.location}</span>
                {a.uniform && <span className="rounded bg-surface px-1.5 py-0.5 font-bold text-track">穿 {a.uniform}</span>}
              </div>
            ))}
          </div>
        )}

        {packet.conflicts.length > 0 && (
          <div className="flex items-start gap-2 rounded border border-sand bg-sand-tint p-2.5 font-bold text-sand">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              同日賽程緊湊提醒：{packet.conflicts.map((c) => `${c.first} 與 ${c.second} 間隔僅 ${c.gapMins} 分鐘`).join('；')}，請提早調整熱身與恢復！
            </div>
          </div>
        )}

        <div className="rounded border border-line bg-paper p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <Backpack className="h-3.5 w-3.5 text-track" />
            出門裝備打勾清單
          </div>
          <div className="flex flex-wrap gap-2">
            {packet.gear.map((item) => (
              <label key={item} className="inline-flex items-center gap-1.5 rounded border border-line bg-surface px-2 py-1 cursor-pointer">
                <input type="checkbox" checked={Boolean(gearDone[item])} onChange={() => toggleGear(item)} />
                <span className={gearDone[item] ? 'line-through text-muted' : 'text-ink'}>{item}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {packet.entries.map(({ entry, plan }) => (
            <AthleteWarmupPlanner
              key={entry.id}
              meetId={meet.id}
              athleteId={athlete.id}
              entry={entry}
              plan={plan}
              defaultCheckinMins={meet.default_checkin_mins}
              onSave={handleSavePlan}
              showToast={showToast}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
