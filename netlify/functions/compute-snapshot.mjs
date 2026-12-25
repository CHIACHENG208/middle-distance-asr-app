import { assertCanAccessAthlete, jsonRes, verifyCaller } from './_lib/verifyCaller.mjs';
import { todayTaipeiServer } from './_lib/webPushHelper.mjs';
import { computeAthleteServerSnapshot } from './_engine/snapshotEngine.mjs';

/**
 * 後端黑箱運算快照端點（POST /api/compute-snapshot）
 * 計算選手最新 PMC／三軌 EWMA／負荷風險區間，並寫入 public.athlete_computed_snapshots。
 */
export default async function handler(req) {
  if (req.method !== 'POST') return jsonRes(405, { error: 'Method Not Allowed' });

  const caller = await verifyCaller(req);
  if (!caller.ok) {
    return jsonRes(caller.status || 401, { error: caller.error || '未提供有效憑證', code: caller.code });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonRes(400, { error: '無效的 JSON 請求' });
  }

  const athleteId = String(body?.athleteId || '').trim();
  if (!athleteId) return jsonRes(400, { error: '缺少選手識別碼' });

  const canAccess = await assertCanAccessAthlete(caller, athleteId, { allowPhysio: true });
  if (!canAccess) {
    return jsonRes(403, { error: '無權限讀取或計算此選手之快照' });
  }

  try {
    const supabase = caller.adminDb;
    const [{ data: athleteRow, error: athErr }, { data: dbLogs, error: logErr }] = await Promise.all([
      supabase.from('athletes').select('id, sex, age, main_event, telemetry').eq('id', athleteId).maybeSingle(),
      supabase
        .from('training_logs')
        .select('*')
        .eq('athlete_id', athleteId)
        .is('deleted_at', null)
        .order('log_date', { ascending: true }),
    ]);

    if (athErr || logErr) {
      console.error('[compute-snapshot] db query error:', athErr?.code || logErr?.code);
      return jsonRes(500, { error: '讀取訓練資料失敗，請稍後再試' });
    }
    if (!athleteRow) {
      return jsonRes(404, { error: '找不到指定選手資料' });
    }

    const asOfDate = String(body?.asOfDate || '').slice(0, 10) || todayTaipeiServer();
    const snapshot = computeAthleteServerSnapshot({
      athlete: athleteRow,
      logs: dbLogs || [],
      asOfDate,
    });

    let persisted = false;
    const { error: upsertErr } = await supabase.from('athlete_computed_snapshots').upsert(
      {
        athlete_id: athleteId,
        snapshot_date: snapshot.snapshotDate,
        engine_version: snapshot.engineVersion,
        metrics: snapshot.metrics,
        computed_at: new Date().toISOString(),
      },
      { onConflict: 'athlete_id,snapshot_date' }
    );
    if (!upsertErr) {
      persisted = true;
    } else if (upsertErr.code !== '42P01' && upsertErr.code !== 'PGRST205') {
      console.error('[compute-snapshot] snapshot upsert error:', upsertErr.code);
    }

    return jsonRes(200, {
      ok: true,
      persisted,
      snapshot,
    });
  } catch (err) {
    console.error('[compute-snapshot] internal error:', err?.message || 'unknown');
    return jsonRes(500, { error: '後端快照運算失敗，請稍後再試' });
  }
}
