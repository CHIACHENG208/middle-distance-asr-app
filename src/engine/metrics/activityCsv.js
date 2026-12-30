/** 讀外部匯出的訓練紀錄 CSV */
import { todayTaipei } from '../../utils/taipeiDate';

/**
 * 解析外部匯出 CSV 訓練紀錄（相容 Garmin / Strava / Intervals.icu 常見欄位）
 */
export function parseExternalCsvActivities(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (row) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const findCol = (keywords) =>
    headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const idxDate = findCol(['date', '日期', 'start_date']);
  const idxTitle = findCol(['title', 'name', '標題', '名稱', '課表', 'description']);
  const idxDist = findCol(['distance', '距離']);
  const idxDur = findCol(['moving_time', 'elapsed_time', 'duration', 'time', '時間']);
  const idxAvgHr = findCol(['average_heartrate', 'avg hr', '平均心率', 'avg_hr', 'hr']);
  const idxMaxHr = findCol(['max_heartrate', 'max hr', '最大心率', 'max_hr']);
  const idxCad = findCol(['cadence', '步頻']);
  const idxGct = findCol(['ground contact', 'stance_time', 'gct', '觸地']);
  const idxVo = findCol(['vertical oscillation', 'vo', '垂直振幅']);
  const idxPwr = findCol(['power', 'watts', '功率']);

  const parseDurationMin = (raw) => {
    if (!raw) return null;
    if (raw.includes(':')) {
      const parts = raw.split(':').map(Number);
      if (parts.length === 3) return Math.round(parts[0] * 60 + parts[1] + parts[2] / 60);
      if (parts.length === 2) return Math.round(parts[0] + parts[1] / 60);
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    // 若大於 300 視為秒數（Strava / Intervals 匯出常為秒）
    return n > 300 ? Math.round(n / 60) : Math.round(n);
  };

  const results = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitRow(lines[r]);
    if (cols.length < 2) continue;

    const rawDate = idxDate >= 0 ? cols[idxDate] : '';
    const dateMatch = rawDate.match(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/);
    const date = dateMatch
      ? dateMatch[0].replace(/\//g, '-').replace(/-(\d)(?=-|$)/g, '-0$1')
      : todayTaipei();

    let distVal = idxDist >= 0 ? Number(cols[idxDist]) : 0;
    if (distVal > 400) distVal = distVal / 1000; // 公尺轉公里

    const durationMin = parseDurationMin(idxDur >= 0 ? cols[idxDur] : '');
    const avgHr = idxAvgHr >= 0 && Number(cols[idxAvgHr]) > 60 ? Math.round(Number(cols[idxAvgHr])) : null;
    const maxHr = idxMaxHr >= 0 && Number(cols[idxMaxHr]) > 80 ? Math.round(Number(cols[idxMaxHr])) : null;
    const cadenceSpm = idxCad >= 0 && Number(cols[idxCad]) > 50
      ? Number(cols[idxCad]) < 110
        ? Math.round(Number(cols[idxCad]) * 2) // 單腳步頻轉雙腳
        : Math.round(Number(cols[idxCad]))
      : null;

    results.push({
      id: `csv-${Date.now()}-${r}`,
      date,
      source: 'CSV 匯入',
      note: (idxTitle >= 0 && cols[idxTitle]) || '匯入跑步紀錄',
      distanceKm: distVal > 0 ? Number(distVal.toFixed(2)) : undefined,
      durationMin,
      avgHr,
      maxHr,
      cadenceSpm,
      gctMs: idxGct >= 0 && Number(cols[idxGct]) > 100 ? Math.round(Number(cols[idxGct])) : null,
      voCm: idxVo >= 0 && Number(cols[idxVo]) > 2 ? Number(Number(cols[idxVo]).toFixed(1)) : null,
      powerW: idxPwr >= 0 && Number(cols[idxPwr]) > 50 ? Math.round(Number(cols[idxPwr])) : null,
      // 檔案裡沒有自覺強度與痠痛，留空；不用心率或預設值代填（U1）
      cr10: null,
      doms: null,
    });
  }

  return results;
}
