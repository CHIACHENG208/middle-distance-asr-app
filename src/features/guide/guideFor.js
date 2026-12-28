/** 現在這一頁要講哪一套教學。同一頁有分頁的，每個分頁各有一套 */
import { ATHLETE_APP_STEPS } from './athleteSteps';
import { ATHLETE_STEPS, PLAN_STEPS, TODAY_STEPS } from './coachSteps';
import { MEET_STEPS, MORE_STEPS, TECH_STEPS, TEST_STEPS } from './coachStepsMore';

export const COACH_GUIDES = { ...TODAY_STEPS, ...PLAN_STEPS, ...ATHLETE_STEPS, ...TECH_STEPS, ...TEST_STEPS, ...MEET_STEPS, ...MORE_STEPS };
export const ATHLETE_GUIDES = ATHLETE_APP_STEPS;

const DONE = { weekly: '開始排課', editor: '開始新增', testing: '開始登錄', checkin: '開始填' };
const pack = (id, rows, fill = (x) => x) => ({
  id,
  done: DONE[id] || '知道了',
  steps: rows.map(([at, title, text, more = {}]) => ({ at, title: fill(title), text: fill(text), ...more, ...(more.none ? { none: fill(more.none) } : {}) })),
});
const pageOf = (pathname, side) => String(pathname || '').split(`/${side}/`)[1]?.split('/')[0] || '';

/** 分頁還讀不到時，先講第一個分頁的 */
const firstOf = (guides, page) => (page ? Object.keys(guides).find((k) => k.startsWith(`${page}:`)) : undefined);

/** who：網址上有沒有指定看哪一位選手；tab：畫面上停在哪個分頁 */
export function coachGuide({ pathname, tab = '', who = '' }) {
  const page = pageOf(pathname, 'coach');
  const ids = [page === 'monitor' && who ? `monitor:${tab || 'plan'}` : '', page === 'analytics' && who ? 'analytics:who' : '', page === 'journal' && who ? 'journal:who' : '', tab ? `${page}:${tab}` : '', page];
  const id = ids.find((x) => COACH_GUIDES[x]) || firstOf(COACH_GUIDES, page);
  return id ? pack(id, COACH_GUIDES[id]) : null;
}
export const editorGuide = () => pack('editor', COACH_GUIDES.editor);

/** t：讀畫面上現在的文字（教練可以自己改） */
export function athleteGuide({ pathname, tab = '', t }) {
  const raw = pageOf(pathname, 'athlete');
  const page = { analytics: 'records', precheck: 'checkin' }[raw] || raw;
  const id = [`${page}:${tab}`, page].find((x) => ATHLETE_GUIDES[x]) || firstOf(ATHLETE_GUIDES, page);
  return id ? pack(id, ATHLETE_GUIDES[id], (x) => x.replace(/\{\{([\w.]+)\}\}/g, (_, key) => t(key))) : null;
}
