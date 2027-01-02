/**
 * 操場弱訊號離線同步重試佇列 (P0-5)
 * 當網路不穩導致選手回報或完訓寫入 Supabase 失敗時，自動排入 localStorage 佇列，
 * 並在恢復連線 (online) 或重新開啟 App 時自動補送，且防止 refreshFromCloud 覆蓋未同步回報。
 */

import { applyCheckToAthlete } from '../features/checkin/dailyChecks';
import { SAVE_WAIT_MS, withDeadline } from './deadline';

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

/** 這一筆是誰填的：'athlete:編號' 或 'coach:帳號'。登出後資料留著，只在同一個人登入時才顯示和補送 */
export function queueOwnerOf(session, coachProfile) {
  if (session?.role === 'athlete' && session.athleteId) return `athlete:${session.athleteId}`;
  if (session?.role === 'coach') return `coach:${coachProfile?.username || session.name || ''}`;
  return '';
}

function ownedBy(item, owner) {
  if (!owner) return false;
  if (item.owner) return item.owner === owner;
  // 舊版存的沒有寫是誰：只有教練代填的會帶選手資料，其他都是選手本人填的
  return owner.startsWith('coach:') ? Boolean(item.athletePatch) : owner === `athlete:${item.athleteId}`;
}

/** 這個人還沒送出的 */
export const queueOf = (owner) => readOfflineQueue().filter((item) => ownedBy(item, owner));

/** 同一天重新送出、已經存好了：把更早排隊的那份拿掉，不然補送時舊的會蓋掉新的。回傳舊的留言 */
export function dropQueuedCheckin(logId) {
  const queue = readOfflineQueue();
  const isOld = (item) => item.type === 'checkin' && item.log?.id === logId;
  const old = queue.filter(isOld);
  if (old.length) writeOfflineQueue(queue.filter((item) => !isOld(item)));
  return old.map((item) => item.note).filter((note) => note !== undefined).pop();
}

/** 還沒上傳的痛點，格式和雲端讀回來的一樣 */
export function pendingPain(athleteId) {
  return readOfflineQueue()
    .filter((item) => item.type === 'pain' && item.athleteId === athleteId)
    .flatMap((item) => item.entries.map((e) => ({
      id: e.id, athleteId, date: item.date, siteCode: e.siteCode, siteLabel: e.siteLabel, side: e.side, painTypes: e.painTypes || [], nrs: Number(e.nrs), timing: e.timing, unsynced: true,
    })));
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
      .filter((item) => item.athleteId === ath.id)
      .map((item) => (item.type === 'precheck' || item.type === 'dailyCheck' ? item.row : item.type === 'checkin' && item.redflagLog?.hooperRaw ? item.redflagLog : null))
      .filter(Boolean)
      .reduce((acc, row) => applyCheckToAthlete(acc, row), ath)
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
export function flushOfflineQueue(handlers = {}, owner) {
  if (!activeFlush) {
    activeFlush = runFlush(handlers, owner).finally(() => {
      activeFlush = null;
    });
  }
  return activeFlush;
}

async function runFlush(handlers, owner) {
  // 給了 owner 就只送這個人填的，別人的留著等本人登入
  const mine = () => (owner === undefined ? readOfflineQueue() : queueOf(owner));
  let flushed = 0;
  for (const item of mine()) {
    const handler = handlers[item.type];
    // 不認得的類型可能是新版 App 存的，留著，不丟棄
    if (typeof handler !== 'function') continue;
    let sent = false;
    try {
      await withDeadline(handler(item), SAVE_WAIT_MS * 2); // 一筆要寫好幾張表，卡住時不能擋住開站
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
  return { flushed, remaining: mine().length };
}
