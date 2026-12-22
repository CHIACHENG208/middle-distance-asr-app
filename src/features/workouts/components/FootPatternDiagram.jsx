import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import {
  MAX_DRAWN_STEPS, countFeet, expandFootPattern, footLabel, footPatternText, resolveFootPattern,
} from '../../../engine/core/footPattern';
import Shoe, { FOOT_COLOR } from './Shoe';

const W = 340;
const PER_ROW = 6;
const ROW_H = 104;
const LANE = { L: 24, R: 64 };
const BEAT_Y = 94;
const PAPER = 'rgb(var(--bg-paper))';
const REL_COLOR = { L: FOOT_COLOR.T, R: FOOT_COLOR.S, B: FOOT_COLOR.B };

/** 跳步圖：主角是大鞋印，上排左腳、下排右腳；實心是大跳、虛線框是小跳（墊步）。下方小點是節奏 */
export default function FootPatternDiagram({ pattern: raw, contacts = 0, unit = 'reps', athlete = null }) {
  const [playing, setPlaying] = useState(-1);
  const pattern = resolveFootPattern(raw, athlete);
  const byMeters = unit === 'm';
  const len = pattern?.steps.length || 1;
  const total = byMeters ? len * Math.max(1, Math.floor(8 / len)) : Number(contacts) || len;
  // 一排放完整的幾輪（左左右右一排一輪），最多兩排；加上站立那一下剛好 7 格時就擠在同一排
  const perRow = pattern?.stand && len === PER_ROW ? PER_ROW + 1 : len > PER_ROW || pattern?.stand ? PER_ROW : Math.floor(PER_ROW / len) * len;
  const steps = expandFootPattern(pattern, Math.min(total, len > PER_ROW ? MAX_DRAWN_STEPS : perRow * 2 - (pattern?.stand ? 1 : 0)));
  const count = steps.length;
  const nextSmall = Boolean(steps[playing + 1]?.small);

  useEffect(() => {
    if (playing < 0) return undefined;
    const timer = setTimeout(() => setPlaying(playing + 1 >= count ? -1 : playing + 1), nextSmall ? 300 : 560);
    return () => clearTimeout(timer);
  }, [playing, count, nextSmall]);

  if (!pattern || !count) return null;
  const color = pattern.rel ? REL_COLOR : FOOT_COLOR;
  // 站立那一下也佔一格
  const cells = [...(pattern.stand ? [{ f: 'B', stand: true }] : []), ...steps.map((s, i) => ({ ...s, i }))];
  const rows = Array.from({ length: Math.ceil(cells.length / perRow) }, (_, r) => cells.slice(r * perRow, (r + 1) * perRow));
  const dx = Math.min(84, (W - 8) / Math.max(3, Math.min(cells.length, perRow)));
  const x0 = (W - dx * Math.min(cells.length, perRow)) / 2 + dx / 2;
  const big = Math.min(2.1, dx / 33);
  const text = footPatternText(pattern, { contacts, unit });
  const feet = countFeet(pattern, total);
  const totals = byMeters
    ? `照這個順序重複到 ${contacts} 公尺`
    : ['L', 'R', 'B'].filter((f) => feet[f]).map((f) => `${f === 'B' ? '雙腳' : `${footLabel(f, pattern.rel)}腳`} ${feet[f]} 次`).join('、');
  const notes = [
    steps.some((s) => s.small) && '虛線框是小跳',
    pattern.stand && '從雙腳站立開始',
    !byMeters && total > count && `圖畫前 ${count} 步`,
    pattern.rel && '正腳是起跳腳',
  ].filter(Boolean);

  const shoe = (lane, x, cell) => {
    const scale = cell.small ? big * 0.72 : big;
    const c = cell.stand ? color.B : color[cell.f];
    return (
      <g key={lane}>
        <Shoe x={x} y={LANE[lane]} scale={scale} mirror={lane === 'R'} color={c} outline={cell.small || cell.stand} />
        {!cell.stand && (
          <text x={x + 4.5 * scale} y={LANE[lane] + 5} textAnchor="middle" fontSize={cell.small ? 12 : 14} fontWeight="800" fill={cell.small ? c : PAPER}>{footLabel(cell.f, pattern.rel)}</text>
        )}
      </g>
    );
  };

  return (
    <div className="rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      <svg viewBox={`0 0 ${W} ${rows.length * ROW_H}`} className="mx-auto block h-auto w-full max-w-[460px] select-none" role="img" aria-label={`腳步圖：${text}`}>
        {rows.map((row, r) => (
          <g key={r} transform={`translate(0 ${r * ROW_H})`}>
            <line x1="4" y1="44" x2={W - 4} y2="44" stroke="rgb(var(--bd-line))" strokeWidth="1.5" strokeDasharray="2 6" />
            {row.map((cell, k) => {
              const x = x0 + dx * k;
              const on = playing < 0 || playing === cell.i;
              return (
                <g key={k} data-foot={cell.stand ? undefined : cell.f} opacity={on ? 1 : 0.2}>
                  {cell.f !== 'R' && shoe('L', x, cell)}
                  {cell.f !== 'L' && shoe('R', x, cell)}
                  {!cell.stand && <circle cx={x} cy={BEAT_Y} r={cell.small ? 2 : 4} fill={color[cell.f]} />}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 text-muted">
          <strong className="break-words text-ink">{text}</strong>
          <span className="block">{totals}{notes.length > 0 && `（${notes.join('；')}）`}</span>
        </div>
        <button type="button" aria-label={playing < 0 ? '播放節奏' : '停止播放'} title={playing < 0 ? '播放節奏' : '停止播放'} onClick={() => setPlaying(playing < 0 ? 0 : -1)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {playing < 0 ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
