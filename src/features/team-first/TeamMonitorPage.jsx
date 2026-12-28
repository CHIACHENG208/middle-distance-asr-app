import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import DailyActionChip from '../../components/common/DailyActionChip';
import { buildRosterRows } from '../../pages/coach/today/rosterModel';
import { usePainToday } from '../../pages/coach/today/usePainToday';
import { getWeekStartMonday } from '../../utils/weeklySheetsEngine';
import { todayTaipei } from '../../utils/taipeiDate';
import GroupTabs from './GroupTabs';
import { groupOf, isLoadRising, splitByRecent } from './teamModel';
import { useAthletePanel } from '../athlete-panel/AthletePanelHost';

const HRV_TEXT = { green: ['正常', 'text-turf'], amber: ['偏低', 'text-sand'], red: ['低很多', 'text-track'] };

function Figure({ label, value, of, tone = 'text-ink' }) {
  return (
    <div className="px-4 py-3.5">
      <div className="text-sm text-muted">{label}</div>
      <div className={`mt-1 font-mono text-xl font-black tabular-nums ${tone}`}>
        {value}
        {of !== undefined && <span className="text-sm font-normal text-muted">/{of}</span>}
      </div>
    </div>
  );
}

/** 近 7 天負荷，直線是前 7 天 */
function LoadBar({ pmc, max }) {
  if (!pmc.weekLoad && !pmc.prevWeekLoad) return <span className="text-sm text-muted">沒有強度紀錄</span>;
  return (
    <div className="flex items-center gap-2 text-sm" title={`近 7 天 ${pmc.weekLoad}，前 7 天 ${pmc.prevWeekLoad}`}>
      <span className="relative h-2.5 w-28 rounded-xs bg-subtle">
        <span className="absolute inset-y-0 left-0 rounded-r-sm bg-turf" style={{ width: `${(pmc.weekLoad / max) * 100}%` }} />
        {pmc.prevWeekLoad > 0 && <span className="absolute -inset-y-0.5 w-0.5 bg-mark" style={{ left: `calc(${(pmc.prevWeekLoad / max) * 100}% - 1px)` }} />}
      </span>
      <span className="font-mono font-bold text-ink">{Math.round(pmc.weekLoad)}</span>
    </div>
  );
}

/** 選手狀態首頁：先看全隊或一組誰需要處理，點一位直接在右側看課表與身體 */
export default function TeamMonitorPage({ group, onGroup, onOpen }) {
  const { teamSnapshots, trainingGroups, workouts, getAthleteWeeklySheet, appConfig } = useApp();
  const panel = useAthletePanel();
  const [onlyAlert, setOnlyAlert] = useState(false);
  const today = useMemo(() => todayTaipei(), []);
  const thresholds = appConfig.thresholds;
  const pain = usePainToday(today);
  const rows = useMemo(
    () =>
      buildRosterRows(teamSnapshots, {
        today,
        weekStart: getWeekStartMonday(today),
        workouts,
        getSheet: getAthleteWeeklySheet,
        competitionResults: [],
        standards: appConfig.qualifying_standards,
        painByAthlete: pain.byAthlete,
        painLoaded: pain.loaded,
      }),
    [teamSnapshots, today, workouts, getAthleteWeeklySheet, appConfig.qualifying_standards, pain.byAthlete, pain.loaded]
  );
  const shown = rows.filter((r) => group === 'all' || groupOf(r.athlete) === group);
  const filtered = onlyAlert ? shown.filter((r) => r.attention) : shown;
  const { active, quiet } = splitByRecent(filtered, today);
  const max = Math.max(1, ...active.flatMap((r) => [r.phys.pmc.weekLoad || 0, r.phys.pmc.prevWeekLoad || 0]));
  const rising = shown.filter((r) => isLoadRising(r.phys.pmc, thresholds)).length;
  const attention = shown.filter((r) => r.attention).length;
  const reportedToday = shown.filter((r) => r.reportStatus !== 'missing').length;

  const openOne = (id) => {
    if (panel) {
      panel.openPanel(
        id,
        shown.map((r) => r.athlete.id)
      );
      return;
    }
    onOpen(id);
  };

  return (
    <div className="home-wrap space-y-3.5 num-precision">
      <section className="hero-block flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="space-y-1">
          <div className="text-sm text-[rgb(var(--hero-soft))]">
            選手狀態 · 共 {shown.length} 人 · 今天已回報 {reportedToday} 人
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-scoreboard text-4xl font-black leading-none text-[rgb(var(--hero-accent))] tabular-nums">
              {attention}
            </span>
            <span className="text-base font-bold">
              {attention > 0 ? '人今天需要減量或處理' : '目前沒有人需要減量或停練'}
            </span>
          </div>
        </div>
        {attention > 0 && (
          <button
            type="button"
            aria-pressed={onlyAlert}
            onClick={() => setOnlyAlert((v) => !v)}
            className={`h-11 rounded-xs px-4 text-sm font-bold ${
              onlyAlert ? 'bg-[rgb(var(--hero-accent))] text-[rgb(var(--hero-on-accent))]' : 'bg-track text-white hover:bg-track-dark'
            }`}
          >
            {onlyAlert ? `顯示全部（${shown.length}）` : `只看要處理（${attention}）`}
          </button>
        )}
      </section>

      <section className="field-sheet overflow-hidden">
        <GroupTabs
          groups={trainingGroups}
          value={group}
          onChange={onGroup}
          countOf={(id) => (id === 'all' ? rows.length : rows.filter((r) => groupOf(r.athlete) === id).length)}
        />
        <div data-guide="figures" className="cell-grid grid grid-cols-2 sm:grid-cols-4">
          <Figure label="要減量或處理" value={attention} of={shown.length} tone={attention ? 'text-alert' : 'text-ink'} />
          <Figure label="負荷增加較快" value={rising} of={shown.length} tone={rising ? 'text-sand' : 'text-ink'} />
          <Figure label="今天已回報" value={reportedToday} of={shown.length} />
          <Figure label="近 14 天有紀錄" value={shown.length - splitByRecent(shown, today).quiet.filter((r) => !r.attention).length} of={shown.length} />
        </div>
      </section>

      <section className="field-sheet overflow-hidden">
        <div className="card-band flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
          <h2 className="text-base font-black text-ink">有紀錄的選手 {active.length} 人</h2>
          <p className="text-sm text-muted">負荷＝分鐘 × 吃力程度；綠條是近 7 天，直線是前 7 天</p>
        </div>
        {active.length ? (
          <ul className="divide-y divide-line">
            {active.map((r) => {
              const { pmc, hrv, subjective } = r.phys;
              const log = [...(r.athlete.trainingLog || [])]
                .filter((l) => Number(l.doms) > 0)
                .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
              const doms = subjective.doms ?? log?.doms;
              const hrvText = hrv.hasMeasuredHrv ? HRV_TEXT[hrv.hrvStatus] || ['累積中', 'text-muted'] : null;
              return (
                <li data-guide="person" key={r.athlete.id}>
                  <button
                    type="button"
                    onClick={() => openOne(r.athlete.id)}
                    className={`grid min-h-14 w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-left hover:bg-subtle/60 md:grid-cols-[10rem_minmax(0,1.4fr)_minmax(0,1fr)_8rem_5.5rem_1.25rem] ${
                      r.attention ? 'bg-alert-tint/45' : ''
                    }`}
                  >
                    <span>
                      <strong className="text-base text-ink">{r.athlete.name}</strong>
                      <span className="block text-sm text-muted">
                        {[r.athlete.grade, r.athlete.mainEvent].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="order-last col-span-2 md:order-none md:col-span-1">
                      <DailyActionChip action={r.phys.dailyAction} />
                    </span>
                    <span className="order-last col-span-2 md:order-none md:col-span-1">
                      <LoadBar pmc={pmc} max={max} />
                      {isLoadRising(pmc, thresholds) && (
                        <span className="text-sm font-bold text-sand">
                          比平常多 {Math.round((pmc.acwr - 1) * 100)}%
                        </span>
                      )}
                    </span>
                    <span className="hidden text-sm text-muted md:block">
                      HRV {hrvText ? <strong className={hrvText[1]}>{hrvText[0]}</strong> : '沒有資料'}
                      <span className="block">
                        痠痛 {doms ? <strong className="font-mono text-ink">{doms}/5</strong> : '沒有資料'}
                      </span>
                    </span>
                    <span className="hidden text-right text-sm text-muted md:block">
                      {r.lastDate ? (
                        <>
                          最近
                          <span className="block font-mono text-ink">{r.lastDate.slice(5).replace('-', '/')}</span>
                        </>
                      ) : (
                        ''
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-6 text-base text-muted">
            {onlyAlert
              ? '目前篩選範圍內沒有需要減量或處理的選手。'
              : '近 14 天沒有人有紀錄。選手練後回報，或同步手錶之後，就會出現在這裡。'}
          </p>
        )}
      </section>

      {quiet.length > 0 && (
        <section data-guide="quiet" className="field-sheet p-4 space-y-2">
          <div>
            <h2 className="text-base font-black text-ink">近 14 天沒有紀錄 {quiet.length} 人</h2>
            <p className="text-sm text-muted">沒有資料不代表狀況好，點名字可以看課表與個人資料。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {quiet.map((r) => (
              <button
                key={r.athlete.id}
                type="button"
                onClick={() => openOne(r.athlete.id)}
                className="min-h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink hover:border-ink"
              >
                <strong>{r.athlete.name}</strong> <span className="text-muted">{r.athlete.mainEvent}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
