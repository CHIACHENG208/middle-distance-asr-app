import { Link } from 'react-router-dom';
import Spark from './Spark';
import { eventSeries } from './progressModel';

/** 「今天」頁最下面：自己的最佳成績和進步，加上今天有資料的身體數字。沒有的就不放 */
export default function ProgressStrip({ best, results, status }) {
  const known = status.filter((s) => !s.empty);
  if (!best && !known.length) return null;
  const COLS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'];
  return (
    <section data-guide="best" className="field-sheet divide-y divide-line num-precision">
      {best && (
        <Link to="/athlete/analytics?tab=results" className="flex min-h-16 items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1"><span className="block text-sm text-muted">{best.event} 最佳</span><strong className="block text-xl font-black text-ink">{best.mark}</strong></span>
          <span className="flex shrink-0 flex-col items-end gap-1">{best.gain && <Spark event={best.event} series={eventSeries(results, best.event)} />}{best.gain && <span className="text-sm font-bold text-turf">比第一場{best.gain}</span>}</span>
        </Link>
      )}
      {known.length > 0 && (
        <Link to="/athlete/analytics?tab=training" className={`grid divide-x divide-line text-center ${COLS[known.length] || 'grid-cols-3'}`}>
          {known.map((it) => (
            <span key={it.id} className="min-w-0 px-2 py-3">
              <span className="block text-xs text-muted">{it.label}</span>
              <strong className={`mt-1 block text-ink ${/\d/.test(it.value) ? 'text-xl' : 'text-base leading-7'}`}>{it.value}</strong>
              {it.sub && <span className="mt-0.5 block text-xs text-muted">{it.sub}</span>}
            </span>
          ))}
        </Link>
      )}
    </section>
  );
}
