import { heightOf, poseOf, skeletonOf } from '../poseVisual';

const NEAR = 'rgb(var(--fg-ink))';
const FAR = 'rgb(var(--fg-muted))';
const LINE = 'rgb(var(--bd-line))';
const TRACK = 'rgb(var(--bg-track))';
const PROP = 'rgb(var(--bg-sand-tint))';

function Prop({ p, sk }) {
  const box = { fill: PROP, stroke: LINE, strokeWidth: 1.5 };
  if (p.kind === 'wall') return <rect x={p.x} y={-104} width="8" height="104" {...box} />;
  if (p.kind === 'box' || p.kind === 'bench' || p.kind === 'mat') return <rect x={p.x - p.w / 2} y={-p.h} width={p.w} height={p.h} rx={p.kind === 'box' ? 1 : 4} {...box} />;
  if (p.kind === 'bar') return <g stroke={TRACK}><circle cx={p.x} cy={-p.h} r="3" fill={TRACK} /><line x1={p.x} y1={-p.h} x2={p.x} y2="0" strokeWidth="1.5" strokeDasharray="3 3" /></g>;
  if (p.kind === 'hurdle') return <g stroke={TRACK} fill="none"><path d={`M${p.x} 0V${-p.h}`} strokeWidth="2.5" /><path d={`M${p.x - 5} ${-p.h}H${p.x + 5}`} strokeWidth="5" /></g>;
  const at = p.at === 'hip' ? sk.torso[0] : p.at === 'hand' ? sk.armNear[2] : [p.x, -p.h];
  return <circle data-prop={p.kind} cx={at[0]} cy={at[1]} r={p.r || 8} fill={PROP} stroke={TRACK} strokeWidth="2" />;
}

const Limb = ({ pts, color, width }) => <polyline points={pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;

function Person({ frame }) {
  const sk = skeletonOf(frame);
  const props = frame.props || [];
  const front = props.filter((p) => p.kind === 'plate' || p.kind === 'ball');
  return (
    <g>
      {props.filter((p) => !front.includes(p)).map((p, i) => <Prop key={i} p={p} sk={sk} />)}
      <Limb pts={sk.armFar} color={FAR} width={4} />
      <Limb pts={sk.legFar} color={FAR} width={5.5} />
      <Limb pts={sk.torso} color={NEAR} width={9} />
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
    <div className="flex items-center gap-3 rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: `${[0, 7, 11.5, 13.5][n]}rem` }} className="block h-auto shrink-0 select-none" role="img" aria-label={`動作圖：${pose.title}`}>
        <line x1="2" y1={GROUND + 3} x2={W - 2} y2={GROUND + 3} stroke={LINE} strokeWidth="2" />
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
      <p className="min-w-0 flex-1 text-xs font-bold leading-relaxed text-ink">{pose.title}</p>
    </div>
  );
}
