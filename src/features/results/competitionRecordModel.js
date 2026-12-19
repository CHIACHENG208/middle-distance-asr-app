// 賽事成績的純函式：建立 id、去重鍵、把一筆成績套用到選手（PB 與成績清單）。
// 自 useCompetitionResults 拆出，方便測試並讓 hook 保持在 350 行以內。
import { normalizeAthleteTelemetry } from '../../engine/metricsEngine';
import {
  formatAthleticMark,
  isWindAffectedEvent,
  normalizeEventKey,
  parseAthleticMark,
} from '../../engine/seasonEngine';
import { isRelayEvent, resolveRelayMembers } from './relayUtils';

export function makeUuid(seedOffset = 0) {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `00000000-0000-4000-8000-${String(Date.now() + seedOffset).padStart(12, '0')}`;
}

export function competitionDedupKey(r) {
  return `${r.athlete_id || r.athleteId}::${String(r.meet_name || r.meetName || '').trim()}::${String(r.meet_date || r.meetDate || '').slice(0, 10)}::${normalizeEventKey(r.event)}::${String(r.round || '').trim()}::${String(r.mark_raw || r.markRaw || '').trim()}`;
}

/**
 * 把一筆成績套到選手：更新成績清單；順風合法時檢查並更新 PB。
 * @returns {{ updatedAth: object, brokePb: boolean }}
 */
export function applyResultToAthlete(athlete, record, { higherBetter, listLimit = 80 }) {
  const evt = record.event;
  const val = record.mark_value;
  const prevSpec = athlete.specialtyMetrics || {};
  const prevCompList = Array.isArray(prevSpec.competitionResults) ? prevSpec.competitionResults : [];
  const nextCompList = [record, ...prevCompList.filter((r) => r.id !== record.id)].slice(0, listLimit);

  const windLegal = !isWindAffectedEvent(evt) || record.wind === null || record.wind <= 2.0;
  const prevPbs = Array.isArray(athlete.personalBests) ? [...athlete.personalBests] : [];
  const pbIdx = prevPbs.findIndex((p) => normalizeEventKey(p.event) === evt);
  let brokePb = false;

  if (windLegal) {
    const relayMembers = isRelayEvent(evt)
      ? resolveRelayMembers({
          relayMembers: record.relayMembers,
          notes: record.notes,
          fallbackName: athlete.name,
        })
      : [];
    const pbEntry = {
      event: evt,
      mark: formatAthleticMark(val, evt),
      date: record.meet_date,
      ...(relayMembers.length > 1 ? { members: relayMembers } : {}),
    };
    if (pbIdx === -1) {
      prevPbs.push(pbEntry);
      brokePb = true;
    } else {
      const oldVal = parseAthleticMark(prevPbs[pbIdx].mark, evt);
      if (!oldVal || (higherBetter ? val > oldVal : val < oldVal)) {
        prevPbs[pbIdx] = { ...prevPbs[pbIdx], ...pbEntry };
        brokePb = true;
      }
    }
  }

  const updatedAth = normalizeAthleteTelemetry({
    ...athlete,
    personalBests: prevPbs,
    specialtyMetrics: { ...prevSpec, competitionResults: nextCompList },
  });
  return { updatedAth, brokePb };
}
