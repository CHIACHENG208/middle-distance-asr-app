/**
 * 把 App 現有資料整理成今日狀態分的輸入。找不到就留空，不補值。
 * 目前沒有「預定趟數／預期強度」，所以上一堂反應（B）不會計分，信心會停在「低」。
 */
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { toNumberOrNull as num } from '../../utils/nullableNumber';
import { collectMorningReadings } from './hrvMonitor';
import { hasSessionRpe, mergeTrainingSessions, summarizeRpeCoverage } from './sessionMerge';

const dateOf = (log) => String(log?.date || '').slice(0, 10);

function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
const mean = (values) => values.reduce((s, v) => s + v, 0) / values.length;

/** 每個日期一筆完整四題；同一天回報兩次取最後一筆 */
function answersByDate(logs) {
  const map = new Map();
  for (const l of logs) {
    const answers = {
      fatigue: num(l.hooperFatigue),
      soreness: num(l.doms),
      sleep: num(l.hooperSleep),
      stress: num(l.hooperStress),
    };
    if (Object.values(answers).every((v) => v !== null)) map.set(dateOf(l), answers);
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

function buildLoad(sessions, today) {
  const dated = sessions.filter((l) => dateOf(l) && dateOf(l) <= today);
  if (!dated.length) return {};
  const first = dated.reduce((min, l) => (dateOf(l) < min ? dateOf(l) : min), today);
  const weekFrom = addDaysToDateKey(today, -6);
  const from = addDaysToDateKey(today, -27);
  const sum = (a, b) =>
    dated
      .filter((l) => dateOf(l) >= a && dateOf(l) <= b && hasSessionRpe(l))
      .reduce((s, l) => s + num(l.cr10) * (num(l.durationMin) || 0), 0);
  const prior = sum(from, addDaysToDateKey(weekFrom, -1)) / 3;
  return {
    days: first <= from ? 28 : 0,
    coverage: summarizeRpeCoverage(dated, { fromKey: from, toKey: today }).ratio,
    weekRatio: prior > 0 ? sum(weekFrom, today) / prior : null,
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
export function buildStatusInput({ athlete, sessions = null, painEntries = [], painLoaded = true, redFlag = false, today }) {
  const rows = sessions || mergeTrainingSessions(athlete.trainingLog);
  const logs = Array.isArray(athlete.trainingLog) ? athlete.trainingLog : [];
  const answers = answersByDate(logs);
  const check = athlete.todayCheck?.date === today ? athlete.todayCheck : null;
  const severity = painEntries.length ? Math.max(...painEntries.map((e) => num(e.nrs) ?? 0)) : null;

  // 說有不適卻沒有痛點明細，代表明細沒送到，不能當成不痛
  const detailMissing = check?.hasPain === true && painEntries.length === 0;
  const painAnswered = painLoaded && (painEntries.length > 0 || check?.hasPain === false);

  let missing = '';
  if (athlete.todayCheck === undefined) missing = '今日身體檢核讀取失敗';
  else if (!check) missing = '今天還沒回報';
  else if (!painLoaded) missing = '痛點資料讀取失敗';
  else if (detailMissing) missing = '回報有不適，但痛點明細沒有送到';
  else if (!painAnswered) missing = '沒有回答疼痛題';
  else if (['fatigue', 'doms', 'sleep', 'stress'].some((k) => num(check[k]) === null)) missing = '四題沒有填完';

  const sleepHours = logs
    .filter((l) => dateOf(l) === today && num(l.sleepHours) > 0)
    .map((l) => num(l.sleepHours))
    .pop();

  return {
    missing,
    input: {
      morning: check
        ? {
            isToday: true,
            fatigue: num(check.fatigue),
            soreness: num(check.doms),
            sleep: num(check.sleep),
            stress: num(check.stress),
            sleepHours: sleepHours ?? null,
          }
        : { isToday: false },
      baseline: buildBaseline(answers, today),
      load: buildLoad(rows, today),
      device: buildDevice(athlete, logs, today),
      pain: severity !== null ? { severity } : null,
      painAnswered,
      redFlag,
      rtpStage: athlete.specialtyMetrics?.rtp?.stage ?? null,
      chronicFatigue: isChronicFatigue(answers, check?.fatigue, today),
    },
  };
}
