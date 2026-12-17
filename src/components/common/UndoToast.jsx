import React from 'react';
import { RotateCcw, X } from 'lucide-react';

/**
 * 附帶「↩ 回到上一步」按鈕之 8 秒浮動復原提示條 (v3.0 Track Editorial)
 */
export default function UndoToast({ toast, onUndo, onDismiss }) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-[calc(1.25rem+var(--page-bar,0px)+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-2rem)] max-w-md"
    >
      <div className="bg-ink text-white rounded-xs border-2 border-track overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-bold text-white truncate">
            {toast.label}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-xs bg-split hover:opacity-90 text-ink text-xs font-extrabold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              回到上一步
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="關閉提示"
              className="p-1.5 rounded-xs text-white/60 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="h-1 bg-white/15">
          <div
            className="h-full bg-split transition-all"
            style={{ width: '100%', animation: `shrinkWidth ${toast.durationMs || 8000}ms linear forwards` }}
          />
        </div>
      </div>
      <style>{`@keyframes shrinkWidth { from { width: 100%; } to { width: 0%; } }`}</style>
    </div>
  );
}
