import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { NON_MEDICAL_NOTICE } from '../constants/legalTexts';
import { useApp } from '../contexts/AppContext';
import UndoToast from '../components/common/UndoToast';
import TrashDrawer from '../components/common/TrashDrawer';
import CompetitionCountdownBanner from '../components/common/CompetitionCountdownBanner';
import CoachSidebar from './coach/sidebar/CoachSidebar';
import CoachTopBar from './coach/topbar/CoachTopBar';
import SectionTabs from './coach/sections/SectionTabs';
import BottomTabBar from './coach/sections/BottomTabBar';
import { useSpotlight } from './coach/useSpotlight';
import QuickJumpModal from './coach/QuickJumpModal';
import ForcedPasswordModal from './coach/ForcedPasswordModal';
import { readLayoutSettings } from './coach/layoutSettings';
import { TopBarSlotContext } from './coach/topbar/TopBarSlot';
import useMedia from '../hooks/useMedia';
import { useFontScale } from '../theme/useFontScale';
import { AthletePanelProvider, AthletePanelSlot } from '../features/athlete-panel/AthletePanelHost';

// 教練端外框：側欄、頂部狀態條、主內容與全域浮層。細節都在 coach/ 底下
const OWN_COUNTDOWN = ['/coach/overview', '/coach/raceday', '/coach/results'];

export default function CoachLayout() {
  const {
    appConfig,
    activeUndoToast,
    undo,
    dismissUndoToast,
    trashDrawerOpen,
    setTrashDrawerOpen,
    trashItems,
    countsByType,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    purgeExpired,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [swUpdatePending, setSwUpdatePending] = useState(false);
  useSpotlight();
  const oneRow = useMedia('(min-width: 700px)'); // 平板和電腦：子分頁併進頂端那一列，多出來的高度留給內容
  const tablet = useMedia('(min-width: 1024px) and (max-width: 1279px)'); // 平板橫放：側邊欄先收成圖示，按一下再打開
  const [railOpen, setRailOpen] = useState(false);
  const [topSlot, setTopSlot] = useState(null);
  const { sidebarWidthCls, mainPadCls } = readLayoutSettings(appConfig);
  const rail = tablet && !railOpen;
  useFontScale('coach', appConfig?.font_scale, { apply: true });

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPending = () => setSwUpdatePending(true);
    window.addEventListener('mdjh-sw-update-pending', onPending);
    return () => window.removeEventListener('mdjh-sw-update-pending', onPending);
  }, []);

  // 換頁就回到最上面
  const mainRef = useRef(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <AthletePanelProvider>
    <TopBarSlotContext.Provider value={oneRow ? topSlot : null}>
    <div className="flex h-[100dvh] w-full overflow-hidden bg-paper text-ink">
      <aside
        className={`no-print hidden shrink-0 border-r border-line transition-all duration-150 lg:block ${rail ? 'w-16' : tablet ? 'w-64' : sidebarWidthCls}`}
      >
        <CoachSidebar collapsed={tablet ? rail : undefined} onToggle={tablet ? () => setRailOpen((v) => !v) : undefined} />
      </aside>

      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink/60" onClick={closeMenu} />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] border-r border-line">
            <CoachSidebar forceExpanded onNavigate={closeMenu} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-paper">
        <CoachTopBar
          onOpenMenu={() => setMobileMenuOpen(true)}
          onOpenQuickJump={() => setQuickJumpOpen(true)}
          oneRow={oneRow}
          slotRef={setTopSlot}
        />

        {swUpdatePending && (
          <div className="no-print flex items-center justify-between gap-2 border-b border-sand/40 bg-sand-tint px-4 py-2 text-xs text-ink">
            <span className="font-bold">系統新版已下載完成（為保護目前填寫中的表單，已暫緩自動重整）</span>
            <button
              type="button"
              onClick={() => {
                window.__MDJH_FORM_DIRTY__ = false;
                window.location.reload();
              }}
              className="btn-sub min-h-10 shrink-0 rounded-xs bg-ink px-3.5 text-sm font-bold text-white"
            >
              儲存完畢，立即套用新版
            </button>
          </div>
        )}

        {/* 首頁和比賽的兩頁自己就有倒數，不重複一條 */}
        {!OWN_COUNTDOWN.includes(pathname) && <CompetitionCountdownBanner competitions={appConfig?.competitions || []} compact />}
        {!oneRow && <SectionTabs />}

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <main ref={mainRef} className={`min-w-0 flex-1 overflow-y-auto ${mainPadCls} safe-main-pb`}>
            <Outlet />
            <footer className="no-print mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[0.6875rem] text-muted">
              <span>{NON_MEDICAL_NOTICE}</span>
              <Link
                to="/legal"
                className="inline-flex shrink-0 items-center gap-1 font-bold text-ink underline hover:text-track"
              >
                個人資料告知事項與家長同意書
              </Link>
            </footer>
          </main>
          <AthletePanelSlot />
        </div>
      </div>

      <BottomTabBar />
      <QuickJumpModal open={quickJumpOpen} onClose={() => setQuickJumpOpen(false)} />
      <ForcedPasswordModal />
      <UndoToast toast={activeUndoToast} onUndo={undo} onDismiss={dismissUndoToast} />
      <TrashDrawer
        open={trashDrawerOpen}
        items={trashItems}
        countsByType={countsByType}
        onClose={() => setTrashDrawerOpen(false)}
        onRestore={restoreTrashItem}
        onPermanentDelete={permanentlyDeleteTrashItem}
        onPurgeExpired={purgeExpired}
      />
    </div>
    </TopBarSlotContext.Provider>
    </AthletePanelProvider>
  );
}
