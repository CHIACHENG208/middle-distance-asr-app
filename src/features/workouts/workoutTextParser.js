const LIFT_KEYWORDS = [
  { kw: ['上搏', '上博', '高拉', 'clean'], lift: 'powerClean' },
  { kw: ['1/4蹲', '1/4 蹲', '四分之一蹲'], lift: 'quarterSquat' },
  { kw: ['深蹲', '半蹲', '全蹲', '後蹲', 'squat'], lift: 'squat' },
  { kw: ['硬舉', '六角槓', 'rdl', 'deadlift'], lift: 'deadlift' },
  { kw: ['臥推', '握推', '推舉', 'bench'], lift: 'benchPress' },
];

export function inferLiftKey(name = '') {
  const low = String(name).toLowerCase();
  return LIFT_KEYWORDS.find((item) => item.kw.some((k) => low.includes(k)))?.lift || '';
}

export function parseStrengthLines(rawText) {
  return String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const pctMatch = line.match(/[（(]\s*(\d{2,3})\s*%?\s*[）)]/);
      const pct = pctMatch ? Number(pctMatch[1]) : null;
      const withoutPct = line.replace(/[（(][^）)]*[）)]/g, ' ').trim();
      const setMatch = withoutPct.match(/(\d+)\s*組|[x×*]\s*(\d+)/i);
      const sets = setMatch ? Number(setMatch[1] || setMatch[2]) : 4;
      const unitMatch = withoutPct.match(/(\d+\s*\/\s*side|\d+\s*秒|\d+\s*下?)/i);
      const repsText = unitMatch ? unitMatch[1].replace(/\s+/g, '') : '8';
      const name = withoutPct.split(/\s+/)[0] || `動作 ${idx + 1}`;
      return {
        id: `ex-${Date.now()}-${idx}`,
        name,
        sets,
        measureMode: repsText.includes('side')
          ? 'per_side'
          : repsText.includes('秒')
            ? 'seconds'
            : 'reps',
        repsValue: parseInt(repsText, 10) || 8,
        loadMode: pct ? 'pct_1rm' : 'bodyweight',
        loadValue: pct || '',
        refLift: inferLiftKey(name),
        restSec: 120,
        pairedWithPrev: false,
        tempo: '',
        pyramidText: '',
        maleSpec: '',
        femaleSpec: '',
        cue: '',
      };
    });
}
