import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import './look.css';
import { applyLook } from './theme/look';

applyLook();

// v4.0 修正：若選手或教練正在填表 (window.__MDJH_FORM_DIRTY__ === true)，延後自動重新整理並改發更新通知橫幅，防止未存資料遺失
let swReloading = false;

function safeReloadOrNotify() {
  if (swReloading) return;
  if (window.__MDJH_FORM_DIRTY__) {
    window.dispatchEvent(new CustomEvent('mdjh-sw-update-pending'));
    return;
  }
  swReloading = true;
  window.location.reload();
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    safeReloadOrNotify();
  });

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) {
        safeReloadOrNotify();
      }
    });
  }
}

registerSW({
  immediate: true,
  onOfflineReady() {
    window.__PWA_OFFLINE_READY__ = true;
    window.dispatchEvent(new CustomEvent('pwa-offline-ready'));
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
