import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import AthletePlanBlock from '../athlete/AthletePlanBlock';
import { useOptionalApp } from '../../contexts/AppContext';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { dayTitle } from '../../features/workouts/dayTitles';
import { addDaysToDateKey, getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';

const md = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const arrow = 'icon-btn flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-ink/5';

/** 一週課表和目標秒數。每天先寫一句練什麼，今天直接展開；可以往前往後看別週 */
export default function WeekPlanList({ athlete }) {
  const app = useOptionalApp();
  const todayKey = getTaipeiDayKey();
  const thisWeek = getWeekStartMonday(todayTaipei());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const workouts = app?.workouts;
  const workoutMap = useMemo(() => new Map((workouts || []).map((w) => [w.id, w])), [workouts]);
  const sheet = athlete?.id ? app?.getAthleteWeeklySheet?.(athlete.id, weekStart) : null;
  const isThisWeek = weekStart === thisWeek;
  const move = (n) => setWeekStart((w) => addDaysToDateKey(w, n * 7));
  return (
    <div className="space-y-2">
      <div data-guide="week" className="flex items-center gap-1">
        <button type="button" aria-label="前一週" onClick={() => move(-1)} className={arrow}><ChevronLeft className="h-5 w-5" /></button>
        <h2 className="min-w-[9rem] text-center text-sm font-bold text-ink">{isThisWeek ? '這週' : ''} {md(weekStart)}–{md(addDaysToDateKey(weekStart, 6))}</h2>
        <button type="button" aria-label="後一週" onClick={() => move(1)} className={arrow}><ChevronRight className="h-5 w-5" /></button>
        {!isThisWeek && <button type="button" onClick={() => setWeekStart(thisWeek)} className="link-text h-11 px-3 text-sm font-bold text-track">回這週</button>}
      </div>
      {!sheet?.payload?.days?.length ? <p className="field-sheet p-6 text-center text-sm text-muted">這週還沒有課表</p> : DAYS_OF_WEEK.map((d, i) => {
        const day = sheet.payload.days.find((x) => x.dayKey === d.key);
        const sessions = day?.sessions || [];
        const isToday = isThisWeek && d.key === todayKey;
        const label = <span className="w-24 shrink-0"><strong className="text-ink">{d.label}</strong> <span className="text-muted">{md(addDaysToDateKey(weekStart, i))}</span></span>;
        if (!sessions.length) {
          return <div key={d.key} className="flex min-h-11 items-center gap-3 px-4 text-sm text-muted">{label}<span>{day?.restNote || '休息'}{isToday && '（今天）'}</span></div>;
        }
        return (
          <details data-guide="day" key={`${weekStart}-${d.key}`} open={isToday} className="field-sheet px-4 py-1.5">
            <summary className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">{label}<span className="min-w-0 flex-1 text-ink">{dayTitle(day, workoutMap)}</span>{isToday && <span className="shrink-0 font-bold text-track">今天</span>}</summary>
            <div className="space-y-4 pb-2 pt-3">
              {sessions.map((s) => (
                <div key={s.id} className="space-y-4">
                  {sessions.length > 1 && <h3 className="text-sm font-bold text-muted">{s.periodLabel}</h3>}
                  {(s.blocks || []).map((b) => <AthletePlanBlock key={b.id} blk={b} workoutMap={workoutMap} athlete={athlete} />)}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
