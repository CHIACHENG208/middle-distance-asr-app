import { formatSecForInput, parseTimeToSec } from '../../engine/physiology';
import { formatHrvBand, hrvAxisRange } from '../../engine/core/hrvMonitor';
import { todayTaipei } from '../../utils/taipeiDate';
import NumberInput from '../common/NumberInput';
import BiomechanicsPanel from './BiomechanicsPanel';

const TONE = { red: 'text-track', amber: 'text-sand', green: 'text-turf', pending: 'text-muted' };
const DOT = { green: 'bg-turf', amber: 'bg-sand', red: 'bg-track', pending: 'bg-muted' };
const field = 'h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-bold tabular-nums text-ink outline-none focus:border-track';

function Morning({ analytics, onUpdateField }) {
  const { hrv, athlete } = analytics;
  const { min, max } = hrvAxisRange(hrv);
  const at = (v) => Math.max(2, Math.min(98, ((v - min) / (max - min)) * 100));
  const now = hrv.rolling7d ?? hrv.todayRmssd;
  // 帶著量的日期一起存，隔天就不會把昨天的數字當成今天的
  const put = (group, key) => (e) => onUpdateField({ [group]: { ...athlete[group], [key]: Number(e.target.value) || null, measuredOn: todayTaipei() } });
  return (
    <section data-guide="morning" className="field-sheet space-y-4 p-4">
      <h3 className="text-base font-bold text-ink">早上的手錶數據</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['hrv', 'todayRmssd', 'HRV'], ['hrv', 'todayRhr', '靜息心率'], ['sleep', 'hours', '睡幾小時', 0.5], ['sleep', 'score', '睡眠分數']].map(([group, key, label, step]) => (
          <label key={key} className="block space-y-1"><span className="text-xs text-muted">{label}</span><NumberInput step={step} value={athlete[group][key] ?? ''} onChange={put(group, key)} className={field} /></label>
        ))}
      </div>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between text-xs text-muted"><span>平常範圍 {formatHrvBand(hrv)}</span><span>7 天平均 {hrv.rolling7d ?? '—'}</span></div>
        <div className="relative h-5 overflow-hidden rounded-xs bg-subtle">
          {hrv.baselineReady && <div className="absolute inset-y-0 bg-turf/30" style={{ left: `${at(hrv.swcLow)}%`, width: `${Math.max(4, at(hrv.swcHigh) - at(hrv.swcLow))}%` }} />}
          {now != null && <div className={`absolute inset-y-1 -ml-1.5 w-3 rounded-xs ${DOT[hrv.hrvStatus]}`} style={{ left: `${at(now)}%` }} />}
        </div>
        <p className={`text-sm font-bold ${TONE[hrv.hrvStatus]}`}>{hrv.hrvLabel}</p>
        <p className={`text-sm ${TONE[hrv.rhrStatus]}`}>靜息心率：{hrv.rhrLabel}</p>
      </div>
    </section>
  );
}

function AerobicTest({ analytics, onUpdateField }) {
  const { ef, athlete } = analytics;
  const t = athlete.aerobicTest;
  const pace = (key) => (e) => { const sec = parseTimeToSec(e.target.value); if (sec > 60 && sec !== t[key]) onUpdateField({ aerobicTest: { ...t, [key]: sec } }); };
  const hr = (key) => (e) => onUpdateField({ aerobicTest: { ...t, [key]: Number(e.target.value) || 0 } });
  return (
    <section className="space-y-3">
      <div><h3 className="text-sm font-bold text-ink">長跑後半會不會掉</h3><p className="text-xs text-muted">同一趟長跑分前後兩半，填配速和平均心率</p></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['half1PaceSec', '前半配速'], ['half1Hr', '前半心率'], ['half2PaceSec', '後半配速'], ['half2Hr', '後半心率']].map(([key, label]) => (
          <label key={key} className="block space-y-1"><span className="text-xs text-muted">{label}</span>
            {/Pace/.test(key) ? <input defaultValue={t[key] > 0 ? formatSecForInput(t[key], 0) : ''} placeholder="例：4:30" onBlur={pace(key)} className={field} /> : <NumberInput value={t[key] || ''} onChange={hr(key)} className={field} />}
          </label>
        ))}
      </div>
      {ef.overallEf > 0 && <p className={`text-sm font-bold ${TONE[ef.status]}`}>後半效率掉 {ef.paHrPct}%，{ef.label}</p>}
    </section>
  );
}

/** 身體：手錶早上的數據、最近練得多累、少用的測驗收在下面 */
export default function RecoveryDynamicsPanel({ analytics, onUpdateField }) {
  const { srpeDistribution: dist, hasWearableData, karvonen, athlete } = analytics;
  const hasForm = ['paceSecPerKm', 'gctMs', 'voCm', 'powerW'].some((k) => athlete.biomechanics[k] > 0);
  return (
    <div className="space-y-4">
      {hasWearableData && <Morning analytics={analytics} onUpdateField={onUpdateField} />}
      {dist.totalAu > 0 && (
        <section data-guide="zones" className="field-sheet space-y-3 p-4">
          <h3 className="text-base font-bold text-ink">練的輕重比例</h3>
          {dist.zones.map((z) => (
            <div key={z.id} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 text-sm"><span className="text-ink">{z.label}</span><span className="h-2 overflow-hidden rounded-full bg-subtle"><span className="block h-full bg-ink/70" style={{ width: `${z.pct}%` }} /></span><span className="w-24 text-right tabular-nums text-muted">{z.pct}%，{z.minutes} 分</span></div>
          ))}
        </section>
      )}
      <details data-guide="tests" className="field-sheet" open={hasForm}>
        <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-bold text-ink">心率區間、長跑測試、跑姿</summary>
        <div className="space-y-6 border-t border-line p-4">
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-ink">心率區間<span className="ml-2 text-xs font-normal text-muted">最高 {analytics.hrMax}{athlete.hrMaxMeasured ? '（實測）' : '（用年齡推算，實測會更準）'}</span></h3>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">{karvonen.zones.map((z) => <div key={z.id}><dt className="text-xs text-muted">{z.name}</dt><dd className="text-base font-bold tabular-nums text-ink">{z.low}–{z.high}</dd></div>)}</dl>
          </section>
          <AerobicTest key={athlete.id} analytics={analytics} onUpdateField={onUpdateField} />
          <BiomechanicsPanel analytics={analytics} onUpdateField={onUpdateField} />
        </div>
      </details>
    </div>
  );
}
