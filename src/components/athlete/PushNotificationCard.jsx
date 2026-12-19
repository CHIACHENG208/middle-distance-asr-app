import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, Send, Smartphone } from 'lucide-react';
import {
  detectPushSupport,
  fetchPushStatus,
  getCurrentBrowserSubscription,
  sendSelfTestPush,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from '../../services/pushNotificationService';

export default function PushNotificationCard({ showToast }) {
  const [support] = useState(() => detectPushSupport());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [serverState, setServerState] = useState({
    configured: false,
    publicKey: '',
    tableMissing: false,
    subscribedCount: 0,
    error: '',
  });
  const [hasBrowserSub, setHasBrowserSub] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [status, browserSub] = await Promise.all([
        fetchPushStatus().catch((err) => ({
          configured: false,
          publicKey: '',
          tableMissing: false,
          subscribedCount: 0,
          error: err?.message || '無法連線推播服務',
        })),
        getCurrentBrowserSubscription().catch(() => null), // 唯讀檢查瀏覽器 SW 訂閱狀態，無支援時視同未訂閱
      ]);
      setServerState({ error: '', ...status });
      setHasBrowserSub(Boolean(browserSub));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleEnable = async () => {
    if (!serverState.publicKey) {
      showToast?.('系統尚未完成推播金鑰設定，請通知教練', 'error');
      return;
    }
    setBusy(true);
    try {
      await subscribeBrowserPush(serverState.publicKey);
      setHasBrowserSub(true);
      await load();
      showToast?.('已開啟手機推播通知！每天未回報或賽務更新時將自動提醒');
    } catch (err) {
      showToast?.(err?.message || '開啟通知失敗', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      await unsubscribeBrowserPush();
      setHasBrowserSub(false);
      await load();
      showToast?.('已關閉此裝置的手機推播通知');
    } catch (err) {
      showToast?.(err?.message || '關閉通知失敗', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    try {
      const res = await sendSelfTestPush();
      if (res.sent > 0) {
        showToast?.('已送出測試通知，請留意手機上方通知列！');
      } else {
        showToast?.('推播未送達，請嘗試重新開啟通知', 'error');
      }
    } catch (err) {
      showToast?.(err?.message || '測試通知發送失敗', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="field-sheet space-y-2.5 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-bold text-ink">
          <Bell className="h-4 w-4 text-track" />
          手機推播通知（PWA）
        </span>

        {loading ? (
          <span className="font-mono text-[0.6875rem] text-muted">檢查狀態中...</span>
        ) : !support.supported ? (
          <span className="rounded-xs border border-line bg-paper px-2 py-0.5 text-[0.6875rem] font-bold text-muted">
            {support.needsIosInstall ? '需先加入主畫面' : '此裝置不支援'}
          </span>
        ) : serverState.error ? (
          <button
            type="button"
            onClick={load}
            className="inline-flex h-8 items-center gap-1 rounded-xs border border-track/40 bg-track-tint px-2.5 text-[0.6875rem] font-bold text-track"
          >
            重試連線
          </button>
        ) : !serverState.configured || serverState.tableMissing ? (
          <span className="rounded-xs border border-sand/40 bg-sand-tint px-2 py-0.5 text-[0.6875rem] font-bold text-sand">
            {serverState.tableMissing ? '請先執行推播資料表 SQL' : '後端尚未設定推播金鑰'}
          </span>
        ) : hasBrowserSub ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleTest}
              className="inline-flex h-8 items-center gap-1 rounded-xs border border-line bg-paper px-2.5 font-bold text-ink hover:border-track disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 text-track" />
              測試通知
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDisable}
              className="inline-flex h-8 items-center gap-1 rounded-xs border border-line px-2.5 font-bold text-muted hover:text-track disabled:opacity-50"
            >
              <BellOff className="h-3.5 w-3.5" />
              關閉通知
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="inline-flex h-8 items-center gap-1.5 rounded-xs bg-track px-3 font-bold text-white hover:bg-track-dark disabled:opacity-50"
          >
            <Bell className="h-3.5 w-3.5" />
            {busy ? '啟用中...' : '開啟手機通知'}
          </button>
        )}
      </div>

      {serverState.error && (
        <div className="rounded-xs border border-track/40 bg-track-tint px-2.5 py-1.5 text-[0.6875rem] font-bold text-track">
          {serverState.error}
        </div>
      )}

      {support.needsIosInstall ? (
        <div className="flex items-start gap-2 rounded-xs border border-line bg-paper p-2.5 text-[0.6875rem] text-muted leading-relaxed">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-track" />
          <span>
            iPhone 需先於 Safari 點選下方 <strong>「分享」→「加入主畫面」</strong>，再從桌面「明德田徑」圖示開啟，即可開啟手機鎖屏推播通知。
          </span>
        </div>
      ) : (
        <p className="text-[0.6875rem] text-muted leading-relaxed">
          {hasBrowserSub
            ? '此裝置已開啟推播通知：晚上 20:00 若尚未填寫今日 20 秒回報，或教練發布比賽提醒時會通知你。'
            : '開啟後，手機可直接收到每日 20 秒回報提醒與教練發送的課表／比賽日通知（完全免費，免下載商店 App）。'}
        </p>
      )}
    </section>
  );
}
