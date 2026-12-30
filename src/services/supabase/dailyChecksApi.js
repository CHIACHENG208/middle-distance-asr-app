/** 每日身體問卷表（daily_redflag_logs）的讀寫 */
import { mergeDailyCheck, toDbFields } from '../../features/checkin/dailyChecks';
import { toNumberOrNull } from '../../utils/nullableNumber';
import { addDaysToDateKey, todayTaipei } from '../../utils/taipeiDate';
import { isSchemaMissingError, isUuid, supabase } from './core';
import { DEFAULT_TEAM_LOG_LOOKBACK_DAYS } from './lookback';

/**
 * BUG-P0-3：寫入每日 30 秒 Hooper 與五大局部紅旗篩檢表 (daily_redflag_logs)
 * 若尚未執行 v3.0 migration，自動靜默降級不阻斷選手送出。
 */
export async function saveDailyRedFlagLog(
  athleteId,
  {
    logDate = todayTaipei(),
    hooperRaw = {},
    hooperTotal = null,
    redflags = {},
    triageLevel = 'green',
    overrideAction = null,
  } = {}
) {
  if (!supabase || !isUuid(athleteId)) return null;
  // 每天只有一列，練前與練後會各寫一次：先讀再合併，避免練後蓋掉練前的答案或警訊
  const { data: existing, error: readError } = await supabase
    .from('daily_redflag_logs')
    .select('hooper_raw, hooper_total, redflags, triage_level, override_action')
    .eq('athlete_id', athleteId)
    .eq('log_date', logDate)
    .is('deleted_at', null)
    .maybeSingle();
  if (readError) {
    if (isSchemaMissingError(readError)) return null;
    throw readError;
  }
  const incoming = toDbFields({
    hooperRaw,
    hooperTotal: toNumberOrNull(hooperTotal),
    redflags,
    triageLevel,
    overrideAction,
  });
  const row = { athlete_id: athleteId, log_date: logDate, ...mergeDailyCheck(existing, incoming) };
  const { data, error } = await supabase
    .from('daily_redflag_logs')
    .upsert(row, { onConflict: 'athlete_id,log_date' })
    .select()
    .single();
  if (error) {
    if (isSchemaMissingError(error)) return null;
    throw error;
  }
  return data;
}

/**
 * 讀取近 60 天的每日身體問卷（四題、疼痛題、身體警訊）；練前問卷的個人平常值需要 28 天以上。
 * 選手帳號不能改 athletes 列，警訊只寫在這張表；教練端一定要讀這裡才看得到。
 */
export async function fetchRecentDailyChecks(days = DEFAULT_TEAM_LOG_LOOKBACK_DAYS) {
  if (!supabase) return [];
  const from = addDaysToDateKey(todayTaipei(), -(days - 1));
  const PAGE = 900; // Supabase 單次最多 1000 列；49 人 × 60 天會超過，必須分頁
  const rows = [];
  for (let page = 0; ; page += 1) {
    const { data, error } = await supabase
      .from('daily_redflag_logs')
      .select('athlete_id, log_date, hooper_raw, redflags, triage_level')
      .gte('log_date', from)
      .is('deleted_at', null)
      .order('log_date', { ascending: false })
      .order('athlete_id', { ascending: true })
      .range(page * PAGE, (page + 1) * PAGE - 1);
    if (error) {
      if (isSchemaMissingError(error)) return [];
      throw error;
    }
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}
