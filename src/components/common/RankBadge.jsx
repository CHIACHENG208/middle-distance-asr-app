const TONE = { 1: 'bg-split text-[#121211]', 2: 'bg-ink text-white', 3: 'bg-sand text-white' };

/** 名次色塊：前三名有顏色。rank 是 null 代表不排名（例如超風） */
export default function RankBadge({ rank }) {
  return (
    <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-sm font-extrabold tabular-nums ${TONE[rank] || 'border border-line bg-paper text-muted'}`}>
      {rank ?? '–'}
    </span>
  );
}
