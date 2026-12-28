/**
 * 一個動作要配哪些圖（回傳動作庫的 id）。
 * 新課表看動作庫 id；舊課表是一行字，可能寫了好幾個動作，就把認得的一個一個找出來。
 * 只放意思確定的說法；看不懂的隊上用語不猜，寧可沒有圖。
 */
import { EXERCISES } from '../../data/exerciseLibrary';
import { drillVisualOf } from './drillVisual';
import { poseOf } from './poseVisual';

const ALIASES = [
  [/單腳跳欄架|小欄架單腳跳/, 'single-hurdle'], [/跳欄(?!架)|連續跳 ?\d* ?個?欄架/, 'hurdle-hop'], [/走欄/, 'hurdle-walk'], [/穿欄/, 'hurdle-under'], [/(?<!單腳)側欄(?!腳)/, 'hurdle-side'],
  [/圓盤跑/, 'disc-run'], [/A\/B skip|A skip/i, 'a-skip'], [/A\/B skip|B skip/i, 'b-skip'], [/Toe walk|踮腳走/i, 'toe-walk'], [/Pogo/i, 'pogo'],
  [/推牆快速抬腿/, 'wall-run'], [/踮腳半蹲推牆/, 'wall-iso'], [/踮腳蹲跳/, 'toe-squat-jump'], [/俯臥交換腳/, 'mountain-climber'], [/單腳平衡抬腿/, 'balance-knee'],
  [/單腳高台下落跳/, 'single-drop'], [/跪姿提髖跳/, 'kneel-jump'], [/跪姿提髖(?!跳)/, 'kneel-hip'], [/坐姿立定跳/, 'seated-jump'],
  [/(?<!小欄架做)落地動作練習/, 'lj-land'], [/連續 12 起跳/, 'lj-cont'], [/五步跳/, 'five-bound'], [/(?<!踮腳)跨步跳/, 'bound'], [/(?<!單雙腳)墊步跳/, 'skip-jump'],
  [/立定三級跳/, 'tj-stand'], [/正正正反反正/, 'tj-combo'], [/背向跳/, 'hj-back'], [/圓弧跑/, 'hj-curve'], [/5 步助跑起跳摸高/, 'hj-touch'],
];
const byName = new Map(EXERCISES.map((x) => [x.name, x.id]));
const byId = new Map(EXERCISES.map((x) => [x.id, x]));

const hasPicture = (id) => {
  const x = byId.get(id);
  return Boolean(poseOf(id) || drillVisualOf({ exerciseId: id }) || x?.footPattern || (x?.type === 'tech' && x.approach));
};

export function pictureIdsOf(item) {
  if (item?.exerciseId) return hasPicture(item.exerciseId) ? [item.exerciseId] : [];
  const line = String(item?.name || '').trim();
  const exact = byName.get(line);
  if (exact) return hasPicture(exact) ? [exact] : [];
  const hits = ALIASES.map(([re, id]) => [line.search(re), id]).filter(([at, id]) => at >= 0 && hasPicture(id));
  return [...new Set(hits.sort((a, b) => a[0] - b[0]).map(([, id]) => id))];
}

/** 一行寫了好幾個動作：圖要收起來，並標出是哪個動作 */
export const isMixedLine = (item) => !item?.exerciseId && !byName.has(String(item?.name || '').trim()) && /[、｜／]/.test(String(item?.name || ''));
export const libraryItem = (id) => byId.get(id) || null;
