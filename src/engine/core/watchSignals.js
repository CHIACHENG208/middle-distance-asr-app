/**
 * 手錶資料（HRV、安靜心率）單獨判讀，不列入今日狀態分。
 * 只說「和自己平常比」的高低，不給建議；資料不足就說不足，不補值。
 */
import { toNumberOrNull as num } from '../../utils/nullableNumber';

export const WATCH_RULES = {
  hrvMinWeek: 3,
  hrvMinBaseline: 14,
  hrvBandSd: 0.5, // 7 天平均離個人平均超過 0.5 個標準差才算離開平常範圍，升高也要留意
  rhrMinBaseline: 7,
  rhrHighBpm: 5, // 設計值，待驗證
};

function readHrv(device) {
  const week = num(device.hrvIn7d) ?? 0;
  const base = num(device.hrvBaseN) ?? 0;
  const z = num(device.hrvZ);
  if (week < WATCH_RULES.hrvMinWeek || base < WATCH_RULES.hrvMinBaseline || z === null) {
    return { status: null, text: '資料不足' };
  }
  if (z < -WATCH_RULES.hrvBandSd) return { status: 'low', text: '近 7 天低於平常' };
  if (z > WATCH_RULES.hrvBandSd) return { status: 'high', text: '近 7 天高於平常' };
  return { status: 'normal', text: '在平常範圍' };
}

function readRhr(device) {
  const delta = num(device.rhrDelta);
  if (!device.rhrToday || (num(device.rhrBaseN) ?? 0) < WATCH_RULES.rhrMinBaseline || delta === null) {
    return { status: null, text: '資料不足' };
  }
  const rounded = Math.round(delta);
  if (rounded >= WATCH_RULES.rhrHighBpm) return { status: 'high', text: `比平常高 ${rounded} 下` };
  return { status: 'normal', text: '在平常範圍' };
}

export function readWatch(device = {}) {
  const hrv = { label: 'HRV', ...readHrv(device) };
  const rhr = { label: '安靜心率', ...readRhr(device) };
  const signals = [hrv, rhr];
  return {
    signals,
    hasData: signals.some((s) => s.status !== null),
    unusual: signals.filter((s) => s.status === 'low' || s.status === 'high'),
  };
}
