import React, { useMemo, useState } from 'react';
import { Backpack, CalendarDays, CheckSquare, Flag, MapPin, Square, Target } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { todayTaipei } from '../../utils/taipeiDate';
import { evaluateQualifyingGap } from '../../engine/seasonEngine';
import AthleteRaceDayCard from '../../features/race-day/athlete/AthleteRaceDayCard';
import RaceDayWarmupCard from '../../components/athlete/RaceDayWarmupCard';
import {
  DEFAULT_RACE_GEAR,
  nextMeetOf,
  racePhaseOf,
  seasonSchedule,
  weekdayOf,
} from '../../features/race-day/raceCountdown';
import { displayMark, markValue } from '../../features/team-bests/teamBestsModel';

const PRIORITY_LABEL = { A: 'A 級・主要比賽', B: 'B 級・練習賽', C: 'C 級・測驗' };

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}

/** 跑道分道線（純裝飾） */
function LaneLines() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-evenly">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="border-t border-white/10" />
      ))}
    </div>
  );
}

function Countdown({ daysLeft }) {
  if (daysLeft === 0) {
    return <div className="font-scoreboard text-5xl font-extrabold leading-none text-split">今天</div>;
  }
  return (
    <div className="flex items-end gap-1.5 leading-none">
      <span className="font-scoreboard text-2xl font-extrabold text-white/60">D-</span>
      <span className="font-scoreboard text-6xl font-extrabold tabular-nums text-split">{daysLeft}</span>
      <span className="pb-1 text-sm font-bold text-white/70">天</span>
    </div>
  );
}

export default function AthleteRacePage() {
  const { currentAthlete, appConfig, showToast } = useApp();
  const todayIso = useMemo(() => todayTaipei(), []);
  const competitions = appConfig?.competitions || [];
  const meet = useMemo(() => nextMeetOf(competitions, todayIso), [competitions, todayIso]);
  const schedule = useMemo(() => seasonSchedule(competitions, todayIso), [competitions, todayIso]);
  const phase = meet ? racePhaseOf(meet.daysLeft, meet.priority) : null;

  const gearKey = `mdjh_race_gear_${meet?.id || 'none'}_${currentAthlete?.id || 'guest'}`;
  const [gearState, setGearState] = useState(() => ({ key: gearKey, done: readJson(gearKey) }));
  const gearDone = gearState.key === gearKey ? gearState.done : readJson(gearKey);

  const toggleGear = (item) => {
    const next = { ...gearDone, [item]: !gearDone[item] };
    setGearState({ key: gearKey, done: next });
    try {
      localStorage.setItem(gearKey, JSON.stringify(next));
    } catch {
      // 手機空間不足時不存
    }
  };
  const gearCount = DEFAULT_RACE_GEAR.filter((g) => gearDone[g]).length;

  const myEvents = useMemo(() => {
    const pbs = Array.isArray(currentAthlete?.personalBests) ? currentAthlete.personalBests : [];
    const main = currentAthlete?.mainEvent || '';
    const list = pbs
      .filter((p) => p?.event && p?.mark)
      .map((p) => ({
        event: p.event,
        mark: displayMark(p.event, p.mark),
        value: markValue(p.event, p.mark),
        gap: evaluateQualifyingGap({
          athlete: currentAthlete,
          event: p.event,
          results: currentAthlete?.specialtyMetrics?.competitionResults || [],
          standards: appConfig?.qualifying_standards,
        }),
      }));
    if (main && !list.some((x) => x.event === main)) {
      list.unshift({
        event: main,
        mark: '待測',
        value: null,
        gap: evaluateQualifyingGap({
          athlete: currentAthlete,
          event: main,
          results: currentAthlete?.specialtyMetrics?.competitionResults || [],
          standards: appConfig?.qualifying_standards,
        }),
      });
    }
    return list;
  }, [currentAthlete, appConfig?.qualifying_standards]);

  return (
    <div className="space-y-4">
      {/* 比賽倒數計分板（跑道風格） */}
      <section className="field-sheet relative overflow-hidden bg-ink text-white">
        <div className="track-lane-bar" />
        <LaneLines />
        <div className="relative z-10 space-y-3 p-5">
          {meet ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-xs bg-track px-2 py-0.5 text-[0.6875rem] font-extrabold text-white">
                  <Flag className="h-3 w-3" />
                  {PRIORITY_LABEL[meet.priority] || '下一場比賽'}
                </span>
                <span className="font-mono text-xs text-white/75">
                  {meet.dateIso}（{weekdayOf(meet.dateIso)}）
                </span>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                <div className="min-w-0 space-y-1">
                  <h1 className="font-editorial-title text-2xl font-extrabold leading-tight text-white">
                    {meet.name}
                  </h1>
                  {meet.location && (
                    <div className="inline-flex items-center gap-1 text-xs text-white/75">
                      <MapPin className="h-3.5 w-3.5 text-split" />
                      {meet.location}
                    </div>
                  )}
                </div>
                <Countdown daysLeft={meet.daysLeft} />
              </div>

              {phase && (
                <div className="mt-2 rounded-xs border border-white/15 bg-white/10 p-3 text-xs">
                  <div className="font-extrabold text-split">現在階段：{phase.title}</div>
                  <ul className="mt-1 space-y-0.5 text-[0.6875rem] text-white/85">
                    {phase.tips.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center space-y-1">
              <Flag className="mx-auto h-7 w-7 text-split" />
              <h1 className="font-editorial-title text-lg font-bold">目前尚未排定下一場比賽</h1>
              <p className="text-xs text-white/70">待教練於系統設定加入賽程後，這裡會自動開始倒數。</p>
            </div>
          )}
        </div>
      </section>

      {/* 教練發布的個人比賽通知單（檢錄時間／組別道次／延誤／複製給家長） */}
      <AthleteRaceDayCard athlete={currentAthlete} showToast={showToast} />

      {/* 我的出賽項目與達標線 */}
      {myEvents.length > 0 && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <Target className="h-3.5 w-3.5 text-track" />
              我的項目與達標線
            </span>
            <span className="font-mono text-[0.6875rem] text-muted">{myEvents.length} 項</span>
          </div>
          <ul className="divide-y divide-line">
            {myEvents.map((item) => (
              <li key={item.event} className="space-y-1.5 px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-extrabold text-ink">{item.event}</span>
                  <span className="font-scoreboard text-base font-extrabold text-track">
                    PB {item.mark}
                  </span>
                </div>
                {item.gap?.hasStandard && (
                  <>
                    <div className="flex items-center justify-between text-[0.6875rem]">
                      <span className="text-muted">
                        {item.gap.standardLabel}：{item.gap.standardFormatted}
                      </span>
                      <span className={`font-mono font-bold ${item.gap.qualified ? 'text-turf' : 'text-track'}`}>
                        {item.gap.gapText}
                      </span>
                    </div>
                    {item.gap.bestMarkValue && (
                      <div className="h-1.5 overflow-hidden rounded-xs bg-subtle">
                        <div
                          className={`h-full ${item.gap.qualified ? 'bg-turf' : 'bg-track'}`}
                          style={{ width: `${Math.min(100, item.gap.progressPct || 0)}%` }}
                        />
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 賽前熱身倒推計時器 */}
      <RaceDayWarmupCard
        athlete={currentAthlete}
        competitions={competitions}
        raceDayCuesConfig={appConfig?.race_day_cues || {}}
      />

      {/* 比賽日裝備檢查清單 */}
      <section className="field-sheet overflow-hidden text-xs">
        <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
          <span className="flex items-center gap-1.5 font-bold text-ink">
            <Backpack className="h-3.5 w-3.5 text-track" />
            比賽日裝備清單
          </span>
          <span className="font-mono text-[0.6875rem] font-bold text-track">
            {gearCount}/{DEFAULT_RACE_GEAR.length} 已準備
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-2">
          {DEFAULT_RACE_GEAR.map((item) => {
            const checked = Boolean(gearDone[item]);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleGear(item)}
                className={`flex min-h-9 items-center gap-2 rounded-xs border px-2.5 py-1.5 text-left transition ${
                  checked
                    ? 'border-turf/40 bg-turf-tint/60 text-muted line-through'
                    : 'border-line bg-surface text-ink hover:bg-paper'
                }`}
              >
                {checked ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-turf" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-muted" />
                )}
                <span className="font-bold">{item}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 本季賽程總表 */}
      {schedule.length > 0 && (
        <section className="field-sheet overflow-hidden text-xs num-precision">
          <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-bold text-ink">
              <CalendarDays className="h-3.5 w-3.5 text-track" />
              本季賽程表
            </span>
            <span className="font-mono text-[0.6875rem] text-muted">{schedule.length} 場</span>
          </div>
          <ul className="divide-y divide-line">
            {schedule.map((c, idx) => {
              const past = c.daysLeft < 0;
              const isNext = meet && c.id === meet.id && c.dateIso === meet.dateIso;
              return (
                <li
                  key={c.id || `${c.name}-${idx}`}
                  className={`flex items-center justify-between gap-2 px-4 py-2.5 ${
                    isNext ? 'bg-track-tint/60' : past ? 'opacity-55' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-xs px-1.5 py-0.5 font-mono text-[0.625rem] font-extrabold ${
                          c.priority === 'A'
                            ? 'bg-track text-white'
                            : 'border border-line bg-paper text-muted'
                        }`}
                      >
                        {c.priority || 'B'}
                      </span>
                      <span className="truncate font-bold text-ink">{c.name}</span>
                    </div>
                    <div className="font-mono text-[0.6875rem] text-muted">
                      {c.dateIso}（{weekdayOf(c.dateIso)}）
                      {c.location ? ` · ${c.location}` : ''}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-xs font-extrabold ${
                      past ? 'text-muted' : c.daysLeft === 0 ? 'text-track' : 'text-ink'
                    }`}
                  >
                    {past ? '已結束' : c.daysLeft === 0 ? '今天' : `D-${c.daysLeft}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
