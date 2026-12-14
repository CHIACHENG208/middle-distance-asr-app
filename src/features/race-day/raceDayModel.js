export const DEFAULT_CHECKIN_MINS = { track: 25, field: 45, relay: 30, combined: 35 };

export const PLAN_STATUS_OPTIONS = [
  { id: 'planned', label: '已規劃' },
  { id: 'arrived', label: '已集合' },
  { id: 'warming_up', label: '熱身中' },
  { id: 'checked_in', label: '已檢錄' },
  { id: 'finished', label: '已完賽' },
];

export function parseHHMM(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h >= 0 && h <= 23 && min >= 0 && min <= 59 ? h * 60 + min : null;
}

export function formatHHMM(totalMins) {
  if (!Number.isFinite(totalMins)) return '';
  const norm = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  return `${String(Math.floor(norm / 60)).padStart(2, '0')}:${String(norm % 60).padStart(2, '0')}`;
}

export function shiftHHMM(hhmm, deltaMins) {
  const base = parseHHMM(hhmm);
  if (base === null || !Number.isFinite(Number(deltaMins))) return hhmm || '';
  return formatHHMM(base + Number(deltaMins));
}

export function inferEventCategory(eventName = '') {
  const s = String(eventName);
  if (/接力|4x/i.test(s)) return 'relay';
  if (/全能/.test(s)) return 'combined';
  if (/跳高|跳遠|三級跳|撐竿|鉛球|鐵餅|標槍|鏈球/.test(s)) return 'field';
  return 'track';
}

/** 計算起賽與檢錄時間（支援教練預設、單場次覆寫、選手手動微調） */
export function resolveEffectiveTimes(entry, plan, defaultMins = DEFAULT_CHECKIN_MINS) {
  const firstSlot = entry?.timeSlots?.[0]?.time || '';
  const raceTime = plan?.custom_race_time || firstSlot;
  const raceTimeManual = Boolean(plan?.custom_race_time && plan.custom_race_time !== firstSlot);

  const cat = entry?.category || inferEventCategory(entry?.eventName);
  const hasOverride =
    entry?.checkinBeforeMin !== null &&
    entry?.checkinBeforeMin !== undefined &&
    entry?.checkinBeforeMin !== '' &&
    Number.isFinite(Number(entry.checkinBeforeMin));
  const leadMins = hasOverride ? Number(entry.checkinBeforeMin) : (defaultMins?.[cat] ?? 25);

  const autoCheckinTime = raceTime ? shiftHHMM(raceTime, -leadMins) : '';
  const checkinManual = Boolean(plan?.custom_checkin_time);
  const checkinTime = checkinManual ? plan.custom_checkin_time : autoCheckinTime;

  return { raceTime, raceTimeManual, leadMins, autoCheckinTime, checkinTime, checkinManual };
}

/** 教練一鍵「大會延誤順延」：平移指定日期或單場次的所有起賽時間 */
export function shiftMeetEntryTimes(entries = [], { date = null, entryId = null, deltaMins = 15 } = {}) {
  return entries.map((e) => {
    const match = entryId ? e.id === entryId : !date || e.date === date;
    if (!match) return e;
    return {
      ...e,
      delayMins: (Number(e.delayMins) || 0) + Number(deltaMins),
      timeSlots: (e.timeSlots || []).map((s) => ({ ...s, time: shiftHHMM(s.time, deltaMins) })),
    };
  });
}

/** 偵測同一選手同日兩場次間隔 < thresholdMins（預設 90 分）的撞場警告 */
export function detectRaceConflicts(entryPackets = [], thresholdMins = 90) {
  const conflicts = [];
  const byDate = new Map();
  for (const pkt of entryPackets) {
    const d = pkt.entry?.date || 'unknown';
    byDate.set(d, [...(byDate.get(d) || []), pkt]);
  }
  for (const list of byDate.values()) {
    const timed = list
      .map((p) => ({ ...p, mins: parseHHMM(p.times?.raceTime) }))
      .filter((p) => p.mins !== null)
      .sort((a, b) => a.mins - b.mins);
    for (let i = 1; i < timed.length; i++) {
      const gap = timed[i].mins - timed[i - 1].mins;
      if (gap < thresholdMins) {
        conflicts.push({
          date: timed[i].entry.date,
          first: timed[i - 1].entry.eventName,
          second: timed[i].entry.eventName,
          gapMins: gap,
        });
      }
    }
  }
  return conflicts;
}

/** 彈性熱身步驟排序：有時間的照順序，無時間的排後方 */
export function sortWarmupItems(items = []) {
  return [...items].sort((a, b) => {
    const ta = parseHHMM(a.time);
    const tb = parseHHMM(b.time);
    if (ta === null && tb === null) return 0;
    if (ta === null) return 1;
    if (tb === null) return -1;
    return ta - tb;
  });
}

/** 將「慣用熱身範本（以檢錄前幾分記錄）」依本場檢錄時間換算成實際 HH:MM */
export function applyWarmupTemplate(templateItems = [], checkinTime) {
  return templateItems.map((tpl, idx) => ({
    id: `w-${Date.now()}-${idx}`,
    time:
      checkinTime && Number.isFinite(Number(tpl.beforeCheckinMin))
        ? shiftHHMM(checkinTime, -Number(tpl.beforeCheckinMin))
        : '',
    text: tpl.text,
    done: false,
  }));
}

/** 從當日隊服與注意事項自動產出「出門裝備打勾清單」 */
export function buildGearChecklist(assemblies = [], notices = []) {
  const list = [];
  const uniforms = [...new Set(assemblies.map((a) => a.uniform).filter(Boolean))];
  if (uniforms.length > 0) list.push(`隊服：${uniforms.join('／')}`);
  const text = notices.join(' ');
  const keywords = ['比賽服', '長袖隊服', '號碼布', '別針', '學生證', '健保卡', '釘鞋'];
  for (const kw of keywords) {
    if (text.includes(kw)) list.push(kw);
  }
  return list.length > 0 ? list : ['比賽服', '號碼布與別針', '學生證／健保卡'];
}

/** 產生「複製給家長」簡短通知 */
export function formatParentSummary(meet, athlete, packet) {
  if (!meet || !athlete || !packet) return '';
  const parts = [`【${meet.name}】${athlete.name}`];
  for (const a of packet.assemblies || []) {
    parts.push(`集合：${a.dateLabel} ${a.time} ${a.location}${a.uniform ? `（穿${a.uniform}）` : ''}`);
  }
  for (const { entry, times } of packet.entries || []) {
    parts.push(`比賽：${entry.date} ${entry.eventName}(${entry.round}) 起賽 ${times.raceTime}（檢錄 ${times.checkinTime}）`);
  }
  const gear = buildGearChecklist(packet.assemblies || [], packet.notices || []);
  parts.push(`必帶：${gear.join('、')}`);
  return parts.join('\n');
}

/** 教練一鍵複製「當日公假名單」（含正常上課人數） */
export function formatOfficialLeaveList(meet, date, rosterRows = []) {
  const competing = rosterRows.filter((r) =>
    (r.entries || []).some((e) => !date || e.entry.date === date)
  );
  const idleCount = rosterRows.length - competing.length;
  const names = competing.map(
    (r) => `${r.athlete.classSeat ? `${r.athlete.classSeat} ` : ''}${r.athlete.name}`
  );
  return [
    `【${meet.name} ${date || '全賽期'} 出賽公假名單】`,
    `公假人數：${competing.length} 人（其餘 ${idleCount} 人無賽程，正常上課）`,
    names.join('、') || '（無）',
  ].join('\n');
}
