/**
 * 比賽 → 行事曆，單向同步。只帶名稱、日期、地點，不帶任何選手資料（行事曆設定沒登入也讀得到）。
 */
const UNNAMED = /^新賽會/;
const MAJOR = /全中運|全國|市中運|全中錦|錦標賽/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** @returns {Array|null} 新的行事曆清單；不用改就回傳 null */
export function syncCompetitions(list = [], meet) {
  // 剛建立還沒取名、草稿、封存的不進行事曆，免得全隊看到「今天有比賽」
  if (!meet?.name?.trim() || UNNAMED.test(meet.name) || !ISO.test(meet.start_date || '') || (meet.status || 'published') !== 'published') return null;
  const comps = Array.isArray(list) ? list : [];
  let at = comps.findIndex((c) => c.raceMeetId === meet.id);
  // 教練原本就在行事曆填過同一場：接手那一筆，不要多一筆
  if (at < 0) at = comps.findIndex((c) => !c.raceMeetId && c.date === meet.start_date && (c.name.includes(meet.name) || meet.name.includes(c.name)));
  const old = at >= 0 ? comps[at] : null;
  const next = {
    ...(old || { id: `comp-${meet.id}`, priority: MAJOR.test(meet.name) ? 'A' : 'B', location: '' }),
    raceMeetId: meet.id, name: meet.name.trim(), date: meet.start_date, endDate: ISO.test(meet.end_date || '') && meet.end_date > meet.start_date ? meet.end_date : meet.start_date,
  };
  if (old && ['raceMeetId', 'name', 'date', 'endDate'].every((k) => old[k] === next[k])) return null;
  return (old ? comps.map((c, i) => (i === at ? next : c)) : [...comps, next]).sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/** 刪掉比賽時，只拿掉當初自動加進去的那一筆；教練自己填的留著 */
export function unlinkCompetition(list = [], meetId) {
  const next = list.filter((c) => c.id !== `comp-${meetId}`).map((c) => (c.raceMeetId === meetId ? { ...c, raceMeetId: undefined } : c));
  return next.length === list.length && !list.some((c) => c.raceMeetId === meetId) ? null : next;
}
