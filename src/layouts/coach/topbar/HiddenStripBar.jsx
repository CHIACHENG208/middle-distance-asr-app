import { FileCheck2, LayoutDashboard, Menu } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';

// 狀態條設為「隱藏」時的極簡列，只留下喚回工作區的按鈕
export default function HiddenStripBar({ onOpenMenu, title = '', extra = null }) {
  const { currentAthlete, currentGroup, openSyncAuditDrawer, setLayoutStudioOpen } = useApp();
  return (
          <div className="no-print bg-ink text-white px-3.5 safe-top pb-2 border-b border-white/15 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onOpenMenu?.()}
                className="lg:hidden min-h-[34px] min-w-[34px] p-1.5 rounded-xs bg-white/10 text-white shrink-0 flex items-center justify-center"
                aria-label="開啟功能選單"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className={`truncate font-bold ${title ? 'font-editorial-title text-lg text-white' : 'text-white/85'}`}>
                {title || `${currentAthlete?.name}（${currentGroup?.short_name}）`}
              </span>
              {extra}
            </div>
            {!title && <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openSyncAuditDrawer(currentAthlete?.id)}
                className="min-h-[34px] lg:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xs bg-white/10 hover:bg-white/20 text-[0.6875rem] font-bold whitespace-nowrap"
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
