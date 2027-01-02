/**
 * 一個動作要配哪些圖（回傳動作庫的 id）。
 * 新課表看動作庫 id；舊課表是一行字，可能寫了好幾個動作，就把認得的一個一個找出來。
 * 只放意思確定的說法；看不懂的隊上用語不猜，寧可沒有圖。
 */
import { EXERCISES } from '../../data/exerciseLibrary';
import { drillVisualOf } from './drillVisual';
import { poseOf } from './poseVisual';

/** [認得的說法, 動作庫 id, 先拿掉的說法]。名稱像但不是同一個動作的放第三格；不用 regex lookbehind，iOS 16.4 以前的 Safari 會整頁打不開 */
const ALIASES = [
  [/單腳跳欄架|小欄架單腳跳/, 'single-hurdle'], [/跳欄(?!架)|連續跳 ?\d* ?個?欄架/, 'hurdle-hop'], [/走欄/, 'hurdle-walk'], [/穿欄/, 'hurdle-under'], [/側欄(?!腳)/, 'hurdle-side', /單腳側欄/g],
  [/圓盤跑/, 'disc-run'], [/A\/B skip|A skip/i, 'a-skip'], [/A\/B skip|B skip/i, 'b-skip'], [/Toe walk|踮腳走/i, 'toe-walk'], [/Pogo/i, 'pogo'],
  [/推牆快速抬腿/, 'wall-run'], [/踮腳半蹲推牆/, 'wall-iso'], [/^推牆$/, 'iw-two'], [/踮腳蹲跳/, 'toe-squat-jump'], [/俯臥交換腳/, 'mountain-climber'], [/單腳平衡抬腿/, 'balance-knee'],
  [/單腳高台下落跳/, 'single-drop'], [/跪姿提髖跳/, 'kneel-jump'], [/跪姿提髖(?!跳)/, 'kneel-hip'], [/坐姿立定跳/, 'seated-jump'], [/單腳連續踝跳/, 'single-pogo'],
  [/落地動作練習/, 'lj-land', /小欄架做落地動作練習/g], [/連續 12 起跳/, 'lj-cont'], [/五步跳/, 'five-bound'], [/跨步跳/, 'bound', /踮腳跨步跳/g], [/墊步跳/, 'skip-jump', /單雙腳墊步跳/g],
  [/立定兩次跳/, 'double-broad'], [/拉力帶立定跳/, 'broad-jump'], [/立定三級跳/, 'tj-stand'], [/正正正反反正/, 'tj-combo'], [/背向跳/, 'hj-back'], [/圓弧跑/, 'hj-curve'], [/5 步助跑起跳摸高/, 'hj-touch'],

  // 重訓
  [/上搏/, 'power-clean', /分腿上搏/g], [/Hang Power Clean/i, 'hang-clean'], [/分腿上搏/, 'split-clean'], [/高拉/, 'high-pull'], [/跪姿送髖加抓舉/, 'kneeling-snatch'], [/壺鈴擺盪/, 'kb-swing'],
  [/借力推舉/, 'push-press', /(分腿|頸後)借力推舉/g], [/頸後借力推舉/, 'back-push-press'], [/分腿借力推舉|分腿蹲推舉/, 'split-push-press'],
  [/1\/4 ?蹲/, 'quarter-squat', /分腿 ?1\/4 ?蹲/g], [/Kbox ?分腿 ?1\/4 ?蹲/i, 'kbox-split'], [/半蹲/, 'half-squat', /(離心|等長|踮腳|椅子)半蹲|半蹲(滾動|推牆)/g], [/Kbox 離心半蹲/i, 'kbox-squat'], [/全蹲|後蹲舉/, 'full-squat'],
  [/硬舉/, 'deadlift', /(六角槓|分腿|Kbox ?|羅馬尼亞)硬舉/gi], [/六角槓硬舉/, 'trap-deadlift'], [/羅馬尼亞硬舉/, 'rdl', /單腳羅馬尼亞硬舉/g], [/單腳羅馬尼亞硬舉/, 'single-rdl'], [/地雷管 RDL/i, 'landmine-rdl'], [/分腿硬舉/, 'split-deadlift'], [/等長 ?Kbox ?硬舉/i, 'iso-kbox'],
  [/分腿蹲跳|交互蹲跳/, 'split-jump'], [/分腿蹲/, 'split-squat', /(尼亞|Kbox ?|後腳抬高)分腿蹲|分腿蹲(跳|推舉)/gi], [/後腳抬高分腿蹲/, 'rear-foot-split'], [/反向弓步/, 'reverse-lunge'], [/側弓步/, 'lateral-lunge'], [/箱上深蹲/, 'box-squat'], [/前蹲舉/, 'front-squat'], [/登階|蹬階/, 'step-up'], [/壺鈴單腳側抬腿/, 'kb-abduction'], [/臀推|髖橋/, 'hip-thrust'], [/仰臥推蹬/, 'foot-press'],
  [/Nordic/i, 'nordic'], [/慢速腿後收/, 'slow-curl'], [/單腳後收腿/, 'single-curl'], [/滑盤腿後收/, 'slider-curl'], [/屈膝舉踵/, 'soleus-raise'], [/靠牆勾腳尖/, 'tib-raise'], [/單腳舉踵/, 'calf-raise'], [/等長舉踵/, 'iso-calf'],
  [/臥推/, 'bench', /(單手|啞鈴)臥推/g], [/(單手|單腳啞鈴)臥推/, 'single-bench'], [/肩推/, 'shoulder-press', /半跪姿單手肩推/g], [/半跪姿單手肩推/, 'half-kneel-press'], [/飛鳥/, 'fly', /坐姿飛鳥/g], [/側平舉/, 'lateral-raise'], [/三頭/, 'triceps'], [/划船/, 'row', /(反式|單手啞鈴)划船/g], [/反式划船/, 'inverted-row'], [/單手啞鈴划船/, 'db-row'], [/伏地挺身/, 'push-up'],
  [/背肌/, 'back-ext', /(羅馬椅|腹|藥球)背肌/g], [/羅馬椅背肌水平/, 'roman-iso'],

  // 核心
  [/高平板|棒式/, 'plank', /鋸式棒式/g], [/鋸式棒式/, 'saw-plank'], [/側棒/, 'side-plank'], [/哥本哈根/, 'copenhagen'], [/死蟲/, 'deadbug'], [/V 字捲腹/i, 'v-up'], [/反向捲腹/, 'reverse-crunch'], [/抗旋轉/, 'anti-rotation'],
  [/鳥狗式/, 'bird-dog'], [/仰臥起坐砸藥球/, 'medball-slam'], [/藥球側拋/, 'medball-side'], [/橋式單腳提臀/, 'single-bridge'], [/坐姿抬腿/, 'seated-leg-raise'],
];
/** 在這一行的哪裡出現；拿掉的部分用同樣長度的空白補上，位置才不會跑掉 */
const findIn = (line, re, not) => (not ? line.replace(not, (m) => ' '.repeat(m.length)) : line).search(re);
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
  const hits = ALIASES.map(([re, id, not]) => [findIn(line, re, not), id]).filter(([at, id]) => at >= 0 && hasPicture(id));
  return [...new Set(hits.sort((a, b) => a[0] - b[0]).map(([, id]) => id))];
}

/** 一行寫了好幾個動作：圖要收起來，並標出是哪個動作 */
export const isMixedLine = (item) => !item?.exerciseId && !byName.has(String(item?.name || '').trim())
  && (/[、｜／]/.test(String(item?.name || '')) || pictureIdsOf(item).length > 2);
export const libraryItem = (id) => byId.get(id) || null;
