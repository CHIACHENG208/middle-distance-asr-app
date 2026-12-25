const chip = (on) => `h-11 rounded-xs border px-3 text-sm font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`;

// 名單的篩選列：組別、年級、只看要留意的、只看沒回報的
export default function RosterFilters({ trainingGroups, grades = [], groupFilter, setGroupFilter, gradeFilter, setGradeFilter, alertOnly, setAlertOnly, missingOnly, setMissingOnly, shownCount }) {
  return (
    <>
      {/* 手機：組別一列，其他篩選接在下一列；電腦：左右各一組 */}
      <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
        <div className="wk-seg flex w-full overflow-x-auto rounded-full p-1 sm:w-auto">
          {[{ id: 'all', short_name: '全部' }, ...trainingGroups].map((g) => (
            <button key={g.id} type="button" aria-pressed={groupFilter === g.id} onClick={() => setGroupFilter(g.id)} className={`h-10 flex-auto whitespace-nowrap rounded-full px-3.5 text-sm font-bold ${groupFilter === g.id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{g.short_name}</button>
          ))}
        </div>
        {grades.length > 1 && (
          <select aria-label="年級" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="h-11 rounded-xs border border-line bg-surface px-2 text-sm font-bold text-ink">
            <option value="all">全部年級</option>
            {grades.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
      </div>
      <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
        <span className="mx-1.5 text-sm text-muted tabular-nums">{shownCount} 人</span>
        <button type="button" aria-pressed={alertOnly} onClick={() => setAlertOnly(!alertOnly)} className={chip(alertOnly)}>要留意</button>
        <button type="button" aria-pressed={missingOnly} onClick={() => setMissingOnly(!missingOnly)} className={chip(missingOnly)}>沒回報</button>
      </div>
    </>
  );
}
