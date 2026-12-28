import React from 'react';

const S = 30; // 1 公尺畫 30 單位
const COLORS = { straight: 'rgb(var(--fg-muted))', curve: 'rgb(var(--fg-sand))', last: 'rgb(var(--fg-track))' };

/**
 * 跳高助跑俯視圖：直線段垂直橫桿，接弧線到起跳點。
 * polar 有值時畫「近端立柱到起跑點的距離＋角度」，沒有就畫往外、往後。
 * geometry 的座標以近端立柱為原點（x 往外、y 往助跑區）。右腳起跳時左右相反。
 */
export default function HighJumpApproachDiagram({ geometry: g, takeoffFoot = 'left', outLabel, backLabel, curveLabel, from = 'upright', polar = null }) {
  const flip = takeoffFoot === 'right' ? -1 : 1;
  const left = -4.6;
  const right = g.startX + 1.6;
  const bottom = g.startY + 1.5;
  const width = (right - left) * S;
  const X = (x) => (flip > 0 ? (x - left) * S : (right - x) * S);
  const Y = (y) => (y + 1.9) * S;
  const anchorOut = flip > 0 ? 'start' : 'end';
  const anchorIn = flip > 0 ? 'end' : 'start';
  const origin = from === 'takeoff' ? g.takeoff : { x: 0, y: 0 };
  const r = g.radius * S;
  const sweep = flip > 0 ? 0 : 1;
  const total = g.contacts.length;
  // 總步數為偶數或奇數都一樣：最後一步是起跳腳，往回一步換一腳
  const isTakeoffFoot = (i) => (total - 1 - i) % 2 === 0;
  const text = { fontSize: 12, fontWeight: 700, fontFamily: 'inherit' };

  return (
    <figure className="space-y-2">
      <svg viewBox={`0 0 ${width.toFixed(0)} ${((bottom + 1.9) * S).toFixed(0)}`} role="img" aria-label="跳高助跑俯視圖：先垂直橫桿直跑，再沿弧線跑到起跳點" className="w-full max-w-[420px] mx-auto block bg-paper border border-line">
        <rect x={Math.min(X(0.3), X(-4.3))} y={Y(-1.6)} width={4.6 * S} height={1.35 * S} fill="rgb(var(--bg-cell))" stroke="rgb(var(--fg-ink))" />
        <text x={X(-2)} y={Y(-0.8)} textAnchor="middle" fill="rgb(var(--fg-ink))" {...text}>海綿墊</text>
        <line x1={X(0)} y1={Y(0)} x2={X(-4)} y2={Y(0)} stroke="rgb(var(--fg-track))" strokeWidth="3" />
        <circle cx={X(0)} cy={Y(0)} r="4" fill="rgb(var(--fg-ink))" />
        <text x={X(0.45)} y={Y(-0.15)} textAnchor={anchorOut} fill="rgb(var(--fg-ink))" {...text}>立柱</text>

        {polar ? (
          <>
            <g stroke="rgb(var(--fg-turf))" strokeWidth="1.2" strokeDasharray="4 3" fill="none">
              <line x1={X(0)} y1={Y(0)} x2={X(g.startX)} y2={Y(g.startY)} />
              <line x1={X(0)} y1={Y(0)} x2={X(g.startX)} y2={Y(0)} />
              <path d={`M ${X(1.5)} ${Y(0)} A ${1.5 * S} ${1.5 * S} 0 0 ${flip > 0 ? 1 : 0} ${X((1.5 * g.startX) / polar.distance)} ${Y((1.5 * g.startY) / polar.distance)}`} />
            </g>
            <text x={X(1.7)} y={Y(0.55)} textAnchor={anchorOut} fill="rgb(var(--fg-turf))" {...text}>{Math.round(polar.angleDeg)}°</text>
            <text x={X(g.startX * 0.7 - 0.3)} y={Y(g.startY * 0.7)} textAnchor={anchorIn} fill="rgb(var(--fg-turf))" {...text}>{polar.distance.toFixed(1)} m</text>
          </>
        ) : (
          <>
            <g stroke="rgb(var(--fg-turf))" strokeWidth="1.2" strokeDasharray="4 3">
              <line x1={X(origin.x)} y1={Y(origin.y)} x2={X(origin.x)} y2={Y(g.startY)} />
              <line x1={X(origin.x)} y1={Y(g.startY)} x2={X(g.startX)} y2={Y(g.startY)} />
            </g>
            <text x={X(origin.x - 0.2)} y={Y(g.startY * 0.72)} textAnchor={anchorIn} fill="rgb(var(--fg-turf))" {...text}>{backLabel}</text>
            <text x={X((origin.x + g.startX) / 2)} y={Y(g.startY + 0.6)} textAnchor="middle" fill="rgb(var(--fg-turf))" {...text}>{outLabel}</text>
          </>
        )}

        {g.startY > g.curveY && <line x1={X(g.startX)} y1={Y(g.startY)} x2={X(g.curveX)} y2={Y(g.curveY)} stroke={COLORS.straight} strokeWidth="2.5" />}
        <path d={`M ${X(g.curveX)} ${Y(g.curveY)} A ${r} ${r} 0 0 ${sweep} ${X(g.takeoff.x)} ${Y(g.takeoff.y)}`} fill="none" stroke={COLORS.curve} strokeWidth="2.5" />

        {g.contacts.map((c, i) => {
          const color = i >= total - 3 ? COLORS.last : COLORS[c.part];
          return <circle key={i} cx={X(c.x)} cy={Y(c.y)} r="5" fill={isTakeoffFoot(i) ? color : 'rgb(var(--bg-paper))'} stroke={color} strokeWidth="2" />;
        })}
        {g.contacts.slice(0, -1).map((c, i) => (
          <text key={i} x={X(c.x + 0.4)} y={Y(c.y) + 4} textAnchor={anchorOut} fill="rgb(var(--fg-muted))" fontSize="11" fontFamily="inherit">{i + 1}</text>
        ))}
        <rect x={X(g.curveX) - 6} y={Y(g.curveY) - 6} width="12" height="12" fill="none" stroke="rgb(var(--fg-ink))" strokeWidth="2" />
        {g.guide && <path d={`M ${X(g.guide.x)} ${Y(g.guide.y) - 6} l 6 11 h -12 z`} fill="rgb(var(--fg-turf))" />}
        {g.startY > g.curveY && <rect x={X(g.startX) - 6} y={Y(g.startY) - 6} width="12" height="12" fill="rgb(var(--fg-ink))" />}
        {total === 0 && <circle cx={X(g.takeoff.x)} cy={Y(g.takeoff.y)} r="5" fill={COLORS.last} />}
        {curveLabel && <text paintOrder="stroke" stroke="rgb(var(--bg-paper))" strokeWidth="4" x={X(g.curveX - 0.45)} y={Y(g.curveY) + 4} textAnchor={anchorIn} fill="rgb(var(--fg-ink))" {...text}>{curveLabel}</text>}
      </svg>
      <figcaption className="text-[0.6875rem] text-muted leading-relaxed text-center">
        {total > 0 && '實心是起跳腳，空心是擺動腳；紅色是最後三步。'}
        空心方塊是入彎點，黑色方塊是起跑點{g.guide ? '，綠色三角是入彎後 1m 的方向標記' : ''}。
      </figcaption>
    </figure>
  );
}
