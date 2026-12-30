import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppErrorBoundary from './app/AppErrorBoundary';
import AppModals from './app/AppModals';
import AppRoutes from './app/AppRoutes';
import AppToast from './app/AppToast';
import { AppProvider, useApp } from './contexts/AppContext';
import { applyFontPreset, loadSavedFontPreset } from './theme/fontPresets';

function AppShell() {
  const { authLoading, toast, appConfig } = useApp();

  // 啟動與雲端設定同步時即時套用 3 套田徑字體排印方案
  useEffect(() => {
    const cloudPreset = appConfig?.coach_ui_layout?.fontPreset;
    applyFontPreset(cloudPreset || loadSavedFontPreset());
  }, [appConfig?.coach_ui_layout?.fontPreset]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-ink text-white flex items-center justify-center text-sm font-bold">
        系統載入中...
      </div>
    );
  }

  return (
    <>
      <AppToast toast={toast} />
      <AppRoutes />
      <AppModals />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AppProvider>
    </AppErrorBoundary>
  );
}
