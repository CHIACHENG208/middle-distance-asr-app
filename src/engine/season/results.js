/** 正式比賽成績：風速合不合規、PB、SB */
import { formatAthleticMark, isFieldDistanceEvent, isHigherBetterEvent, isWindAffectedEvent, normalizeEventKey, parseAthleticMark } from './marks';

/**
 * 評估單一選手在各項目之官方賽事紀錄，自動標記合規風速、生涯 PB 與當季 SB
 */
export function evaluateAthleteResults(results = [], athlete = null, seasonYear = null) {
  const activeYear = String(seasonYear || new Date().getFullYear());
  const valid = (Array.isArray(results) ? results : [])
    .filter((r) => r && !r.deleted_at && !r.deletedAt && r.event)
    .map((r) => {
      const eventKey = normalizeEventKey(r.event);
      const val =
        Number.isFinite(Number(r.mark_value ?? r.markValue)) && Number(r.mark_value ?? r.markValue) > 0
          ? Number(r.mark_value ?? r.markValue)
          : parseAthleticMark(r.mark_raw ?? r.markRaw ?? r.mark, eventKey);
      if (!val) return null;
      const windNum =
        r.wind !== null && r.wind !== undefined && r.wind !== '' && Number.isFinite(Number(r.wind))
          ? Number(r.wind)
          : null;
      const windLegal = !isWindAffectedEvent(eventKey) || windNum === null || windNum <= 2.0;
      const dateStr = String(r.meet_date || r.meetDate || r.date || '').slice(0, 10) || `${activeYear}-01-01`;
      return {
        ...r,
        id: r.id || `res-${athlete?.id || 'ath'}-${eventKey}-${dateStr}-${val}`,
        athleteId: r.athlete_id || r.athleteId || athlete?.id || '',
        meetName: r.meet_name || r.meetName || '正式賽會',
        meetDate: dateStr,
        event: eventKey,
        markRaw: r.mark_raw || r.markRaw || r.mark || formatAthleticMark(val, eventKey),
        markValue: val,
        formattedMark: formatAthleticMark(val, eventKey),
        isField: isFieldDistanceEvent(eventKey),
        wind: windNum,
        isWindLegal: windLegal,
        place: r.place || '',
        round: r.round || '決賽',
        notes: r.notes || '',
      };
    })
    .filter(Boolean);

  // 依項目分組計算生涯最佳 (PB) 與賽季最佳 (SB)
  const byEvent = new Map();
  for (const item of valid) {
    const arr = byEvent.get(item.event) || [];
    arr.push(item);
    byEvent.set(item.event, arr);
  }

  const enriched = [];
  const bestByEvent = {};

  for (const [evt, list] of byEvent.entries()) {
    const higherBetter = isHigherBetterEvent(evt);
    const isBetter = (a, b) => (higherBetter ? a > b : a < b);

    // 依日期升冪計算歷程是否刷新當時 PB
    const chronological = [...list].sort((a, b) => a.meetDate.localeCompare(b.meetDate));
    let runningLegalBest = null;
    for (const row of chronological) {
      let brokePbOnDay = false;
      if (row.isWindLegal) {
        if (runningLegalBest === null || isBetter(row.markValue, runningLegalBest)) {
          brokePbOnDay = true;
          runningLegalBest = row.markValue;
        }
      }
      row.brokePbOnDay = brokePbOnDay;
    }

    const legalPool = list.filter((x) => x.isWindLegal);
    const pbPool = legalPool.length > 0 ? legalPool : list;
    const overallBestVal = pbPool.reduce(
      (best, cur) => (best === null || isBetter(cur.markValue, best) ? cur.markValue : best),
      null
    );

    const seasonPool = pbPool.filter((x) => x.meetDate.startsWith(activeYear));
    const seasonBestVal = seasonPool.reduce(
      (best, cur) => (best === null || isBetter(cur.markValue, best) ? cur.markValue : best),
      null
    );

    let bestRecord = null;
    for (const row of list) {
      const isPb =
        overallBestVal !== null &&
        row.markValue === overallBestVal &&
        (legalPool.length === 0 || row.isWindLegal);
      const isSb =
        seasonBestVal !== null &&
        row.meetDate.startsWith(activeYear) &&
        row.markValue === seasonBestVal &&
        (legalPool.length === 0 || row.isWindLegal);
      const itemOut = { ...row, isPb, isSb };
      if (isPb && !bestRecord) bestRecord = itemOut;
      enriched.push(itemOut);
    }

    if (bestRecord) {
      bestByEvent[evt] = bestRecord;
    }
  }

  // 若選手檔案內有靜態 personalBests 尚未登錄至賽事表，亦納入 bestByEvent 供達標對照
  if (Array.isArray(athlete?.personalBests)) {
    for (const pb of athlete.personalBests) {
      const evt = normalizeEventKey(pb?.event);
      const val = parseAthleticMark(pb?.mark, evt);
      if (!evt || !val) continue;
      const existing = bestByEvent[evt];
      const isField = isFieldDistanceEvent(evt);
      const higherBetter = isHigherBetterEvent(evt);
      const better = !existing || (higherBetter ? val > existing.markValue : val < existing.markValue);
      if (better) {
        bestByEvent[evt] = {
          id: `static-pb-${athlete.id}-${evt}`,
          athleteId: athlete.id,
          meetName: '選手資料裡填的',
          meetDate: pb.date || '',
          event: evt,
          markRaw: pb.mark,
          markValue: val,
          formattedMark: formatAthleticMark(val, evt),
          isField,
          wind: null,
          isWindLegal: true,
          isPb: true,
          isSb: false,
          isStaticFallback: true,
        };
      }
    }
  }

  enriched.sort((a, b) => b.meetDate.localeCompare(a.meetDate));
  return {
    records: enriched,
    bestByEvent,
  };
}
