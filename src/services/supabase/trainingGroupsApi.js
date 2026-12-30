/** 訓練組別表（training_groups）的讀寫 */
import { normalizeTrainingGroup } from '../../data/defaultGroups';
import { isSchemaMissingError, supabase } from './core';

export async function fetchTrainingGroups() {
  if (!supabase) return { groups: null, schemaReady: false };
  const { data, error } = await supabase
    .from('training_groups')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) {
    if (isSchemaMissingError(error)) {
      return { groups: null, schemaReady: false };
    }
    throw error;
  }
  return {
    groups: (data || []).map((g, idx) => normalizeTrainingGroup(g, idx + 1)),
    schemaReady: true,
  };
}

export async function upsertTrainingGroup(group) {
  if (!supabase) return null;
  const norm = normalizeTrainingGroup(group);
  const { data, error } = await supabase
    .from('training_groups')
    .upsert(norm, { onConflict: 'id' })
    .select()
    .single();
  if (error) throw error;
  return normalizeTrainingGroup(data);
}

export async function deleteTrainingGroupDb(groupId) {
  if (!supabase) return;
  const { error } = await supabase.from('training_groups').delete().eq('id', groupId);
  if (error) throw error;
}
