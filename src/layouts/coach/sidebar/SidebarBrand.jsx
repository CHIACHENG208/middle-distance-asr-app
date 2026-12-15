import { Gauge, PanelLeftClose, PanelLeftOpen, WifiOff, X } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';

// 側欄頂部：系統名稱、離線狀態、摺疊鈕（手機版為關閉鈕）
export default function SidebarBrand({ collapsedView, forceExpanded, onToggleCollapse, onNavigate }) {
  const { siteTitle, pwa } = useApp();
  return (
    <>
        <div className="track-lane-bar shrink-0" />
        {/* 品牌標題列 */}
        <div
          className={`${
            forceExpanded ? 'safe-top pb-3' : 'py-3.5'
          } border-b border-white/10 flex items-center justify-between gap-2 shrink-0 ${
            collapsedView ? 'px-2.5 flex-col' : 'px-4'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xs bg-track flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4 text-white" />
            </div>
            {!collapsedView && (
              <div className="min-w-0">
                <div className="font-editorial-title text-xs font-bold leading-tight truncate text-white">
                  {siteTitle}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-white/10 text-white/85 border border-white/15">
                    COACH
                  </span>
                  {!pwa.isOnline && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-split/20 text-split">
                      <WifiOff className="w-2.5 h-2.5" />
                      離線
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {!forceExpanded ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex p-1.5 rounded-xs text-white/60 hover:text-white hover:bg-white/10"
              title={collapsedView ? '展開側邊選單' : '摺疊為圖示選單'}
            >
              {collapsedView ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate?.()}
              className="lg:hidden min-h-[36px] min-w-[36px] p-1.5 rounded-xs text-white/75 hover:text-white hover:bg-white/10 flex items-center justify-center"
              aria-label="關閉選單"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

    </>
  );
}
