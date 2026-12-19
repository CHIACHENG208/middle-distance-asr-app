import { useCallback, useEffect, useState } from 'react';
import { isSchemaMissingError, isSupabaseConfigured, supabase } from './supabaseClient';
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

export async function fetchLeaveLogs({ athleteId = null } = {}) {
  const local = readLocalLeaves();
  if (!isSupabaseConfigured || !supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return athleteId ? local.filter((l) => l.athleteId === athleteId) : local;
  }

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
    if (isSchemaMissingError(error)) {
      return athleteId ? local.filter((l) => l.athleteId === athleteId) : local;
    }
    return athleteId ? local.filter((l) => l.athleteId === athleteId) : local;
  }

  const cloudNormalized = normalizeLeaveList(data || []);
  const localOnly = local.filter((l) => String(l.id).startsWith('local-lv-'));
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
  status = 'approved',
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
    return { record: draft, synced: false };
  }

  const { data, error } = await supabase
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

  if (error) {
    if (isSchemaMissingError(error)) {
      return { record: draft, synced: false };
    }
    return { record: draft, synced: false };
  }

  const saved = normalizeLeaveLog(data) || draft;
  const replaced = readLocalLeaves().map((l) => (l.id === tempId ? saved : l));
  writeLocalLeaves(replaced);
  return { record: saved, synced: true };
}

export async function cancelLeaveLog(leaveId) {
  const updatedLocal = readLocalLeaves().map((l) =>
    l.id === leaveId ? { ...l, status: 'cancelled' } : l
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

  const { error } = await supabase
    .from('athlete_leave_logs')
    .update({ status: 'cancelled' })
    .eq('id', leaveId);

  if (error && !isSchemaMissingError(error)) {
    return false;
  }
  return true;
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
