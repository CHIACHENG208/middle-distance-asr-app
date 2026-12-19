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

/**
 * 取得指定日期字串（YYYY-MM-DD）所屬週一日期字串（ISO 週一為一週起點）。
 */
export function getMondayDateKey(dateKey = todayTaipei()) {
  const clean = String(dateKey || '').slice(0, 10);
  const m = DATE_KEY_RE.exec(clean);
  if (!m) return clean;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dow = d.getUTCDay(); // 0=Sun, 1=Mon..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateKey(clean, diff);
}

const dateTimeFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function toValidDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * 資料庫時間戳（UTC）轉成台北時間文字：YYYY-MM-DD HH:mm:ss
 * withSeconds=false 時為 YYYY-MM-DD HH:mm；shortDate=true 時省略年份（MM-DD HH:mm）。
 * 無效值回傳 fallback。
 */
export function formatTaipeiDateTime(value, { withSeconds = true, shortDate = false, fallback = '-' } = {}) {
  const d = toValidDate(value);
  if (!d) return fallback;
  // sv-SE 輸出 "2026-12-15 08:05:09"
  const full = dateTimeFormatter.format(d).replace('T', ' ');
  const [datePart, timePart = ''] = full.split(' ');
  const time = withSeconds ? timePart : timePart.slice(0, 5);
  const date = shortDate ? datePart.slice(5) : datePart;
  return `${date} ${time}`.trim();
}

/**
 * 時間戳轉成台北日期（YYYY-MM-DD）。已經是純日期字串的值原樣回傳，避免被時區位移。
 */
export function toTaipeiDateKey(value, fallback = '') {
  if (typeof value === 'string' && DATE_KEY_RE.test(value)) return value;
  const d = toValidDate(value);
  return d ? dateFormatter.format(d) : fallback;
}
