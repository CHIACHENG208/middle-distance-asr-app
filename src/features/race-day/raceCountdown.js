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
