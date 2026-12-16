/**
 * 把一句話的跑步課表轉成分段。例：
 *   「3×(300m+200m) 休 60 秒，組休 5 分」「200-300-400-300-200」「5×1000m 休90秒」
 *   「(200m 快 + 100m 浮動 + 200m 衝) × 4 組」「4×300m @95% 休 5 分」
 * 看不懂的部分不猜：回傳 ok:false。
 */
const clean = (text) =>
  String(text || '')
    .replace(/["”″]/g, '秒').replace(/['’′]/g, '分')
    .normalize('NFKC') // 全形數字、字母、括號與符號轉半形
    .replace(/[[【]/g, '(').replace(/[\]】]/g, ')')
    .replace(/[xX*✕✖]/g, '×')
    .replace(/公里|km/gi, 'k').replace(/公尺|米/g, 'm')
    .replace(/分鐘|min/gi, '分').replace(/sec|秒鐘/gi, '秒').replace(/(\d)\s*s\b/g, '$1秒')
    .replace(/\s+/g, ' ').trim();

const seconds = (value, unit, extra) => Math.round(Number(value) * (unit === '分' ? 60 : 1) + Number(extra || 0));
const REST = '(\\d+(?:\\.\\d+)?)\\s*(分|秒)(?:\\s*(\\d+)\\s*秒)?';

function takeRest(text, label) {
  const re = new RegExp(`(?:${label})\\s*(?:息)?\\s*[:：]?\\s*${REST}`);
  const hit = re.exec(text);
  return hit ? { sec: seconds(hit[1], hit[2], hit[3]), rest: text.replace(hit[0], ' ') } : { sec: null, rest: text };
}

function parseStep(raw) {
  let s = raw.trim();
  if (!s) return null;
  const own = takeRest(s, '休');
  s = own.rest;
  const pct = /@?\s*(\d{2,3})(?:\s*[-–~]\s*(\d{2,3}))?\s*%/.exec(s);
  if (pct) s = s.replace(pct[0], ' ');
  const kind = /浮|慢跑|float|jog/i.test(s) ? 'float' : /漸速|stride/i.test(s) ? 'strides' : 'fast';
  s = s.replace(/浮動|浮|慢跑|漸速跑?|快跑?|衝刺?|全力|輕鬆跑?|float|jog|strides?|@/gi, ' ').trim();
  const hit = /^(?:(\d{1,2})\s*趟?\s*×\s*)?(\d+(?:\.\d+)?)\s*(m|k|分|秒)?(?:\s*×\s*(\d{1,2})\s*趟?)?$/i.exec(s);
  if (!hit) return null;
  const value = Number(hit[2]);
  const unit = hit[3] ? hit[3].toLowerCase() : 'm';
  const time = unit === '分' || unit === '秒';
  const distanceM = unit === 'k' ? value * 1000 : value;
  if (!time && (distanceM < 10 || distanceM > 42195)) return null;
  return {
    unit: time ? 'time' : 'dist',
    ...(time ? { durationSec: seconds(value, unit) } : { distanceM: Math.round(distanceM) }),
    reps: Number(hit[1] || hit[4] || 1),
    kind,
    ...(own.sec !== null ? { restSec: own.sec } : {}),
    ...(pct ? { lowPct: Number(pct[1]), highPct: Number(pct[2] || pct[1]) } : {}),
  };
}

export function parseRunText(input) {
  let text = clean(input);
  if (!text) return { ok: false };
  const set = takeRest(text, '組間休|組休|組間');
  text = set.rest;

  let sets = 1;
  let inner = text;
  let outer = '';
  const group = /\(([^()]*)\)/.exec(text);
  if (group) {
    inner = group[1];
    outer = text.replace(group[0], ' # ');
    const count = /(\d{1,2})\s*組?\s*×\s*#|#\s*×\s*(\d{1,2})\s*組?|(\d{1,2})\s*組\s*#/.exec(outer);
    if (!count) return { ok: false };
    sets = Number(count[1] || count[2] || count[3]);
    outer = outer.replace(count[0], ' ');
  } else {
    const nested = /^(\d{1,2})\s*(?:組\s*×?|×)\s*(?=\d{1,2}\s*×\s*\d)/.exec(inner);
    if (nested) {
      sets = Number(nested[1]);
      inner = inner.slice(nested[0].length);
    }
  }
  // 沒有括號時，句中的「休」對每一趟都有效
  const shared = takeRest(group ? outer : inner, '趟間休|趟休|段休|休');
  const leftover = group ? shared.rest : '';
  if (!group) inner = shared.rest;
  if (leftover.replace(/[,，、;；。.\s]/g, '')) return { ok: false };

  inner = inner.replace(/[,，;；。]+\s*$/g, '').replace(/^\s*[,，]/g, '');
  const guarded = inner.replace(/(\d{2,3})\s*[-–~]\s*(\d{2,3})\s*%/g, '$1~$2%'); // 百分比區間的「-」不是分段
  const pieces = guarded.split(/[+,，、;；→]|[-–](?=\s*\d)/).map((x) => x.trim()).filter(Boolean);
  const steps = pieces.map(parseStep);
  if (!steps.length || steps.some((s) => s === null)) return { ok: false };
  const withRest = steps.map((s, i) => ({ ...s, restSec: s.restSec ?? (s.kind === 'float' || (steps.length > 1 && steps[i + 1]?.kind === 'float') ? 0 : shared.sec) }));
  return { ok: true, sets, setRestSec: set.sec, steps: withRest, restGiven: shared.sec !== null || steps.some((s) => s.restSec !== undefined) };
}
