import { DOW, md, painText, shadeOf } from '../journalModel';
import { monthHeadline, num } from '../journalText';
import { Blank, BodyLines, Head, Hero, Sheet, Talk, Title } from './parts';

const short = (d) => ({ missing: '沒回報', leave: '請假', logged: d.byWatch ? '只有手錶' : '教練補登' })[d.status] || '';

export default function PersonMonth({ month, name, sub, words = true, body = true, paper = false, showWrote = false, onOpenWeek = null }) {
  const markOn = (date) => month.marks.filter((m) => m.date === date);
  const late = showWrote && !paper ? month.days.filter((d) => d.wroteOn) : [];
  const hurt = month.days.filter((d) => d.pains.length);
  return (
    <Sheet paper={paper} foot="訓練量＝分鐘 × 吃力程度（Foster 2001）。顏色分界是起始值。">
      <Head kind="訓練日誌　月" name={name} range={`${month.month.slice(0, 4)} 年 ${Number(month.month.slice(5))} 月`} sub={sub} />
      <Hero {...monthHeadline(month)} />
      <section className="grid gap-[0.6em]">
        <Title sub="數字是訓練量，顏色越深練越多">每天練了什麼</Title>
        <div>
          <div className="jr-cal mb-1 text-center font-bold text-muted">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="jr-cal">
            {month.weeks.flat().map((d) => d.out ? <div key={d.date} aria-hidden="true" /> : (
              <div key={d.date} className={`jr-shade-${shadeOf(d.load)}`}>
                <p className="flex flex-wrap justify-between gap-x-1"><span className="jr-num">{Number(d.date.slice(8, 10))}</span><span className="jr-num">{d.load ?? ''}</span></p>
                {d.load !== null || d.status === 'logged' ? <p className="jr-cal-text">{d.plan?.titles[0]?.name || '自己練'}</p> : <p className="jr-cal-text">{short(d)}</p>}
                {markOn(d.date).map((m) => <p key={`${m.event}${m.mark}`} className="jr-cal-text font-bold">{m.mark}</p>)}
                {body && d.pains[0] && <><p className="jr-cal-text font-bold">{painText(d.pains[0])}</p><p className="jr-narrow text-[0.86em] font-bold" aria-hidden="true">痛</p></>}
              </div>
            ))}
          </div>
        </div>
        {body && !paper && hurt.length > 0 && <p className="jr-narrow font-bold text-alert">{hurt.map((d) => `${md(d.date)} ${painText(d.pains[0])}`).join('、')}</p>}
        {onOpenWeek && <div className="no-print flex flex-wrap items-center gap-2"><span className="text-muted">看哪一週</span>{month.weeks.map((w) => <button key={w[0].date} type="button" onClick={() => onOpenWeek(w[0].date)} className="tint-btn jr-num min-h-11 rounded-xs px-3">{md(w[0].date)}</button>)}</div>}
        {late.length > 0 && <p className="no-print font-bold text-sand">不是當天寫的：{late.map((d) => `${md(d.date)}（${md(d.wroteOn)} ${d.byCoach ? '教練代填' : '補寫'}）`).join('、')}</p>}
      </section>
      {body && month.bodyWeeks.length > 0 && <section className="grid gap-[0.6em]"><Title sub="每週平均，1 最好、5 最差">身體四題</Title><BodyLines rows={month.bodyWeeks} labelOf={(r) => md(r.weekStart)} /></section>}
      <div className="jr-two">
        <section className="grid content-start gap-[0.7em]"><h2>成績</h2>{month.marks.length ? <ul className="grid gap-[0.4em]">{month.marks.slice(paper ? -5 : 0).map((m) => <li key={`${m.date}${m.event}${m.mark}`} className="flex flex-wrap items-baseline gap-x-2"><span className="jr-num text-muted">{md(m.date)}</span><span>{m.event}</span><strong className="jr-num text-[1.2em]">{m.mark}</strong><span className="text-[0.92em] text-muted">{m.gain || m.where}</span></li>)}</ul> : <p className="text-muted">這個月沒有比賽或測驗成績</p>}</section>
        {words ? <section className="grid content-start gap-[0.7em]"><h2>留下來的話</h2><Talk days={month.talk} limit={paper ? 3 : 99} /></section> : null}
        {paper && !words && <div className="flex"><Blank title="下個月的目標" /></div>}
      </div>
      {paper && words && <Blank title="下個月的目標" />}
      {!paper && month.minutes > 0 && <p className="text-muted">一共 {num(month.minutes)} 分鐘{month.km ? `，${month.km} km` : ''}</p>}
    </Sheet>
  );
}
