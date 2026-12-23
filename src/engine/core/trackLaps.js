/** 操場一圈的長度與每圈過線時間。純函式，畫面層把 track_length_m 傳進來。 */
export const TRACK_LENGTHS = [200, 300, 400];
export const DEFAULT_TRACK_M = 200;
export const normalizeTrackLength = (v) => (TRACK_LENGTHS.includes(Number(v)) ? Number(v) : DEFAULT_TRACK_M);

/** 場邊碼錶用：41.3、1:23、2:04（不到一分鐘留一位小數，以上取整秒） */
export function clockText(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  if (sec < 59.95) return sec.toFixed(1);
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const range = (a, b) => (clockText(a) === clockText(b) ? clockText(a) : `${clockText(a)}–${clockText(b)}`);

/**
 * vLo、vHi：目標速度（m/s）。distanceM 或 durationSec 擇一。
 * 終點固定在終點線，所以不是整圈時，第一個過線點是「距離 ÷ 一圈」的餘數。
 * 回傳 null 表示不用顯示（太短、沒有目標、負重跑）。
 */
export function lapPlan({ vLo, vHi, distanceM = 0, durationSec = 0, trackM = DEFAULT_TRACK_M }) {
  const lo = Math.min(Number(vLo), Number(vHi));
  const hi = Math.max(Number(vLo), Number(vHi));
  if (!(lo > 0)) return null;
  const track = normalizeTrackLength(trackM);
  const lapText = range(track / hi, track / lo);
  const mid = (lo + hi) / 2;
  if (durationSec > 0) {
    if (mid * durationSec < track) return null;
    return { lapText, laps: Math.round((mid * durationSec / track) * 2) / 2, about: true, crossings: [] };
  }
  if (!(distanceM >= track)) return null;
  const first = distanceM % track;
  const crossings = [];
  for (let at = first || track; at <= distanceM; at += track) crossings.push({ atM: at, text: clockText(at / mid) });
  return { lapText, laps: distanceM / track, about: false, crossings: crossings.slice(0, 8), more: crossings.length > 8 };
}

/** 跑外側跑道一圈多跑幾公尺；第 1 道量內緣外 0.3m，其他道量 0.2m */
export function extraPerLap(lane, laneWidthM = 1.22) {
  return lane <= 1 ? 0 : 2 * Math.PI * ((lane - 1) * laneWidthM + 0.2 - 0.3);
}
