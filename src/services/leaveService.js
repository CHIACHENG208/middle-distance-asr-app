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
    return athleteId ? local.filter((l) => l.athleteId === athleteId) : local;
  }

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
  await getAccessToken();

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
        errorMessage: '雲端請假資料表尚未建立，已暫存手機（請通知教練執行 v6.0 SQL）',
      };
    }
    return {
      record: draft,
      synced: false,
      errorMessage: `已暫存手機，但雲端同步失敗（${error.message || '權限不足'}），請重新登入後再試`,
    };
  }

  const saved = normalizeLeaveLog(data) || draft;
  const replaced = readLocalLeaves().map((l) => (l.id === tempId ? saved : l));
  writeLocalLeaves(replaced);
  return { record: saved, synced: true, errorMessage: '' };
}

export async function updateLeaveStatus(leaveId, status) {
  const nextStatus = ['pending', 'approved', 'cancelled'].includes(status) ? status : 'cancelled';
  const updatedLocal = readLocalLeaves().map((l) =>
    l.id === leaveId ? { ...l, status: nextStatus } : l
  );
  writeLocalLeaves(updatedLocal);

  if (
    !isSupabaseConfigured ||
    !supabase ||
    String(leaveId).startsWith('local-lv-') ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  ) {
    return true;
  }

  await getAccessToken();
  const { error } = await supabase
    .from('athlete_leave_logs')
    .update({ status: nextStatus })
    .eq('id', leaveId);

  if (error && !isSchemaMissingError(error)) {
    return false;
  }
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

  const reload = useCallback(async () => {
    const list = await fetchLeaveLogs({ athleteId });
    setLeaves(list);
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
    return () => {
      window.removeEventListener(LEAVE_EVENT, onLocalSync);
      window.removeEventListener('online', reload);
    };
  }, [athleteId, reload]);

  return { leaves, reload };
}
