/**
 * 測驗日批次登錄與專項檢測紀錄服務 (P1-1)
 * 優先寫入 Supabase assessment_logs，若尚未執行 v3.0 SQL 則同步鏡像於 athletes.telemetry.assessmentHistory
 */
import { isSchemaMissingError, isUuid, supabase } from './supabaseClient';
import { toTaipeiDateKey } from '../utils/taipeiDate';

export async function saveAssessmentLogsCloud(records = []) {
  if (!supabase || !Array.isArray(records) || records.length === 0) {
    return { savedToTable: false, count: 0 };
  }
  const rows = records
    .filter((r) => isUuid(r.athleteId))
    .map((r) => ({
      athlete_id: r.athleteId,
      assessed_at: r.assessedAt || new Date().toISOString(),
      test_type: r.testType,
      equipment_meta: r.equipmentMeta || {},
      raw_payload: r.rawPayload || {},
      computed_metrics: r.computedMetrics || {},
      is_valid: r.isValid !== false,
    }));

  if (rows.length === 0) return { savedToTable: false, count: 0 };

  const { error } = await supabase.from('assessment_logs').insert(rows);
  if (!error) return { savedToTable: true, count: rows.length };
  if (isSchemaMissingError(error)) return { savedToTable: false, schemaPending: true, count: 0 };
  throw error;
}

export async function fetchAthleteAssessmentsCloud(athleteId, testType = null, limit = 30) {
  if (!supabase || !isUuid(athleteId)) return [];
  let q = supabase
    .from('assessment_logs')
    .select('*')
    .eq('athlete_id', athleteId)
    .is('deleted_at', null)
    .order('assessed_at', { ascending: true })
    .limit(limit);
  if (testType) q = q.eq('test_type', testType);

  const { data, error } = await q;
  if (error) {
    if (isSchemaMissingError(error)) return [];
    throw error;
  }
  return (data || []).map((row) => ({
    id: row.id,
    athleteId: row.athlete_id,
    date: toTaipeiDateKey(row.assessed_at),
    testType: row.test_type,
    equipmentMeta: row.equipment_meta || {},
    rawPayload: row.raw_payload || {},
    computedMetrics: row.computed_metrics || {},
    isValid: row.is_valid !== false,
  }));
}

/**
 * 解析由 Excel / Google Sheets 複製貼上的批次測驗文字
 * 每行支援格式：「姓名<Tab/逗號>數值」或「班級座號<Tab/逗號>姓名<Tab/逗號>數值」
 */
export function parseBatchPasteText(rawText = '', athletes = []) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const bySeat = new Map();
  const byName = new Map();
  for (const ath of athletes) {
    if (ath.classSeat) bySeat.set(String(ath.classSeat).trim(), ath);
    if (ath.name) byName.set(String(ath.name).trim(), ath);
  }

  const matched = {};
  let unmatchedCount = 0;

  for (const line of lines) {
    const cols = line.split(/[\t,，]+/).map((c) => c.trim()).filter(Boolean);
    if (cols.length < 2) continue;

    let ath = bySeat.get(cols[0]) || byName.get(cols[0]);
    let val = cols[1];
    if (!ath && cols.length >= 3) {
      ath = byName.get(cols[1]) || bySeat.get(cols[1]);
      val = cols[2];
    } else if (ath && cols.length >= 3 && byName.get(cols[1])?.id === ath.id) {
      val = cols[2];
    }

    if (ath && val) {
      matched[ath.id] = val;
    } else {
      unmatchedCount += 1;
    }
  }

  return { matched, matchedCount: Object.keys(matched).length, unmatchedCount };
}
