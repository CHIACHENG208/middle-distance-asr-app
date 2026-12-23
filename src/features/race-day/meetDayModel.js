/** 多日比賽管理板純函式模型：每天上下午狀態、車次時間自動倒推、公假名單 */
import { parseHHMM, shiftHHMM } from './raceDayModel';

export const DEFAULT_TIMING = {
  checkinMin: 45,
  warmupMin: 50,
  arriveMin: 20,
  travelMin: 40,
  boardMin: 10,
  delayMin: 0,
};

export const HALF_KINDS = [
  { id: 'race', label: '比賽', tone: 'bg-track-tint text-track border-track/35' },
  { id: 'school_train', label: '在校練', tone: 'bg-turf-tint text-turf border-turf/35' },
  { id: 'class', label: '上課', tone: 'bg-paper text-muted border-line' },
  { id: 'rest', label: '休息', tone: 'bg-sand-tint text-sand border-sand/35' },
  { id: 'travel', label: '移動', tone: 'bg-subtle text-ink border-line' },
];

export function halfKindMeta(kind) {
  return HALF_KINDS.find((k) => k.id === kind) || HALF_KINDS[2];
}

/** 展開 start_date .. end_date（含首尾，最多 10 天防呆） */
export function meetDays(meet) {
  const start = meet?.start_date;
  const end = meet?.end_date || start;
  if (!start) return [];
  const out = [];
  const cur = new Date(`${start}T12:00:00+08:00`);
  const last = new Date(`${end}T12:00:00+08:00`);
  if (Number.isNaN(cur.getTime()) || Number.isNaN(last.getTime())) return [start];
  while (cur <= last && out.length < 10) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return out.length ? out : [start];
}

/** 依比賽時間往回推：檢錄、熱身、到場、集合 */
export function backPlan(raceTime, timing = {}) {
  const t = { ...DEFAULT_TIMING, ...timing };
  const shiftedRace = shiftHHMM(raceTime, Number(t.delayMin) || 0);
  if (!shiftedRace) return null;
  const checkin = shiftHHMM(shiftedRace, -Number(t.checkinMin || 45));
  const warmup = shiftHHMM(checkin, -Number(t.warmupMin || 50));
  const arrive = shiftHHMM(warmup, -Number(t.arriveMin || 20));
  const gather = shiftHHMM(arrive, -(Number(t.travelMin || 40) + Number(t.boardMin || 10)));
  return {
    gather,
    arrive,
    warmup,
    checkin,
    race: shiftedRace,
  };
}

/** 取得某位選手某一天的上午／下午安排（若沒手動設過，從 entries 自動推導） */
export function athleteDay(meet, athleteId, date) {
  const stored = meet?.day_plan?.cells?.[date]?.[athleteId];
  const myEntries = (meet?.entries || []).filter(
    (e) => e.date === date && (e.athleteIds || []).includes(athleteId)
  );
  const amEntries = myEntries.filter((e) => (parseHHMM(e.raceTime) ?? 720) < 720);
  const pmEntries = myEntries.filter((e) => (parseHHMM(e.raceTime) ?? 720) >= 720);

  const defaultAm = amEntries.length
    ? { kind: 'race', note: amEntries.map((e) => `${e.eventName} ${e.raceTime}`).join('、'), chaperone: '' }
    : { kind: 'class', note: '上課', chaperone: '' };
  const defaultPm = pmEntries.length
    ? { kind: 'race', note: pmEntries.map((e) => `${e.eventName} ${e.raceTime}`).join('、'), chaperone: '' }
    : { kind: 'class', note: '上課', chaperone: '' };

  return {
    am: stored?.am ? { ...defaultAm, ...stored.am } : defaultAm,
    pm: stored?.pm ? { ...defaultPm, ...stored.pm } : defaultPm,
  };
}

/** 更新單一選手某日某半天的格子（純函式，回傳新的 day_plan） */
export function setCell(dayPlan, date, athleteId, half, patch) {
  const base = dayPlan && typeof dayPlan === 'object' ? dayPlan : {};
  const cells = { ...(base.cells || {}) };
  const dayMap = { ...(cells[date] || {}) };
  const athMap = { ...(dayMap[athleteId] || {}) };
  athMap[half] = { ...(athMap[half] || {}), ...patch };
  dayMap[athleteId] = athMap;
  cells[date] = dayMap;
  return { ...base, cells };
}

/** 依某日所有出賽項目自動分車（相距 <= 90 分鐘併同一車） */
export function tripsOf(meet, date, athletes = []) {
  const timing = { ...DEFAULT_TIMING, ...(meet?.day_plan?.timing || {}) };
  const entries = (meet?.entries || [])
    .filter((e) => e.date === date && e.raceTime && (e.athleteIds || []).length > 0)
    .sort((a, b) => (parseHHMM(a.raceTime) ?? 9999) - (parseHHMM(b.raceTime) ?? 9999));

  if (entries.length === 0) return [];

  const nameOf = new Map(athletes.map((a) => [a.id, a.name]));
  const groups = [];
  for (const entry of entries) {
    const m = parseHHMM(entry.raceTime);
    const last = groups[groups.length - 1];
    if (last && m !== null && last.firstMin !== null && m - last.firstMin <= 90) {
      last.entries.push(entry);
    } else {
      groups.push({ firstMin: m, entries: [entry] });
    }
  }

  return groups.map((g, idx) => {
    const earliest = g.entries[0];
    const plan = backPlan(earliest.raceTime, timing);
    const athleteIds = [...new Set(g.entries.flatMap((e) => e.athleteIds || []))];
    return {
      index: idx + 1,
      label: `第 ${idx + 1} 車`,
      ...plan,
      eventSummary: g.entries.map((e) => `${e.eventName} ${shiftHHMM(e.raceTime, timing.delayMin || 0)}`).join('、'),
      athleteIds,
      athleteNames: athleteIds.map((id) => nameOf.get(id) || id),
    };
  });
}

/** 產生該日公假名單純文字（包含出賽與移動人員） */
export function leaveText(meet, date, athletes = []) {
  const attending = athletes.filter((a) => {
    const d = athleteDay(meet, a.id, date);
    return d.am.kind === 'race' || d.pm.kind === 'race' || d.am.kind === 'travel' || d.pm.kind === 'travel';
  });
  if (attending.length === 0) return `${meet?.name || '賽會'} ${date}：本日無公假出賽名單`;
  const lines = attending.map((a, idx) => {
    const d = athleteDay(meet, a.id, date);
    const span =
      d.am.kind === 'race' && d.pm.kind === 'race'
        ? '全天'
        : d.am.kind === 'race'
          ? '上午'
          : d.pm.kind === 'race'
            ? '下午'
            : '移動';
    return `${idx + 1}. ${a.name}${a.classSeat ? `（${a.classSeat}）` : ''} — ${span}`;
  });
  return [`【公假名單】${meet?.name || '賽會'} ${date}`, ...lines].join('\n');
}
