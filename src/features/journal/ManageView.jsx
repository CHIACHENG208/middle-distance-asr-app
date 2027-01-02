import { useMemo, useState } from 'react';
import HomeCard from '../coach-home/HomeCard';
import { useApp } from '../../contexts/AppContext';
import { addDaysToDateKey, getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';
import ExportOptions from './ExportOptions';
import { RULES, buildDay, buildWeek, groupOf, lateReports, md, monthEnd, monthOf, seasonMonths, seasonStart, shiftMonth, sumDays } from './journalModel';
import { num } from './journalText';
import { KINDS } from './reportKinds';
import { useJournalData } from './useJournalData';
import { Loading, mainBtn } from './journalBits';
import './journal.css';

const WEEKS = 6; // 起始值
const MONTHS = 4; // 起始值

/** 表格的欄位：每一欄是一段日子 */
function columnsOf(span, at, today) {
  if (span === 'month') return Array.from({ length: MONTHS }, (_, i) => shiftMonth(monthOf(at), i - MONTHS + 1)).map((m) => ({ id: m, label: `${Number(m.slice(5))} 月`, from: `${m}-01`, to: monthEnd(m), at: `${m}-01` }));
  if (span === 'season') return seasonMonths(at, today).map((m) => ({ id: m, label: `${Number(m.slice(5))} 月`, from: `${m}-01`, to: monthEnd(m), at: `${m}-01` }));
  return Array.from({ length: WEEKS }, (_, i) => addDaysToDateKey(getMondayDateKey(at), (i - WEEKS + 1) * 7)).map((w) => ({ id: w, label: md(w), from: w, to: addDaysToDateKey(w, 6), at: w }));
}

const toneOf = (s, span) => {
  if (!s.due) return 0;
  if (span === 'week') return s.missing >= RULES.missDays ? 4 : s.missing ? 2 : 1;
  const rate = s.answered / s.due;
  return rate < 0.6 ? 4 : rate < 0.8 ? 2 : 1; // 起始值
};

export default function ManageView({ people, span, at, title, options, onOptions, onOpen, onExport }) {
  const { trainingGroups } = useApp();
  const today = todayTaipei();
  const columns = useMemo(() => columnsOf(span, at, today), [span, at, today]);
  const data = useJournalData({ from: columns[0]?.from || seasonStart(at), to: columns[columns.length - 1]?.to || today, remember: true });
  const [picked, setPicked] = useState(() => new Set());
  const [kind, setKind] = useState(span);
  const [file, setFile] = useState('pdf');
  const [allLate, setAllLate] = useState(false);

  // 資料還沒到時畫面只有「讀取中」，先不算
  const rows = useMemo(() => (data.ready ? people : []).map((athlete) => ({
    athlete,
    cells: columns.map((c) => {
      if (span === 'week') return buildWeek(data.ctx, athlete, c.from);
      const days = [];
      for (let d = c.from; d <= c.to && d <= today; d = addDaysToDateKey(d, 1)) days.push(buildDay(data.ctx, athlete, d));
      return sumDays(days);
    }),
  })), [people, columns, data.ctx, data.ready, span, today]);
  const late = useMemo(() => lateReports(data.checkins, people), [data.checkins, people]);

  if (!data.ready) return <Loading data={data} />;
  if (!people.length) return <p className="field-sheet p-10 text-center text-base text-muted">這一組還沒有選手</p>;

  const lastCol = columns.length - 1;
  const behind = rows.filter((r) => (span === 'week' ? r.cells[lastCol].missing >= RULES.missDays : toneOf(r.cells[lastCol], span) === 4));
  const due = rows.reduce((n, r) => n + r.cells[lastCol].due, 0);
  const answered = rows.reduce((n, r) => n + r.cells[lastCol].answered, 0);
  const own = people.filter((a) => picked.has(a.id));
  const all = own.length === people.length;
  const toggle = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const person = KINDS.find((k) => k.id === kind).person;
  const cellText = (s) => (!s.due ? (s.reported ? `${s.reported} 天` : '－') : span === 'week' ? `${s.answered}/${s.due}` : `${Math.round((s.answered / s.due) * 100)}%`);
  const period = span === 'week' ? '這週' : '這個月';
  const choice = (on) => `min-h-11 rounded-xs px-3 text-sm font-bold tint-btn text-ink ${on ? 'ring-2 ring-inset ring-ink' : ''}`;

  return (
    <div className="home-wrap">
      <div className="journal-manage">
        <section className="field-sheet overflow-hidden" data-guide="journaltable">
          <div className="card-band flex min-h-[3rem] flex-wrap items-center justify-between gap-x-3 py-0.5 pl-4 pr-2">
            <h2 className="text-base font-black text-ink">{span === 'week' ? '每週填了幾天' : '每個月回報率'}<span className="ml-2 text-sm font-normal text-muted">點一格看那段日誌</span></h2>
            <button type="button" onClick={() => setPicked(all ? new Set() : new Set(people.map((a) => a.id)))} className="min-h-11 px-2 text-sm font-bold text-ink underline decoration-1 underline-offset-4">{all ? '全不選' : '全選'}</button>
          </div>
          <div className="jr px-2 pb-2 sm:px-3">
            <table className="journal-grid">
              <thead><tr><th className="w-11"><span className="sr-only">選</span></th><th scope="col" className="w-[30%]" style={{ textAlign: 'left' }}>選手</th>{columns.map((c, i) => <th key={c.id} scope="col" className={`jr-num whitespace-nowrap py-2 ${i < columns.length - 4 ? 'journal-old' : ''}`}>{c.label}</th>)}</tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const line = i && groupOf(rows[i - 1].athlete) !== groupOf(r.athlete) ? 'border-t-2 border-ink' : 'border-t border-line';
                  return (
                    <tr key={r.athlete.id}>
                      <td className={line}><label className="flex h-11 w-11 cursor-pointer items-center justify-center"><input type="checkbox" aria-label={`選 ${r.athlete.name}`} checked={picked.has(r.athlete.id)} onChange={() => toggle(r.athlete.id)} className="h-5 w-5 accent-track" /></label></td>
                      <th scope="row" className={line}><button type="button" onClick={() => onOpen(r.athlete.id, columns[lastCol].at)} className="flex min-h-11 w-full flex-col justify-center text-left hover:text-track"><span className="w-full truncate font-bold">{r.athlete.name}</span><span className="w-full truncate text-[0.86em] font-normal text-muted">{r.athlete.mainEvent}</span></button></th>
                      {r.cells.map((s, j) => <td key={columns[j].id} className={`${line} p-0.5 ${j < columns.length - 4 ? 'journal-old' : ''}`}><button type="button" aria-label={`${r.athlete.name} ${columns[j].label} ${cellText(s)}`} onClick={() => onOpen(r.athlete.id, columns[j].at, span === 'week' ? 'week' : 'month')} className={`jr-num flex h-11 w-full items-center justify-center rounded-[0.4em] text-[1.1em] hover:outline hover:outline-2 hover:outline-ink jr-shade-${toneOf(s, span)}`}>{cellText(s)}</button></td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="journal-side">
          <section className="hero-block flex items-center gap-4 p-4 sm:p-5">
            {due > 0 && <p className="font-scoreboard text-[3.25rem] font-black leading-none text-track">{behind.length}</p>}
            <div className="min-w-0"><h2 className="text-lg font-black">{!due ? `${period}還沒有要回報的課` : behind.length ? (span === 'week' ? `人${period}缺 ${RULES.missDays} 天以上` : `人${period}回報不到六成`) : span === 'week' ? '這週沒有人缺 2 天以上'.replace('2', RULES.missDays) : '沒有人回報低於六成'}</h2><p className="text-sm text-muted">{behind.length ? behind.slice(0, 6).map((r) => r.athlete.name).join('、') + (behind.length > 6 ? `，還有 ${behind.length - 6} 人` : '') : ''}{due ? `${behind.length ? '。' : ''}${title}回報 ${num(answered)}/${num(due)}` : ''}</p></div>
          </section>

          <HomeCard title="補寫的回報" count={late.length ? `${late.length} 筆` : ''} guide="journallate">
            {late.length ? (
              <ul className="divide-y divide-line px-4">
                {(allLate ? late : late.slice(0, 5)).map((x) => (
                  <li key={`${x.athlete.id}${x.date}`}><button type="button" onClick={() => onOpen(x.athlete.id, x.date, 'week')} className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 py-1.5 text-left hover:text-track"><span className="font-bold text-ink">{x.athlete.name}　{md(x.date)} 的</span><span className="text-sm text-muted">{md(x.wroteOn)} {x.byCoach ? '教練代填' : '才寫'}</span></button></li>
                ))}
                {late.length > 5 && <li><button type="button" onClick={() => setAllLate((v) => !v)} className="min-h-11 w-full text-sm font-bold text-ink underline decoration-1 underline-offset-4">{allLate ? '收起來' : `看全部 ${late.length} 筆`}</button></li>}
              </ul>
            ) : <p className="px-4 py-3 text-base text-muted">這段時間都是當天寫的</p>}
          </HomeCard>

          <HomeCard title="匯出" count={person ? `已選 ${own.length} 人` : title} guide="journalout">
            <div className="grid gap-4 p-4">
              <div className="pick-bar flex flex-wrap gap-2" role="group" aria-label="哪一種">{KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className={choice(kind === k.id)}>{k.label}</button>)}</div>
              <div className="pick-bar flex gap-2" role="group" aria-label="檔案">{[['pdf', 'PDF'], ['xlsx', 'Excel']].map(([id, label]) => <button key={id} type="button" aria-pressed={file === id} onClick={() => setFile(id)} className={`${choice(file === id)} flex-1`}>{label}</button>)}</div>
              <ExportOptions value={options} onChange={onOptions} />
              <button type="button" disabled={person && !own.length} onClick={() => onExport({ kind, file, at, athletes: person ? own : people, title })} className={`${mainBtn} h-12 w-full text-base`}>{person ? (own.length ? `看 ${own.length} 人的預覽` : '先勾選手') : '看預覽'}</button>
            </div>
          </HomeCard>
        </div>
      </div>
    </div>
  );
}
