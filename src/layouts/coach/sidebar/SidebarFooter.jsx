import { useNavigate } from 'react-router-dom';
import { LogOut, Smartphone, Trash2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import FontScalePicker from '../../../components/common/FontScalePicker';
import ThemePicker from '../../../components/common/ThemePicker';

// 側欄底部工具：垃圾桶、預覽選手端、文字大小、多主題配色、安裝捷徑、登出
export default function SidebarFooter({ collapsedView, forceExpanded, onNavigate }) {
  const { trashCount, setTrashDrawerOpen, handleInstallClick, logout, appConfig } = useApp();
  const navigate = useNavigate();
  return (
        <div
          className={`relative z-10 bg-paper px-2 pt-2 ${
            forceExpanded ? 'safe-bottom' : 'pb-2'
          } border-t border-line space-y-1.5 shrink-0`}
        >
          <div className={collapsedView ? '' : 'grid grid-cols-2 gap-1'}>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setTrashDrawerOpen(true);
            }}
            title="垃圾桶，30 天內可以救回來"
            className={`w-full h-8 ${
              collapsedView ? 'px-0 justify-center' : 'px-2.5 justify-between'
            } rounded-xs bg-surface hover:bg-subtle border border-line text-[0.6875rem] font-bold text-ink/80 flex items-center gap-1.5 transition`}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Trash2 className="w-3.5 h-3.5 text-track shrink-0" />
              {!collapsedView && <span className="truncate">垃圾桶</span>}
            </span>
            {trashCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-xs bg-track text-white font-mono text-[0.625rem] font-bold">
                {trashCount}
              </span>
            )}
          </button>

          {!collapsedView && (
            <button
              type="button"
              title="預覽選手端介面"
              onClick={() => {
                onNavigate?.();
                navigate('/athlete/today');
              }}
              className="w-full h-8 px-2.5 rounded-xs bg-surface hover:bg-subtle border border-line text-[0.6875rem] font-bold text-track flex items-center justify-center gap-1.5 transition"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">選手端</span>
            </button>
          )}
          </div>

          <div className={`grid ${collapsedView ? 'grid-cols-1' : 'grid-cols-4'} gap-1`}>
            <FontScalePicker side="coach" fontScaleConfig={appConfig?.font_scale} placement="up" align="left" className="h-8" light />
            <ThemePicker placement="up" align="left" className="w-full h-8" light />
            {!collapsedView && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="h-8 rounded-xs bg-surface hover:bg-subtle text-ink/80 flex items-center justify-center font-mono text-[0.6875rem] font-bold"
                title="把系統加到桌面"
              >
                安裝
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="h-8 rounded-xs bg-surface hover:bg-track text-ink/80 hover:text-white flex items-center justify-center"
              title="登出"
              aria-label="登出"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
  );
}
