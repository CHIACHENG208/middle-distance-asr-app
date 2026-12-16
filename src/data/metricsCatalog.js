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
  { id: 'pmc', label: '體能與疲勞模型 (PMC)', short: 'PMC 模型', count: 5 },
  { id: 'aerobic', label: '有氧耐力與心血管效率', short: '有氧與心率', count: 5 },
  { id: 'hrv', label: '自律神經與晨間恢復 (HRV)', short: 'HRV 恢復', count: 3 },
  { id: 'biomech', label: '生物力學與跑步動態', short: '生物力學', count: 8 },
  { id: 'subjective', label: '自覺強度與主觀負荷 (sRPE)', short: '主觀負荷', count: 4 },
  { id: 'vdot', label: 'VDOT 跑力與配速參照', short: 'VDOT 參照', count: 3 },
  { id: 'jumps_eval', label: '跳部與 My Jump 爆發力', short: '跳部爆發', count: 11 },
  { id: 'sprint_eval', label: '短跑計時、輪廓與外部負荷', short: '短跑專項', count: 5 },
  { id: 'strength_eval', label: '肌力、1RM 與無氧功率', short: '肌力重訓', count: 3 },
  { id: 'youth_safety', label: '青少年生長、Hooper 與紅旗', short: '青少年安全', count: 3 },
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
      '反映過去 6 週（42 天時間常數）累積之整體有氧耐力與訓練承受容量。數值越高代表身體可穩定吸收之日常訓練負荷越大。',
    formula: 'CTL_today = CTL_yesterday + (TRIMP_today - CTL_yesterday) × (1 - e^(-1/42))',
    benchmark:
      '準備期每週建議增幅 +3 ~ +5 AU；800m/1500m 中距離選手常落於 45 ~ 75 AU，長距離全馬選手約 65 ~ 95 AU。',
    tip: '單週增幅若持續超過 +8 AU，易出現恢復滯後或免疫力下降，建議每 3–4 週安排一次減量調整週。',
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
      '反映過去 7 天內承受之急性訓練壓力與近期疲勞累積，於高強度間歇或長距離課表後顯著上升，隨恢復日逐步回落。',
    formula: 'ATL_today = ATL_yesterday + (TRIMP_today - ATL_yesterday) × (1 - e^(-1/7))',
    benchmark: '主課表當日高於 CTL 屬正常刺激反應；若連續多日大幅高於 CTL 需留意神經肌肉疲勞累積。',
    tip: '當 ATL 顯著升高且晨間 HRV 連續跌破個人 SWC 下限時，應將高強度課表調整為恢復跑或休息。',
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
      '長期體能減去短期疲勞之淨值。正值代表疲勞消退、身體新鮮度高；負值代表處於訓練負荷累積與適應階段。',
    formula: 'TSB = CTL - ATL',
    benchmark: '一般訓練推進期：-12 ~ +5 AU；重要賽事減量巔峰期：+5 ~ +20 AU；超負荷警戒：< -25 AU。',
    tip: '賽前 10–14 天透過減量使 ATL 快速下降，讓 TSB 回升至 +5 ~ +15，有利於比賽日展現超補償狀態。',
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
      '描述近 7 天負荷相對於長期負荷的變化幅度。只代表「負荷變化快慢」，不是受傷機率；其預測受傷的能力在學界仍有爭議（Impellizzeri 2020；Lolli 2019）。',
    formula: 'ACWR = ATL (7天急性負荷) / CTL (42天慢性負荷)',
    benchmark: '平穩：0.80 ~ 1.30；增加中：1.30 ~ 1.50；大幅增加：> 1.50（門檻可在後台調整）。',
    tip: '優先看「單週增幅 %」與絕對週量；本比值僅作輔助。數值偏高時檢視本週安排，並搭配痠痛、疼痛回報與 HRV 綜合判讀。',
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
      '結合運動持續時間與儲備心率百分比之指數加權模型，依男女不同血乳酸斜率客觀量化單次課表之心肺代謝負荷。',
    formula: '男：t × ΔHR × 0.64e^(1.92×ΔHR)；女：t × ΔHR × 0.86e^(1.67×ΔHR)',
    benchmark: '恢復慢跑：40 ~ 80 pts；中長距離有氧／節奏：110 ~ 200 pts；間歇課表：120 ~ 180 pts。',
    tip: '濕熱環境下心率上升會自動反映於 TRIMP；針對極短距離無氧衝刺因心率反應延遲，建議搭配 sRPE Load 共同監控。',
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
      '計算單位心率所能產出之前進速度（每分鐘公尺數 ÷ 平均心率），反映心搏輸出量與有氧跑步經濟性之綜合效率。',
    formula: 'EF = 速度 (m/min) / 平均心率 (bpm)',
    benchmark: '進階跑者約 1.35 ~ 1.65；專項中長跑選手常達 1.65 ~ 1.85+。',
    tip: '在相同有氧心率區間下追蹤長期 EF 趨勢，若穩定上升代表有氧基礎與跑步經濟性獲得實質提升。',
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
      '比較穩定有氧跑前半段與後半段之效率因子（EF）衰退幅度，評估長時間維持配速時的心血管穩定度。',
    formula: 'Pa:Hr % = ((EF_前半 - EF_後半) / EF_前半) × 100%',
    benchmark: '< 3.5%：有氧穩定度優良；3.5% ~ 5.0%：臨界範圍；> 5.0%：後段心率漂移明顯。',
    tip: '解耦率大於 5% 常見於有氧耐力尚未支撐該時長，或受高溫脫水導致每搏輸出下降影響。',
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
      '依據坡度代謝能量成本將上下坡實跑配速換算為平地等效配速，便於準確評估山路或起伏路段之真實做功強度。',
    formula: 'Minetti (2002)：Cr(i) = 155.4i⁵ - 30.4i⁴ - 43.3i³ + 46.3i² + 19.5i + 3.6；GAP = 實跑配速 / (Cr(i)/3.6)',
    benchmark: '山坡或越野起伏路段應以 GAP 與心率控制輸出，避免於上坡段過度消耗無氧儲備。',
    tip: '上坡維持穩定 GAP 有助避免前段過早酸化；陡下坡雖代謝耗能較低，仍須留意股四頭肌離心衝擊負荷。',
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
      '極限運動負荷下每分鐘最高心跳次數，為設定個人化心率區間與計算 TRIMP 之核心基準點。',
    formula: '優先採用實測力竭最大值；未實測時採 Tanaka 公式：208 - (0.7 × 年齡)',
    benchmark: '個體遺傳差異顯著，建議透過遞增負荷或專項測驗取得個人實測值。',
    tip: '若設定之 HRmax 高於真實值，將使日常有氧跑配速偏快，長期易累積非必要疲勞。',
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
      '扣除晨間靜息心率後之可用心率儲備空間，相較單純 %HRmax 更能準確對應不同體能水準跑者之攝氧百分比。',
    formula: 'HRR = HRmax - RHR；目標心率 = RHR + (HRR × 目標強度%)',
    benchmark: '有氧耐力 Z2：59% ~ 74% HRR；乳酸閾值 Z4：84% ~ 88% HRR。',
    tip: '當選手因有氧進步使靜息心率下降時，應同步更新基準 RHR 以維持心率區間準確度。',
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
      '量測相鄰正常心跳間期差值之均方根，反映副交感神經調控活性與全身自律神經恢復狀態。',
    formula: 'rMSSD (ms) 與自然對數轉換 Ln(rMSSD)',
    benchmark: '個體差異大（常見範圍 45 ~ 100+ ms），須與個人 60 天基線比較而非跨人比較。',
    tip: '單日數值偶有波動，實務判讀應觀察連續 2–3 天或 7 天均值相對個人常模通道之位置。',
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
    code: 'SWC 個人通道',
    name: '個人化 HRV 恢復常模通道 (Personal HRV Band)',
    category: 'hrv',
    unit: 'ms 區間',
    definition:
      '累積滿 7 筆晨間紀錄後自動依該選手近 60 天實測均值與標準差計算，並保留最小 ±10% 保底寬度，避免單日微幅波動誤判。',
    formula: '個人常模通道 = 個人平均 ± max(1.0 × 個人標準差, 個人平均 × 10%)',
    benchmark: '落於區間內屬正常適應；跌破個人下限代表交感壓力偏高或恢復未完全。',
    tip: '同時對照 7 日滑動平均觀察長期恢復趨勢；若異常大幅高於上限伴隨倦怠感，留意副交感代償。',
    getLive: (an) => ({
      value: formatHrvBand(an.hrv),
      sub: `${an.hrv.baselineSource || '個人通道'}${an.hrv.rolling7d ? `｜7日均 ${an.hrv.rolling7d} ms` : ''}`,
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
      '清晨醒後尚未活動前之最低穩定心率，直接反映基礎代謝壓力、睡眠品質與心肺適應水準。',
    formula: '晨起平躺或靜坐穩定量測值，對照個人長期基準值',
    benchmark: '中長跑選手常見範圍為 40 ~ 55 bpm。',
    tip: '若當日 RHR 較個人基準升高達 5 bpm 以上，常與脫水、晚睡、感冒前兆或未恢復疲勞相關，宜調降課表強度。',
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
      '每分鐘雙腳著地總步數。適當步頻有助著地點靠近身體質心下方，減少水平制動煞車力與關節剪力。',
    formula: '60 秒內雙腳觸地總次數',
    benchmark: '有氧巡航約 175 ~ 188 spm；800m/1500m 比賽配速常達 190 ~ 215 spm。',
    tip: '改善步頻應著重主動抬腿與縮短地面停留時間，避免刻意碎步破壞推進步幅。',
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
      '單步前進之水平距離（跑速 = 步頻 × 步幅）。中高速推進主要仰賴髖伸肌群發力與地面反作用力增加步幅。',
    formula: '步幅 (m) = 速度 (m/s) ÷ (步頻 / 60)',
    benchmark: '輕鬆跑約 1.05 ~ 1.30 m；中距離專項配速可達 1.50 ~ 2.05 m。',
    tip: '切勿以小腿前伸跨步（Overstriding）換取步幅，應由骨盆穩定前送與臀腿後鏈推蹬自然延伸。',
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
      '單腳著地至離地之時間，反映下肢伸展收縮循環（SSC）與阿基里斯腱彈性回彈效率。',
    formula: '足部觸地瞬間至完全離地之毫秒數',
    benchmark: '長距離優秀表現：< 205 ms；中距離高速間歇常縮短至 150 ~ 190 ms。',
    tip: '規律進行標誌盤步頻跑（Wickets）與低量增強式跳躍，可強化腳踝剛度並縮短觸地時間。',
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
      '比較左右腳觸地時間佔比，用於監測雙下肢發力對稱性、單側疲勞代償或舊傷保護步態。',
    formula: '左腳 GCT 佔比 / 右腳 GCT 佔比（總和 100%）',
    benchmark: '理想對稱範圍：49.5% / 50.5% 以內。',
    tip: '田徑場長期逆時針繞圈易產生微幅不對稱；若偏差持續大於 1.5%，應檢視單側臀中肌穩定度與舊傷部位。',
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
      '跑步過程中身體質心在垂直方向起伏之高度，過高的垂直位移會增加無效克服重力做功與落地衝擊。',
    formula: '單步週期內軀幹質心垂直高度差',
    benchmark: '常見高效率範圍：6.0 ~ 8.5 cm；超過 10 cm 代表上下彈跳耗損偏高。',
    tip: '應搭配步幅一併觀察「垂直步幅比（VR%）」，因高速奔跑時步幅拉大，VO 略微上升屬正常力學現象。',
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
      '垂直振幅除以水平步幅之百分比，標準化呈現推進效率與跑步經濟性，數值越低代表向前推進比例越高。',
    formula: 'VR % = (垂直振幅 VO / 步幅 Stride) × 100%',
    benchmark: '< 6.5%：高效率；6.5% ~ 8.0%：良好範圍；> 8.5%：垂直耗損偏高。',
    tip: '課表後段若 VR% 明顯攀升，通常反映核心與臀腿疲勞導致推進步幅縮水、觸地塌陷。',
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
      '以彈簧質量模型量化下肢承受峰值地面反作用力時之抗壓縮剛度，與高跑速跑步經濟性及末段維持力密切相關。',
    formula: 'Morin (2005) 正弦波模型：k_leg = F_max / ΔL（下肢長 L ≈ 0.53 × 身高）',
    benchmark: '依體重而異，常見範圍約 8.0 ~ 13.5 kN/m（建議以體重標準化追蹤個人縱向變化）。',
    tip: '長間歇末段若 k_leg 顯著下滑，代表比目魚肌與足踝肌腱剛度疲勞衰退，可加強小腿等長與離心肌力。',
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
      '即時反映水平推進、垂直抗重力與坡度做功之機械輸出功率，不受心率延遲與地形起伏干擾。',
    formula: '相對功率 = 平均功率 (W) ÷ 體重 (kg)；強度比 = Power ÷ 臨界功率 (CP)',
    benchmark: '有氧閾值約 88% ~ 96% CP；VO2max 與中距離間歇大於 100% ~ 115% CP。',
    tip: '逆風或起伏路段可搭配相對功率（W/kg）輔助控制配速穩定度。',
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
    name: 'Borg 6–20 主觀運動強度量表',
    category: 'subjective',
    unit: '級數 (6~20)',
    definition:
      '經典 6 至 20 級主觀用力感受量表，對應中樞神經徵召與呼吸換氣壓力感受。',
    formula: '6（完全安靜）至 20（極限力竭）；評分 × 10 可作為年輕成人心率粗略對照',
    benchmark: '輕鬆恢復：11 ~ 12；乳酸閾值：15 ~ 16；最大攝氧與無氧間歇：18 ~ 19。',
    tip: '當選手回報高 Borg 分數但實測心率偏低上不去時，常為肝醣耗竭或過度訓練初期徵兆。',
    getLive: (an) => ({
      value: `${an.subjective.borg ?? '—'} / 20`,
      sub: an.subjective.hrBorgMismatch ? '主客觀心率落差注意' : an.subjective.borgEstHr === null ? '未回報' : `參考值 ≈${an.subjective.borgEstHr} bpm`,
      status: an.subjective.hrBorgMismatch ? 'amber' : 'green',
    }),
  },
  {
    id: 'srpe',
    code: 'sRPE Load',
    name: '課表自覺訓練負荷 (Session-RPE Load)',
    category: 'subjective',
    unit: 'AU',
    definition:
      '將整堂訓練（含熱身、主課表、輔助訓練）之整體吃力程度乘以總持續時間，適用於有氧、無氧衝刺與肌力課表之統一負荷量化。',
    formula: 'sRPE Load = Foster CR-10 (0~10) × 訓練總時間 (分鐘)',
    benchmark: '恢復課：120 ~ 250 AU；中等閾值：300 ~ 500 AU；高強度主課或長跑：550 ~ 900+ AU。',
    tip: '中距離含大量無氧間歇與肌力課表，單看心率 TRIMP 易低估真實壓力，合併 sRPE Load 追蹤更為完整。',
    getLive: (an) => ({
      value: `${an.subjective.srpeLoad ?? '—'} AU`,
      sub: an.subjective.cr10 === null ? '未回報強度' : `${an.subjective.cr10} × ${an.subjective.durationMin} min`,
      status: an.subjective.srpeStatus,
    }),
  },
  {
    id: 'cr10',
    code: 'CR-10',
    name: 'Foster CR-10 課後自覺強度',
    category: 'subjective',
    unit: '級數 (0~10)',
    definition:
      '改良式 0 至 10 級非線性強度量表，用於課後統整評估全堂訓練之綜合生理與心理負荷。',
    formula: '0（完全休息）至 10（最大極限努力）',
    benchmark: '輕鬆跑：2 ~ 3；閾值巡航：5 ~ 6；VO2max 間歇：7 ~ 8；專項耐乳酸：8.5 ~ 9.5。',
    tip: '建議於收操結束後 20–30 分鐘記錄，避免被最後一趟衝刺的瞬間喘息主導整堂課評分。',
    getLive: (an) => ({
      value: `${an.subjective.cr10 ?? '—'} / 10`,
      sub: an.subjective.cr10 === null ? '未回報' : an.subjective.cr10 >= 8 ? '高強度負荷' : an.subjective.cr10 >= 5 ? '中高強度' : '低強度有氧',
      status: an.subjective.cr10 === null ? 'pending' : an.subjective.cr10 >= 8 ? 'amber' : 'green',
    }),
  },
  {
    id: 'doms',
    code: 'DOMS',
    name: '延遲性肌肉痠痛指數 (DOMS Score)',
    category: 'subjective',
    unit: '分數 (1~5)',
    definition:
      '評估離心收縮或高強度課表後 24–48 小時之肌纖維微損傷與僵硬程度，對局部下肢負荷比 HRV 更具敏感度。',
    formula: '1（無痠痛）至 5（嚴重壓痛且影響正常步態）',
    benchmark: '1 ~ 2 分：正常訓練反應；3 分：中度痠痛需限制衝刺；4 ~ 5 分：高拉傷風險警戒。',
    tip: 'DOMS ≥ 3 分時下肢緩衝剛度下降，不宜執行最大速度飛躍跑、欄架增強式或重度耐乳酸課表。',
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
    name: 'Daniels VDOT 有氧跑力指數',
    category: 'vdot',
    unit: '指數',
    definition:
      'Jack Daniels 整合攝氧量與跑步經濟性推導之跑力指標。於中長跑系統中除提供長距離參照外，亦可藉由 800m 與 1500m VDOT 落差檢視有氧與無氧發展平衡。',
    formula: 'VO2 = -4.60 + 0.182258v + 0.000104v²；VDOT = VO2 / %VO2max(t)',
    benchmark: '市民進階：45 ~ 58；大專公開組／菁英中長跑常達 65 ~ 80+。',
    tip: '速度型 800m 選手以 800m 換算之 VDOT 會顯著高估有氧能力，開立閾值與 VO2max 課表仍應以實測 MAS / ASR 為準。',
    getLive: (an) => ({
      value: `${an.vdot.vdot1500?.vdot ?? '--'}`,
      sub: `1500m VDOT（800m 為 ${an.vdot.vdot800?.vdot ?? '--'}）`,
      status: Math.abs(an.vdot.gapBetween800And1500) >= 5 ? 'amber' : 'green',
    }),
  },
  {
    id: 'emtir',
    code: 'E / M / T / I / R',
    name: 'Daniels 五大訓練配速區間',
    category: 'vdot',
    unit: '分:秒 / km',
    definition:
      '對應輕鬆有氧 (E)、馬拉松配速 (M)、乳酸閾值 (T)、最大攝氧間歇 (I) 與高步頻經濟性反覆跑 (R) 之五段配速參照。',
    formula: 'E(59–74%) · M(75–84%) · T(83–88%) · I(95–100%) · R(105–110% VDOT)',
    benchmark: '5000m 以上長距離建議 E 區佔總跑量 75–80%，避免中強度灰色區間過高。',
    tip: '1500m 兼項 5000m 選手可對照 E/T 區配速；超最大有氧速度之短間歇則優先採用本系統 %ASR 配速換算。',
    getLive: (an) => ({
      value: an.vdot.vdot1500 ? `I ${an.vdot.vdot1500.I.fastKm}` : '--',
      sub: an.vdot.vdot1500 ? `E ${an.vdot.vdot1500.E.paceText}` : '',
      status: 'green',
    }),
  },
  {
    id: 'tpace',
    code: 'T-Pace / LT',
    name: '乳酸閾值配速參照 (Threshold Pace)',
    category: 'vdot',
    unit: '分:秒 / km',
    definition:
      '血乳酸產生與清除接近最大穩態（約 3.5–4.0 mmol/L）之臨界巡航配速，可與本系統 82–88% MAS 閾值區間交叉核對。',
    formula: '約 83–88% VDOT（約對應 50–60 分鐘連續維持配速）',
    benchmark: '依個人有氧基準而定，執行時主觀感受應為穩定可控（CR-10 約 5–6 分）。',
    tip: '巡航閾值切忌當成比賽競速，若濕熱天露點超過 20°C，應搭配溫濕度折減下調配速以維持相同內在生理強度。',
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
