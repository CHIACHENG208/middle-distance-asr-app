/** 清掉舊版本自動放進存檔的示範資料 */
const DEMO_SHOE_IDS = new Set([
  'shoe-1',
  'shoe-2',
  'shoe-3',
  'hzc-shoe-1',
  'hzc-shoe-2',
  'hzh-shoe-1',
  'hzh-shoe-2',
  'hyr-shoe-1',
  'hyr-shoe-2',
  'cxy-shoe-1',
  'cxy-shoe-2',
  'yyj-shoe-1',
  'yyj-shoe-2',
]);

const DEMO_LOG_IDS = new Set([
  'hzc-l1',
  'hzc-l2',
  'hzc-l3',
  'hzh-l1',
  'hzh-l2',
  'hzh-l3',
  'hyr-l1',
  'hyr-l2',
  'cxy-l1',
  'cxy-l2',
  'yyj-l1',
  'yyj-l2',
]);

export const DEMO_HIST_IDS = new Set(['hist-w1', 'hist-w2', 'hist-w3']);

export function stripDemoDataFromAthlete(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const cleanedGear = Array.isArray(raw.gear)
    ? raw.gear.filter((g) => g && !DEMO_SHOE_IDS.has(g.id))
    : [];
  const cleanedLogs = Array.isArray(raw.trainingLog)
    ? raw.trainingLog.filter((l) => l && !DEMO_LOG_IDS.has(l.id))
    : [];

  // 若為系統先前自動注入之固定 PMC 初值 (66/64, 54/52, 46/45 等) 且無實測紀錄，歸零避免污染
  const isKnownDemoPmc =
    cleanedLogs.length === 0 &&
    raw.pmcInitial &&
    ((raw.pmcInitial.ctl === 66 && raw.pmcInitial.atl === 64) ||
      (raw.pmcInitial.ctl === 54 && raw.pmcInitial.atl === 52) ||
      (raw.pmcInitial.ctl === 46 && raw.pmcInitial.atl === 45) ||
      (raw.pmcInitial.ctl === 48 && raw.pmcInitial.atl === 46) ||
      (raw.pmcInitial.ctl === 44 && raw.pmcInitial.atl === 43) ||
      (raw.pmcInitial.ctl === 42 && raw.pmcInitial.atl === 41) ||
      (raw.pmcInitial.ctl === 38 && raw.pmcInitial.atl === 37));

  return {
    ...raw,
    gear: cleanedGear,
    trainingLog: cleanedLogs,
    pmcInitial: isKnownDemoPmc ? { ctl: 0, atl: 0 } : raw.pmcInitial || { ctl: 0, atl: 0 },
  };
}
