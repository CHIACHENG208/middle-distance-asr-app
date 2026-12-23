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

/** 同一場：同一個人、比賽、日期、項目、賽別。隊內測驗一天可以好幾次，不算 */
export function sameRaceRecord(list, { athleteId, meetName, meetDate, event, round }) {
  if (round === '測驗賽') return null;
  const evt = normalizeEventKey(event);
  return (list || []).find((r) => r && !r.deleted_at && !r.deletedAt
    && (r.athlete_id || r.athleteId) === athleteId
    && String(r.meet_name || r.meetName || '').trim() === String(meetName || '').trim()
    && String(r.meet_date || r.meetDate || '').slice(0, 10) === String(meetDate || '').slice(0, 10)
    && normalizeEventKey(r.event) === evt
    && String(r.round || '').trim() === String(round || '').trim()) || null;
}

/**
 * 拿掉一筆成績。這筆如果就是目前的最佳成績，最佳也要退回去：剩下的正式成績和上一個最佳取比較好的。
 * 以前只刪成績不動最佳，打錯字會一直影響配速。
 */
export function removeResultFromAthlete(athlete, record, { higherBetter }) {
  const spec = athlete.specialtyMetrics || {};
  const rest = (spec.competitionResults || []).filter((r) => r.id !== record.id);
  const evt = normalizeEventKey(record.event);
  const value = record.mark_value ?? parseAthleticMark(record.mark_raw, evt);
  const day = String(record.meet_date || '').slice(0, 10);
  const personalBests = (athlete.personalBests || []).flatMap((p) => {
    if (normalizeEventKey(p.event) !== evt || String(p.date || '').slice(0, 10) !== day || parseAthleticMark(p.mark, evt) !== parseAthleticMark(formatAthleticMark(value, evt), evt)) return [p];
    const options = rest
      .filter((r) => normalizeEventKey(r.event) === evt && (!isWindAffectedEvent(evt) || r.wind === null || r.wind === undefined || Number(r.wind) <= 2))
      .map((r) => ({ value: r.mark_value ?? parseAthleticMark(r.mark_raw, evt), date: String(r.meet_date || '').slice(0, 10) }));
    if (p.before?.mark) options.push({ value: parseAthleticMark(p.before.mark, evt), date: p.before.date || '' });
    const best = options.filter((o) => o.value > 0).sort((a, b) => (higherBetter ? b.value - a.value : a.value - b.value))[0];
    if (!best) return [];
    const { before: _before, members: _members, ...keep } = p;
    return [{ ...keep, mark: formatAthleticMark(best.value, evt), date: best.date }];
  });
  return normalizeAthleteTelemetry({ ...athlete, personalBests, specialtyMetrics: { ...spec, competitionResults: rest } });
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
        // 留下上一個最佳，之後發現打錯字要刪掉時才回得去
        const { mark, date } = prevPbs[pbIdx];
        prevPbs[pbIdx] = { ...prevPbs[pbIdx], ...pbEntry, ...(oldVal ? { before: { mark, date: date || '' } } : {}) };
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
