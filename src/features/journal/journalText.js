// 日誌最上面那句話：這段時間最該先看的一件事。照順序找，不湊話。
// words／body 是匯出時的開關：關掉身體狀況，標題就不能寫到哪裡痛。
import { DOW, RULES, dowIndex, md, painText, reasonText, shortOf } from './journalModel';

export const num = (n) => Math.round(n).toLocaleString('en-US');
const dow = (d) => `週${DOW[dowIndex(d)]}`;
const signed = (pct) => (pct >= 0 ? `多 ${pct}%` : `少 ${Math.abs(pct)}%`);
const join = (list) => list.filter(Boolean).join('。') + (list.some(Boolean) ? '。' : '');
/** 身體不舒服也算身體狀況，關掉時不寫這個原因 */
export const safeReason = (id, body) => (id === 'pain' && !body ? '' : reasonText(id));

function reportLine(x) {
  if (!x.due) return x.reported ? `回報 ${x.reported} 天` : '';
  const which = x.missingDays.length && x.missingDays.length <= 3 ? `，${x.missingDays.map(dow).join('、')}沒回報` : x.missing ? `，${x.missing} 天沒回報` : '，每天都有回報';
  return `有課 ${x.due} 天，回報 ${x.answered} 天${which}`;
}

export function weekHeadline(week, usual, { body = true } = {}) {
  const pains = body ? week.days.flatMap((d) => d.pains.map((p) => ({ ...p, date: d.date }))).sort((a, b) => b.nrs - a.nrs) : [];
  const short = week.days.flatMap((d) => d.results.filter(shortOf).map((r) => ({ ...r, date: d.date })))[0];
  const shortLine = short ? `${dow(short.date)}主課做了 ${short.completedReps}/${short.plannedReps} ${short.unit || '趟'}${safeReason(short.incompleteReason, body) ? `，${safeReason(short.incompleteReason, body)}` : ''}` : '';
  const loadLine = usual.pct === null ? '' : Math.abs(usual.pct) < 5 ? `訓練量和自己前 ${usual.weeks} 週平均差不多` : `訓練量比自己前 ${usual.weeks} 週平均${signed(usual.pct)}`;
  const report = reportLine(week);
  const title = pains.length ? `${dow(pains[0].date)}${painText(pains[0])}`
    : shortLine || (usual.big ? loadLine
      : !week.reported ? (week.closed ? '這週沒有回報' : '這週還沒有回報')
        : week.mainAll && week.mainAll === week.mainDone ? '有記的主課都做完了'
          : week.missing ? `這週回報 ${week.answered} 天，還缺 ${week.missing} 天` : `這週回報 ${week.reported} 天`);
  return { title, text: join([title === shortLine ? '' : shortLine, title === loadLine ? '' : loadLine, report]) };
}

export function monthHeadline(m) {
  const mark = [...m.marks].reverse().find((x) => x.gain) || m.marks[m.marks.length - 1];
  const report = m.due ? `有課 ${m.due} 天，回報 ${m.answered} 天` : m.reported ? `回報 ${m.reported} 天` : '';
  if (mark) {
    return {
      big: mark.mark, unit: `${mark.event}，${md(mark.date)}`,
      title: mark.gain ? `${mark.event} 比 ${md(mark.prevDate)} ${mark.gain}` : `${md(mark.date)} ${mark.event} ${mark.mark}`,
      text: join([mark.gain ? `${md(mark.prevDate)} 是 ${mark.prevMark}` : '', report, m.load ? `訓練量 ${num(m.load)}` : '']),
    };
  }
  return {
    big: num(m.load), unit: '這個月訓練量',
    title: !m.reported ? '這個月沒有回報' : m.mainAll && m.mainAll === m.mainDone ? '有記的主課都做完了' : m.missing ? `這個月有 ${m.missing} 天沒回報` : `這個月練了 ${m.trained} 天`,
    text: join([report, m.minutes ? `一共 ${num(m.minutes)} 分鐘` : '']),
  };
}

export function seasonHeadline(s) {
  const best = [...s.marks].reverse().find((x) => x.gain);
  return {
    big: s.trained, unit: '天有練',
    title: best ? `${best.event} 比 ${md(best.prevDate)} ${best.gain}` : s.trained ? `這學年練了 ${num(s.minutes)} 分鐘` : '這學年還沒有紀錄',
    text: join([best ? `${md(best.date)} 的成績是 ${best.mark}` : '', s.due ? `有課 ${s.due} 天，回報 ${s.answered} 天` : '', s.mainAll ? `主課記了 ${s.mainAll} 次，做完 ${s.mainDone} 次` : '']),
  };
}

export function watchText(r, { body = true } = {}) {
  const parts = [];
  if (body && r.why.includes('pain')) parts.push(`${dow(r.pain.date)}${painText(r.pain)}`);
  if (r.why.includes('load')) parts.push(`訓練量比平常${signed(r.usual.pct)}`);
  if (r.why.includes('missing')) parts.push(`${r.week.missingDays.map(dow).join('、')}沒回報`);
  return parts;
}

export function teamHeadline(team, { body = true, name = (a) => a.name } = {}) {
  const watch = team.watch.filter((r) => watchText(r, { body }).length);
  const rate = team.rate === null ? '這週沒有排課，算不出回報率' : `有課的 ${team.due} 人次，回報 ${team.answered} 次，${team.rate}%`;
  if (!watch.length) return { big: 0, unit: '人要先看', title: team.answered ? '和自己平常差不多，沒有人要先看' : team.closed ? '這週沒有回報，看不出來' : '這週還沒有回報，看不出來', text: join([rate]), watch };
  const tag = (r) => (body && r.why.includes('pain') ? `${r.pain.siteLabel}痛` : r.why.includes('load') ? signed(r.usual.pct) : `缺 ${r.week.missing} 天`);
  return { big: watch.length, unit: '人先看', title: watch.slice(0, 3).map((r) => `${name(r.athlete)}${tag(r)}`).join('、') + (watch.length > 3 ? `，還有 ${watch.length - 3} 人` : ''), text: join([rate]), watch };
}

export function analysisHeadline(a, { body = true } = {}) {
  const top = a.effort.find((x) => Math.abs(x.gap) >= 1); // 差 1 分以上才寫（起始值）
  if (top) {
    const harder = top.gap > 0;
    return { big: `${harder ? '+' : '−'}${Math.abs(top.gap).toFixed(1)}`, unit: harder ? '比預定累' : '比預定輕鬆', title: `${top.type}比預定${harder ? '累' : '輕鬆'}`, text: `排吃力 ${top.planned.toFixed(1)}，選手平均填 ${top.felt.toFixed(1)}，一共 ${top.count} 次。${harder ? '可以看配速或休息要不要調，由教練決定。' : ''}` };
  }
  const last = [...a.rates].reverse().find((r) => r.rate !== null);
  if (a.effort.length) return { big: `${last?.rate ?? 0}%`, unit: '最近一週回報率', title: '感覺到的累和預定的差不多', text: `有 ${a.effort.length} 種課可以比，差距都不到 1 分。` };
  if (body && a.hurt.length) return { big: a.hurt[0].count, unit: '人', title: `${a.hurt[0].label}最多人說會痛`, text: '4 週內填過的人數，同一個人只算一次。' };
  return { big: last ? `${last.rate}%` : '－', unit: '最近一週回報率', title: '回報還不夠，先看回報率', text: `同一種課要有 ${RULES.minCount} 次以上才會拿來比。` };
}
