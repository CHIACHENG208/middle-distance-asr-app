const R = 52;
const LEN = 2 * Math.PI * R;
// 12 人以內一人一段，看得出差幾個；再多就太細，改成連續一圈（12 是起始值）
const PER_PERSON_MAX = 12;

/** 把圓環切成幾段，回傳 [{ tone, from, size }]，單位是整圈的比例 */
export function ringParts({ post = 0, pre = 0, missing = 0 }) {
  const total = post + pre + missing;
  if (!total) return [];
  const groups = [['post', post], ['pre', pre], ['missing', missing]].filter(([, n]) => n > 0);
  const list = total <= PER_PERSON_MAX ? groups.flatMap(([tone, n]) => Array.from({ length: n }, () => [tone, 1])) : groups;
  let at = 0;
  return list.map(([tone, n]) => {
    const part = { tone, from: at / total, size: n / total };
    at += n;
    return part;
  });
}

const STROKE = { post: 'stroke-[rgb(var(--hero-accent))]', pre: 'stroke-[rgb(var(--hero-mid))]', missing: 'stroke-[rgb(var(--hero-off))]' };

/** 今天幾個人回報了。中間一定寫人數，不用靠顏色猜 */
export default function AttendanceRing({ post, pre, missing }) {
  const parts = ringParts({ post, pre, missing });
  const total = post + pre + missing;
  const gap = parts.length > 1 ? 4 : 0;
  return (
    <div role="img" aria-label={`應回報 ${total} 人，已回報 ${post + pre} 人`} className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
        {!parts.length && <circle cx="64" cy="64" r={R} fill="none" strokeWidth="14" className={STROKE.missing} />}
        {parts.map((p, i) => (
          <circle key={i} cx="64" cy="64" r={R} fill="none" strokeWidth="14" className={STROKE[p.tone]} strokeDasharray={`${Math.max(1, p.size * LEN - gap)} ${LEN}`} strokeDashoffset={-p.from * LEN} />
        ))}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
        <strong className="font-scoreboard text-4xl font-bold leading-none text-ink">{post + pre}</strong>
        <span className="mt-0.5 text-xs text-muted">共 {total} 人</span>
      </span>
    </div>
  );
}
