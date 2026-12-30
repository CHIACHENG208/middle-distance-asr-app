import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import GlassTabs from '../../components/common/GlassTabs';
import { addDaysToDateKey, getMondayDateKey, todayTaipei } from '../../utils/taipeiDate';
import ExportPreview from './ExportPreview';
import { DOW, buildDay, canBackfill, dowIndex, md } from './journalModel';
import { Loading, PeriodNav } from './journalBits';
import { PersonReport, SPANS, defaultAt, rangeOf } from './reportKinds';
import { useJournalData } from './useJournalData';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOOK_BACK = 14; // 起始值：兩週內有課沒寫的才主動列出來，更早的翻到那週也能補

/** 選手端：自己的日誌，忘記寫的可以補 */
export default function JournalTab({ athlete }) {
  const { trainingGroups, competitionResults, session } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const today = todayTaipei();
  const [job, setJob] = useState(null);
  const span = SPANS.some((x) => x.id === params.get('span')) ? params.get('span') : 'week';
  const at = DATE.test(params.get('at') || '') && params.get('at') <= today ? params.get('at') : defaultAt(today);
  const data = useJournalData({ ...rangeOf(span, at), athlete, remember: true });
  // 教練預覽選手畫面時不能替他補寫，免得算成選手自己寫的
  const canWrite = session?.role === 'athlete';
  const change = (patch) => setParams({ tab: 'journal', span, at, ...patch }, { replace: true });
  const write = (date) => navigate(`/athlete/checkin?date=${date}&from=journal`);

  // 沒寫的日子只看手上有的紀錄，不用等
  const missed = useMemo(() => {
    const out = [];
    for (let i = LOOK_BACK; i >= 1; i -= 1) {
      const day = buildDay(data.ctx, athlete, addDaysToDateKey(today, -i));
      if (day.status === 'missing' && canBackfill(day, today)) out.push(day.date);
    }
    return out;
  }, [data.ctx, athlete, today]);

  return (
    <div className="space-y-4">
      {job && <ExportPreview own job={job} onClose={() => setJob(null)} />}
      {canWrite && missed.length > 0 && (
        <section data-guide="journalmiss" className="field-sheet space-y-2 p-4">
          <h2 className="text-base font-black text-ink">有 {missed.length} 天有課還沒寫</h2>
          <div className="flex flex-wrap gap-2">{missed.map((d) => <button key={d} type="button" onClick={() => write(d)} className="tint-btn min-h-11 rounded-xs px-3 text-sm font-bold tabular-nums text-ink">補 {md(d)}（{DOW[dowIndex(d)]}）</button>)}</div>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GlassTabs guide="journalspan" label="看多長" items={SPANS} value={span} onChange={(id) => change({ span: id })} />
        <PeriodNav span={span} at={at} today={today} onChange={(d) => change({ at: d })} />
        <button type="button" data-guide="journalexport" disabled={!data.ready} onClick={() => setJob({ kind: span, file: 'pdf', at, athletes: [athlete], title: '' })} className="tint-btn inline-flex h-11 items-center gap-2 rounded-xs px-4 text-sm font-bold text-ink disabled:opacity-40"><Printer className="h-4 w-4" />存成 PDF</button>
      </div>
      {!data.ready ? <Loading data={data} /> : (
        <div data-guide="journalperson" className="field-sheet p-4 sm:p-6">
          <PersonReport
            kind={span} ctx={data.ctx} athlete={athlete} at={at} groups={trainingGroups} results={competitionResults}
            {...(span === 'week' && canWrite ? { onBackfill: write } : {})}
            {...(span === 'month' ? { onOpenWeek: (d) => change({ span: 'week', at: d > today ? getMondayDateKey(today) : d }) } : {})}
            {...(span === 'season' ? { onOpenMonth: (d) => change({ span: 'month', at: d }) } : {})}
          />
        </div>
      )}
    </div>
  );
}
