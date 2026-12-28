import { useLayoutEffect, useRef } from 'react';
import '../journal.css';
import { BODY, md, shadeOf } from '../journalModel';
import { num } from '../journalText';

/** paper：印出來用固定白底；網頁跟著現在的配色和字級 */
export function Sheet({ paper = false, foot, children }) {
  const inner = <div className="jr"><div className="jr-body">{children}</div>{foot && <p className="jr-foot jr-sub mt-4 border-t border-line pt-2">{foot}</p>}</div>;
  return paper ? <Paper>{inner}</Paper> : inner;
}

/** 一張 A4。內容比較多的那幾張把字縮小一點，不讓最後一段被切掉 */
function Paper({ children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const sheet = ref.current?.querySelector('.jr');
    if (!sheet) return undefined;
    const fit = () => {
      for (let px = 14; px >= 10; px -= 0.5) {
        sheet.style.fontSize = `${px}px`;
        if (sheet.scrollHeight <= sheet.clientHeight) break;
      }
    };
    fit();
    // 字型晚到會改變行數，到了再量一次
    let alive = true;
    document.fonts?.ready?.then(() => alive && fit());
    return () => { alive = false; };
  });
  return <div ref={ref} className="journal-paper">{children}</div>;
}

export function Head({ kind, name, range, sub }) {
  return (
    <header className="jr-head">
      <div><p className="font-bold text-track">{kind}</p><h1>{name}</h1></div>
      <div className="text-right"><p className="jr-num text-[1.5em] leading-tight">{range}</p><p className="jr-sub">{sub}</p></div>
    </header>
  );
}

export function Hero({ big, unit, title, text }) {
  return (
    <section className="hero-block jr-hero">
      <div className="shrink-0 text-center"><p className="jr-num jr-big">{big}</p><p className="mt-1 text-[0.875em]">{unit}</p></div>
      <div className="min-w-0"><h2>{title}</h2>{text && <p className="mt-1 text-muted">{text}</p>}</div>
    </section>
  );
}

export const Title = ({ children, sub }) => <div><h2>{children}</h2>{sub && <p className="jr-sub">{sub}</p>}</div>;

/** 直條。hi 那根用主色 */
export function Bars({ items, height = 5.2, top = 0, format = num }) {
  const max = Math.max(top, 1, ...items.map((x) => x.value || 0));
  return (
    <div className="flex items-end gap-[0.4em]">
      {items.map((x) => (
        <div key={x.label} className="flex min-w-0 flex-1 flex-col items-center">
          <span className="jr-num text-[1.15em] leading-tight">{x.value === null ? '－' : format(x.value)}</span>
          <span className={`w-[1.9em] max-w-full rounded-t-[4px] ${x.hi ? 'jr-bar-hi' : 'jr-bar'}`} style={{ height: `${((x.value || 0) / max) * height}em` }} />
          <span className="w-full border-t border-line pt-0.5 text-center text-[0.86em] text-muted">{x.label}</span>
        </div>
      ))}
    </div>
  );
}

/** 橫條，最多的那條用主色 */
export function SideBars({ items, unit }) {
  const max = Math.max(1, ...items.map((x) => x.count));
  return (
    <ul className="grid gap-[0.5em]">
      {items.map((x, i) => (
        <li key={x.label} className="grid grid-cols-[6em_minmax(0,1fr)_3em] items-center gap-[0.6em]">
          <span className="truncate">{x.label}</span>
          <span className={`h-[1em] rounded-r-[4px] ${i === 0 ? 'jr-bar-hi' : 'jr-bar'}`} style={{ width: `${(x.count / max) * 100}%` }} />
          <span className="jr-num text-[1.15em]">{x.count}<span className="ml-0.5 text-[0.7em] font-normal text-muted">{unit}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** 1 最好、5 最差 */
export function BodyCell({ value, label }) {
  if (!(value >= 1)) return <span className="text-muted">·</span>;
  const shade = value >= 4 ? 4 : value >= 3 ? 3 : 1;
  return <span title={label} className={`jr-num inline-flex h-[1.65em] w-[3.4em] max-w-full items-center justify-center rounded-[0.35em] text-[1.1em] jr-shade-${shade}`}>{value}</span>;
}

/** 四題的折線，一題一張。只有一個點就只畫點 */
export function BodyLines({ rows, labelOf }) {
  const X = (i) => (rows.length < 2 ? 100 : 16 + (i / (rows.length - 1)) * 160);
  const Y = (v) => 66 - ((v - 1) / 4) * 54;
  return (
    <div className="jr-four">
      {BODY.map((b) => {
        const pts = rows.map((r, i) => ({ x: X(i), v: r[b.id], label: labelOf(r) })).filter((p) => p.v !== null && p.v !== undefined);
        const last = pts[pts.length - 1];
        return (
          <figure key={b.id} className="m-0 min-w-0">
            <figcaption className="flex items-baseline justify-between font-bold">{b.label}<span className="jr-num text-[1.2em]">{last ? last.v.toFixed(1) : '－'}</span></figcaption>
            <svg role="img" aria-label={`${b.label}平均，${pts.map((p) => `${p.label} ${p.v.toFixed(1)}`).join('、') || '沒有資料'}`} viewBox="0 0 192 88" className="block w-full">
              {[1, 5].map((v) => <line key={v} x1="4" x2="188" y1={Y(v)} y2={Y(v)} style={{ stroke: 'rgb(var(--bd-line))' }} />)}
              <polyline points={pts.map((p) => `${p.x},${Y(p.v).toFixed(1)}`).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" style={{ stroke: 'rgb(var(--fg-muted))' }} />
              {last && <circle cx={last.x} cy={Y(last.v)} r="5" style={{ fill: 'rgb(var(--bg-track))' }} />}
              {pts.filter((p, i) => rows.length <= 6 || i % 2 === 0).map((p) => <text key={p.label} x={p.x} y="84" textAnchor="middle" fontSize="13" style={{ fill: 'rgb(var(--fg-muted))' }}>{p.label}</text>)}
            </svg>
          </figure>
        );
      })}
    </div>
  );
}

/** 選手的話和教練回的話 */
export function Talk({ days, limit = 99 }) {
  const shown = days.slice(-limit);
  if (!shown.length) return <p className="text-muted">沒有留話</p>;
  return (
    <ul className="grid gap-[0.7em]">
      {shown.map((d) => (
        <li key={d.date} className="flex gap-[0.8em]">
          <span className="jr-num w-[2.6em] shrink-0 pt-[0.4em] text-[1.1em] text-muted">{md(d.date)}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-[0.4em]">
            {d.note && <p className="self-start whitespace-pre-wrap break-words rounded-[0.3em_1em_1em_1em] px-[0.9em] py-[0.45em]" style={{ background: 'rgb(var(--bg-second))' }}>{d.note}</p>}
            {d.replies.map((r) => <p key={r.id} className="self-end whitespace-pre-wrap break-words rounded-[1em_0.3em_1em_1em] px-[0.9em] py-[0.45em]" style={{ background: 'rgb(var(--bg-band))' }}><strong>{r.coachName}　</strong>{r.body}</p>)}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 列印版留給教練手寫的空格 */
export const Blank = ({ title }) => <div className="min-h-[5.6em] flex-1 rounded-[1em] px-[1.1em] py-[0.8em]" style={{ background: 'rgb(var(--bg-band))' }}><p className="font-bold">{title}</p></div>;

export const Heat = ({ day }) => {
  if (day.status === 'future' || day.status === 'today') return null;
  if (day.load !== null) return <span className={`jr-heat jr-num jr-shade-${shadeOf(day.load) || 1} text-[1.1em]`}>{day.load}</span>;
  const text = { missing: '沒填', leave: '請假', logged: day.byWatch ? '手錶' : '補登', reported: '有填' }[day.status];
  return text ? <span className="jr-heat-text text-muted">{text}</span> : null;
};
