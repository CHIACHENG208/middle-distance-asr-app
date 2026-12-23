const chip = (on) => `h-10 rounded-xs border px-3 text-sm font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`;

// 名單的篩選列：組別、年級、只看要留意的、只看沒回報的
export default function RosterFilters({ trainingGroups, grades = [], groupFilter, setGroupFilter, gradeFilter, setGradeFilter, alertOnly, setAlertOnly, missingOnly, setMissingOnly, shownCount }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {[{ id: 'all', short_name: '全部' }, ...trainingGroups].map((g) => (
          <button key={g.id} type="button" aria-pressed={groupFilter === g.id} onClick={() => setGroupFilter(g.id)} className={chip(groupFilter === g.id)}>{g.short_name}</button>
        ))}
        {grades.length > 1 && (
          <select aria-label="年級" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="h-10 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink">
            <option value="all">全部年級</option>
            {grades.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1.5 text-sm text-muted tabular-nums">{shownCount} 人</span>
        <button type="button" aria-pressed={alertOnly} onClick={() => setAlertOnly(!alertOnly)} className={chip(alertOnly)}>要留意</button>
        <button type="button" aria-pressed={missingOnly} onClick={() => setMissingOnly(!missingOnly)} className={chip(missingOnly)}>沒回報</button>
      </div>
    </>
  );
}
