/** 頁首重點大塊：目前測驗項目、已填人數、草稿狀態和儲存；下面列出格式不對的 */
export default function TestSummary({ meta, filledCount, totalDraftCount, failedRows, saving, onClear, onSave }) {
  return (
    <>
      <section className="hero-block flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[rgb(var(--hero-soft))]">
            <span>{meta.label}（{meta.unit}）</span>
            {totalDraftCount > 0 && (
              <span className="rounded-full bg-[rgb(var(--hero-accent))] px-2.5 py-0.5 text-xs font-extrabold text-[rgb(var(--hero-on-accent))]">
                草稿已自動存手機
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-scoreboard text-4xl font-black leading-none text-[rgb(var(--hero-accent))] tabular-nums">
              {filledCount}
            </span>
            <span className="text-base font-bold">
              人待儲存{failedRows.length > 0 ? `（其中 ${failedRows.length} 筆需改格式）` : ''}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filledCount > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="btn-risk h-11 rounded-xs bg-white/15 px-3.5 text-sm font-bold text-white hover:bg-white/25"
            >
              清空本項草稿
            </button>
          )}
          <button
            type="button"
            disabled={saving || filledCount === 0}
            onClick={onSave}
            className="h-11 rounded-xs bg-track px-5 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-45"
          >
            {saving ? '儲存中…' : filledCount > 0 ? `儲存 ${filledCount} 筆成績` : '填完按這裡儲存'}
          </button>
        </div>
      </section>

      {failedRows.length > 0 && (
        <section role="alert" className="field-sheet overflow-hidden">
          <div className="bg-alert-tint px-4 py-2.5 text-sm font-extrabold text-alert">
            以下 {failedRows.length} 筆格式不符，已保留在輸入框內，修正後再按一次儲存：
          </div>
          <ul className="divide-y divide-line px-4 py-1 text-sm">
            {failedRows.map(({ athlete, raw, error }) => (
              <li key={athlete.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong className="text-ink">{athlete.name}</strong>
                  <span className="ml-2 font-mono text-muted">目前填「{raw}」</span>
                </span>
                <span className="font-bold text-alert">{error}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
