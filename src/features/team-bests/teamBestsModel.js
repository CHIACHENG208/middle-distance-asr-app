import { inferEventCategory } from '../race-day/raceDayModel';
import {
  groupRelayEntries,
  isRelayEvent,
  resolveRelayMembers,
} from '../results/relayUtils';

const EVENT_ORDER = [
  '100m', '200m', '400m', '800m', '1500m', '3000m',
  '100mH', '110mH', '400mH', '2000m障礙',
  '4x100m接力', '4x400m接力', '4x100m混合接力', '4x400m混合接力',
  '跳高', '跳遠', '三級跳遠', '撐竿跳高',
  '鉛球', '鐵餅', '標槍', '鏈球', '全能運動',
];

/** 越大越好的項目（田賽、全能）；其餘是時間，越小越好 */
export function higherIsBetter(event) {
  const cat = inferEventCategory(event);
  return cat === 'field' || cat === 'combined';
}

/**
 * 把成績字串換成可比較的數字。
 * 時間：11.38、23.65s、1:15.42、2'09"57、11:19.04；距離：4.19m、185cm；全能：1863 分。
 */
export function markValue(event, raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(/[’']/g, ':').replace(/["”]/g, '.').replace(/\s+/g, '');
  if (!s) return null;
  if (higherIsBetter(event)) {
    const cm = s.match(/^(\d+(?:\.\d+)?)cm$/i);
    if (cm) return Number(cm[1]) / 100;
    const n = Number(s.replace(/公尺|m$|分$|分數|pts?$/gi, ''));
    if (!Number.isFinite(n) || n <= 0) return null;
    // 跳部寫成公分（160）就換成公尺（1.60）
    return /跳/.test(String(event || '')) && n >= 20 ? n / 100 : n;
  }
  s = s.replace(/秒$|s$/i, '').replace(/分/g, ':');
  const parts = s.split(':');
  if (parts.length > 3 || parts.some((p) => p === '' || !/^\d+(\.\d+)?$/.test(p))) return null;
  const total = parts.reduce((acc, p) => acc * 60 + Number(p), 0);
  return total > 0 ? total : null;
}

/** 顯示用：統一格式 */
export function displayMark(event, raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const val = markValue(event, s);
  if (val === null) return s;
  const cat = inferEventCategory(event);
  if (cat === 'combined') return `${Math.round(val)} 分`;
  if (cat === 'field') return `${val.toFixed(2)}m`;
  return s.replace(/秒$|s$/i, '').trim();
}

export function maskName(rawName) {
  const chars = Array.from(String(rawName || '').trim());
  if (chars.length >= 3) return `${chars[0]}○${chars[chars.length - 1]}`;
  if (chars.length === 2) return `${chars[0]}○`;
  return '選手';
}

export function sexLabel(sex) {
  if (sex === 'male') return '男';
  if (sex === 'female') return '女';
  return '';
}

/** 將本機 athletes 陣列轉為與 get_team_bests() 相同結構（v6.0 登入後隊內採實名顯示） */
export function rowsFromAthletes(athletes = [], myAthleteId = '') {
  const out = [];
  for (const a of Array.isArray(athletes) ? athletes : []) {
    if (!a || a.deletedAt || (a.accountStatus && a.accountStatus !== 'active')) continue;
    const pbs = Array.isArray(a.personalBests) ? a.personalBests : [];
    const realName = String(a.name || '').trim() || '選手';
    for (const pb of pbs) {
      if (!pb?.event || !pb?.mark) continue;
      const evt = String(pb.event).trim();
      const relayMembers = isRelayEvent(evt)
        ? resolveRelayMembers({
            relayMembers: pb.relayMembers,
            members: pb.members,
            notes: pb.notes,
            fallbackName: realName,
          })
        : [];
      out.push({
        athleteKey: String(a.id),
        maskedName: realName,
        relayMembers,
        groupId: a.groupId || '',
        sex: a.sex || '',
        grade: a.grade || '',
        event: evt,
        mark: String(pb.mark).trim(),
        markDate: pb.date || '',
        isMe: Boolean(myAthleteId) && String(a.id) === String(myAthleteId),
      });
    }
  }
  return out;
}

/**
 * 將官方賽事紀錄（特別是含「接力隊員：棒1、棒2、棒3、棒4」的接力成績）轉成排行榜列，
 * 讓選手端與教練端即使僅在 competition_results 留有四棒名單，也能完整顯示接力 4 人。
 */
export function rowsFromCompetitionResults(results = [], athletes = [], myAthleteId = '') {
  const athMap = new Map((Array.isArray(athletes) ? athletes : []).map((a) => [String(a.id), a]));
  const myAth = athMap.get(String(myAthleteId || ''));
  const myName = String(myAth?.name || '').trim();
  const out = [];

  for (const r of Array.isArray(results) ? results : []) {
    if (!r || r.deleted_at || r.deletedAt) continue;
    const evt = String(r.event || '').trim();
    const mark = String(r.mark_raw || r.markRaw || '').trim();
    if (!evt || !mark || !isRelayEvent(evt)) continue;
    const ath = athMap.get(String(r.athlete_id || r.athleteId || ''));
    const relayMembers = resolveRelayMembers({
      relayMembers: r.relayMembers,
      notes: r.notes,
      fallbackName: ath?.name || '',
    });
    if (relayMembers.length === 0) continue;
    const isMe =
      (Boolean(myAthleteId) && String(r.athlete_id || r.athleteId) === String(myAthleteId)) ||
      (Boolean(myName) && relayMembers.includes(myName));

    out.push({
      athleteKey: `relay-${r.id || `${evt}-${mark}-${relayMembers.join('-')}`}`,
      maskedName: relayMembers.join('・'),
      relayMembers,
      groupId: ath?.groupId || 'sprint',
      sex: ath?.sex || '',
      grade: ath?.grade || '',
      event: evt,
      mark,
      markDate: String(r.meet_date || r.meetDate || '').slice(0, 10),
      meetName: r.meet_name || r.meetName || '',
      isMe,
    });
  }
  return out;
}

/**
 * 依項目建立排行榜陣列：
 * - 個人項目：每位選手同項目只留最佳一次
 * - 接力項目：將同場接力 4 棒合併成 1 組顯示 4 位隊員，不再拆成 4 列或只顯示 1 人
 * - 徑賽越快越前、田賽/全能越大越前；同成績並列同名次（1, 1, 3）
 */
export function buildLeaderboards(rows = [], { sex = 'all', groupId = 'all', myAthleteName = '' } = {}) {
  const byEvent = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r?.event || !r?.mark) continue;
    if (sex !== 'all' && r.sex && r.sex !== sex) continue;
    if (groupId !== 'all' && r.groupId && r.groupId !== groupId) continue;
    const val = markValue(r.event, r.mark);
    if (val === null) continue;

    const evt = String(r.event).trim();
    const higher = higherIsBetter(evt);
    const relay = isRelayEvent(evt);
    const members = relay
      ? resolveRelayMembers({
          relayMembers: r.relayMembers,
          members: r.members,
          notes: r.notes,
          fallbackName: r.maskedName,
        })
      : [];
    const entry = {
      ...r,
      event: evt,
      isRelay: relay,
      relayMembers: members,
      isMe: Boolean(r.isMe) || (Boolean(myAthleteName) && members.includes(myAthleteName)),
      value: val,
      display: displayMark(evt, r.mark),
    };

    if (relay) {
      if (!byEvent.has(evt)) byEvent.set(evt, []);
      byEvent.get(evt).push(entry);
    } else {
      if (!byEvent.has(evt)) byEvent.set(evt, new Map());
      const perAth = byEvent.get(evt);
      const key = r.athleteKey || r.maskedName;
      const prev = perAth.get(key);
      if (!prev || (higher ? val > prev.value : val < prev.value)) {
        perAth.set(key, entry);
      }
    }
  }

  const rankIndex = (evt) => {
    const idx = EVENT_ORDER.indexOf(evt);
    return idx === -1 ? 999 : idx;
  };

  return [...byEvent.entries()]
    .sort(([a], [b]) => rankIndex(a) - rankIndex(b) || a.localeCompare(b, 'zh-Hant'))
    .map(([event, bucket]) => {
      const higher = higherIsBetter(event);
      const relay = isRelayEvent(event);
      const rawEntries = relay
        ? groupRelayEntries(bucket, {
            getValue: (x) => x.value,
            getSex: (x) => x.sex,
            getDate: (x) => x.markDate,
            getMembers: (x) => x.relayMembers || [],
            getName: (x) => x.maskedName,
            getIsMe: (x) => x.isMe,
          }).map((x) => ({
            ...x,
            maskedName: x.relayMembers.join('・') || x.maskedName,
          }))
        : [...bucket.values()];

      const sorted = rawEntries.sort((a, b) =>
        higher ? b.value - a.value : a.value - b.value
      );
      let prevVal = null;
      let prevRank = 0;
      const entries = sorted.map((item, idx) => {
        const same = prevVal !== null && Math.abs(item.value - prevVal) < 1e-6;
        const rank = same ? prevRank : idx + 1;
        prevVal = item.value;
        prevRank = rank;
        return { ...item, rank };
      });
      return { event, higher, isRelay: relay, entries, leader: entries[0] || null };
    });
}

/** 最近創下自己最佳的隊友，同組的排前面。看得到跟自己差不多的人在進步，比只看第一名有用 */
export function recentBests(boards = [], { today, groupId = '', days = 45, limit = 5 } = {}) {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
  return boards
    .filter((b) => !b.isRelay)
    .flatMap((b) => b.entries)
    .map((e) => ({ ...e, markDate: String(e.markDate || '').slice(0, 10) }))
    .filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.markDate) && e.markDate >= from && e.markDate <= today)
    .sort((a, b) => (b.groupId === groupId) - (a.groupId === groupId) || b.markDate.localeCompare(a.markDate) || a.rank - b.rank)
    .filter((e, i, all) => all.findIndex((x) => x.athleteKey === e.athleteKey) === i) // 一個人只列一次
    .slice(0, limit);
}
