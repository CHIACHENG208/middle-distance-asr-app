import { RULES, md } from '../journalModel';
import { analysisHeadline } from '../journalText';
import { Bars, Head, Hero, Sheet, SideBars, Title } from './parts';

const none = (text) => <p className="text-muted">{text}</p>;

export default function TeamAnalysis({ data, title, body = true, paper = false }) {
  const top = Math.max(0, ...data.byGroup.flatMap((g) => g.weeks.map((w) => w.load || 0)));
  const last = data.weekStarts.length - 1;
  const effort = paper ? data.effort.slice(0, 7) : data.effort;
  return (
    <Sheet paper={paper} foot="看得出哪些事一起發生，看不出原因。青少年足球員常覺得課比教練預定的累（Brink 2014，doi 10.1123/ijspp.2013-0009）。">
      <Head kind="團隊分析　最近 4 週" name={title} range={`${md(data.from)} – ${md(data.to)}`} sub={`${data.people} 人`} />
      <Hero {...analysisHeadline(data, { body })} />
      <section className="grid gap-[0.6em]">
        <Title sub={`吃力程度 0 到 10，依課的種類平均。只算一天一堂課的日子，同一種至少 ${RULES.minCount} 次`}>預定多累，實際多累</Title>
        {effort.length ? (
          <>
            <p className="flex flex-wrap gap-x-4 text-[0.92em]"><span className="inline-flex items-center gap-1.5"><span className="h-[0.9em] w-[0.9em] rounded-full border-[2.5px] border-muted" />預定</span><span className="inline-flex items-center gap-1.5"><span className="jr-bar-hi h-[1em] w-[1em] rounded-full" />選手回報</span></p>
            <ul>
              {effort.map((x) => (
                <li key={x.type} className="jr-effort border-t border-line">
                  <span className="break-words font-bold leading-snug">{x.type}</span>
                  <span className="jr-effort-line" role="img" aria-label={`預定 ${x.planned.toFixed(1)}，回報 ${x.felt.toFixed(1)}`}>
                    <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                    <span className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-mark" style={{ left: `${Math.min(x.planned, x.felt) * 10}%`, width: `${Math.abs(x.gap) * 10}%` }} />
                    <span className="absolute top-1/2 h-[1.05em] w-[1.05em] -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-muted bg-surface" style={{ left: `${x.planned * 10}%` }} />
                    <span className="jr-bar-hi absolute top-1/2 h-[1.05em] w-[1.05em] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${x.felt * 10}%` }} />
                  </span>
                  <span className="text-right"><strong className="jr-num text-[1.3em]">{x.gap >= 0 ? '+' : '−'}{Math.abs(x.gap).toFixed(1)}</strong><span className="ml-1 text-[0.86em] text-muted">{x.count} 次</span></span>
                </li>
              ))}
            </ul>
          </>
        ) : none(`同一種課還不到 ${RULES.minCount} 次，或課表沒有預定吃力程度`)}
      </section>
      <section className="grid gap-[0.8em]">
        <Title sub="一個人一週的平均訓練量，只算那週有回報的人">各組每週練多少</Title>
        {data.byGroup.length ? <div className="jr-three">{data.byGroup.map((g) => <div key={g.id} className="grid gap-[0.4em]"><p className="font-bold">{g.name}</p><Bars top={top} items={g.weeks.map((w, i) => ({ label: md(w.weekStart), value: w.load, hi: i === last }))} height={4.6} /></div>)}</div> : none('這 4 週還沒有回報')}
      </section>
      <div className="jr-three">
        {body && <section className="grid content-start gap-[0.7em]"><Title sub="4 週內填過會痛的人數">哪裡不舒服</Title>{data.hurt.length ? <SideBars items={data.hurt.slice(0, 5)} unit="人" /> : none('沒有人填')}</section>}
        <section className="grid content-start gap-[0.7em]"><Title sub="主課沒做完的次數">沒做完的原因</Title>{data.reasons.length ? <SideBars items={data.reasons.filter((r) => body || r.label !== '身體不舒服')} unit="次" /> : none('記到的主課都做完了，或還沒有人記')}</section>
        <section className="grid content-start gap-[0.7em]"><Title sub="有排課的日子填了幾成">每週回報率</Title><Bars top={100} items={data.rates.map((r, i) => ({ label: md(r.weekStart), value: r.rate, hi: i === last }))} height={4.6} format={(v) => `${v}%`} /></section>
      </div>
    </Sheet>
  );
}
