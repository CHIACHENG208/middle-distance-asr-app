import { useMemo, useState } from 'react';
import { todayTaipei } from '../../utils/taipeiDate';
import { matchParsedResultsToAthletes, parseMeetResultPaste } from './meetResultPasteParser';

const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-track';
const statusOf = (row, auto) => (row.status === 'skipped' ? `略過：${row.skipReason}` : row.matchedAthleteId ? '有這位選手' : auto ? '會新增選手' : '找不到，不匯入');

/** 大會成績表整張貼上，一次匯入 */
export default function PasteImport({ athletes, onImport }) {
  const [text, setText] = useState('');
  const [meetName, setMeetName] = useState('');
  const [meetDate, setMeetDate] = useState(() => todayTaipei());
  const [auto, setAuto] = useState(false);
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (text.trim() ? matchParsedResultsToAthletes(parseMeetResultPaste(text), athletes) : null), [text, athletes]);
  const count = preview ? (auto ? preview.validCount : preview.matchedValidCount) : 0;
  const run = async () => {
    setBusy(true);
    try {
      const res = await onImport(preview.rows, { meetName: meetName.trim(), meetDate, autoCreateMissingAthletes: auto });
      if (res?.importedCount > 0) setText('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <details data-guide="paste" data-block="paste" className="field-sheet overflow-hidden">
      <summary className="card-band flex min-h-12 cursor-pointer items-center px-4 text-base font-black text-ink">整張成績表貼上<span className="ml-2 text-sm font-normal text-muted">一次匯入很多人</span></summary>
      <div className="space-y-3 border-t border-line p-4">
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="從大會成績表複製，整塊貼進來。每列要有組別、項目、賽別、學校、號碼姓名、成績" className="w-full rounded-xs border border-line bg-surface p-3 text-sm text-ink outline-none focus:border-track" />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1"><span className="text-xs font-bold text-muted">比賽</span><input value={meetName} onChange={(e) => setMeetName(e.target.value)} className={field} /></label>
          <label className="block space-y-1"><span className="text-xs font-bold text-muted">日期</span><input type="date" value={meetDate} onChange={(e) => setMeetDate(e.target.value)} className={field} /></label>
        </div>
        {preview && (
          <>
            <p className="text-sm text-ink">讀到 {preview.rows.length} 筆，可以匯入 {count} 筆{preview.skippedCount ? `，沒成績的 ${preview.skippedCount} 筆略過` : ''}</p>
            {preview.missingAthletes.length > 0 && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="h-5 w-5 accent-[#C83E2B]" /><span>系統裡沒有 {preview.missingAthletes.map((m) => m.name).join('、')}，幫他們新增選手資料</span></label>
            )}
            <div className="max-h-64 overflow-auto rounded-xs border border-line">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-line">
                  {preview.rows.map((row, i) => (
                    <tr key={`${row.rowIndex}-${i}`} className={row.status === 'skipped' || (!row.matchedAthleteId && !auto) ? 'text-muted' : 'text-ink'}>
                      <td className="px-3 py-2">{row.isRelay ? row.relayMembers.join('、') : row.athleteName}</td>
                      <td className="whitespace-nowrap px-3 py-2">{row.event} {row.round}</td>
                      <td className="px-3 py-2 font-bold tabular-nums">{row.markRaw}</td>
                      <td className="whitespace-nowrap px-3 py-2">{statusOf(row, auto)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" disabled={busy || !count || !meetName.trim()} onClick={run} className="h-11 rounded-xs bg-track px-6 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{busy ? '匯入中…' : meetName.trim() ? `匯入 ${count} 筆` : '先填是哪一場比賽'}</button>
          </>
        )}
      </div>
    </details>
  );
}
