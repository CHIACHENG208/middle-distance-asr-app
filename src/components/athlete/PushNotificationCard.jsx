import { useCallback, useEffect, useState } from 'react';
import {
  detectPushSupport,
  fetchPushStatus,
  getCurrentBrowserSubscription,
  sendSelfTestPush,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
} from '../../services/pushNotificationService';

const BTN = 'h-11 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink disabled:opacity-40';

export default function PushNotificationCard({ showToast, quiet = false }) {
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
          error: err?.message || '現在連不上',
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
      showToast?.('通知還沒設定好，跟教練說一聲', 'error');
      return;
    }
    setBusy(true);
    try {
      await subscribeBrowserPush(serverState.publicKey);
      setHasBrowserSub(true);
      await load();
      showToast?.('通知開好了');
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
      showToast?.('這台裝置的通知關掉了');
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
        showToast?.('傳出去了，看一下手機上方');
      } else {
        showToast?.('沒有送到，把通知關掉再開一次', 'error');
      }
    } catch (err) {
      showToast?.(err?.message || '沒有送出去，等一下再試', 'error');
    } finally {
      setBusy(false);
    }
  };

  // 選手端用 quiet：系統還沒開通或手機不支援時，選手也做不了什麼，就不顯示
  const blocked = support.needsIosInstall ? '' : !support.supported ? '這台裝置不支援通知。' : serverState.error ? '' : !serverState.configured ? '還沒在 Netlify 設定通知金鑰。' : serverState.tableMissing ? '還沒在 Supabase 建立通知用的資料表。' : '';
  if (quiet && (loading || blocked)) return null;

  return (
    <section data-guide="push" className="field-sheet space-y-3 p-4 text-sm">
      <div>
        <h2 className="band-top mb-3 text-base font-black text-ink">手機通知</h2>
        <p className="text-muted">
          {support.needsIosInstall
            ? 'iPhone 要先加到主畫面：用 Safari 打開，按「分享」，再按「加入主畫面」，從桌面的圖示打開就能開通知。'
            : loading
              ? '讀取中…'
              : blocked || (serverState.error
                ? '現在連不上，晚一點再試。'
                : hasBrowserSub
                  ? '已經開了。晚上 8 點還沒填回報，或教練發比賽提醒時會通知你。'
                  : '晚上 8 點還沒填回報，或教練發比賽提醒時，手機會跳出來。')}
        </p>
      </div>
      {!loading && !blocked && !support.needsIosInstall && (
        <div className="flex flex-wrap gap-2">
          {serverState.error ? (
            <button type="button" onClick={load} className={BTN}>再試一次</button>
          ) : hasBrowserSub ? (
            <>
              <button type="button" disabled={busy} onClick={handleTest} className={BTN}>傳一則試試看</button>
              <button type="button" disabled={busy} onClick={handleDisable} className="link-text h-11 px-3 font-bold text-muted hover:text-track disabled:opacity-40">關掉</button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={handleEnable} className="h-11 rounded-xs bg-track px-6 font-bold text-white disabled:opacity-40">{busy ? '開啟中…' : '開啟通知'}</button>
          )}
        </div>
      )}
    </section>
  );
}
