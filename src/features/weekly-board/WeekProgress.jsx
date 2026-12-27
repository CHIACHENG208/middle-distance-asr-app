import { useState } from 'react';
import { AlertTriangle, Check, ChevronDown } from 'lucide-react';
import { isKey } from '../../engine/core/periodization/weekPlanner';
import { titleOfItems } from '../../engine/core/periodization/suggestions';
import { getAssignmentsForWeek, shiftWeekStart } from '../../utils/weeklySheetsEngine';

const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function Bar({ value, total, label }) {
  return (
    <span role="img" aria-label={label} className="relative block h-2 overflow-hidden rounded-xs bg-subtle">
      <span className="absolute inset-y-0 left-0 rounded-r-sm bg-turf" style={{ width: `${pct(value, total)}%` }} />
    </span>
  );
}

/** 全隊：各組有幾個人這週已經有課表 */
function TeamPart({ groups, athletes, assignedTo, assignments, weekStart, onPick, onWeek }) {
  const rows = groups.map((g) => {
    const members = athletes.filter((a) => (a.groupId || 'distance') === g.id);
    return { ...g, members, left: members.filter((a) => !assignedTo.has(a.id)) };
  }).filter((r) => r.members.length);
  const ids = new Set(athletes.map((a) => a.id));
  const next = [1, 2, 3].map((n) => {
    const week = shiftWeekStart(weekStart, n);
    return { week, done: [...getAssignmentsForWeek(assignments, week).keys()].filter((id) => ids.has(id)).length };
  });
  return (
    <div>
      <h3 className="mb-2 font-bold text-ink">各組已發布</h3>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" disabled={!r.left.length} onClick={() => onPick(r.left.map((a) => a.id))} title={r.left.length ? `勾選這組還沒排的 ${r.left.length} 人` : '這組都排好了'} className="grid min-h-9 w-full grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-left">
              <span className="truncate text-ink">{r.name}</span>
              <Bar value={r.members.length - r.left.length} total={r.members.length} label={`${r.name} ${r.members.length - r.left.length}／${r.members.length} 人`} />
              <span className="min-w-[3.25rem] text-right font-mono text-ink">{r.members.length - r.left.length}<span className="text-muted">/{r.members.length}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-2 text-muted">往後
        {next.map((n) => <button key={n.week} type="button" onClick={() => onWeek(n.week)} className="min-h-9 rounded-xs border border-line px-2 text-ink hover:border-track">{n.week.slice(5).replace('-', '/')} <span className="font-mono text-muted">{n.done}/{athletes.length}</span></button>)}
      </div>
    </div>
  );
}

/** 這份課表走到哪一步 */
function SheetPart({ steps, onStep }) {
  return (
    <div>
      <h3 className="mb-2 font-bold text-ink">這份課表</h3>
      <ol className="space-y-1">
        {steps.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => onStep(s.id)} className="flex min-h-9 w-full items-center gap-2 text-left">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-xs border font-mono font-bold ${s.warn ? 'border-track bg-track-tint text-track' : s.done ? 'border-turf bg-turf text-white' : 'border-line bg-surface text-muted'}`}>{s.warn ? <AlertTriangle className="h-3 w-3" /> : s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className={s.done && !s.warn ? 'text-ink' : 'font-bold text-ink'}>{s.label}</span>
              <span className={`ml-auto text-right ${s.warn ? 'font-bold text-track' : 'text-muted'}`}>{s.note}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 每天主課幾分鐘。深色是高強度，課名寫在下面，不用只靠顏色看 */
function DayPart({ days }) {
  const max = Math.max(40, ...days.map((d) => d.total));
  if (!days.some((d) => d.total)) return <p className="text-sm text-muted sm:col-span-2">排了主課，這裡會畫出每天練幾分鐘。</p>;
  return (
    <div className="sm:col-span-2">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">每天主課幾分鐘</h3>
        <span className="flex gap-3 text-muted"><span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-[2px] bg-track" />高強度</span><span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-[2px] bg-muted/40" />其他</span></span>
      </div>
      <ul className="grid grid-cols-7 gap-1.5 sm:gap-3">
        {days.map((d, i) => {
          const rest = d.total - d.hard;
          return (
            <li key={DAYS[i]} title={`週${DAYS[i]}：高強度 ${d.hard} 分，其他 ${rest} 分`} className="flex min-w-0 flex-col items-center">
              <span className="flex h-32 w-full flex-col items-center justify-end border-b border-line sm:h-40">
                {d.total > 0 && <span className="mb-1 font-scoreboard text-lg font-bold leading-none tabular-nums text-ink">{d.total}</span>}
                {rest > 0 && <span className="w-full max-w-[3.5rem] rounded-t-[4px] bg-muted/40" style={{ height: `${(rest / max) * 84}%` }} />}
                {d.hard > 0 && <span className={`w-full max-w-[3.5rem] bg-track ${rest > 0 ? 'border-t-2 border-surface' : 'rounded-t-[4px]'}`} style={{ height: `${(d.hard / max) * 84}%` }} />}
              </span>
              <span className={`mt-1.5 text-sm font-bold ${d.total ? 'text-ink' : 'text-muted'}`}>{DAYS[i]}</span>
              <span className="line-clamp-3 hidden w-full break-words text-center leading-snug text-muted sm:block">{d.names.join('、')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const OPEN_KEY = 'mdjh_week_progress_open';
/** 電腦預設展開、手機預設收起；改過就記住 */
function startOpen() {
  try {
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved) return saved === '1';
  } catch {
    /* 讀不到就用預設 */
  }
  return typeof window === 'undefined' || window.innerWidth >= 1024;
}

/** 開課進度：全隊幾人有課表、這份排到哪、每天練多久。手機預設收成一行 */
export default function WeekProgress({ planner, plan, picked, published, groups, athletes, assignedTo, assignments, weekStart, onPick, onWeek, onStep }) {
  const [open, setOpen] = useState(startOpen);
  const toggle = () => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '0' : '1');
    } catch {
      /* 無痕模式不記也沒關係 */
    }
    setOpen(!open);
  };
  const { slots, contents } = planner.board;
  const days = DAYS.map((_, day) => {
    const own = slots.map((s, i) => i).filter((i) => slots[i].day === day);
    const items = own.flatMap((i) => contents[i]);
    const hard = Math.round(items.filter(isKey).reduce((a, o) => a + (o.minutes || 0), 0));
    const names = own.filter((i) => contents[i].length).map((i) => titleOfItems(contents[i]));
    return { hard, names, total: Math.max(hard, Math.round(items.reduce((a, o) => a + (o.minutes || 0), 0))) };
  });
  const filled = (plan.days || []).reduce((n, d, day) => n + (d.sessions || []).filter((s) => slots.some((x, i) => x.day === day && x.id === s.id && (contents[i].length || x.hasCoachText))).length, 0);
  const clash = planner.notes.filter((n) => n.level === 3).length;
  const steps = [
    { id: 'athletes', label: '選手', done: picked.length > 0, note: picked.length ? `${picked.length} 人` : '還沒選' },
    { id: 'board', label: '課表內容', done: filled > 0, note: filled ? `${filled} 堂` : '還沒排' },
    { id: 'suggest', label: '間隔與強度', done: filled > 0 && !clash, warn: filled > 0 && clash > 0, note: !filled ? '排課後檢查' : clash ? `${clash} 項要處理` : '沒有問題' },
    { id: 'publish', label: '發布', done: published, note: published ? '選手看得到' : '還沒發布' },
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const assigned = athletes.filter((a) => assignedTo.has(a.id)).length;

  return (
    <section data-guide="progress" aria-label="開課進度" className="no-print glass-sheet text-xs">
      <button type="button" aria-expanded={open} onClick={toggle} className="grid min-h-14 w-full grid-cols-[1fr_1fr_auto] items-center gap-4 px-3 py-2 text-left sm:px-4">
        <span className="space-y-1.5"><span className="flex items-baseline justify-between gap-2"><span className="font-bold text-ink">全隊</span><span className="font-mono text-ink"><strong>{assigned}</strong><span className="text-muted">/{athletes.length} 人</span></span></span><Bar value={assigned} total={athletes.length} label={`全隊 ${assigned}／${athletes.length} 人已有課表`} /></span>
        <span className="space-y-1.5"><span className="flex items-baseline justify-between gap-2"><span className="font-bold text-ink">這份</span><span className="font-mono text-ink"><strong>{doneSteps}</strong><span className="text-muted">/4 步</span></span></span>
          <span role="img" aria-label={`這份課表完成 ${doneSteps}／4 步`} className="grid grid-cols-4 gap-0.5">{steps.map((s) => <span key={s.id} className={`h-2 rounded-xs ${s.warn ? 'bg-track' : s.done ? 'bg-turf' : 'bg-subtle'}`} />)}</span></span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="grid gap-x-6 gap-y-4 border-t border-line p-3 sm:grid-cols-2 sm:p-4">
          <DayPart days={days} />
          <TeamPart groups={groups} athletes={athletes} assignedTo={assignedTo} assignments={assignments} weekStart={weekStart} onPick={onPick} onWeek={onWeek} />
          <SheetPart steps={steps} onStep={onStep} />
        </div>
      )}
    </section>
  );
}
