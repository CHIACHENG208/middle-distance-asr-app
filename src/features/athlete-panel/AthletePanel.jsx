import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import AthletePlanBlock from '../../components/athlete/AthletePlanBlock';
import CoachQuickCheckinModal from '../../components/coach/CoachQuickCheckinModal';
import MoreMenu from '../../components/common/MoreMenu';
import { useApp } from '../../contexts/AppContext';
import { DAYS_OF_WEEK } from '../../data/defaultWeeklyPlan';
import { addDaysToDateKey, getTaipeiDayKey, todayTaipei } from '../../utils/taipeiDate';
import { getSharedSheet, getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import CoachEventBests from '../athlete-progress/CoachEventBests';
import { personPath } from '../team-first/useFocusAthlete';
import { sorePartsOf } from './panelModel';

const round = 'icon-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5';

/** 點名字就在右邊看到今天的課表和秒數，名單不會不見。手機是整頁 */
export default function AthletePanel({ athleteId, canStep, onStep, onClose }) {
  const { teamSnapshots, workouts, weeklySheets, weeklyAssignments, getAthleteWeeklySheet, setSelectedAthleteId, setAthleteModalState, submitAthleteCheckin, savePain, showToast, loadFullHistoryForAthlete } = useApp();
  const navigate = useNavigate();
  const today = todayTaipei();
  const todayKey = getTaipeiDayKey();
  const [dayKey, setDayKey] = useState(todayKey);
  const [checkinFor, setCheckinFor] = useState(null); // 按下代填當下的那個人，換人也不會跟著變
  useEffect(() => setDayKey(todayKey), [athleteId, todayKey]);

  const snapshot = useMemo(() => teamSnapshots.find((s) => s.athlete.id === athleteId) || null, [teamSnapshots, athleteId]);
  const workoutMap = useMemo(() => new Map(workouts.map((w) => [w.id, w])), [workouts]);
  const sheet = useMemo(() => getAthleteWeeklySheet(athleteId, getWeekStartMonday(today)), [athleteId, getAthleteWeeklySheet, today]);
  const shared = useMemo(() => getSharedSheet(weeklySheets, weeklyAssignments, athleteId, getWeekStartMonday(today)).count, [weeklySheets, weeklyAssignments, athleteId, today]);
  const byDay = useMemo(() => new Map((sheet?.payload?.days || []).map((d) => [d.dayKey, d])), [sheet]);
  const recent = useMemo(() => {
    const logs = [...(snapshot?.athlete.trainingLog || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { last: logs[0] || null, fresh: String(logs[0]?.date || '') >= addDaysToDateKey(today, -2) };
  }, [snapshot, today]);
  if (!snapshot) return null;

  const { athlete, phys } = snapshot;
  const day = byDay.get(dayKey);
  const sessions = day?.sessions || [];
  const sore = sorePartsOf(athlete.injuryStatus);
  const { last } = recent;
  const go = (path) => {
    setSelectedAthleteId(athlete.id);
    loadFullHistoryForAthlete?.(athlete.id);
    onClose();
    navigate(path);
  };

  const editButton = (label) => <button type="button" onClick={() => go(personPath('/coach/weekly', athlete.id))} className="h-11 flex-1 rounded-xs bg-track text-sm font-bold text-white hover:bg-track-dark">{label}</button>;

  return (
    <aside aria-label={`${athlete.name}的資料`} className="safe-page-top no-print fixed inset-0 z-50 flex flex-col overflow-hidden bg-paper lg:static lg:inset-auto lg:z-auto lg:w-[27rem] lg:shrink-0 lg:border-l lg:border-line">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-6">
        <header className="liquid-glass sticky top-0 z-20 mb-3 flex items-center rounded-full py-1 pl-5 pr-1">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold text-ink">{athlete.name}</h2>
            <p className="truncate text-xs text-muted">{[athlete.grade, athlete.mainEvent].filter(Boolean).join('　') || '還沒填基本資料'}</p>
          </div>
          {canStep && <button type="button" aria-label="上一位" onClick={() => onStep(-1)} className={round}><ArrowUp className="h-5 w-5" /></button>}
          {canStep && <button type="button" aria-label="下一位" onClick={() => onStep(1)} className={round}><ArrowDown className="h-5 w-5" /></button>}
          <button type="button" aria-label="關閉" onClick={onClose} className={round}><X className="h-5 w-5" /></button>
        </header>

        <div className="pick-bar mb-3 grid grid-cols-7 gap-1" role="tablist" aria-label="這一週">
          {DAYS_OF_WEEK.map((d) => (
            <button key={d.key} type="button" role="tab" aria-selected={dayKey === d.key} aria-label={`${d.label}${d.key === todayKey ? '，今天' : ''}`} onClick={() => setDayKey(d.key)}
              className={`min-h-11 rounded-xs text-sm font-bold ${dayKey === d.key ? 'bg-ink text-white' : byDay.get(d.key)?.sessions?.length ? 'bg-surface text-ink' : 'text-muted'}`}>
              {d.short.replace('週', '')}
              {d.key === todayKey && <span className="mx-auto mt-0.5 block h-1 w-1 rounded-full bg-current" />}
            </button>
          ))}
        </div>

        {sessions.length ? sessions.map((s) => (
          <section key={s.id} className="field-sheet mb-3 space-y-4 p-4">
            <h3 className="text-sm font-bold text-muted">{[s.periodLabel, s.startTime].filter(Boolean).join(' ')}</h3>
            {(s.blocks || []).map((b) => <AthletePlanBlock key={b.id} blk={b} workoutMap={workoutMap} athlete={athlete} />)}
          </section>
        )) : <p className="field-sheet mb-3 p-4 text-sm text-muted">{sheet ? day?.restNote || '這天沒有排課' : '這週還沒有課表'}</p>}

        <CoachEventBests athlete={athlete} className="field-sheet mb-3" />

        <section className="field-sheet space-y-2 p-4 text-sm">
          <h3 className="font-bold text-ink">身體</h3>
          <p className="text-ink">{phys.dailyAction?.label || '還沒有資料'}</p>
          {phys.dailyAction?.reasons?.[0] && <p className="text-muted">{phys.dailyAction.reasons[0]}</p>}
          {sore.length > 0 && <p className="font-bold text-track">{sore.map((x) => x.text).join('、')}</p>}
          {last && (
            <p className="border-t border-line pt-2 text-muted">
              {recent.fresh ? '' : '最近一次紀錄是 '}{Number(String(last.date).slice(5, 7))}/{Number(String(last.date).slice(8, 10))}
              {[last.distanceKm ? `${last.distanceKm} km` : '', last.durationMin ? `${last.durationMin} 分` : '', last.cr10 ? `吃力 ${last.cr10}` : ''].filter(Boolean).map((x) => `　${x}`).join('')}
            </p>
          )}
        </section>
      </div>

      <footer className="shrink-0 space-y-2 border-t border-line bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {shared > 1 && (
          <div className="flex gap-2">
            {editButton(`改課表（整組 ${shared} 人）`)}
            <button type="button" onClick={() => go(`${personPath('/coach/weekly', athlete.id)}&only=1`)} className="h-11 rounded-xs border border-track bg-surface px-5 text-sm font-bold text-track hover:bg-subtle">只改他</button>
          </div>
        )}
        <div className="flex items-center gap-2">
          {shared <= 1 && editButton('改課表')}
          <button type="button" onClick={() => setCheckinFor(athlete)} className="h-11 flex-1 rounded-xs border border-line bg-surface text-sm font-bold text-ink hover:border-ink">代填回報</button>
          <button type="button" onClick={() => go(personPath('/coach/monitor', athlete.id))} className="h-11 flex-1 rounded-xs border border-line bg-surface text-sm font-bold text-ink hover:border-ink">完整紀錄</button>
          <MoreMenu up items={[
            { label: '編輯資料', onClick: () => setAthleteModalState({ open: true, athlete }) },
            { label: '訓練分析', onClick: () => go(personPath('/coach/analytics', athlete.id)) },
            { label: '技術分析', onClick: () => go('/coach/technical') },
          ]} />
        </div>
      </footer>

      {checkinFor && <CoachQuickCheckinModal key={checkinFor.id} athlete={checkinFor} onSubmit={submitAthleteCheckin} onSavePain={savePain} showToast={showToast} onClose={() => setCheckinFor(null)} />}
    </aside>
  );
}
