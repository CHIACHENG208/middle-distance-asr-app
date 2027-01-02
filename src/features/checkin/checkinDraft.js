/**
 * 練後回報填到一半：換頁、重新整理再回來還在。送出後清掉。
 * 放 sessionStorage：關掉分頁或登出就沒了，身體狀況不會留在共用的裝置上。
 */
const keyOf = (athleteId, date) => `mdjh_checkin_draft_v1_${athleteId}_${date}`;

export function readCheckinDraft(athleteId, date) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(keyOf(athleteId, date)) || 'null');
    return saved && typeof saved === 'object' && saved.date === date ? saved : null;
  } catch {
    return null;
  }
}

/** draft 給 null 就是清掉 */
export function writeCheckinDraft(athleteId, date, draft) {
  try {
    if (draft) window.sessionStorage.setItem(keyOf(athleteId, date), JSON.stringify(draft));
    else window.sessionStorage.removeItem(keyOf(athleteId, date));
  } catch { /* 存不了就只在這一頁有效 */ }
}
