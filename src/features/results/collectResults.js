import { evaluateAthleteResults } from '../../engine/seasonEngine';

/** 全隊所有正式成績攤成一張表，新的在前。雲端和選手資料裡的同一筆只算一次 */
export function collectResults(athletes = [], results = []) {
  const byAthlete = new Map(athletes.map((a) => [a.id, new Map()]));
  for (const r of results || []) byAthlete.get(r.athlete_id || r.athleteId)?.set(r.id, r);
  for (const a of athletes) {
    const own = byAthlete.get(a.id);
    for (const r of a.specialtyMetrics?.competitionResults || []) if (!own.has(r.id)) own.set(r.id, r);
  }
  const waiting = new Set((results || []).filter((r) => r.unsynced).map((r) => r.id));
  const out = new Map();
  for (const a of athletes) {
    const list = [...byAthlete.get(a.id).values()];
    if (!list.length) continue;
    for (const rec of evaluateAthleteResults(list, a).records) if (!out.has(rec.id)) out.set(rec.id, { ...rec, athleteName: a.name, groupId: a.groupId || 'distance', ...(waiting.has(rec.id) ? { unsynced: true } : {}) });
  }
  return [...out.values()].sort((x, y) => String(y.meetDate).localeCompare(String(x.meetDate)));
}
