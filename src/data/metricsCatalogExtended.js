/**
 * v3.0 全田徑指標手冊擴充包：6 大項目專屬色系 ＋ 22 項短跑／跳部／肌力／青少年安全新詞條
 */

export const DISCIPLINE_THEMES = {
  distance: {
    id: 'distance',
    label: '中長跑專項',
    short: '中長跑',
    border: 'border-l-4 border-l-turf',
    badge: 'bg-turf-tint text-turf border-turf/35',
    pillActive: 'bg-turf text-white border-turf',
    dot: 'bg-turf',
  },
  sprint: {
    id: 'sprint',
    label: '短跑專項',
    short: '短跑',
    border: 'border-l-4 border-l-track',
    badge: 'bg-track-tint text-track border-track/35',
    pillActive: 'bg-track text-white border-track',
    dot: 'bg-track',
  },
  jumps: {
    id: 'jumps',
    label: '跳部專項',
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
    label: '全項目共用 / 恢復',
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
  swc: '60 天個人基線',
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
    name: 'Samozino 垂直力-速曲線與失衡度 (FV_%opt)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '% (相對最佳斜率)',
    equipment: 'My Jump 240fps + 槓片',
    definition:
      '以 Squat Jump (SJ) 多點或兩點負重（0% 與 +40–50% BW）計算理論最大力量 F0、最大速度 V0、最大功率 Pmax，並以 Cardano 封閉解求最佳斜率 Sfv_opt。',
    formula: 'Sfv = -F0/V0 (<0)；FV_%opt = (Sfv / Sfv_opt) × 100%',
    benchmark: '90–110% 均衡；<90% 力量不足（重訓強化）；>110% 速度不足（輕負重高速爆發）；紅燈 <60% 或 >140%。',
    tip: '強制鎖定 Squat Jump (SJ) 協議且硬地 240fps 拍攝，禁用 CMJ 模式與混測直槓／六角槓；未滿 15 歲國中生暫緩負重測驗。',
    getLive: (an) => {
      const fv = an.athlete?.specialtyMetrics?.fvPctOpt;
      const num = Number(fv);
      if (Number.isFinite(num) && num > 0) {
        return {
          value: `${num.toFixed(1)}%`,
          sub: num < 90 ? '力量不足型' : num > 110 ? '速度不足型' : '力-速均衡',
          status: num < 60 || num > 140 ? 'red' : num < 90 || num > 110 ? 'amber' : 'green',
        };
      }
      return { value: '待測驗', sub: '需 SJ 240fps 兩點法', status: 'green' };
    },
  },
  {
    id: 'rsi_dj_odh',
    code: 'DJ RSI & ODH',
    name: '下落跳反應強度指數與最佳下落高度',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s · cm',
    equipment: 'My Jump 240fps + 跳箱',
    definition:
      '量測從不同箱高落下後於極短觸地時間內反彈之快伸展收縮循環 (Fast SSC) 效率，找出最高 RSI 對應之最佳下落箱高 (ODH)。',
    formula: 'RSI_DJ = 跳高 JH (m) ÷ 觸地時間 GCT (s)（強制 GCT ≤ 0.250 s）',
    benchmark: '國中跳部常見 1.6 ~ 2.4 m/s；菁英跳部 2.5 ~ 3.2+ m/s；GCT 須控制在 0.160–0.220 s。',
    tip: '依序升箱時一旦出現 RSI 下跌或 GCT 超過 0.250s 即觸發離心超載紅燈，應立即停止繼續升箱。',
    getLive: (an) => {
      const rsi = Number(an.athlete?.specialtyMetrics?.rsi);
      return Number.isFinite(rsi) && rsi > 0
        ? { value: `${rsi.toFixed(2)} m/s`, sub: 'GCT ≤ 0.250s 閘門', status: rsi >= 1.8 ? 'green' : 'amber' }
        : { value: '待測驗', sub: '硬地 240fps 下落跳', status: 'green' };
    },
  },
  {
    id: 'rsi_rjt_10_5',
    code: '10/5 RJT',
    name: '10/5 重複連續跳反應強度指數',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s',
    equipment: 'My Jump 240fps (硬地)',
    definition:
      '連續 10 次原地雙腳快彈跳，捨棄啟動第 0 跳並濾除 GCT > 0.250s 之不合格跳，取前 5 高 RSI 平均作為足踝剛性與神經疲勞快篩。',
    formula: 'Top-5 Mean(JH_i / GCT_i)，合格跳數 < 5 回傳無效；MDC95 = ±0.14 m/s',
    benchmark: '個人基準跌落超過 8–10% 且跌幅大於 MDC95 (±0.14 m/s) 時，判定為真實快彈神經疲勞。',
    tip: '不需跳箱即可在場邊 15 秒完成；適合搭配 CMJ 3 跳平均進行跳部每週神經狀態追蹤。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.rjtRsi);
      return Number.isFinite(val) && val > 0
        ? { value: `${val.toFixed(2)} m/s`, sub: 'MDC95 ±0.14 m/s', status: 'green' }
        : { value: '待測驗', sub: '捨第 0 跳取前 5 高', status: 'green' };
    },
  },
  {
    id: 'rsi_mod',
    code: 'RSImod (校正)',
    name: 'Bishop 校正改良式反應強度指數',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s',
    equipment: 'My Jump 240fps',
    definition:
      '衡量反向跳 (CMJ) 跳高除以總起跳發力時間 (Time to Takeoff, TTT)，反映慢伸展收縮循環與發力率。因人工標記易低估 TTT 達 0.075s，本系統強制套用 Bishop (2022) 校正。',
    formula: 'TTT_corr = 0.8947 × TTT_raw + 0.1507；RSImod = JH ÷ TTT_corr',
    benchmark: '青少年常見 0.35 ~ 0.65 m/s；高爆發跳部選手可達 0.70+ m/s。',
    tip: '若跳高維持不變但 TTT 變長（RSImod 下降），往往比單看跳高更早透露出中樞神經疲勞。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.rsiMod);
      return Number.isFinite(val) && val > 0
        ? { value: `${val.toFixed(2)} m/s`, sub: '已套用 Bishop 校正', status: 'green' }
        : { value: '待測驗', sub: 'Bishop TTT 校正', status: 'green' };
    },
  },
  {
    id: 'k_leg_hop',
    code: 'K_leg (Dalleau)',
    name: 'Dalleau 單／雙腳跳躍下肢剛性',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'kN/m',
    equipment: 'My Jump 240fps + 體重計',
    definition:
      '利用連續垂直跳之騰空時間 tf、觸地時間 tc 與體重，推算起跳階段下肢肌腱-骨骼彈簧剛性，對應跳部起跳不塌陷之支撐力。',
    formula: 'K_leg = [m × π × (tf + tc)] ÷ [tc² × ((tf + tc)/π - tc/4)]',
    benchmark: '雙腳跳常見 18 ~ 35 kN/m（依體重縮放），個人縱向追蹤最具參考價值。',
    tip: '小腿比目魚肌等長訓練與低箱足踝快彈跳（Pogo）可顯著拉高 K_leg。',
    getLive: (an) => {
      const k = an.biomechanics?.effectiveLss;
      return { value: k ? `${k} kN/m` : '待測驗', sub: '下肢彈簧剛性參照', status: 'green' };
    },
  },
  {
    id: 'eur',
    code: 'EUR',
    name: '離心利用比 (Eccentric Utilization Ratio)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '比值 (CMJ/SJ)',
    equipment: 'My Jump 240fps',
    definition:
      '比較反向跳 (CMJ) 與靜止蹲跳 (SJ) 之高度比值，用來粗略觀察選手利用預先伸展拉長-收縮循環之比例。',
    formula: 'EUR = JH_CMJ ÷ JH_SJ（僅供輔助顯示）',
    benchmark: '一般落於 1.05 ~ 1.15；數值易受分子分母同步波動干擾。',
    tip: '實證規範：EUR 僅作輔助展示，禁止單獨用來觸發紅燈警示或直接決定重訓／增強式訓練配量。',
    getLive: (an) => {
      const val = Number(an.athlete?.specialtyMetrics?.eur);
      return Number.isFinite(val) && val > 0
        ? { value: val.toFixed(2), sub: '僅供參考（不亮紅燈）', status: 'green' }
        : { value: '輔助指標', sub: 'CMJ / SJ 比值', status: 'green' };
    },
  },
  {
    id: 'lsi_asym',
    code: 'LSI & Asym_dir',
    name: '下肢對稱率與方向性不對稱 (Bishop 閘門)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '%',
    equipment: 'My Jump 240fps 單腳 3 跳',
    definition:
      '以起跳腳 (TOL) 與擺動腳 (SWL) 各 3 跳平均計算對稱率與帶正負方向之優勢差，並以 Bishop 閘門驗證是否大於個人內變異 CV%。',
    formula: 'LSI = min/max × 100%；Asym_dir = (TOL - SWL)/max × 100%（須 |Asym| > CV_intra%）',
    benchmark: '跳部容許起跳腳 +5% 至 +10% 優勢；擺動腳反超 <-10% 或任一側 >15% 警戒。',
    tip: '每腳強制採 3 跳平均以壓低單跳雜訊；禁用單腳 GCT 不對稱直接亮紅燈。',
    getLive: (an) => {
      const lsi = Number(an.athlete?.specialtyMetrics?.lsiPct);
      return Number.isFinite(lsi) && lsi > 0
        ? { value: `${lsi.toFixed(1)}%`, sub: 'Bishop CV 閘門', status: lsi < 85 ? 'red' : lsi < 90 ? 'amber' : 'green' }
        : { value: '待測驗', sub: '單腳各 3 跳平均', status: 'green' };
    },
  },
  {
    id: 'jump_eff_lj',
    code: 'TES_LJ / E_LJ',
    name: '跳遠助跑 V10 與起跳轉換效率',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'm/s · 比值',
    equipment: '240fps 攝影 + 皮尺',
    definition:
      '以 240fps 量測踏板前 11–1m 助跑速度 V10，評估速度轉換成遠度之技術效率 (TES_LJ / E_LJ)、助跑利用率 U_app 與踏板損耗。',
    formula: 'V10 = 10/t_11-1；男 D_pred = 1.067·V10 - 3.184；E_LJ = D/V10；U_app = V10/MSS',
    benchmark: '男子 TES_LJ < 0.95 技術紅燈；U_app 理想 92–97%；踏板損耗 Δ_board ≤ 0.08 m。',
    tip: '女子跳遠不可套用男子線性回歸式，改以 E_LJ 與 U_app 進行個人縱向追蹤。',
    getLive: (an) => {
      const v10 = Number(an.athlete?.specialtyMetrics?.approachMss);
      return Number.isFinite(v10) && v10 > 0
        ? { value: `V10 ${v10} m/s`, sub: '跳遠助跑轉換基準', status: 'green' }
        : { value: '待測驗', sub: '需 240fps 最後 10m', status: 'green' };
    },
  },
  {
    id: 'jump_eff_tj',
    code: 'TJ 三段比',
    name: '三級跳 Hop-Step-Jump 比例與預測遠度',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '% 佔比',
    equipment: '皮尺 + 240fps 攝影',
    definition:
      '拆解三級跳單腳跳 (Hop)、跨步跳 (Step) 與跳躍 (Jump) 三段佔比，檢視著地剛性與各段速度保存。',
    formula: '黃金比例 35%-30%-35%；V10 ≥ 7.5 時 D_pred = 1.822·V10 - 1.952',
    benchmark: '第二跳 P_Step 理想 ≥30%；一旦 P_Step < 28% 即亮「第二跳塌陷紅旗」。',
    tip: '過度追求第一跳距離常導致第二跳塌陷與膝踝負荷暴增，應強化單腳支撐剛性與跨步抬腿。',
    getLive: () => ({ value: '35-30-35%', sub: 'P_Step < 28% 紅旗', status: 'green' }),
  },
  {
    id: 'jump_eff_hj',
    code: 'G_HJ,app',
    name: '跳高身高比與助跑轉換增益',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: '%',
    equipment: '皮尺 + My Jump 240fps',
    definition:
      '追蹤過竿高度相對身高之比例 (R_HJ/Body)，並比較 3–5 步助跑起跳高度相對原地 CMJ 之增益幅度。',
    formula: 'R_HJ/Body = H_bar/H_body × 100%；G_HJ,app = (JH_3-5step - JH_CMJ)/JH_CMJ × 100%',
    benchmark: '助跑轉換增益正常應為正值（+10% ~ +25%）；若 ≤0% 立即亮起跳制動失誤紅旗。',
    tip: '當助跑增益為負值時，通常代表最後一步煞車過深或倒向橫竿過早，應退回弧線助跑與短步起跳節奏練習。',
    getLive: () => ({ value: '> 0% 增益', sub: '≤0% 制動失誤紅旗', status: 'green' }),
  },
  {
    id: 'pvl',
    code: 'PVL (WU)',
    name: '跳部加權增強式觸地負荷 (Plyometric Volume Load)',
    discipline: 'jumps',
    category: 'jumps_eval',
    unit: 'WU (加權觸地單位)',
    equipment: '課表計次登錄',
    definition:
      '依跳躍衝擊等級給予權重係數 WF（0.80–4.00）量化單日與單週下肢肌腱骨骼衝擊總量（例如 1 趟全程三級跳 = 3 次觸地 × 4.0 = 12 WU）。',
    formula: 'PVL_day = Σ(組數 × 觸地數 × WF)；採 7d/28d 獨立 EWMA 與週增幅檢核',
    benchmark: '單日上限：Pre-PHV ≤90 WU、Circa-PHV ≤150 WU、Post-PHV ≤220 WU；週增幅 >25% 紅燈。',
    tip: '高速生長期 (GV ≥7.2 cm/年) 或 Circa-PHV 選手，PVL 上限會自動乘以 0.75 保護生長板。',
    getLive: (an) => {
      const pvl = an.threeTrackEwma?.pvl;
      return {
        value: `${pvl?.weekSum ?? 0} WU`,
        sub: pvl?.weekSum > 0 ? `EWMA 比 ${pvl.ratio}` : '本週跳部加權觸地',
        status: pvl?.status || 'green',
      };
    },
  },

  // ==================== 短跑專項 (5) ====================
  {
    id: 'fat_conv',
    code: 'FAT 校準',
    name: '手計轉電計與 30m 飛躍反偏差法則',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: '秒 (s)',
    equipment: '光電閘 / 240fps / 碼錶',
    definition:
      '規範不同起跑與距離之計時轉換：靜止起跑手計偏快須進位後加時；但 30m 飛躍跑因按錶預判反而偏慢 (-1.6%～-2.5%)，嚴禁加計 +0.20/+0.24s。',
    formula: '靜止 50–300m: ceil(10·T)/10 + 0.24s；400m: +0.14s；30m 飛躍: 不加秒 (MDC95 5.2%)',
    benchmark: '10–20m 嚴禁手計；30m 以上極速測驗強烈建議改用 240fps 手機攝影或光電閘。',
    tip: '所有短跑測驗皆標記來源（FAT / VIDEO_240 / HAND_RAW），防止跨器材比較造成假性退步。',
    getLive: (an) => {
      const src = an.athlete?.mssTimingSource || 'FAT';
      return {
        value: src === 'HAND_RAW' ? '手計 (±5.2%)' : src === 'VIDEO_240' ? '240fps' : '電計 FAT',
        sub: src === 'HAND_RAW' ? '已移除 +0.20s 偏差' : '高精度基準',
        status: src === 'HAND_RAW' ? 'amber' : 'green',
      };
    },
  },
  {
    id: 'sprint_profile',
    code: 'AI_30 / SER',
    name: '短跑三維能力輪廓 (MSS / 加速指數 / 速耐比)',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'm/s · 比值',
    equipment: '240fps / 電計測驗',
    definition:
      '以極速 MSS、30m 加速比 (AI_30 = T_fly30 / T_30) 與 200/100m、400/200m 速耐比 (SER) 定位選手短板。',
    formula: 'MSS = 30/T_fly30；AI_30 = T_fly30/T_30；SER_200/100 = T_200/T_100',
    benchmark: 'SER 基準 1.90–2.05；<1.97 偏向速耐維持佳，>2.05 顯示後段掉速快需補化學速耐。',
    tip: '青少年 400m 比賽前 200m 建議鎖定 200m PB 之 93.0%–94.5%，避免前段超速崩盤。',
    getLive: (an) => {
      const fly = Number(an.athlete?.mssValue);
      const mss = an.athlete?.mssMethod === '30m_fly' && fly > 0 ? (30 / fly).toFixed(2) : '--';
      return { value: mss !== '--' ? `${mss} m/s` : '待實測', sub: '極速基準 MSS', status: 'green' };
    },
  },
  {
    id: 'vl_rep',
    code: 'VL_rep 停課線',
    name: '課中趟間速度衰退停止紅線',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: '% 衰退',
    equipment: '光電閘 / 240fps / 碼錶+CMJ',
    definition:
      '即時監測當堂最佳趟與當前趟之速度跌幅，當神經招募衰退達門檻即刻停課，確保練在快縮肌品質區並防膕繩肌拉傷。',
    formula: 'VL_rep = (1 - T_best / T_rep) × 100%',
    benchmark: '加速／極速 ≥3.0% 紅燈停課；速耐 >5.0% 停課；手計 ≤30m 採連 2 趟 ≥3.5% 或 CMJ 跌 ≥10–12% 雙重確認。',
    tip: '短跑速度訓練不是跑到力竭才有效，掉速後繼續跑只會累積疲勞與錯誤代償動作。',
    getLive: () => ({ value: '≥3% / >5%', sub: '極速 3% · 速耐 5% 停課', status: 'green' }),
  },
  {
    id: 'hssd_90',
    code: 'HSSD_90',
    name: '高質衝刺距離與膕繩肌 U 型保護曲線',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'm (公尺)',
    equipment: '課表距離登錄',
    definition:
      '統計單次與單週速度達 ≥90% 與 ≥95% MSS 之衝刺總公尺數。過多暴衝或連續 10–14 天完全未跑 ≥95%（去適應）皆會大幅提高膕繩肌拉傷風險。',
    formula: 'HSSD_90 = D_90-94 + D_≥95',
    benchmark: '單週 ≥95% 增量不可 > +100m；嚴禁 48 小時內連排 2 堂極速課；連 10–14 天無極速亮去適應黃燈。',
    tip: '把每週適量 1–2 次 ≥95% 極速衝刺視為「膕繩肌疫苗」，既不能過量也不能長期歸零。',
    getLive: (an) => ({
      value: `${an.threeTrackEwma?.latestHssd90 ?? 0} m`,
      sub: '高質衝刺暴露量',
      status: an.threeTrackEwma?.sel?.status || 'green',
    }),
  },
  {
    id: 'sel',
    code: 'SEL',
    name: '非線性強度加權衝刺外部負荷 (Sprint External Load)',
    discipline: 'sprint',
    category: 'sprint_eval',
    unit: 'AU (等效公尺)',
    equipment: '課表區間登錄',
    definition:
      '因速度越接近極速時離心制動力呈非線性攀升，依 4 段強度給予 0.25–1.50 權重計算衝刺外部負荷並跑 7d/28d 獨立 EWMA。',
    formula: 'SEL = 0.25·D60-79 + 0.60·D80-89 + 1.00·D90-94 + 1.50·D≥95',
    benchmark: '單週 SEL 增幅建議 ≤25%，避免慢性低基線時突然暴衝。',
    tip: '短跑選手心率 TRIMP 無法反映神經肌肉與腿後肌張力，必須以 SEL 作為獨立外部負荷軌道。',
    getLive: (an) => {
      const sel = an.threeTrackEwma?.sel;
      return {
        value: `${sel?.weekSum ?? 0} AU`,
        sub: sel?.weekSum > 0 ? `EWMA 比 ${sel.ratio}` : '本週加權衝刺負荷',
        status: sel?.status || 'green',
      };
    },
  },

  // ==================== 肌力與爆發 (3) ====================
  {
    id: 'wathen_e1rm',
    code: 'Wathen e1RM',
    name: '次最大 1RM 估算與奧舉鎖定規範',
    discipline: 'strength',
    category: 'strength_eval',
    unit: 'kg',
    equipment: '槓鈴 / 記錄表',
    definition:
      '利用次最大重量、完成次數與保留次數 (RIR) 估算深蹲與硬舉 1RM，避免青少年頻繁測試極限單下。',
    formula: 'r_eff = reps + RIR (限 ≤10)；e1RM = 100·W ÷ (48.8 + 53.8·e^(-0.075·r_eff))',
    benchmark: 'r_eff > 10 強制封鎖拒算；硬舉估算偏保守 5–10%；上搏／抓舉／高拉全面封鎖反推公式。',
    tip: '奧林匹克舉重（上搏／高拉）屬高速技術動作，僅記錄技術完美之 1–3RM 實重，嚴禁做到力竭。',
    getLive: (an) => {
      const sq = Number(an.athlete?.specialtyMetrics?.rmSquat);
      return Number.isFinite(sq) && sq > 0
        ? { value: `深蹲 ${sq} kg`, sub: 'r_eff ≤ 10 · 奧舉鎖定', status: 'green' }
        : { value: '待登錄', sub: '支援 Wathen 換算', status: 'green' };
    },
  },
  {
    id: 's_rel',
    code: 'S_rel (×BW)',
    name: '青少年相對肌力標竿與 1.5×BW 安全閘門',
    discipline: 'strength',
    category: 'strength_eval',
    unit: '× 體重 (BW)',
    equipment: '體重計 + 深蹲基準',
    definition:
      '以深蹲 1RM 除以體重評估相對下肢最大肌力，作為是否可安全解鎖 ≥40cm 高箱下落跳 (DJ) 之安全門檻。',
    formula: 'S_rel = 深蹲 e1RM (kg) ÷ 體重 (kg)',
    benchmark: '基礎期 <1.15×BW；發展期 1.15–1.49×BW；≥1.5×BW 解鎖 ≥40cm 高衝擊下落跳。',
    tip: '釐清迷思：未達 1.5×BW 仍可正常執行衝刺與中低衝擊增強式，僅暫緩高箱下落跳以保護關節。',
    getLive: (an) => {
      const sq = Number(an.athlete?.specialtyMetrics?.rmSquat);
      const bw = Number(an.athlete?.weightKg);
      if (sq > 0 && bw > 0) {
        const rel = sq / bw;
        return {
          value: `${rel.toFixed(2)}×BW`,
          sub: rel >= 1.5 ? '已解鎖 ≥40cm 下落跳' : '暫緩 ≥40cm 高箱 DJ',
          status: rel >= 1.5 ? 'green' : 'amber',
        };
      }
      return { value: '待登錄', sub: '深蹲 1RM ÷ 體重', status: 'green' };
    },
  },
  {
    id: 'bosco_power',
    code: 'P_Bosco',
    name: 'Bosco 連續跳平均無氧功率',
    discipline: 'strength',
    category: 'strength_eval',
    unit: 'W/kg',
    equipment: 'My Jump 240fps (15s/30s)',
    definition:
      '評估 15 秒或 30 秒最大努力連續垂直跳之單位體重平均功率，反映磷酸原與糖酵解爆發耐力。',
    formula: 'P_Bosco = [g² × (Σtf) × T_test] ÷ [4n × (T_test - Σtf)]',
    benchmark: '青少年跳部／短跑 15 秒測驗常見 22 ~ 35 W/kg；高水準選手可達 38+ W/kg。',
    tip: '測驗前須完成充分動態熱身並限制每週次數，避免造成過度小腿離心痠痛。',
    getLive: () => ({ value: '22–38 W/kg', sub: '15s/30s 連續跳功率', status: 'green' }),
  },

  // ==================== 青少年安全 / 生長 (3) ====================
  {
    id: 'hooper_index',
    code: 'Hooper 矩陣',
    name: 'Hooper 身心問卷與主客觀背離矩陣',
    discipline: 'safety',
    category: 'youth_safety',
    unit: '4~28 分',
    equipment: '每日 30 秒手機問卷 + CMJ',
    definition:
      '彙整睡眠品質（方向自動反轉 8 - sleep_pos）、全身疲勞、肌肉痠痛與心理壓力四題，並與客觀 CMJ 3 跳平均／10-5 RJT 交叉比對。',
    formula: 'Hooper = (8 - Sleep_pos) + Fatigue + DOMS + Stress',
    benchmark: '4–12 良好；13–17 輕度疲勞；≥18 高負荷警戒。主觀佳但 CMJ 跌 >5% 為「潛在神經疲勞」須強制切 Low-CNS。',
    tip: '無手錶選手同樣享有完整疲勞監控；若主觀疲勞高但 CMJ 正常，應優先排查睡眠與課業考試壓力。',
    getLive: (an) => ({
      value: an.hooper?.hasData ? `${an.hooper.total} / 28` : '待填報',
      sub: an.orchestratedReadiness?.hooperMatrix?.matrixLabel || an.hooper?.label || '晨間 4 題微問卷',
      status: an.hooper?.status || 'green',
    }),
  },
  {
    id: 'youth_phv',
    code: 'GV & MO (PHV)',
    name: '季度生長速率與 Moore 成熟偏移 (PHV)',
    discipline: 'safety',
    category: 'youth_safety',
    unit: 'cm/年 · 年',
    equipment: '每季身高／坐高量測',
    definition:
      '追蹤國中青少年身高成長速率 (GV) 與距離身高成長高峰之年數 (Maturity Offset, MO)，在骨骼快速拉長、肌腱相對緊繃期主動降載。',
    formula: 'GV = (Δ身高 / Δ天數) × 365.25；Circa-PHV = -1.0 ≤ MO ≤ +1.0',
    benchmark: '男 GV ≥7.2 cm/年、女 ≥6.5 cm/年，或處於 Circa-PHV → 系統自動將跳躍上限 × 0.75。',
    tip: '建議每 3 個月（開學、段考季）統一量一次身高更新，可主動調降膝下或腳跟生長階段之過量跳躍負荷。',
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
    code: '五大紅旗覆寫',
    name: '五大局部不適紅旗與停練保護法則',
    discipline: 'safety',
    category: 'youth_safety',
    unit: '綠 / 黃 / 紅覆寫',
    equipment: '每日 30 秒局部快篩',
    definition:
      '涵蓋跟腱、小腿前側局部骨痛提醒、膝前肌腱、膝下或腳跟生長階段局部不適提醒與大腿後側肌群五大部位。局部紅旗擁有最高覆寫權，直接凌駕於 0–100 準備度總分。',
    formula: '單點骨痛 <5cm / 單腳跳痛 / 夜間痛 / 生長階段明顯不適 → 負荷分流狀態：建議暫停衝擊訓練並安排專業評估',
    benchmark: '肌腱採 24 小時法則（隔晨不適 ≤3/10 綠區）；骨骼／生長階段紅旗為最高保護，即便準備度 85 分仍建議暫停衝擊。',
    tip: '本系統依運動科學模型提供訓練負荷參考與停練提醒，非醫療診斷或治療建議；觸發紅旗時請立即停止跑跳並由合格醫師或運動防護員評估。',
    getLive: (an) => {
      const rf = an.orchestratedReadiness?.localRedFlags;
      if (rf?.hasHardOverride) {
        return { value: '暫停衝擊提醒', sub: '安排專業評估', status: 'red' };
      }
      if (rf?.triageLevel === 'yellow') {
        return { value: '局部警戒', sub: '調降衝擊負荷', status: 'amber' };
      }
      return { value: '無局部紅旗', sub: '五大高危部位通過', status: 'green' };
    },
  },
];
