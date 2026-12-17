import { getAthleteIdsForSheet } from '../../utils/weeklySheetsEngine';

const groupOf = (a) => a.groupId || 'distance';
const uniq = (list) => [...new Set(list.filter(Boolean))];

/** 這份課表是給誰的：3 人以內寫名字，其他寫組別 */
export function whoLabel(members = [], groups = []) {
  if (!members.length) return '';
  if (members.length <= 3) return members.map((a) => a.name).join('、');
  const names = new Map(groups.map((g) => [g.id, g.name]));
  return uniq(members.map((a) => names.get(groupOf(a)))).join('、');
}

/** 一週裡每份課表的顯示名稱；同組有兩份時補上項目，還是一樣就補課表名稱 */
export function sheetLabels(sheets = [], assignments = [], athletes = [], groups = [], weekStart) {
  const byId = new Map(athletes.map((a) => [a.id, a]));
  const rows = sheets.map((s) => {
    const members = getAthleteIdsForSheet(assignments, s.id, weekStart).map((id) => byId.get(id)).filter(Boolean);
    return { id: s.id, title: s.title, members, label: whoLabel(members, groups) || s.title };
  });
  const same = (pick) => (r) => rows.filter((x) => pick(x) === pick(r)).length > 1;
  const repeated = new Set(rows.filter(same((r) => r.label)).map((r) => r.id));
  for (const r of rows) {
    if (!repeated.has(r.id)) continue;
    const events = uniq(r.members.map((a) => a.mainEvent));
    r.next = events.length && events.length <= 2 ? `${r.label} ${events.join('、')}` : r.label;
  }
  for (const r of rows) r.label = r.next || r.label;
  const still = new Set(rows.filter(same((r) => r.label)).map((r) => r.id));
  return new Map(rows.map((r) => [r.id, still.has(r.id) && r.title !== r.label ? `${r.label}・${r.title}` : r.label]));
}
