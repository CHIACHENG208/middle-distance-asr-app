/** 不同週的課表會共用課次編號，所以 key 一定要帶週次，否則上週完成會顯示成本週完成（U5） */
export function buildCompletionKey(athleteId, weekStart, dayKey, sessionId) {
  return `${athleteId}:${weekStart}:${dayKey}:${sessionId}`;
}

const LEGACY_KEY = /^(.+?):(mon|tue|wed|thu|fri|sat|sun):(.+)$/;

/** 舊版 key 沒有週次：紀錄裡有 weekStart 就補上；查不出是哪一週的就捨棄，不猜 */
export function upgradeCompletionMap(map) {
  const out = {};
  for (const [key, value] of Object.entries(map && typeof map === 'object' ? map : {})) {
    if (/:\d{4}-\d{2}-\d{2}:/.test(key)) {
      out[key] = value;
      continue;
    }
    const m = key.match(LEGACY_KEY);
    if (m && value && typeof value === 'object' && value.weekStart) {
      out[buildCompletionKey(m[1], value.weekStart, m[2], m[3])] = value;
    }
  }
  return out;
}
