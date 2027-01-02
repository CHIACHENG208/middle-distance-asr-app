import { Trash2 } from 'lucide-react';

/** 各種筆數、篩選、歷次紀錄，和刪掉勾選的 */
export default function AuditSummary({ counts, filter, onFilter, history, reportId, onSelectHistory, selectedCount, onDeleteSelected }) {
  return (
    <div className="px-5 py-3 bg-paper border-b border-line space-y-2.5 num-precision">
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-xs bg-surface border border-line px-3 py-2">
          <div className="text-[0.6875rem] font-semibold text-muted">新增</div>
          <div className="font-scoreboard text-xl font-extrabold text-turf">
            {counts.imported} 筆
          </div>
        </div>
        <div className="rounded-xs bg-surface border border-line px-3 py-2">
          <div className="text-[0.6875rem] font-semibold text-muted">更新</div>
          <div className="font-scoreboard text-xl font-extrabold text-ink">
            {counts.updated} 筆
          </div>
        </div>
        <div className="rounded-xs bg-surface border border-line px-3 py-2">
          <div className="text-[0.6875rem] font-semibold text-muted">略過</div>
          <div className="font-scoreboard text-xl font-extrabold text-muted">
            {counts.skipped} 筆
          </div>
        </div>
        <div className="rounded-xs bg-surface border border-line px-3 py-2">
          <div className="text-[0.6875rem] font-semibold text-muted">要看一下</div>
          <div
            className={`font-scoreboard text-xl font-extrabold ${
              counts.issues > 0 ? 'text-sand' : 'text-ink'
            }`}
          >
            {counts.issues} 筆
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="wk-seg flex rounded-full p-1">
          {[
            { id: 'all', label: `全部 ${counts.all}` },
            { id: 'issues', label: `要看一下 ${counts.issues}` },
            { id: 'skipped', label: `略過 ${counts.skipped}` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilter(tab.id)}
              className={`min-h-9 px-3 rounded-full text-xs font-bold transition ${
                filter === tab.id
                  ? 'wk-seg-on text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {history.length > 1 && onSelectHistory && (
            <select
              onChange={(e) => {
                const found = history.find((h) => String(h.id) === e.target.value);
                if (found) onSelectHistory(found);
              }}
              defaultValue={reportId || ''}
              className="px-2.5 py-1 rounded-xs text-xs bg-surface border border-line text-ink"
            >
              {history.map((h, i) => (
                <option key={h.id || i} value={h.id || i}>
                  歷次紀錄：{h.date_range || h.dateRange}（新增 {h.imported_count ?? h.importedCount ?? 0}）
                </option>
              ))}
            </select>
          )}

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onDeleteSelected}
              className="btn-risk inline-flex items-center gap-1 px-2.5 py-1 rounded-xs text-xs font-bold bg-track hover:bg-track-dark text-white"
            >
              <Trash2 className="w-3.5 h-3.5" />
              刪掉勾選的 {selectedCount} 筆
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
