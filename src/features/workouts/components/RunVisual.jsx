import { LEVELS, runVisualOf, zoneHeight } from '../runVisual';

const FILL = { easy: 'bg-turf', steady: 'bg-sand', hard: 'bg-track' };
const INK = { easy: 'text-turf', steady: 'text-sand', hard: 'text-track' };
const ORDER = ['hard', 'steady', 'easy'];

/** 圖的標題列：左邊寫合計，右邊寫強度 */
function Header({ total, hint, level }) {
  return (
    <div className="flex items-end justify-between gap-2">
      <div className="flex items-baseline gap-2">
        {total.amount && <span className="font-scoreboard text-xl font-extrabold leading-none text-ink">{total.amount}</span>}
        {total.reps > 1 && <span className="font-bold text-muted">共 {total.reps} 趟</span>}
      </div>
      {level ? <span className={`font-bold ${INK[level]}`}>{LEVELS[level].talk}</span> : hint && <span className="text-muted">{hint}</span>}
    </div>
  );
}

/** 三個強度區的底線與名稱，所有跑步圖共用同一個高度刻度 */
function ZoneFrame({ height, labels = true, children }) {
  return (
    <div className="flex gap-1.5">
      {labels && (
        <div className="flex w-7 shrink-0 flex-col text-muted" style={{ height }} aria-hidden="true">
          {ORDER.map((id) => <span key={id} className="flex flex-1 items-center">{LEVELS[id].label}</span>)}
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <div className="absolute inset-x-0 top-0 flex flex-col" style={{ height }} aria-hidden="true">
          {ORDER.map((id) => <span key={id} className="flex-1 border-t border-dashed border-line first:border-t-0" />)}
        </div>
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}

/** 同一段連在一起的趟，標籤只寫一次；一組重複時每組各自成段 */
function segmentsOf(row) {
  const out = [];
  row.forEach((bar, i) => {
    const prev = row[i - 1];
    if (prev && prev.group === bar.group && !prev.setGap) out[out.length - 1].push(bar);
    else out.push([bar]);
  });
  return out;
}

function BarRow({ row, groups, height }) {
  const total = row.reduce((sum, b) => sum + b.weight + b.restWeight, 0) || 1;
  // 手機寬度約 280px；標籤放不下就不寫，上方文字已有完整內容
  const segments = segmentsOf(row).map((bars) => {
    const grow = bars.reduce((sum, b) => sum + b.weight + b.restWeight, 0);
    const { label } = groups[bars[0].group];
    return { bars, grow, label: (grow / total) * 280 >= label.length * 5.8 ? label : '' };
  });
  const labelled = segments.some((s) => s.label);
  return (
    <div className="flex min-w-0 items-end">
      {segments.map(({ bars, grow, label }, k) => (
        <div key={k} style={{ flexGrow: grow, flexBasis: 0 }} className={`min-w-0 ${bars[bars.length - 1].setGap ? 'mr-3' : ''}`}>
          <div className="flex items-end border-b-2 border-ink/70" style={{ height }}>
            {bars.map((b, i) => [
              <span
                key={`b${i}`}
                data-bar={b.level}
                style={{ flexGrow: b.weight, flexBasis: 0, height: `${Math.round(zoneHeight(b.level, (b.height - 14) / 26) * 100)}%` }}
                className={`mx-px min-w-[3px] max-w-14 rounded-t-[4px] ${FILL[b.level]}`}
              />,
              b.restWeight > 0 && (
                <span key={`r${i}`} style={{ flexGrow: b.restWeight, flexBasis: 0 }} className={`min-w-[2px] ${b.restFloat ? 'h-[14%] rounded-t-[2px] bg-turf/45' : 'h-0'}`} />
              ),
            ])}
          </div>
          {labelled && <div className="flex h-5 justify-center whitespace-nowrap font-mono text-[0.6875rem] font-bold leading-5 text-ink">{label}</div>}
        </div>
      ))}
    </div>
  );
}

function Bars({ visual }) {
  const { rows, groups, perSet, repeat, hidden, varied, total, talk } = visual;
  const single = rows.length === 1;
  const height = single ? 78 : 42;
  const notes = [varied && '越高越快', repeat > 1 && `整排重複 ${repeat} 組`, hidden > 0 && `還有 ${hidden} 趟沒畫`].filter(Boolean);
  return (
    <>
      <Header total={total} level={talk} hint="一塊是一趟" />
      <div className="space-y-1.5" role="img" aria-label={`節奏圖：${groups.map((g) => g.label).join('、')}`}>
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-1.5">
            {perSet && <span className="w-9 shrink-0 pb-4 font-bold text-muted">第{i + 1}組</span>}
            <div className="min-w-0 flex-1"><ZoneFrame height={height} labels={single}><BarRow row={row} groups={groups} height={height} /></ZoneFrame></div>
          </div>
        ))}
      </div>
      {notes.length > 0 && <div className="text-muted">{notes.join('；')}</div>}
    </>
  );
}

function Route({ visual }) {
  const { parts, total, talk } = visual;
  const sum = parts.reduce((n, p) => n + p.weight, 0);
  const height = 66;
  return (
    <>
      <Header total={{ ...total, reps: 0 }} level={talk} />
      <ZoneFrame height={height}>
        <div className="flex" role="img" aria-label={`路線圖：${parts.map((p) => `${LEVELS[p.level].label} ${p.size}`).join('、')}`}>
          {parts.map((p, i) => (
            <div key={i} style={{ flexGrow: Math.max(p.weight, sum * 0.16), flexBasis: 0 }} className="min-w-0 text-center">
              <div className="flex items-end border-b-2 border-ink/70" style={{ height }}>
                <div data-route={p.level} style={{ height: `${zoneHeight(p.level, 0.6) * 100}%` }} className={`mx-px w-full rounded-t-[4px] ${FILL[p.level]}`} />
              </div>
              <div className="font-mono font-bold leading-5 text-ink">{p.size}</div>
            </div>
          ))}
        </div>
      </ZoneFrame>
    </>
  );
}

/** Flying Run 的距離只算全速段；一般起跑整段都在加速 */
function SpeedCurve({ visual }) {
  const { fly, size, reps, sets, total } = visual;
  const label = { fontSize: 13, fontWeight: 700, textAnchor: 'middle' };
  const [a, b] = fly ? [120, 232] : [12, 232]; // 主要那一段的起訖
  const track = 'rgb(var(--bg-track))';
  const main = fly ? `M${a} 14H${b}` : `M${a} 72C52 40 120 16 ${b} 14`;
  return (
    <>
      <Header total={{ ...total, reps: 0 }} hint={sets > 1 ? `${sets} 組，每組 ${reps} 趟` : `${reps} 趟`} />
      <svg viewBox="0 0 340 98" className="mx-auto block h-auto w-full max-w-[460px]" role="img" aria-label={fly ? `速度曲線：先加速，全速 ${size}，再放鬆` : `速度曲線：起跑加速 ${size}，過終點再放鬆`}>
        <path d={`${main}V74H${a}Z`} fill={track} opacity="0.16" />
        {fly && <path d="M12 72C44 40 76 16 120 14V74H12Z" fill="rgb(var(--fg-sand))" opacity="0.12" />}
        <path d="M232 14C268 18 296 40 330 58V74H232Z" fill="rgb(var(--fg-turf))" opacity="0.12" />
        <line x1="6" y1="74" x2="334" y2="74" stroke="rgb(var(--fg-ink))" strokeWidth="2" opacity="0.7" />
        <g fill="none" strokeLinecap="round" strokeWidth="5">
          {fly && <path d="M12 72C44 40 76 16 116 14" stroke="rgb(var(--fg-sand))" />}
          <path d="M236 15C270 20 296 40 330 58" stroke="rgb(var(--fg-turf))" />
          <path d={main} stroke={track} strokeWidth="7" />
        </g>
        {(fly ? [a, b] : [b]).map((x) => <line key={x} x1={x} y1="14" x2={x} y2="74" stroke="rgb(var(--fg-ink))" strokeWidth="1.5" strokeDasharray="3 3" />)}
        <g fill="rgb(var(--fg-ink))">
          {fly && <text x="62" y="92" {...label}>慢慢加速</text>}
          <text x={fly ? 176 : 118} y="92" {...label}>{fly ? `全速 ${size}` : `起跑加速 ${size}`}</text>
          <text x="288" y="92" {...label}>放鬆</text>
        </g>
      </svg>
    </>
  );
}

/** 跑步區塊的小圖：節奏圖、長跑路線圖或短跑速度曲線；三種都用同一組顏色，越高越快 */
export default function RunVisual({ block, athlete = null }) {
  const visual = runVisualOf(block, athlete?.id ? athlete : null);
  if (!visual) return null;
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper px-2.5 py-2.5 text-[0.6875rem]">
      {visual.kind === 'bars' && <Bars visual={visual} />}
      {visual.kind === 'route' && <Route visual={visual} />}
      {visual.kind === 'speed' && <SpeedCurve visual={visual} />}
      {visual.kind === 'talk' && <span className={`font-bold ${INK[visual.talk]}`}>{LEVELS[visual.talk].talk}</span>}
    </div>
  );
}
