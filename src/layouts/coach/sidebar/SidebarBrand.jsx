import { PanelLeftClose, PanelLeftOpen, WifiOff, X } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { TrackOvalCadMark } from '../../../components/ui/TrackPrimitives';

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
          } border-b border-line flex items-center justify-between gap-2 shrink-0 ${
            collapsedView ? 'px-2.5 flex-col' : 'px-4'
          }`}
        >
          <div className={`flex min-w-0 items-center gap-2 ${collapsedView ? 'flex-col' : ''}`}>
            <TrackOvalCadMark className="h-5 w-10 shrink-0 text-track" />
            {collapsedView && !pwa.isOnline && <WifiOff role="img" aria-label="離線" className="h-4 w-4 text-track" />}
            {!collapsedView && (
              <div className="min-w-0">
                <div className="font-editorial-title text-xs font-bold leading-tight truncate text-ink">
                  {siteTitle}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[0.6875rem] text-muted">教練端</span>
                  {!pwa.isOnline && (
                    <span className="inline-flex items-center gap-0.5 font-mono text-[0.625rem] font-bold px-1.5 py-0.5 rounded-xs bg-split/20 text-track">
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
              className="icon-btn hidden h-11 w-11 items-center justify-center rounded-xs text-muted hover:bg-subtle hover:text-ink lg:inline-flex"
              title={collapsedView ? '打開側邊選單' : '收起側邊選單'}
              aria-label={collapsedView ? '打開側邊選單' : '收起側邊選單'}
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
              className="icon-btn lg:hidden min-h-11 min-w-11 p-2 rounded-xs text-ink/80 hover:text-ink hover:bg-subtle flex items-center justify-center"
              aria-label="關閉選單"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

    </>
  );
}
