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
      className="border-b border-line bg-surface px-4 py-2 text-xs text-ink"
    >
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-bold">
          {!isOnline ? (
            <>
              <WifiOff className="h-4 w-4 shrink-0 text-track" />
              <span>
                現在沒有網路。課表照樣看得到，填的先存在手機，有網路就會自己傳
                {pendingOfflineCount > 0 ? `（${pendingOfflineCount} 筆還沒傳）` : ''}
              </span>
            </>
          ) : (
            <>
              <CloudUpload className="h-4 w-4 shrink-0 text-track" />
              <span>有 {pendingOfflineCount} 筆還沒傳出去</span>
            </>
          )}
        </span>

        {isOnline && pendingOfflineCount > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={handleFlush}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xs border border-line bg-surface px-4 font-bold text-ink disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? '傳送中…' : '現在傳'}
          </button>
        )}
      </div>
    </div>
  );
}
