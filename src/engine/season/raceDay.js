/** 比賽日：從檢錄時間倒推熱身，加上比賽中的提示 */

export const DEFAULT_RACE_DAY_CUES = {
  sprint: [
    '起跑前 30m 保持低頭推蹬加速，勿急著抬頭挺身。',
    '中段極速放鬆肩膀與下巴，維持高步頻前側擺腿。',
    '壓線前維持核心穩定直衝過終點後 5 公尺，不提前減速。',
  ],
  jumps: [
    '前 6 步穩定推蹬建立節奏，通過第 14 步 MARK 後不刻意跨大步。',
    '倒數第 2 步微降重心、最後一步積極扒地快速起跳，眼睛看向前上方。',
    '若遇逆風／順風超過 1.5 m/s，依教練指示微調起跑標記 ±15–25 cm，不低頭看起跳板。',
  ],
  distance: [
    '起跑前 200m 按預定目標秒數卡位，切勿被領跑集團帶爆前段配速。',
    '中段緊貼前車擋風、維持輕鬆擺臂與穩定步頻，過彎不外繞多跑第 2 道。',
    '最後 300m 提前啟動擺臂加速，進入直道全力衝刺到底。',
  ],
};

function formatMinutesToClock(totalMins) {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * 模組 6：選手端「比賽日模式」檢錄倒推個人化熱身時間軸
 */
export function computeRaceDayTimeline({
  raceTime = '14:30',
  callRoomLeadMin = 20,
  groupId = 'sprint',
  eventName = '100m',
  customCues = null,
  hasTechMarks = false,
} = {}) {
  const match = String(raceTime || '14:30').match(/^(\d{1,2}):(\d{2})$/);
  const hh = match ? Math.min(23, Math.max(0, Number(match[1]))) : 14;
  const mm = match ? Math.min(59, Math.max(0, Number(match[2]))) : 30;
  const gunMinutes = hh * 60 + mm;
  const callLead = Math.min(60, Math.max(10, Number(callRoomLeadMin) || 20));

  const resolvedGroup =
    groupId === 'jumps' || /跳/.test(eventName)
      ? 'jumps'
      : groupId === 'sprint' || /^(60|100|200|400|100mH|110mH|400mH)/i.test(eventName) || /欄|接力/.test(eventName)
        ? 'sprint'
        : 'distance';

  const specStageDetail =
    resolvedGroup === 'jumps'
      ? `換穿跳部釘鞋 ＋ ${hasTechMarks ? '對照手機專屬場邊標記拉尺丈量步點' : '拉皮尺確認全助跑步點'} ＋ 短助跑起跳 1–2 次`
      : resolvedGroup === 'sprint'
        ? '換穿短跑釘鞋 ＋ 漸速跑 40–60m × 2–3 趟 ＋ 起跑器／過欄前 2 欄反應確認'
        : '換穿比賽鞋 ＋ 目標比賽配速漸速跑 80–100m × 2–3 趟（跑開就好，不要跑到痠）';

  const nodes = [
    {
      id: 'wakeup',
      offsetMin: -(callLead + 50),
      clock: formatMinutesToClock(gunMinutes - (callLead + 50)),
      tag: `T-${callLead + 50}m`,
      title: '進場、滾筒和動態伸展',
      detail: '確認號碼布四角別妥、釘鞋釘長合規、補充小口電解質水並活動髖踝關節。',
      critical: false,
    },
    {
      id: 'jog_drills',
      offsetMin: -(callLead + 30),
      clock: formatMinutesToClock(gunMinutes - (callLead + 30)),
      tag: `T-${callLead + 30}m`,
      title: '慢跑熱身 10 分鐘 ＋ 田徑馬克操',
      detail: '慢跑至身體微出汗後執行 A-Skip、B-Skip、高抬腿與動態擺腿，把身體熱起來。',
      critical: false,
    },
    {
      id: 'spikes_strides',
      offsetMin: -(callLead + 15),
      clock: formatMinutesToClock(gunMinutes - (callLead + 15)),
      tag: `T-${callLead + 15}m`,
      title: '換釘鞋與專項速度／步點確認',
      detail: specStageDetail,
      critical: false,
    },
    {
      id: 'call_room',
      offsetMin: -callLead,
      clock: formatMinutesToClock(gunMinutes - callLead),
      tag: `T-${callLead}m 檢錄`,
      title: '準時抵達檢錄處報到（Call Room）',
      detail: '攜帶選手證／號碼布報到，檢錄等待時務必穿上外套長褲保溫，原地小跳維持體溫。',
      critical: true,
    },
    {
      id: 'track_entry',
      offsetMin: -5,
      clock: formatMinutesToClock(gunMinutes - 5),
      tag: 'T-5m',
      title: '最後準備，深呼吸',
      detail: '脫除外衣、踩穩起跑器或確認助跑起點標記，默念下方 3 條賽中技術提示。',
      critical: false,
    },
    {
      id: 'gun_start',
      offsetMin: 0,
      clock: formatMinutesToClock(gunMinutes),
      tag: 'T-0 起賽',
      title: `${eventName || '專項'} 正式起賽／第一跳`,
      detail: '照平常練的做，專心跑、專心跳！',
      critical: true,
    },
  ];

  const cues =
    Array.isArray(customCues) && customCues.filter(Boolean).length > 0
      ? customCues.filter(Boolean).slice(0, 3)
      : DEFAULT_RACE_DAY_CUES[resolvedGroup] || DEFAULT_RACE_DAY_CUES.distance;

  return {
    raceTime: formatMinutesToClock(gunMinutes),
    callRoomLeadMin: callLead,
    callRoomClock: formatMinutesToClock(gunMinutes - callLead),
    resolvedGroup,
    eventName: eventName || '專項',
    nodes,
    coachCues: cues,
  };
}
