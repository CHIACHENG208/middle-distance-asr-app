/**
 * 把 App 現有資料整理成今日狀態分的輸入。找不到就留空，不補值。
 * 上一堂反應（B）取最近 4 天內、有對應課表的練後回報；沒有就不計分，
 * 而且 C、D 等級只會請教練先問選手，不會直接建議減量。
 */
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { toNumberOrNull as num } from '../../utils/nullableNumber';
import { collectMorningReadings } from './hrvMonitor';
import { readWatch } from './watchSignals';
import { completionPctOf } from '../../features/checkin/sessionResult';
import { REQUIREMENTS } from './statusScore';
import { boneCheckEntries } from '../../features/pain/painModel';

function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
const mean = (values) => values.reduce((s, v) => s + v, 0) / values.length;

/** 今天以前的練前問卷，每天一筆；四題不全的不採用。練後才答的四題不能混進來當「平常」 */
function answersByDate(preChecks) {
  const map = new Map();
  for (const c of preChecks) {
    const answers = { fatigue: num(c.fatigue), soreness: num(c.doms), sleep: num(c.sleep), stress: num(c.stress) };
    if (Object.values(answers).every((v) => v !== null)) map.set(c.date, answers);
  }
  return map;
}

function buildBaseline(answers, today) {
  const past = [...answers.entries()].filter(([d]) => d < today);
  const recent = past.filter(([d]) => d >= addDaysToDateKey(today, -28)).map(([, a]) => a);
  const pick = (key) => median(recent.map((a) => a[key]));
  return {
    days: past.length,
    fatigue: pick('fatigue'),
    soreness: pick('soreness'),
    sleep: pick('sleep'),
    stress: pick('stress'),
  };
}

function buildDevice(athlete, sessions, today) {
  const readings = collectMorningReadings(athlete.hrv?.wellnessHistory, sessions);
  const within = (series, days) =>
    series.filter(([d]) => d <= today && d >= addDaysToDateKey(today, -(days - 1)));

  const baseLn = within(readings.hrv, 60).map(([, v]) => Math.log(v));
  const weekLn = within(readings.hrv, 7).map(([, v]) => Math.log(v));
  const baseMean = baseLn.length ? mean(baseLn) : null;
  const sd =
    baseLn.length > 1
      ? Math.sqrt(baseLn.reduce((s, v) => s + (v - baseMean) ** 2, 0) / (baseLn.length - 1))
      : 0;

  const rhrToday = readings.rhr.find(([d]) => d === today)?.[1] ?? null;
  const rhrBase = within(readings.rhr, 60).filter(([d]) => d < today).map(([, v]) => v);
  return {
    hrvIn7d: weekLn.length,
    hrvBaseN: baseLn.length,
    hrvZ: weekLn.length && sd > 0 ? (mean(weekLn) - baseMean) / sd : null,
    rhrToday: rhrToday !== null,
    rhrBaseN: rhrBase.length,
    rhrDelta: rhrToday !== null && rhrBase.length ? rhrToday - median(rhrBase) : null,
  };
}

/** 上一堂：今天以前、期限內最近一筆有「預定與實際」的回報；同一天多堂取較晚送出的 */
function buildSession(logs, today) {
  const from = addDaysToDateKey(today, -REQUIREMENTS.sessionMaxAgeDays);
  const last = logs
    .filter((l) => l.sessionResult && l.date < today && l.date >= from)
    .reduce((best, l) => (!best || l.date >= best.date ? l : best), null);
  if (!last) return {};
  return {
    ageDays: Math.round((Date.parse(today) - Date.parse(last.date)) / 86400000),
    completionPct: completionPctOf(last.sessionResult),
    incompleteReason: last.sessionResult.incompleteReason,
    rpe: num(last.cr10),
    expectedRpe: num(last.sessionResult.expectedRpe),
  };
}

/** 今天往回連續 7 個日曆天都有回報，而且疲勞都是 4 分以上 */
function isChronicFatigue(answers, todayFatigue, today) {
  if (!(num(todayFatigue) >= 4)) return false;
  for (let i = 1; i < 7; i += 1) {
    if (!(answers.get(addDaysToDateKey(today, -i))?.fatigue >= 4)) return false;
  }
  return true;
}

/**
 * painEntries：今天的痛點；painLoaded：痛點資料有沒有成功讀到。
 * 回傳 { input, missing }；missing 是給教練看的「為什麼沒有分數」。
 */
export function buildStatusInput({ athlete, painEntries = [], painLoaded = true, redFlag = false, today }) {
  const logs = Array.isArray(athlete.trainingLog) ? athlete.trainingLog : [];
  const answers = answersByDate(athlete.preChecks || []);
  const todays = athlete.todayCheck?.date === today ? athlete.todayCheck : null;
  const check = todays?.timing === 'pre' ? todays : null;
  const severity = painEntries.length ? Math.max(...painEntries.map((e) => num(e.nrs) ?? 0)) : null;

  // 說有不適卻沒有痛點明細，代表明細沒送到，不能當成不痛
  const detailMissing = check?.hasPain === true && painEntries.length === 0;
  const painAnswered = painLoaded && (painEntries.length > 0 || check?.hasPain === false);

  let missing = '';
  if (athlete.todayCheck === undefined) missing = '今日身體檢核讀取失敗';
  else if (!check) missing = todays ? '只有練後回報，不能用來決定今天的課表' : '今天還沒填練前問卷';
  else if (!painLoaded) missing = '痛點資料讀取失敗';
  else if (detailMissing) missing = '回報有不適，但痛點明細沒有送到';
  else if (!painAnswered) missing = '沒有回答疼痛題';
  else if (['fatigue', 'doms', 'sleep', 'stress'].some((k) => num(check[k]) === null)) missing = '四題沒有填完';

  return {
    missing,
    watch: readWatch(buildDevice(athlete, logs, today)), // 單獨顯示，不進分數
    input: {
      pre: check
        ? {
            isToday: true,
            fatigue: num(check.fatigue),
            soreness: num(check.doms),
            sleep: num(check.sleep),
            stress: num(check.stress),
            sleepHours: num(check.sleepHours),
          }
        : { isToday: false },
      baseline: buildBaseline(answers, today),
      session: buildSession(logs, today),
      pain: severity !== null ? { severity } : null,
      painAnswered,
      bonePain: boneCheckEntries(painEntries).length > 0,
      redFlag,
      rtpStage: athlete.specialtyMetrics?.rtp?.stage ?? null,
      chronicFatigue: isChronicFatigue(answers, check?.fatigue, today),
    },
  };
}
