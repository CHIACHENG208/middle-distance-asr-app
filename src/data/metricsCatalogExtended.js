/**
 * v3.0 全田徑指標手冊擴充包：6 大項目專屬色系 ＋ 22 項短跑／跳部／肌力／青少年安全新詞條
 */

export const DISCIPLINE_THEMES = {
  distance: {
    id: 'distance',
    label: '中長跑',
    short: '中長跑',
    border: 'border-l-4 border-l-turf',
    badge: 'bg-turf-tint text-turf border-turf/35',
    pillActive: 'bg-turf text-white border-turf',
    dot: 'bg-turf',
  },
  sprint: {
    id: 'sprint',
    label: '短跑',
    short: '短跑',
    border: 'border-l-4 border-l-track',
    badge: 'bg-track-tint text-track border-track/35',
    pillActive: 'bg-track text-white border-track',
    dot: 'bg-track',
  },
  jumps: {
    id: 'jumps',
    label: '跳部',
    short: '跳部',
    border: 'border-l-4 border-l-sand',
    badge: 'bg-sand-tint text-sand border-sand/35',
    pillActive: 'bg-sand text-white border-sand',
    dot: 'bg-sand',
  },
  strength: {
    id: 'strength',
    label: '肌力與爆發',
    short: '肌力',
    border: 'border-l-4 border-l-ink',
    badge: 'bg-subtle text-ink border-line',
    pillActive: 'bg-ink text-white border-ink',
    dot: 'bg-ink',
  },
  common: {
    id: 'common',
    label: '所有項目 / 恢復',
    short: '共用/恢復',
    border: 'border-l-4 border-l-turf',
    badge: 'bg-turf-tint text-turf border-turf/30',
    pillActive: 'bg-turf text-white border-turf',
    dot: 'bg-turf',
  },
  safety: {
    id: 'safety',
    label: '青少年安全 / 生長',
    short: '青少年安全',
    border: 'border-l-4 border-l-track',
    badge: 'bg-track-tint text-track border-track/40',
    pillActive: 'bg-track text-white border-track',
    dot: 'bg-track',
  },
};

export const CORE_DISCIPLINE_MAP = {
  ctl: 'common',
  atl: 'common',
  tsb: 'common',
  acwr: 'common',
  trimp: 'distance',
  ef: 'distance',
  pahr: 'distance',
  gap: 'distance',
  hrmax: 'distance',
  hrr: 'distance',
  hrv: 'common',
  swc: 'common',
  rhr: 'common',
  cadence: 'distance',
  stride: 'distance',
  gct: 'distance',
  gctbal: 'distance',
  vo: 'distance',
  vr: 'distance',
  lss: 'distance',
  power: 'distance',
  borg: 'common',
  srpe: 'common',
  cr10: 'common',
  doms: 'common',
  vdot: 'distance',
  emtir: 'distance',
  tpace: 'distance',
};

export const CORE_EQUIPMENT_MAP = {
  ctl: '手錶或 sRPE 日誌',
  atl: '手錶或 sRPE 日誌',
  tsb: '手錶或 sRPE 日誌',
  acwr: '手錶或 sRPE 日誌',
  trimp: '心率錶 / 心率帶',
  ef: 'GPS 錶 + 心率',
  pahr: 'GPS 錶 + 心率',
  gap: 'GPS 錶 + 氣壓計',
  hrmax: '心率錶 / 測驗',
  hrr: '心率錶',
  hrv: 'Garmin / 晨間量測',
  swc: '近 60 天的個人資料',
  rhr: '晨間量測',
  cadence: '跑錶 / 感測器',
  stride: '跑錶 / 感測器',
  gct: '跑步動態感測器',
  gctbal: '跑步動態感測器',
  vo: '跑步動態感測器',
  vr: '跑步動態感測器',
  lss: 'Stryd / Morin 模型',
  power: '跑步功率計',
  borg: '問卷回報',
  srpe: '問卷回報',
  cr10: '問卷回報',
  doms: '問卷回報',
  vdot: '場地測驗成績',
  emtir: '場地測驗成績',
  tpace: '場地測驗成績',
};

export const EXTENDED_METRICS_CATALOG = [
  // ==================== 跳部專項 (11) ====================
  {
    id: 'fv_vertical',
    code: 'F-V 曲線',
    name: '力量和速度平衡程度 (FV_%opt)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '% (相對最佳斜率)',
    equipment: 'My Jump 240fps + 槓片',
    definition:
      '測空手和負重的原地蹲跳，算出他是力量不夠，還是速度不夠。',
    formula: 'Sfv = -F0/V0 (<0)；FV_%opt = (Sfv / Sfv_opt) × 100%',
    benchmark: '90–110%：平衡；低於 90%：力量不夠，多做重訓；高於 110%：速度不夠，多做輕重量快速動作；低於 60% 或高於 140% 亮紅燈。',
    tip: '只用蹲跳 (SJ)，在硬地上用 240fps 拍；不要用反向跳，也不要混用直槓和六角槓。未滿 15 歲先不做負重測驗。',
    getLive: (an) => {
      const fv = an.athlete?.specialtyMetrics?.fvPctOpt;
      const num = Number(fv);
      if (Number.isFinite(num) && num > 0) {
        return {
          value: `${num.toFixed(1)}%`,
          sub: num < 90 ? '力量不足型' : num > 110 ? '速度不足型' : '平衡',
          status: num < 60 || num > 140 ? 'red' : num < 90 || num > 110 ? 'amber' : 'green',
        };
      }
      return { value: '待測驗', sub: '需測空手與負重蹲跳', status: 'green' };
    },
  },
  {
    id: 'rsi_dj_odh',
    code: 'DJ RSI & ODH',
    name: '下落跳反應力與最適合的跳箱高度',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s · cm',
    equipment: 'My Jump 240fps + 跳箱',
    definition:
      '從不同高度的箱子跳下來馬上彈起，看哪個高度彈得最好。',
    formula: 'RSI_DJ = 跳高 JH (m) ÷ 觸地時間 GCT (s)（GCT 要在 0.250 s 以內才算）',
    benchmark: '國中跳部常見 1.6–2.4；頂尖跳部 2.5–3.2 以上；觸地時間要在 0.160–0.220 秒。',
    tip: '箱子一階一階加高；一旦數字變差，或觸地超過 0.250 秒，就不要再加高。',
    getLive: (an) => {
      const rsi = Number(an.athlete?.specialtyMetrics?.rsi);
      return Number.isFinite(rsi) && rsi > 0
        ? { value: `${rsi.toFixed(2)} m/s`, sub: '觸地 0.250 秒內', status: rsi >= 1.8 ? 'green' : 'amber' }
        : { value: '待測驗', sub: '硬地 240fps 下落跳', status: 'green' };
    },
  },
  {
    id: 'rsi_rjt_10_5',
    code: '10/5 RJT',
    name: '10/5 連續跳反應力',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s',
    equipment: 'My Jump 240fps (硬地)',
    definition:
      '原地雙腳連續彈跳 10 次，扣掉第一下和觸地太久的，取最好的 5 下平均。可以快速看出腳踝彈性和疲勞。',
    formula: '最好 5 下的 JH ÷ GCT 平均；合格跳數少於 5 不計算；誤差範圍 ±0.14 m/s',
    benchmark: '比自己平常低 8–10%，而且差距超過 0.14，才算真的疲勞。',
    tip: '不用跳箱，場邊 15 秒就能做完，適合跳部每週測一次。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.rjtRsi);
      return Number.isFinite(val) && val > 0
        ? { value: `${val.toFixed(2)} m/s`, sub: 'MDC95 ±0.14 m/s', status: 'green' }
        : { value: '待測驗', sub: '取最好 5 下', status: 'green' };
    },
  },
  {
    id: 'rsi_mod',
    code: 'RSImod',
    name: '反向跳反應力（Bishop 修正）',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s',
    equipment: 'My Jump 240fps',
    definition:
      '反向跳的高度除以起跳花的時間。看影片標記時間容易少算約 0.075 秒，系統已照 Bishop (2022) 的方法補回。',
    formula: 'TTT_corr = 0.8947 × TTT_raw + 0.1507；RSImod = JH ÷ TTT_corr',
    benchmark: '青少年常見 0.35–0.65；爆發力好的跳部選手可到 0.70 以上。',
    tip: '跳得一樣高，但起跳變慢，代表開始累了。這比只看高度更早發現。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.rsiMod);
      return Number.isFinite(val) && val > 0
        ? { value: `${val.toFixed(2)} m/s`, sub: '已修正', status: 'green' }
        : { value: '待測驗', sub: '測反向跳', status: 'green' };
    },
  },
  {
    id: 'k_leg_hop',
    code: 'K_leg (Dalleau)',
    name: '連續跳的腿部彈性 (Dalleau)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'kN/m',
    equipment: 'My Jump 240fps + 體重計',
    definition:
      '用連續跳的滯空時間、觸地時間和體重，算出腿像彈簧一樣有多硬。數字高，起跳時腿比較撐得住。',
    formula: 'K_leg = [m × π × (tf + tc)] ÷ [tc² × ((tf + tc)/π - tc/4)]',
    benchmark: '雙腳跳常見 18–35 kN/m，和體重有關，看自己的變化就好。',
    tip: '多練小腿等長和 Pogo 跳，數字會上升。',
    getLive: (an) => {
      const k = an.biomechanics?.effectiveLss;
      return { value: k ? `${k} kN/m` : '待測驗', sub: '腿部彈性', status: 'green' };
    },
  },
  {
    id: 'eur',
    code: 'EUR',
    name: '反向跳和蹲跳的比值 (Eccentric Utilization Ratio)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '比值 (CMJ/SJ)',
    equipment: 'My Jump 240fps',
    definition:
      '反向跳高度除以蹲跳高度，大概看出他會不會利用下蹲的反彈。',
    formula: 'EUR = JH_CMJ ÷ JH_SJ（僅供輔助顯示）',
    benchmark: '一般在 1.05–1.15，兩次測驗都會有誤差，數字容易跳動。',
    tip: '只當參考，不會亮紅燈，也不要只看它決定練什麼。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.eur);
      return Number.isFinite(val) && val > 0
        ? { value: val.toFixed(2), sub: '僅供參考（不亮紅燈）', status: 'green' }
        : { value: '參考用', sub: 'CMJ / SJ 比值', status: 'green' };
    },
  },
  {
    id: 'lsi_asym',
    code: 'LSI & Asym_dir',
    name: '左右腳對稱',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '%',
    equipment: 'My Jump 240fps 單腳 3 跳',
    definition:
      '起跳腳和擺動腳各跳 3 次取平均，比較差多少。差距要比他自己每次跳的誤差大，才算真的有差。',
    formula: 'LSI = min/max × 100%；Asym_dir = (TOL - SWL)/max × 100%（須 |Asym| > CV_intra%）',
    benchmark: '跳部選手起跳腳強 5–10% 很正常；擺動腳反而強 10% 以上，或任何一邊差超過 15%，要注意。',
    tip: '每腳一定要跳 3 次取平均；不要只看單腳觸地時間就下結論。',
    getLive: (an) => {
      const lsi = Number(an.athlete?.specialtyMetrics?.lsiPct);
      return Number.isFinite(lsi) && lsi > 0
        ? { value: `${lsi.toFixed(1)}%`, sub: '左右差距', status: lsi < 85 ? 'red' : lsi < 90 ? 'amber' : 'green' }
        : { value: '待測驗', sub: '單腳各 3 跳平均', status: 'green' };
    },
  },
  {
    id: 'jump_eff_lj',
    code: 'TES_LJ / E_LJ',
    name: '跳遠助跑速度與起跳轉換',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s · 比值',
    equipment: '240fps 攝影 + 皮尺',
    definition:
      '用 240fps 拍踏板前最後 10m，看助跑多快，以及速度有多少變成距離。',
    formula: 'V10 = 10/t_11-1；男 D_pred = 1.067·V10 - 3.184；E_LJ = D/V10；U_app = V10/MSS',
    benchmark: '男子 TES_LJ 低於 0.95，起跳技術要加強；助跑用到最高速度的 92–97% 最好；踩板離起跳線 8cm 以內。',
    tip: '女子不能用男子的公式，看 E_LJ 和 U_app 和自己比。',
    getLive: (an) => {
      const v10 = Number(an.athlete?.specialtyMetrics?.approachMss);
      return Number.isFinite(v10) && v10 > 0
        ? { value: `V10 ${v10} m/s`, sub: '跳遠助跑速度', status: 'green' }
        : { value: '待測驗', sub: '需 240fps 最後 10m', status: 'green' };
    },
  },
  {
    id: 'jump_eff_tj',
    code: 'TJ 三段比',
    name: '三級跳三跳的比例',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '% 佔比',
    equipment: '皮尺 + 240fps 攝影',
    definition:
      '看單腳跳、跨步跳、跳躍三跳各佔多少，哪一跳掉得最多。',
    formula: '參考比例 35%-30%-35%；V10 ≥ 7.5 時 D_pred = 1.822·V10 - 1.952',
    benchmark: '第二跳最好有 30% 以上；低於 28% 會亮紅燈。',
    tip: '第一跳跳太遠，第二跳常常撐不住，膝蓋和腳踝負擔也大。多練單腳支撐和跨步抬腿。',
    getLive: () => ({ value: '35-30-35%', sub: '第二跳低於 28% 紅燈', status: 'green' }),
  },
  {
    id: 'jump_eff_hj',
    code: 'G_HJ,app',
    name: '跳高成績和身高的比例、助跑有沒有幫助',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '%',
    equipment: '皮尺 + My Jump 240fps',
    definition:
      '看過桿高度是身高的幾倍，再比較助跑起跳和原地跳差多少。',
    formula: 'R_HJ/Body = H_bar/H_body × 100%；G_HJ,app = (JH_3-5step - JH_CMJ)/JH_CMJ × 100%',
    benchmark: '有助跑應該多跳 10–25%；如果沒有比較高，代表起跳時煞車了，會亮紅燈。',
    tip: '助跑反而跳不高，通常是最後一步踩太前面，或太早倒向桿子。退回弧線助跑和短助跑練習。',
    getLive: () => ({ value: '大於 0%', sub: '沒比原地高就亮紅燈', status: 'green' }),
  },
  {
    id: 'pvl',
    code: 'PVL (WU)',
    name: '跳躍總負荷 (Plyometric Volume Load)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'WU (加權觸地單位)',
    equipment: '課表計次登錄',
    definition:
      '依跳躍的衝擊大小給 0.8–4.0 的倍數，算出一天和一週腿承受多少。例如一趟全程三級跳 = 3 次觸地 × 4.0 = 12。',
    formula: 'PVL_day = Σ(組數 × 觸地數 × WF)；採 7d/28d 獨立 EWMA 與每週增加幅度',
    benchmark: '單日上限：長高高峰前 90、高峰期間 150、高峰後 220；一週增加超過 25% 亮紅燈。',
    tip: '正在快速長高的選手（一年 7.2cm 以上），上限自動打 75 折，保護生長板。',
    getLive: (an) => {
      const pvl = an.threeTrackEwma?.pvl;
      return {
        value: `${pvl?.weekSum ?? 0} WU`,
        sub: pvl?.weekSum > 0 ? `EWMA 比 ${pvl.ratio}` : '本週跳躍負荷',
        status: pvl?.status || 'green',
      };
    },
  },

  // ==================== 短跑專項 (5) ====================
  {
    id: 'fat_conv',
    code: '手計換電計',
    name: '手計換電計與 Flying 30m 的誤差',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: '秒 (s)',
    equipment: '光電閘 / 240fps / 碼錶',
    definition:
      '碼錶和電動計時的換算。靜止起跑手計會偏快，要加時間；Flying 30m 手計反而偏慢 1.6–2.5%，不可以再加 0.20 或 0.24 秒。',
    formula: '靜止 50–300m: ceil(10·T)/10 + 0.24s；400m: +0.14s；Flying 30m: 不加秒 (MDC95 5.2%)',
    benchmark: '10–20m 不要用碼錶；30m 以上測極速，最好用手機 240fps 或光電閘。',
    tip: '每筆成績都會標明怎麼計時，不同方式的成績不要拿來比較進退步。',
    getLive: (an) => {
      const src = an.athlete?.mssTimingSource || 'FAT';
      return {
        value: src === 'HAND_RAW' ? '手計 (±5.2%)' : src === 'VIDEO_240' ? '240fps' : '電計 FAT',
        sub: src === 'HAND_RAW' ? '不加 0.20 秒' : '誤差小',
        status: src === 'HAND_RAW' ? 'amber' : 'green',
      };
    },
  },
  {
    id: 'sprint_profile',
    code: 'AI_30 / SER',
    name: '短跑三種能力 (極速 / 加速 / 速度耐力)',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'm/s · 比值',
    equipment: '240fps / 電計測驗',
    definition:
      '用最高速度、30m 加速和 200m、400m 的成績，看出他最弱的是哪一項。',
    formula: 'MSS = 30/T_fly30；AI_30 = T_fly30/T_30；SER_200/100 = T_200/T_100',
    benchmark: 'SER 一般 1.90–2.05；低於 1.97 代表後段撐得住，高於 2.05 代表後段掉太快，要補速度耐力。',
    tip: '青少年跑 400m，前 200m 建議跑 200m 最佳的 93–94.5%，不要一開始就爆掉。',
    getLive: (an) => {
      const fly = Number(an.athlete?.mssValue);
      const mss = an.athlete?.mssMethod === '30m_fly' && fly > 0 ? (30 / fly).toFixed(2) : '--';
      return { value: mss !== '--' ? `${mss} m/s` : '待實測', sub: '最高速度 MSS', status: 'green' };
    },
  },
  {
    id: 'vl_rep',
    code: 'VL_rep 停課線',
    name: '速度掉多少就該停',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: '% 衰退',
    equipment: '光電閘 / 240fps / 碼錶+CMJ',
    definition:
      '比較這一趟和今天最快的一趟。掉太多就停，再跑下去練不到速度，腿後也容易拉傷。',
    formula: 'VL_rep = (1 - T_best / T_rep) × 100%',
    benchmark: '加速、極速：慢 3% 停；速度耐力：慢 5% 停。30m 以內用碼錶時，連續 2 趟慢 3.5%，或反向跳掉 10–12%，才算數。',
    tip: '練速度不是跑到沒力才有效。已經變慢還繼續跑，只會更累、動作也跑掉。',
    getLive: () => ({ value: '≥3% / >5%', sub: '極速 3% · 速耐 5% 停課', status: 'green' }),
  },
  {
    id: 'hssd_90',
    code: 'HSSD_90',
    name: '每週全速跑的距離',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'm (公尺)',
    equipment: '課表距離登錄',
    definition:
      '統計速度到 90% 和 95% 以上的公尺數。突然跑太多，或 10–14 天完全沒有全速跑，腿後都容易拉傷。',
    formula: 'HSSD_90 = D_90-94 + D_≥95',
    benchmark: '95% 以上的距離，一週不要多超過 100m；48 小時內不要排兩堂極速課；10–14 天沒跑極速會亮黃燈。',
    tip: '每週排 1–2 次少量全速跑，腿後才會習慣；不要太多，也不要完全不跑。',
    getLive: (an) => ({
      value: `${an.threeTrackEwma?.latestHssd90 ?? 0} m`,
      sub: '全速跑距離',
      status: an.threeTrackEwma?.sel?.status || 'green',
    }),
  },
  {
    id: 'sel',
    code: 'SEL',
    name: '衝刺負荷 (Sprint External Load)',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'AU (等效公尺)',
    equipment: '課表區間登錄',
    definition:
      '速度越接近最快，腿的負擔增加得越多。依速度分 4 段給 0.25–1.50 的倍數，算出衝刺負荷。',
    formula: 'SEL = 0.25·D60-79 + 0.60·D80-89 + 1.00·D90-94 + 1.50·D≥95',
    benchmark: '一週增加不要超過 25%，平常練得少時更不要突然加量。',
    tip: '短跑看心率看不出腿有多累，要看這個數字。',
    getLive: (an) => {
      const sel = an.threeTrackEwma?.sel;
      return {
        value: `${sel?.weekSum ?? 0} AU`,
        sub: sel?.weekSum > 0 ? `EWMA 比 ${sel.ratio}` : '本週衝刺負荷',
        status: sel?.status || 'green',
      };
    },
  },

  // ==================== 肌力與爆發 (3) ====================
  {
    id: 'wathen_e1rm',
    code: 'Wathen e1RM',
    name: '1RM 估算與上搏規定',
    discipline: 'strength',
    category: 'strength_eval',
    unit: 'kg',
    equipment: '槓鈴 / 記錄表',
    definition:
      '用做得到的重量、次數和還剩幾下的餘力，估算深蹲和硬舉的最大重量，不用一直測極限。',
    formula: 'r_eff = reps + RIR (限 ≤10)；e1RM = 100·W ÷ (48.8 + 53.8·e^(-0.075·r_eff))',
    benchmark: '超過 10 下不計算；硬舉會低估 5–10%；上搏、抓舉、高拉不用公式估算。',
    tip: '上搏和高拉動作快、技術重，只記錄動作標準的 1–3 下重量，不要做到沒力。',
    getLive: (an) => {
      const sq = Number(an.athlete?.specialtyMetrics?.rmSquat);
      return Number.isFinite(sq) && sq > 0
        ? { value: `深蹲 ${sq} kg`, sub: '10 下以內估算', status: 'green' }
        : { value: '待登錄', sub: '可用次數換算', status: 'green' };
    },
  },
  {
    id: 's_rel',
    code: 'S_rel (×BW)',
    name: '深蹲是體重的幾倍，與高箱跳標準',
    discipline: 'strength',
    category: 'strength_eval',
    unit: '× 體重 (BW)',
    equipment: '體重計 + 深蹲 1RM',
    definition:
      '深蹲 1RM 除以體重。到 1.5 倍，才可以做 40cm 以上的下落跳。',
    formula: 'S_rel = 深蹲 e1RM (kg) ÷ 體重 (kg)',
    benchmark: '基礎期低於 1.15 倍；發展期 1.15–1.49 倍；1.5 倍以上可做 40cm 以上下落跳。',
    tip: '還沒到 1.5 倍，衝刺和一般跳躍照常練，只有高箱下落跳先不要做。',
    getLive: (an) => {
      const sq = Number(an.athlete?.specialtyMetrics?.rmSquat);
      const bw = Number(an.athlete?.weightKg);
      if (sq > 0 && bw > 0) {
        const rel = sq / bw;
        return {
          value: `${rel.toFixed(2)}×BW`,
          sub: rel >= 1.5 ? '可做 40cm 以上下落跳' : '先不做 40cm 以上下落跳',
          status: rel >= 1.5 ? 'green' : 'amber',
        };
      }
      return { value: '待登錄', sub: '深蹲 1RM ÷ 體重', status: 'green' };
    },
  },
  {
    id: 'bosco_power',
    code: 'P_Bosco',
    name: 'Bosco 連續跳功率',
    discipline: 'strength',
    category: 'strength_eval',
    unit: 'W/kg',
    equipment: 'My Jump 240fps (15s/30s)',
    definition:
      '全力連續跳 15 或 30 秒，看每公斤體重能輸出多少力，可以看出爆發力撐多久。',
    formula: 'P_Bosco = [g² × (Σtf) × T_test] ÷ [4n × (T_test - Σtf)]',
    benchmark: '青少年跳部、短跑 15 秒常見 22–35 W/kg；好的選手可到 38 以上。',
    tip: '測之前熱身要做夠，不要一週測很多次，小腿會很痠。',
    getLive: () => ({ value: '22–38 W/kg', sub: '15s/30s 連續跳功率', status: 'green' }),
  },

  // ==================== 青少年安全 / 生長 (3) ====================
  {
    id: 'hooper_index',
    code: 'Hooper 問卷',
    name: 'Hooper 問卷與跳躍測驗對照',
    discipline: 'safety',
    category: 'youth_safety',
    unit: '4~28 分',
    equipment: '每日 30 秒手機問卷 + CMJ',
    definition:
      '睡眠、疲勞、痠痛、壓力四題，再和跳躍測驗比對，看感覺和實際狀況有沒有一致。',
    formula: 'Hooper = (8 - Sleep_pos) + Fatigue + DOMS + Stress',
    benchmark: '4–12 良好；13–17 有點累；18 以上太累。自己覺得很好，但跳躍掉 5% 以上，代表身體其實累了，改做輕的課。',
    tip: '沒有手錶也能用。覺得很累但跳躍正常時，先問睡眠和考試壓力。',
    getLive: (an) => ({
      value: an.hooper?.hasData ? `${an.hooper.total} / 20` : '待填報',
      sub: an.orchestratedReadiness?.hooperMatrix?.matrixLabel || an.hooper?.label || '早上 4 題問卷',
      status: an.hooper?.status || 'green',
    }),
  },
  {
    id: 'youth_phv',
    code: 'GV & MO (PHV)',
    name: '長高速度與生長高峰 (PHV)',
    discipline: 'safety',
    category: 'youth_safety',
    unit: 'cm/年 · 年',
    equipment: '每季身高／坐高量測',
    definition:
      '看他長高多快、離長最快的時期多久。骨頭長得快、肌腱還沒跟上時，要減少跳躍。',
    formula: 'GV = (Δ身高 / Δ天數) × 365.25；Circa-PHV = -1.0 ≤ MO ≤ +1.0',
    benchmark: '男生一年長 7.2cm 以上、女生 6.5cm 以上，或正在長高高峰，跳躍上限自動打 75 折。',
    tip: '每 3 個月量一次身高（例如開學和段考時），才能及早減少跳躍量，避免膝下和腳跟不舒服。',
    getLive: (an) => {
      const mo = an.orchestratedReadiness?.maturityOffset;
      if (mo?.valid) {
        return {
          value: `MO ${mo.maturityOffset >= 0 ? '+' : ''}${mo.maturityOffset}y`,
          sub: mo.isCircaPhv ? 'Circa-PHV (跳躍 0.75×)' : mo.stageLabel,
          status: mo.isCircaPhv ? 'amber' : 'green',
        };
      }
      return { value: '待量測', sub: '需年齡與身高', status: 'green' };
    },
  },
  {
    id: 'local_redflags',
    code: '五個部位紅旗',
    name: '五個部位的疼痛警示與停練規定',
    discipline: 'safety',
    category: 'youth_safety',
    unit: '綠 / 黃 / 紅',
    equipment: '每日 30 秒局部快篩',
    definition:
      '跟腱、小腿前側、膝蓋前方、膝下或腳跟、大腿後側。只要有一個亮紅燈，不管準備度幾分，都以紅燈為準。',
    formula: '小範圍骨痛（5cm 內）／單腳跳會痛／半夜會痛／長高期明顯不適 → 暫停跑跳，安排專業評估',
    benchmark: '肌腱：隔天早上 3 分以內可以繼續練。骨頭或生長板亮紅燈時，就算準備度 85 分，也要暫停跑跳。',
    tip: '本系統依運動科學模型提供訓練負荷參考與停練提醒，非醫療診斷或治療建議；觸發紅旗時請立即停止跑跳並由合格醫師或運動防護員評估。',
    getLive: (an) => {
      const rf = an.orchestratedReadiness?.localRedFlags;
      if (rf?.hasHardOverride) {
        return { value: '暫停跑跳', sub: '安排專業評估', status: 'red' };
      }
      if (rf?.triageLevel === 'yellow') {
        return { value: '局部警戒', sub: '減少跑跳', status: 'amber' };
      }
      return { value: '沒有亮紅燈', sub: '五個部位都正常', status: 'green' };
    },
  },
];
