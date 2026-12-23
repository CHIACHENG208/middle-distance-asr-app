import { useCallback, useEffect, useMemo, useState } from 'react';

const TRASH_STORAGE_KEY = 'mdjh_trash_bin_v1';
export const TRASH_RETENTION_DAYS = 30;

export const TRASH_TYPES = [
  { id: 'athlete', label: '選手' },
  { id: 'workout', label: '課表庫' },
  { id: 'weekly_sheet', label: '週課表' },
  { id: 'training_log', label: '訓練紀錄' },
  { id: 'competition_result', label: '賽事成績' },
];

export function calcDaysRemaining(deletedAt, retentionDays = TRASH_RETENTION_DAYS) {
  const ts = Date.parse(deletedAt);
  if (!Number.isFinite(ts)) return retentionDays;
  const elapsedDays = Math.floor((Date.now() - ts) / 86400000);
  return Math.max(0, retentionDays - elapsedDays);
}

function loadLocalTrash() {
  try {
    const raw = window.localStorage.getItem(TRASH_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTrash(items) {
  try {
    window.localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

/**
 * 軟刪除資源回收筒 Hook (v3.0)
 * 統一管理已軟刪除之選手、課表庫、週課表與訓練紀錄（30 天保留、一鍵還原、二次確認永久刪除）
 */
export function useTrashBin({ onRestorePayload, onPermanentDeletePayload, showToast } = {}) {
  const [items, setItems] = useState(() => loadLocalTrash());
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    saveLocalTrash(items);
  }, [items]);

  const addToTrash = useCallback(({ type, id, title, label, subtitle = '', payload }) => {
    const entry = {
      trashKey: `${type}:${id}`,
      type,
      id,
      title: title || label || '未命名項目',
      subtitle,
      payload,
      deletedAt: new Date().toISOString(),
    };
    setItems((prev) => [entry, ...prev.filter((i) => i.trashKey !== entry.trashKey)]);
    return entry;
  }, []);

  const removeFromTrash = useCallback((trashKey) => {
    setItems((prev) => prev.filter((i) => i.trashKey !== trashKey));
  }, []);

  const restoreTrashItem = useCallback(
    async (entry) => {
      if (!entry) return false;
      try {
        await onRestorePayload?.(entry);
        setItems((prev) => prev.filter((i) => i.trashKey !== entry.trashKey));
        showToast?.(`已從垃圾桶還原：${entry.title}`);
        return true;
      } catch (err) {
        showToast?.(`沒有還原成功：${err?.message || '未知錯誤'}`, 'error');
        return false;
      }
    },
    [onRestorePayload, showToast]
  );

  const permanentlyDeleteTrashItem = useCallback(
    async (entry) => {
      if (!entry) return false;
      try {
        await onPermanentDeletePayload?.(entry);
        setItems((prev) => prev.filter((i) => i.trashKey !== entry.trashKey));
        showToast?.(`已永久刪除：${entry.title}`);
        return true;
      } catch (err) {
        showToast?.(`沒有刪掉：${err?.message || '未知錯誤'}`, 'error');
        return false;
      }
    },
    [onPermanentDeletePayload, showToast]
  );

  const purgeExpired = useCallback(async () => {
    const expired = items.filter((it) => calcDaysRemaining(it.deletedAt) <= 0);
    for (const entry of expired) {
      await onPermanentDeletePayload?.(entry);
    }
    setItems((prev) => prev.filter((it) => calcDaysRemaining(it.deletedAt) > 0));
    if (expired.length > 0) {
      showToast?.(`已清理 ${expired.length} 筆逾期垃圾桶項目`);
    }
    return expired.length;
  }, [items, onPermanentDeletePayload, showToast]);

  const countsByType = useMemo(() => {
    const counts = { athlete: 0, workout: 0, weekly_sheet: 0, training_log: 0 };
    for (const it of items) {
      if (counts[it.type] !== undefined) counts[it.type] += 1;
    }
    return counts;
  }, [items]);

  return {
    trashItems: items,
    trashCount: items.length,
    countsByType,
    trashDrawerOpen: drawerOpen,
    setTrashDrawerOpen: setDrawerOpen,
    addToTrash,
    removeFromTrash,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    purgeExpired,
  };
}
