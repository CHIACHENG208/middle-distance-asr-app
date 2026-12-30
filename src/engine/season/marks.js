/** 項目名稱和成績文字：讀成數字、寫回文字、哪些項目看風速 */

export function isFieldDistanceEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  return /跳遠|三級跳|跳高|撐竿跳|鉛球|鐵餅|標槍|鏈球|壘球|\b(lj|tj|hj|pv|sp|dt|jt|ht)\b/.test(s);
}

export function isCombinedPointsEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  return /全能|十項|七項|五項|\b(dec|hep|pent)\b/.test(s);
}

export function isHigherBetterEvent(event = '') {
  return isFieldDistanceEvent(event) || isCombinedPointsEvent(event);
}

export function isWindAffectedEvent(event = '') {
  const s = String(event || '').trim().toLowerCase();
  if (/400/.test(s)) return false;
  return /^(60m|100m|200m|100mh|110mh)$/.test(s) || /100m欄|110m欄|跳遠|三級跳|\b(lj|tj)\b/.test(s);
}

/**
 * 將成績字串（如 "11.42", "4:15.30", "2'05\"40", "6.18m"）轉為可比較數值（秒或公尺）
 */
export function parseAthleticMark(rawMark, event = '') {
  if (rawMark === null || rawMark === undefined) return null;
  const str = String(rawMark).trim();
  if (!str) return null;

  // 全能是總分，存成「2909 分」；這裡的「分」不是分鐘
  if (isCombinedPointsEvent(event)) {
    const points = Number(str.replace(/\s*分$/, ''));
    return Number.isFinite(points) && points > 0 ? points : null;
  }

  // 分:秒 格式 (4:15.30 或 4'15"30 或 4分15秒30)
  const colonMatch = str.match(/^(\d+)\s*[:'分]\s*(\d+(?:\.\d+)?)\s*["秒]?$/);
  if (colonMatch) {
    const mins = Number(colonMatch[1]);
    const secs = Number(colonMatch[2]);
    if (Number.isFinite(mins) && Number.isFinite(secs)) {
      return Number((mins * 60 + secs).toFixed(2));
    }
  }

  const splitQuote = str.match(/^(\d+)'(\d+)"(\d+)$/);
  if (splitQuote) {
    const mins = Number(splitQuote[1]);
    const secs = Number(`${splitQuote[2]}.${splitQuote[3]}`);
    return Number((mins * 60 + secs).toFixed(2));
  }

  // 純秒數或公尺（移除尾端 s / m / 公尺 / 秒）
  const cleaned = str
    .replace(/公尺|秒/g, '')
    .replace(/[smSM]$/g, '')
    .replace('"', '.')
    .trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;

  // 若為田賽且輸入 > 50（例如 618 代表 618cm），且非標槍／鐵餅／鏈球，不自動亂除，僅對跳高/跳遠明顯公分值 (130~900) 轉換
  if (/跳高|跳遠/.test(event) && num >= 110 && num <= 950) {
    return Number((num / 100).toFixed(2));
  }

  return Number(num.toFixed(2));
}

export function formatAthleticMark(val, event = '') {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '--';
  if (isCombinedPointsEvent(event)) {
    return `${Math.round(num)} 分`;
  }
  if (isFieldDistanceEvent(event)) {
    return `${num.toFixed(2)}m`;
  }
  if (num >= 75) {
    const mins = Math.floor(num / 60);
    const secs = (num - mins * 60).toFixed(2).padStart(5, '0');
    return `${mins}:${secs}`;
  }
  return `${num.toFixed(2)}s`;
}

export function normalizeEventKey(event = '') {
  const base = String(event || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/公尺/g, 'm')
    .replace(/跨欄|欄架/g, '欄')
    .replace(/^110m欄$/i, '110mH')
    .replace(/^100m欄$/i, '100mH')
    .replace(/^400m欄$/i, '400mH')
    .replace(/^2000mSC$/i, '2000m障礙')
    .replace(/^3000mW$/i, '3000m競走')
    .replace(/^mixed4x100m$/i, '4x100m混合接力')
    .replace(/^mixed4x400m$/i, '4x400m混合接力')
    .replace(/^4x100m混合接力$/i, '4x100m混合接力')
    .replace(/^4x400m混合接力$/i, '4x400m混合接力')
    .replace(/^4x100m(接力)?$/i, '4x100m接力')
    .replace(/^4x400m(接力)?$/i, '4x400m接力')
    .replace(/^撐竿跳$/, '撐竿跳高')
    .replace(/三級跳遠/g, '三級跳');
  return base;
}
