import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatWeekRangeLabel, getWeekStartMonday, shiftWeekStart } from '../../utils/weeklySheetsEngine';
import { sheetLabels } from '../weekly-board/sheetLabel';
import GroupTabs from './GroupTabs';
import { groupOf, summarizeWeek, weekRows } from './teamModel';

const TONE = { under: 'bg-sand', over: 'bg-track', on_target: 'bg-turf' };
const NOTE = { under: '偏少', over: '偏多', on_target: '差不多' };

function Meter({ value, total }) {
  return (
    <span className="block h-2.5 overflow-hidden rounded-xs bg-subtle">
      <span
        className="block h-full rounded-r-sm bg-turf"
        style={{ width: `${total ? (value / total) * 100 : 0}%` }}
      />
    </span>
  );
}

/** 訓練紀錄首頁：一週裡全隊或一組的計畫和實際，點一位進個人頁 */
export default function TeamAnalyticsPage({ group, onGroup, onOpen, onGoWeekly }) {
  const { athletes, trainingGroups, weeklySheets, weeklyAssignments, workouts } = useApp();
  const current = getWeekStartMonday();
  const [week, setWeek] = useState(current);
  const oldest = shiftWeekStart(current, -3); // 全隊只載入近 30 天的紀錄
  const rows = useMemo(
    () => weekRows(athletes, { weekStart: week, sheets: weeklySheets, assignments: weeklyAssignments, workouts }),
    [athletes, week, weeklySheets, weeklyAssignments, workouts]
  );
  const labels = useMemo(
    () => sheetLabels(weeklySheets.filter((s) => s.weekStart === week), weeklyAssignments, athletes, trainingGroups, week),
    [weeklySheets, weeklyAssignments, athletes, trainingGroups, week]
  );
  const { rangeText, relativeTag } = formatWeekRangeLabel(week);
  const inGroup = (id) => rows.filter((r) => id === 'all' || groupOf(r.athlete) === id);
  const cards = (group === 'all' ? trainingGroups : trainingGroups.filter((g) => g.id === group))
    .map((g) => ({ ...g, sum: summarizeWeek(inGroup(g.id)) }))
    .filter((g) => g.sum.total);
  const shown = inGroup(group).sort(
    (a, b) =>
      Number(b.result.logCount > 0) - Number(a.result.logCount > 0) ||
      Number(b.result.hasPlan) - Number(a.result.hasPlan) ||
      (a.result.compliancePct ?? 999) - (b.result.compliancePct ?? 999)
  );
  const active = shown.filter((r) => r.result.hasPlan || r.result.logCount > 0);
  const none = shown.filter((r) => !active.includes(r));
  const totalSummary = useMemo(() => summarizeWeek(shown), [shown]);

  return (
    <div className="home-wrap space-y-3.5 num-precision">
      <section data-guide="week" className="hero-block flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-sm text-[rgb(var(--hero-soft))]">
            <button
              type="button"
              aria-label="上一週"
              disabled={week <= oldest}
              onClick={() => setWeek(shiftWeekStart(week, -1))}
              className="icon-btn flex h-11 w-11 items-center justify-center rounded-xs bg-white/10 text-white hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="px-1">
              <strong className="text-white">{relativeTag || '這一週'}</strong>
              <span className="ml-2 font-mono">{rangeText}</span>
            </div>
            <button
              type="button"
              aria-label="下一週"
              disabled={week >= current}
              onClick={() => setWeek(shiftWeekStart(week, 1))}
              className="icon-btn flex h-11 w-11 items-center justify-center rounded-xs bg-white/10 text-white hover:bg-white/20 disabled:opacity-30"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-scoreboard text-4xl font-black leading-none text-[rgb(var(--hero-accent))] tabular-nums">
              {totalSummary.median !== null ? `${totalSummary.median}%` : `${totalSummary.logged}/${totalSummary.total}`}
            </span>
            <span className="text-base font-bold">
              {totalSummary.median !== null
                ? `完成率中位數（已排課 ${totalSummary.planned} 人 · 有紀錄 ${totalSummary.logged} 人）`
                : `人有練習紀錄（已排課 ${totalSummary.planned} 人）`}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoWeekly}
          className="h-11 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark"
        >
          去排週課表
        </button>
      </section>

      <section className="field-sheet overflow-hidden">
        <GroupTabs groups={trainingGroups} value={group} onChange={onGroup} countOf={(id) => inGroup(id).length} />
        <div
          data-guide="cards"
          className={`grid divide-y divide-line text-sm ${
            cards.length > 1 ? 'sm:grid-cols-3 sm:divide-x sm:divide-y-0' : ''
          }`}
        >
          {cards.map((g) => (
            <div key={g.id} className={`space-y-2.5 p-4 ${cards.length > 1 ? '' : 'max-w-md'}`}>
              <h2 className="text-base font-black text-ink">{g.name}</h2>
              <div className="space-y-1">
                <div className="flex justify-between text-muted">
                  有課表<span className="font-mono font-bold text-ink">{g.sum.planned}/{g.sum.total}</span>
                </div>
                <Meter value={g.sum.planned} total={g.sum.total} />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-muted">
                  有練習紀錄<span className="font-mono font-bold text-ink">{g.sum.logged}/{g.sum.total}</span>
                </div>
                <Meter value={g.sum.logged} total={g.sum.total} />
              </div>
              <p className="text-muted">
                {g.sum.median === null ? (
                  '還沒有人同時有課表和紀錄，算不出完成率。'
                ) : (
                  <>
                    完成率 <strong className="font-mono text-base text-ink">{g.sum.median}%</strong>（{g.sum.compared} 人的中間值）
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="field-sheet overflow-hidden">
        <div className="card-band flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
          <h2 className="text-base font-black text-ink">每個人的計畫和實際 {active.length} 人</h2>
          <p className="text-sm text-muted">中長跑比跑量，短跑和跳部比負荷（分鐘 × 吃力程度）</p>
        </div>
        {active.length ? (
          <ul className="divide-y divide-line">
            {active.map(({ athlete, sheet, result, hardDays }) => {
              const unit = result.primaryMetric === 'km' ? 'km' : '負荷';
              const [done, plan] =
                result.primaryMetric === 'km'
                  ? [result.actualKm, result.plannedKm]
                  : [result.actualAu, result.plannedAu];
              const pct = result.compliancePct;
              return (
                <li data-guide="person" key={athlete.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(athlete.id)}
                    className="grid min-h-14 w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-left hover:bg-subtle/60 md:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1.6fr)_7rem_1.25rem]"
                  >
                    <span>
                      <strong className="text-base text-ink">{athlete.name}</strong>
                      <span className="block text-sm text-muted">
                        {[athlete.grade, athlete.mainEvent].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="hidden truncate text-sm text-muted md:block">
                      {sheet ? labels.get(sheet.id) || sheet.title : '沒有課表'}
                    </span>
                    <span className="order-last col-span-2 space-y-1 text-sm md:order-none md:col-span-1">
                      {result.hasPlan && plan > 0 ? (
                        <>
                          <span className="flex justify-between gap-2">
                            <span className="font-mono font-bold text-ink">
                              {done}
                              <span className="font-normal text-muted">/{plan} {unit}</span>
                            </span>
                            <span className="text-muted">
                              {result.logCount ? (
                                <>
                                  <strong className="font-mono text-ink">{pct}%</strong>{' '}
                                  {week === current ? '' : NOTE[result.status]}
                                </>
                              ) : (
                                '沒有紀錄'
                              )}
                            </span>
                          </span>
                          <span className="block h-2.5 overflow-hidden rounded-xs bg-subtle">
                            <span
                              className={`block h-full rounded-r-sm ${
                                week === current ? 'bg-turf' : TONE[result.status] || 'bg-turf'
                              }`}
                              style={{ width: `${Math.min(100, pct || 0)}%` }}
                            />
                          </span>
                        </>
                      ) : (
                        <span className="text-muted">
                          {result.logCount
                            ? `練了 ${result.logCount} 次，${result.actualKm ? `${result.actualKm} km，` : ''}${
                                result.actualAu ? `負荷 ${result.actualAu}` : '沒填吃力程度'
                              }`
                            : '課表沒有可以比較的量'}
                        </span>
                      )}
                    </span>
                    <span className="hidden text-sm text-muted md:block">
                      {hardDays === null ? '' : (
                        <>
                          重的課 <strong className="font-mono text-ink">{hardDays}</strong> 天
                        </>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-6 text-base text-muted">這週還沒有課表，也沒有紀錄。</p>
        )}
      </section>

      {none.length > 0 && (
        <section data-guide="quiet" className="field-sheet p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-ink">沒有課表也沒有紀錄 {none.length} 人</h2>
            <button type="button" onClick={onGoWeekly} className="link-text min-h-11 px-2 text-sm font-bold text-track">
              去排課
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {none.map(({ athlete }) => (
              <button
                key={athlete.id}
                type="button"
                onClick={() => onOpen(athlete.id)}
                className="min-h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink hover:border-ink"
              >
                <strong>{athlete.name}</strong> <span className="text-muted">{athlete.mainEvent}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
