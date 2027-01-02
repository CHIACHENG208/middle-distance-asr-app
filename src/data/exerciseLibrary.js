import { parseFootText } from '../engine/core/footPattern';
import { SUPP_BORROW, SUPP_PATTERNS, SUPP_RAW, SUPP_SETS } from './suppExercises';

/**
 * 動作庫：每個動作都是獨立的一項訓練，可以單獨使用，也可以自由組合。
 * 劑量是起始值，教練可在課表裡改。主要由隊上原有的 J01–J16 課表拆出，跳高、跳遠與足踝動作依訓練文獻補齊。
 * 百分比依青少年阻力訓練建議從中等負荷開始（Lesinski 2016、ACSM 初學者建議）。
 */
export const EXERCISE_PATTERNS = [
  { id: 'power', label: '爆發', type: 'strength' },
  { id: 'squat', label: '蹲', type: 'strength' },
  { id: 'hinge', label: '臀腿後側', type: 'strength' },
  { id: 'single', label: '單腳', type: 'strength' },
  { id: 'posterior', label: '腿後', type: 'strength' },
  { id: 'calf', label: '小腿', type: 'strength' },
  { id: 'push', label: '上肢推', type: 'strength' },
  { id: 'pull', label: '上肢拉', type: 'strength' },
  { id: 'core', label: '核心', type: 'circuit' },
  ...SUPP_PATTERNS,
  { id: 'ankle', label: '足踝彈性', type: 'plyo' },
  { id: 'jump', label: '跳躍', type: 'plyo' },
  { id: 'drill', label: '跑姿與欄架', type: 'tech' },
  { id: 'longjump', label: '跳遠技術', type: 'tech' },
  { id: 'highjump', label: '跳高技術', type: 'tech' },
  { id: 'triplejump', label: '三級跳技術', type: 'tech' },
  { id: 'loaded', label: '負重移動', type: 'strength' },
  { id: 'warm', label: '熱身與活動度', type: 'moves' },
];
const TYPE_OF = Object.fromEntries(EXERCISE_PATTERNS.map((p) => [p.id, p.type]));

// [id, 名稱, 類別, 組, 次, 單位, 負荷, 休息秒, 提示]；負荷：數字＝%1RM（搭配 1RM 項目）、文字＝說明、null＝自重
const S = (id, name, pattern, sets, reps, measure, pct, ref, restSec, cue = '', level = 1) =>
  ({ id, name, pattern, sets, reps, measure, pct, ref, restSec, cue, level });
// 跳躍：wf 為衝擊加權（1 低、2 中、3 高）
const P = (id, name, pattern, sets, value, unit, wf, restSec, cue = '', level = 1, foot = '') =>
  ({ id, name, pattern, sets, reps: value, unit, wf, restSec, cue, level, ...(foot ? { footPattern: parseFootText(foot).pattern } : {}) });
/** 要拿重量、但重量由教練決定的動作：課表上不寫成「自體重」 */
const askLoad = (x) => ({ ...x, loadUnknown: true });
const TEN_UP = '加重時用能做 10 下以上的重量';
const LEAVE_3 = '做完還能再做 3 下';
const C = (id, name, sets, reps, equip = '地墊', cue = '') => ({ id, name, pattern: 'core', sets, reps, equip, cue, level: 1 });
const T = (id, name, pattern, sets, reps, unit, cue = '', approach = '', { foot = '', ...more } = {}) =>
  ({ id, name, pattern, sets, reps, unit, cue, approach, level: 1, ...more, ...(foot ? { footPattern: parseFootText(foot).pattern } : {}) });
// 每次休息：短程技術 2–3 分鐘、全程跳與步點丈量 4–5 分鐘（隊上 J16）
const SHORT = { restSec: 120 };
const MID = { restSec: 180 };
const FULL = { restSec: 240 };
const RUN_ONLY = { noJump: true };
const BELOW_15 = { bar: { mode: 'below', cm: 15 } };
// 負重移動：重量用公斤或體重百分比，量可以是公尺
const L = (id, name, sets, reps, measure, loadMode, loadValue, restSec, cue = '', level = 1) => ({ id, name, pattern: 'loaded', sets, reps, measure, loadMode, loadValue, restSec, cue, level });
const W = (id, name, sets, reps, unit, cue = '', run = false) => ({ id, name, pattern: 'warm', sets, reps, unit, cue, run, level: 1 });

const RAW = [
  S('hang-clean', '懸垂上搏', 'power', 3, 5, 'reps', 60, 'powerClean', 150, '先學會接槓再加重量'),
  S('power-clean', '上搏', 'power', 3, 4, 'reps', 75, 'powerClean', 180, '槓鈴貼著身體拉，身體完全伸直再接槓', 2),
  S('high-pull', '高拉', 'power', 3, 4, 'reps', 75, 'powerClean', 180, '盡量拉快', 2),
  S('split-clean', '分腿上搏', 'power', 3, 4, 'per_side', 60, 'powerClean', 150, '', 2),
  S('kb-swing', '壺鈴擺盪', 'power', 3, 8, 'reps', null, '', 90, '用臀部往前頂，手不要出力抬'),
  S('push-press', '借力推舉', 'power', 3, 5, 'reps', 65, 'benchPress', 150, '先用腿蹬，再順勢推上去'),
  S('split-push-press', '分腿借力推舉', 'power', 3, 5, 'per_side', 60, 'benchPress', 120),
  S('kneeling-snatch', '跪姿送髖加抓舉', 'power', 3, 5, 'per_side', null, '', 120),
  S('quarter-squat', '1/4 蹲', 'squat', 3, 6, 'reps', 75, 'quarterSquat', 180, '蹲下停住，馬上蹬起來', 2),
  S('half-squat', '半蹲', 'squat', 3, 8, 'reps', 67, 'squat', 150, '蹲到坐椅子的高度'),
  S('full-squat', '全蹲', 'squat', 3, 6, 'reps', 67, 'squat', 150, '膝蓋對準腳尖'),
  S('goblet-squat', '高腳杯深蹲', 'squat', 3, 10, 'reps', null, '', 90, '新手先從這個開始'),
  S('kbox-squat', 'Kbox 離心半蹲', 'squat', 3, 8, 'reps', null, '', 180, '往下時自己用力煞住', 2),
  S('foot-press', '仰臥推蹬（腳踝滾動）', 'squat', 3, 12, 'reps', null, '', 90),
  S('trap-deadlift', '六角槓硬舉', 'hinge', 3, 6, 'reps', 67, 'deadlift', 150, '背打直'),
  S('deadlift', '硬舉', 'hinge', 3, 5, 'reps', 75, 'deadlift', 180, '背打直', 2),
  S('rdl', '羅馬尼亞硬舉 (RDL)', 'hinge', 3, 8, 'reps', 60, 'deadlift', 120, '髖往後推，感覺腿後拉長'),
  S('landmine-rdl', '地雷管 RDL', 'hinge', 3, 6, 'per_side', null, '', 90),
  S('hip-thrust', '臀推', 'hinge', 3, 8, 'reps', null, '', 120, '頂端停 1 秒'),
  S('glute-bridge', '負重髖橋', 'hinge', 3, 12, 'reps', null, '', 90),
  S('iso-kbox', '等長 Kbox 硬舉', 'hinge', 3, 5, 'seconds', null, '', 150, '全力撐住', 2),
  S('split-squat', '分腿蹲', 'single', 3, 8, 'per_side', null, '', 90, '後腳可放高台'),
  S('kbox-split', 'Kbox 分腿 1/4 蹲', 'single', 3, 5, 'per_side', null, '', 150, '', 2),
  S('step-up', '登階', 'single', 3, 6, 'per_side', null, '', 90, '不要用後腳蹬'),
  S('split-deadlift', '分腿硬舉', 'single', 3, 6, 'per_side', null, '', 90),
  S('walking-lunge', '弓步走', 'single', 3, 8, 'per_side', null, '', 90),
  S('kb-abduction', '壺鈴單腳側抬腿', 'single', 3, 8, 'per_side', null, '', 60),
  S('nordic', 'Nordic 腿後離心', 'posterior', 3, 5, 'reps', null, '', 120, '慢慢放，撐不住再用手'),
  S('slow-curl', '慢速腿後收', 'posterior', 3, 4, 'reps', null, '', 120, '放 8 秒、收 8 秒'),
  S('single-curl', '單腳腿後收', 'posterior', 3, 6, 'per_side', null, '', 90),
  S('hang-kick', '懸垂躬身擺腿', 'posterior', 3, 6, 'per_side', null, '', 90),
  S('calf-raise', '單腳舉踵', 'calf', 3, 10, 'per_side', null, '', 60, '到頂停 1 秒'),
  S('iso-calf', '等長舉踵', 'calf', 4, 8, 'seconds', null, '', 60),
  S('wall-iso', '踮腳半蹲推牆等長', 'calf', 4, 20, 'seconds', null, '', 60),
  S('bench', '臥推', 'push', 3, 8, 'reps', 65, 'benchPress', 120),
  S('single-bench', '單手啞鈴臥推', 'push', 3, 8, 'per_side', null, '', 90),
  S('shoulder-press', '肩推', 'push', 3, 8, 'reps', null, '', 90),
  S('fly', '飛鳥', 'push', 3, 10, 'reps', null, '', 60),
  S('lateral-raise', '側平舉', 'push', 3, 10, 'reps', null, '', 60),
  S('triceps', '三頭肌伸展', 'push', 3, 10, 'reps', null, '', 60),
  S('row', '划船', 'pull', 3, 8, 'reps', null, '', 90, '腰不要晃'),
  S('back-ext', '背肌', 'pull', 3, 12, 'reps', null, '', 60),
  S('roman-iso', '羅馬椅等長', 'pull', 3, 30, 'seconds', null, '', 60),

  // 2027-01 新增。起始量照 CSCS 國中規範（CSCS_YOUTH：1–3 組 × 6–15 下）取 2 組；組數、次數、休息是起始值。
  // 起始重量要能做 10–15 下（Dahab 與 McCambridge 2009，https://doi.org/10.1177/1941738109334215）：
  // 每組 6 下的用「能做 10 下以上」，8、10 下的用「做完還能再做 3 下」（留餘力的做法：Arede 2020，17 歲以下女籃 14 人，https://doi.org/10.23736/S0022-4707.20.10907-1）。
  S('push-up', '伏地挺身', 'push', 2, 8, 'reps', null, '', 60, '身體一直線，胸口靠近地面再推直'),
  S('inverted-row', '反式划船', 'pull', 2, 8, 'reps', null, '', 90, '身體一直線，把胸口拉到槓'),
  askLoad(S('db-row', '單手啞鈴划船', 'pull', 2, 10, 'per_side', null, '', 60, `背打平，手肘往髖部拉，身體不轉；${LEAVE_3}`)),
  askLoad(S('box-squat', '箱上深蹲', 'squat', 2, 8, 'reps', null, '', 90, `髖往後坐，輕碰箱子就站起來；先徒手，加重後${LEAVE_3}`)),
  askLoad(S('front-squat', '前蹲舉', 'squat', 2, 6, 'reps', null, '', 150, `手肘抬高，胸口朝前，直直往下蹲；用能做 10 下以上的重量`, 2)),
  askLoad(S('rear-foot-split', '後腳抬高分腿蹲', 'single', 2, 6, 'per_side', null, '', 90, `重量放前腳，直直往下蹲；先徒手，${TEN_UP}`, 2)),
  askLoad(S('reverse-lunge', '反向弓步', 'single', 2, 8, 'per_side', null, '', 60, `往後踩，前腳蹬回來站直；先徒手，加重後${LEAVE_3}`)),
  askLoad(S('lateral-lunge', '側弓步', 'single', 2, 6, 'per_side', null, '', 60, `往旁邊跨，髖往後坐，另一腳伸直；先徒手，${TEN_UP}`)),
  askLoad(S('single-rdl', '單腳羅馬尼亞硬舉', 'hinge', 2, 6, 'per_side', null, '', 90, `髖往後推，後腳和身體一直線，骨盆不要翻開；先徒手，${TEN_UP}`, 2)),
  S('slider-curl', '滑盤腿後收', 'posterior', 2, 6, 'reps', null, '', 90, '髖頂高，慢慢滑出去 3 秒再收回來', 2),
  S('soleus-raise', '屈膝舉踵', 'calf', 2, 15, 'reps', null, '', 60, '膝蓋一直彎著，腳跟抬到最高再慢慢放'),
  S('tib-raise', '靠牆勾腳尖', 'calf', 2, 15, 'reps', null, '', 45, '背靠牆，腳尖往上勾到最高，慢慢放'),
  askLoad(S('half-kneel-press', '半跪姿單手肩推', 'push', 2, 8, 'per_side', null, '', 60, `身體不後仰，單手推過頭；${LEAVE_3}`)),
  C('bird-dog', '鳥狗式', 2, '6/邊', '地墊', '背打平，對側手腳伸直停 3 秒'),

  C('plank', '棒式', 3, '30 秒'), C('side-plank', '側棒', 3, '20 秒/邊'), C('copenhagen', '哥本哈根內收', 3, '15 秒/邊'),
  C('deadbug', '瑜伽球死蟲', 3, '8/邊', '瑜伽球'), C('v-up', 'V 字捲腹', 3, '10 下'), C('reverse-crunch', '反向捲腹', 3, '12 下'),
  C('saw-plank', '鋸式棒式', 3, '10 下'), C('anti-rotation', '拉力帶抗旋轉', 3, '8/邊', '拉力帶'), C('hip-rotation', '彈力繩支撐轉髖', 3, '10/邊', '彈力繩'),
  C('medball-slam', '仰臥起坐砸藥球', 3, '8 下', '藥球'), C('medball-side', '藥球側拋', 3, '6/邊', '藥球'), C('medball-back', '藥球大弓背', 3, '6 下', '藥球'),
  C('kb-side', '仰臥壺鈴側擺', 3, '4/邊', '壺鈴'), C('kneel-hip', '跪姿提髖', 3, '12 下'),

  P('toe-walk', '踮腳走', 'ankle', 3, 15, 'm', 1, 45), P('rope', '跳繩', 'ankle', 3, 30, 'reps', 1, 60, '用腳踝跳，膝蓋少彎'),
  P('pogo', 'Pogo 跳', 'ankle', 3, 10, 'reps', 1.5, 60, '腳踝撐緊，一碰地就彈起來'), P('single-pogo', '單腳 Pogo 跳', 'ankle', 2, 10, 'reps', 2, 90, '左右各做', 2),
  P('wall-run', '推牆快速抬腿', 'ankle', 3, 20, 'reps', 1, 60),
  P('box-jump', '跳箱（跳上、走下）', 'jump', 3, 5, 'reps', 1.5, 90, '落地輕'), P('broad-jump', '立定跳遠', 'jump', 3, 5, 'reps', 2, 120),
  P('double-broad', '立定兩次跳', 'jump', 3, 6, 'reps', 2, 120), P('split-jump', '分腿蹲跳', 'jump', 3, 8, 'reps', 2, 120),
  P('tuck-jump', '抱膝跳', 'jump', 3, 6, 'reps', 2, 120), P('seated-jump', '坐姿立定跳', 'jump', 3, 5, 'reps', 2, 120),
  P('kneel-jump', '跪姿提髖跳', 'jump', 3, 5, 'reps', 2, 120), P('hurdle-hop', '連續跳欄架', 'jump', 4, 6, 'reps', 2.5, 150, '欄架高度以彈得起來為準', 2),
  P('single-hurdle', '單腳跳小欄架', 'jump', 3, 6, 'reps', 2.5, 150, '', 2), P('bound', '跨步跳', 'jump', 4, 8, 'reps', 2.5, 150, '腳往下往後扒', 2, '左右'),
  P('skip-jump', '墊步跳', 'jump', 4, 8, 'reps', 1.5, 90, '', 1, '左墊左右墊右'), P('five-bound', '立定五步跳', 'jump', 4, 5, 'reps', 2.5, 180, '', 2, '站左右左右雙'),
  P('drop-jump', '下落跳（20–30cm）', 'jump', 3, 5, 'reps', 3, 180, '一般跳躍都跳得穩了再做', 3),
  P('low-box', '低箱彈跳（15–20cm）', 'jump', 2, 5, 'reps', 2.5, 120, '落地就彈，膝蓋只彎一點', 2),

  T('hurdle-walk', '走欄', 'drill', 4, 8, '欄', '骨盆朝正前方'), T('hurdle-under', '穿欄', 'drill', 4, 8, '欄'), T('hurdle-side', '側欄', 'drill', 4, 8, '欄'),
  T('a-skip', 'A Skip', 'drill', 3, 20, 'm', '腳踩在身體正下方', '', { foot: '左墊左右墊右' }), T('b-skip', 'B Skip', 'drill', 3, 20, 'm', '', '', { foot: '左墊左右墊右' }), T('straight-bound', '直膝跑', 'drill', 3, 20, 'm'),
  T('disc-run', '圓盤跑', 'drill', 6, 30, 'm', '前半慢、後半快'), T('three-step-hurdle', '三步過欄', 'drill', 5, 3, '欄', '節奏對了再拉開欄距'), T('lead-trail', '領腿與跟腿分解', 'drill', 4, 5, '欄'),
  // 接力與跨欄：次數是起始值，沒有直接對應的文獻
  T('wicket', 'Wicket Run（小欄架）', 'drill', 6, 6, '欄', '重心維持高，腳踩在身體下面', '', { restSec: 180 }),
  T('relay-stand', '原地接棒', 'drill', 2, 10, '次', '喊「接」才伸手，接的人不回頭', '', { restSec: 10 }), T('relay-jog', '慢跑接棒', 'drill', 1, 8, '次', '兩個人速度一樣了再給棒', '', { restSec: 90 }),
  T('relay-mark', '量起跑記號', 'drill', 1, 3, '次', '用腳掌量，記下幾個腳掌，比賽貼膠帶', '', { restSec: 120 }), T('relay-full', '全速接棒', 'drill', 1, 3, '次', '在接力區裡完成，手穩定不晃', '', { restSec: 480 }),
  T('relay-bend', '彎道接棒', 'drill', 1, 4, '次', '1→2 棒和 3→4 棒都要練，分清楚站內側或外側', '', { restSec: 300 }), T('relay-400', '1600m 接力接棒', 'drill', 1, 4, '次', '接的人先看好位置，帶速度起跑', '', { restSec: 180 }),
  T('hurdle-start', '起跑到第 1 欄', 'drill', 1, 3, '趟', '步數固定，欄前不要踩小碎步', '', { restSec: 180 }), T('hurdle-three', '前 3 欄', 'drill', 1, 6, '趟', '攻欄腳主動下壓', '', { restSec: 240 }),
  T('hurdle-low', '低欄三步節奏（5 欄）', 'drill', 1, 6, '趟', '先求節奏對，不求快', '', { restSec: 180 }), T('hurdle-five', '5 欄（欄距縮短）', 'drill', 1, 4, '趟', '欄距縮短 0.3–0.5m，步頻快', '', { restSec: 360 }),
  T('hurdle-seven', '7 欄', 'drill', 1, 3, '趟', '後面幾欄也要主動攻，不跳高', '', { restSec: 480 }), T('hurdle-400', '400m 跨欄步數（直道 3 欄）', 'drill', 1, 4, '趟', '兩隻腳都要能攻欄', '', { restSec: 300 }),

  T('lj-drill', '推拉踏分解起跳', 'longjump', 4, 4, '次', '倒數第二步不要跨大'), T('lj-four', '4 步助跑起跳', 'longjump', 1, 8, '次', '起跳腳快速往下扒', '4', SHORT),
  T('lj-short', '6–8 步助跑跳遠', 'longjump', 1, 8, '次', '不要減速，直接起跳', '6–8', SHORT), T('lj-mid', '8–12 步助跑跳遠', 'longjump', 1, 6, '次', '休息夠再跳', '8–12', MID),
  T('lj-run', '全程助跑步點', 'longjump', 1, 6, '趟', '只跑步點不落坑', '全程', { ...FULL, ...RUN_ONLY }), T('lj-full', '全程助跑跳遠', 'longjump', 1, 5, '次', '每次休息夠再跳', '全程', FULL),
  T('lj-land', '落地動作分解', 'longjump', 3, 6, '次', '腳跟先到，臀部跟上', '', RUN_ONLY), T('lj-cont', '連續起跳', 'longjump', 4, 6, '次', '節奏 1-2-跳'),
  T('lj-board', '短助跑踩板（不起跳）', 'longjump', 1, 6, '趟', '眼睛看前面，不低頭找板', '8–10', { ...MID, ...RUN_ONLY }),

  T('hj-curve', '弧線跑', 'highjump', 1, 6, '趟', '沿半徑 5–7m 的圓跑半圈，整個人往圓心傾，不折腰', '', RUN_ONLY), T('hj-runby', '全程助跑不起跳', 'highjump', 1, 6, '趟', '看步點和最後三步的節奏', '全程', { ...FULL, ...RUN_ONLY }),
  T('hj-scissor', '剪式跳', 'highjump', 1, 8, '次', '往上跳，擺動腿抬高', '3–5'), T('hj-back', '立定背向跳', 'highjump', 1, 8, '次', '肩膀先過、髖往上頂'),
  T('hj-touch', '5 步助跑起跳摸高', 'highjump', 1, 8, '次', '起跳快，不蹲深', '5', SHORT), T('hj-short', '短助跑過桿', 'highjump', 1, 8, '次', '桿子下面要有餘裕，專心把動作做對', '5', { ...SHORT, ...BELOW_15 }),
  T('hj-full', '全助跑過桿', 'highjump', 1, 10, '次', '最多跳 15 次', '全程', { ...FULL, ...BELOW_15 }),
  T('hj-rhythm', '三步節奏跑跳', 'highjump', 1, 6, '趟', '最後兩步像快拍兩下地板', '3'), T('hj-snake', '蛇形跑', 'highjump', 1, 4, '趟', '繞角錐外側跑，進彎時加快', '', RUN_ONLY),
  T('hj-transition', '直線轉弧線', 'highjump', 1, 5, '趟', '直線 2–4 步接弧線 5 步，從標記外側滑進彎道，不起跳', '7–9', RUN_ONLY), T('hj-curve5', '5 步弧線跑過', 'highjump', 1, 5, '趟', '不起跳，看起跳腳落在哪裡', '5', RUN_ONLY),
  T('hj-pop', '5 步弧線輕跳', 'highjump', 1, 6, '次', '往天花板跳，不過桿；膝蓋會痛就只跑過', '5', SHORT),
  T('hj-135', '1-3-5 步節奏起跳', 'highjump', 2, 5, '次', '踩快、往上彈，每次起跳前不要停', '1–5'), T('hj-short7', '7 步助跑過桿', 'highjump', 1, 6, '次', '直線 2 步接弧線 5 步', '7', { ...SHORT, ...BELOW_15 }),
  T('hj-lowwalk', '低重心弓步慢走', 'highjump', 2, 6, '步/邊', '膝蓋保持彎曲，屁股不要忽高忽低', '', RUN_ONLY), T('hj-curverun', '弧線快跑', 'highjump', 1, 3, '趟', '彎道最快的一段 30m，每趟休 5 分鐘', '', { restSec: 300, ...RUN_ONLY }),
  T('hj-plant', '走步放腳', 'highjump', 2, 8, '次', '全腳掌踩在身體前面，腿撐直，提膝停 2 秒', '', RUN_ONLY), T('hj-drive', '墊步提膝定格', 'highjump', 2, 6, '次', '擺動腿膝蓋帶到水平，停在上面'),
  T('hj-straight3', '3 步直線起跳', 'highjump', 1, 6, '次', '最後一步快快踩，往上跳，兩腳落地', '3'),

  // 動作取自隊上 J16 與公開三級跳教材（4 步、6 步助跑）；J16 沒寫的次數從低量開始
  T('tj-stand', '立定三級跳', 'triplejump', 1, 6, '次', '三跳的節奏一樣，不要第一跳太高', '', { ...SHORT, foot: '站正正反雙' }),
  T('tj-hopstep', '單腳跳接跨步跳', 'triplejump', 1, 6, '次', '第二跳往前推，不要急著落地', '', { ...SHORT, foot: '正正反' }),
  T('tj-combo', '正正正反反正', 'triplejump', 1, 8, '次', '每一步都往前，腳往下往後扒', '', { ...SHORT, foot: '正正正反反正' }),
  T('tj-four', '4 步助跑三級跳', 'triplejump', 1, 6, '次', '輕鬆助跑，先把三跳節奏跳對', '4', SHORT),
  T('tj-six', '6 步助跑三級跳', 'triplejump', 1, 6, '次', '第一跳往前不往上', '6', MID),
  T('tj-run', '全程助跑步點（三級跳）', 'triplejump', 1, 6, '趟', '只跑步點不起跳', '全程', { ...FULL, ...RUN_ONLY }),
  T('tj-full', '全程助跑三級跳', 'triplejump', 1, 4, '次', '每次休息夠再跳', '全程', FULL),

  L('bag-carry', '扛沙袋走', 3, 20, 'meters', 'pct_bw', 15, 90, '身體站直，步伐小而穩'), L('bag-hug', '抱沙袋走', 3, 20, 'meters', 'pct_bw', 15, 90, '沙袋貼緊胸口，不要往後仰'),
  L('farmer', '農夫走路', 3, 20, 'meters', 'pct_bw', 20, 90, '兩手提重物，肩膀不聳起'), L('suitcase', '單手提重物走', 3, 20, 'meters', 'pct_bw', 10, 60, '身體不要歪一邊，左右各做'),
  L('bag-lunge', '沙袋弓步走', 3, 8, 'per_side', 'pct_bw', 10, 90, '膝蓋對準腳尖'), L('bag-squat', '沙袋深蹲', 3, 10, 'reps', 'pct_bw', 15, 90, '沙袋抱在胸前，背打直'),
  L('bag-shoulder', '沙袋上肩', 3, 5, 'per_side', 'pct_bw', 15, 120, '用腿和臀部發力，背打直', 2), L('bag-throw', '沙袋往後拋', 3, 5, 'reps', 'fixed_kg', 5, 120, '用腿蹬，確認後面沒有人', 2),
  L('sled-push-walk', '推雪橇走', 3, 20, 'meters', 'pct_bw', 40, 120, '身體前傾，一步一步用力蹬'), L('sled-back-walk', '倒退拉雪橇走', 3, 20, 'meters', 'pct_bw', 30, 120, '坐低一點，腳掌踩滿'),

  W('wm-jog', '慢跑', 1, 800, 'm', '能聊天的速度', true), W('wm-strides', '漸速跑', 3, 60, 'm', '慢慢加快，不用到全力', true), W('wm-legswing', '前後、左右擺腿', 1, 10, 'per_side'),
  W('wm-lunge-twist', '弓步轉體', 1, 5, 'per_side', '膝蓋對準腳尖'), W('wm-lunge', '弓步走', 1, 8, 'per_side'), W('wm-hip', '髖關節繞環', 1, 8, 'per_side'), W('wm-ankle', '腳踝繞環', 1, 10, 'per_side'),
  W('wm-inchworm', '毛毛蟲爬', 1, 5, 'reps', '腿盡量伸直，手慢慢往前走'), W('wm-squat', '徒手深蹲', 2, 10, 'reps'), W('wm-bridge', '臀橋', 2, 10, 'reps', '頂端停 1 秒'),
  W('wm-askip', 'A Skip（熱身）', 2, 20, 'm', '腳踩在身體正下方'), W('wm-highknee', '高抬腿', 2, 20, 'm'), W('wm-buttkick', '後踢腿跑', 2, 20, 'm'), W('wm-straight', '直膝跑（熱身）', 2, 20, 'm'), W('wm-pogo', '腳踝彈跳', 2, 10, 'reps', '輕輕彈，膝蓋少彎'),
  W('wm-cool', '緩和跑', 1, 800, 'm', '越跑越慢', true), W('wm-ham', '腿後伸展', 1, 30, 'seconds', '左右都做'), W('wm-quad', '大腿前側伸展', 1, 30, 'seconds', '左右都做'), W('wm-calf', '小腿伸展', 1, 30, 'seconds', '左右都做'),

  ...SUPP_RAW,
];

export const EXERCISES = RAW.map((x) => ({ ...x, type: TYPE_OF[x.pattern] }));
export const EXERCISE_MAP = new Map(EXERCISES.map((x) => [x.id, x]));

// 別的分類已經有的動作（A Skip、踮腳半蹲推牆…），放進補強時換成補強的單位和器材
const BORROWED = Object.entries(SUPP_BORROW).map(([id, over]) => {
  const x = EXERCISE_MAP.get(id);
  return { id, name: x.name, cue: x.cue || '', level: 1, ...over, equip: SUPP_PATTERNS.find((p) => p.id === over.pattern).equip, type: 'supp' };
});
const OFTEN = SUPP_SETS.flatMap((s) => s.picks);
const often = (x) => (OFTEN.includes(x.id) ? OFTEN.indexOf(x.id) : OFTEN.length);
/** 補強某一類的全部動作：最常做的排前面，教練自己加的在最後 */
export const suppExercises = (pattern, custom = []) => [...allExercises(custom).filter((x) => x.type === 'supp' && !x.custom), ...BORROWED, ...allExercises(custom).filter((x) => x.type === 'supp' && x.custom)]
  .filter((x) => !pattern || x.pattern === pattern).sort((a, b) => often(a) - often(b));

/** 教練自己加的動作和內建動作用同一份清單 */
export function allExercises(custom = []) {
  return [...EXERCISES, ...custom.filter((c) => c?.name && TYPE_OF[c.pattern]).map((c) => ({ sets: 3, reps: 8, level: 1, restSec: 90, cue: '', measure: 'reps', unit: 'reps', wf: 2, ...c, type: TYPE_OF[c.pattern], custom: true }))];
}

let seq = 0;
const uid = (p) => `${p}-${Date.now().toString(36)}-${(seq += 1)}`;

/** 動作 → 課表積木裡的一列 */
export function toItem(ex, over = {}) {
  const x = { ...ex, ...over };
  if (x.type === 'moves') return { id: uid('mv'), exerciseId: x.id, name: x.name, sets: x.sets, amount: x.reps, unit: x.unit, run: Boolean(x.run), cue: x.cue || '' };
  if (x.type === 'supp') return { id: uid('sp'), exerciseId: x.id, name: x.name, sets: x.sets, amount: x.reps, unit: x.unit, run: false, cue: x.cue || '', equip: x.equip || '', band: '' };
  if (x.type === 'strength') {
    return {
      id: uid('ex'), exerciseId: x.id, name: x.name, sets: x.sets, measureMode: x.measure || 'reps', repsValue: x.reps,
      loadMode: x.loadMode || (x.pct ? 'pct_1rm' : 'bodyweight'), loadValue: x.loadValue || x.pct || '', refLift: x.ref || '', restSec: x.restSec,
      pairedWithPrev: false, tempo: '', pyramidText: '', maleSpec: '', femaleSpec: '', cue: x.cue || '',
      ...(x.loadUnknown ? { loadUnknown: true } : {}),
    };
  }
  if (x.type === 'circuit') return { id: uid('ci'), exerciseId: x.id, name: x.name, sets: x.sets, repsText: String(x.reps), equip: x.equip || '' };
  if (x.type === 'plyo') return { id: uid('pl'), exerciseId: x.id, name: x.name, sets: x.sets, value: x.reps, unit: x.unit, wf: x.wf, restSec: x.restSec, equip: '', cue: x.cue || '', ...(x.footPattern ? { footPattern: x.footPattern } : {}) };
  return { id: uid('tc'), exerciseId: x.id, name: x.name, sets: x.sets, reps: x.reps, unit: x.unit, approachSteps: x.approach || '', maleSpec: '', femaleSpec: '', cue: x.cue || '',
    ...Object.fromEntries(['restSec', 'noJump', 'bar', 'footPattern'].filter((k) => x[k]).map((k) => [k, x[k]])) };
}

const TITLES = { strength: '肌力', circuit: '核心', supp: '彈力帶補強', plyo: '跳躍', tech: '專項技術', moves: '熱身動作' };
const ORDER = ['moves', 'tech', 'plyo', 'strength', 'circuit', 'supp'];
const DISCIPLINE = { highjump: 'highJump', longjump: 'longJump', triplejump: 'tripleJump' };

/** 把選好的動作組成積木；同類放一起，已有同類積木就接在後面 */
export function addExercises(blocks = [], picks = []) {
  const next = blocks.map((b) => ({ ...b }));
  const types = [...new Set(picks.map((p) => p.type))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  for (const type of types) {
    const items = picks.filter((p) => p.type === type).map((p) => toItem(p));
    const at = next.findIndex((b) => b.type === type && (type !== 'circuit' || b.mode === 'list'));
    if (at >= 0) {
      next[at] = { ...next[at], items: [...(next[at].items || []).filter((it) => String(it.name || '').trim()), ...items] };
      continue;
    }
    const jump = picks.find((p) => DISCIPLINE[p.pattern]); // 跑姿和跳躍技術排在一起時，以跳躍項目為準
    next.push({
      id: uid('blk'), type, title: TITLES[type], items,
      fatigueRule: type === 'plyo' ? 'skip_on_red' : ['circuit', 'moves', 'supp'].includes(type) ? 'keep' : 'reduce',
      ...(type === 'circuit' ? { mode: 'list', workSec: 30, stationRestSec: 15, rounds: 3, roundRestSec: 120 } : {}),
      ...(type === 'tech' ? { discipline: DISCIPLINE[jump?.pattern] || 'hurdle', autoInjectTechMarks: Boolean(jump) || picks.some((p) => p.id === 'three-step-hurdle') } : {}),
    });
  }
  return next;
}

/** 以 id 取動作並覆寫劑量：'half-squat:4x6@72' */
export function pick(spec) {
  const [id, dose] = spec.split(':');
  const ex = EXERCISE_MAP.get(id);
  if (!ex) throw new Error(`動作庫沒有 ${id}`);
  const m = /^(\d+)x([^@]+)(?:@(\d+))?$/.exec(dose || '');
  if (!m) return ex;
  return { ...ex, sets: Number(m[1]), reps: ex.type === 'circuit' ? m[2] : Number(m[2]), ...(m[3] ? { pct: Number(m[3]) } : {}) };
}
