import { sparkPoints } from './progressModel';

/** 每一場的成績連起來，往上就是變好；實心點是最好的那一場 */
export default function Spark({ event, series, className = '' }) {
  const pts = sparkPoints(event, series);
  if (!pts.length) return null;
  const top = pts.reduce((m, p) => (p.y < m.y ? p : m), pts[0]);
  return (
    <svg viewBox="0 0 72 26" width="72" height="26" role="img" aria-label={`${event} ${series.length} 場的變化`} className={`shrink-0 text-muted ${className}`}>
      <polyline points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={top.x} cy={top.y} r="3.2" fill="currentColor" className="text-track" />
    </svg>
  );
}
