import { useNavigate } from 'react-router-dom';
import { LogOut, Moon, Smartphone, Sun, Trash2 } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import FontScalePicker from '../../../components/common/FontScalePicker';

// 側欄底部工具：垃圾桶、預覽選手端、文字大小、深淺色、安裝捷徑、登出
export default function SidebarFooter({ collapsedView, forceExpanded, onNavigate }) {
  const { trashCount, setTrashDrawerOpen, darkMode, setDarkMode, handleInstallClick, logout, appConfig } = useApp();
  const navigate = useNavigate();
  return (
        <div
          className={`relative z-10 bg-ink px-2 pt-2 ${
            forceExpanded ? 'safe-bottom' : 'pb-2'
          } border-t border-white/10 space-y-1.5 shrink-0`}
        >
          <div className={collapsedView ? '' : 'grid grid-cols-2 gap-1'}>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setTrashDrawerOpen(true);
            }}
            title="開啟垃圾桶（軟刪除 30 天還原）"
            className={`w-full h-8 ${
              collapsedView ? 'px-0 justify-center' : 'px-2.5 justify-between'
            } rounded-xs bg-white/10 hover:bg-white/15 border border-white/15 text-[0.6875rem] font-bold text-white/90 flex items-center gap-1.5 transition`}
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
              className="w-full h-8 px-2.5 rounded-xs bg-white/10 hover:bg-white/15 border border-white/15 text-[0.6875rem] font-bold text-split flex items-center justify-center gap-1.5 transition"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">選手端</span>
            </button>
          )}
          </div>

          <div className={`grid ${collapsedView ? 'grid-cols-1' : 'grid-cols-4'} gap-1`}>
            <FontScalePicker side="coach" fontScaleConfig={appConfig?.font_scale} placement="up" align="left" className="h-8" />
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="h-8 rounded-xs bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center"
              title={darkMode ? '切換淺色主題' : '切換深色主題'}
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 text-split" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
            </button>
            {!collapsedView && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="h-8 rounded-xs bg-white/10 hover:bg-white/20 text-white/85 flex items-center justify-center font-mono text-[0.6875rem] font-bold"
                title="安裝離線捷徑"
              >
                PWA
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="h-8 rounded-xs bg-white/10 hover:bg-track text-white/85 hover:text-white flex items-center justify-center"
              title="切換身分 / 登出"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
  );
}
