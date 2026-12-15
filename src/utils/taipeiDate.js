const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Taipei',
  weekday: 'short',
});

const WEEKDAY_MAP = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

export function todayTaipei(now = new Date()) {
  return dateFormatter.format(now);
}

export function getTaipeiDayKey(now = new Date()) {
  return WEEKDAY_MAP[weekdayFormatter.format(now)] || 'mon';
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * 日期字串（YYYY-MM-DD）加減天數。以 UTC 做純日曆運算，不受瀏覽器時區影響。
 * 格式不正確時原樣回傳。
 */
export function addDaysToDateKey(dateKey, days) {
  const m = DATE_KEY_RE.exec(String(dateKey || ''));
  if (!m) return dateKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
  return d.toISOString().slice(0, 10);
}
