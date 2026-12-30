/** 自覺強度和主觀負荷：Borg、CR-10、sRPE、痠痛 */
import { toNumberOrNull } from '../../utils/nullableNumber';

export function calcSubjectiveLoad({ borg = null, cr10 = null, durationMin = null, doms = null, avgHr = null } = {}) {
  const rpe = toNumberOrNull(cr10);
  const minutes = toNumberOrNull(durationMin);
  const srpeLoad = rpe !== null && minutes !== null ? Math.round(rpe * minutes) : null;
  const borgEstHr = Math.round((Number(borg) || 6) * 10);
  const hrBorgMismatch = Number(borg) >= 16 && Number(avgHr) > 0 && borgEstHr - Number(avgHr) >= 20;

  let domsStatus = 'green';
  let domsLabel = '正常微痠適應 (1–2)';
  if (toNumberOrNull(doms) === null) {
    domsStatus = 'pending';
    domsLabel = '未回報';
  } else if (doms >= 4) {
    domsStatus = 'red';
    domsLabel = '高度痠痛警戒 (4–5)：避免衝刺與增強式跳躍';
  } else if (doms === 3) {
    domsStatus = 'amber';
    domsLabel = '中度痠痛 (3)：避免最大速度衝刺與跳躍，建議輕鬆跑恢復';
  }

  let srpeStatus = 'green';
  let srpeLabel = '日常／中等負荷';
  if (srpeLoad === null) {
    srpeStatus = 'pending';
    srpeLabel = '未回報強度';
  } else if (srpeLoad >= 600) {
    srpeStatus = 'amber';
    srpeLabel = '高訓練負荷 (≥600 AU)';
  }

  return {
    borg: toNumberOrNull(borg),
    borgEstHr: toNumberOrNull(borg) === null ? null : borgEstHr,
    hrBorgMismatch,
    avgHr: toNumberOrNull(avgHr),
    cr10: rpe,
    durationMin: minutes,
    srpeLoad,
    srpeStatus,
    srpeLabel,
    doms: toNumberOrNull(doms),
    domsStatus,
    domsLabel,
  };
}
