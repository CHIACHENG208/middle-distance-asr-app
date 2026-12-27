import { Link } from 'react-router-dom';

/** 「今天」頁最下面：今天有資料的身體數字。沒有的就不放 */
export default function ProgressStrip({ status }) {
  const known = status.filter((s) => !s.empty);
  if (!known.length) return null;
  const COLS = ['', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3'];
  return (
    <section className="field-sheet num-precision">
      <Link to="/athlete/analytics?tab=training" className={`grid divide-x divide-line text-center ${COLS[known.length] || 'grid-cols-3'}`}>
        {known.map((it) => (
          <span key={it.id} className="min-w-0 px-2 py-3">
            <span className="block text-xs text-muted">{it.label}</span>
            <strong className={`mt-1 block text-ink ${/\d/.test(it.value) ? 'text-xl' : 'text-base leading-7'}`}>{it.value}</strong>
            {it.sub && <span className="mt-0.5 block text-xs text-muted">{it.sub}</span>}
          </span>
        ))}
      </Link>
    </section>
  );
}
