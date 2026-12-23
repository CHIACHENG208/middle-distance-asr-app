import {
  QUALIFYING_STANDARDS_116,
  buildQualifyingStandardRows116,
  getStandardEventKeysBySex,
} from '../../data/qualifyingStandards116';
import {
  evaluateAthleteResults,
  evaluateQualifyingGap,
  isFieldDistanceEvent,
  isHigherBetterEvent,
  normalizeEventKey,
} from '../../engine/seasonEngine';
import {
  groupRelayEntries,
  isRelayEvent,
  resolveRelayMembers,
} from './relayUtils';

export function normalizeSex(sex) {
  return sex === 'female' ? 'female' : 'male';
}

export function getTeamRecordKey(sex, event) {
  return `${normalizeSex(sex)}::${normalizeEventKey(event)}`;
}

export function getAvailableRecordYears(athletes = [], allResults = [], currentYear = '2026') {
  const yearSet = new Set();
  if (/^\d{4}$/.test(String(currentYear))) {
    yearSet.add(String(currentYear));
  }

  const pushDate = (raw) => {
    const m = String(raw || '').trim().match(/^(\d{4})/);
    if (m) yearSet.add(m[1]);
  };

  for (const r of Array.isArray(allResults) ? allResults : []) {
    if (!r || r.deleted_at || r.deletedAt) continue;
    pushDate(r.meet_date || r.meetDate || r.date);
  }
  for (const ath of Array.isArray(athletes) ? athletes : []) {
    for (const r of Array.isArray(ath?.specialtyMetrics?.competitionResults)
      ? ath.specialtyMetrics.competitionResults
      : []) {
      if (!r || r.deleted_at || r.deletedAt) continue;
      pushDate(r.meet_date || r.meetDate || r.date);
    }
    for (const pb of Array.isArray(ath?.personalBests) ? ath.personalBests : []) {
      pushDate(pb?.date);
    }
  }

  return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
}

/**
 * 彙整「年度紀錄」看板（分國男組／國女組，每個標準項目無論有無成績皆完整顯示，並附田徑隊最高紀錄欄位）
 */
export function buildAnnualRecordsBoard({
  athletes = [],
  results = [],
  standards = null,
  teamRecords = {},
  sex = 'male',
  year = 'all',
  groupFilter = 'all',
} = {}) {
  const targetSex = normalizeSex(sex);
  const targetYear = String(year || 'all');
  const stdList =
    Array.isArray(standards) && standards.length > 0
      ? standards
      : buildQualifyingStandardRows116();

  // 1. 整理每位選手的原始賽事紀錄
  const resultsByAthlete = new Map();
  for (const r of Array.isArray(results) ? results : []) {
    if (!r || r.deleted_at || r.deletedAt) continue;
    const aid = r.athlete_id || r.athleteId;
    if (!aid) continue;
    const arr = resultsByAthlete.get(aid) || [];
    arr.push(r);
    resultsByAthlete.set(aid, arr);
  }

  // 2. 收集該性別的每個項目之選手年度最佳成績
  const eventBuckets = new Map();
  const filteredAthletes = (Array.isArray(athletes) ? athletes : []).filter(
    (ath) => normalizeSex(ath?.sex) === targetSex
  );

  for (const ath of filteredAthletes) {
    if (groupFilter !== 'all' && (ath.groupId || 'distance') !== groupFilter) {
      continue;
    }

    const ownResults = [
      ...(resultsByAthlete.get(ath.id) || []),
      ...(Array.isArray(ath.specialtyMetrics?.competitionResults)
        ? ath.specialtyMetrics.competitionResults
        : []),
    ];
    const dedup = Array.from(
      new Map(
        ownResults
          .filter((x) => x && !x.deleted_at && !x.deletedAt)
          .map((x, idx) => [x.id || `${idx}-${x.meet_date || x.meetDate}-${x.mark_raw || x.markRaw}`, x])
      ).values()
    );

    const yearScopedResults =
      targetYear === 'all'
        ? dedup
        : dedup.filter((r) => String(r.meet_date || r.meetDate || r.date || '').startsWith(targetYear));

    // 年度模式僅取該年度正式賽紀錄（若 personalBests 有標註該年度日期亦納入）
    const scopedAthlete =
      targetYear === 'all'
        ? ath
        : {
            ...ath,
            personalBests: Array.isArray(ath.personalBests)
              ? ath.personalBests.filter((pb) => String(pb?.date || '').startsWith(targetYear))
              : [],
          };

    const { bestByEvent } = evaluateAthleteResults(
      yearScopedResults,
      scopedAthlete,
      targetYear === 'all' ? null : targetYear
    );

    for (const [evt, bestRec] of Object.entries(bestByEvent)) {
      const gap = evaluateQualifyingGap({
        athlete: ath,
        event: evt,
        bestMarkValue: bestRec.markValue,
        results: yearScopedResults,
        standards: stdList,
      });
      const relay = isRelayEvent(evt);
      const relayMembers = relay
        ? resolveRelayMembers({
            relayMembers: bestRec.relayMembers,
            members: bestRec.members,
            notes: bestRec.notes,
            fallbackName: ath.name,
          })
        : [];
      const list = eventBuckets.get(evt) || [];
      list.push({
        athleteId: ath.id,
        athleteName: relay && relayMembers.length > 0 ? relayMembers.join('・') : ath.name,
        isRelay: relay,
        relayMembers,
        grade: ath.grade || '',
        classSeat: ath.classSeat || '',
        sex: targetSex,
        groupId: ath.groupId || 'distance',
        event: evt,
        record: bestRec,
        // 超風的成績不能拿來報名，也不算達標
        qualifying: bestRec.isWindLegal === false && gap?.hasStandard ? { ...gap, qualified: false, shortBadge: '超風，不算' } : gap,
      });
      eventBuckets.set(evt, list);
    }
  }

  // 3. 建立完整項目清單：永遠包含該性別全部 116 全中運標準項目 + 額外自訂標準或已有紀錄的項目
  const canonicalKeys = getStandardEventKeysBySex(targetSex);
  const allEventKeys = [];
  const seen = new Set();

  const addKey = (rawKey) => {
    const k = normalizeEventKey(rawKey);
    if (!k || seen.has(k)) return;
    seen.add(k);
    allEventKeys.push(k);
  };

  for (const k of canonicalKeys) addKey(k);
  for (const s of stdList) {
    if (s && (s.sex === targetSex || !s.sex || s.sex === 'all')) {
      addKey(s.event);
    }
  }
  for (const k of eventBuckets.keys()) addKey(k);

  // 4. 組合各項目區塊（無論有無選手成績皆完整輸出）
  const stdTable = QUALIFYING_STANDARDS_116[targetSex] || {};
  const recordsMap = teamRecords && typeof teamRecords === 'object' ? teamRecords : {};
  let recordedEvents = 0;
  let qualifiedEntries = 0;

  const sections = allEventKeys.map((evt) => {
    const relay = isRelayEvent(evt);
    const rawEntries = [...(eventBuckets.get(evt) || [])];
    const entries = relay
      ? groupRelayEntries(rawEntries, {
          getValue: (x) => x.record.markValue,
          getSex: (x) => x.sex,
          getDate: (x) => x.record.meetDate || x.record.date || '',
          getMembers: (x) => x.relayMembers || [],
          getName: (x) => x.athleteName,
        }).map((x) => ({
          ...x,
          athleteName: x.relayMembers.join('・') || x.athleteName,
        }))
      : rawEntries;
    const higherBetter = isHigherBetterEvent(evt);
    const legal = (e) => (e.record.isWindLegal === false ? 1 : 0); // 合規的排前面
    entries.sort((a, b) => legal(a) - legal(b) || (higherBetter ? b.record.markValue - a.record.markValue : a.record.markValue - b.record.markValue));

    if (entries.length > 0) recordedEvents += 1;
    for (const e of entries) {
      if (e.qualifying?.qualified) qualifiedEntries += 1;
    }

    const matchedStd =
      stdList.find((s) => normalizeEventKey(s.event) === evt && s.sex === targetSex) ||
      stdList.find((s) => normalizeEventKey(s.event) === evt && (!s.sex || s.sex === 'all')) ||
      null;

    const meta = stdTable[evt] || null;
    const teamRecordKey = getTeamRecordKey(targetSex, evt);
    const rawTr = recordsMap[teamRecordKey] || null;
    const teamRecord =
      rawTr && (rawTr.mark || rawTr.holderName || rawTr.year || rawTr.meetName)
        ? {
            mark: String(rawTr.mark || '').trim(),
            holderName: String(rawTr.holderName || '').trim(),
            year: String(rawTr.year || '').trim(),
            meetName: String(rawTr.meetName || '').trim(),
          }
        : null;

    return {
      event: evt,
      label: meta?.label || evt,
      category: meta?.category || (isFieldDistanceEvent(evt) ? 'field' : 'track'),
      sex: targetSex,
      isField: isFieldDistanceEvent(evt),
      isRelay: relay,
      standard: matchedStd,
      teamRecordKey,
      teamRecord,
      entries,
    };
  });

  return {
    sex: targetSex,
    year: targetYear,
    totalEvents: sections.length,
    recordedEvents,
    qualifiedEntries,
    sections,
  };
}
