/** 成績頁最上面：幾人次達標、哪一類有成績、離標準最近的是誰。純函式 */
const KINDS = [
  ['徑賽', ['track', 'hurdles']],
  ['跳部', ['jumps']],
  ['投擲', ['throws', 'field']],
  ['接力', ['relay']],
  ['全能', ['combined']],
];

export function recordsOverview(board) {
  const kinds = KINDS.map(([name, ids]) => {
    const list = board.sections.filter((s) => ids.includes(s.category));
    return { name, total: list.length, done: list.filter((s) => s.entries.length).length };
  }).filter((k) => k.total);
  // progressPct 是成績和標準的比例，越接近 100 越近。超風的不能報名，不列
  const near = board.sections
    .flatMap((s) => s.entries.map((e) => ({ ...e, event: s.event, standard: s.standard?.mark || '' })))
    .filter((e) => e.qualifying?.hasStandard && !e.qualifying.qualified && e.record.isWindLegal !== false && e.qualifying.progressPct > 0)
    .sort((a, b) => b.qualifying.progressPct - a.qualifying.progressPct);
  return { kinds, near, qualified: board.qualifiedEntries, recorded: board.recordedEvents, total: board.totalEvents };
}
