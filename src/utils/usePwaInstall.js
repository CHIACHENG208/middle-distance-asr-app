import { useCallback, useEffect, useState } from 'react';

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    window.navigator?.standalone === true
  );
}

function detectIos() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator?.userAgent || '';
  const isAppleMobile = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs =
    window.navigator?.platform === 'MacIntel' && window.navigator?.maxTouchPoints > 1;
  return isAppleMobile || isIpadOs;
}

export function usePwaInstall() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isStandalone, setIsStandalone] = useState(detectStandalone);
  const [offlineReady, setOfflineReady] = useState(() =>
    typeof window !== 'undefined' ? Boolean(window.__PWA_OFFLINE_READY__) : false
  );
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos] = useState(detectIos);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleOfflineReady = () => setOfflineReady(true);
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = () => setIsStandalone(detectStandalone());

    // 若 Service Worker 已經控制頁面，代表離線快取已生效
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      setOfflineReady(true);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pwa-offline-ready', handleOfflineReady);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pwa-offline-ready', handleOfflineReady);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const promptNativeInstall = useCallback(async () => {
    if (!deferredPrompt) {
      return { outcome: 'unavailable' };
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return { outcome: choice?.outcome || 'dismissed' };
  }, [deferredPrompt]);

  return {
    isOnline,
    isStandalone,
    offlineReady,
    isIos,
    canPromptInstall: Boolean(deferredPrompt),
    promptNativeInstall,
  };
}
