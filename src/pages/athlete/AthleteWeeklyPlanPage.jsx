import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import { formatWeekRangeLabel, getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { addDaysToDateKey } from '../../utils/taipeiDate';
import AthletePlanBlock from '../../components/athlete/AthletePlanBlock';
import AthleteMonthCalendarPanel from '../../components/athlete/AthleteMonthCalendarPanel';
import WeekBar from '../../features/athlete-progress/WeekBar';
import { weekSessions } from '../../features/athlete-progress/progressModel';
import TextTabs from '../../components/common/TextTabs';
import { useApp } from '../../contexts/AppContext';
import { dayTitle } from '../../features/workouts/dayTitles';
import { useCopy } from '../../features/site-copy/useCopy';

const TABS = [
  { id: 'week', label: '課表' },
  { id: 'calendar', label: '月曆和請假' },
];
// 下週的課表教練可能還在改，這裡只給這週和上週
const WEEK_NAME = { '-7': '上週', 0: '這週' };

export default function AthleteWeeklyPlanPage() {
  const t = useCopy();
  const { currentAthlete, getAthleteWeeklySheet, workouts, appConfig, toggleSessionCompleted, isSessionCompleted, showToast } = useApp();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'calendar' ? 'calendar' : 'week';

  const thisWeek = useMemo(() => getWeekStartMonday(), []);
  const [offset, setOffset] = useState(0);
  const weekStart = addDaysToDateKey(thisWeek, offset);
  const todayKey = useMemo(() => getTodayDayKey(), []);
  const [dayKey, setDayKey] = useState(todayKey);

  const plan = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, weekStart)?.payload || null,
    [getAthleteWeeklySheet, currentAthlete?.id, weekStart]
  );
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const day = plan?.days?.find((d) => d.dayKey === dayKey) || null;
  const meta = DAYS_OF_WEEK.find((d) => d.key === dayKey) || DAYS_OF_WEEK[0];
  const dateOf = (i) => {
    const iso = addDaysToDateKey(weekStart, i);
    return `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
  };
  const move = (delta) => {
    setOffset((o) => Math.max(-7, Math.min(0, o + delta)));
    setDayKey(offset + delta === 0 ? todayKey : DAYS_OF_WEEK[0].key);
  };
  const week = weekSessions(plan, (key, slotId) => isSessionCompleted(currentAthlete?.id, key, slotId, weekStart));
  const doneDays = new Set(DAYS_OF_WEEK.map((d) => d.key).filter((k) => { const own = week.list.filter((s) => s.dayKey === k); return own.length > 0 && own.every((s) => s.done); }));
  const rest = !day || day.sessionCount === 0 || !(day.sessions || []).length;
  const NAV = 'icon-btn flex h-11 w-11 items-center justify-center rounded-xs text-ink disabled:opacity-25';

  return (
    <div className="space-y-4">
      <TextTabs label="課表和請假" items={TABS} value={tab} onChange={(id) => setParams(id === 'week' ? {} : { tab: id }, { replace: true })} />

      {tab === 'calendar' ? (
        <AthleteMonthCalendarPanel athlete={currentAthlete} appConfig={appConfig} defaultLeaveOpen={params.get('leave') === '1'} showToast={showToast} />
      ) : (
        <>
          <section data-guide="week" className="field-sheet p-3">
            <div className="flex items-center justify-between">
              <button type="button" aria-label="前一週" disabled={offset <= -7} onClick={() => move(-7)} className={NAV}><ChevronLeft className="h-5 w-5" /></button>
              <h1 className="text-center text-base font-black text-ink">{WEEK_NAME[offset]}<span className="block text-xs font-normal text-muted">{formatWeekRangeLabel(weekStart).rangeText}</span></h1>
              <button type="button" aria-label="後一週" disabled={offset >= 0} onClick={() => move(7)} className={NAV}><ChevronRight className="h-5 w-5" /></button>
            </div>
            <div className="pick-bar mt-1 grid grid-cols-7 gap-1">
              {DAYS_OF_WEEK.map((d, i) => {
                const has = plan?.days?.find((x) => x.dayKey === d.key)?.sessionCount > 0;
                const active = d.key === dayKey;
                const today = offset === 0 && d.key === todayKey;
                return (
                  <button key={d.key} type="button" aria-pressed={active} aria-label={`${d.label}${doneDays.has(d.key) ? '，練完了' : has ? '，有課' : '，休息'}${today ? '，今天' : ''}`} onClick={() => setDayKey(d.key)} className={`flex min-h-[3.75rem] flex-col items-center justify-center rounded-xs text-center ${active ? 'bg-track text-white' : today ? 'bg-track-tint text-track' : 'text-ink hover:bg-subtle'}`}>
                    <span className="text-sm font-bold">{d.short}</span>
                    <span className={`text-xs ${active ? 'text-white' : 'text-muted'}`}>{dateOf(i)}</span>
                    <span aria-hidden="true" className="mt-0.5 flex h-3.5 items-center">{doneDays.has(d.key) ? <Check strokeWidth={3} className={`h-3.5 w-3.5 ${active ? 'text-white' : 'text-turf'}`} /> : <span className={`h-1.5 w-1.5 rounded-full ${!has ? 'bg-transparent' : active ? 'bg-white' : 'bg-muted/50'}`} />}</span>
                  </button>
                );
              })}
            </div>
            {week.total > 0 && <div className="mt-3 px-1"><WeekBar week={week} /></div>}
          </section>

          {!plan ? (
            <div data-guide="day" className="field-sheet space-y-1 p-6 text-center">
              <p className="text-base font-bold text-ink">{offset < 0 ? '上週沒有課表' : t('athlete.plan.notPublished')}</p>
              {offset === 0 && <p className="text-sm text-muted">{t('athlete.plan.notPublishedHint', { range: formatWeekRangeLabel(weekStart).rangeText })}</p>}
            </div>
          ) : rest ? (
            <div data-guide="day" className="field-sheet space-y-1 p-6 text-center">
              <p className="text-base font-bold text-ink">{t('athlete.plan.restTitle')}</p>
              <p className="text-sm text-muted">{day?.restNote || t('athlete.plan.restNote')}</p>
            </div>
          ) : (
            <>
              <h2 className="px-1 text-lg font-black text-ink">{t('athlete.plan.dayTitle', { day: meta.label })}<span className="ml-2 text-sm font-normal text-muted">{dayTitle(day, workoutMap)}</span></h2>
              {day.sessions.map((slot) => {
                const done = isSessionCompleted(currentAthlete.id, day.dayKey, slot.id, weekStart);
                return (
                  <section data-guide="day" key={slot.id} className={`field-sheet space-y-4 p-4 ${done ? 'bg-turf-tint/60' : ''}`}>
                    <div className="band-top flex items-center justify-between gap-2 py-1.5">
                      <h3 className="text-base font-black text-ink">{slot.periodLabel}</h3>
                      <button data-guide="done" type="button" aria-pressed={done} onClick={() => toggleSessionCompleted(currentAthlete.id, day.dayKey, slot.id, weekStart)} className={`inline-flex h-11 items-center gap-1.5 rounded-xs border px-4 text-sm font-bold ${done ? 'border-turf bg-turf text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>
                          <CheckCircle2 className="h-4 w-4" />{done ? t('athlete.plan.done') : t('athlete.plan.markDone')}
                      </button>
                    </div>
                    {(slot.blocks || []).map((blk) => (
                      <AthletePlanBlock key={blk.id} blk={blk} workoutMap={workoutMap} athlete={currentAthlete} checkStorageKey={`mdjh_blk_chk_${weekStart}_${day.dayKey}_${currentAthlete?.id}_${blk.id}`} />
                    ))}
                  </section>
                );
              })}
            </>
          )}
        </>
      )}
    </div>
  );
}
