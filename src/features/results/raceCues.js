import { DEFAULT_RACE_DAY_CUES } from '../../engine/seasonEngine';

const SHIPPED = new Set(Object.values(DEFAULT_RACE_DAY_CUES).flat());

/** 教練自己寫的比賽提醒，最多三句。系統內建的範例句不算，沒寫就不顯示 */
export function coachCuesOf(config, groupId = 'distance') {
  const list = config?.race_day_cues?.[groupId];
  return (Array.isArray(list) ? list : []).map((x) => (SHIPPED.has(x) ? '' : String(x || ''))).slice(0, 3);
}
