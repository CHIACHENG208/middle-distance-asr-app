import { FileCheck2, LayoutDashboard, Menu, Redo2, Search, Undo2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';

// 狀態條設為「隱藏」時的極簡列，只留下喚回工作區的按鈕
export default function HiddenStripBar({ onOpenMenu, title = '', extra = null, onOpenQuickJump }) {
  const { currentAthlete, currentGroup, openSyncAuditDrawer, setLayoutStudioOpen, canUndo, canRedo, lastUndoLabel, lastRedoLabel, undo, redo } = useApp();
  return (
          <div className="no-print bg-paper text-ink px-3.5 safe-top pb-2 border-b border-line flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onOpenMenu?.()}
                className="lg:hidden min-h-[34px] min-w-[34px] p-1.5 rounded-xs border border-line bg-surface text-ink shrink-0 flex items-center justify-center"
                aria-label="開啟功能選單"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className={`truncate font-bold ${title ? 'text-base text-ink' : 'text-ink/85'}`}>
                {title || `${currentAthlete?.name}（${currentGroup?.short_name}）`}
              </span>
              {extra}
            </div>
            {title && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" onClick={onOpenQuickJump} aria-label="找選手" title="找選手或頁面（⌘K）" className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-ink">
                  <Search className="h-3.5 w-3.5 text-muted" />
                  <span className="hidden sm:inline">找選手</span>
                </button>
                {[['復原', canUndo, lastUndoLabel, undo, Undo2], ['重做', canRedo, lastRedoLabel, redo, Redo2]].map(([label, can, what, run, Icon]) => (can ? (
                  <button key={label} type="button" onClick={() => run()} aria-label={label} title={`${label}：${what || ''}`} className="flex h-9 w-9 items-center justify-center rounded-xs border border-line bg-surface text-ink hover:border-ink"><Icon className="h-3.5 w-3.5" /></button>
                ) : null))}
              </div>
            )}
            {!title && <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openSyncAuditDrawer(currentAthlete?.id)}
                className="min-h-[34px] lg:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xs border border-line bg-surface hover:border-ink text-[0.6875rem] font-bold whitespace-nowrap"
              >
                <FileCheck2 className="w-3 h-3 text-split" />
                檢查結果
              </button>
              <button
                type="button"
                onClick={() => setLayoutStudioOpen(true)}
                className="min-h-[34px] lg:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-track hover:bg-track-dark text-white text-[0.6875rem] font-bold whitespace-nowrap"
              >
                <LayoutDashboard className="w-3 h-3" />
                自訂工作區
              </button>
            </div>}
          </div>
  );
}
