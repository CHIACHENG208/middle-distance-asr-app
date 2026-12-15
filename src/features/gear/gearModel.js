// 鞋款資料邏輯（純函式）。
// 原則：選手自建的鞋款，里程一律由訓練紀錄加總，不另外存一個會失真的計數器。
export const SHOE_KINDS = [
  { id: 'road', label: '路跑鞋', suggestedMaxKm: 800 },
  { id: 'trail', label: '越野鞋', suggestedMaxKm: 700 },
  { id: 'spike', label: '田徑釘鞋', suggestedMaxKm: 500 },
  { id: 'other', label: '其他', suggestedMaxKm: 600 },
];

export const SHOE_NAME_MAX = 40;

export function suggestedMaxKm(kind) {
  return SHOE_KINDS.find((k) => k.id === kind)?.suggestedMaxKm || 600;
}

/** 新增鞋款的驗證，回傳 { 欄位: 訊息 } */
export function validateNewShoe({ name, kind, maxKm }, existingNames = []) {
  const errors = {};
  const clean = String(name || '').trim();
  if (!clean) errors.name = '請輸入鞋款名稱';
  else if (clean.length > SHOE_NAME_MAX) errors.name = `鞋款名稱最多 ${SHOE_NAME_MAX} 字`;
  else if (existingNames.some((n) => n.trim().toLowerCase() === clean.toLowerCase())) {
    errors.name = '已經有同名的鞋款';
  }
  if (!SHOE_KINDS.some((k) => k.id === kind)) errors.kind = '請選鞋款種類';
  const km = Number(maxKm);
  if (!Number.isFinite(km) || km < 100 || km > 2000) errors.maxKm = '建議壽命請填 100 到 2000 公里';
  return errors;
}

/**
 * 合併三來源成為一份鞋款清單。
 * - legacyGear：教練端既有的 athletes.gear（里程沿用其儲存值）
 * - athleteGear：選手自建（athlete_gear 表），里程由訓練紀錄的 shoeName 加總
 */
export function mergeGearList({ legacyGear = [], athleteGear = [], trainingLog = [] }) {
  const legacy = (legacyGear || []).map((g) => ({
    id: g.id || `legacy-${g.name}`,
    name: g.name,
    kind: 'other',
    maxKm: Number(g.maxKm) || 600,
    distanceKm: Number(g.distanceKm) || 0,
    retired: Boolean(g.retired),
    source: 'coach',
  }));
  const usage = usageByShoeName(trainingLog);
  const own = (athleteGear || []).map((g) => ({
    id: g.id,
    name: g.name,
    kind: g.kind || 'other',
    maxKm: Number(g.maxKm) || suggestedMaxKm(g.kind),
    distanceKm: usage.get(g.name.trim().toLowerCase()) || 0,
    retired: Boolean(g.retired),
    source: 'athlete',
  }));
  return [...legacy, ...own];
}

/** 每雙鞋的實際里程（依 shoeName 加總，忽略大小寫與前後空白） */
export function usageByShoeName(trainingLog = []) {
  const map = new Map();
  for (const log of trainingLog || []) {
    const key = String(log.shoeName || '').trim().toLowerCase();
    if (!key) continue;
    const km = Number(log.distanceKm) || 0;
    map.set(key, (map.get(key) || 0) + km);
  }
  for (const [k, v] of map) map.set(k, Math.round(v * 10) / 10);
  return map;
}

/** 回報頁與首頁的鞋款選單：未退役的鞋 + 共用類別（不重複） */
export function buildShoeOptions(merged = [], sharedOptions = []) {
  const active = merged.filter((g) => !g.retired);
  const names = new Set(active.map((g) => g.name.trim().toLowerCase()));
  const shared = (sharedOptions || [])
    .filter((name) => !names.has(String(name).trim().toLowerCase()))
    .map((name) => ({ id: '', name, sub: '公用類別' }));
  return [
    ...active.map((g) => ({ id: g.id, name: g.name, sub: `${g.distanceKm}/${g.maxKm} km` })),
    ...shared,
  ];
}

export function usagePct(distanceKm, maxKm) {
  if (!(maxKm > 0)) return 0;
  return Math.min(100, Math.round((distanceKm / maxKm) * 100));
}
