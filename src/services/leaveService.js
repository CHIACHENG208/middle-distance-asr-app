import { useCallback, useEffect, useState } from 'react';
import {
  getAccessToken,
  isSchemaMissingError,
  isSupabaseConfigured,
  supabase,
} from './supabaseClient';
import { normalizeLeaveList, normalizeLeaveLog } from '../features/calendar/leaveModel';

const LOCAL_LEAVE_KEY = 'mdjh_leave_logs_v1';
const LEAVE_EVENT = 'mdjh-leave-updated';
// 起始值：畫面一直開著時多久重讀一次、切回來時至少隔多久才重讀
const REFRESH_MS = 5 * 60 * 1000;
const REOPEN_GAP_MS = 20 * 1000;

let lastReadFailed = false;
let lastReadAt = 0;

/** 這筆請假還沒上傳，只存在這台裝置（沒接雲端的示範模式不算） */
export const isLeaveWaiting = (leave) => Boolean(isSupabaseConfigured) && String(leave?.id).startsWith('local-lv-');

function readLocalLeaves() {
  try {
    const raw = localStorage.getItem(LOCAL_LEAVE_KEY);
    return raw ? normalizeLeaveList(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function writeLocalLeaves(list) {
  const normalized = normalizeLeaveList(list);
  try {
    localStorage.setItem(LOCAL_LEAVE_KEY, JSON.stringify(normalized));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(LEAVE_EVENT));
    }
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

function mergeLeaveLists(cloudList, localList) {
  const byId = new Map();
  for (const item of normalizeLeaveList(localList)) {
    byId.set(item.id, item);
  }
  for (const item of normalizeLeaveList(cloudList)) {
    byId.set(item.id, item);
  }
  return normalizeLeaveList([...byId.values()]);
}

async function flushPendingLocalLeaves(athleteId = null) {
  if (!isSupabaseConfigured || !supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }
  const local = readLocalLeaves();
  const pending = local.filter(
    (l) =>
      String(l.id).startsWith('local-lv-') &&
      l.status !== 'cancelled' &&
      (!athleteId || String(l.athleteId) === String(athleteId))
  );
  if (pending.length === 0) return;

  await getAccessToken();
  let updated = [...local];
  for (const item of pending) {
    const { data, error } = await supabase
      .from('athlete_leave_logs')
      .insert({
        athlete_id: item.athleteId,
        leave_type: item.leaveType,
        start_date: item.startDate,
        end_date: item.endDate,
        reason: item.reason,
        status: item.status,
        created_by: item.createdBy,
      })
      .select('*')
      .single();
    if (!error && data) {
      const saved = normalizeLeaveLog(data);
      if (saved) {
        updated = updated.map((l) => (l.id === item.id ? saved : l));
      }
    }
  }
  writeLocalLeaves(updated);
}

export async function fetchLeaveLogs({ athleteId = null } = {}) {
  const local = readLocalLeaves();
  if (!isSupabaseConfigured || !supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    lastReadFailed = Boolean(isSupabaseConfigured && supabase);
    return athleteId ? local.filter((l) => l.athleteId === athleteId) : local;
  }

  lastReadAt = Date.now();
  await getAccessToken();
  await flushPendingLocalLeaves(athleteId).catch(() => {}); // 背景補送失敗留在佇列下次重試

  let query = supabase
    .from('athlete_leave_logs')
    .select('*')
    .order('start_date', { ascending: false })
    .limit(500);
  if (athleteId) {
    query = query.eq('athlete_id', athleteId);
  }

  const { data, error } = await query;
  lastReadFailed = Boolean(error);
  if (error) {
    const latestLocal = readLocalLeaves();
    return athleteId ? latestLocal.filter((l) => l.athleteId === athleteId) : latestLocal;
  }

  const cloudNormalized = normalizeLeaveList(data || []);
  const latestLocal = readLocalLeaves();
  const localOnly = latestLocal.filter((l) => String(l.id).startsWith('local-lv-'));
  const merged = mergeLeaveLists(cloudNormalized, localOnly);
  if (!athleteId) {
    writeLocalLeaves(merged);
  }
  return athleteId ? merged.filter((l) => l.athleteId === athleteId) : merged;
}

export async function createLeaveLog({
  athleteId,
  leaveType = 'personal',
  startDate,
  endDate,
  reason = '',
  createdBy = 'athlete',
  status = createdBy === 'coach' ? 'approved' : 'pending',
}) {
  const tempId = `local-lv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const draft = normalizeLeaveLog({
    id: tempId,
    athleteId,
    leaveType,
    startDate,
    endDate: endDate || startDate,
    reason,
    createdBy,
    status,
  });
  if (!draft) throw new Error('請假日期或選手資料不完整');

  const existing = readLocalLeaves();
  writeLocalLeaves([draft, ...existing]);

  if (!isSupabaseConfigured || !supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return { record: draft, synced: false, errorMessage: '' };
  }

  // 寫入前先確認 JWT 新鮮度，避免超過 1 小時後報 401/RLS 失敗
  await getAccessToken().catch(() => null); // 拿不到就照送，失敗會留在這台，下面會講

  const tryInsert = () =>
    supabase
      .from('athlete_leave_logs')
      .insert({
        athlete_id: draft.athleteId,
        leave_type: draft.leaveType,
        start_date: draft.startDate,
        end_date: draft.endDate,
        reason: draft.reason,
        status: draft.status,
        created_by: draft.createdBy,
      })
      .select('*')
      .single();

  let { data, error } = await tryInsert();
  if (error && (String(error.code) === '42501' || String(error.message || '').includes('JWT'))) {
    await getAccessToken({ forceRefresh: true });
    ({ data, error } = await tryInsert());
  }

  if (error) {
    if (isSchemaMissingError(error)) {
      return {
        record: draft,
        synced: false,
        errorMessage: '請假先存在手機，教練那邊還看不到。跟教練說一聲',
      };
    }
    return {
      record: draft,
      synced: false,
      errorMessage: '還沒上傳。先存在手機，連上網路會自動傳',
    };
  }

  const saved = normalizeLeaveLog(data) || draft;
  const replaced = readLocalLeaves().map((l) => (l.id === tempId ? saved : l));
  writeLocalLeaves(replaced);
  return { record: saved, synced: true, errorMessage: '' };
}

export async function updateLeaveStatus(leaveId, status) {
  const nextStatus = ['pending', 'approved', 'cancelled'].includes(status) ? status : 'cancelled';
  const setLocal = (value) =>
    writeLocalLeaves(readLocalLeaves().map((l) => (l.id === leaveId ? { ...l, status: value } : l)));

  if (!isSupabaseConfigured || !supabase || String(leaveId).startsWith('local-lv-')) {
    setLocal(nextStatus);
    return true;
  }
  // 沒存進資料庫就不改畫面，不然教練以為同意了，選手那邊還在等
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  await getAccessToken();
  const { data, error } = await supabase
    .from('athlete_leave_logs')
    .update({ status: nextStatus })
    .eq('id', leaveId)
    .select('id');

  // 沒有權限時資料庫不會報錯，只會改到 0 筆
  if (error || !data?.length) return false;
  setLocal(nextStatus);
  return true;
}

export async function cancelLeaveLog(leaveId) {
  return updateLeaveStatus(leaveId, 'cancelled');
}

export function useLeaveLogs({ athleteId = null } = {}) {
  const [leaves, setLeaves] = useState(() => {
    const all = readLocalLeaves();
    return athleteId ? all.filter((l) => l.athleteId === athleteId) : all;
  });

  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    const list = await fetchLeaveLogs({ athleteId });
    setFailed(lastReadFailed);
    setLeaves((prev) => (JSON.stringify(prev) === JSON.stringify(list) ? prev : list)); // 內容一樣就不換，畫面不用重算
    return list;
  }, [athleteId]);

  useEffect(() => {
    reload();
    if (typeof window === 'undefined') return undefined;
    const onLocalSync = () => {
      const all = readLocalLeaves();
      setLeaves(athleteId ? all.filter((l) => l.athleteId === athleteId) : all);
    };
    window.addEventListener(LEAVE_EVENT, onLocalSync);
    window.addEventListener('online', reload);
    // iPad 常常整天開著同一頁：切回來就重讀，一直開著也定時重讀
    const refresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastReadAt > REOPEN_GAP_MS) reload().catch(() => null); // 背景重讀失敗就留著上次的名單，下次再讀
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
      window.removeEventListener(LEAVE_EVENT, onLocalSync);
      window.removeEventListener('online', reload);
    };
  }, [athleteId, reload]);

  return { leaves, reload, failed };
}
