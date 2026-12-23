import { todayTaipei } from '../../utils/taipeiDate';

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];

export function daysBetween(fromIso, toIso) {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${String(toIso || '').slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86400000);
}

export function weekdayOf(iso) {
  const t = Date.parse(`${String(iso || '').slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? `週${WEEKDAY[new Date(t).getUTCDay()]}` : '';
}

/** 依日期排好的賽程，附上距離今天幾天 */
export function seasonSchedule(competitions = [], todayIso = todayTaipei()) {
  return (Array.isArray(competitions) ? competitions : [])
    .filter((c) => c && c.date)
    .map((c) => ({
      ...c,
      dateIso: String(c.date).slice(0, 10),
      // 多日賽比到一半還是「今天」，比完最後一天才算過去
      daysLeft: c.endDate && todayIso > String(c.date).slice(0, 10) && todayIso <= String(c.endDate).slice(0, 10) ? 0 : daysBetween(todayIso, c.date),
    }))
    .filter((c) => c.daysLeft !== null)
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso));
}

/** 下一場：今天或之後最近的一場 */
export function nextMeetOf(competitions = [], todayIso = todayTaipei()) {
  return seasonSchedule(competitions, todayIso).find((c) => c.daysLeft >= 0) || null;
}

/** 依距離比賽的天數，告訴選手現在該注意什麼（教練口吻，不寫數字處方） */
export function racePhaseOf(daysLeft, priority = 'B') {
  if (daysLeft === null || daysLeft === undefined || daysLeft < 0) return null;
  if (daysLeft === 0) {
    return {
      id: 'race',
      title: '今天比賽',
      tips: [
        '提早到場，先找檢錄處和熱身區',
        '照熱身時間表做，檢錄前把衣服、號碼布再檢查一次',
        '比完記得緩和跑、補水，成績跟教練說',
      ],
    };
  }
  if (daysLeft <= 2) {
    return {
      id: 'eve',
      title: '比賽前兩天',
      tips: [
        '早點睡，睡飽比多練重要',
        '少吃油炸、生冷，多喝水',
        '今晚把裝備包整理好，釘鞋鞋釘先鎖好',
      ],
    };
  }
  if (daysLeft <= (priority === 'A' ? 14 : 7)) {
    return {
      id: 'taper',
      title: '賽前減量期',
      tips: [
        '練習量會變少，但速度課照跑，這是正常的',
        '不要自己加練，留體力給比賽',
        '每天練前狀況照實填，教練會依此調整',
      ],
    };
  }
  if (daysLeft <= 28) {
    return {
      id: 'sharpen',
      title: '賽前準備期',
      tips: [
        '開始練比賽配速和起跑、助跑節奏',
        '找機會穿釘鞋練習',
        '把報名項目和比賽時間確認好',
      ],
    };
  }
  return {
    id: 'build',
    title: '累積期',
    tips: [
      '把每一堂課練完整，比任何一堂練很猛更重要',
      '睡眠和吃飯顧好',
      '小痛就說，不要硬撐',
    ],
  };
}

export const DEFAULT_RACE_GEAR = [
  '釘鞋＋鞋釘扳手',
  '練習鞋',
  '比賽服（隊服）',
  '號碼布＋別針',
  '外套、長褲',
  '水壺',
  '小點心（香蕉、餅乾）',
  '學生證',
  '毛巾、換洗衣物',
];
