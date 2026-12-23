import React from 'react';
import { TrendingUp } from 'lucide-react';

/**
 * 選手歷史測驗進步曲線簡易 SVG 圖表 (P1-1)
 */
export default function AssessmentHistoryChart({ title, unit = '', points = [], lowerIsBetter = false }) {
  const valid = (Array.isArray(points) ? points : []).filter(
    (p) => Number.isFinite(Number(p.value)) && Number(p.value) > 0
  );

  if (valid.length === 0) {
    return (
      <div className="p-4 rounded-xs bg-paper border border-dashed border-line text-center text-xs text-muted">
        還沒有{title}的紀錄。
      </div>
    );
  }

  const vals = valid.map((p) => Number(p.value));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = Math.max(0.01, maxVal - minVal);
  const padMin = minVal - span * 0.15;
  const padMax = maxVal + span * 0.15;
  const padSpan = Math.max(0.01, padMax - padMin);

  const W = 420;
  const H = 130;
  const coords = valid.map((p, idx) => {
    const x = valid.length === 1 ? W / 2 : 28 + (idx / (valid.length - 1)) * (W - 56);
    const normY = (Number(p.value) - padMin) / padSpan;
    const y = lowerIsBetter ? 18 + normY * (H - 42) : H - 24 - normY * (H - 42);
    return { ...p, x, y };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const firstVal = vals[0];
  const latestVal = vals[vals.length - 1];
  const diff = latestVal - firstVal;
  const improved = lowerIsBetter ? diff < 0 : diff > 0;

  return (
    <div className="field-sheet p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold text-ink">
          <TrendingUp className="w-4 h-4 text-track" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span className="font-extrabold text-ink">
            最新 {latestVal} {unit}
          </span>
          {valid.length >= 2 && (
            <span
              className={`px-1.5 py-0.5 rounded-xs text-[0.625rem] font-bold border ${
                improved ? 'bg-turf-tint text-turf border-turf/30' : 'bg-sand-tint text-sand border-sand/30'
              }`}
            >
              {diff >= 0 ? '+' : ''}
              {diff.toFixed(2)} {unit}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 overflow-visible">
        <line x1="20" y1={H - 22} x2={W - 20} y2={H - 22} stroke="rgb(var(--bd-line))" strokeWidth="1" />
        <path d={pathD} fill="none" stroke="rgb(var(--fg-track))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, idx) => (
          <g key={`${c.date}-${idx}`}>
            <circle cx={c.x} cy={c.y} r="4" fill="rgb(var(--fg-track))" stroke="rgb(var(--bg-surface))" strokeWidth="1.5" />
            <text x={c.x} y={c.y - 8} textAnchor="middle" className="fill-ink font-mono text-[0.5625rem] font-bold">
              {c.value}
            </text>
            <text x={c.x} y={H - 6} textAnchor="middle" className="fill-muted font-mono text-[0.5625rem]">
              {String(c.date || '').slice(5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
