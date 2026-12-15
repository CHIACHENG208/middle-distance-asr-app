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
    className: 'bg-turf-tint text-turf border-turf/35',
  },
  updated: {
    label: '已更新',
    className: 'bg-paper text-ink border-line',
  },
  skipped: {
    label: '已略過',
    className: 'bg-subtle text-muted border-line',
  },
  removed: {
    label: '已移除',
    className: 'bg-track-tint text-track border-track/40',
  },
  forced: {
    label: '強制匯入',
    className: 'bg-sand-tint text-sand border-sand/40',
  },
};

function getSanitySummary(item) {
  if (item.status === 'skipped') {
    return {
      level: 'skipped',
      label: '類型略過',
      icon: Info,
      badgeClass: 'text-muted bg-subtle border border-line',
    };
  }
  const checks = Array.isArray(item.checks) ? item.checks : [];
  if (checks.some((c) => c.level === 'error')) {
    return {
      level: 'error',
      label: '資料異常',
      icon: XCircle,
      badgeClass: 'text-track bg-track-tint border border-track/40',
    };
  }
  if (checks.some((c) => c.level === 'warn')) {
    return {
      level: 'warn',
      label: '部分缺值',
      icon: AlertTriangle,
      badgeClass: 'text-sand bg-sand-tint border border-sand/40',
    };
  }
  return {
    level: 'ok',
    label: '檢核通過',
    icon: CheckCircle2,
    badgeClass: 'text-turf bg-turf-tint border border-turf/35',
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
  const [filterMode, setFilterMode] = useState('all');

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
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-3xl bg-paper h-full border-l-2 border-ink flex flex-col">
        <div className="track-lane-bar shrink-0" />
        {/* Header */}
        <div className="px-5 safe-top pb-3.5 bg-ink text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-split" />
              <h2 className="font-editorial-title text-base font-bold">
                Garmin 手錶匯入明細與正確性檢核報告
              </h2>
            </div>
            <p className="font-mono text-xs text-white/70 mt-1">
              選手：<strong className="text-white">{auditReport?.athleteName || '當前選手'}</strong>
              {auditReport?.dateRange ? ` ｜ 檢索區間：${auditReport.dateRange}` : ''}
              {auditReport?.syncedAt
                ? ` ｜ 同步時間：${new Date(auditReport.syncedAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false })}`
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
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? '同步中...' : '重新同步'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-white/75 hover:bg-white/10 hover:text-white flex items-center justify-center"
              aria-label="關閉檢核報告"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip + History Selector */}
        <div className="px-5 py-3 bg-paper border-b border-line space-y-2.5 num-precision">
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-xs bg-surface border border-line px-3 py-2">
              <div className="text-[0.6875rem] font-semibold text-muted">新增匯入</div>
              <div className="font-scoreboard text-xl font-extrabold text-turf">
                {importedCount} 筆
              </div>
            </div>
            <div className="rounded-xs bg-surface border border-line px-3 py-2">
              <div className="text-[0.6875rem] font-semibold text-muted">覆蓋更新</div>
              <div className="font-scoreboard text-xl font-extrabold text-ink">
                {updatedCount} 筆
              </div>
            </div>
            <div className="rounded-xs bg-surface border border-line px-3 py-2">
              <div className="text-[0.6875rem] font-semibold text-muted">類型略過</div>
              <div className="font-scoreboard text-xl font-extrabold text-muted">
                {skippedCount} 筆
              </div>
            </div>
            <div className="rounded-xs bg-surface border border-line px-3 py-2">
              <div className="text-[0.6875rem] font-semibold text-muted">注意 / 異常</div>
              <div
                className={`font-scoreboard text-xl font-extrabold ${
                  issueCount > 0 ? 'text-sand' : 'text-ink'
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
                  className={`px-2.5 py-1 rounded-xs text-xs font-bold border transition ${
                    filterMode === tab.id
                      ? 'bg-ink text-white border-ink'
                      : 'bg-surface text-muted border-line hover:text-ink'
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
                  className="px-2.5 py-1 rounded-xs text-xs bg-surface border border-line text-ink"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs text-xs font-bold bg-track hover:bg-track-dark text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  刪除勾選錯誤匯入 ({selectedExtIds.length})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* File Audit Table */}
        <div className="flex-1 overflow-y-auto p-5 safe-main-pb bg-surface">
          {filteredItems.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line bg-paper p-10 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-muted mx-auto" />
              <div className="text-sm font-bold text-ink">
                {items.length === 0
                  ? '尚無本次同步檢核明細'
                  : '此篩選條件下無對應活動檔案'}
              </div>
              <p className="text-xs text-muted">
                點擊右上角「重新同步」即可拉取 Intervals.icu / Garmin 活動檔案並執行 5 項資料健康度檢核。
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
                    <th className="py-2.5 px-2.5 font-bold">手錶檔案標題 / 類型</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">距離 / 時間 / 均心 / HRV</th>
                    <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">狀態</th>
                    <th className="py-2.5 px-2.5 font-bold">正確性檢核</th>
                    <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">修正操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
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
                          className={`spec-table-row ${
                            sanity.level === 'error'
                              ? 'bg-track-tint/40'
                              : item.status === 'removed'
                                ? 'opacity-50 bg-paper'
                                : ''
                          }`}
                        >
                          <td className="py-2.5 px-2.5 text-center align-top">
                            {canSelect ? (
                              <button
                                type="button"
                                onClick={() => toggleSelect(item.external_id)}
                                className="text-muted hover:text-track"
                              >
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-track" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-ink whitespace-nowrap align-top">
                            {item.date}
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <div className="font-bold text-ink">{item.title}</div>
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-xs bg-paper border border-line text-[0.625rem] font-mono text-muted">
                              {item.activity_type}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-ink whitespace-nowrap align-top">
                            <div>
                              {item.summary?.distance_km ?? 0} km · {item.summary?.duration_min ?? 0} min
                            </div>
                            <div className="text-[0.6875rem] text-muted">
                              HR {item.summary?.avg_hr ? `${item.summary.avg_hr} bpm` : '無'} · HRV{' '}
                              {item.summary?.hrv_ms ? `${item.summary.hrv_ms} ms` : '無'}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap align-top">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-xs border text-[0.6875rem] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[0.6875rem] font-bold ${sanity.badgeClass}`}
                            >
                              <SanityIcon className="w-3.5 h-3.5 shrink-0" />
                              {sanity.label}
                            </span>
                            {(item.checks || []).length > 0 && (
                              <ul className="mt-1 space-y-0.5">
                                {item.checks.map((chk, cIdx) => (
                                  <li
                                    key={cIdx}
                                    className={`text-[0.6875rem] leading-snug ${
                                      chk.level === 'error'
                                        ? 'text-track font-semibold'
                                        : chk.level === 'warn'
                                          ? 'text-sand'
                                          : 'text-muted'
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
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-line bg-surface hover:bg-subtle text-[0.6875rem] font-bold text-ink"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    編輯數值
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveItems && onRemoveItems([item.external_id])}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-track/35 bg-track-tint hover:bg-track hover:text-white text-[0.6875rem] font-bold text-track transition"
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
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-sand hover:opacity-90 text-white text-[0.6875rem] font-bold"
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
                          <tr className="bg-track-tint/60">
                            <td colSpan={7} className="px-4 py-3">
                              <div className="flex flex-wrap items-end gap-3">
                                <div className="flex-1 min-w-[160px]">
                                  <label className="block text-[0.6875rem] font-bold text-ink mb-1">
                                    活動標題
                                  </label>
                                  <input
                                    type="text"
                                    value={editForm.title}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, title: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs text-ink"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[0.6875rem] font-bold text-ink mb-1">
                                    距離 (km)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={editForm.distance_km}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, distance_km: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[0.6875rem] font-bold text-ink mb-1">
                                    時間 (min)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={editForm.duration_min}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, duration_min: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
                                  />
                                </div>
                                <div className="w-24">
                                  <label className="block text-[0.6875rem] font-bold text-ink mb-1">
                                    均心 (bpm)
                                  </label>
                                  <input
                                    type="number"
                                    value={editForm.avg_hr}
                                    onChange={(e) =>
                                      setEditForm((f) => ({ ...f, avg_hr: e.target.value }))
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-mono text-ink"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => saveEdit(item)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                    儲存修正
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingExtId(null)}
                                    className="px-2.5 py-1.5 rounded-xs border border-line bg-surface text-xs font-bold text-muted hover:text-ink"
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
