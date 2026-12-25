/**
 * 伺服器端黑箱運科運算引擎（netlify/functions/_engine/）
 * 此目錄不會被 Vite 打包進前端 dist/，僅於 Netlify Functions 伺服器端執行。
 * 用途：
 * - 集中保護核心負荷係數、風險門檻與狀態分權重（防 F12 抄襲）
 * - 產出預計算快照寫入 public.athlete_computed_snapshots 供前端直接讀取顯示
 */
import { recalculatePmcSeries } from '../recalc-pmc.mjs';
import { todayTaipeiServer } from '../_lib/webPushHelper.mjs';

export const SERVER_ENGINE_VERSION = 'v6.1-server';

// 伺服器端專有門檻常數（不輸出至瀏覽器 bundle）
const RISK_THRESHOLDS = Object.freeze({
  acwrRed: 1.5,
  acwrAmber: 1.3,
  acwrUnderload: 0.75,
  tsbFatigueRed: -25,
  tsbFatigueAmber: -15,
  tsbFreshPeak: 5,
});

export function computeAthleteServerSnapshot({
  athlete = {},
  logs = [],
  asOfDate = todayTaipeiServer(),
} = {}) {
  const tel = athlete?.telemetry || {};
  // 沒量過安靜心率時，和畫面（metricsEngine 的 defaultRhr）用同一個估計值，兩邊負荷才會一樣
  const event = athlete?.main_event || athlete?.mainEvent;
  const rhr = Number(tel.rhrBaseline) || (event === '1500m' || event === '5000m' ? 52 : 54);
  const hrMax =
    Number(tel.hrMaxMeasured) > 100
      ? Number(tel.hrMaxMeasured)
      : Math.round(208 - 0.7 * (Number(athlete?.age) || 14));
  const initialCtl = Number.isFinite(Number(tel.initialCtl)) ? Number(tel.initialCtl) : 0;
  const initialAtl = Number.isFinite(Number(tel.initialAtl)) ? Number(tel.initialAtl) : 0;

  const pmc = recalculatePmcSeries(logs, {
    initialCtl,
    initialAtl,
    rhr,
    hrMax,
    sex: athlete?.sex || 'male',
    asOfDate,
  });

  const { ctl, atl, tsb, acwr, loadSource } = pmc.latest;
  const riskFlags = [];
  let loadZone = 'optimal';

  if (ctl >= 10 && acwr >= RISK_THRESHOLDS.acwrRed) {
    loadZone = 'danger';
    riskFlags.push('ACWR_HIGH');
  } else if (ctl >= 10 && acwr >= RISK_THRESHOLDS.acwrAmber) {
    loadZone = 'caution';
    riskFlags.push('ACWR_ELEVATED');
  } else if (ctl >= 10 && acwr > 0 && acwr < RISK_THRESHOLDS.acwrUnderload) {
    loadZone = 'detraining';
    riskFlags.push('UNDERLOAD');
  }

  if (tsb <= RISK_THRESHOLDS.tsbFatigueRed) {
    riskFlags.push('TSB_DEEP_FATIGUE');
  } else if (tsb <= RISK_THRESHOLDS.tsbFatigueAmber) {
    riskFlags.push('TSB_TIRED');
  } else if (ctl >= 15 && tsb >= RISK_THRESHOLDS.tsbFreshPeak) {
    riskFlags.push('RACE_FRESH');
  }

  return {
    snapshotDate: asOfDate,
    engineVersion: SERVER_ENGINE_VERSION,
    metrics: {
      ctl,
      atl,
      tsb,
      acwr,
      loadSource,
      loadZone,
      riskFlags,
      threeTrackEwma: pmc.threeTrackEwma,
      sampleCount: pmc.updatedCount,
    },
  };
}
