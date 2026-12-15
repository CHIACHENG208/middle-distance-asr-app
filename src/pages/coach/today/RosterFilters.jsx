// 名單的篩選列：組別、年級、只看需要留意
export default function RosterFilters({
  trainingGroups,
  groupFilter,
  setGroupFilter,
  gradeFilter,
  setGradeFilter,
  alertOnly,
  setAlertOnly,
  shownCount,
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {[{ id: 'all', short_name: '全部' }, ...trainingGroups].map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroupFilter(g.id)}
            className={`h-7 rounded-xs border px-2.5 text-[0.6875rem] font-bold ${
              groupFilter === g.id
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-surface text-ink hover:bg-subtle'
            }`}
          >
            {g.short_name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-[0.6875rem] text-muted">顯示 {shownCount} 人</span>
        <select
          aria-label="年級"
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="h-7 rounded-xs border border-line bg-surface px-2 text-[0.6875rem] font-bold text-ink"
        >
          <option value="all">全部年級</option>
          <option value="國一">七年級 / 國一</option>
          <option value="國二">八年級 / 國二</option>
          <option value="國三">九年級 / 國三</option>
          <option value="公開">公開／校友</option>
        </select>
        <label className="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs font-bold text-ink">
          <input
            type="checkbox"
            checked={alertOnly}
            onChange={(e) => setAlertOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#C83E2B]"
          />
          只看需要留意
        </label>
      </div>
    </>
  );
}
