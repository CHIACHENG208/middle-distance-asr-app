import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  MAX_DRAWN_STEPS, countFeet, expandFootPattern, footLabel, footPatternText, resolveFootPattern,
} from '../../../engine/core/footPattern';

const W = 340;
const GROUND = 46;
const ROW = { L: 64, R: 86 };
// 藍＝左腳、橘＝右腳，全站固定；還不知道起跳腳時的正反腳用中性色，避免誤認成左右
const ABS_COLOR = { L: 'rgb(var(--fg-sky))', R: 'rgb(var(--fg-sand))', B: 'rgb(var(--fg-ink))' };
const REL_COLOR = { L: 'rgb(var(--fg-ink))', R: 'rgb(var(--fg-muted))', B: 'rgb(var(--fg-ink))' };

/** 鞋印，腳尖朝右（前進方向）；右腳是左腳的鏡像 */
function Shoe({ x, y, mirror, scale, color }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale} ${mirror ? -scale : scale})`} fill={color}>
      <path d="M-3-5C3-7 13-7 14-1 15 5 6 6-2 4-5 3-5-4-3-5Z" />
      <path d="M-14-4C-9-6-7-5-7-1-7 4-9 5-13 4-17 3-17-3-14-4Z" />
    </g>
  );
}

/** 跳步腳印圖：上排左腳、下排右腳；實線是大跳、虛線是小跳（墊步） */
export default function FootPatternDiagram({ pattern: raw, contacts = 0, unit = 'reps', athlete = null }) {
  const [playing, setPlaying] = useState(-1);
  const pattern = resolveFootPattern(raw, athlete);
  const byMeters = unit === 'm';
  const len = pattern?.steps.length || 1;
  const total = byMeters ? len * Math.max(1, Math.floor(8 / len)) : Number(contacts) || len;
  const steps = expandFootPattern(pattern, Math.min(total, MAX_DRAWN_STEPS));
  const count = steps.length;
  const nextSmall = Boolean(steps[playing + 1]?.small);

  useEffect(() => {
    if (playing < 0) return undefined;
    const timer = setTimeout(() => setPlaying(playing + 1 >= count ? -1 : playing + 1), nextSmall ? 300 : 560);
    return () => clearTimeout(timer);
  }, [playing, count, nextSmall]);

  if (!pattern || !count) return null;
  const color = pattern.rel ? REL_COLOR : ABS_COLOR;
  const lead = pattern.stand ? 1 : 0;
  const slots = count + lead;
  const dx = Math.min(64, (W - 44) / Math.max(1, slots - 0.5));
  const x0 = (W - dx * (slots - 1)) / 2 + (lead ? 0 : dx / 8);
  const X = (i) => x0 + dx * (i + lead);
  const scale = Math.min(1, dx / 34);
  const text = footPatternText(pattern, { contacts, unit });
  const feet = countFeet(pattern, total);
  const totals = byMeters
    ? `照這個順序重複到 ${contacts} 公尺`
    : ['L', 'R', 'B'].filter((f) => feet[f]).map((f) => `${f === 'B' ? '雙腳' : `${footLabel(f, pattern.rel)}腳`} ${feet[f]} 次`).join('、');
  const notes = [
    steps.some((s) => s.small) && '虛線是小跳',
    pattern.stand && '從雙腳站立開始',
    !byMeters && total > count && `圖畫前 ${count} 步`,
    pattern.rel && '正腳是起跳腳',
  ].filter(Boolean);

  const shoes = (f, x, c) => (
    <>
      {f !== 'R' && <Shoe x={x} y={ROW.L} scale={scale} color={c} />}
      {f !== 'L' && <Shoe x={x} y={ROW.R} scale={scale} mirror color={c} />}
    </>
  );

  return (
    <div className="rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 break-words font-bold text-ink">{text}</span>
        <button
          type="button"
          onClick={() => setPlaying(playing < 0 ? 0 : -1)}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink"
        >
          {playing < 0 ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          {playing < 0 ? '播放節奏' : '停止'}
        </button>
      </div>
      <svg viewBox={`0 0 ${W} 118`} className="mx-auto block h-auto w-full max-w-[460px] select-none" role="img" aria-label={`腳步圖：${text}`}>
        <line x1="6" y1={GROUND} x2={W - 6} y2={GROUND} stroke="rgb(var(--bd-line))" strokeWidth="2" />
        {pattern.stand && <g opacity="0.45">{shoes('B', X(-1), color.B)}</g>}
        {steps.map((s, i) => {
          const c = color[s.f];
          const x = X(i);
          const h = s.small ? 26 : 78; // 控制點高度，弧頂是一半
          const mid = x - dx / 2;
          const d = i || lead
            ? `M ${x - dx + 3} ${GROUND - 2} Q ${mid} ${GROUND - h} ${x - 3} ${GROUND - 2}`
            : `M ${mid} ${GROUND - h / 2 - 1} Q ${(mid + x) / 2} ${GROUND - h / 2 - 1} ${x - 3} ${GROUND - 2}`;
          return (
            <g key={i} data-foot={s.f} opacity={playing < 0 || playing === i ? 1 : 0.18}>
              <path d={d} fill="none" stroke={c} strokeWidth={s.small ? 2 : 3} strokeDasharray={s.small ? '4 4' : undefined} />
              {shoes(s.f, x, c)}
              <text x={x} y="112" textAnchor="middle" fontSize={dx < 28 ? 12 : 14} fontWeight="700" fill={c}>{footLabel(s.f, pattern.rel)}</text>
            </g>
          );
        })}
      </svg>
      <div className="text-muted">
        {totals}{notes.length > 0 && `（${notes.join('；')}）`}
      </div>
    </div>
  );
}
