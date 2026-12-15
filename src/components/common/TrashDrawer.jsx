import React, { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw, Trash2, X } from 'lucide-react';
import { calcDaysRemaining, TRASH_RETENTION_DAYS, TRASH_TYPES } from '../../hooks/useTrashBin';

/**
 * 垃圾桶資源回收筒抽屜 (v3.3 Track Editorial)
 * 依類型分頁：選手｜課表庫｜週課表｜訓練紀錄｜賽事成績，支援 30 天保留、一鍵還原與二次確認永久刪除
 */
export default function TrashDrawer({
  open,
  items = [],
  countsByType = {},
  onClose,
  onRestore,
  onPermanentDelete,
  onPurgeExpired,
}) {
  const [activeTab, setActiveTab] = useState('athlete');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmWord, setConfirmWord] = useState('');

  const filtered = useMemo(
    () => items.filter((it) => it.type === activeTab),
    [items, activeTab]
  );

  const expiredCount = useMemo(
    () => items.filter((it) => calcDaysRemaining(it.deletedAt) <= 0).length,
    [items]
  );

  if (!open) return null;

  const handleConfirmPermanentDelete = async () => {
    if (!confirmTarget || confirmWord.trim() !== '刪除') return;
    await onPermanentDelete(confirmTarget);
    setConfirmTarget(null);
    setConfirmWord('');
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-lg bg-paper h-full border-l-2 border-ink flex flex-col">
        <div className="track-lane-bar shrink-0" />
        <div className="px-5 safe-top pb-3.5 bg-ink text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xs bg-track flex items-center justify-center">
              <Trash2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="font-editorial-title text-sm font-bold">垃圾桶（軟刪除保護）</h2>
              <p className="font-mono text-[0.6875rem] text-white/65">
                所有刪除項目保留 {TRASH_RETENTION_DAYS} 天，可隨時無損還原
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉垃圾桶"
            className="p-1.5 rounded-xs text-white/70 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5 大類型分頁 */}
        <div className="px-4 py-2.5 bg-paper border-b border-line grid grid-cols-5 gap-1">
          {TRASH_TYPES.map((t) => {
            const count = countsByType[t.id] || 0;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1.5 px-1.5 rounded-xs text-[0.6875rem] font-bold border transition flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-muted border-line hover:text-ink'
                }`}
              >
                <span className="truncate">{t.label}</span>
                {count > 0 && (
                  <span
                    className={`px-1 py-0 rounded-xs font-mono text-[0.625rem] ${
                      active ? 'bg-track text-white' : 'bg-subtle text-ink'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {expiredCount > 0 && (
          <div className="mx-4 mt-3 p-3 rounded-xs bg-sand-tint border border-sand/40 flex items-center justify-between gap-2 text-xs text-sand">
            <span className="font-bold">有 {expiredCount} 筆項目已超過 30 天保留期限</span>
            <button
              type="button"
              onClick={onPurgeExpired}
              className="px-2.5 py-1 rounded-xs bg-sand text-white font-bold"
            >
              清理逾期項目
            </button>
          </div>
        )}

        {/* 列表內容 */}
        <div className="flex-1 overflow-y-auto p-4 safe-main-pb space-y-2.5">
          {filtered.length === 0 ? (
            <div className="py-16 text-center space-y-2 text-muted">
              <Trash2 className="w-8 h-8 mx-auto opacity-40" />
              <div className="text-sm font-bold text-ink">此分類目前沒有已刪除項目</div>
              <p className="text-xs">刪除的資料會先安全保留於此 {TRASH_RETENTION_DAYS} 天。</p>
            </div>
          ) : (
            filtered.map((entry) => {
              const daysLeft = calcDaysRemaining(entry.deletedAt);
              const dateStr = new Date(entry.deletedAt).toLocaleString('zh-TW', {
                timeZone: 'Asia/Taipei',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={entry.trashKey}
                  className="field-sheet p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-ink truncate">
                      {entry.title}
                    </div>
                    {entry.subtitle && (
                      <div className="text-[0.6875rem] text-muted truncate mt-0.5">
                        {entry.subtitle}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-1 font-mono text-[0.625rem] font-semibold">
                      <span className="text-muted">刪除於 {dateStr}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-xs border ${
                          daysLeft <= 5
                            ? 'bg-track-tint text-track border-track/35'
                            : 'bg-paper text-muted border-line'
                        }`}
                      >
                        剩餘 {daysLeft} 天
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestore(entry)}
                      className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-turf hover:opacity-90 text-white text-xs font-bold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      還原
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmTarget(entry);
                        setConfirmWord('');
                      }}
                      className="px-2.5 h-8 rounded-xs border border-track/40 text-track hover:bg-track-tint text-xs font-bold"
                    >
                      永久刪除
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 二次確認永久刪除彈窗 */}
        {confirmTarget && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/65 p-4">
            <div className="w-full max-w-sm field-sheet p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-track">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold">永久刪除不可復原</h3>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                確定要永久清除「<strong className="text-ink">{confirmTarget.title}</strong>」嗎？清除後將無法再從垃圾桶還原。
                請輸入「<strong className="text-track">刪除</strong>」以確認：
              </p>
              <input
                type="text"
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="請輸入：刪除"
                className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-sm text-ink outline-none focus:border-track focus:bg-surface"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  className="px-3.5 h-9 rounded-xs border border-line text-xs font-bold text-muted hover:text-ink"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={confirmWord.trim() !== '刪除'}
                  onClick={handleConfirmPermanentDelete}
                  className="px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold disabled:opacity-40"
                >
                  確認永久刪除
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
