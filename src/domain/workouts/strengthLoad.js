/** 重量訓練的單位與重量寫法，各畫面共用 */
export const DOSE_UNIT = { reps: '下', per_side: '下/邊', seconds: '秒', meters: '公尺' };

/** 不看個人資料的重量寫法，例如「 (75%)」「 (20% 體重)」「 (10 公斤)」 */
export function fixedLoadText(it) {
  const v = Number(it?.loadValue);
  if (!(v > 0)) return '';
  return { pct_1rm: ` (${v}%)`, pct_bw: ` (${v}% 體重)`, fixed_kg: ` (${v} 公斤)` }[it.loadMode] || '';
}
