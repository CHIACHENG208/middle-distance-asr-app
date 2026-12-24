import { useState } from 'react';
import { formatLoadRatio } from '../../engine/core/loadUnification';
import { PVL_DAILY_CAPS } from '../../engine/core/ewmaLoad';
import { parseExternalCsvActivities } from '../../engine/metricsEngine';
import { daysBetween } from '../../features/race-day/raceCountdown';
import { todayTaipei } from '../../utils/taipeiDate';
import AddLogForm from './AddLogForm';
import LoadChart from './LoadChart';
import PmcActivityTable from './PmcActivityTable';

const TONE = { red: 'text-track', amber: 'text-sand', green: 'text-turf' };
const WINDOWS = [7, 14, 30];
const TRACKS = [{ id: 'srpe', label: '整體' }, { id: 'pvl', label: '跳躍' }, { id: 'sel', label: '全速跑' }];
const seg = (on) => `h-10 px-3 text-sm font-bold ${on ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`;
const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

function Stat({ label, value, sub, tone = '' }) {
  return <div className="p-4"><div className="text-xs text-muted">{label}</div><div className={`mt-0.5 text-2xl font-bold tabular-nums ${TONE[tone] || 'text-ink'}`}>{value}</div><div className="text-xs text-muted">{sub}</div></div>;
}

/** 三種負荷分開看：整體、跳躍、全速跑。哪一種在增加，一看就知道 */
function TrackDetail({ analytics }) {
  const { threeTrackEwma: tracks, orchestratedReadiness: ready, athlete } = analytics;
  const [id, setId] = useState(athlete.groupId === 'jumps' ? 'pvl' : athlete.groupId === 'sprint' ? 'sel' : 'srpe');
  if (!tracks) return null;
  const t = tracks[id] || tracks.srpe;
  const maturity = ready?.maturityOffset;
  const mult = ready?.plyoCapMultiplier ?? 1;
  const cap = Math.round((PVL_DAILY_CAPS[maturity?.stage || 'circa'] || PVL_DAILY_CAPS.circa) * mult);
  const lastFast = (athlete.trainingLog || []).filter((l) => Number(l.sprintHssd90) > 0 || Number(l.sprintSel) > 0).map((l) => l.date).sort().pop();
  const since = lastFast ? Math.max(0, daysBetween(lastFast, todayTaipei())) : null;
  const ramp = t.weeklyRampPct ?? 0;
  const [rampText, rampTone] = ramp > 25 ? ['增加太快', 'red'] : ramp > 10 ? ['增加偏快', 'amber'] : ramp < -25 ? ['少很多', ''] : ['變化不大', ''];
  const empty = !(t.acute > 0) && !(t.chronic > 0);
  return (
    <section data-guide="track" className="field-sheet overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h3 className="text-base font-bold text-ink">分開看</h3>
        <div className="flex overflow-hidden rounded-xs border border-line">{TRACKS.map((x) => <button key={x.id} type="button" aria-pressed={id === x.id} onClick={() => setId(x.id)} className={seg(id === x.id)}>{x.label}</button>)}</div>
      </div>
      {empty ? <p className="p-4 text-sm text-muted">{id === 'pvl' ? '還沒有跳躍紀錄' : id === 'sel' ? '還沒有全速跑紀錄' : '還沒有負荷紀錄'}</p> : (
        <div className="grid grid-cols-2 divide-x divide-line sm:grid-cols-3">
          <Stat label="最近 7 天平均" value={Math.round(t.acute)} sub={`最近 28 天平均 ${Math.round(t.chronic)}`} />
          <Stat label="比上週" value={`${signed(ramp)}%`} sub={rampText} tone={rampTone} />
          {id === 'srpe' && <Stat label="每天差多少" value={t.monotony ?? '—'} sub={t.monotonyAlert ? '每天都差不多重，要有輕有重' : '2 以上代表每天都一樣重'} tone={t.monotonyAlert ? 'red' : ''} />}
          {id === 'sel' && <Stat label="上次全速跑" value={since === null ? '沒有紀錄' : since === 0 ? '今天' : `${since} 天前`} sub="超過 10 天會提醒" tone={since >= 10 ? 'red' : ''} />}
          {id === 'pvl' && <Stat label="一天跳躍上限" value={cap} sub={mult < 1 ? '正在快速長高，上限先打 75 折' : maturity?.valid ? maturity.stageLabel : '量身高後會更準'} />}
        </div>
      )}
      {empty && id === 'pvl' && mult < 1 && <p className="border-t border-line px-4 py-3 text-sm text-track">正在快速長高，一天跳躍上限先降到 {cap}。</p>}
    </section>
  );
}

/** 訓練負荷：這週多少、和平常比、走勢、每一筆紀錄 */
export default function PmcLoadPanel({ analytics, loadMode = 'auto', onChangeLoadMode, chartPresets = {}, onUpdateChartPresets, onUpdateField, onAddTrainingLog, onDeleteTrainingLog, onImportCsvLogs, onInspectDynamics, showToast }) {
  const { pmc, athlete } = analytics;
  const [days, setDays] = useState(Number(chartPresets?.pmcWindowDays) || 14);
  const logs = pmc.history.slice(-Math.max(7, days));
  const hasLogs = pmc.history.length > 0;
  const unread = pmc.buildingPhase || pmc.loadUnreadable;

  const add = async (entry, { shoeId, km }) => {
    const gear = (athlete.gear || []).map((g) => (g.id === shoeId && km > 0 ? { ...g, distanceKm: Number((g.distanceKm + km).toFixed(1)) } : g));
    const subjective = { borg: entry.borg, cr10: entry.cr10, durationMin: entry.durationMin, doms: entry.doms, avgHr: entry.avgHr };
    if (onAddTrainingLog) {
      await onAddTrainingLog(athlete.id, entry, { updatedGear: gear, updatedSubjective: subjective });
      return;
    }
    onUpdateField({ trainingLog: [...athlete.trainingLog, entry], gear, subjective });
    showToast?.('已加入');
  };
  const importCsv = async (text) => {
    try {
      if (onImportCsvLogs) {
        await onImportCsvLogs(athlete.id, text);
        return;
      }
      const rows = parseExternalCsvActivities(text);
      if (!rows.length) {
        showToast?.('讀不到紀錄，檔案要有日期、時間或距離', 'error');
        return;
      }
      onUpdateField({ trainingLog: [...athlete.trainingLog, ...rows] });
      showToast?.(`已匯入 ${rows.length} 筆`);
    } catch {
      showToast?.('這個檔案讀不出來', 'error');
    }
  };
  const remove = (id) => (onDeleteTrainingLog ? onDeleteTrainingLog(athlete.id, id) : onUpdateField({ trainingLog: athlete.trainingLog.filter((x) => x.id !== id) }));

  return (
    <div className="space-y-4">
      {!hasLogs ? <p className="field-sheet p-6 text-center text-sm text-muted">還沒有訓練紀錄。選手練後回報或同步手錶之後，這裡會出現負荷走勢。</p> : (
        <section className="field-sheet overflow-hidden">
          <div data-guide="load" className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
            <Stat label="這 7 天" value={Math.round(pmc.weekLoad ?? 0)} sub={`前 7 天 ${Math.round(pmc.prevWeekLoad ?? 0)}`} />
            <Stat label="和平常比" value={formatLoadRatio(pmc)} sub={pmc.acwrLabel} tone={unread || (pmc.acwr >= 0.8 && pmc.acwr <= 1.3) ? '' : pmc.acwrStatus} />
            <Stat label="體能（6 週累積）" value={pmc.ctl} sub={`這週 ${signed(pmc.weeklyCtlDelta)}`} />
            <Stat label="體能減疲勞" value={unread ? '—' : signed(pmc.tsb)} sub={pmc.tsbLabel} tone={unread ? '' : pmc.tsbStatus} />
          </div>
          <div data-guide="chart" className="space-y-3 border-t border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex overflow-hidden rounded-xs border border-line">{WINDOWS.map((d) => <button key={d} type="button" aria-pressed={days === d} onClick={() => { setDays(d); onUpdateChartPresets?.({ pmcWindowDays: d }); }} className={seg(days === d)}>{d} 筆</button>)}</div>
              {onChangeLoadMode && (athlete.trainingLog || []).some((l) => Number(l.avgHr) > 0) ? <div className="flex overflow-hidden rounded-xs border border-line">{[['srpe', '用吃力程度算'], ['auto', '有心率就用心率']].map(([id, label]) => <button key={id} type="button" aria-pressed={loadMode === id} onClick={() => onChangeLoadMode(id)} className={seg(loadMode === id)}>{label}</button>)}</div> : null}
            </div>
            {logs.length >= 2 ? <LoadChart logs={logs} /> : <p className="text-sm text-muted">再多一筆紀錄就會畫出走勢</p>}
          </div>
        </section>
      )}
      {hasLogs && <TrackDetail analytics={analytics} />}
      <AddLogForm gear={athlete.gear || []} onAdd={add} onImport={importCsv} />
      {hasLogs && <PmcActivityTable mode={loadMode} history={pmc.history} gear={athlete.gear} onInspectRow={onInspectDynamics} onDeleteRow={remove} />}
    </div>
  );
}
