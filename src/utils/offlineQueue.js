/**
 * 操場弱訊號離線同步重試佇列 (P0-5)
 * 當網路不穩導致選手回報或完訓寫入 Supabase 失敗時，自動排入 localStorage 佇列，
 * 並在恢復連線 (online) 或重新開啟 App 時自動補送，且防止 refreshFromCloud 覆蓋未同步回報。
 */

import { applyCheckToAthlete } from '../features/checkin/dailyChecks';

const QUEUE_KEY = 'mdjh_offline_mutation_queue_v1';

export function readOfflineQueue() {
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue) {
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
}

export function clearOfflineQueue() {
  try {
    window.localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore storage access errors
  }
}

export function enqueueOfflineMutation(mutation) {
  const queue = readOfflineQueue();
  const item = {
    queueId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    enqueuedAt: new Date().toISOString(),
    attempts: 0,
    ...mutation,
  };
  const next = [...queue, item];
  writeOfflineQueue(next);
  return next;
}

/**
 * 將尚未補送成功的本機回報紀錄合併回雲端選手列表，避免 refreshFromCloud 洗掉離線資料
 */
export function mergePendingCheckinsIntoAthletes(cloudAthletes = [], queue = readOfflineQueue()) {
  if (!Array.isArray(queue) || queue.length === 0) return cloudAthletes;
  // 尚未送出的練前問卷先套回本機，重新整理後才不會又叫選手重填
  const athletes = cloudAthletes.map((ath) =>
    queue
      .filter((item) => item.type === 'precheck' && item.athleteId === ath.id)
      .reduce((acc, item) => applyCheckToAthlete(acc, item.row), ath)
  );
  const checkinsByAth = new Map();
  const redflagsByAth = new Map();
  for (const item of queue) {
    if (item.type === 'checkin' && item.athleteId && item.log) {
      const list = checkinsByAth.get(item.athleteId) || [];
      list.push(item.log);
      checkinsByAth.set(item.athleteId, list);
      const flags = item.redflagLog?.redflags || item.athletePatch?.specialtyMetrics?.redflags;
      if (flags) redflagsByAth.set(item.athleteId, flags);
    }
  }
  if (checkinsByAth.size === 0) return athletes;

  return athletes.map((ath) => {
    const pendingLogs = checkinsByAth.get(ath.id);
    if (!pendingLogs || pendingLogs.length === 0) return ath;
    const existingIds = new Set((ath.trainingLog || []).map((l) => l.id));
    const missing = pendingLogs.filter((pl) => !existingIds.has(pl.id));
    const pendingRedflags = redflagsByAth.get(ath.id);
    if (missing.length === 0 && !pendingRedflags) return ath;
    return {
      ...ath,
      trainingLog: [...(ath.trainingLog || []), ...missing].sort((a, b) =>
        String(a.date || '').localeCompare(String(b.date || ''))
      ),
      ...(pendingRedflags
        ? {
            redflags: pendingRedflags,
            specialtyMetrics: {
              ...(ath.specialtyMetrics || {}),
              redflags: pendingRedflags,
            },
          }
        : {}),
    };
  });
}

/**
 * 逐筆補送佇列中待同步的變更，成功者移除，失敗者保留等待下次重試
 */
let activeFlush = null;

/** 同時被呼叫兩次時共用同一次補送，避免同一筆送兩遍 */
export function flushOfflineQueue(handlers = {}) {
  if (!activeFlush) {
    activeFlush = runFlush(handlers).finally(() => {
      activeFlush = null;
    });
  }
  return activeFlush;
}

async function runFlush(handlers) {
  let flushed = 0;
  for (const item of readOfflineQueue()) {
    const handler = handlers[item.type];
    // 不認得的類型可能是新版 App 存的，留著，不丟棄
    if (typeof handler !== 'function') continue;
    let sent = false;
    try {
      await handler(item);
      sent = true;
      flushed += 1;
    } catch {
      // 失敗留在佇列，下次重試
    }
    // 每處理一筆就重讀佇列，只動這一筆；補送期間新增的回報才不會被蓋掉（U6）
    writeOfflineQueue(
      readOfflineQueue().flatMap((q) => {
        if (q.queueId !== item.queueId) return [q];
        return sent ? [] : [{ ...q, attempts: (q.attempts || 0) + 1 }];
      })
    );
  }
  return { flushed, remaining: readOfflineQueue().length };
}
