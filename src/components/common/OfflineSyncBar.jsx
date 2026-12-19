import React, { useEffect, useState } from 'react';
import { CloudUpload, RefreshCw, WifiOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export default function OfflineSyncBar() {
  const { pendingOfflineCount = 0, flushPendingOfflineMutations } = useApp();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  if (isOnline && !(pendingOfflineCount > 0)) return null;

  const handleFlush = async () => {
    if (!isOnline || syncing || !flushPendingOfflineMutations) return;
    setSyncing(true);
    try {
      await flushPendingOfflineMutations();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      role="status"
      className={`border-b px-4 py-2 text-xs ${
        !isOnline
          ? 'border-sand/40 bg-sand-tint text-ink'
          : 'border-turf/40 bg-turf-tint text-ink'
      }`}
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-bold">
          {!isOnline ? (
            <>
              <WifiOff className="h-4 w-4 shrink-0 text-sand" />
              <span>
                離線模式：課表與比賽日可照常查看，填寫回報會先存手機，有網路時自動傳送
                {pendingOfflineCount > 0 ? `（目前暫存 ${pendingOfflineCount} 筆）` : ''}
              </span>
            </>
          ) : (
            <>
              <CloudUpload className="h-4 w-4 shrink-0 text-turf" />
              <span>有 {pendingOfflineCount} 筆離線回報紀錄待傳送至雲端</span>
            </>
          )}
        </span>

        {isOnline && pendingOfflineCount > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={handleFlush}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-xs bg-turf px-2.5 font-bold text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? '傳送中...' : '立即傳送'}
          </button>
        )}
      </div>
    </div>
  );
}
