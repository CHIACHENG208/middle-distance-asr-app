/**
 * v6.0 選手個人多項目比賽日時間軸與空窗／兼項運動科學引擎
 * 科學依據：
 * - McGowan et al. (2015), Warm-Up Strategies for Sport and Exercise, Sports Medicine:
 *   主動熱身結束至起賽空窗超過 15–20 分鐘會導致肌肉溫度下降與爆發力流失；
 *   大型賽會檢錄提前 45–90+ 分鐘時，須配置被動保溫與上場前 5 分鐘神經再喚醒（Re-warm-up）。
 */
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
export function buildPersonalDayTimeline(dayEntries = []) {
  const sorted = [...(dayEntries || [])].sort((a, b) => {
    const ma = parseHHMM(a.raceTime) ?? 9999;
    const mb = parseHHMM(b.raceTime) ?? 9999;
    return ma - mb;
  });

  const nodes = [];
  const conflicts = [];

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
          title: `${item.eventName}（${item.round}）主熱身開始`,
          detail: '慢跑 10 分 → 動態關節與馬克操 → 穿釘鞋 2–3 趟漸速／試助跑',
        });
      }
    } else if (prevRaceMin !== null && checkinMin !== null) {
      const gapToNextCheckin = checkinMin - prevRaceMin;
      const raceToRaceGap = raceMin !== null ? raceMin - prevRaceMin : gapToNextCheckin;

      if (gapToNextCheckin < 20 || raceToRaceGap < 60) {
        conflicts.push({
          firstId: prev.id,
          secondId: item.id,
          firstLabel: `${prev.eventName}（${prev.round}）`,
          secondLabel: `${item.eventName}（${item.round}）`,
          gapMins: raceToRaceGap,
          overlapCheckin: gapToNextCheckin < 0,
        });
      }

      if (gapToNextCheckin >= 120) {
        nodes.push({
          id: `rec-${item.id}`,
          entryId: item.id,
          type: 'recovery',
          time: formatHHMM(prevRaceMin + 15),
          minutes: prevRaceMin + 15,
          title: '賽間完整緩和、補水補醣與陰涼處休息',
          detail: `距離下一項檢錄超過 2 小時，先換乾衣保暖，於 ${formatHHMM(checkinMin - 30)} 重新啟動熱身`,
        });
        nodes.push({
          id: `wu-${item.id}`,
          entryId: item.id,
          type: 'warmup',
          time: formatHHMM(checkinMin - 30),
          minutes: checkinMin - 30,
          title: `${item.eventName}（${item.round}）二次熱身`,
          detail: '慢跑 6–8 分 ＋ 動態喚醒 ＋ 2 趟專項節奏漸速',
        });
      } else if (gapToNextCheckin >= 20) {
        nodes.push({
          id: `rewu-${item.id}`,
          entryId: item.id,
          type: 'rewarmup',
          time: formatHHMM(Math.max(prevRaceMin + 10, checkinMin - 15)),
          minutes: Math.max(prevRaceMin + 10, checkinMin - 15),
          title: `${item.eventName}（${item.round}）上場前 5 分鐘熱身維持`,
          detail: '兩項間隔較近，勿重頭做長熱身以免消耗體力；補充水分與小口碳水，做輕快動態與 2 次短加速即可',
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
          ? `提前 ${item.leadMins} 分檢錄（空窗 >20 分肌肉易降溫）：檢錄等待請穿外套長褲保溫，上場前 5 分鐘做原地高抬腿／小跳喚醒`
          : `提前 ${item.leadMins} 分檢錄 · 確認號碼布、釘鞋與道次`,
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
