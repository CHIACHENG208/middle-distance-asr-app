import { LEVELS, runVisualOf } from '../runVisual';

const FILL = { easy: 'bg-turf', steady: 'bg-sand', hard: 'bg-track' };
const INK = { easy: 'text-turf', steady: 'text-sand', hard: 'text-track' };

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

function BarRow({ row, groups }) {
  const total = row.reduce((sum, b) => sum + b.weight + b.restWeight, 0) || 1;
  // 手機寬度約 300px；標籤放不下就不寫，上方文字已有完整內容
  const segments = segmentsOf(row).map((bars) => {
    const grow = bars.reduce((sum, b) => sum + b.weight + b.restWeight, 0);
    const { label } = groups[bars[0].group];
    return { bars, grow, label: (grow / total) * 300 >= label.length * 7 ? label : '' };
  });
  const labelled = segments.some((s) => s.label);
  return (
    <div className="flex min-w-0 flex-1 items-end">
      {segments.map(({ bars, grow, label }, k) => (
        <div key={k} style={{ flexGrow: grow, flexBasis: 0 }} className={`min-w-0 ${bars[bars.length - 1].setGap ? 'mr-3' : ''}`}>
          <div className="flex h-10 items-end gap-px">
            {bars.map((b, i) => [
              <span key={`b${i}`} data-bar={b.level} style={{ flexGrow: b.weight, flexBasis: 0, height: b.height }} className={`min-w-[2px] rounded-t-[2px] ${FILL[b.level]}`} />,
              b.restWeight > 0 && (
                <span key={`r${i}`} style={{ flexGrow: b.restWeight, flexBasis: 0 }} className={`min-w-[2px] ${b.restFloat ? 'h-2 bg-turf/50' : 'h-1 bg-line'}`} />
              ),
            ])}
          </div>
          {labelled && <div className="h-4 overflow-hidden whitespace-nowrap text-center font-mono text-[0.6875rem] font-bold leading-4 text-ink">{label}</div>}
        </div>
      ))}
    </div>
  );
}

function Bars({ visual }) {
  const { rows, groups, perSet, repeat, hidden, varied } = visual;
  return (
    <div className="space-y-1" role="img" aria-label={`節奏條：${groups.map((g) => g.label).join('、')}`}>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          {perSet && <span className="w-9 shrink-0 pb-4 text-muted">第{i + 1}組</span>}
          <BarRow row={row} groups={groups} />
        </div>
      ))}
      <div className="text-muted">
        一塊是一趟{varied ? '，越高越快' : ''}{repeat > 1 ? `；整排重複 ${repeat} 組` : ''}{hidden ? `；還有 ${hidden} 趟沒畫` : ''}
      </div>
    </div>
  );
}

function Route({ parts }) {
  const total = parts.reduce((sum, p) => sum + p.weight, 0);
  return (
    <div className="flex gap-0.5" role="img" aria-label={`路線條：${parts.map((p) => `${LEVELS[p.level].label} ${p.size}`).join('、')}`}>
      {parts.map((p, i) => (
        <div key={i} style={{ flexGrow: Math.max(p.weight, total * 0.14), flexBasis: 0 }} className="min-w-0 text-center font-bold">
          <div data-route={p.level} className={`h-3 rounded-[2px] ${FILL[p.level]}`} />
          <div className={`mt-0.5 ${INK[p.level]}`}>{LEVELS[p.level].label}</div>
          <div className="font-mono text-ink">{p.size}</div>
        </div>
      ))}
    </div>
  );
}

/** 飛躍跑的距離只算全速段；一般起跑整段都在加速 */
function SpeedCurve({ visual }) {
  const { fly, size, reps, sets } = visual;
  const label = { fontSize: 13, fontWeight: 700, textAnchor: 'middle' };
  return (
    <div>
      <svg viewBox="0 0 340 74" className="mx-auto block h-auto w-full max-w-[460px]" role="img" aria-label={fly ? `速度曲線：先加速，全速 ${size}，再放鬆` : `速度曲線：起跑加速 ${size}，過終點再放鬆`}>
        {fly ? (
          <>
            <path d="M6 52C40 22 70 8 116 6V52Z" fill="rgb(var(--fg-sand))" opacity="0.45" />
            <rect x="118" y="6" width="112" height="46" fill="rgb(var(--bg-track))" />
            <path d="M232 6C270 8 300 24 334 38V52H232Z" fill="rgb(var(--fg-turf))" opacity="0.4" />
          </>
        ) : (
          <>
            <path d="M6 52C40 26 110 8 230 6V52Z" fill="rgb(var(--bg-track))" />
            <path d="M232 6C270 8 300 24 334 38V52H232Z" fill="rgb(var(--fg-turf))" opacity="0.4" />
          </>
        )}
        <g fill="rgb(var(--fg-ink))">
          {fly && <text x="66" y="69" {...label}>慢慢加速</text>}
          <text x={fly ? 174 : 118} y="69" {...label}>{fly ? `全速 ${size}` : `起跑加速 ${size}`}</text>
          <text x="284" y="69" {...label}>放鬆</text>
        </g>
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
        <span>共 {reps * sets} 趟</span>
        {reps * sets <= 20 && Array.from({ length: sets }, (_, s) => (
          <span key={s} className="flex gap-1" aria-hidden="true">
            {Array.from({ length: reps }, (_, r) => <span key={r} className="h-2.5 w-2.5 rounded-full border-2 border-track" />)}
          </span>
        ))}
      </div>
    </div>
  );
}

function TalkMeter({ level }) {
  return (
    <div className="flex gap-0.5 text-center" role="img" aria-label={`跑的時候${LEVELS[level].talk}`}>
      {Object.entries(LEVELS).map(([id, { talk }]) => (
        <span key={id} className={`flex-1 rounded-[2px] px-1 py-1 ${id === level ? `${FILL[id]} font-bold text-white` : 'bg-subtle text-muted'}`}>{talk}</span>
      ))}
    </div>
  );
}

/** 跑步區塊的小圖：節奏條、長跑路線條或短跑速度曲線，加上能不能講話 */
export default function RunVisual({ block, athlete = null }) {
  const visual = runVisualOf(block, athlete?.id ? athlete : null);
  if (!visual) return null;
  return (
    <div className="space-y-2 rounded-xs border border-line bg-paper px-2.5 py-2 text-[0.6875rem]">
      {visual.kind === 'bars' && <Bars visual={visual} />}
      {visual.kind === 'route' && <Route parts={visual.parts} />}
      {visual.kind === 'speed' && <SpeedCurve visual={visual} />}
      {visual.talk && <TalkMeter level={visual.talk} />}
    </div>
  );
}
