/**
 * 選手比賽當天的時間順序：熱身、檢錄、比賽，兩項之間怎麼休息。
 * 依據：McGowan 等 2015（Sports Medicine）熱身回顧——熱身完到上場隔超過 15–20 分鐘，肌肉溫度會下降，
 * 所以檢錄提早很多時，等待要保溫，上場前再短短動一下。
 */
import { eventMinutes, findClashes } from './clashModel';
import {
  formatHHMM,
  inferEventCategory,
  parseHHMM,
  resolveEffectiveTimes,
  shiftHHMM,
} from './raceDayModel';

export const MAJOR_MEET_CHECKIN_MINS = {
  track: 45,
  relay: 45,
  field: 60,
  combined: 60,
};

export const CHECKIN_PRESET_MINS = [20, 30, 45, 60, 75, 90, 120];

export const ENTRY_STATUS_FLOW = [
  { id: 'standby', label: '待命' },
  { id: 'warmup', label: '熱身中' },
  { id: 'checked_in', label: '已檢錄' },
  { id: 'finished', label: '已完賽' },
];

export function defaultLeadMinsForEvent(eventName = '') {
  const cat = inferEventCategory(eventName);
  return MAJOR_MEET_CHECKIN_MINS[cat] ?? 45;
}

/** 將教練發布場次與選手自建預排場次合併為統一格式 */
export function mergePersonalRaceEntries({
  officialMeet = null,
  officialPlans = [],
  selfEntries = [],
  athleteId = '',
  fallbackDate = '',
}) {
  const out = [];
  const planMap = new Map((officialPlans || []).map((p) => [p.entry_id, p]));

  if (officialMeet && athleteId) {
    for (const entry of officialMeet.entries || []) {
      if (!(entry.athleteIds || []).includes(athleteId)) continue;
      const plan = planMap.get(entry.id) || null;
      const times = resolveEffectiveTimes(
        entry,
        plan,
        officialMeet.default_checkin_mins || MAJOR_MEET_CHECKIN_MINS
      );
      const matchingSelfOverride = (selfEntries || []).find((s) => s.officialEntryId === entry.id);
      const leadMins =
        matchingSelfOverride?.leadMins !== undefined
          ? Number(matchingSelfOverride.leadMins)
          : times.leadMins;
      const raceTime = matchingSelfOverride?.raceTime || times.raceTime || '';
      const checkinTime =
        matchingSelfOverride?.customCheckinTime ||
        (matchingSelfOverride?.leadMins !== undefined && raceTime
          ? shiftHHMM(raceTime, -leadMins)
          : times.checkinTime);

      out.push({
        id: `off-${entry.id}`,
        officialEntryId: entry.id,
        source: 'official',
        date: entry.date || officialMeet.start_date || fallbackDate,
        eventName: entry.eventName || '參賽項目',
        round: entry.round || '決賽',
        laneOrHeat: matchingSelfOverride?.laneOrHeat || entry.note || '',
        raceTime,
        leadMins,
        checkinTime,
        status: matchingSelfOverride?.status || 'standby',
        resultMark: matchingSelfOverride?.resultMark || '',
      });
    }
  }

  for (const s of selfEntries || []) {
    if (!s || s.officialEntryId) continue;
    const leadMins = Number.isFinite(Number(s.leadMins))
      ? Number(s.leadMins)
      : defaultLeadMinsForEvent(s.eventName);
    const raceTime = String(s.raceTime || '').trim();
    const checkinTime = s.customCheckinTime
      ? String(s.customCheckinTime).trim()
      : raceTime
        ? shiftHHMM(raceTime, -leadMins)
        : '';
    out.push({
      id: s.id,
      source: 'self',
      date: s.date || officialMeet?.start_date || fallbackDate,
      eventName: String(s.eventName || '100m').trim(),
      round: String(s.round || '預賽').trim(),
      laneOrHeat: String(s.laneOrHeat || '').trim(),
      raceTime,
      leadMins,
      checkinTime,
      status: s.status || 'standby',
      resultMark: s.resultMark || '',
    });
  }

  return out.sort((a, b) =>
    `${a.date || ''} ${a.raceTime || '99:99'}`.localeCompare(
      `${b.date || ''} ${b.raceTime || '99:99'}`
    )
  );
}

/**
 * 針對單日的多個出賽項目，生成運動科學完整時間軸與兼項衝突／空窗保溫提示
 */
export function buildPersonalDayTimeline(dayEntries = [], minutes = {}) {
  const sorted = [...(dayEntries || [])].sort((a, b) => {
    const ma = parseHHMM(a.raceTime) ?? 9999;
    const mb = parseHHMM(b.raceTime) ?? 9999;
    return ma - mb;
  });

  const nodes = [];
  const conflicts = [];
  // 前一項還沒比完就要檢錄或起跑（田賽一項要比很久）
  const clashes = findClashes(sorted.map((x) => ({ id: x.id, name: x.eventName, raceTime: x.raceTime, checkinTime: x.checkinTime })), minutes);

  sorted.forEach((item, idx) => {
    const raceMin = parseHHMM(item.raceTime);
    const checkinMin = parseHHMM(item.checkinTime);
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const prevRaceMin = prev ? parseHHMM(prev.raceTime) : null;

    if (idx === 0) {
      // 第一項：完整主熱身（檢錄前 40 分鐘啟動）
      if (checkinMin !== null) {
        nodes.push({
          id: `wu-${item.id}`,
          entryId: item.id,
          type: 'warmup',
          time: formatHHMM(checkinMin - 40),
          minutes: checkinMin - 40,
          title: `${item.eventName}（${item.round}）開始熱身`,
          detail: '慢跑 10 分、動態伸展和馬克操，再穿釘鞋跑 2–3 趟漸速',
        });
      }
    } else if (prevRaceMin !== null && checkinMin !== null) {
      // 田賽算到比完，休息和再熱身才不會排在還在比的時候
      const prevEnd = inferEventCategory(prev.eventName) === 'field' ? prevRaceMin + eventMinutes(prev.eventName, minutes) : prevRaceMin;
      const gapToNextCheckin = checkinMin - prevEnd;
      const raceToRaceGap = raceMin !== null ? raceMin - prevEnd : gapToNextCheckin;

      if (gapToNextCheckin < 20 || raceToRaceGap < 60) {
        conflicts.push({
          firstId: prev.id,
          secondId: item.id,
          firstLabel: `${prev.eventName}（${prev.round}）`,
          secondLabel: `${item.eventName}（${item.round}）`,
          gapMins: raceMin !== null ? raceMin - prevRaceMin : raceToRaceGap,
          clash: clashes.find((c) => c.first.id === prev.id && c.second.id === item.id) || null,
          overlapCheckin: gapToNextCheckin < 0,
        });
      }

      if (gapToNextCheckin >= 120) {
        nodes.push({
          id: `rec-${item.id}`,
          entryId: item.id,
          type: 'recovery',
          time: formatHHMM(prevEnd + 15),
          minutes: prevEnd + 15,
          title: '休息、補水',
          detail: `換乾的衣服，吃一點東西，找陰涼的地方坐。${formatHHMM(checkinMin - 30)} 再開始熱身`,
        });
        nodes.push({
          id: `wu-${item.id}`,
          entryId: item.id,
          type: 'warmup',
          time: formatHHMM(checkinMin - 30),
          minutes: checkinMin - 30,
          title: `${item.eventName}（${item.round}）再熱身一次`,
          detail: '慢跑 6–8 分、動態伸展、2 趟漸速',
        });
      } else if (gapToNextCheckin >= 20) {
        nodes.push({
          id: `rewu-${item.id}`,
          entryId: item.id,
          type: 'rewarmup',
          time: formatHHMM(Math.max(prevEnd + 10, checkinMin - 15)),
          minutes: Math.max(prevEnd + 10, checkinMin - 15),
          title: `${item.eventName}（${item.round}）保持熱度`,
          detail: '兩項很近，不用重新熱身。喝水、吃一小口，做點動態伸展和 2 次短加速',
        });
      }
    }

    if (checkinMin !== null) {
      const longTransition = Number(item.leadMins) >= 40;
      nodes.push({
        id: `chk-${item.id}`,
        entryId: item.id,
        type: 'checkin',
        time: item.checkinTime,
        minutes: checkinMin,
        title: `檢錄報到 · ${item.eventName}（${item.round}）`,
        detail: longTransition
          ? `號碼布、釘鞋、道次再看一次。等待時穿外套長褲保溫，上場前 5 分鐘原地高抬腿、小跳`
          : '號碼布、釘鞋、道次再看一次',
        status: item.status,
      });
    }

    nodes.push({
      id: `race-${item.id}`,
      entryId: item.id,
      type: 'race',
      time: item.raceTime || '--:--',
      minutes: raceMin ?? 9999,
      title: `起賽 · ${item.eventName}（${item.round}）`,
      detail: [item.laneOrHeat, item.resultMark ? `完賽成績：${item.resultMark}` : ''].filter(Boolean).join(' · '),
      entry: item,
      status: item.status,
    });
  });

  nodes.sort((a, b) => a.minutes - b.minutes);
  return { nodes, conflicts };
}

/** 計算比賽當天距離下一個未完賽關鍵節點（檢錄或起賽）的即時秒數倒數 */
export function computeLiveRaceTicker(nodes = [], nowSecOfDay = 0) {
  for (const n of nodes) {
    if (n.type !== 'checkin' && n.type !== 'race') continue;
    if (n.status === 'finished') continue;
    if (n.type === 'checkin' && n.status === 'checked_in') continue;
    if (!Number.isFinite(n.minutes) || n.minutes >= 9000) continue;
    const targetSec = n.minutes * 60;
    const diffSec = targetSec - nowSecOfDay;
    if (diffSec >= -300) {
      const clamped = Math.max(0, diffSec);
      const hh = String(Math.floor(clamped / 3600)).padStart(2, '0');
      const mm = String(Math.floor((clamped % 3600) / 60)).padStart(2, '0');
      const ss = String(clamped % 60).padStart(2, '0');
      return {
        node: n,
        diffSec: clamped,
        clockText: `${hh}:${mm}:${ss}`,
        imminent: clamped <= 900, // 15 分鐘內緊急高亮
      };
    }
  }
  return null;
}
