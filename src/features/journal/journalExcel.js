// 日誌的 Excel：每天一張、每週一張，團隊分析另外加一張。內容和 PDF 用同一份計算。
// 哪天補寫的只給教練在網頁上看，不放進檔案。
import { getMondayDateKey } from '../../utils/taipeiDate';
import { BODY, DOW, buildDay, buildTeamAnalysis, buildWeek, compareWithUsual, dowIndex, groupOf, painText, shortOf } from './journalModel';
import { safeReason } from './journalText';

const round = (n, d = 1) => (n === null || n === undefined ? '' : Number(n.toFixed(d)));
const STATUS = { reported: '有回報', leave: '請假', missing: '沒回報', today: '今天還沒填', rest: '休息', none: '', future: '' };
const statusText = (d) => (d.status === 'logged' ? (d.byWatch ? '只有手錶' : '教練補登') : STATUS[d.status]);

/** 回傳 [{ name, rows }]，rows 第一列是欄位名稱 */
export function journalTables({ ctx, athletes, dates, kind, at, groups, options, name }) {
  const { words, body } = options;
  const groupName = (a) => groups.find((g) => g.id === groupOf(a))?.name || '';
  const daily = [['日期', '星期', '選手', '組別', '項目', '課表', '狀況', '分鐘', '公里', '吃力程度', '訓練量', '主課預定', '主課完成', '沒做完的原因', ...(body ? [...BODY.map((b) => `${b.label}（1 好 5 差）`), '哪裡痛'] : []), ...(words ? ['選手的話', '教練回覆'] : [])]];
  const weekly = [['週一日期', '選手', '組別', '訓練量', '分鐘', '公里', '有課天數', '回報天數', '缺幾天', '自己前 4 週平均', '和平常比 %', '說明']];
  const weeks = [...new Set(dates.map((d) => getMondayDateKey(d)))];
  // 第一週的前 4 週不在讀進來的範圍內就不比，免得拿不完整的資料算
  const canCompare = ['week', 'team'].includes(kind);
  for (const a of athletes) {
    for (const date of dates) {
      const d = buildDay(ctx, a, date);
      if (!d.plan?.has && !d.sessions && !d.note && ['rest', 'none'].includes(d.status)) continue;
      const main = d.results.filter((r) => r.plannedReps);
      daily.push([
        date, DOW[dowIndex(date)], name(a), groupName(a), a.mainEvent || '', d.plan?.titles.map((t) => `${t.when} ${t.name}`.trim()).join('；') || '', statusText(d),
        d.minutes || '', round(d.km) || '', round(d.rpe), d.load ?? '',
        main.map((r) => r.plannedReps).join('、'), main.map((r) => r.completedReps ?? '').join('、'), main.filter(shortOf).map((r) => safeReason(r.incompleteReason, body)).filter(Boolean).join('、'),
        ...(body ? [...BODY.map((b) => d.body?.[b.id] ?? ''), d.pains.map(painText).join('、')] : []),
        ...(words ? [d.note, d.replies.map((r) => r.body).join('；')] : []),
      ]);
    }
    for (const w of weeks) {
      const x = buildWeek(ctx, a, w);
      if (!x.due && !x.trained) continue;
      const u = canCompare ? compareWithUsual(ctx, a, w) : null;
      weekly.push([w, name(a), groupName(a), x.load, x.minutes, x.km, x.due, x.answered, x.missing, u?.average ?? '', u?.pct ?? '', u?.why || '']);
    }
  }
  if (!canCompare) for (const row of weekly) row.splice(9, 3);
  const tables = [{ name: '每天', rows: daily }, { name: '每週', rows: weekly }];
  if (kind === 'analysis') {
    const t = buildTeamAnalysis(ctx, athletes, getMondayDateKey(at), groups);
    tables.push({ name: '團隊分析', rows: [
      ['課的種類', '預定吃力', '回報吃力', '差', '次數'], ...t.effort.map((x) => [x.type, round(x.planned), round(x.felt), round(x.gap), x.count]), [],
      ['每人平均週量', ...t.weekStarts], ...t.byGroup.map((g) => [g.name, ...g.weeks.map((w) => w.load ?? '')]), ['回報率 %', ...t.rates.map((r) => r.rate ?? '')], [],
      ['沒做完的原因', '次數'], ...t.reasons.filter((r) => body || r.label !== '身體不舒服').map((r) => [r.label, r.count]),
      ...(body ? [[], ['哪裡痛', '人數'], ...t.hurt.map((h) => [h.label, h.count])] : []),
    ] });
  }
  return tables;
}

export async function downloadExcel(tables, fileName) {
  const XLSX = await import('xlsx');
  const book = XLSX.utils.book_new();
  for (const t of tables) {
    const sheet = XLSX.utils.aoa_to_sheet(t.rows);
    const width = Math.max(...t.rows.map((r) => r.length));
    sheet['!cols'] = Array.from({ length: width }, (_, i) => ({ wch: Math.min(40, Math.max(8, ...t.rows.map((r) => [...String(r[i] ?? '')].reduce((n, c) => n + (c > '\u00ff' ? 2 : 1), 0) + 1))) }));
    XLSX.utils.book_append_sheet(book, sheet, t.name);
  }
  XLSX.writeFile(book, `${fileName}.xlsx`);
}
