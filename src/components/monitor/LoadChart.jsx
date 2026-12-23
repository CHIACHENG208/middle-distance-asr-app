/** 負荷走勢：柱子是當天，粗線是體能（約 6 週累積），虛線是最近一週的疲勞。顏色跟著主題 */
export default function LoadChart({ logs }) {
  const loadOf = (d) => d.effectiveLoad ?? d.trimp ?? 0;
  const max = Math.max(100, ...logs.map((d) => Math.max(d.ctl, d.atl, loadOf(d) / 2)));
  const x = (i) => 24 + (i / Math.max(1, logs.length - 1)) * 552;
  const y = (v) => 108 - Math.min(95, (v / max) * 95);
  const every = Math.ceil(logs.length / 10);
  const line = (key) => logs.map((d, i) => `${x(i)},${y(d[key])}`).join(' ');
  return (
    <figure>
      <svg viewBox="0 0 600 130" className="h-36 w-full overflow-visible" role="img" aria-label={`近 ${logs.length} 筆訓練的負荷走勢`}>
        {[0.25, 0.5, 0.75, 1].map((r) => <line key={r} x1="20" x2="580" y1={108 - r * 95} y2={108 - r * 95} stroke="rgb(var(--bd-line))" strokeWidth="0.75" strokeDasharray="2 3" />)}
        {logs.map((d, i) => (
          <g key={d.id || i}>
            <rect x={x(i) - 7} y={y(loadOf(d) / 2)} width="14" height={108 - y(loadOf(d) / 2)} rx="1" fill="rgb(var(--bd-line))" />
            {i % every === 0 && <text x={x(i)} y="124" textAnchor="middle" fontSize="10" fill="rgb(var(--fg-muted))">{Number(d.date.slice(5, 7))}/{Number(d.date.slice(8, 10))}</text>}
          </g>
        ))}
        <polyline fill="none" stroke="rgb(var(--fg-ink))" strokeWidth="2.2" points={line('ctl')} />
        <polyline fill="none" stroke="rgb(var(--fg-track))" strokeWidth="2.4" strokeDasharray="4 2" points={line('atl')} />
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
        <span><span className="mr-1.5 inline-block h-3 w-2 bg-line align-middle" />當天（一半高度）</span>
        <span><span className="mr-1.5 inline-block w-5 border-t-2 border-[rgb(var(--fg-ink))] align-middle" />體能</span>
        <span><span className="mr-1.5 inline-block w-5 border-t-2 border-dashed border-track align-middle" />疲勞</span>
      </figcaption>
    </figure>
  );
}
