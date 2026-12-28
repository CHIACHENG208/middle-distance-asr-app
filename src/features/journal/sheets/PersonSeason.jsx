import { md } from '../journalModel';
import { num, seasonHeadline } from '../journalText';
import { Bars, Blank, BodyLines, Head, Hero, Sheet, Title } from './parts';

const monthName = (m) => `${Number(m.slice(5))} 月`;

export default function PersonSeason({ season, name, sub, body = true, paper = false, onOpenMonth = null }) {
  const months = season.months;
  const marks = paper ? season.marks.slice(-10) : season.marks;
  const bodyRows = months.filter((m) => m.body.sleep !== null || m.body.fatigue !== null);
  return (
    <Sheet paper={paper} foot="從 8 月開始算一個學年（起始值）。訓練量＝分鐘 × 吃力程度（Foster 2001）。">
      <Head kind="訓練日誌　賽季" name={name} range={`${season.from.slice(0, 4)} 年 8 月起`} sub={sub} />
      <Hero {...seasonHeadline(season)} />
      <section className="grid gap-[0.6em]"><Title sub="一個月的訓練量">每個月練多少</Title><Bars items={months.map((m, i) => ({ label: monthName(m.month), value: m.trained ? m.load : null, hi: i === months.length - 1 }))} height={6.4} /></section>
      <table>
        <thead><tr className="text-muted"><th scope="col" className="w-[17%] pb-1" style={{ textAlign: 'left' }}>月份</th><th scope="col">有練</th><th scope="col" className="jr-wide">分鐘</th><th scope="col">訓練量</th><th scope="col">回報</th><th scope="col">主課做完</th></tr></thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month} className="[&>*]:border-t [&>*]:border-line [&>*]:py-[0.35em]">
              <th scope="row">{onOpenMonth ? <button type="button" onClick={() => onOpenMonth(`${m.month}-01`)} className="min-h-11 font-bold underline decoration-1 underline-offset-4">{monthName(m.month)}</button> : monthName(m.month)}</th>
              <td className="jr-num text-[1.15em]">{m.trained} 天</td><td className="jr-num jr-wide text-[1.15em]">{num(m.minutes)}</td><td className="jr-num text-[1.15em]">{num(m.load)}</td>
              <td className="jr-num text-[1.15em]">{m.due ? `${m.answered}/${m.due}` : '－'}</td><td className="jr-num text-[1.15em]">{m.mainAll ? `${m.mainDone}/${m.mainAll}` : '－'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {body && bodyRows.length > 0 && <section className="grid gap-[0.6em]"><Title sub="每個月平均，1 最好、5 最差">身體四題</Title><BodyLines rows={bodyRows.map((m) => ({ month: m.month, ...m.body }))} labelOf={(r) => monthName(r.month)} /></section>}
      <section className="grid gap-[0.6em]">
        <h2>成績</h2>
        {marks.length ? <ul className="grid gap-x-[2em] gap-y-[0.4em] [grid-template-columns:repeat(auto-fit,minmax(min(100%,19em),1fr))]">{marks.map((m) => <li key={`${m.date}${m.event}${m.mark}`} className="flex items-baseline gap-x-2"><span className="jr-num w-[2.6em] shrink-0 text-muted">{md(m.date)}</span><span className="shrink-0">{m.event}</span><strong className="jr-num text-[1.2em]">{m.mark}</strong><span className="truncate text-[0.92em] text-muted">{m.gain || m.where}</span></li>)}</ul> : <p className="text-muted">這學年還沒有比賽或測驗成績</p>}
      </section>
      {paper && <Blank title="教練的話" />}
    </Sheet>
  );
}
