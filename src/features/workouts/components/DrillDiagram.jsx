import { drillVisualOf } from '../drillVisual';
import Shoe, { FOOT_COLOR } from './Shoe';

const INK = 'rgb(var(--fg-ink))';
const MUTED = 'rgb(var(--fg-muted))';
const LINE = 'rgb(var(--bd-line))';
const LANE = 'rgb(var(--bg-subtle))';
const TRACK = 'rgb(var(--bg-track))';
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

/** 一步一步跨過欄架：走欄、側欄、連續跳、圓盤、Wicket */
function Over({ visual }) {
  const { mode } = visual;
  const n = mode === 'side' ? 4 : 6;
  const gap = 292 / (n - 1);
  const xs = Array.from({ length: n }, (_, i) => 24 + gap * i);
  const mids = xs.slice(1).map((x, i) => (x + xs[i]) / 2);
  return (
    <Svg h={84} label={visual.title}>
      <rect x="4" y="8" width={W - 8} height="56" fill={LANE} />
      {xs.map((x) => mode === 'disc' ? <ellipse key={x} data-disc cx={x} cy="36" rx="5" ry="9" fill={TRACK} /> : <line key={x} data-hurdle x1={x} y1="12" x2={x} y2="60" stroke={TRACK} strokeWidth={mode === 'wicket' || mode === 'single' ? 2.5 : 4} />)}
      {mode === 'side'
        ? mids.map((x) => (
          <g key={x}>
            {/* 往右側走：右腳先過，左腳跟上；腳尖朝上 */}
            <g transform={`translate(${x - 15} 40) rotate(-90)`}><Shoe x={0} y={0} color={FOOT_COLOR.L} /></g>
            <g transform={`translate(${x + 15} 40) rotate(-90)`}><Shoe x={0} y={0} mirror color={FOOT_COLOR.R} /></g>
          </g>
        ))
        : mode === 'both' || mode === 'single' ? mids.map((x) => (
          <g key={x} data-step={mode === 'both' ? 'B' : 'L'}>
            <Shoe x={x} y={mode === 'both' ? 26 : 36} scale={1.15} color={mode === 'both' ? FOOT_COLOR.B : FOOT_COLOR.L} />
            {mode === 'both' && <Shoe x={x} y={46} mirror scale={1.15} color={FOOT_COLOR.B} />}
          </g>
        )) : mids.map((x, i) => <g key={x} data-step={i % 2 ? 'R' : 'L'}><Shoe x={x} y={i % 2 ? 47 : 25} mirror={i % 2 === 1} scale={1.15} color={FOOT_COLOR[i % 2 ? 'R' : 'L']} /></g>)}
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

/** 跳高弧線跑：俯視，圓心在下面 */
function Arc({ visual }) {
  return (
    <Svg h={104} label={visual.title}>
      <path d="M90 92A80 80 0 0 1 250 92" fill="none" stroke={LANE} strokeWidth="22" />
      <path data-path d="M90 92A80 80 0 0 1 250 92" fill="none" stroke={TRACK} strokeWidth="3" />
      <path d="M244 84L250 93L256 84" fill="none" stroke={TRACK} strokeWidth="3" />
      <circle cx="170" cy="92" r="3.5" fill={INK} />
      <line x1="170" y1="92" x2="226" y2="36" stroke={MUTED} strokeWidth="1.5" strokeDasharray="4 3" />
      <Label x={170} y={82}>圓心</Label>
      <Label x={90} y={103} fill={MUTED} anchor="end">起點　</Label>
    </Svg>
  );
}

const KIND = { hurdles: Hurdles, over: Over, leadtrail: LeadTrail, arc: Arc };

/** 跨欄、小欄架、圓盤動作的場地圖；其他動作不顯示 */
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
