import { detectRaceConflicts, resolveEffectiveTimes, sortWarmupItems } from './raceDayModel';

export function buildAthleteRosterRows(meet, athletes = [], plans = []) {
  const entries = meet?.entries || [];
  const assemblies = meet?.assemblies || [];
  const planMap = new Map(
    plans
      .filter((p) => p.meet_id === meet?.id)
      .map((p) => [`${p.entry_id}::${p.athlete_id}`, p])
  );

  return athletes.map((athlete) => {
    const myEntries = entries
      .filter((e) => (e.athleteIds || []).includes(athlete.id))
      .map((entry) => {
        const plan = planMap.get(`${entry.id}::${athlete.id}`) || null;
        const times = resolveEffectiveTimes(entry, plan, meet?.default_checkin_mins);
        return { entry, plan, times, warmups: sortWarmupItems(plan?.warmup_items || []) };
      })
      .sort((a, b) =>
        `${a.entry.date || ''} ${a.times.raceTime || ''}`.localeCompare(
          `${b.entry.date || ''} ${b.times.raceTime || ''}`
        )
      );

    const myAssemblies = assemblies.filter((a) => (a.athleteIds || []).includes(athlete.id));
    return {
      athlete,
      hasRace: myEntries.length > 0 || myAssemblies.length > 0,
      entryCount: myEntries.length,
      entries: myEntries,
      assemblies: myAssemblies,
      conflicts: detectRaceConflicts(myEntries),
    };
  });
}

export function filterRosterRows(rows, { mode = 'all', groupFilter = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return rows.filter((r) => {
    if (mode === 'competing' && !r.hasRace) return false;
    if (mode === 'idle' && r.hasRace) return false;
    if (groupFilter !== 'all' && (r.athlete.groupId || 'distance') !== groupFilter) return false;
    if (q) {
      const hay = `${r.athlete.name} ${r.athlete.classSeat || ''} ${r.entries
        .map((e) => e.entry.eventName)
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/** 預賽拉人進決賽：找出同項目預賽的選手 ID，方便教練一鍵勾選 */
export function findPrelimCandidates(entries = [], targetEntry) {
  if (!targetEntry) return [];
  const prelims = entries.filter(
    (e) =>
      e.id !== targetEntry.id &&
      e.eventName === targetEntry.eventName &&
      /預賽|複賽/.test(e.round || '')
  );
  return [...new Set(prelims.flatMap((e) => e.athleteIds || []))];
}

export function toggleAthleteInList(list = [], itemId, athleteId) {
  return list.map((item) => {
    if (item.id !== itemId) return item;
    const set = new Set(item.athleteIds || []);
    if (set.has(athleteId)) {
      set.delete(athleteId);
    } else {
      set.add(athleteId);
    }
    return { ...item, athleteIds: [...set] };
  });
}
