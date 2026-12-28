import { addDaysToDateKey } from '../../../utils/taipeiDate';
import { BODY, DOW, canBackfill, md, painText, shortOf } from '../journalModel';
import { num, safeReason, weekHeadline } from '../journalText';
import { Bars, Blank, BodyCell, Head, Hero, Sheet, Talk, Title } from './parts';

const STATE = { leave: '請假', missing: '沒回報', today: '今天還沒填', rest: '休息', future: '', none: '' };
const stateText = (d) => (d.status === 'logged' ? (d.byWatch ? '只有手錶' : '教練補登') : d.plan?.stop && d.status === 'rest' ? '停練' : STATE[d.status] || '');
/** 做了什麼，一行一句 */
const doneLines = (d, body) => [
  ...d.results.filter((r) => r.completedReps !== null && r.plannedReps).map((r) => `${r.completedReps}/${r.plannedReps} ${r.unit || '趟'}${shortOf(r) && safeReason(r.incompleteReason, body) ? `，${safeReason(r.incompleteReason, body)}` : ''}`),
  d.minutes ? `${num(d.minutes)} 分` : '',
  d.km ? `${Number(d.km.toFixed(1))} km` : '',
  d.rpe !== null ? `吃力 ${Number(d.rpe.toFixed(1))}` : '',
].filter(Boolean);
const wroteText = (d) => `${md(d.wroteOn)} ${d.byCoach ? '教練代填' : '補寫'}`;

/**
 * 個人一週。
 * showWrote：教練在網頁上看得到哪天才寫的；PDF 不放。
 * onBackfill：選手端用，沒寫的日子出現「補寫」。
 */
export default function PersonWeek({ week, usual, name, sub, today, words = true, body = true, paper = false, showWrote = false, onBackfill = null }) {
  const { title, text } = weekHeadline(week, usual, { body });
  const max = Math.max(1, ...week.days.map((d) => d.load || 0));
  const talk = week.days.filter((d) => d.note || d.replies.length);
  const late = showWrote && !paper && week.days.some((d) => d.wroteOn);
  const canWrite = (d) => Boolean(onBackfill) && canBackfill(d, today);
  const writable = week.days.some(canWrite);
  const bars = [...usual.before.map((w) => ({ label: md(w.weekStart), value: w.reported ? w.load : null })), { label: '這週', value: week.reported ? week.load : null, hi: true }];
  const fillBtn = (d) => <button type="button" onClick={() => onBackfill(d.date)} aria-label={`補寫 ${md(d.date)}`} className="tint-btn min-h-11 rounded-xs px-3 text-sm font-bold text-ink">補寫</button>;

  return (
    <Sheet paper={paper} foot={`訓練量＝分鐘 × 吃力程度（Foster 2001）。和平常比只是提醒看一下，不能預測受傷。`}>
      <Head kind="訓練日誌" name={name} range={`${md(week.weekStart)} – ${md(addDaysToDateKey(week.weekStart, 6))}`} sub={sub} />
      <Hero big={num(week.load)} unit="這週訓練量" title={title} text={text} />

      <section className="grid gap-[0.6em]">
        <Title sub={`深色是高強度課${body ? '。身體四題 1 最好、5 最差' : ''}`}>這一週怎麼練{body ? '、身體怎麼樣' : ''}</Title>
        <table className="jr-week-table">
          <thead><tr><th className="w-[8%]"><span className="sr-only">項目</span></th>{week.days.map((d, i) => <th key={d.date} scope="col">{DOW[i]} <span className="jr-num font-normal text-muted">{md(d.date)}</span></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row" className="pb-1 align-bottom text-[0.92em]">訓練量</th>
              {week.days.map((d) => (
                <td key={d.date} className="border-b-2 border-ink px-0.5 align-bottom">
                  {d.load !== null ? <span className="flex flex-col items-center pt-1"><span className="jr-num text-[1.3em] leading-tight">{num(d.load)}</span><span className={`w-[2.6em] rounded-t-[4px] ${d.plan?.hard ? 'jr-bar-hi' : 'jr-bar'}`} style={{ height: `${(d.load / max) * 6.4}em` }} /></span>
                    : <span className="block pb-1 text-[0.88em] text-muted">{stateText(d)}</span>}
                </td>
              ))}
            </tr>
            <tr><th scope="row" className="pt-2 align-top text-[0.92em]">課表</th>
              {week.days.map((d) => <td key={d.date} className="break-words px-1 pt-2 align-top text-[0.92em] font-bold leading-snug">{d.plan?.titles.map((t, i) => <span key={i} className="block">{t.when && <span className="font-normal text-muted">{t.when} </span>}<span className="line-clamp-3">{t.name}</span></span>)}</td>)}
            </tr>
            <tr><th scope="row" className="py-2 align-top text-[0.92em]">實際</th>
              {week.days.map((d) => <td key={d.date} className="break-words px-1 py-2 align-top text-[0.92em] leading-snug text-muted">{doneLines(d, body).map((x) => <span key={x} className="block">{x}</span>)}</td>)}
            </tr>
            {late && <tr className="no-print"><th scope="row" className="pb-2 align-top text-[0.92em]">哪天寫</th>{week.days.map((d) => <td key={d.date} className="px-0.5 pb-2 align-top text-[0.88em] font-bold text-sand">{d.wroteOn && wroteText(d)}</td>)}</tr>}
            {writable && <tr className="no-print"><th scope="row"><span className="sr-only">補寫</span></th>{week.days.map((d) => <td key={d.date} className="pb-2">{canWrite(d) && fillBtn(d)}</td>)}</tr>}
            {body && week.days.some((d) => d.pains.length) && <tr><th scope="row" className="pb-2 align-top text-[0.92em]">痛</th>{week.days.map((d) => <td key={d.date} className="px-0.5 pb-2 align-top text-[0.92em] font-bold leading-snug text-alert">{d.pains.map((p) => <span key={p.id} className="block">{painText(p)}</span>)}</td>)}</tr>}
            {body && BODY.map((b) => <tr key={b.id}><th scope="row" className="py-[0.15em] text-[0.92em]">{b.label}</th>{week.days.map((d) => <td key={d.date} className="py-[0.15em]"><BodyCell value={d.body?.[b.id]} label={`${b.label} ${d.body?.[b.id]}`} /></td>)}</tr>)}
          </tbody>
        </table>

        {!paper && (
          <ul className="jr-week-list">
            {week.days.map((d, i) => (
              <li key={d.date} className="jr-day">
                <span className="font-bold">{DOW[i]}<span className="jr-num block font-normal text-muted">{md(d.date)}</span></span>
                <div className="min-w-0">
                  <p className="break-words font-bold">{d.plan?.titles.map((t) => `${t.when} ${t.name}`.trim()).join('；') || (d.sessions ? '自己練' : stateText(d))}</p>
                  <p className="text-[0.94em] text-muted">{doneLines(d, body).map((x, n, all) => <span key={x} className="inline-block">{x}{n < all.length - 1 ? '，' : ''}</span>)}{!doneLines(d, body).length && d.plan?.has ? stateText(d) : ''}</p>
                  {body && d.pains.map((p) => <p key={p.id} className="text-[0.94em] font-bold text-alert">{painText(p)}</p>)}
                  {body && d.body && <p className="mt-0.5 text-[0.94em]">{BODY.map((b) => <span key={b.id} className="mr-[0.6em] inline-block">{b.label} {d.body[b.id] ?? '－'}</span>)}</p>}
                  {showWrote && d.wroteOn && <p className="no-print text-[0.94em] font-bold text-sand">{wroteText(d)}</p>}
                </div>
                <div className="text-right">{canWrite(d) ? fillBtn(d) : d.load !== null && <span className={`jr-num inline-flex min-w-[3.2em] justify-center rounded-[0.4em] px-1.5 py-0.5 text-[1.2em] ${d.plan?.hard ? 'jr-shade-4' : 'jr-shade-1'}`}>{num(d.load)}</span>}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="jr-two">
        {words && <section className="grid content-start gap-[0.7em]"><h2>說過的話</h2><Talk days={talk} limit={paper ? 4 : 99} /></section>}
        <section className="grid content-start gap-[1.2em]">
          <div className="grid gap-[0.6em]"><Title sub="每週訓練量">和自己前 4 週比</Title><Bars items={bars} /></div>
          {usual.why && <p className="text-muted">{usual.why}</p>}
        </section>
        {paper && !words && <div className="flex"><Blank title="教練的話" /></div>}
      </div>
      {paper && words && <Blank title="教練的話" />}
    </Sheet>
  );
}
