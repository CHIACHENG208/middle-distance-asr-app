import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarRange, CheckCircle2 } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getTodayDayKey } from '../../utils/weeklyAssigner';
import {
  formatWeekRangeLabel,
  getWeekStartMonday,
} from '../../utils/weeklySheetsEngine';
import AthletePlanBlock from '../../components/athlete/AthletePlanBlock';
import AthleteMonthCalendarPanel from '../../components/athlete/AthleteMonthCalendarPanel';
import { useApp } from '../../contexts/AppContext';
import { useCopy } from '../../features/site-copy/useCopy';

export default function AthleteWeeklyPlanPage() {
  const t = useCopy();
  const {
    currentAthlete,
    getAthleteWeeklySheet,
    workouts,
    appConfig,
    toggleSessionCompleted,
    isSessionCompleted,
    showToast,
  } = useApp();

  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'calendar' ? 'calendar' : 'week';
  const initialLeaveOpen = searchParams.get('leave') === '1';
  const [tab, setTab] = useState(initialTab); // 'week' | 'calendar'

  const currentWeekStart = useMemo(() => getWeekStartMonday(), []);
  const { rangeText } = useMemo(
    () => formatWeekRangeLabel(currentWeekStart),
    [currentWeekStart]
  );
  const assignedSheet = useMemo(
    () => getAthleteWeeklySheet(currentAthlete?.id, currentWeekStart),
    [getAthleteWeeklySheet, currentAthlete?.id, currentWeekStart]
  );
  const weeklyPlan = assignedSheet?.payload || null;

  const todayKey = useMemo(() => getTodayDayKey(), []);
  const [activeDayKey, setActiveDayKey] = useState(todayKey);

  const workoutMap = useMemo(
    () => new Map(workouts.map((w) => [w.id, w])),
    [workouts]
  );

  const selectedDay = useMemo(
    () =>
      weeklyPlan?.days?.find((d) => d.dayKey === activeDayKey) ||
      weeklyPlan?.days?.[0] ||
      null,
    [weeklyPlan, activeDayKey]
  );

  const selectedMeta =
    DAYS_OF_WEEK.find((d) => d.key === activeDayKey) || DAYS_OF_WEEK[0];

  return (
    <div className="space-y-4">
      {/* 頂部切換：本週課表 ／ 月曆與請假 */}
      <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-subtle p-0.5 text-[0.8125rem]">
        <button
          type="button"
          onClick={() => setTab('week')}
          className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-sm transition ${
            tab === 'week' ? 'bg-surface font-semibold text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'font-medium text-ink/70'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          本週課表
        </button>
        <button
          type="button"
          onClick={() => setTab('calendar')}
          className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-sm transition ${
            tab === 'calendar' ? 'bg-surface font-semibold text-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'font-medium text-ink/70'
          }`}
        >
          <CalendarRange className="h-3.5 w-3.5" />
          月曆＆請假
        </button>
      </div>

      {tab === 'calendar' ? (
        <AthleteMonthCalendarPanel
          athlete={currentAthlete}
          appConfig={appConfig}
          defaultLeaveOpen={initialLeaveOpen}
          showToast={showToast}
        />
      ) : !weeklyPlan || !selectedDay ? (
        <div className="field-sheet border-dashed p-8 text-center space-y-2">
          <CalendarDays className="w-8 h-8 text-muted mx-auto" />
          <h1 className="font-editorial-title text-base font-bold text-ink">
            {t('athlete.plan.notPublished')}
          </h1>
          <p className="text-xs text-muted">
            {t('athlete.plan.notPublishedHint', { range: rangeText })}
          </p>
        </div>
      ) : (
        <>
          <div className="field-sheet p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-track" />
              <div>
                <h1 className="font-editorial-title text-base font-bold text-ink">
                  {weeklyPlan.title}
                </h1>
                {weeklyPlan.phaseNote && (
                  <p className="text-[0.6875rem] text-muted">{weeklyPlan.phaseNote}</p>
                )}
              </div>
            </div>

            {/* 一週七天快選列 */}
            <div className="grid grid-cols-7 gap-1">
              {DAYS_OF_WEEK.map((d) => {
                const dayObj = weeklyPlan.days.find((x) => x.dayKey === d.key);
                const isRest = !dayObj || dayObj.sessionCount === 0;
                const active = activeDayKey === d.key;
                const isToday = todayKey === d.key;

                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setActiveDayKey(d.key)}
                    className={`py-2 rounded-xs border text-center transition flex flex-col items-center gap-0.5 ${
                      active
                        ? 'bg-track text-white border-track'
                        : isToday
                          ? 'bg-track-tint text-track border-track/45'
                          : 'bg-paper text-ink border-transparent hover:bg-subtle'
                    }`}
                  >
                    <span className="text-xs font-bold">{d.short}</span>
                    <span
                      className={`font-mono text-[0.625rem] font-semibold ${
                        active ? 'text-white/85' : 'text-muted'
                      }`}
                    >
                      {isRest ? '休' : `${dayObj.sessionCount}練`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 選中星期之訓練內容 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="font-editorial-title text-sm font-bold text-ink">
                {t('athlete.plan.dayTitle', { day: selectedMeta.label })}
              </span>
              <span className="font-mono text-xs text-muted">
                {selectedDay.sessionCount === 0
                  ? t('athlete.plan.restDay')
                  : `共 ${selectedDay.sessionCount} 場訓練`}
              </span>
            </div>

            {selectedDay.sessionCount === 0 || selectedDay.sessions.length === 0 ? (
              <div className="p-6 field-sheet text-center space-y-1">
                <div className="text-sm font-bold text-ink">{t('athlete.plan.restTitle')}</div>
                <div className="text-xs text-muted">
                  {selectedDay.restNote || t('athlete.plan.restNote')}
                </div>
              </div>
            ) : (
              selectedDay.sessions.map((slot) => {
                const done = isSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id);
                return (
                  <div
                    key={slot.id}
                    className={`field-sheet p-4 space-y-3 ${
                      done ? 'border-turf/40 bg-turf-tint/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-ink">{slot.periodLabel}</span>
                      <button
                        type="button"
                        onClick={() =>
                          toggleSessionCompleted(currentAthlete.id, selectedDay.dayKey, slot.id)
                        }
                        className={`inline-flex items-center gap-1 px-3 h-8 rounded-xs text-xs font-bold border transition ${
                          done
                            ? 'bg-turf text-white border-turf'
                            : 'bg-paper text-ink border-transparent hover:bg-subtle'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {done ? t('athlete.plan.done') : t('athlete.plan.markDone')}
                      </button>
                    </div>

                    <div className="space-y-4">
                      {(slot.blocks || []).map((blk) => (
                        <AthletePlanBlock
                          key={blk.id}
                          blk={blk}
                          workoutMap={workoutMap}
                          athlete={currentAthlete}
                          checkStorageKey={`mdjh_blk_chk_${currentWeekStart}_${selectedDay.dayKey}_${currentAthlete?.id}_${blk.id}`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
