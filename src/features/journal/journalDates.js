// 日期的小工具。回報頁一開始就會載入，所以和日誌的計算分開放
export const BACKFILL_DAYS = 60; // 資料庫只收 60 天內的回報
export const DOW = ['一', '二', '三', '四', '五', '六', '日'];
export const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
export const dowIndex = (d) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
