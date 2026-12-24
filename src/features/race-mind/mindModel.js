/** 上場前的準備：要做到的動作、對自己說的話、固定順序、做到過的事。純函式，資料只留在選手自己的手機 */
import { parseAthleticMark, isWindAffectedEvent, normalizeEventKey } from '../../engine/seasonEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import { gainText } from '../athlete-progress/progressModel';
import { bestMarks, resultRows } from '../athlete-records/recordsModel';

export const EMPTY_MIND = { focus: '', cue: '', steps: [], plans: [], wins: [] };
export const MAX_STEPS = 5;
export const MAX_PLANS = 2;
/** 比賽常遇到的狀況，選一個再改成自己的做法 */
const PLAN_CHOICES = {
  highJump: [
    { when: '第一次沒跳過', then: '走回去，想一次助跑節奏再跳' },
    { when: '助跑跑到一半步子亂了', then: '停下來，走回去重新開始' },
    { when: '等很久才輪到', then: '穿著外套，快輪到再動一次' },
  ],
  jumps: [
    { when: '第一跳踩線犯規', then: '起跑點往後移，助跑照平常跑' },
    { when: '助跑跑到一半步子亂了', then: '停下來，走回去重新開始' },
    { when: '風忽然變大', then: '等風小一點再起跑' },
  ],
  sprint: [
    { when: '有人偷跑要重來', then: '走回去吐一口氣，想前 30m' },
    { when: '起跑比別人慢', then: '繼續推地，跑自己的' },
    { when: '比賽往後延', then: '穿回外套，上場前再動一次' },
  ],
  distance: [
    { when: '被夾在人群裡', then: '先不急，等直道再出去' },
    { when: '第一圈跑太快', then: '放鬆肩膀，回到自己的速度' },
    { when: '比賽往後延', then: '穿回外套，上場前再動一次' },
  ],
};
export const planChoicesFor = (groupId, mainEvent = '') => (/跳高/.test(mainEvent) ? PLAN_CHOICES.highJump : PLAN_CHOICES[groupId] || PLAN_CHOICES.distance);
export const SAY_CUE = '說那句話';
export const STEP_CHOICES = ['慢慢吐氣', '想一次動作', '抖手抖腳', '看一眼跑道', SAY_CUE];
export const FEELS = [{ id: 'tight', label: '很緊張' }, { id: 'ok', label: '剛剛好' }, { id: 'flat', label: '沒什麼勁' }];

/** 吸 4 秒、吐 6 秒，一分鐘 6 次 */
export const BREATH = { inSec: 4, outSec: 6, rounds: 6 };
export const BREATH_TOTAL = (BREATH.inSec + BREATH.outSec) * BREATH.rounds;
export function breathAt(sec) {
  if (sec >= BREATH_TOTAL) return { done: true, phase: 'out', left: 0, round: BREATH.rounds };
  const cycle = BREATH.inSec + BREATH.outSec;
  const at = sec % cycle;
  const inhale = at < BREATH.inSec;
  return { done: false, phase: inhale ? 'in' : 'out', left: Math.ceil(inhale ? BREATH.inSec - at : cycle - at), round: Math.floor(sec / cycle) + 1 };
}

const text = (v, n) => String(v || '').slice(0, n);
/** 存的東西壞掉或是舊格式，也不能讓比賽頁打不開 */
export function normalizeMind(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const list = (v) => (Array.isArray(v) ? v : []);
  return {
    focus: text(src.focus, 30),
    cue: text(src.cue, 40),
    steps: list(src.steps).filter((x) => typeof x === 'string' && x).slice(0, MAX_STEPS),
    plans: list(src.plans).map((p) => ({ when: text(p?.when, 24), then: text(p?.then, 30) })).slice(0, MAX_PLANS),
    wins: list(src.wins).filter((w) => w?.id && w.text && w.date),
  };
}

export const toggleStep = (steps, step) => (steps.includes(step) ? steps.filter((x) => x !== step) : steps.length >= MAX_STEPS ? steps : [...steps, step]);

/** 兩格都寫了才算一條 */
export const readyPlans = (mind) => (mind.plans || []).filter((p) => p.when.trim() && p.then.trim());

export function addWin(mind, value, date) {
  const t = String(value || '').trim().slice(0, 40);
  if (!t) return mind;
  return { ...mind, wins: [{ id: `w${Date.now()}${mind.wins.length}`, date, text: t }, ...mind.wins].slice(0, 100) };
}

const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 系統裡查得到的事實：最佳成績、最近四週練了幾天。沒有紀錄就不寫 */
export function provenFacts(athlete, results = [], today) {
  const out = [];
  const best = bestMarks(athlete, results)[0];
  if (best) out.push({ id: 'best', text: `${best.event} ${best.mark}`, date: best.date ? String(best.date).slice(0, 10) : '' });
  const from = addDaysToDateKey(today, -27);
  const days = new Set((athlete?.trainingLog || []).map((l) => (Number(l?.durationMin) > 0 || Number(l?.distanceKm) > 0 ? String(l.date || '').slice(0, 10) : '')).filter((d) => d >= from && d <= today)).size;
  if (days >= 4) out.push({ id: 'days', text: `最近四週練了 ${days} 天`, date: '' });
  return out;
}

export const winDate = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || '') ? md(d) : '');

/** 這次和自己以前比。只有變好才說，超風不算；第一次比就說是第一筆 */
export function progressText({ athlete, results = [], event, mark, wind = '' }) {
  const key = normalizeEventKey(event) || event;
  const val = parseAthleticMark(mark, key);
  const w = Number(wind);
  if (!val || (isWindAffectedEvent(key) && String(wind).trim() && w > 2)) return '';
  const best = bestMarks(athlete, results).find((b) => b.event === key);
  if (!best) return `${key} 的第一筆正式成績`;
  const pb = gainText(key, val, best.val);
  if (pb) return `個人最佳，比之前${pb}`;
  const last = resultRows(results).find((r) => r.event === key && !r.overWind);
  const step = gainText(key, val, last ? parseAthleticMark(last.mark, key) : null);
  return step ? `比上一場${step}` : '';
}

/** 教練寫給一組選手的賽前幾句話，和當天提醒放在同一個設定裡 */
export const aheadKey = (groupId = 'distance') => `ahead:${groupId}`;
export const aheadNoteOf = (config, groupId) => {
  const v = config?.race_day_cues?.[aheadKey(groupId)];
  return typeof v === 'string' ? v : '';
};
