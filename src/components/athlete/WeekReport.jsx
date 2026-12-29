import { Check } from 'lucide-react';

const SAY = { 假: '請假', 停: '停練', 休: '沒排課' };

function Mark({ on, day }) {
  if (on) return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-turf text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>;
  if (day.off) return <span className="flex h-7 items-center text-sm text-muted">{day.off}</span>;
  return <span className={`h-7 w-7 rounded-full border-2 ${day.canOpen ? 'border-muted' : 'border-dashed border-line'}`} />;
}

/** 一週七天，每天兩格：練前、練後。點一天就打開那天 */
export default function WeekReport({ week, value = '', onPick }) {
  const say = (on, day) => (on ? '填了' : day.off ? SAY[day.off] : '沒填');
  return (
    <div data-guide="weekreport" className="flex gap-1">
      <div aria-hidden="true" className="flex w-9 shrink-0 flex-col justify-end gap-1 pb-2 text-sm font-bold text-muted">
        <span className="flex h-7 items-center">練前</span><span className="flex h-7 items-center">練後</span>
      </div>
      <div className="grid min-w-0 flex-1 grid-cols-7 gap-0.5">
        {week.map((d) => (
          <button
            key={d.date} type="button" disabled={!d.canOpen} onClick={() => onPick(d)} aria-pressed={value === d.date}
            aria-label={`${d.isToday ? '今天' : `星期${d.dow}`} ${Number(d.date.slice(5, 7))} 月 ${Number(d.date.slice(8))} 日，練前${say(d.pre, d)}，練後${say(d.post, d)}`}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xs pb-2 pt-1.5 ${value === d.date ? 'tint-btn ring-2 ring-inset ring-track' : ''} ${d.canOpen ? '' : 'opacity-60'}`}
          >
            <span className="whitespace-nowrap text-sm font-bold text-ink">{d.isToday ? '今天' : d.dow}</span>
            <span className="text-xs tabular-nums text-muted">{Number(d.date.slice(8))}</span>
            <Mark on={d.pre} day={d} /><Mark on={d.post} day={d} />
          </button>
        ))}
      </div>
    </div>
  );
}
