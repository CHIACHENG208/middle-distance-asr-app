import { addDaysToDateKey, getMondayDateKey } from '../../utils/taipeiDate';
import { buildMonth, buildSeason, buildTeamAnalysis, buildTeamWeek, buildWeek, compareWithUsual, groupOf, marksOf, md, monthEnd, monthOf, seasonStart, shiftMonth } from './journalModel';
import PersonMonth from './sheets/PersonMonth';
import PersonSeason from './sheets/PersonSeason';
import PersonWeek from './sheets/PersonWeek';
import TeamAnalysis from './sheets/TeamAnalysis';
import TeamWeek from './sheets/TeamWeek';

export const SPANS = [{ id: 'week', label: '週' }, { id: 'month', label: '月' }, { id: 'season', label: '賽季' }];
export const KINDS = [
  { id: 'week', label: '個人一週', person: true },
  { id: 'month', label: '個人一個月', person: true },
  { id: 'season', label: '個人賽季', person: true },
  { id: 'team', label: '團隊一週' },
  { id: 'analysis', label: '團隊分析' },
];
// 選手的話寫的時候只有教練看得到，身體狀況是健康資料，匯出時都要自己打開
export const DEFAULT_OPTIONS = { words: false, body: false, code: false };

/** 沒指定日期時看哪一天：週一早上先看剛結束的那一週 */
export const defaultAt = (today) => addDaysToDateKey(today, -1);

/** 這種報告要讀哪幾天。比較用的前 4 週也算進來 */
export function rangeOf(kind, at) {
  const week = getMondayDateKey(at);
  if (kind === 'month') return { from: getMondayDateKey(`${monthOf(at)}-01`), to: monthEnd(monthOf(at)) };
  if (kind === 'season') return { from: seasonStart(at), to: monthEnd(shiftMonth(monthOf(seasonStart(at)), 11)) };
  if (kind === 'analysis') return { from: addDaysToDateKey(week, -21), to: addDaysToDateKey(week, 6) };
  return { from: addDaysToDateKey(week, -28), to: addDaysToDateKey(week, 6) };
}

/** 往前或往後一期 */
export function shiftAt(span, at, n) {
  if (span === 'month') return `${shiftMonth(monthOf(at), n)}-01`;
  if (span === 'season') return `${shiftMonth(monthOf(seasonStart(at)), n * 12)}-01`;
  return addDaysToDateKey(getMondayDateKey(at), n * 7);
}
export function spanLabel(span, at) {
  if (span === 'month') return `${at.slice(0, 4)} 年 ${Number(at.slice(5, 7))} 月`;
  if (span === 'season') return `${seasonStart(at).slice(0, 4)} 學年`;
  const week = getMondayDateKey(at);
  return `${md(week)} – ${md(addDaysToDateKey(week, 6))}`;
}

export const subOf = (athlete, groups) => [athlete.mainEvent, groups.find((g) => g.id === groupOf(athlete))?.name].filter(Boolean).join('　');

/** 一個人的一份報告 */
export function PersonReport({ kind, ctx, athlete, at, groups, results, name = athlete.name, ...rest }) {
  const sub = subOf(athlete, groups);
  if (kind === 'month') return <PersonMonth month={buildMonth(ctx, athlete, monthOf(at), marksOf(athlete, results))} name={name} sub={sub} {...rest} />;
  if (kind === 'season') return <PersonSeason season={buildSeason(ctx, athlete, at, marksOf(athlete, results))} name={name} sub={sub} {...rest} />;
  const week = getMondayDateKey(at);
  return <PersonWeek week={buildWeek(ctx, athlete, week)} usual={compareWithUsual(ctx, athlete, week)} today={ctx.today} name={name} sub={[sub, ctx.phaseOn(athlete, week)].filter(Boolean).join('　')} {...rest} />;
}

export function TeamReport({ kind, ctx, athletes, at, groups, title, ...rest }) {
  const week = getMondayDateKey(at);
  if (kind === 'analysis') return <TeamAnalysis data={buildTeamAnalysis(ctx, athletes, week, groups)} title={title} body={rest.body} paper={rest.paper} />;
  return <TeamWeek team={buildTeamWeek(ctx, athletes, week)} groups={groups} title={title} {...rest} />;
}

/** 匯出的 Excel 每天那張表要列哪幾天 */
export function exportDates(kind, at, today) {
  const { to } = rangeOf(kind, at);
  const from = kind === 'month' ? `${monthOf(at)}-01` : kind === 'season' ? seasonStart(at) : kind === 'analysis' ? rangeOf(kind, at).from : getMondayDateKey(at);
  const end = to < today ? to : today;
  const out = [];
  for (let d = from; d <= end; d = addDaysToDateKey(d, 1)) out.push(d);
  return out;
}
