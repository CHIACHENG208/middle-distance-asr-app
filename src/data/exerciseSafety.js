/**
 * 動作安全標籤（教練規範：CSCS 第四版第 15、16 章）
 * 依動作名稱或動作庫 id 判斷；只給提示，不擋存檔。
 */
import { isOlympicLift } from '../engine/disciplines/strength';

const has = (n, words) => words.some((w) => n.includes(w));

const SPOT_WORDS = ['臥推', 'bench', '背蹲', '前蹲', '半蹲', '全蹲', '1/4 蹲', '深蹲', 'squat', '三頭肌伸展', '過頭三頭'];
const NO_SPOT_EXCLUDE = ['箱上', '高腳杯', 'goblet', '分腿', 'split', '啞鈴', '壺鈴', 'kbox', '單手', '單腳', '徒手', '跳', '推牆', '等長'];
const SPINE_WORDS = ['蹲', 'squat', '硬舉', 'deadlift', 'rdl', '上搏', '抓舉', '挺舉', '高拉', 'clean', 'snatch', '早安'];
const UNSTABLE_WORDS = ['bosu', '抗力球', '瑜伽球', '平衡墊', '不穩定'];
const VARIABLE_WORDS = ['鐵鍊', '彈力帶', 'band', 'chain'];
const BARBELL_WORDS = ['蹲', 'squat', '硬舉', 'deadlift', '臥推', 'bench', '槓'];
const BAND_WORDS = ['彈力帶', '拉力帶', '彈力繩', 'band'];
export const LOOP_CHECK = '用之前看帶子有沒有裂痕。';
export const BAND_CHECK = '用之前看帶子有沒有裂痕，固定的那一端要綁緊；拉著的時候不要突然放手。';
const KB_SQUAT_WORDS = ['壺鈴蹲', '高腳杯'];

/**
 * @returns {Array<{code: string, label: string, text: string}>}
 */
export function exerciseSafetyTags(nameOrId = '') {
  const n = String(nameOrId || '').trim().toLowerCase();
  if (!n) return [];
  const tags = [];
  const olympic = isOlympicLift(n);

  if (olympic) {
    tags.push({ code: 'no_spot', label: '不要護槓', text: '快速舉重動作不安排護槓員；四周淨空，先教會怎麼安全把槓放掉。' });
  } else if (n.includes('臥推') || n.includes('bench')) {
    if (!has(n, ['啞鈴', '單手'])) tags.push({ code: 'spot', label: '要護槓', text: '安排 1 位護槓員，開始前說好口令（例如「我數到三起槓」）。' });
    tags.push({ code: 'spine_bench', label: '姿勢', text: '頭、上背、臀部貼椅，雙腳踩地；不要過度拱腰抬胸，槓放到乳頭連線附近。' });
  } else if (has(n, SPOT_WORDS) && !has(n, NO_SPOT_EXCLUDE)) {
    tags.push({ code: 'spot', label: '要護槓', text: '槓鈴背蹲、前蹲、過頭三頭肌伸展這類動作要有護槓員，或在深蹲架設好安全槓；開始前說好口令。' });
  }

  if (has(n, SPINE_WORDS) && !n.includes('臥推')) {
    tags.push({ code: 'spine', label: '姿勢', text: '背打直、脊椎維持中立，下背保持自然弧度（微拱），不要拱背或圓背。' });
  }
  if (has(n, UNSTABLE_WORDS)) {
    tags.push({ code: 'unstable', label: '器材', text: '不穩定器材適合傷後重建或熱身；練最大肌力、速度、爆發力的主課不建議用。' });
  }
  if (has(n, VARIABLE_WORDS) && has(n, [...BARBELL_WORDS, '鐵鍊', 'chain'])) {
    tags.push({ code: 'variable', label: '器材', text: '鐵鍊、彈力帶讓動作底部較輕、頂端較重，比較符合人體出力的曲線。' });
  }
  if (has(n, BAND_WORDS)) tags.push({ code: 'band_check', label: '器材', text: BAND_CHECK });
  if (has(n, KB_SQUAT_WORDS)) {
    tags.push({ code: 'kb', label: '器材', text: '壺鈴、啞鈴蹲適合學動作和練肌力；要練最大肌力，槓鈴背蹲的強度較高。' });
  }
  return tags;
}

export const EXERCISE_SAFETY_SOURCE = '教練規範（CSCS 第四版第 15、16 章）';
