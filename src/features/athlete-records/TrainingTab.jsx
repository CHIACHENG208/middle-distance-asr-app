import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { todayTaipei } from '../../utils/taipeiDate';
import { formatHrvBand, formatHrvLatest, hrvAxisRange } from '../../engine/core/hrvMonitor';
import { formatLoadRatio } from '../../engine/core/loadUnification';
import { useCopy } from '../site-copy/useCopy';
import { dailyLoads, weekOverWeek } from './recordsModel';

const WD = '日一二三四五六';
const wd = (iso) => WD[new Date(`${iso}T00:00:00Z`).getUTCDay()];

function LoadBars({ daily }) {
  const max = Math.max(100, ...daily.map((d) => d.load));
  return (
    <div className="flex h-32 items-end gap-1" role="img" aria-label={`最近 14 天的練習量，最多的一天 ${Math.round(max)}`}>
      {daily.map((d, i) => (
        <div key={d.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1 text-center">
          <div className={`mx-auto w-full max-w-[1.25rem] rounded-xs ${i >= 7 ? 'bg-track' : 'bg-line'}`} style={{ height: `${d.load ? Math.max(4, (d.load / max) * 100) : 0}%` }} />
          <span className={`text-xs ${i === daily.length - 1 ? 'font-bold text-ink' : 'text-muted'}`}>{wd(d.date)}</span>
        </div>
      ))}
    </div>
  );
}

function Band({ label, value, note, left, right, at, tone = 'bg-mark' }) {
  const clamp = (x) => Math.max(1, Math.min(99, x));
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-bold text-ink">{label}</span><span className="font-black tabular-nums text-ink">{value}</span></div>
      <div className="relative h-3 rounded-xs bg-subtle">
        {left !== null && <div className="absolute inset-y-0 rounded-xs bg-turf/35" style={{ left: `${clamp(left)}%`, width: `${Math.max(4, clamp(right) - clamp(left))}%` }} />}
        {at !== null && <div className={`absolute -inset-y-1 w-1.5 -translate-x-1/2 rounded-xs ${tone}`} style={{ left: `${clamp(at)}%` }} />}
      </div>
      <p className="text-xs text-muted">{note}</p>
    </div>
  );
}

const Q4 = [['sleep', '睡眠'], ['fatigue', '疲勞'], ['doms', '痠痛'], ['stress', '壓力']];

/** 我的訓練：這週照課表多少、兩週練習量、身體恢復、最近紀錄 */
export default function TrainingTab({ physiology, compliance, ui = {}, thresholds = {} }) {
  const t = useCopy();
  const today = todayTaipei();
  const { pmc = {}, hrv = {}, hooper = {}, hasWearableData } = physiology || {};
  const daily = useMemo(() => dailyLoads(pmc.history, today), [pmc.history, today]);
  const wow = weekOverWeek(daily);
  const logs = useMemo(() => [...(pmc.history || [])].reverse().slice(0, 15), [pmc.history]);
  const showHrv = hasWearableData && ui.show_hrv !== false && hrv.hasMeasuredHrv !== false;
  const axis = showHrv ? hrvAxisRange(hrv) : { min: 0, max: 1 };
  const hp = (v) => ((v - axis.min) / Math.max(1, axis.max - axis.min)) * 100;
  const hasRatio = formatLoadRatio(pmc) !== '—';
  const rp = (v) => ((v - 0.4) / 1.4) * 100;

  return (
    <div className="space-y-4">
      {compliance?.hasPlan && (
        <section data-guide="week" className="field-sheet space-y-2 p-4">
          <div className="band-top flex items-baseline justify-between gap-2"><h2 className="text-base font-black text-ink">{t('athlete.records.weekProgress')}</h2><span className="text-lg font-black tabular-nums text-ink">{compliance.compliancePct ?? 0}%</span></div>
          <div className="h-2.5 overflow-hidden rounded-xs bg-subtle"><div className="h-full bg-turf" style={{ width: `${Math.min(100, compliance.compliancePct || 0)}%` }} /></div>
          <p className="text-sm text-muted">{compliance.plannedKm > 0 ? `跑了 ${compliance.actualKm} km，課表 ${compliance.plannedKm} km。` : ''}{compliance.status === 'over' ? '比課表多，接下來幾天不要自己加練。' : ''}</p>
        </section>
      )}

      <section data-guide="bars" className="field-sheet space-y-3 p-4">
        <div>
          <h2 className="band-top mb-3 text-base font-black text-ink">最近兩週練多少</h2>
          <p className="text-sm text-muted">
            {!wow.days ? t('athlete.status.noHistory') : `最近 7 天練了 ${wow.days} 天${wow.pct === null ? '' : wow.pct === 0 ? '，和前一週一樣' : `，比前一週${wow.pct > 0 ? '多' : '少'} ${Math.abs(wow.pct)}%`}。`}
          </p>
        </div>
        {daily.some((d) => d.load) && <LoadBars daily={daily} />}
        {daily.some((d) => d.load) && <p className="text-xs text-muted">高度＝練的分鐘 × 自己覺得多累。右邊 7 根是最近 7 天。</p>}
      </section>

      <section data-guide="body" className="field-sheet space-y-4 p-4">
        <h2 className="band-top text-base font-black text-ink">身體恢復</h2>
        {showHrv && (
          <Band label="早上 HRV" value={formatHrvLatest(hrv)} left={hrv.baselineReady ? hp(hrv.swcLow) : null} right={hp(hrv.swcHigh)} at={hp(hrv.todayRmssd)} tone={hrv.hrvStatus === 'red' ? 'bg-track' : 'bg-mark'} note={hrv.baselineReady ? `綠色是你平常的範圍 ${formatHrvBand(hrv)}` : `還在記錄你平常的範圍，${formatHrvBand(hrv)}`} />
        )}
        {hooper.hasData ? (
          <div className="grid grid-cols-4 gap-2 text-center">
            {Q4.map(([k, label]) => <div key={k} className="rounded-xs bg-paper py-2"><div className="text-xs text-muted">{label}</div><div className="text-lg font-black tabular-nums text-ink">{hooper[k] ?? '—'}</div></div>)}
            <p className="col-span-4 text-left text-xs text-muted">1 最好，5 最差</p>
          </div>
        ) : <p className="text-sm text-muted">{t('athlete.status.hooperEmpty')}</p>}
        {ui.show_acwr !== false && hasRatio && (
          <Band label="最近練的量，和前一個月比" value={formatLoadRatio(pmc)} left={rp(0.8)} right={rp(Number(thresholds.acwr_warning) || 1.3)} at={rp(pmc.acwr)} tone={pmc.acwr > (Number(thresholds.acwr_danger) || 1.5) ? 'bg-track' : 'bg-mark'} note="綠色是平穩。超過右邊代表突然加太多。" />
        )}
        <Link data-guide="terms" to="/athlete/glossary" className="inline-flex min-h-11 items-center text-sm font-bold text-track underline underline-offset-4">這些數字是什麼意思</Link>
      </section>

      <section data-guide="logs" className="field-sheet">
        <h2 className="card-band px-4 py-2.5 text-base font-black text-ink">{t('athlete.records.recentTitle')}</h2>
        {!logs.length && <p className="p-4 text-sm text-muted">{t('athlete.records.empty')}</p>}
        <ul className="divide-y divide-line">
          {logs.map((row) => (
            <li key={row.id || row.date} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-ink">{row.note || '練習'}</span>
                <span className="block text-sm text-muted">{[`${String(row.date).slice(5, 10).replace('-', '/')}（${wd(String(row.date).slice(0, 10))}）`, Number(row.durationMin) > 0 ? `${row.durationMin} 分` : '', row.distanceKm ? `${row.distanceKm} km` : '', Number(row.avgHr) > 0 ? `心率 ${row.avgHr}` : ''].filter(Boolean).join('　')}</span>
              </span>
              {Number(row.cr10) > 0 && <span className="shrink-0 text-right"><span className="block text-xs text-muted">多累</span><strong className="tabular-nums text-ink">{row.cr10}/10</strong></span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
