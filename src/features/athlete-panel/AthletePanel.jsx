import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { resolvePlanWorkout } from '../workouts/planBlocks';
import AthletePlanBlock from '../../components/athlete/AthletePlanBlock';
import CoachQuickCheckinModal from '../../components/coach/CoachQuickCheckinModal';
import { personPath } from '../team-first/useFocusAthlete';

function mainWorkoutLabel(day, workoutMap) {
  if (!day || !day.sessions?.length) return '休息';
  const blocks = day.sessions.flatMap((s) => s.blocks || []);
  const main = blocks.find((b) => b.category === 'main') || blocks[0];
  if (!main) return '休息';
  const w = resolvePlanWorkout(main, workoutMap);
  return w?.name || main.customTitle || '課表';
}

/** 場邊點選手直接展開的右側資訊欄：今天課表與每圈秒數、這週概覽、身體與最近紀錄 */
export default function AthletePanel({ athleteId, canStep, onPrev, onNext, onClose }) {
  const {
    teamSnapshots,
    workouts,
    getAthleteWeeklySheet,
    setSelectedAthleteId,
    setAthleteModalState,
    submitAthleteCheckin,
    loadFullHistoryForAthlete,
  } = useApp();
  const navigate = useNavigate();

  const today = useMemo(() => todayTaipei(), []);
  const todayKey = useMemo(() => getTaipeiDayKey(), []);
  const weekStart = useMemo(() => getWeekStartMonday(today), [today]);

  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);
  const [proxyOpen, setProxyOpen] = useState(false);

  const snap = useMemo(
    () => teamSnapshots.find((s) => s.athlete.id === athleteId) || null,
    [teamSnapshots, athleteId]
  );
  const athlete = snap?.athlete || null;
  const phys = snap?.phys || null;

  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const sheet = useMemo(
    () => (athlete ? getAthleteWeeklySheet(athlete.id, weekStart) : null),
    [athlete, getAthleteWeeklySheet, weekStart]
  );
  const days = sheet?.payload?.days || [];
  const activeDay = useMemo(
    () => days.find((d) => d.dayKey === selectedDayKey) || days.find((d) => d.dayKey === todayKey) || null,
    [days, selectedDayKey, todayKey]
  );
  const activeDayMeta = DAYS_OF_WEEK.find((d) => d.key === (activeDay?.dayKey || selectedDayKey)) || DAYS_OF_WEEK[0];

  const recentInfo = useMemo(() => {
    if (!athlete) return { lastLog: null, days7: 0 };
    const logs = [...(athlete.trainingLog || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const cutoff = new Date(`${today}T12:00:00+08:00`);
    cutoff.setDate(cutoff.getDate() - 6);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    const days7 = new Set(logs.filter((l) => l.date >= cutoffIso).map((l) => l.date)).size;
    return { lastLog: logs[0] || null, days7 };
  }, [athlete, today]);

  if (!athlete) return null;

  const goTo = (path, selectFirst = false) => {
    if (selectFirst) {
      setSelectedAthleteId(athlete.id);
      loadFullHistoryForAthlete?.(athlete.id);
    }
    onClose();
    navigate(path);
  };

  const doms = phys?.subjective?.doms ?? athlete.subjective?.doms;
  const sleepHours = athlete.sleep?.hours;
  const hasInjury = athlete.injuryStatus && athlete.injuryStatus !== 'healthy' && athlete.injuryStatus !== '無異常';

  return (
    <aside
      aria-label={`${athlete.name} 個人資訊`}
      className="no-print fixed inset-0 z-50 flex flex-col bg-surface lg:static lg:z-20 lg:w-[420px] xl:w-[460px] lg:shrink-0 lg:border-l lg:border-line"
    >
      {proxyOpen && (
        <CoachQuickCheckinModal
          athlete={athlete}
          onSubmit={submitAthleteCheckin}
          onClose={() => setProxyOpen(false)}
        />
      )}

      {/* 頂部姓名與切換列（實色底＋44px 按鈕） */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-black text-ink">{athlete.name}</h2>
          <p className="truncate text-xs text-muted">
            {[athlete.grade, athlete.mainEvent, athlete.classSeat].filter(Boolean).join(' · ') || '尚未填寫基本資料'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canStep && (
            <>
              <button
                type="button"
                onClick={onPrev}
                aria-label="上一位選手"
                className="flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:border-ink"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="下一位選手"
                className="flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-paper text-ink hover:border-ink"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉側欄"
            className="flex h-11 items-center gap-1 rounded-xs border border-line bg-paper px-3 text-xs font-bold text-ink hover:border-ink"
          >
            <X className="h-4 w-4" />
            <span>關閉</span>
          </button>
        </div>
      </div>

      {/* 主內容：4 塊資訊（今天課表 → 這一週 → 身體與最近紀錄 → 動作列） */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* 1. 今天（或所選日）課表與每圈秒數 */}
        <section className="rounded-xs border border-track/40 bg-surface p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black text-track">
                {activeDayMeta.key === todayKey ? `今天（${activeDayMeta.label}）課表` : `${activeDayMeta.label} 課表`}
              </div>
              {sheet?.title && <div className="text-[0.6875rem] text-muted">{sheet.title}</div>}
            </div>
            {activeDayMeta.key !== todayKey && (
              <button
                type="button"
                onClick={() => setSelectedDayKey(todayKey)}
                className="h-8 rounded-xs border border-line bg-paper px-2.5 text-[0.6875rem] font-bold text-ink hover:border-ink"
              >
                回今天
              </button>
            )}
          </div>

          {!sheet ? (
            <p className="rounded-xs border border-dashed border-line bg-paper px-3 py-4 text-center text-xs text-muted">
              本週還沒有排課表
            </p>
          ) : !activeDay || !activeDay.sessions?.length ? (
            <p className="rounded-xs border border-line bg-paper px-3 py-4 text-center text-xs text-muted">
              {activeDay?.restNote || '這天安排休息'}
            </p>
          ) : (
            <div className="space-y-3">
              {activeDay.sessions.map((slot) => (
                <div key={slot.id} className="space-y-2.5 rounded-xs border border-line bg-paper p-3">
                  <div className="text-[0.6875rem] font-bold text-muted">{slot.periodLabel}</div>
                  {(slot.blocks || []).map((blk) => (
                    <AthletePlanBlock
                      key={blk.id}
                      blk={blk}
                      workoutMap={workoutMap}
                      athlete={athlete}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* 場邊快操作：僅一顆紅色主按鈕 */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => goTo('/coach/weekly', true)}
              className="h-11 rounded-xs bg-track px-3.5 text-xs font-bold text-white hover:bg-track-dark"
            >
              改這週課表
            </button>
            <button
              type="button"
              onClick={() => setProxyOpen(true)}
              className="h-11 rounded-xs border border-line bg-paper px-3.5 text-xs font-bold text-ink hover:border-ink"
            >
              代填回報
            </button>
            <button
              type="button"
              onClick={() => setAthleteModalState({ open: true, athlete })}
              className="h-11 rounded-xs border border-line bg-paper px-3.5 text-xs font-bold text-ink hover:border-ink"
            >
              編輯資料
            </button>
          </div>
        </section>

        {/* 2. 這一週 7 天小格 */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-muted">這一週（點日期看當天秒數）</h3>
          <div className="grid grid-cols-7 gap-1">
            {DAYS_OF_WEEK.map((d) => {
              const dayObj = days.find((x) => x.dayKey === d.key);
              const isSelected = d.key === (activeDay?.dayKey || selectedDayKey);
              const isToday = d.key === todayKey;
              const label = sheet ? mainWorkoutLabel(dayObj, workoutMap) : '—';
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDayKey(d.key)}
                  className={`flex min-h-[60px] flex-col items-start justify-between rounded-xs border p-1.5 text-left transition ${
                    isSelected
                      ? 'border-track bg-track-tint text-ink'
                      : isToday
                        ? 'border-ink bg-paper text-ink'
                        : 'border-line bg-surface text-muted hover:border-ink/50'
                  }`}
                >
                  <span className={`text-[0.6875rem] font-black ${isSelected ? 'text-track' : 'text-ink'}`}>
                    {d.short}
                  </span>
                  <span className="line-clamp-2 w-full text-[0.625rem] leading-tight text-ink/85">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 身體與最近一次紀錄 */}
        <section className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xs border border-line bg-paper p-3 space-y-1">
            <div className="font-bold text-ink">身體狀況</div>
            <div className="text-muted">
              睡眠 {sleepHours ? `${sleepHours} 小時` : '還沒有資料'}
            </div>
            <div className="text-muted">
              腿痠 {doms ? `${doms}/5` : '還沒有資料'}
            </div>
            <div className={hasInjury ? 'font-bold text-track' : 'text-muted'}>
              {hasInjury ? athlete.injuryStatus : '目前沒有標記傷痛'}
            </div>
            <div className="text-muted">近 7 天有紀錄 {recentInfo.days7} 天</div>
          </div>

          <div className="rounded-xs border border-line bg-paper p-3 space-y-1">
            <div className="font-bold text-ink">最近一次紀錄</div>
            {recentInfo.lastLog ? (
              <>
                <div className="font-mono text-ink">{recentInfo.lastLog.date}</div>
                <div className="line-clamp-2 text-muted">{recentInfo.lastLog.note || recentInfo.lastLog.source}</div>
                <div className="font-mono text-muted">
                  {[
                    recentInfo.lastLog.distanceKm ? `${recentInfo.lastLog.distanceKm} km` : '',
                    recentInfo.lastLog.durationMin ? `${recentInfo.lastLog.durationMin} 分` : '',
                    recentInfo.lastLog.cr10 ? `吃力 ${recentInfo.lastLog.cr10}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </div>
              </>
            ) : (
              <div className="text-muted">還沒有訓練紀錄</div>
            )}
          </div>
        </section>

        {/* 4. 深入頁面入口 */}
        <section className="flex flex-wrap gap-2 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => goTo(personPath('/coach/monitor', athlete.id), true)}
            className="h-11 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:border-ink"
          >
            完整監控與紀錄
          </button>
          <button
            type="button"
            onClick={() => goTo(personPath('/coach/analytics', athlete.id), true)}
            className="h-11 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:border-ink"
          >
            訓練分析
          </button>
          <button
            type="button"
            onClick={() => goTo('/coach/technical', true)}
            className="h-11 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-ink hover:border-ink"
          >
            技術分析
          </button>
        </section>
      </div>
    </aside>
  );
}
