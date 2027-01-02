import { Fragment, useMemo, useState } from 'react';
import { CheckSquare, Square, X } from 'lucide-react';
import AuditEditRow from './sync-audit/AuditEditRow';
import AuditItemRow, { canRemove } from './sync-audit/AuditItemRow';
import AuditSummary from './sync-audit/AuditSummary';

const needsLook = (item) => (item.checks || []).some((c) => c.level === 'error' || c.level === 'warn');

/** 手錶匯入檢查：看每一筆同步進來的活動，可以改、移除，或把略過的匯入 */
export default function SyncAuditDrawer({
  open,
  onClose,
  auditReport,
  auditHistory = [],
  onSelectAuditHistory,
  onRemoveItems,
  onEditItem,
  onForceImportItem,
  onResync,
  syncing = false,
}) {
  const [selectedExtIds, setSelectedExtIds] = useState([]);
  const [editingExtId, setEditingExtId] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    distance_km: '',
    duration_min: '',
    avg_hr: '',
  });
  const [filterMode, setFilterMode] = useState('all');

  const items = useMemo(
    () => (Array.isArray(auditReport?.items) ? auditReport.items : []),
    [auditReport]
  );

  const filteredItems = useMemo(() => {
    if (filterMode === 'issues') {
      return items.filter((i) => i.status !== 'skipped' && needsLook(i));
    }
    if (filterMode === 'skipped') {
      return items.filter((i) => i.status === 'skipped');
    }
    return items;
  }, [items, filterMode]);

  if (!open) return null;

  const removableIds = filteredItems.filter(canRemove).map((i) => i.external_id);

  const toggleSelect = (extId) => {
    setSelectedExtIds((prev) =>
      prev.includes(extId) ? prev.filter((id) => id !== extId) : [...prev, extId]
    );
  };

  const toggleSelectAllRemovable = () => {
    const allSelected =
      removableIds.length > 0 && removableIds.every((id) => selectedExtIds.includes(id));
    if (allSelected) {
      setSelectedExtIds((prev) => prev.filter((id) => !removableIds.includes(id)));
    } else {
      setSelectedExtIds((prev) => Array.from(new Set([...prev, ...removableIds])));
    }
  };

  const handleBatchDelete = async () => {
    if (selectedExtIds.length === 0 || !onRemoveItems) return;
    await onRemoveItems(selectedExtIds);
    setSelectedExtIds([]);
  };

  const startEdit = (item) => {
    setEditingExtId(item.external_id);
    setEditForm({
      title: item.title || '',
      distance_km: item.summary?.distance_km ?? 0,
      duration_min: item.summary?.duration_min ?? 0,
      avg_hr: item.summary?.avg_hr ?? '',
    });
  };

  const saveEdit = async (item) => {
    if (!onEditItem) return;
    await onEditItem(item.external_id, {
      title: String(editForm.title || '').trim() || item.title,
      distanceKm: Number(editForm.distance_km) || 0,
      durationMin: Number(editForm.duration_min) || 0,
      avgHr: editForm.avg_hr === '' ? 0 : Number(editForm.avg_hr) || 0,
    });
    setEditingExtId(null);
  };

  const counts = {
    all: items.length,
    imported: items.filter((i) => i.status === 'imported' || i.status === 'forced').length,
    updated: items.filter((i) => i.status === 'updated').length,
    skipped: items.filter((i) => i.status === 'skipped').length,
    issues: items.filter((i) => i.status !== 'removed' && needsLook(i)).length,
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-3xl bg-paper h-full shadow-2xl flex flex-col">
        <div className="track-lane-bar shrink-0" />
        {/* Header */}
        <div className="px-5 safe-top pb-3.5 border-b border-line bg-surface text-ink flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-editorial-title text-base font-bold">
                手錶匯入檢查
              </h2>
            </div>
            <p className="font-mono text-xs text-muted mt-1">
              <strong className="text-ink">{auditReport?.athleteName || '這位選手'}</strong>
              {auditReport?.dateRange ? `　${auditReport.dateRange}` : ''}
              {auditReport?.syncedAt
                ? `　${new Date(auditReport.syncedAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false })}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onResync && (
              <button
                type="button"
                onClick={onResync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xs text-xs font-bold bg-track hover:bg-track-dark disabled:opacity-50 text-white whitespace-nowrap"
              >
                {syncing ? '同步中…' : '重新同步'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="icon-btn min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-muted hover:bg-subtle hover:text-ink flex items-center justify-center"
              aria-label="關閉檢查結果"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <AuditSummary
          counts={counts}
          filter={filterMode}
          onFilter={setFilterMode}
          history={auditHistory}
          reportId={auditReport?.id}
          onSelectHistory={onSelectAuditHistory}
          selectedCount={selectedExtIds.length}
          onDeleteSelected={handleBatchDelete}
        />

        {/* File Audit Table */}
        <div className="flex-1 overflow-y-auto p-5 safe-main-pb bg-surface">
          {filteredItems.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line bg-paper p-10 text-center space-y-2">
              <div className="text-sm font-bold text-ink">
                {items.length === 0
                  ? '這次還沒有同步紀錄'
                  : '這裡沒有紀錄'}
              </div>
              <p className="text-xs text-muted">
                按「重新同步」抓手錶的活動。
              </p>
            </div>
          ) : (
            <div className="border border-line rounded-xs overflow-hidden">
              <table className="w-full text-left border-collapse text-xs num-precision">
                <thead>
                  <tr className="bg-paper text-muted font-mono text-[0.625rem] uppercase border-b border-line">
                    <th className="py-2.5 px-2.5 w-8 text-center">
                      <button
                        type="button"
                        onClick={toggleSelectAllRemovable}
                        className="text-muted hover:text-ink"
                        title="全選可移除紀錄"
                      >
                        {removableIds.length > 0 &&
                        removableIds.every((id) => selectedExtIds.includes(id)) ? (
                          <CheckSquare className="w-4 h-4 text-track" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">日期</th>
                    <th className="py-2.5 px-2.5 font-bold">活動</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">距離、時間、心率、HRV</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">狀態</th>
                    <th className="py-2.5 px-2.5 font-bold">檢查結果</th>
                    <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">修改</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredItems.map((item) => (
                    <Fragment key={item.external_id}>
                      <AuditItemRow
                        item={item}
                        checked={selectedExtIds.includes(item.external_id)}
                        onToggle={toggleSelect}
                        onEdit={startEdit}
                        onRemove={onRemoveItems}
                        onForceImport={onForceImportItem}
                      />
                      {editingExtId === item.external_id && (
                        <AuditEditRow form={editForm} onChange={setEditForm} onSave={() => saveEdit(item)} onCancel={() => setEditingExtId(null)} />
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
