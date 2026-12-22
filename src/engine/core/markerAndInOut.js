/**
 * 小欄架／圓盤標誌物（Wicket & Marker Drills）、In-and-Out 連續變速跑與 HIIT 短間歇核心模型（純函式）
 * - 支援跑部與跳部共用標誌物幾何（起點距離、等距／每格遞增／每 N 格遞增／自訂數列、延伸跑、自動總距離）
 * - 支援 In-and-Out 單趟連續無休變速區段（ACC / SPRINT / FLOAT / EASY）與累積角錐擺放公尺數
 * - 自動推導訓練強度區間、能量系統分類、HSSD_90 極速距離與 PVL 跳躍衝擊量
 */

const num = (v, fallback = 0) =>
  v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : fallback;

const round2 = (n) => Math.round(n * 100) / 100;

export const MARKER_EQUIP_PRESETS = [
  '小欄架',
  '圓盤',
  '角錐',
  '海綿欄',
  '敏捷桿',
  '低欄架',
];

export const MARKER_DRILL_PRESETS = [
  'Wicket Run (1-step)',
  'Wicket Run (2-step)',
  'Wicket Run (3-step)',
  'Acceleration Grid',
  'Hurdle Hops (雙腳)',
  'Single-Leg Hops (單腳)',
  'Approach Rhythm (助跑節奏)',
  'Agility / 變向敏捷',
];

export const MARKER_HEIGHT_PRESETS_CM = [0, 15, 23, 30, 38, 45, 68.6, 76.2];

export const MARKER_DIRECTIONS = [
  { id: 'forward', label: '正向（預設）', badge: '' },
  { id: 'left', label: '側向（左）', badge: '側向左' },
  { id: 'right', label: '側向（右）', badge: '側向右' },
  { id: 'alt', label: '左右交替', badge: '左右交替' },
  { id: 'backward', label: '倒退', badge: '倒退' },
  { id: 'zigzag', label: 'Z 字／折返', badge: 'Z 字折返' },
];

export const MARKER_SPACING_MODES = [
  { id: 'fixed', label: '固定等距' },
  { id: 'linear', label: '每格逐漸加大' },
  { id: 'grouped', label: '每 N 格加大' },
  { id: 'custom', label: '自訂間距數列' },
];

export const FOOT_LENGTH_EST_M = 0.26; // 足長轉公尺粗估係數（僅供跑量統計）

export function createDefaultMarkerSetup(overrides = {}) {
  return {
    enabled: true,
    equipName: '小欄架',
    heightCm: 15,
    femaleHeightCm: '',
    drillType: 'Wicket Run (1-step)',
    direction: 'forward',
    startDistM: 12,
    count: 8,
    spacingUnit: 'm', // 'm' | 'feet'
    spacingMode: 'grouped', // 'fixed' | 'linear' | 'grouped' | 'custom'
    startGap: 1.6,
    stepAdd: 0.1,
    groupSize: 3,
    customGapsText: '',
    runOutM: 10,
    totalDistOverrideM: '',
    paceExempt: true, // 跨小欄架／側向時預設看出力百分比與節奏，不硬套平地 PB 秒數
    ...overrides,
  };
}

export function isHopMarkerDrill(setup) {
  if (!setup?.enabled) return false;
  return /hop|跳|單腳|雙腳|bound/i.test(String(setup.drillType || ''));
}

export function isSingleLegHopDrill(setup) {
  if (!setup?.enabled) return false;
  return /single|單腳/i.test(String(setup.drillType || ''));
}

/** 計算每一格間距、每個標誌物距離起點的座標與單趟總距離 */
export function computeMarkerGeometry(rawSetup) {
  const s = { ...createDefaultMarkerSetup(), ...(rawSetup || {}) };
  const count = Math.max(1, Math.min(40, Math.round(num(s.count, 8))));
  const gapCount = Math.max(0, count - 1);
  const startDistM = Math.max(0, round2(num(s.startDistM, 0)));
  const runOutM = Math.max(0, round2(num(s.runOutM, 0)));
  const isFeet = s.spacingUnit === 'feet';
  const startGap = Math.max(0.1, num(s.startGap, isFeet ? 6 : 1.6));
  const stepAdd = num(s.stepAdd, 0);
  const groupSize = Math.max(1, Math.round(num(s.groupSize, 3)));

  let rawGaps = [];
  if (s.spacingMode === 'custom') {
    const parsed = String(s.customGapsText || '')
      .split(/[-–~,，/\s]+/)
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (parsed.length > 0) {
      rawGaps = parsed.slice(0, 39);
    }
  }

  if (rawGaps.length === 0) {
    for (let i = 0; i < gapCount; i += 1) {
      if (s.spacingMode === 'fixed') {
        rawGaps.push(round2(startGap));
      } else if (s.spacingMode === 'linear') {
        rawGaps.push(round2(Math.max(0.1, startGap + i * stepAdd)));
      } else {
        const tier = Math.floor(i / groupSize);
        rawGaps.push(round2(Math.max(0.1, startGap + tier * stepAdd)));
      }
    }
  }

  const effectiveCount = s.spacingMode === 'custom' && rawGaps.length > 0 ? rawGaps.length + 1 : count;
  const gapsM = rawGaps.map((g) => round2(isFeet ? g * FOOT_LENGTH_EST_M : g));
  const positionsM = [startDistM];
  let cursor = startDistM;
  for (const g of gapsM) {
    cursor = round2(cursor + g);
    positionsM.push(cursor);
  }
  const markerSpanM = round2(gapsM.reduce((acc, g) => acc + g, 0));
  const computedTotalM = round2(startDistM + markerSpanM + runOutM);
  const override = num(s.totalDistOverrideM, 0);
  const totalDistM = override > 0 ? round2(override) : Math.max(5, computedTotalM);

  const unitSuffix = isFeet ? '足長' : 'm';
  let spacingText = '';
  if (rawGaps.length === 0) {
    spacingText = '單點標記';
  } else if (rawGaps.every((g) => g === rawGaps[0])) {
    spacingText = `等距 ${rawGaps[0]}${unitSuffix}`;
  } else if (s.spacingMode === 'grouped' && stepAdd !== 0) {
    // 壓縮成「1.6m×3格 → 1.7m×3格」好讀格式
    const groups = [];
    for (const g of rawGaps) {
      const last = groups[groups.length - 1];
      if (last && last.val === g) last.n += 1;
      else groups.push({ val: g, n: 1 });
    }
    spacingText = groups.map((x) => `${x.val}${unitSuffix}${x.n > 1 ? `×${x.n}格` : ''}`).join(' → ');
  } else if (rawGaps.length <= 8) {
    spacingText = rawGaps.map((g) => `${g}`).join(' → ') + unitSuffix;
  } else {
    spacingText = `${rawGaps[0]} → ... → ${rawGaps[rawGaps.length - 1]}${unitSuffix}（漸進）`;
  }

  const heightCm = num(s.heightCm, 0);
  const femaleCm = num(s.femaleHeightCm, 0);
  const heightText =
    heightCm > 0
      ? femaleCm > 0 && femaleCm !== heightCm
        ? `男 ${heightCm}cm／女 ${femaleCm}cm`
        : `${heightCm}cm`
      : '';
  const dirMeta = MARKER_DIRECTIONS.find((d) => d.id === s.direction) || MARKER_DIRECTIONS[0];
  // 正向預設不特別顯示，非正向才顯示
  const dirBadge = dirMeta.badge;

  const headParts = [
    [heightText, s.equipName || '標誌物'].filter(Boolean).join(' '),
    `× ${effectiveCount}`,
  ].join(' ');
  const subParts = [s.drillType, dirBadge].filter(Boolean).join(' · ');

  const layoutParts = [];
  if (startDistM > 0) layoutParts.push(`起點→${startDistM}m`);
  if (rawGaps.length > 0) layoutParts.push(`間距 ${spacingText}`);
  if (runOutM > 0) layoutParts.push(`延伸 ${runOutM}m`);

  return {
    count: effectiveCount,
    startDistM,
    runOutM,
    rawGaps,
    gapsM,
    positionsM,
    markerSpanM,
    computedTotalM,
    totalDistM,
    spacingText,
    heightText,
    dirBadge,
    headline: subParts ? `${headParts}｜${subParts}` : headParts,
    layoutText: `${layoutParts.join(' → ')}（總長 ${totalDistM}m）`,
    isHop: isHopMarkerDrill(s),
    isSingleLeg: isSingleLegHopDrill(s),
  };
}

/**
 * 依標誌物器材高度、訓練種類與距離，自動推導建議強度基準、百分比、趟休與跳躍衝擊係數 WF
 */
export function inferMarkerAutoIntensity(rawSetup) {
  const s = { ...createDefaultMarkerSetup(), ...(rawSetup || {}) };
  const geo = computeMarkerGeometry(s);
  const h = num(s.heightCm, 0);

  if (geo.isHop) {
    const baseWf = h <= 15 ? 2.0 : h <= 30 ? 3.0 : 3.5;
    const wf = geo.isSingleLeg ? Math.min(4.0, baseWf + 0.5) : baseWf;
    return {
      category: 'plyo_power',
      label: geo.isSingleLeg ? '單腳連續欄架反應跳（高神經／肌腱負荷）' : '連續欄架彈性跳（SSC 反應肌力）',
      intensityMode: 'PB_100m',
      lowPct: 90,
      highPct: 95,
      repRestSec: h >= 30 || geo.isSingleLeg ? 120 : 90,
      setRestSec: 240,
      wf,
      isKeyHighIntensity: h >= 23 || geo.isSingleLeg || geo.count >= 6,
    };
  }

  if (/accel|加速/i.test(s.drillType) || (geo.startDistM <= 6 && s.spacingMode !== 'fixed')) {
    return {
      category: 'acceleration',
      label: '加速步幅漸進徵召（ATP-PCr 神經加速）',
      intensityMode: 'PB_100m',
      lowPct: 93,
      highPct: 98,
      repRestSec: Math.max(120, Math.round((geo.totalDistM * 4) / 15) * 15),
      setRestSec: 300,
      wf: 0,
      isKeyHighIntensity: true,
    };
  }

  if (/agility|lateral|敏捷|側|折返/i.test(s.drillType) || s.direction !== 'forward') {
    return {
      category: 'agility_cod',
      label: '多方向敏捷與變向神經協調',
      intensityMode: 'PB_100m',
      lowPct: 85,
      highPct: 92,
      repRestSec: 75,
      setRestSec: 180,
      wf: 0,
      isKeyHighIntensity: false,
    };
  }

  if (/approach|助跑/i.test(s.drillType)) {
    return {
      category: 'approach_rhythm',
      label: '起跳助跑節奏與步點精準度',
      intensityMode: 'MSS',
      lowPct: 90,
      highPct: 96,
      repRestSec: 150,
      setRestSec: 300,
      wf: 0,
      isKeyHighIntensity: true,
    };
  }

  // 預設：Wicket Run 最高速度步頻機制
  return {
    category: 'max_velocity_wicket',
    label: '最高速度步頻與擺腿機制（Wicket MaxV）',
    intensityMode: 'MSS',
    lowPct: 92,
    highPct: 97,
    repRestSec: Math.max(120, Math.round((geo.totalDistM * 4.5) / 15) * 15),
    setRestSec: 300,
    wf: 0,
    isKeyHighIntensity: true,
  };
}

// ============================================================================
// 2. In-and-Out 單趟連續變速跑模型（英文標籤：ACC / SPRINT / FLOAT / EASY）
// ============================================================================

export const INOUT_ZONE_TYPES = [
  { id: 'ACC', label: 'ACC', fullLabel: 'Acceleration', pct: 92, isSprint90: true },
  { id: 'SPRINT', label: 'SPRINT', fullLabel: 'Full Sprint (In)', pct: 98, isSprint90: true },
  { id: 'FLOAT', label: 'FLOAT', fullLabel: 'Float (Out)', pct: 88, isSprint90: false },
  { id: 'EASY', label: 'EASY', fullLabel: 'Sub-max / Decel', pct: 75, isSprint90: false },
];

const ZONE_CYCLE = ['ACC', 'SPRINT', 'FLOAT', 'EASY'];

export function nextInOutZoneKind(currentKind) {
  const idx = ZONE_CYCLE.indexOf(currentKind);
  return ZONE_CYCLE[(idx + 1) % ZONE_CYCLE.length];
}

export function defaultZoneKindAt(index, total) {
  if (total === 1) return 'SPRINT';
  if (total === 2) return index === 0 ? 'ACC' : 'SPRINT';
  if (total === 3) {
    // 經典 20-20-20 In-and-Out: SPRINT - FLOAT - SPRINT
    return ['SPRINT', 'FLOAT', 'SPRINT'][index];
  }
  if (index === 0) return 'ACC';
  if (total >= 5 && index === total - 1) return 'EASY';
  // 中間段自動交替 SPRINT -> FLOAT -> SPRINT
  return index % 2 === 1 ? 'SPRINT' : 'FLOAT';
}

/**
 * 解析如 "10-10-20-30-10" 或 "20-20-20" 或 "15s-15s-20s" 為連續變速區段陣列
 */
export function parseInOutPattern(patternText, prevZones = []) {
  const rawParts = String(patternText || '')
    .trim()
    .split(/[-–~+,，/\s→]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = [];
  for (const part of rawParts) {
    const m = /^(\d+(?:\.\d+)?)\s*(m|s|sec|秒)?$/i.exec(part);
    if (!m) continue;
    const val = Number(m[1]);
    if (!(val > 0)) continue;
    const isTime = Boolean(m[2] && /s|秒/i.test(m[2]));
    parsed.push({ val: round2(val), unit: isTime ? 'time' : 'dist' });
  }

  if (parsed.length === 0) return [];

  return parsed.map((p, idx) => {
    const prevKind = prevZones[idx]?.zoneKind;
    const zoneKind = ZONE_CYCLE.includes(prevKind)
      ? prevKind
      : defaultZoneKindAt(idx, parsed.length);
    const meta = INOUT_ZONE_TYPES.find((z) => z.id === zoneKind) || INOUT_ZONE_TYPES[1];
    return {
      id: `iz-${idx}`,
      unit: p.unit,
      distanceM: p.unit === 'dist' ? p.val : 0,
      durationSec: p.unit === 'time' ? p.val : 0,
      zoneKind,
      pct: prevZones[idx]?.zoneKind === zoneKind && prevZones[idx]?.pct ? prevZones[idx].pct : meta.pct,
    };
  });
}

export function summarizeInOutZones(zones = []) {
  const list = Array.isArray(zones) ? zones.filter((z) => (z.unit === 'time' ? z.durationSec > 0 : z.distanceM > 0)) : [];
  if (list.length === 0) {
    return {
      zones: [],
      isTime: false,
      totalDistM: 0,
      totalSec: 0,
      sprint90DistM: 0,
      weightedLowPct: 92,
      weightedHighPct: 98,
      coneMarksM: [],
      patternText: '',
      inlineText: '',
    };
  }

  const isTime = list.every((z) => z.unit === 'time');
  let totalDistM = 0;
  let totalSec = 0;
  let sprint90DistM = 0;
  let weightedPctSum = 0;
  let weightTotal = 0;
  let peakPct = 0;
  const coneMarksM = [0];

  for (const z of list) {
    const meta = INOUT_ZONE_TYPES.find((t) => t.id === z.zoneKind) || INOUT_ZONE_TYPES[1];
    const pct = num(z.pct, meta.pct);
    const w = z.unit === 'time' ? num(z.durationSec) : num(z.distanceM);
    if (z.unit === 'time') {
      totalSec = round2(totalSec + w);
    } else {
      totalDistM = round2(totalDistM + w);
      coneMarksM.push(totalDistM);
      if (meta.isSprint90 || pct >= 90) {
        sprint90DistM = round2(sprint90DistM + w);
      }
    }
    weightedPctSum += pct * w;
    weightTotal += w;
    if (pct > peakPct) peakPct = pct;
  }

  const avgPct = weightTotal > 0 ? Math.round(weightedPctSum / weightTotal) : 92;
  const patternText = list
    .map((z) => (z.unit === 'time' ? `${z.durationSec}s` : `${z.distanceM}`))
    .join('-');
  const inlineText = list
    .map((z) => `${z.unit === 'time' ? `${z.durationSec}s` : `${z.distanceM}m`} ${z.zoneKind}`)
    .join(' - ');

  return {
    zones: list,
    isTime,
    totalDistM,
    totalSec,
    sprint90DistM,
    weightedLowPct: Math.min(avgPct, peakPct || avgPct),
    weightedHighPct: Math.max(avgPct, peakPct || avgPct),
    coneMarksM: isTime ? [] : coneMarksM,
    patternText,
    inlineText,
  };
}

// ============================================================================
// 3. HIIT / 多組叢集預設範本（英文 ON / OFF）
// ============================================================================

export const HIIT_PRESETS = [
  {
    id: 'cluster_30x3x2',
    label: '30m × 3 × 2 Cluster',
    patch: { unit: 'dist', distanceM: 30, reps: 3, sets: 2, repRestSec: 90, setRestSec: 300, intensityMode: 'PB_100m', lowPct: 95, highPct: 99, restFloat: false },
  },
  {
    id: 'cluster_40x3x3',
    label: '40m × 3 × 3 Speed Cluster',
    patch: { unit: 'dist', distanceM: 40, reps: 3, sets: 3, repRestSec: 120, setRestSec: 360, intensityMode: 'PB_100m', lowPct: 94, highPct: 98, restFloat: false },
  },
  {
    id: 'hiit_20_10',
    label: '20s ON / 10s OFF × 8 × 2',
    patch: { unit: 'time', durationSec: 20, reps: 8, sets: 2, repRestSec: 10, setRestSec: 180, intensityMode: 'MAS', lowPct: 115, highPct: 125, restFloat: false },
  },
  {
    id: 'hiit_30_30',
    label: '30s ON / 30s OFF × 10 × 2',
    patch: { unit: 'time', durationSec: 30, reps: 10, sets: 2, repRestSec: 30, setRestSec: 240, intensityMode: 'MAS', lowPct: 105, highPct: 112, restFloat: true },
  },
  {
    id: 'hiit_15_15',
    label: '15s ON / 15s OFF × 12 × 2',
    patch: { unit: 'time', durationSec: 15, reps: 12, sets: 2, repRestSec: 15, setRestSec: 180, intensityMode: 'MAS', lowPct: 110, highPct: 120, restFloat: false },
  },
];

export function formatDurationEn(sec) {
  const s = Math.max(0, Math.round(num(sec, 0)));
  if (s === 0) return '0s';
  if (s <= 90) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m${rem}s` : `${m}m`;
}

export function formatHiitText(block) {
  const sets = Math.max(1, Math.round(num(block?.sets, 1)));
  const reps = Math.max(1, Math.round(num(block?.reps, 1)));
  const workText =
    block?.unit === 'time'
      ? `${Math.round(num(block?.durationSec, 20))}s ON`
      : `${round2(num(block?.distanceM, 30))}m ON`;
  const offSec = Math.round(num(block?.repRestSec, 0));
  const offText = offSec > 0 ? ` / ${formatDurationEn(offSec)} ${block?.restFloat ? 'FLOAT' : 'OFF'}` : '';
  return `${workText}${offText} × ${reps}${sets > 1 ? ` × ${sets}` : ''}`;
}

export function formatHiitRestEn(block) {
  const sets = Math.max(1, Math.round(num(block?.sets, 1)));
  const reps = Math.max(1, Math.round(num(block?.reps, 1)));
  const parts = [];
  if (reps > 1 && num(block?.repRestSec, 0) > 0) {
    parts.push(`${formatDurationEn(block.repRestSec)} ${block?.restFloat ? 'FLOAT' : 'OFF'}`);
  }
  if (sets > 1 && num(block?.setRestSec, 0) > 0) {
    parts.push(`SET REST ${formatDurationEn(block.setRestSec)}`);
  }
  return parts.join(' / ') || 'CONTINUOUS';
}

export function formatInOutRunText(block) {
  const sum = summarizeInOutZones(block?.zones);
  if (!sum.zones.length) return 'In-and-Out';
  const sets = Math.max(1, Math.round(num(block?.sets, 1)));
  const reps = Math.max(1, Math.round(num(block?.reps, 1)));
  const volSuffix =
    sets > 1
      ? ` × ${reps} × ${sets}`
      : reps > 1
        ? ` × ${reps}`
        : '';
  return `In-and-Out [${sum.inlineText}]${volSuffix}`;
}

export function formatInOutRestEn(block) {
  const sets = Math.max(1, Math.round(num(block?.sets, 1)));
  const reps = Math.max(1, Math.round(num(block?.reps, 1)));
  const parts = [];
  if (reps > 1 && num(block?.repRestSec, 0) > 0) {
    parts.push(`REST ${formatDurationEn(block.repRestSec)}`);
  }
  if (sets > 1 && num(block?.setRestSec, 0) > 0) {
    parts.push(`SET REST ${formatDurationEn(block.setRestSec)}`);
  }
  return parts.join(' / ') || 'CONTINUOUS';
}
