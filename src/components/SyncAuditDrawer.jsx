import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Download,
  Edit3,
  FileCheck2,
  Info,
  RefreshCw,
  Save,
  Square,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

const STATUS_BADGE = {
  imported: {
    label: '新增匯入',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  updated: {
    label: '已更新',
    className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  skipped: {
    label: '已略過',
    className: 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  removed: {
    label: '已移除',
    className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
  forced: {
    label: '強制匯入',
    className: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800',
  },
};

function getSanitySummary(item) {
  if (item.status === 'skipped') {
    return {
      level: 'skipped',
      label: '類型略過',
      icon: Info,
      badgeClass: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800',
    };
  }
  const checks = Array.isArray(item.checks) ? item.checks : [];
  if (checks.some((c) => c.level === 'error')) {
    return {
      level: 'error',
      label: '資料異常',
      icon: XCircle,
      badgeClass: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800',
    };
  }
  if (checks.some((c) => c.level === 'warn')) {
    return {
      level: 'warn',
      label: '部分缺值',
      icon: AlertTriangle,
      badgeClass: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800',
    };
  }
  return {
    level: 'ok',
    label: '檢核通過',
    icon: CheckCircle2,
    badgeClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800',
  };
}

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
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'issues' | 'skipped'

  const items = useMemo(
    () => (Array.isArray(auditReport?.items) ? auditReport.items : []),
    [auditReport]
  );

  const filteredItems = useMemo(() => {
    if (filterMode === 'issues') {
      return items.filter(
        (i) => i.status !== 'skipped' && (i.checks || []).some((c) => c.level === 'error' || c.level === 'warn')
      );
    }
    if (filterMode === 'skipped') {
      return items.filter((i) => i.status === 'skipped');
    }
    return items;
  }, [items, filterMode]);

  if (!open) return null;

  const removableIds = filteredItems
    .filter((i) => i.status === 'imported' || i.status === 'updated' || i.status === 'forced')
    .map((i) => i.external_id);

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

  const importedCount = items.filter((i) => i.status === 'imported' || i.status === 'forced').length;
  const updatedCount = items.filter((i) => i.status === 'updated').length;
  const skippedCount = items.filter((i) => i.status === 'skipped').length;
  const issueCount = items.filter(
    (i) => i.status !== 'removed' && (i.checks || []).some((c) => c.level === 'error' || c.level === 'warn')
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Garmin 手錶匯入明細與正確性檢核報告
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              選手：<strong className="text-slate-800 dark:text-slate-200">{auditReport?.athleteName || '當前選手'}</strong>
              {auditReport?.dateRange ? ` ｜ 檢索區間：${auditReport.dateRange}` : ''}
              {auditReport?.syncedAt
                ? ` ｜ 同步時間：${new Date(auditReport.syncedAt).toLocaleString('zh-TW', { hour12: false })}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onResync && (
              <button
                type="button"
                onClick={onResync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? '同步中...' : '重新同步'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="關閉檢核報告"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip + History Selector */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
              <div className="text-[11px] font-semibold text-slate-500">新增匯入</div>
              <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {importedCount} 筆
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
              <div className="text-[11px] font-semibold text-slate-500">覆蓋更新</div>
              <div className="text-lg font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
                {updatedCount} 筆
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
              <div className="text-[11px] font-semibold text-slate-500">類型略過</div>
              <div className="text-lg font-extrabold text-slate-700 dark:text-slate-300 tabular-nums">
                {skippedCount} 筆
              </div>
            </div>
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
              <div className="text-[11px] font-semibold text-slate-500">注意 / 異常</div>
              <div
                className={`text-lg font-extrabold tabular-nums ${
                  issueCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {issueCount} 筆
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: `全部檔案 (${items.length})` },
                { id: 'issues', label: `需留意 / 異常 (${issueCount})` },
                { id: 'skipped', label: `已略過 (${skippedCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                    filterMode === tab.id
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {auditHistory.length > 1 && onSelectAuditHistory && (
                <select
                  onChange={(e) => {
                    const found = auditHistory.find((h) => String(h.id) === e.target.value);
                    if (found) onSelectAuditHistory(found);
                  }}
                  defaultValue={auditReport?.id || ''}
                  className="px-2.5 py-1 rounded-md text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {auditHistory.map((h, i) => (
                    <option key={h.id || i} value={h.id || i}>
                      歷次紀錄：{h.date_range || h.dateRange}（新增 {h.imported_count ?? h.importedCount ?? 0}）
                    </option>
                  ))}
                </select>
              )}

              {selectedExtIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBatchDelete}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  刪除勾選錯誤匯入 ({selectedExtIds.length})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* File Audit Table */}
        <div className="flex-1 overflow-y-auto p-5">
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                {items.length === 0
                  ? '尚無本次同步檢核明細'
                  : '此篩選條件下無對應活動檔案'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                點擊右上角「重新同步」即可拉取 Intervals.icu / Garmin 活動檔案並執行 5 項資料健康度檢核。
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-2.5 w-8 text-center">
                      <button
                        type="button"
                        onClick={toggleSelectAllRemovable}
                        className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        title="全選可移除紀錄"
                      >
                        {removableIds.length > 0 &&
                        removableIds.every((id) => selectedExtIds.includes(id)) ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">日期</th>
                    <th className="py-2.5 px-2.5 font-bold">手錶檔案標題 / 類型</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">距離 / 時間 / 均心 / HRV</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">狀態</th>
                    <th className="py-2.5 px-2.5 font-bold">正確性檢核</th>
                    <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">修正操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredItems.map((item) => {
                    const badge = STATUS_BADGE[item.status] || STATUS_BADGE.imported;
                    const sanity = getSanitySummary(item);
                    const SanityIcon = sanity.icon;
                    const canSelect =
                      item.status === 'imported' ||
                      item.status === 'updated' ||
                      item.status === 'forced';
                    const isChecked = selectedExtIds.includes(item.external_id);
                    const isEditing = editingExtId === item.external_id;

                    return (
                      <React.Fragment key={item.external_id}>
                        <tr
                          className={`transition ${
                            sanity.level === 'error'
                              ? 'bg-rose-50/40 dark:bg-rose-950/20'
                              : item.status === 'removed'
                                ? 'opacity-50 bg-slate-50 dark:bg-slate-900'
                                : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 px-2.5 text-center align-top">
                            {canSelect ? (
                              <button
                                type="button"
                                onClick={() => toggleSelect(item.external_id)}
                                className="text-slate-500 hover:text-blue-600"
                              >
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-blue-600" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                            {item.date}
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </div>
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-400">
                              {item.activity_type}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap align-top">
                            <div>
                              {item.summary?.distance_km ?? 0} km · {item.summary?.duration_min ?? 0} min
                            </div>
                            <div className="text-[11px] text-slate-500">
                              HR {item.summary?.avg_hr ? `${item.summary.avg_hr} bpm` : '無'} · HRV{' '}
                              {item.summary?.hrv_ms ? `${item.summary.hrv_ms} ms` : '無'}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap align-top">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${sanity.badgeClass}`}
                            >
                              <SanityIcon className="w-3.5 h-3.5 shrink-0" />
                              {sanity.label}
                            </span>
                            {(item.checks || []).length > 0 && (
                              <ul className="mt-1 space-y-0.5">
                                {item.checks.map((chk, cIdx) => (
                                  <li
                                    key={cIdx}
                                    className={`text-[11px] leading-snug ${
                                      chk.level === 'error'
                                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                        : chk.level === 'warn'
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    • {chk.msg}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 text-right whitespace-nowrap align-top">
                            <div className="inline-flex items-center gap-1">
                              {canSelect && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(item)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    編輯數值
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItems && onRemoveItems([item.external_id])}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-[11px] font-semibold text-rose-600 dark:text-rose-300"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    移除
                                  </button>
                                </>
                              )}
                              {item.status === 'skipped' && onForceImportItem && (
                                <button
                                  type="button"
                                  onClick={() => onForceImportItem(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold"
                                >
                                  <Download className="w-3 h-3" />
                                  強制匯入
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Inline Edit Row */}
                        {isEditing && (
                          <tr className="bg-blue-50/60 dark:bg-blue-950/30">
                            <td colSpan={7} className="px-4 py-3">
                              <div className="flex flex-wrap items-end gap-3">
                                <div className="flex-1 min-w-[160px]">
                                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    活動標題
                                  </label>
                                  <input
                                    type="text"
                                    value={editForm.title}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, title: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    距離 (km)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={editForm.distance_km}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, distance_km: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    時間 (min)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={editForm.duration_min}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, duration_min: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                                    均心 (bpm)
                                  </label>
                                  <input
                                    type="number"
                                    value={editForm.avg_hr}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, avg_hr: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => saveEdit(item)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    儲存修正
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingExtId(null)}
                                    className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                                  >
                                    取消
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
