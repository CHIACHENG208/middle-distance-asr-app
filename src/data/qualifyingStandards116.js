export const QUALIFYING_STANDARDS_116_VERSION = '116_nyg';

export const QUALIFYING_STANDARDS_116_META = {
  version: QUALIFYING_STANDARDS_116_VERSION,
  year: '116',
  meetName: '116年全中運',
  source: '116 全中運參賽成績標準（國中組）',
  timingNote:
    '徑賽單位：秒；田賽單位：公尺。以上成績均以電動計時；如未採電動計時，200公尺（含）以下原始成績加 0.2 秒，400公尺（含）以上原始成績加 0.1 秒。',
};

export const QUALIFYING_STANDARDS_116 = {
  male: {
    '100m': { value: 11.58, display: '11.58', unit: 'sec', label: '100公尺', category: 'track' },
    '200m': { value: 23.60, display: '23.60', unit: 'sec', label: '200公尺', category: 'track' },
    '400m': { value: 53.20, display: '53.20', unit: 'sec', label: '400公尺', category: 'track' },
    '800m': { value: 127.50, display: '2:07.50', unit: 'sec', label: '800公尺', category: 'track' },
    '1500m': { value: 269.00, display: '4:29.00', unit: 'sec', label: '1500公尺', category: 'track' },
    '3000m': { value: 585.00, display: '9:45.00', unit: 'sec', label: '3000公尺', category: 'track' },
    '110mH': { value: 15.80, display: '15.80', unit: 'sec', label: '110公尺跨欄', category: 'hurdles' },
    '400mH': { value: 60.00, display: '1:00.00', unit: 'sec', label: '400公尺跨欄', category: 'hurdles' },
    '2000m障礙': { value: 410.00, display: '6:50.00', unit: 'sec', label: '2000公尺障礙', category: 'track' },
    '3000m競走': { value: 905.00, display: '15:05.00', unit: 'sec', label: '3000公尺競走', category: 'track' },
    '4x100m接力': { value: 44.60, display: '44.60', unit: 'sec', label: '4x100公尺接力', category: 'relay' },
    '4x400m接力': { value: 216.00, display: '3:36.00', unit: 'sec', label: '4x400公尺接力', category: 'relay' },
    '4x100m混合接力': { value: 48.00, display: '48.00', unit: 'sec', label: '4x100公尺混合接力', category: 'relay' },
    '4x400m混合接力': { value: 232.00, display: '3:52.00', unit: 'sec', label: '4x400公尺混合接力', category: 'relay' },
    '跳高': { value: 1.76, display: '1.76', unit: 'm', label: '跳高', category: 'jumps' },
    '跳遠': { value: 6.20, display: '6.20', unit: 'm', label: '跳遠', category: 'jumps' },
    '撐竿跳高': { value: 3.60, display: '3.60', unit: 'm', label: '撐竿跳高', category: 'jumps' },
    '鉛球': { value: 12.85, display: '12.85', unit: 'm', label: '鉛球', category: 'throws' },
    '鐵餅': { value: 38.00, display: '38.00', unit: 'm', label: '鐵餅', category: 'throws' },
    '標槍': { value: 48.00, display: '48.00', unit: 'm', label: '標槍', category: 'throws' },
    '鏈球': { value: 41.00, display: '41.00', unit: 'm', label: '鏈球', category: 'throws' },
    '全能運動': { value: 2550, display: '2550', unit: 'pts', label: '全能運動', category: 'combined' },
  },
  female: {
    '100m': { value: 13.04, display: '13.04', unit: 'sec', label: '100公尺', category: 'track' },
    '200m': { value: 27.15, display: '27.15', unit: 'sec', label: '200公尺', category: 'track' },
    '400m': { value: 62.80, display: '1:02.80', unit: 'sec', label: '400公尺', category: 'track' },
    '800m': { value: 152.00, display: '2:32.00', unit: 'sec', label: '800公尺', category: 'track' },
    '1500m': { value: 321.00, display: '5:21.00', unit: 'sec', label: '1500公尺', category: 'track' },
    '3000m': { value: 701.00, display: '11:41.00', unit: 'sec', label: '3000公尺', category: 'track' },
    '100mH': { value: 16.50, display: '16.50', unit: 'sec', label: '100公尺跨欄', category: 'hurdles' },
    '400mH': { value: 71.20, display: '1:11.20', unit: 'sec', label: '400公尺跨欄', category: 'hurdles' },
    '2000m障礙': { value: 505.00, display: '8:25.00', unit: 'sec', label: '2000公尺障礙', category: 'track' },
    '3000m競走': { value: 1010.00, display: '16:50.00', unit: 'sec', label: '3000公尺競走', category: 'track' },
    '4x100m接力': { value: 50.90, display: '50.90', unit: 'sec', label: '4x100公尺接力', category: 'relay' },
    '4x400m接力': { value: 256.00, display: '4:16.00', unit: 'sec', label: '4x400公尺接力', category: 'relay' },
    '4x100m混合接力': { value: 48.00, display: '48.00', unit: 'sec', label: '4x100公尺混合接力', category: 'relay' },
    '4x400m混合接力': { value: 232.00, display: '3:52.00', unit: 'sec', label: '4x400公尺混合接力', category: 'relay' },
    '跳高': { value: 1.50, display: '1.50', unit: 'm', label: '跳高', category: 'jumps' },
    '跳遠': { value: 5.00, display: '5.00', unit: 'm', label: '跳遠', category: 'jumps' },
    '撐竿跳高': { value: 2.60, display: '2.60', unit: 'm', label: '撐竿跳高', category: 'jumps' },
    '鉛球': { value: 11.20, display: '11.20', unit: 'm', label: '鉛球', category: 'throws' },
    '鐵餅': { value: 28.00, display: '28.00', unit: 'm', label: '鐵餅', category: 'throws' },
    '標槍': { value: 37.00, display: '37.00', unit: 'm', label: '標槍', category: 'throws' },
    '鏈球': { value: 37.00, display: '37.00', unit: 'm', label: '鏈球', category: 'throws' },
    '全能運動': { value: 2300, display: '2300', unit: 'pts', label: '全能運動', category: 'combined' },
  },
};

export function getStandardEventKeysBySex(sex = 'male') {
  const bucket = QUALIFYING_STANDARDS_116[sex === 'female' ? 'female' : 'male'] || {};
  return Object.keys(bucket);
}

export function buildDefaultQualifyingStandards116() {
  const toFlat = (table) =>
    Object.fromEntries(
      Object.entries(table)
        .filter(([, v]) => v.value !== null)
        .map(([k, v]) => [k, v.value])
    );
  return {
    meta: QUALIFYING_STANDARDS_116_META,
    male: toFlat(QUALIFYING_STANDARDS_116.male),
    female: toFlat(QUALIFYING_STANDARDS_116.female),
    detailed: QUALIFYING_STANDARDS_116,
  };
}

/**
 * 轉換為既有 seasonEngine / CompetitionResultsPage 相容的陣列格式
 */
export function buildQualifyingStandardRows116() {
  const rows = [];
  const prefix = { male: '國男', female: '國女' };
  for (const sex of ['male', 'female']) {
    for (const [event, info] of Object.entries(QUALIFYING_STANDARDS_116[sex])) {
      if (info.value === null) continue;
      rows.push({
        id: `std116-${sex === 'male' ? 'b' : 'g'}-${event}`,
        label: `${QUALIFYING_STANDARDS_116_META.meetName}${prefix[sex]}參賽標準`,
        sex,
        event,
        mark: info.display,
        value: info.value,
        unit: info.unit,
        category: info.category || 'track',
        year: QUALIFYING_STANDARDS_116_META.year,
        source: QUALIFYING_STANDARDS_116_META.source,
      });
    }
  }
  return rows;
}
