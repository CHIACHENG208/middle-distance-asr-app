import { formatLoadRatio } from '../engine/core/loadUnification';
import {
  CORE_DISCIPLINE_MAP,
  CORE_EQUIPMENT_MAP,
  DISCIPLINE_THEMES,
  EXTENDED_METRICS_CATALOG,
} from './metricsCatalogExtended';
import { formatHrvBand } from '../engine/core/hrvMonitor';

export { DISCIPLINE_THEMES };

export const METRIC_CATEGORIES = [
  { id: 'pmc', label: '體能與疲勞 (PMC)', short: 'PMC 模型', count: 5 },
  { id: 'aerobic', label: '有氧耐力與心率', short: '有氧與心率', count: 5 },
  { id: 'hrv', label: '早上的恢復狀況 (HRV)', short: 'HRV 恢復', count: 3 },
  { id: 'biomech', label: '跑姿數據', short: '跑姿', count: 8 },
  { id: 'subjective', label: '自己覺得多累 (sRPE)', short: '主觀負荷', count: 4 },
  { id: 'vdot', label: 'VDOT 跑力與配速', short: 'VDOT', count: 3 },
  { id: 'jumps_eval', label: '跳躍與爆發力', short: '跳部爆發', count: 11 },
  { id: 'sprint_eval', label: '短跑計時與衝刺量', short: '短跑', count: 5 },
  { id: 'strength_eval', label: '肌力、1RM 與無氧功率', short: '肌力重訓', count: 3 },
  { id: 'youth_safety', label: '青少年生長與疼痛警示', short: '青少年安全', count: 3 },
];

/**
 * 既有 28 項中長跑與通用監控指標
 */
const CORE_METRICS_CATALOG = [
  // ==================== 1. PMC (5) ====================
  {
    id: 'ctl',
    code: 'CTL',
    name: '長期體能負荷 (Chronic Training Load)',
    category: 'pmc',
    unit: 'AU (42天指數加權平均)',
    definition:
      '過去 6 週平均每天練多少。數字越大，代表身體越習慣這個訓練量。',
    formula: 'CTL_today = CTL_yesterday + (TRIMP_today - CTL_yesterday) × (1 - e^(-1/42))',
    benchmark:
      '準備期每週加 3–5 就好。800m／1500m 選手多在 45–75，全馬選手約 65–95。',
    tip: '一週增加超過 8，容易恢復不過來或感冒。每 3–4 週安排一週減量。',
    getLive: (an) => ({
      value: `${an.pmc.ctl} AU`,
      sub: `週變動 ${an.pmc.weeklyCtlDelta >= 0 ? '+' : ''}${an.pmc.weeklyCtlDelta} AU`,
      status: an.pmc.weeklyCtlDelta > 8 ? 'amber' : 'green',
    }),
  },
  {
    id: 'atl',
    code: 'ATL',
    name: '短期急性疲勞 (Acute Training Load)',
    category: 'pmc',
    unit: 'AU (7天指數加權平均)',
    definition:
      '過去 7 天練了多少。跑完間歇或長跑會明顯上升，休息幾天就會降下來。',
    formula: 'ATL_today = ATL_yesterday + (TRIMP_today - ATL_yesterday) × (1 - e^(-1/7))',
    benchmark: '跑重的課那天高於 CTL 很正常；連續好幾天都高很多，就要留意疲勞。',
    tip: 'ATL 明顯升高，早上的 HRV 又連續偏低時，把重的課改成恢復跑或休息。',
    getLive: (an) => ({
      value: `${an.pmc.atl} AU`,
      sub: an.pmc.atl > an.pmc.ctl ? '高於長期基準' : '低於長期基準',
      status: an.pmc.acwr > 1.3 ? 'amber' : 'green',
    }),
  },
  {
    id: 'tsb',
    code: 'TSB',
    name: '訓練壓力平衡 (Training Stress Balance)',
    category: 'pmc',
    unit: 'AU (淨差值)',
    definition:
      '長期體能減掉近期疲勞。正的代表比較有精神，負的代表正在累積訓練、比較累。',
    formula: 'TSB = CTL - ATL',
    benchmark: '平常訓練：-12 到 +5；重要比賽前：+5 到 +20；低於 -25 代表太累了。',
    tip: '賽前 10–14 天開始減量，讓 TSB 回到 +5 到 +15，比賽當天比較有精神。',
    getLive: (an) => ({
      value: `${an.pmc.tsb >= 0 ? '+' : ''}${an.pmc.tsb} AU`,
      sub: an.pmc.tsbLabel,
      status: an.pmc.tsbStatus,
    }),
  },
  {
    id: 'acwr',
    code: 'ACWR',
    name: '近期負荷變化 (ACWR)',
    category: 'pmc',
    unit: '比值 (Ratio)',
    definition:
      '近 7 天和平常比起來，量增加得多快。只看增加的速度，不代表會不會受傷；能不能預測受傷，研究還沒有定論（Impellizzeri 2020；Lolli 2019）。',
    formula: 'ACWR = ATL (7天急性負荷) / CTL (42天慢性負荷)',
    benchmark: '平穩：0.80 ~ 1.30；增加中：1.30 ~ 1.50；大幅增加：> 1.50（門檻可在後台調整）。',
    tip: '先看每週增加幾 % 和總量，這個數字只當參考。偏高時，再看痠痛、疼痛回報和 HRV。',
    getLive: (an) => ({
      value: formatLoadRatio(an.pmc),
      sub: an.pmc.acwrLabel,
      status: an.pmc.acwrStatus,
    }),
  },
  {
    id: 'trimp',
    code: 'TRIMP',
    name: '心率訓練衝量 (Banister Training Impulse)',
    category: 'pmc',
    unit: 'pts',
    definition:
      '用運動時間和心率算出這堂課對心肺有多累，男女的算法不同。',
    formula: '男：t × ΔHR × 0.64e^(1.92×ΔHR)；女：t × ΔHR × 0.86e^(1.67×ΔHR)',
    benchmark: '恢復慢跑 40–80；中長距離有氧或節奏跑 110–200；間歇 120–180。',
    tip: '天氣熱，心率會變高，數字也會跟著高。短距離衝刺心率來不及上升，會算得太低，請一起看 sRPE。',
    getLive: (an) => ({
      value: `${an.pmc.latestTrimp} pts`,
      sub: `${an.athlete.sex === 'female' ? '女性係數' : '男性係數'}（最近單次）`,
      status: an.pmc.latestTrimp > 220 ? 'amber' : 'green',
    }),
  },

  // ==================== 2. Aerobic & CV (5) ====================
  {
    id: 'ef',
    code: 'EF',
    name: '有氧效率因子 (Efficiency Factor)',
    category: 'aerobic',
    unit: 'm/min/bpm',
    definition:
      '每跳一下心臟能跑多遠。同樣的心率跑得越快，數字越高。',
    formula: 'EF = 速度 (m/min) / 平均心率 (bpm)',
    benchmark: '進階跑者約 1.35 ~ 1.65；專項中長跑選手常達 1.65 ~ 1.85+。',
    tip: '在差不多的心率下比較，數字慢慢上升，代表有氧進步了。',
    getLive: (an) => ({
      value: `${an.ef.overallEf}`,
      sub: 'm/min/bpm',
      status: an.ef.overallEf >= 1.5 ? 'green' : 'amber',
    }),
  },
  {
    id: 'pahr',
    code: 'Pa:Hr %',
    name: '有氧解耦率 / 心率漂移 (Aerobic Decoupling)',
    category: 'aerobic',
    unit: '%',
    definition:
      '比較一趟長跑前半和後半的心率效率。後半掉很多，代表有氧耐力還不夠。',
    formula: 'Pa:Hr % = ((EF_前半 - EF_後半) / EF_前半) × 100%',
    benchmark: '低於 3.5%：很穩；3.5–5%：還可以；高於 5%：後半心率明顯飆高。',
    tip: '超過 5%，通常是這個距離對他還太長，或天氣熱、水喝不夠。',
    getLive: (an) => ({
      value: `${an.ef.paHrPct}%`,
      sub: an.ef.label,
      status: an.ef.status,
    }),
  },
  {
    id: 'gap',
    code: 'GAP',
    name: '坡度調整等效配速 (Grade Adjusted Pace)',
    category: 'aerobic',
    unit: '分:秒 / km',
    definition:
      '把上坡、下坡的配速換算成平地配速，跑山路時比較好判斷實際有多累。',
    formula: 'Minetti (2002)：Cr(i) = 155.4i⁵ - 30.4i⁴ - 43.3i³ + 46.3i² + 19.5i + 3.6；GAP = 實跑配速 / (Cr(i)/3.6)',
    benchmark: '跑山路或起伏路段，看 GAP 和心率，不要看錶上的配速。',
    tip: '上坡照 GAP 跑，前段比較不會爆掉。下坡雖然不喘，大腿前側的負擔很大。',
    getLive: (an) => ({
      value: an.gap.gapFormatted,
      sub: `${an.gap.gradePct >= 0 ? '+' : ''}${an.gap.gradePct}% 坡（×${an.gap.costFactor}）`,
      status: 'green',
    }),
  },
  {
    id: 'hrmax',
    code: 'HRmax',
    name: '最大心率 (Maximum Heart Rate)',
    category: 'aerobic',
    unit: 'bpm',
    definition:
      '用盡全力時心臟每分鐘最多跳幾下。心率區間和 TRIMP 都用它來算。',
    formula: '優先採用實測力竭最大值；未實測時採 Tanaka 公式：208 - (0.7 × 年齡)',
    benchmark: '每個人差很多，最好用測驗測出來，不要只靠公式。',
    tip: '設太高的話，平常的有氧跑會跑太快，越練越累。',
    getLive: (an) => ({
      value: `${an.hrMax} bpm`,
      sub: an.hrMaxSource,
      status: 'green',
    }),
  },
  {
    id: 'hrr',
    code: 'HRR',
    name: '儲備心率 (Karvonen Heart Rate Reserve)',
    category: 'aerobic',
    unit: 'bpm',
    definition:
      '最大心率減掉早上的安靜心率。用它算心率區間，比只看最大心率的百分比準。',
    formula: 'HRR = HRmax - RHR；目標心率 = RHR + (HRR × 目標強度%)',
    benchmark: '有氧耐力 Z2：59% ~ 74% HRR；乳酸閾值 Z4：84% ~ 88% HRR。',
    tip: '體能進步後安靜心率會下降，記得更新，心率區間才會準。',
    getLive: (an) => ({
      value: `${an.karvonen.hrr} bpm`,
      sub: `Z2 ${an.karvonen.zones[1].low}–${an.karvonen.zones[1].high}｜Z4 ${an.karvonen.zones[3].low}–${an.karvonen.zones[3].high}`,
      status: 'green',
    }),
  },

  // ==================== 3. HRV & Recovery (3) ====================
  {
    id: 'hrv',
    code: 'HRV (rMSSD)',
    name: '心率變異度 (Heart Rate Variability)',
    category: 'hrv',
    unit: 'ms',
    definition:
      '心跳與心跳之間的時間差。和自己平常差不多最好，突然變低常常是累了、沒睡好或快生病。',
    formula: 'rMSSD (ms) 與自然對數轉換 Ln(rMSSD)',
    benchmark: '每個人差很多（常見 45–100 以上），只和自己過去 60 天比，不要和別人比。',
    tip: '一天的高低不用緊張，看連續 2–3 天或 7 天平均有沒有離開自己的正常範圍。',
    getLive: (an) => ({
      value: an.hrv.hasMeasuredHrv !== false ? `${an.hrv.todayRmssd} ms` : '待實測',
      sub:
        an.hrv.hasMeasuredHrv !== false
          ? `Ln=${an.hrv.lnRmssd}｜${an.hrv.hrvLabel}`
          : an.hrv.hrvLabel,
      status: an.hrv.hrvStatus,
    }),
  },
  {
    id: 'swc',
    code: 'SWC 個人範圍',
    name: 'HRV 個人正常範圍 (Personal HRV Band)',
    category: 'hrv',
    unit: 'ms 區間',
    definition:
      '記錄滿 7 天早上的 HRV 後，用他近 60 天的資料算出正常範圍。範圍至少保留上下 10%，避免一點波動就誤判。',
    formula: '個人正常範圍 = 個人平均 ± max(1.0 × 個人標準差, 個人平均 × 10%)',
    benchmark: '在範圍內就是正常；低於下限，代表壓力大或還沒恢復。',
    tip: '一起看 7 天平均。如果比上限高很多又覺得累，也要留意，可能是太疲勞了。',
    getLive: (an) => ({
      value: formatHrvBand(an.hrv),
      sub: `${an.hrv.baselineSource || '個人範圍'}${an.hrv.rolling7d ? `｜7日均 ${an.hrv.rolling7d} ms` : ''}`,
      status: an.hrv.hrvStatus,
    }),
  },
  {
    id: 'rhr',
    code: 'RHR',
    name: '晨間靜息心率 (Resting Heart Rate)',
    category: 'hrv',
    unit: 'bpm',
    definition:
      '早上醒來還沒下床時的心率，可以看出恢復和睡眠好不好。',
    formula: '早上平躺或坐著量，和自己平常的數字比',
    benchmark: '中長跑選手常見 40–55 bpm。',
    tip: '比平常高 5 以上，常見原因是水喝不夠、晚睡、快感冒或還沒恢復，當天課表減量。',
    getLive: (an) => ({
      value: an.hrv.hasMeasuredRhr ? `${an.hrv.todayRhr} bpm` : '待實測',
      sub: an.hrv.rhrDelta == null ? an.hrv.rhrLabel : `基準 ${an.hrv.rhrBaseline}（${an.hrv.rhrDelta >= 0 ? '+' : ''}${an.hrv.rhrDelta}）`,
      status: an.hrv.rhrStatus,
    }),
  },

  // ==================== 4. Biomechanics (8) ====================
  {
    id: 'cadence',
    code: 'Cadence',
    name: '步頻 (Running Cadence)',
    category: 'biomech',
    unit: 'spm (步/分)',
    definition:
      '每分鐘兩隻腳總共踩幾步。步頻適當，腳會落在身體下方，比較不會煞車。',
    formula: '60 秒內雙腳觸地總次數',
    benchmark: '有氧跑約 175–188；800m／1500m 比賽配速常到 190–215。',
    tip: '要提高步頻，專心抬腿、縮短觸地，不要刻意踩小碎步。',
    getLive: (an) => ({
      value: `${an.biomechanics.cadenceSpm} spm`,
      sub: `測試配速 ${an.biomechanics.paceFormatted}`,
      status: an.biomechanics.cadenceStatus,
    }),
  },
  {
    id: 'stride',
    code: 'Stride',
    name: '步幅 (Stride Length)',
    category: 'biomech',
    unit: 'm',
    definition:
      '一步跨多遠。速度 = 步頻 × 步幅。跑快時，主要靠臀部和腿後用力推才會變大。',
    formula: '步幅 (m) = 速度 (m/s) ÷ (步頻 / 60)',
    benchmark: '輕鬆跑約 1.05–1.30m；中距離比賽配速可到 1.50–2.05m。',
    tip: '不要用小腿往前伸來加大步幅，要靠臀腿往後推。',
    getLive: (an) => ({
      value: `${an.biomechanics.strideM} m`,
      sub: `速度 ${an.biomechanics.speedMs} m/s`,
      status: 'green',
    }),
  },
  {
    id: 'gct',
    code: 'GCT',
    name: '地面接觸時間 (Ground Contact Time)',
    category: 'biomech',
    unit: 'ms',
    definition:
      '一隻腳從碰地到離地的時間。越短代表腳踝彈性越好。',
    formula: '足部觸地瞬間至完全離地之毫秒數',
    benchmark: '長距離好的選手低於 205 ms；中距離快跑時常到 150–190 ms。',
    tip: '固定練 Wicket Run 和少量跳躍，腳踝會比較有彈性，觸地就會變短。',
    getLive: (an) => ({
      value: `${an.biomechanics.gctMs} ms`,
      sub: `滯空 ${an.biomechanics.tfMs} ms`,
      status: an.biomechanics.gctStatus,
    }),
  },
  {
    id: 'gctbal',
    code: 'GCT Bal',
    name: '左右觸地平衡 (GCT Balance)',
    category: 'biomech',
    unit: '% (左 / 右)',
    definition:
      '左右腳觸地時間的比例，看兩邊用力平不平均，有沒有一邊特別累或在保護舊傷。',
    formula: '左腳 GCT 佔比 / 右腳 GCT 佔比（總和 100%）',
    benchmark: '理想對稱範圍：49.5% / 50.5% 以內。',
    tip: '田徑場都往左繞，有一點不平均很正常；一直超過 1.5%，檢查臀部力量和舊傷。',
    getLive: (an) => ({
      value: `${an.biomechanics.gctBalanceLeftPct}% / ${an.biomechanics.gctBalanceRightPct}%`,
      sub: an.biomechanics.gctBalLabel,
      status: an.biomechanics.gctBalStatus,
    }),
  },
  {
    id: 'vo',
    code: 'VO',
    name: '垂直振幅 (Vertical Oscillation)',
    category: 'biomech',
    unit: 'cm',
    definition:
      '跑步時身體上下晃動的高度。晃太高就是把力氣用在往上跳，落地衝擊也比較大。',
    formula: '單步週期內軀幹質心垂直高度差',
    benchmark: '6–8.5cm 比較省力；超過 10cm 代表跳太高。',
    tip: '請和 VR% 一起看。跑快時步幅變大，數字稍微變高是正常的。',
    getLive: (an) => ({
      value: `${an.biomechanics.voCm} cm`,
      sub: an.biomechanics.voCm <= 8.5 ? '振幅穩定' : '振幅偏高',
      status: an.biomechanics.voCm <= 8.5 ? 'green' : an.biomechanics.voCm <= 10 ? 'amber' : 'red',
    }),
  },
  {
    id: 'vr',
    code: 'VR %',
    name: '垂直步幅比 (Vertical Ratio)',
    category: 'biomech',
    unit: '%',
    definition:
      '上下晃動除以步幅。數字越低，代表力氣越多用在往前。',
    formula: 'VR % = (垂直振幅 VO / 步幅 Stride) × 100%',
    benchmark: '低於 6.5%：很省力；6.5–8%：還不錯；高於 8.5%：上下晃太多。',
    tip: '課表後段 VR% 明顯上升，通常是核心和臀腿累了，步幅變小、觸地時往下沉。',
    getLive: (an) => ({
      value: `${an.biomechanics.vrPct}%`,
      sub: an.biomechanics.vrLabel,
      status: an.biomechanics.vrStatus,
    }),
  },
  {
    id: 'lss',
    code: 'LSS / k_leg',
    name: '下肢彈簧剛度 (Leg Spring Stiffness)',
    category: 'biomech',
    unit: 'kN/m',
    definition:
      '腿像彈簧一樣有多硬。跑快時數字高比較省力，後段也比較撐得住。',
    formula: 'Morin (2005) 正弦波模型：k_leg = F_max / ΔL（下肢長 L ≈ 0.53 × 身高）',
    benchmark: '和體重有關，常見 8.0–13.5 kN/m，看自己的變化就好。',
    tip: '長間歇後段掉很多，代表小腿和腳踝累了，可以多練舉踵。',
    getLive: (an) => ({
      value: an.biomechanics.effectiveLss ? `${an.biomechanics.effectiveLss} kN/m` : '--',
      sub: an.biomechanics.lssSource,
      status: 'green',
    }),
  },
  {
    id: 'power',
    code: 'Power',
    name: '跑步機械功率 (Running Power)',
    category: 'biomech',
    unit: 'W / (W/kg)',
    definition:
      '跑步時輸出多少力。坡度一變就會馬上反應，不像心率會慢半拍。',
    formula: '相對功率 = 平均功率 (W) ÷ 體重 (kg)；強度比 = Power ÷ 臨界功率 (CP)',
    benchmark: '有氧閾值約 88–96% CP；最大攝氧量和中距離間歇在 100–115% CP 以上。',
    tip: '逆風或有坡度時，看每公斤功率比看配速準。',
    getLive: (an) => ({
      value: `${an.biomechanics.powerW} W`,
      sub: `${an.biomechanics.wPerKg} W/kg${an.biomechanics.pctCp ? ` (${an.biomechanics.pctCp}% CP)` : ''}`,
      status: 'green',
    }),
  },

  // ==================== 5. Subjective & sRPE (4) ====================
  {
    id: 'borg',
    code: 'Borg 6-20',
    name: 'Borg 6–20 主觀用力程度',
    category: 'subjective',
    unit: '級數 (6~20)',
    definition:
      '最早的用力程度量表，從 6 分到 20 分。',
    formula: '6（完全安靜）到 20（用盡全力）；乘以 10 大約等於年輕人的心率',
    benchmark: '輕鬆恢復 11–12；乳酸閾值 15–16；最大攝氧量與無氧間歇 18–19。',
    tip: '覺得很累，但心率上不去，常常是沒吃飽，或練過頭的初期。',
    getLive: (an) => ({
      value: `${an.subjective.borg ?? '—'} / 20`,
      sub: an.subjective.hrBorgMismatch ? '主客觀心率落差注意' : an.subjective.borgEstHr === null ? '未回報' : `參考值 ≈${an.subjective.borgEstHr} bpm`,
      status: an.subjective.hrBorgMismatch ? 'amber' : 'green',
    }),
  },
  {
    id: 'srpe',
    code: 'sRPE Load',
    name: '整堂課的訓練負荷 (Session-RPE Load)',
    category: 'subjective',
    unit: 'AU',
    definition:
      '整堂課有多累（0–10）乘以總時間（包含熱身）。跑步、衝刺、重訓都能用同一個方式比較。',
    formula: 'sRPE Load = Foster CR-10 (0~10) × 訓練總時間 (分鐘)',
    benchmark: '恢復課 120–250；中等強度 300–500；重的課或長跑 550–900 以上。',
    tip: '無氧間歇和重訓只看心率會低估，所以要看這個數字。',
    getLive: (an) => ({
      value: `${an.subjective.srpeLoad ?? '—'} AU`,
      sub: an.subjective.cr10 === null ? '未回報強度' : `${an.subjective.cr10} × ${an.subjective.durationMin} min`,
      status: an.subjective.srpeStatus,
    }),
  },
  {
    id: 'cr10',
    code: 'CR-10',
    name: 'Foster CR-10 課後用力程度',
    category: 'subjective',
    unit: '級數 (0~10)',
    definition:
      '0–10 分，練完後給整堂課打分數。',
    formula: '0（完全休息）到 10（用盡全力）',
    benchmark: '輕鬆跑 2–3；閾值跑 5–6；最大攝氧量間歇 7–8；乳酸耐受 8.5–9.5。',
    tip: '收操後 20–30 分鐘再填，不要因為最後一趟很喘就打很高。',
    getLive: (an) => ({
      value: `${an.subjective.cr10 ?? '—'} / 10`,
      sub: an.subjective.cr10 === null ? '未回報' : an.subjective.cr10 >= 8 ? '高強度負荷' : an.subjective.cr10 >= 5 ? '中高強度' : '低強度有氧',
      status: an.subjective.cr10 === null ? 'pending' : an.subjective.cr10 >= 8 ? 'amber' : 'green',
    }),
  },
  {
    id: 'doms',
    code: 'DOMS',
    name: '肌肉痠痛程度 (DOMS Score)',
    category: 'subjective',
    unit: '分數 (1~5)',
    definition:
      '重的課或離心訓練後 24–48 小時的痠痛和緊繃程度。看腿的狀況，比 HRV 更直接。',
    formula: '1（無痠痛）至 5（嚴重壓痛且影響正常步態）',
    benchmark: '1–2 分：正常；3 分：有點痠，不要衝刺；4–5 分：容易拉傷，要小心。',
    tip: '3 分以上，不要排 Flying Run、跳欄架或很重的無氧課。',
    getLive: (an) => ({
      value: `${an.subjective.doms ?? '—'} / 5`,
      sub: an.subjective.domsLabel,
      status: an.subjective.domsStatus,
    }),
  },

  // ==================== 6. VDOT Reference (3) ====================
  {
    id: 'vdot',
    code: 'VDOT',
    name: 'Daniels VDOT 跑力指數',
    category: 'vdot',
    unit: '指數',
    definition:
      '用比賽成績換算出來的跑步能力。比較 800m 和 1500m 的 VDOT，可以看出偏速度還是偏耐力。',
    formula: 'VO2 = -4.60 + 0.182258v + 0.000104v²；VDOT = VO2 / %VO2max(t)',
    benchmark: '一般進階跑者 45–58；大專公開組與頂尖中長跑選手常到 65–80 以上。',
    tip: '速度型的 800m 選手，用 800m 換算會把有氧能力算得太高。開閾值和最大攝氧量課表時，還是用實測的 MAS／ASR。',
    getLive: (an) => ({
      value: `${an.vdot.vdot1500?.vdot ?? '--'}`,
      sub: `1500m VDOT（800m 為 ${an.vdot.vdot800?.vdot ?? '--'}）`,
      status: Math.abs(an.vdot.gapBetween800And1500) >= 5 ? 'amber' : 'green',
    }),
  },
  {
    id: 'emtir',
    code: 'E / M / T / I / R',
    name: 'Daniels 五種訓練配速',
    category: 'vdot',
    unit: '分:秒 / km',
    definition:
      '輕鬆跑 (E)、馬拉松配速 (M)、閾值 (T)、間歇 (I)、反覆跑 (R) 五種配速。',
    formula: 'E(59–74%) · M(75–84%) · T(83–88%) · I(95–100%) · R(105–110% VDOT)',
    benchmark: '5000m 以上的選手，輕鬆跑建議佔總跑量 75–80%，不要大部分都跑中等強度。',
    tip: '1500m 兼 5000m 的選手可以看 E、T 配速；比最大有氧速度更快的短間歇，用系統的 %ASR。',
    getLive: (an) => ({
      value: an.vdot.vdot1500 ? `I ${an.vdot.vdot1500.I.fastKm}` : '--',
      sub: an.vdot.vdot1500 ? `E ${an.vdot.vdot1500.E.paceText}` : '',
      status: 'green',
    }),
  },
  {
    id: 'tpace',
    code: 'T-Pace / LT',
    name: '乳酸閾值配速 (Threshold Pace)',
    category: 'vdot',
    unit: '分:秒 / km',
    definition:
      '大約能維持一小時的配速，再快就會越來越痠。可以和 MAS 的 82–88% 互相對照。',
    formula: '約 83–88% VDOT（約對應 50–60 分鐘連續維持配速）',
    benchmark: '每個人不同；跑的時候應該覺得穩定、控制得住（CR-10 約 5–6 分）。',
    tip: '不要跑成比賽。天氣濕熱（露點超過 20°C）時，配速放慢一點。',
    getLive: (an) => ({
      value: an.vdot.vdot1500?.tPaceText || '--',
      sub: '依 1500m 換算之 T 配速',
      status: 'green',
    }),
  },
];

/**
 * 完整 50 項全田徑運動科學監控指標手冊（含 6 大項目專屬分色與器材標示）
 */
export const METRICS_CATALOG = [
  ...CORE_METRICS_CATALOG.map((item) => ({
    ...item,
    discipline: item.discipline || CORE_DISCIPLINE_MAP[item.id] || 'common',
    equipment: item.equipment || CORE_EQUIPMENT_MAP[item.id] || '一般測驗',
  })),
  ...EXTENDED_METRICS_CATALOG,
];
