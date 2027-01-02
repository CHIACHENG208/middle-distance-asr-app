/**
 * 每個項目的合理範圍。超出時先問一次，不擋：確認過照樣能存。
 *
 * 快或遠的那一頭用世界紀錄（男子／女子，田賽和全能含室內），比它還好幾乎一定是打錯。
 *   出處：World Athletics 世界紀錄，2026-12-28 查
 *   https://en.wikipedia.org/wiki/List_of_world_records_in_athletics
 *   400m 欄 45.80、100m 欄 12.09：https://worldathletics.org/news/press-releases/ratified-world-records-dos-santos-kejelcha-kerr-russell
 *   撐竿跳高 6.31：https://www.worldathletics.org/en/news/ratified-world-records-sawe-ehammer-charlton-mcrae-yan-duplantis-assefa
 * 慢或近的那一頭沒有文獻可查，是起始值：徑賽約為 116 年全中運國女參賽標準的 2 倍時間，
 * 田賽約為 0.4 倍（投擲 0.25 倍），剛練的國一生也在裡面。
 */
import { formatAthleticMark, isFieldDistanceEvent, isHigherBetterEvent, normalizeEventKey, parseAthleticMark } from './marks';

const min = (m, s = 0) => m * 60 + s;

// 徑賽（秒）：[男子世界紀錄, 女子世界紀錄, 最慢（起始值）]
const TRACK = {
  '60m': [6.34, 6.92, 17],
  '100m': [9.58, 10.49, 27],
  '200m': [19.19, 21.34, 56],
  '400m': [43.03, 47.6, min(2, 10)],
  '800m': [min(1, 40.91), min(1, 53.28), min(5, 10)],
  '1000m': [min(2, 11.83), min(2, 28.98), min(7)],
  '1500m': [min(3, 26), min(3, 48.68), min(11)],
  '2000m': [min(4, 43.13), min(5, 19.7), min(15)],
  '3000m': [min(7, 17.55), min(8, 6.11), min(24)],
  '5000m': [min(12, 35.36), min(13, 58.06), min(42)],
  '10000m': [min(26, 11), min(28, 54.14), min(90)],
  '100mH': [12.09, 12.09, 35], // 男生很少比 100m 欄，用女子紀錄
  '110mH': [12.75, 12.75, 35],
  '400mH': [45.8, 50.37, min(2, 30)],
  '2000m障礙': [min(4, 43.13), min(5, 19.7), min(18)], // 沒有官方世界紀錄，用同距離沒有障礙的紀錄
  '3000m障礙': [min(7, 52.11), min(8, 44.32), min(28)],
  '3000m競走': [min(10), min(11), min(35)], // 沒有官方世界紀錄，兩頭都是起始值
  '5000m競走': [min(17), min(19), min(60)], // 同上
  '4x100m接力': [36.84, 40.82, min(1, 45)],
  '4x400m接力': [min(2, 54.29), min(3, 15.17), min(8, 40)],
  '4x100m混合接力': [39.62, 39.62, min(1, 45)],
  '4x400m混合接力': [min(3, 7.41), min(3, 7.41), min(8, 40)],
};

// 田賽（公尺）和全能（分）：[男子世界紀錄, 女子世界紀錄, 最低（起始值）]
const FIELD = {
  跳高: [2.45, 2.1, 0.6],
  撐竿跳高: [6.31, 5.06, 1],
  跳遠: [8.95, 7.52, 2],
  三級跳: [18.29, 15.74, 4],
  鉛球: [23.56, 22.63, 2.8],
  鐵餅: [75.56, 76.8, 7],
  標槍: [98.48, 72.28, 9],
  鏈球: [86.74, 82.98, 9],
  壘球: [130, 110, 8], // 沒有官方世界紀錄，兩頭都是起始值
};
const COMBINED = [9126, 7291, 300]; // 十項、女子七項的世界紀錄；國中五項分數更低，只擋明顯多打一位的

const plainKey = (event) => {
  const key = normalizeEventKey(event);
  const field = Object.keys(FIELD).sort((a, b) => b.length - a.length).find((name) => key.includes(name));
  if (field) return field;
  if (/全能|十項|七項|五項/.test(key)) return '全能運動';
  if (/^4x[14]00m/i.test(key)) return key;
  if (/障礙|SC$/i.test(key)) return key.replace(/^(\d+)m?.*$/, '$1m障礙');
  if (/競走|W$/.test(key)) return key.replace(/^(\d+)m?.*$/, '$1m競走');
  if (/欄|h$/i.test(key)) return key.replace(/^(\d+)m?.*$/, '$1mH');
  return key;
};

/** 這個項目的範圍 { low, high, higherBetter }；沒有資料的項目回傳 null，不檢查 */
export function markRangeOf(event, sex = '') {
  const key = plainKey(event);
  const pick = (row) => (sex === 'female' ? row[1] : sex === 'male' ? row[0] : null);
  if (TRACK[key]) {
    const row = TRACK[key];
    return { low: pick(row) ?? Math.min(row[0], row[1]), high: row[2], higherBetter: false };
  }
  const row = key === '全能運動' ? COMBINED : FIELD[key];
  return row ? { low: row[2], high: pick(row) ?? Math.max(row[0], row[1]), higherBetter: true } : null;
}

// 少打或打錯一個符號最常見：4.50 → 4:50、1142 → 11.42、1025 → 10.25。落在範圍裡的第一個才猜
function guessMark(raw, event, range) {
  const text = String(raw ?? '').trim();
  const tries = [];
  const dotted = text.match(/^(\d{1,2})[.。](\d{2})(?:[.。](\d{1,2}))?$/);
  if (dotted && Number(dotted[2]) < 60) tries.push(`${dotted[1]}:${dotted[2]}${dotted[3] ? `.${dotted[3]}` : ''}`);
  const digits = text.match(/^(\d{1,2})(\d{2})$/);
  if (digits) {
    if (!isHigherBetterEvent(event) && Number(digits[2]) < 60 && range.high >= 100) tries.push(`${digits[1]}:${digits[2]}`);
    tries.push(`${digits[1]}.${digits[2]}`);
  }
  return tries.find((t) => {
    const v = parseAthleticMark(t, event);
    return v >= range.low && v <= range.high;
  }) || '';
}

/**
 * 成績超出合理範圍時，回傳要問的話 { shown, reason, guess }；正常就回傳 null。
 * sex 不知道時用比較寬的那一邊。
 */
export function checkMarkRange({ event, value, raw = '', sex = '' }) {
  const key = normalizeEventKey(event);
  const range = markRangeOf(key, sex);
  const val = Number(value);
  if (!range || !(val > 0)) return null;
  const shown = formatAthleticMark(val, key).replace(/s$/, ' 秒').replace(/m$/, ' 公尺');
  if (val >= range.low && val <= range.high) {
    // 中長跑只打「450」會存成 7:30，本人多半是要打 4:50
    const guess = !range.higherBetter && /^\d{3,4}$/.test(String(raw).trim()) ? guessMark(raw, key, range) : '';
    return guess ? { shown, reason: '沒有打冒號，會當成秒數', guess } : null;
  }
  const tooGood = range.higherBetter ? val > range.high : val < range.low;
  const who = sex === 'female' ? '女子' : sex === 'male' ? '男子' : '';
  const limit = formatAthleticMark(tooGood === range.higherBetter ? range.high : range.low, key).replace(/s$/, ' 秒');
  let reason;
  if (tooGood) reason = /競走|障礙|壘球|全能/.test(key) ? `比${who}的合理範圍還好（${limit.replace(/m$/, ' 公尺')}）` : `比${who}世界紀錄 ${limit.replace(/m$/, ' 公尺')} 還${isFieldDistanceEvent(key) ? (/跳高/.test(key) ? '高' : '遠') : '快'}`;
  else reason = range.higherBetter ? `比一般國中生少很多（低於 ${limit.replace(/m$/, ' 公尺')}）` : `比一般國中生慢很多（超過 ${limit}）`;
  return { shown, reason: reason.replace(/(公尺|秒) /g, '$1'), guess: guessMark(raw, key, range) };
}

/** 問教練或選手的那段話，交給 confirmAction 用 */
export function markQuestion({ event, who = '', issue }) {
  return {
    title: `${[who, event].filter(Boolean).join(' ')} ${issue.shown}，對嗎？`,
    detail: `${issue.reason}。${issue.guess ? `是不是要打 ${issue.guess}？` : '看一下有沒有少打冒號或小數點。'}`,
    confirmLabel: '沒打錯，存起來',
    cancelLabel: '回去改',
    danger: false,
    focusCancel: true,
  };
}
