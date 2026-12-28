import { heightOf, poseOf, skeletonOf } from '../poseVisual';

const NEAR = 'rgb(var(--fg-ink))';
const FAR = 'rgb(var(--fg-muted))';
const LINE = 'rgb(var(--bd-line))';
const TRACK = 'rgb(var(--bg-track))';
const PROP = 'rgb(var(--bg-sand-tint))';

/** 器材跟著身體哪個位置走 */
function anchorOf(p, sk) {
  const torso = sk.torso;
  return {
    hip: torso[0], hand: sk.armNear[2], handFar: sk.armFar[2], foot: [sk.legNear[2][0], sk.legNear[2][1] - 9], ankle: sk.legNear[2], toe: sk.legNear[3],
    neck: [torso[1][0] - 3, torso[1][1] - 1],
  }[p.at] || [p.x || 0, -(p.h || 0)];
}
const BEHIND = new Set(['wall', 'box', 'bench', 'mat', 'bar', 'hurdle', 'pushsled', 'rope', 'sled']);

function Prop({ p, sk }) {
  const box = { fill: PROP, stroke: LINE, strokeWidth: 1.5 };
  if (p.kind === 'wall') return <rect x={p.x} y={-104} width="8" height="104" {...box} />;
  if (p.kind === 'box' || p.kind === 'bench' || p.kind === 'mat') return <rect x={p.x - p.w / 2} y={-p.h} width={p.w} height={p.h} rx={p.kind === 'box' ? 1 : 4} {...box} />;
  if (p.kind === 'bar') return <g stroke={TRACK}><circle cx={p.x} cy={-p.h} r="3" fill={TRACK} /><line x1={p.x} y1={-p.h} x2={p.x} y2="0" strokeWidth="1.5" strokeDasharray="3 3" /></g>;
  if (p.kind === 'hurdle') return <g stroke={TRACK} fill="none"><path d={`M${p.x} 0V${-p.h}`} strokeWidth="2.5" /><path d={`M${p.x - 5} ${-p.h}H${p.x + 5}`} strokeWidth="5" /></g>;
  const at = anchorOf(p, sk);
  if (p.kind === 'band') return <line data-prop="band" x1={p.from[0]} y1={p.from[1]} x2={at[0]} y2={at[1]} stroke={TRACK} strokeWidth="2.5" />;
  if (p.kind === 'landmine') return <g data-prop="landmine"><line x1={sk.armNear[2][0]} y1={sk.armNear[2][1]} x2={p.to[0]} y2={p.to[1]} stroke={TRACK} strokeWidth="3" /><circle cx={p.to[0]} cy={p.to[1]} r="3" fill={TRACK} /></g>;
  if (p.kind === 'loop') { const i = p.ankle ? 2 : 1; return <line data-prop="loop" x1={sk.legNear[i][0]} y1={sk.legNear[i][1]} x2={sk.legFar[i][0]} y2={sk.legFar[i][1]} stroke={TRACK} strokeWidth="4" strokeLinecap="round" />; }
  if (p.kind === 'pushsled') return <g data-prop="sled" stroke={TRACK} strokeWidth="3" fill="none"><path d={`M${p.x - 12} -3H${p.x + 14}`} />{p.low ? <rect x={p.x - 6} y="-16" width="14" height="12" fill={PROP} /> : <path d={`M${p.x - 6} -4V-46`} />}</g>;
  if (p.kind === 'rope') return <ellipse data-prop="rope" cx="4" cy="-50" rx="38" ry="48" fill="none" stroke={TRACK} strokeWidth="2" />;
  if (p.kind === 'sled') { const [x, y] = sk.legNear[3]; return <line data-prop="sled" x1={x - 3} y1={y - 14} x2={x + 9} y2={y + 12} stroke={TRACK} strokeWidth="5" strokeLinecap="round" />; }
  if (p.kind === 'hold') return <rect data-prop="hold" x={at[0] - 5} y={at[1] - 9} width="10" height="7" rx="2" fill={TRACK} />;
  if (p.kind === 'bag') return <rect data-prop="bag" x={at[0] - 12} y={at[1] - 6} width="24" height="12" rx="6" {...box} stroke={TRACK} strokeWidth="2" />;
  if (p.kind === 'db') return <rect data-prop="db" x={at[0] - 6} y={at[1] - 3} width="12" height="6" rx="2" fill={TRACK} />;
  if (p.kind === 'kb') return <g data-prop="kb" stroke={TRACK} strokeWidth="2"><path d={`M${at[0] - 3} ${at[1] + 4}Q${at[0]} ${at[1] - 4} ${at[0] + 3} ${at[1] + 4}`} fill="none" /><circle cx={at[0]} cy={at[1] + 7} r="5" fill={PROP} /></g>;
  return <circle data-prop={p.kind} cx={at[0]} cy={at[1]} r={p.r || 8} fill={p.kind === 'plate' ? 'none' : PROP} stroke={TRACK} strokeWidth={p.kind === 'plate' ? 3 : 2} />;
}

const Limb = ({ pts, color, width }) => <polyline points={pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;

function Person({ frame }) {
  const sk = skeletonOf(frame);
  const props = frame.props || [];
  const front = props.filter((p) => !BEHIND.has(p.kind));
  const far = frame.front ? NEAR : FAR; // 正面看，左右一樣深
  return (
    <g>
      {props.filter((p) => !front.includes(p)).map((p, i) => <Prop key={i} p={p} sk={sk} />)}
      <Limb pts={sk.armFar} color={far} width={4} />
      <Limb pts={sk.legFar} color={far} width={5.5} />
      <Limb pts={sk.torso} color={NEAR} width={frame.front ? 13 : 9} />
      <circle cx={sk.head[0][0]} cy={sk.head[0][1]} r="6.5" fill={NEAR} />
      <Limb pts={sk.legNear} color={NEAR} width={5.5} />
      <Limb pts={sk.armNear} color={NEAR} width={4} />
      {front.map((p, i) => <Prop key={i} p={p} sk={sk} />)}
    </g>
  );
}

/** 動作姿勢圖：從左到右是做的順序。沒有畫過的動作不顯示 */
export default function PoseDiagram({ id }) {
  const pose = poseOf(id);
  if (!pose) return null;
  const n = pose.frames.length;
  const cell = pose.frames.some((f) => f.wide) ? 136 : 112;
  const GROUND = heightOf(pose) + 2;
  const H = GROUND + (n > 1 ? 20 : 6);
  const W = cell * n;
  return (
    <div className={`flex gap-3 rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem] ${n > 2 ? 'flex-col-reverse gap-1.5 sm:flex-row sm:items-center sm:gap-3' : 'items-center'}`}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: `${[0, 7, 11.5, 13.5][n]}rem` }} className="block h-auto shrink-0 select-none" role="img" aria-label={`動作圖：${pose.title}`}>
        {!pose.frames[0].top && <line x1="2" y1={GROUND + 3} x2={W - 2} y2={GROUND + 3} stroke={LINE} strokeWidth="2" />}
        {pose.frames.map((f, i) => (
          <g key={i} data-frame={i + 1} transform={`translate(${cell * (i + 0.5)} ${GROUND})`}>
            <Person frame={f} />
            {f.label && <text x="-48" y="-92" fontSize="16" fontWeight="800" fill={TRACK}>{f.label}</text>}
          </g>
        ))}
        {pose.frames.slice(1).map((_, i) => (
          <path key={i} d={`M${cell * (i + 1) - 9} ${GROUND + 12}h18m-5 -5l5 5l-5 5`} fill="none" stroke={TRACK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      <p className="min-w-0 text-xs font-bold leading-relaxed text-ink sm:flex-1">{pose.title}</p>
    </div>
  );
}
