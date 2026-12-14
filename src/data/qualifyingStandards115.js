export const QUALIFYING_STANDARDS_META = {
  year: '115',
  meetName: '115年全中錦',
  source: '附表二：競賽項目與參賽標準',
  combinedRuleNote: '全能運動各單項任一項目達該單項參賽標準者，即可報名全能運動',
};

export const QUALIFYING_STANDARDS_115 = {
  male: {
    '100m':        { value: 11.70,  display: '11.70',    unit: 'sec', label: '100公尺' },
    '200m':        { value: 23.80,  display: '23.80',    unit: 'sec', label: '200公尺' },
    '400m':        { value: 54.10,  display: '54.10',    unit: 'sec', label: '400公尺' },
    '800m':        { value: 130.50, display: '02:10.50', unit: 'sec', label: '800公尺' },
    '1500m':       { value: 275.00, display: '04:35.00', unit: 'sec', label: '1500公尺' },
    '3000m':       { value: 600.00, display: '10:00.00', unit: 'sec', label: '3000公尺' },
    '110mH':       { value: 16.40,  display: '16.40',    unit: 'sec', label: '110公尺跨欄', spec: '0.914m' },
    '400mH':       { value: 62.00,  display: '01:02.00', unit: 'sec', label: '400公尺跨欄', spec: '0.838m' },
    '2000mSC':     { value: 423.00, display: '07:03.00', unit: 'sec', label: '2000公尺障礙' },
    '3000mW':      { value: null,   display: '不設標準（限時17分）', unit: 'time_limit', label: '3000公尺競走' },
    '4x100m':      { value: 45.40,  display: '45.40',    unit: 'sec', label: '4x100M 接力' },
    '4x400m':      { value: 221.00, display: '03:41.00', unit: 'sec', label: '4x400M 接力' },
    'mixed4x100m': { value: 48.80,  display: '48.80',    unit: 'sec', label: '混合 4x100M 接力' },
    'mixed4x400m': { value: 236.00, display: '03:56.00', unit: 'sec', label: '混合 4x400M 接力' },
    '跳高':        { value: 1.67,   display: '1.67',     unit: 'm',   label: '跳高' },
    '跳遠':        { value: 6.00,   display: '6.00',     unit: 'm',   label: '跳遠' },
    '撐竿跳高':    { value: 3.30,   display: '3.30',     unit: 'm',   label: '撐竿跳高' },
    '鉛球(5K)':    { value: 12.00,  display: '12.00',    unit: 'm',   label: '鉛球', spec: '5K' },
    '鉛球(2.72K)': { value: 14.00,  display: '14.00',    unit: 'm',   label: '鉛球', spec: '2.72K' },
    '鐵餅':        { value: 36.00,  display: '36.00',    unit: 'm',   label: '鐵餅', spec: '1.5K' },
    '標槍':        { value: 45.00,  display: '45.00',    unit: 'm',   label: '標槍', spec: '700g' },
    '鏈球':        { value: 37.00,  display: '37.00',    unit: 'm',   label: '鏈球', spec: '5K' },
    '全能運動':    { value: 2300,   display: '2300',     unit: 'pts', label: '全能運動' },
  },
  female: {
    '100m':        { value: 13.22,  display: '13.22',    unit: 'sec', label: '100公尺' },
    '200m':        { value: 27.00,  display: '27.00',    unit: 'sec', label: '200公尺' },
    '400m':        { value: 64.00,  display: '01:04.00', unit: 'sec', label: '400公尺' },
    '800m':        { value: 158.00, display: '02:38.00', unit: 'sec', label: '800公尺' },
    '1500m':       { value: 330.00, display: '05:30.00', unit: 'sec', label: '1500公尺' },
    '3000m':       { value: 720.00, display: '12:00.00', unit: 'sec', label: '3000公尺' },
    '100mH':       { value: 17.20,  display: '17.20',    unit: 'sec', label: '100公尺跨欄', spec: '0.762m' },
    '400mH':       { value: 73.00,  display: '01:13.00', unit: 'sec', label: '400公尺跨欄', spec: '0.762m' },
    '2000mSC':     { value: 533.00, display: '08:53.00', unit: 'sec', label: '2000公尺障礙' },
    '3000mW':      { value: null,   display: '不設標準（限時18分）', unit: 'time_limit', label: '3000公尺競走' },
    '4x100m':      { value: 52.20,  display: '52.20',    unit: 'sec', label: '4x100M 接力' },
    '4x400m':      { value: 265.00, display: '04:25.00', unit: 'sec', label: '4x400M 接力' },
    'mixed4x100m': { value: 48.80,  display: '48.80',    unit: 'sec', label: '混合 4x100M 接力' },
    'mixed4x400m': { value: 236.00, display: '03:56.00', unit: 'sec', label: '混合 4x400M 接力' },
    '跳高':        { value: 1.45,   display: '1.45',     unit: 'm',   label: '跳高' },
    '跳遠':        { value: 4.85,   display: '4.85',     unit: 'm',   label: '跳遠' },
    '撐竿跳高':    { value: 2.40,   display: '2.40',     unit: 'm',   label: '撐竿跳高' },
    '鉛球(3K)':    { value: 10.40,  display: '10.40',    unit: 'm',   label: '鉛球', spec: '3K' },
    '鉛球(2.72K)': { value: 10.60,  display: '10.60',    unit: 'm',   label: '鉛球', spec: '2.72K' },
    '鐵餅':        { value: 26.00,  display: '26.00',    unit: 'm',   label: '鐵餅', spec: '1K' },
    '標槍':        { value: 32.00,  display: '32.00',    unit: 'm',   label: '標槍', spec: '500g' },
    '鏈球':        { value: 34.00,  display: '34.00',    unit: 'm',   label: '鏈球', spec: '3K' },
    '全能運動':    { value: 2000,   display: '2000',     unit: 'pts', label: '全能運動' },
  },
};

export function buildDefaultQualifyingStandards115() {
  const toFlat = (table) =>
    Object.fromEntries(
      Object.entries(table)
        .filter(([, v]) => v.value !== null)
        .map(([k, v]) => [k, v.value])
    );
  return {
    meta: QUALIFYING_STANDARDS_META,
    male: toFlat(QUALIFYING_STANDARDS_115.male),
    female: toFlat(QUALIFYING_STANDARDS_115.female),
    detailed: QUALIFYING_STANDARDS_115,
  };
}

/**
 * 轉換為既有 seasonEngine / CompetitionResultsPage 相容的陣列格式
 */
export function buildQualifyingStandardRows115() {
  const rows = [];
  const prefix = { male: '國男', female: '國女' };
  for (const sex of ['male', 'female']) {
    for (const [event, info] of Object.entries(QUALIFYING_STANDARDS_115[sex])) {
      if (info.value === null) continue;
      rows.push({
        id: `std115-${sex === 'male' ? 'b' : 'g'}-${event}`,
        label: `${QUALIFYING_STANDARDS_META.meetName}${prefix[sex]}參賽標準${info.spec ? `（${info.spec}）` : ''}`,
        sex,
        event,
        mark: info.display,
        value: info.value,
        unit: info.unit,
        spec: info.spec || '',
        year: QUALIFYING_STANDARDS_META.year,
        source: QUALIFYING_STANDARDS_META.source,
      });
    }
  }
  return rows;
}
