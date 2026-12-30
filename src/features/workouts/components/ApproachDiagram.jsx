import { approachVisualOf } from '../../../domain/workouts/approachVisual';
import Shoe, { FOOT_COLOR } from './Shoe';

const INK = 'rgb(var(--fg-ink))';
const LINE = 'rgb(var(--bd-line))';
const TRACK = 'rgb(var(--bg-track))';
const text = { fontSize: 13, fontWeight: 700 };

/** 跳高俯視小圖：左腳起跳從右側助跑，右腳起跳左右相反，和步點頁的圖同方向 */
function CurvePlan({ visual }) {
  const { points, start, feet, foot } = visual;
  const H = 150;
  const W = 132;
  const k = Math.min((H - 12) / (start[1] + 2.1), 13);
  const X = (x) => (foot === 'right' ? W - (52 + x * k) : 52 + x * k);
  const Y = (y) => 6 + (y + 1.5) * k;
  const all = [start, ...points];
  const last = points.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-32 shrink-0" role="img" aria-label={`跳高助跑俯視圖：${visual.label}`}>
      <rect x={Math.min(X(0), X(-3.6))} y={Y(-1.4)} width={3.6 * k} height={1.15 * k} fill="rgb(var(--bg-subtle))" stroke={LINE} />
      <line x1={X(0)} y1={Y(0)} x2={X(-3.6)} y2={Y(0)} stroke={TRACK} strokeWidth="2.5" />
      <circle cx={X(0)} cy={Y(0)} r="3" fill={INK} />
      <polyline points={all.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill="none" stroke={LINE} strokeWidth="2" />
      <rect x={X(start[0]) - 4} y={Y(start[1]) - 4} width="8" height="8" fill={INK} />
      {points.map(([x, y], i) => (
        <circle key={i} data-step={feet[i]} cx={X(x)} cy={Y(y)} r={i === last ? 6.5 : 4} fill={FOOT_COLOR[feet[i]]} />
      ))}
    </svg>
  );
}

/** 跳遠跑道，或跳高的直線助跑（沒有沙坑）。8 步以內畫腳印，更多畫點 */
function Runway({ visual }) {
  const { feet, count, pit, markAt } = visual;
  const end = pit ? 262 : 322;
  const from = count ? 14 : 110; // 不知道全程幾步時，前段用虛線帶過
  const dx = (end - 16 - from) / feet.length;
  return (
    <svg viewBox="0 0 340 76" className="mx-auto block h-auto w-full max-w-[460px]" role="img" aria-label={`助跑圖：${visual.label}`}>
      <rect x="6" y="18" width={end - 6} height="38" fill="rgb(var(--bg-subtle))" />
      {!count && <line x1="16" y1="37" x2={from} y2="37" stroke={INK} strokeWidth="2" strokeDasharray="5 5" opacity="0.5" />}
      {feet.map((f, i) => {
        const x = from + dx * (i + 1);
        const upper = f === 'L' || f === 'T';
        return feet.length <= 8 ? (
          <g key={i} data-step={f}><Shoe x={x - 2} y={upper ? 28 : 47} mirror={!upper} scale={Math.min(0.85, dx / 34)} color={FOOT_COLOR[f]} /></g>
        ) : (
          <circle key={i} data-step={f} cx={x} cy={upper ? 29 : 46} r="4" fill={FOOT_COLOR[f]} />
        );
      })}
      {markAt !== null && markAt !== undefined && (
        <>
          <line x1={from + (end - 16 - from) * markAt} y1="13" x2={from + (end - 16 - from) * markAt} y2="60" stroke="rgb(var(--fg-turf))" strokeWidth="2.5" />
          <text x={from + (end - 16 - from) * markAt} y="11" textAnchor="middle" fill="rgb(var(--fg-turf))" {...text}>標記</text>
        </>
      )}
      <rect x={end} y="15" width="5" height="44" fill={TRACK} />
      <text x={end + 2} y="73" textAnchor={pit ? 'middle' : 'end'} fill={INK} {...text}>{pit ? '起跳板' : '起跳'}</text>
      {pit && (
        <>
          <rect x={end + 14} y="13" width="58" height="48" fill="rgb(var(--bg-sand-tint))" stroke={LINE} />
          <text x={end + 43} y="42" textAnchor="middle" fill={INK} {...text}>沙坑</text>
        </>
      )}
    </svg>
  );
}

/** 三級跳：助跑最後幾步 → 起跳板 → 同腳、換腳、雙腳落坑 */
function TriplePhases({ visual }) {
  const { feet, landings, count } = visual;
  const board = 132;
  const from = count && count <= 6 ? 8 : 34;
  const dx = (board - 8 - from) / feet.length;
  const spots = [board + 2, 192, 252, 306];
  const side = (f) => (f === 'L' || f === 'T' ? 'upper' : 'lower');
  const names = ['單腳跳', '跨步跳', '跳躍'];
  return (
    <svg viewBox="0 0 340 112" className="mx-auto block h-auto w-full max-w-[460px]" role="img" aria-label={`三級跳助跑圖：${visual.label}，單腳跳、跨步跳、跳躍`}>
      <rect x="4" y="44" width="268" height="46" fill="rgb(var(--bg-subtle))" />
      <rect x="274" y="40" width="62" height="54" fill="rgb(var(--bg-sand-tint))" stroke={LINE} />
      {from > 8 && <line x1="8" y1="67" x2={from} y2="67" stroke={INK} strokeWidth="2" strokeDasharray="4 4" opacity="0.5" />}
      {feet.map((f, i) => <circle key={i} data-step={f} cx={from + dx * (i + 0.6)} cy={side(f) === 'upper' ? 57 : 77} r="4" fill={FOOT_COLOR[f]} />)}
      <rect x={board - 2} y="41" width="5" height="52" fill={TRACK} />
      {names.map((name, i) => {
        const mid = (spots[i] + spots[i + 1]) / 2;
        return (
          <g key={name}>
            <path d={`M${spots[i] + 3} 38Q${mid} 6 ${spots[i + 1] - 3} 38`} fill="none" stroke={FOOT_COLOR[landings[i]]} strokeWidth="2.5" />
            <text x={mid} y="13" textAnchor="middle" fill={INK} {...text}>{name}</text>
          </g>
        );
      })}
      {landings.map((f, i) => (
        <g key={i} data-landing={f}>
          {(f === 'B' || side(f) === 'upper') && <Shoe x={spots[i + 1]} y={f === 'B' ? 58 : 57} scale={1.15} color={FOOT_COLOR[f]} />}
          {(f === 'B' || side(f) === 'lower') && <Shoe x={spots[i + 1]} y={77} mirror scale={1.15} color={FOOT_COLOR[f]} />}
        </g>
      ))}
      <text x={board} y="108" textAnchor="middle" fill={INK} {...text}>起跳板</text>
      <text x="305" y="108" textAnchor="middle" fill={INK} {...text}>沙坑</text>
    </svg>
  );
}

/** 跳高、跳遠、三級跳技術動作的助跑小圖；沒填助跑步數就不顯示 */
export default function ApproachDiagram({ item, block, athlete = null }) {
  const visual = approachVisualOf(item, block, athlete);
  if (!visual) return null;
  const legend = visual.foot ? `${visual.foot === 'left' ? '左' : '右'}腳起跳；藍色左腳、橘色右腳` : '填了選手的起跳腳，圖會分左右';
  const info = (
    <div className="min-w-0 space-y-0.5">
      <div className="text-sm font-extrabold text-ink">{visual.label}{visual.drawn && <span className="ml-1 text-[0.6875rem] font-normal text-muted">圖畫 {visual.drawn} 步</span>}</div>
      {visual.split && <div className="font-bold text-ink">{visual.split}</div>}
      {visual.notes.map((n) => <div key={n} className="font-bold text-ink">{n}</div>)}
      <div className="text-muted">{legend}</div>
      {visual.missing && athlete?.id && <div className="text-sand">還沒存步點，圖是示意</div>}
    </div>
  );
  return (
    <div className={`rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem] ${visual.kind === 'curve' ? 'flex items-center gap-3' : 'space-y-1'}`}>
      {visual.kind === 'curve' && <CurvePlan visual={visual} />}
      {visual.kind === 'runway' && <Runway visual={visual} />}
      {visual.kind === 'triple' && <TriplePhases visual={visual} />}
      {info}
    </div>
  );
}
