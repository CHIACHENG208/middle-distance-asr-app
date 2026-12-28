import { drillVisualOf } from '../drillVisual';
import Shoe, { FOOT_COLOR } from './Shoe';

const INK = 'rgb(var(--fg-ink))';
const MUTED = 'rgb(var(--fg-muted))';
const LINE = 'rgb(var(--bd-line))';
const LANE = 'rgb(var(--bg-subtle))';
const TRACK = 'rgb(var(--bg-track))';
const TURF = 'rgb(var(--fg-turf))';
const W = 340;
const text = { fontSize: 12, fontWeight: 700 };
const Svg = ({ h, label, children }) => (
  <svg viewBox={`0 0 ${W} ${h}`} className="mx-auto block h-auto w-full max-w-[460px] select-none" role="img" aria-label={`場地圖：${label}`}>{children}</svg>
);
const Label = ({ x, y, children, fill = INK, anchor = 'middle' }) => <text x={x} y={y} textAnchor={anchor} fill={fill} {...text}>{children}</text>;
const Arrow = ({ x1, x2, y, color = INK }) => (
  <g stroke={color} strokeWidth="2" fill="none"><line x1={x1} y1={y} x2={x2} y2={y} /><path d={`M${x2 - 6} ${y - 4}L${x2} ${y}L${x2 - 6} ${y + 4}`} /></g>
);

/** 俯視跑道，距離照比例 */
function Hurdles({ visual }) {
  const { hurdles, feet, end, stepLabels, focusFrom, noStart } = visual;
  const X = (m) => 14 + (m / end) * (W - 24);
  const r = feet.length > 24 ? 2.8 : feet.length > 14 ? 3.4 : 4.2;
  return (
    <Svg h={92} label={visual.title}>
      <rect x="6" y="24" width={W - 12} height="44" fill={LANE} />
      {!noStart && <><line x1={X(0)} y1="22" x2={X(0)} y2="70" stroke={INK} strokeWidth="2.5" /><Label x={X(0) - 6} y={86} anchor="start">起點</Label></>}
      {stepLabels?.first && <Label x={(X(0) + X(hurdles[0])) / 2} y={16}>{stepLabels.first}</Label>}
      {stepLabels?.between && hurdles.slice(1).map((h, i) => <Label key={h} x={(X(hurdles[i]) + X(h)) / 2} y={16}>{hurdles.length > 4 ? stepLabels.between.replace(' 步', '') : stepLabels.between}</Label>)}
      {feet.map((s, i) => <circle key={i} data-step={s.f} cx={X(s.x)} cy={s.f === 'T' ? 39 : 53} r={r} fill={FOOT_COLOR[s.f]} />)}
      {hurdles.map((h, i) => {
        const focus = focusFrom && i + 1 >= focusFrom;
        return (
          <g key={h} data-hurdle={i + 1}>
            <line x1={X(h)} y1="26" x2={X(h)} y2="66" stroke={TRACK} strokeWidth={focus ? 6 : 3.5} />
            <Label x={X(h)} y={86} fill={focus ? 'rgb(var(--fg-track))' : INK}>{i + 1}</Label>
          </g>
        );
      })}
    </Svg>
  );
}

/** 一步一步跨過欄架：走欄、側欄、Wicket */
function Over({ visual }) {
  const { mode } = visual;
  const n = mode === 'side' ? 4 : 6;
  const gap = 292 / (n - 1);
  const xs = Array.from({ length: n }, (_, i) => 24 + gap * i);
  const mids = xs.slice(1).map((x, i) => (x + xs[i]) / 2);
  return (
    <Svg h={84} label={visual.title}>
      <rect x="4" y="8" width={W - 8} height="56" fill={LANE} />
      {xs.map((x) => <line key={x} data-hurdle x1={x} y1="12" x2={x} y2="60" stroke={TRACK} strokeWidth={mode === 'wicket' ? 2.5 : 4} />)}
      {mode === 'side'
        ? mids.map((x) => (
          <g key={x}>
            {/* 往右側走：右腳先過，左腳跟上；腳尖朝上 */}
            <g transform={`translate(${x - 15} 40) rotate(-90)`}><Shoe x={0} y={0} color={FOOT_COLOR.L} /></g>
            <g transform={`translate(${x + 15} 40) rotate(-90)`}><Shoe x={0} y={0} mirror color={FOOT_COLOR.R} /></g>
          </g>
        ))
        : mids.map((x, i) => <g key={x} data-step={i % 2 ? 'R' : 'L'}><Shoe x={x} y={i % 2 ? 47 : 25} mirror={i % 2 === 1} scale={1.15} color={FOOT_COLOR[i % 2 ? 'R' : 'L']} /></g>)}
      <Arrow x1={130} x2={210} y={75} color={MUTED} />
    </Svg>
  );
}

function LeadTrail({ visual }) {
  const xs = [118, 208, 298];
  const row = (y, name, over) => {
    const path = over === 'S' ? y + 44 : y + 8;
    const legY = over === 'S' ? y + 32 : y + 20;
    return (
      <g key={name}>
        <Label x={6} y={y + 30} anchor="start">{name}</Label>
        {xs.map((x) => <line key={x} data-hurdle x1={x} y1={y + 14} x2={x} y2={y + 38} stroke={TRACK} strokeWidth="4" />)}
        <line x1="66" y1={path} x2="334" y2={path} stroke={LINE} strokeWidth="2" strokeDasharray="4 4" />
        {xs.map((x) => (
          <g key={x}>
            <path d={`M${x - 26} ${path}Q${x} ${legY - (over === 'S' ? 8 : -8)} ${x + 26} ${path}`} fill="none" stroke={FOOT_COLOR[over]} strokeWidth="2.5" />
            <circle data-step={over} cx={x + 26} cy={path} r="5" fill={FOOT_COLOR[over]} />
            <circle cx={x - 26} cy={path} r="5" fill={FOOT_COLOR[over === 'S' ? 'T' : 'S']} />
          </g>
        ))}
      </g>
    );
  };
  return <Svg h={118} label={visual.title}>{row(2, '練領腿', 'S')}{row(62, '練跟腿', 'T')}</Svg>;
}

/** 俯視的人：肩膀、頭，手往前或往後伸 */
function Runner({ x, y, color, reach = 0, hand = 1 }) {
  return (
    <g data-runner>
      {reach !== 0 && <line x1={x} y1={y + 9 * hand} x2={x + reach} y2={y + 9 * hand} stroke={color} strokeWidth="4" strokeLinecap="round" />}
      <ellipse cx={x} cy={y} rx="6" ry="13" fill={color} opacity="0.55" />
      <circle cx={x} cy={y} r="6" fill={color} />
    </g>
  );
}
const Baton = ({ x, y }) => <line data-baton x1={x - 8} y1={y} x2={x + 8} y2={y} stroke={TRACK} strokeWidth="5" strokeLinecap="round" />;
const GIVER = FOOT_COLOR.L;
const TAKER = FOOT_COLOR.R;

/** 往右跑：畫面下方是右手邊。給的人右手、接的人左手，所以接的人往右手邊錯開 */
function Pass({ visual }) {
  return (
    <Svg h={92} label={visual.title}>
      <rect x="4" y="6" width={W - 8} height="64" fill={LANE} />
      <Runner x={128} y={26} color={GIVER} reach={36} hand={1} />
      <Runner x={212} y={46} color={TAKER} reach={-36} hand={-1} />
      <Baton x={170} y={36} />
      {visual.moving && <><Arrow x1={78} x2={108} y={26} color={GIVER} /><Arrow x1={232} x2={262} y={46} color={TAKER} /></>}
      <Label x={128} y={86} fill={GIVER}>給棒</Label>
      <Label x={212} y={86} fill={TAKER}>接棒</Label>
    </Svg>
  );
}

function Zone({ visual }) {
  const X = (m) => 82 + (m / 30) * 240;
  return (
    <Svg h={104} label={visual.title}>
      <rect x="4" y="26" width={W - 8} height="46" fill={LANE} />
      <rect x={X(0)} y="26" width={X(30) - X(0)} height="46" fill="rgb(var(--bg-sand-tint))" stroke={LINE} />
      <Label x={X(12)} y={17}>接力區 30m</Label>
      <line x1={X(20)} y1="26" x2={X(20)} y2="72" stroke={INK} strokeWidth="1.5" strokeDasharray="4 3" />
      <line x1="22" y1="26" x2="22" y2="72" stroke={TURF} strokeWidth="4" />
      <Label x={22} y={88} fill={TURF}>記號</Label>
      <Arrow x1={30} x2={X(0) - 18} y={62} color={TURF} />
      <Runner x={X(0) + 10} y={49} color={TAKER} />
      <Label x={X(0) + 6} y={88} fill={TAKER}>接棒</Label>
      <Label x={X(20)} y={88} fill={MUTED}>中線</Label>
      <Arrow x1={X(0) + 24} x2={X(25) - 14} y={49} color={TAKER} />
      <Baton x={X(25)} y={49} />
      <Label x={X(25)} y={102} fill="rgb(var(--fg-track))">給棒</Label>
    </Svg>
  );
}

function Zone400({ visual }) {
  const X = (m) => 170 + m * 11;
  return (
    <Svg h={116} label={visual.title}>
      <rect x="4" y="22" width={W - 8} height="70" fill={LANE} />
      <rect x={X(-10)} y="22" width={X(10) - X(-10)} height="70" fill="rgb(var(--bg-sand-tint))" stroke={LINE} />
      <Label x={X(0)} y={14}>接力區 20m</Label>
      <line x1={X(0)} y1="22" x2={X(0)} y2="92" stroke={INK} strokeWidth="1.5" strokeDasharray="4 3" />
      {[1, 2, 3].map((n, i) => (
        <g key={n}>
          <circle data-runner cx={X(-7)} cy={35 + i * 22} r="9" fill={TAKER} />
          <text x={X(-7)} y={39.5 + i * 22} textAnchor="middle" fill="rgb(var(--bg-paper))" {...text}>{n}</text>
        </g>
      ))}
      <Label x={8} y={39} anchor="start">內側</Label>
      <Label x={8} y={87} anchor="start">外側</Label>
      <Arrow x1={X(-4)} x2={X(5)} y={57} color={TAKER} />
      <Label x={X(0)} y={108} fill={MUTED}>中線</Label>
    </Svg>
  );
}

/** 逆時針跑，圓心在內側 */
function Bend({ visual }) {
  const C = [170, 214];
  const P = (r, deg) => [C[0] + r * Math.sin((deg * Math.PI) / 180), C[1] - r * Math.cos((deg * Math.PI) / 180)];
  const arc = (r) => { const [a, b] = P(r, -46); const [c, d] = P(r, 46); return `M${a} ${b}A${r} ${r} 0 0 1 ${c} ${d}`; };
  const [gx, gy] = P(162, 13);
  const [tx, ty] = P(182, -11);
  const [bx, by] = P(172, 1);
  const [ax, ay] = P(172, -27);
  const [hx, hy] = P(172, -37);
  const [g1x, g1y] = P(171, 12);
  const [t1x, t1y] = P(173, -10);
  return (
    <Svg h={112} label={visual.title}>
      <path d={arc(172)} fill="none" stroke={LANE} strokeWidth="52" />
      <path d={arc(198)} fill="none" stroke={LINE} strokeWidth="2" />
      <path d={arc(146)} fill="none" stroke={INK} strokeWidth="2.5" />
      <line x1={g1x} y1={g1y} x2={bx} y2={by} stroke={GIVER} strokeWidth="4" strokeLinecap="round" />
      <line x1={t1x} y1={t1y} x2={bx} y2={by} stroke={TAKER} strokeWidth="4" strokeLinecap="round" />
      <circle data-runner="give" cx={gx} cy={gy} r="9" fill={GIVER} />
      <circle data-runner="take" cx={tx} cy={ty} r="9" fill={TAKER} />
      <Baton x={bx} y={by} />
      <Label x={gx + 28} y={gy + 6} fill={GIVER}>給棒</Label>
      <Label x={tx - 32} y={ty + 6} fill={TAKER}>接棒</Label>
      <Label x={170} y={92}>內側</Label>
      <g data-direction stroke={MUTED} strokeWidth="2" fill="none">
        <path d={`M${ax} ${ay}A172 172 0 0 0 ${hx} ${hy}`} />
        <path d="M6 -5L0 0L6 5" transform={`translate(${hx} ${hy}) rotate(-36)`} />
      </g>
    </Svg>
  );
}

const KIND = { hurdles: Hurdles, over: Over, leadtrail: LeadTrail, pass: Pass, zone: Zone, zone400: Zone400, bend: Bend };

/** 跨欄、接力、小欄架動作的場地圖；其他動作不顯示 */
export default function DrillDiagram({ item, block = null, athlete = null }) {
  const visual = drillVisualOf(item, block, athlete);
  if (!visual) return null;
  const Draw = KIND[visual.kind];
  return (
    <div className="space-y-1 rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      <Draw visual={visual} />
      <div className="space-y-0.5">
        <div className="text-sm font-extrabold text-ink">{visual.title}</div>
        {visual.notes.map((n) => <div key={n} className="font-bold text-ink">{n}</div>)}
        {visual.legend && <div className="text-muted">{visual.legend}</div>}
      </div>
    </div>
  );
}
