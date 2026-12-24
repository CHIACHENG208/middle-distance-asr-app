import { AlertTriangle, RefreshCw } from 'lucide-react';
import { formatHrvBand, formatHrvLatest } from '../../engine/core/hrvMonitor';

const TONE = { red: 'text-track', amber: 'text-sand', green: 'text-turf' };
const FEEL = [['睡眠', 'sleep'], ['疲勞', 'fatigue'], ['痠痛', 'doms'], ['壓力', 'stress']];

function Cell({ label, value, sub }) {
  return (
    <div className="p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-base font-bold tabular-nums text-ink">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** 今天的身體：最大的字是今天怎麼做，下面是依據。負荷的數字在「負荷」那一頁，這裡不重複 */
export default function ReadinessHeaderCard({ analytics, readOnlyCoachFields = false, onApplyFatigued, onSyncGarmin, isSyncing = false }) {
  const { hrv, hooper, readinessEval, orchestratedReadiness, hasWearableData, dailyAction, athlete } = analytics;
  const stop = Boolean(orchestratedReadiness?.isHardOverride || readinessEval?.isHardOverride);
  const flags = orchestratedReadiness?.localRedFlags;
  const reasons = dailyAction?.reasons?.length ? dailyAction.reasons : readinessEval.alerts.map((a) => a.message);
  const { sleep } = athlete;
  return (
    <section data-guide="status" className="field-sheet overflow-hidden">
      {stop && (
        <div role="alert" className="space-y-1 bg-track px-4 py-3 text-white">
          <p className="flex items-center gap-2 text-base font-bold"><AlertTriangle className="h-5 w-5 shrink-0" />今天先停止跑跳</p>
          {(flags?.hardTriggers || []).map((x) => <p key={x} className="text-sm">{x}</p>)}
          {flags?.medicalDisclaimer && <p className="text-xs">{flags.medicalDisclaimer}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <h2 className={`text-xl font-bold ${TONE[dailyAction?.tone] || 'text-ink'}`}>{dailyAction?.label || readinessEval.verdictLabel}</h2>
          {reasons.map((x) => <p key={x} className="mt-1 text-sm text-ink">{x}</p>)}
          {readinessEval.hasEvidence !== false && <p className="mt-1 text-xs text-muted">狀態分 {readinessEval.scoreText}，低於 {readinessEval.alertLine ?? 60} 會提醒</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!readOnlyCoachFields && onApplyFatigued && readinessEval.isAlert && <button type="button" onClick={onApplyFatigued} className="h-11 rounded-xs bg-track px-4 text-sm font-bold text-white hover:bg-track-dark">改成減量課表</button>}
          {onSyncGarmin && hasWearableData && <button type="button" disabled={isSyncing} onClick={onSyncGarmin} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-4 text-sm font-bold text-ink hover:border-ink disabled:opacity-60"><RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />{isSyncing ? '同步中…' : '同步手錶'}</button>}
        </div>
      </div>
      <div className="grid grid-cols-2 divide-x divide-y divide-line border-t border-line sm:grid-cols-4 sm:divide-y-0">
        {FEEL.map(([label, key]) => <Cell key={key} label={label} value={hooper?.[key] ? `${hooper[key]} / 5` : '沒填'} />)}
      </div>
      {(hasWearableData || sleep.hours) && (
        <div className="grid grid-cols-2 divide-x divide-line border-t border-line sm:grid-cols-3">
          {hasWearableData && <Cell label="早上 HRV" value={formatHrvLatest(hrv)} sub={hrv.baselineReady ? `平常 ${formatHrvBand(hrv)}` : `平常值${formatHrvBand(hrv)}`} />}
          {hasWearableData && <Cell label="靜息心率" value={hrv.todayRhr ? `${hrv.todayRhr} 下` : '沒有資料'} sub={hrv.rhrBaseline ? `平常 ${hrv.rhrBaseline}` : hrv.rhrLabel} />}
          {sleep.hours ? <Cell label="睡眠" value={`${sleep.hours} 小時`} sub={sleep.score ? `手錶 ${sleep.score} 分` : ''} /> : null}
        </div>
      )}
    </section>
  );
}
