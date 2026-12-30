/** 參賽標準、還差多少、全隊 PB 榜 */
import { formatAthleticMark, isCombinedPointsEvent, isFieldDistanceEvent, normalizeEventKey, parseAthleticMark } from './marks';
import { evaluateAthleteResults } from './results';

export const DEFAULT_QUALIFYING_STANDARDS = [
  { id: 'std-b-100m', label: '全中運國男參賽標準', sex: 'male', event: '100m', mark: '11.45' },
  { id: 'std-g-100m', label: '全中運國女參賽標準', sex: 'female', event: '100m', mark: '12.90' },
  { id: 'std-b-200m', label: '全中運國男參賽標準', sex: 'male', event: '200m', mark: '23.30' },
  { id: 'std-g-200m', label: '全中運國女參賽標準', sex: 'female', event: '200m', mark: '26.80' },
  { id: 'std-b-400m', label: '全中運國男參賽標準', sex: 'male', event: '400m', mark: '52.80' },
  { id: 'std-g-400m', label: '全中運國女參賽標準', sex: 'female', event: '400m', mark: '1:01.50' },
  { id: 'std-b-800m', label: '全中運國男參賽標準', sex: 'male', event: '800m', mark: '2:04.00' },
  { id: 'std-g-800m', label: '全中運國女參賽標準', sex: 'female', event: '800m', mark: '2:24.50' },
  { id: 'std-b-1500m', label: '全中運國男參賽標準', sex: 'male', event: '1500m', mark: '4:20.00' },
  { id: 'std-g-1500m', label: '全中運國女參賽標準', sex: 'female', event: '1500m', mark: '5:02.00' },
  { id: 'std-b-3000m', label: '全中運國男參賽標準', sex: 'male', event: '3000m', mark: '9:35.00' },
  { id: 'std-g-3000m', label: '全中運國女參賽標準', sex: 'female', event: '3000m', mark: '11:10.00' },
  { id: 'std-b-110mh', label: '全中運國男參賽標準', sex: 'male', event: '110mH', mark: '15.40' },
  { id: 'std-g-100mh', label: '全中運國女參賽標準', sex: 'female', event: '100mH', mark: '15.60' },
  { id: 'std-b-lj', label: '全中運國男參賽標準', sex: 'male', event: '跳遠', mark: '6.35' },
  { id: 'std-g-lj', label: '全中運國女參賽標準', sex: 'female', event: '跳遠', mark: '5.10' },
  { id: 'std-b-hj', label: '全中運國男參賽標準', sex: 'male', event: '跳高', mark: '1.81' },
  { id: 'std-g-hj', label: '全中運國女參賽標準', sex: 'female', event: '跳高', mark: '1.55' },
  { id: 'std-b-tj', label: '全中運國男參賽標準', sex: 'male', event: '三級跳', mark: '12.90' },
];

/**
 * 模組 7：計算選手最佳成績距離教練設定之「達標門檻（如全中運／市中運）」還差幾秒或幾公分
 */
export function evaluateQualifyingGap({
  athlete,
  event = null,
  bestMarkValue = null,
  results = [],
  standards = DEFAULT_QUALIFYING_STANDARDS,
} = {}) {
  const targetEvent = normalizeEventKey(event || athlete?.mainEvent || '');
  if (!targetEvent) return null;

  const stdList =
    Array.isArray(standards) && standards.length > 0 ? standards : DEFAULT_QUALIFYING_STANDARDS;
  const sex = athlete?.sex === 'female' ? 'female' : 'male';

  const matchedStd =
    stdList.find((s) => normalizeEventKey(s.event) === targetEvent && s.sex === sex) ||
    stdList.find((s) => normalizeEventKey(s.event) === targetEvent && (!s.sex || s.sex === 'all'));

  const evalRes = evaluateAthleteResults(results, athlete);
  const bestRec = evalRes.bestByEvent[targetEvent] || null;
  const actualVal =
    Number.isFinite(Number(bestMarkValue)) && Number(bestMarkValue) > 0
      ? Number(bestMarkValue)
      : bestRec?.markValue ?? null;

  if (!matchedStd) {
    return actualVal
      ? {
          hasStandard: false,
          event: targetEvent,
          bestMarkValue: actualVal,
          bestFormatted: formatAthleticMark(actualVal, targetEvent),
          qualified: false,
          gapText: '尚未設定該項達標線',
          shortBadge: formatAthleticMark(actualVal, targetEvent),
          progressPct: 0,
        }
      : null;
  }

  const stdVal = parseAthleticMark(matchedStd.mark, targetEvent);
  if (!stdVal) return null;

  if (!actualVal) {
    return {
      hasStandard: true,
      standardLabel: matchedStd.label || '達標門檻',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: null,
      bestFormatted: '--',
      qualified: false,
      gapText: `目標 ${formatAthleticMark(stdVal, targetEvent)}（尚無實測成績）`,
      shortBadge: '待登錄 PB',
      progressPct: 0,
    };
  }

  const isCombined = isCombinedPointsEvent(targetEvent);
  if (isCombined) {
    const diffPts = Math.round(actualVal - stdVal);
    const absPts = Math.abs(diffPts);
    const qualified = diffPts >= 0;
    const pct = Math.min(100, Math.max(25, Number(((actualVal / stdVal) * 100).toFixed(1))));
    return {
      hasStandard: true,
      isField: true,
      isCombined: true,
      standardLabel: matchedStd.label || '參賽達標線',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: actualVal,
      bestFormatted: formatAthleticMark(actualVal, targetEvent),
      bestRecord: bestRec,
      qualified,
      diffValue: diffPts,
      gapText: qualified
        ? `已達${matchedStd.label || '標準'}（超出 +${absPts} 分）`
        : `距${matchedStd.label || '達標'}還差 ${absPts} 分`,
      shortBadge: qualified ? `已達標 +${absPts}分` : `差 ${absPts}分`,
      progressPct: qualified ? 100 : pct,
    };
  }

  const isField = isFieldDistanceEvent(targetEvent);
  if (isField) {
    const diffMeters = Number((actualVal - stdVal).toFixed(2));
    const diffCm = Math.round(Math.abs(diffMeters) * 100);
    const qualified = diffMeters >= 0;
    const pct = Math.min(100, Math.max(25, Number(((actualVal / stdVal) * 100).toFixed(1))));
    return {
      hasStandard: true,
      isField: true,
      standardLabel: matchedStd.label || '參賽達標線',
      standardValue: stdVal,
      standardFormatted: formatAthleticMark(stdVal, targetEvent),
      event: targetEvent,
      bestMarkValue: actualVal,
      bestFormatted: formatAthleticMark(actualVal, targetEvent),
      bestRecord: bestRec,
      qualified,
      diffValue: diffMeters,
      gapText: qualified
        ? `已達${matchedStd.label || '標準'}（超出 +${diffCm} cm）`
        : `距${matchedStd.label || '達標'}還差 ${diffCm} cm`,
      shortBadge: qualified ? `已達標 +${diffCm}cm` : `差 ${diffCm}cm`,
      progressPct: qualified ? 100 : pct,
    };
  }

  // 徑賽：秒數越低越快
  const diffSec = Number((actualVal - stdVal).toFixed(2));
  const qualified = diffSec <= 0;
  const pct = Math.min(100, Math.max(25, Number(((stdVal / actualVal) * 100).toFixed(1))));
  const absSec = Math.abs(diffSec).toFixed(2);
  return {
    hasStandard: true,
    isField: false,
    standardLabel: matchedStd.label || '參賽達標線',
    standardValue: stdVal,
    standardFormatted: formatAthleticMark(stdVal, targetEvent),
    event: targetEvent,
    bestMarkValue: actualVal,
    bestFormatted: formatAthleticMark(actualVal, targetEvent),
    bestRecord: bestRec,
    qualified,
    diffValue: diffSec,
    gapText: qualified
      ? `已達${matchedStd.label || '標準'}（快 ${absSec} 秒）`
      : `距${matchedStd.label || '達標'}還差 ${absSec} 秒`,
    shortBadge: qualified ? `已達標 -${absSec}s` : `差 ${absSec}s`,
    progressPct: qualified ? 100 : pct,
  };
}

/**
 * 模組 7：彙整全隊官方 PB 榮譽榜（依項目分組排序，附達標狀態）
 */
export function buildTeamPbWall(athletes = [], allResults = [], standards = DEFAULT_QUALIFYING_STANDARDS) {
  const resultsByAthlete = new Map();
  for (const r of Array.isArray(allResults) ? allResults : []) {
    const aid = r?.athlete_id || r?.athleteId;
    if (!aid) continue;
    const arr = resultsByAthlete.get(aid) || [];
    arr.push(r);
    resultsByAthlete.set(aid, arr);
  }

  const eventBuckets = new Map();
  for (const ath of Array.isArray(athletes) ? athletes : []) {
    const ownResults = [
      ...(resultsByAthlete.get(ath.id) || []),
      ...(Array.isArray(ath.specialtyMetrics?.competitionResults)
        ? ath.specialtyMetrics.competitionResults
        : []),
    ];
    // 依 id 去重
    const dedup = Array.from(
      new Map(ownResults.map((x, idx) => [x.id || `${idx}-${x.meet_date}-${x.mark_raw}`, x])).values()
    );
    const { bestByEvent } = evaluateAthleteResults(dedup, ath);
    for (const [evt, bestRec] of Object.entries(bestByEvent)) {
      const gap = evaluateQualifyingGap({
        athlete: ath,
        event: evt,
        bestMarkValue: bestRec.markValue,
        results: dedup,
        standards,
      });
      const list = eventBuckets.get(evt) || [];
      list.push({
        athleteId: ath.id,
        athleteName: ath.name,
        grade: ath.grade || '',
        classSeat: ath.classSeat || '',
        sex: ath.sex || 'male',
        groupId: ath.groupId || 'distance',
        event: evt,
        record: bestRec,
        qualifying: gap,
      });
      eventBuckets.set(evt, list);
    }
  }

  const sections = [];
  for (const [evt, entries] of eventBuckets.entries()) {
    const isField = isFieldDistanceEvent(evt);
    entries.sort((a, b) =>
      isField ? b.record.markValue - a.record.markValue : a.record.markValue - b.record.markValue
    );
    sections.push({
      event: evt,
      isField,
      entries,
    });
  }

  const EVENT_ORDER = [
    '100m',
    '200m',
    '400m',
    '800m',
    '1500m',
    '3000m',
    '2000m障礙',
    '100mH',
    '110mH',
    '400mH',
    '跳遠',
    '三級跳',
    '跳高',
    '撐竿跳',
  ];
  sections.sort((a, b) => {
    const ia = EVENT_ORDER.indexOf(a.event);
    const ib = EVENT_ORDER.indexOf(b.event);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.event.localeCompare(b.event);
  });

  return sections;
}
