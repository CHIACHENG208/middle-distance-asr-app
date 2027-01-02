import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRaceMeets, keepCloudMeet, MeetConflictError, saveRaceMeet } from '../../../services/raceDayService';

const WAIT_MS = 800;

/**
 * 比賽資料的讀寫。畫面先更新，停止操作 0.8 秒後存檔；離開頁面、切到別的 App 前會把還沒存的送出。
 * 同一場比賽的存檔會排隊，後面的修改不會被前面的回應蓋掉。
 * status：'' | 'saving' | 'saved' | 'error' | 'conflict'
 */
export default function useMeetStore({ editor = 'coach', onSaved } = {}) {
  const [meets, setMeets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({});
  const pending = useRef(new Map()); // id → 還沒送出的最新內容
  const timers = useRef(new Map());
  const running = useRef(new Set());
  const versions = useRef(new Map()); // id → 雲端版本（updated_at）
  const alive = useRef(true);
  const saved = useRef(onSaved);
  saved.current = onSaved;

  const mark = useCallback((id, state, extra = {}) => {
    if (alive.current) setStatus((prev) => ({ ...prev, [id]: { state, ...extra } }));
  }, []);

  const flush = useCallback(async (id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    if (running.current.has(id)) return;
    running.current.add(id);
    try {
      while (pending.current.has(id)) {
        const next = pending.current.get(id);
        pending.current.delete(id);
        mark(id, 'saving');
        try {
          const row = await saveRaceMeet({ ...next, updated_by: editor }, { base: versions.current.get(id) || '' });
          versions.current.set(id, row.updated_at);
          if (alive.current) {
            setMeets((prev) => prev.map((m) => (m.id === id ? { ...m, updated_at: row.updated_at, dayPlanLocalOnly: Boolean(row.dayPlanLocalOnly) } : m)));
          }
          if (!pending.current.has(id)) mark(id, 'saved');
          saved.current?.(row);
        } catch (err) {
          // 這段時間若又有新修改，留新的那份
          if (!pending.current.has(id)) pending.current.set(id, next);
          if (err instanceof MeetConflictError) mark(id, 'conflict', { latest: err.latest });
          else mark(id, 'error', { message: err.message });
          break;
        }
      }
    } finally {
      running.current.delete(id);
    }
  }, [editor, mark]);

  const flushAll = useCallback(() => [...pending.current.keys()].forEach((id) => flush(id)), [flush]);

  useEffect(() => {
    alive.current = true;
    fetchRaceMeets()
      .then((list) => {
        if (!alive.current) return;
        list.forEach((m) => versions.current.set(m.id, m.unsynced ? m.unsynced.base : m.updated_at));
        setMeets(list.map(({ unsynced: _unsynced, ...m }) => m));
        // 上次還沒上傳的，接著傳
        list.filter((m) => m.unsynced).forEach(({ unsynced: _unsynced, ...m }) => {
          pending.current.set(m.id, m);
          flush(m.id);
        });
      })
      .finally(() => alive.current && setLoading(false));
    const onHide = () => document.visibilityState === 'hidden' && flushAll();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushAll);
    window.addEventListener('online', flushAll);
    return () => {
      alive.current = false;
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushAll);
      window.removeEventListener('online', flushAll);
      flushAll();
    };
  }, [flush, flushAll]);

  /** 改一場比賽。now＝不等 0.8 秒，馬上存 */
  const update = useCallback((next, { now = false } = {}) => {
    setMeets((prev) => (prev.some((m) => m.id === next.id) ? prev.map((m) => (m.id === next.id ? next : m)) : [next, ...prev]));
    pending.current.set(next.id, next);
    clearTimeout(timers.current.get(next.id));
    if (now) return flush(next.id);
    timers.current.set(next.id, setTimeout(() => flush(next.id), WAIT_MS));
    return undefined;
  }, [flush]);

  const forget = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    pending.current.delete(id);
    versions.current.delete(id);
    setMeets((prev) => prev.filter((m) => m.id !== id));
  }, []);

  /** 別人改過：用雲端的，或用我的蓋過去 */
  const resolve = useCallback((id, mine) => {
    const latest = status[id]?.latest;
    if (!latest) return;
    versions.current.set(id, latest.updated_at);
    if (mine) {
      flush(id);
      return;
    }
    pending.current.delete(id);
    keepCloudMeet(latest);
    setMeets((prev) => prev.map((m) => (m.id === id ? latest : m)));
    mark(id, '');
  }, [flush, mark, status]);

  return { meets, loading, status, update, forget, resolve, retry: flush };
}
