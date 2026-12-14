import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_UNDO_STEPS = 20;
const TOAST_DURATION_MS = 8000;

/**
 * 全站「回到上一步 (Undo / Redo)」歷史堆疊與快捷鍵 Hook (v3.0)
 * - 維護最多 20 步歷史快照 (past / future)
 * - 每次執行可復原操作後彈出 8 秒 UndoToast
 * - 支援 Ctrl/Cmd+Z 與 Ctrl/Cmd+Shift+Z 全域快捷鍵（自動略過輸入框焦點）
 */
export function useUndoStack({ enabled = true, onNotify } = {}) {
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [activeToast, setActiveToast] = useState(null);
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const timerRef = useRef(null);

  const dismissUndoToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  const showUndoToast = useCallback(
    (entry) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setActiveToast({
        id: entry.id,
        label: entry.label,
        createdAt: Date.now(),
        durationMs: TOAST_DURATION_MS,
      });
      timerRef.current = setTimeout(() => {
        setActiveToast(null);
        timerRef.current = null;
      }, TOAST_DURATION_MS);
    },
    []
  );

  // BUG-P1-5：透過 pastRef / futureRef 同步讀寫堆疊頂端，避免 React 18 批次更新導致 target 為 null
  const pushUndo = useCallback(
    ({ label, undoFn, redoFn }) => {
      if (typeof undoFn !== 'function') return null;
      const entry = {
        id: `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: label || '已變更資料',
        timestamp: new Date().toISOString(),
        undoFn,
        redoFn: typeof redoFn === 'function' ? redoFn : null,
      };
      const nextPast = [...pastRef.current.slice(-(MAX_UNDO_STEPS - 1)), entry];
      pastRef.current = nextPast;
      futureRef.current = [];
      setPast(nextPast);
      setFuture([]);
      showUndoToast(entry);
      return entry;
    },
    [showUndoToast]
  );

  const undo = useCallback(async () => {
    if (pastRef.current.length === 0) return false;
    const target = pastRef.current[pastRef.current.length - 1];
    const nextPast = pastRef.current.slice(0, -1);
    pastRef.current = nextPast;
    setPast(nextPast);
    dismissUndoToast();
    try {
      await target.undoFn();
      if (target.redoFn) {
        const nextFuture = [...futureRef.current.slice(-(MAX_UNDO_STEPS - 1)), target];
        futureRef.current = nextFuture;
        setFuture(nextFuture);
      }
      onNotify?.(`已復原：${target.label}`);
      return true;
    } catch (err) {
      // 復原失敗時安全推回堆疊
      const rollbackPast = [...pastRef.current.slice(-(MAX_UNDO_STEPS - 1)), target];
      pastRef.current = rollbackPast;
      setPast(rollbackPast);
      onNotify?.(`復原失敗：${err?.message || '未知錯誤'}`, 'error');
      return false;
    }
  }, [dismissUndoToast, onNotify]);

  const redo = useCallback(async () => {
    if (futureRef.current.length === 0) return false;
    const target = futureRef.current[futureRef.current.length - 1];
    if (!target || typeof target.redoFn !== 'function') return false;
    const nextFuture = futureRef.current.slice(0, -1);
    futureRef.current = nextFuture;
    setFuture(nextFuture);
    try {
      await target.redoFn();
      const nextPast = [...pastRef.current.slice(-(MAX_UNDO_STEPS - 1)), target];
      pastRef.current = nextPast;
      setPast(nextPast);
      onNotify?.(`已重做：${target.label}`);
      return true;
    } catch (err) {
      const rollbackFuture = [...futureRef.current.slice(-(MAX_UNDO_STEPS - 1)), target];
      futureRef.current = rollbackFuture;
      setFuture(rollbackFuture);
      onNotify?.(`重做失敗：${err?.message || '未知錯誤'}`, 'error');
      return false;
    }
  }, [onNotify]);

  // 全域快捷鍵：Ctrl/Cmd+Z 復原、Ctrl/Cmd+Shift+Z 重做
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const handleKeyDown = (e) => {
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) {
        redo();
      } else {
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, undo, redo]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return {
    past,
    future,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    lastUndoLabel: past.length > 0 ? past[past.length - 1].label : '',
    lastRedoLabel: future.length > 0 ? future[future.length - 1].label : '',
    activeUndoToast: activeToast,
    pushUndo,
    undo,
    redo,
    dismissUndoToast,
  };
}
