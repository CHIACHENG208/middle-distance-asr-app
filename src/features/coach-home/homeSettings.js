// 教練首頁要顯示哪些組別、哪些區塊（純函式）。存在 coach_ui_layout.home，換電腦也一樣

/** wide：手機放不下，只有電腦和平板才顯示 */
export const HOME_BLOCKS = [
  { id: 'season', label: '整季進度', wide: true },
  { id: 'week', label: '這週的課', wide: true },
  { id: 'calendar', label: '行事曆', wide: true },
  { id: 'attention', label: '要留意的人' },
  { id: 'feedback', label: '選手回饋', coachOnly: true },
  { id: 'todo', label: '待辦', coachOnly: true },
  { id: 'races', label: '接下來的比賽' },
];
const BLOCK_IDS = new Set(HOME_BLOCKS.map((b) => b.id));
const texts = (list) => [...new Set((Array.isArray(list) ? list : []).map((x) => String(x || '').trim()).filter(Boolean))];

/** hiddenGroups 為 null：還沒設定過，照預設（投擲先不放） */
export function normalizeHomeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    hiddenGroups: Array.isArray(src.hiddenGroups) ? texts(src.hiddenGroups) : null,
    hiddenBlocks: texts(src.hiddenBlocks).filter((id) => BLOCK_IDS.has(id)),
  };
}

/** 投擲是教練自己加的組別，代號不固定，用名稱認 */
export const isThrowsGroup = (g) => /投擲/.test(`${g?.name || ''}${g?.short_name || ''}`);
export const groupIdOf = (athlete) => athlete?.groupId || 'distance';

/** 首頁不顯示的組別代號。全部都關掉時當作沒關，首頁才不會是空的 */
export function hiddenGroupIds(settings, groups = []) {
  const { hiddenGroups } = normalizeHomeSettings(settings);
  const known = new Set(groups.map((g) => g.id));
  const hidden = (hiddenGroups || groups.filter(isThrowsGroup).map((g) => g.id)).filter((id) => known.has(id));
  return new Set(hidden.length >= known.size ? [] : hidden);
}

const flip = (ids, id) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
/** 最後一個還開著的組別不能再關 */
export function toggleGroup(settings, groups, id) {
  const next = flip([...hiddenGroupIds(settings, groups)], id);
  if (next.length >= groups.length) return normalizeHomeSettings(settings);
  return { ...normalizeHomeSettings(settings), hiddenGroups: next };
}
export function toggleBlock(settings, id) {
  const now = normalizeHomeSettings(settings);
  return { ...now, hiddenBlocks: flip(now.hiddenBlocks, id) };
}

/** 比賽、停練、測驗：只屬於沒顯示的組別（或只給沒顯示的人）就不放首頁 */
export function forVisible(items = [], hiddenIds, athletes = []) {
  const ids = new Set(athletes.map((a) => String(a.id)));
  return (Array.isArray(items) ? items : []).filter((x) => {
    if (!x) return false;
    const own = (Array.isArray(x.athleteIds) ? x.athleteIds : []).map(String).filter(Boolean);
    if (own.length) return own.some((id) => ids.has(id));
    return !hiddenIds.has(x.groupId || 'all');
  });
}
