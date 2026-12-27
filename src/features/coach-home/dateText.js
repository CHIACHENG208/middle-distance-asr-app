const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];
export const dayOf = (value) => String(value || '').slice(0, 10);
export const md = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const weekdayText = (iso) => WEEKDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()];

const FAR = 300 * 86400000; // 差不多一年以後的才寫年份

/** 1/13–14、12/30–1/2 */
export function rangeText(from, to = from, today = from) {
  const year = Date.parse(from) - Date.parse(today) > FAR ? `${from.slice(0, 4)}/` : '';
  if (!to || to <= from) return `${year}${md(from)}`;
  return `${year}${md(from)}–${from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(8, 10)) : md(to)}`;
}
