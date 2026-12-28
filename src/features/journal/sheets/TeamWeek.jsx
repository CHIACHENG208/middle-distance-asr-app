import { addDaysToDateKey } from '../../../utils/taipeiDate';
import { DOW, RULES, groupOf, md } from '../journalModel';
import { num, teamHeadline, watchText } from '../journalText';
import { Blank, Head, Heat, Hero, Sheet, Title } from './parts';

const FIRST = 14; // A4 第一頁放得下的列數，後面每頁多一點
const REST = 26;

function Compare({ usual }) {
  if (usual.pct === null) return <span className="text-[0.86em] text-muted">{usual.why}</span>;
  const w = Math.min(1, Math.abs(usual.pct) / 50) * 1.7;
  const up = usual.pct >= 0;
  return (
    <span className="relative block h-[1.7em]">
      <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
      <span className={`absolute top-[0.4em] h-[0.9em] ${usual.big ? 'jr-bar-hi' : 'jr-bar'}`} style={{ [up ? 'left' : 'right']: '50%', width: `${w}em` }} />
      <span className={`jr-num absolute text-[1.05em] ${usual.big ? 'text-alert' : ''}`} style={{ [up ? 'left' : 'right']: `calc(50% + ${w}em + 0.3em)` }}>{up ? '+' : '−'}{Math.abs(usual.pct)}%</span>
    </span>
  );
}

/** 全隊人多，PDF 一頁放不下就接下一頁 */
export function splitRows(rows) {
  const pages = [rows.slice(0, FIRST)];
  for (let i = FIRST; i < rows.length; i += REST) pages.push(rows.slice(i, i + REST));
  return pages;
}

export default function TeamWeek({ team, groups, title, name = (a) => a.name, body = true, paper = false, onOpen = null }) {
  const { watch, ...hero } = teamHeadline(team, { body, name });
  const order = new Map(groups.map((g, i) => [g.id, i]));
  const rows = [...team.rows].sort((a, b) => (order.get(groupOf(a.athlete)) ?? 99) - (order.get(groupOf(b.athlete)) ?? 99));
  const range = `${md(team.weekStart)} – ${md(addDaysToDateKey(team.weekStart, 6))}`;
  const foot = `平常＝自己前 4 週平均。差 ${RULES.bigPct}% 標出來（起始值），只提醒看一下，不能預測受傷（Impellizzeri 2020）。`;
  const shownWatch = paper ? watch.slice(0, 6) : watch;
  const table = (list) => (
    <table className="jr-team">
      <thead><tr className="text-[0.92em] text-muted"><th scope="col" className="jr-team-name pb-1" style={{ textAlign: 'left' }}>選手</th>{DOW.map((d) => <th key={d} scope="col" className="pb-1">{d}</th>)}<th scope="col" className="jr-team-sum pb-1" style={{ textAlign: 'right' }}>一週</th><th scope="col" className="jr-wide w-[20%] pb-1">和自己平常比</th></tr></thead>
      <tbody>
        {list.map((r, i) => {
          const first = i === 0 || groupOf(list[i - 1].athlete) !== groupOf(r.athlete);
          const line = first ? 'border-t-2 border-ink' : 'border-t border-line';
          return (
            <tr key={r.athlete.id}>
              <th scope="row" className={line}>
                {onOpen ? <button type="button" onClick={() => onOpen(r.athlete.id)} className="flex min-h-11 w-full flex-col justify-center text-left hover:text-track"><span className="w-full truncate font-bold">{r.athlete.name}</span><span className="w-full truncate text-[0.86em] font-normal text-muted">{r.athlete.mainEvent}</span></button>
                  : <span className="block truncate py-[0.2em]">{name(r.athlete)} <span className="text-[0.86em] font-normal text-muted">{r.athlete.mainEvent}</span></span>}
              </th>
              {r.week.days.map((d) => <td key={d.date} className={line}><Heat day={d} /></td>)}
              <td className={`${line} jr-num text-[1.2em]`} style={{ textAlign: 'right' }}>{r.week.reported ? num(r.week.load) : '－'}{r.usual.pct !== null && <span className={`jr-narrow block text-[0.72em] leading-none ${r.usual.big ? 'text-alert' : 'text-muted'}`}>{r.usual.pct >= 0 ? '+' : '−'}{Math.abs(r.usual.pct)}%</span>}</td>
              <td className={`${line} jr-wide`}><Compare usual={r.usual} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  const top = (
    <>
      <Head kind="團隊報告" name={title} range={range} sub={`${rows.length} 人`} />
      <Hero {...hero} />
      {shownWatch.length > 0 && (
        <div className="jr-look">
          {shownWatch.map((r) => {
            const inner = <><span className="block text-[1.15em] font-bold">{name(r.athlete)}</span>{watchText(r, { body }).map((x) => <span key={x} className="block">{x}</span>)}</>;
            return onOpen ? <button key={r.athlete.id} type="button" onClick={() => onOpen(r.athlete.id)} className="hover:text-track">{inner}</button> : <div key={r.athlete.id}>{inner}</div>;
          })}
        </div>
      )}
    </>
  );
  const heading = <Title sub="數字是訓練量，顏色越深練越多。粗線分組">每個人每天練多少</Title>;
  if (!paper) return <Sheet foot={foot}>{top}<section className="grid gap-[0.6em]">{heading}{table(rows)}</section></Sheet>;
  const pages = splitRows(rows);
  return pages.map((list, i) => (
    <Sheet key={i} paper foot={i === pages.length - 1 ? foot : `第 ${i + 1} 頁，共 ${pages.length} 頁`}>
      {i === 0 ? top : <Head kind="團隊報告" name={title} range={range} sub={`第 ${i + 1} 頁`} />}
      <section className="grid gap-[0.6em]">{i === 0 && heading}{table(list)}</section>
      {i === pages.length - 1 && list.length < (i ? 22 : 11) && <Blank title="下週要調的事" />}
    </Sheet>
  ));
}
