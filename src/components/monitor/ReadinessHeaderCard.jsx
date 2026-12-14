import React from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';

export default function ReadinessHeaderCard({
  analytics,
  readOnlyCoachFields = false,
  onApplyFatigued,
  onSyncGarmin,
  isSyncing = false,
}) {
  const { pmc, hrv, hooper, heat, subjective, readinessEval, orchestratedReadiness, hasWearableData } =
    analytics;
  const isHardOverride = Boolean(orchestratedReadiness?.isHardOverride || readinessEval?.isHardOverride);

  return (
    <section className="field-sheet overflow-hidden">
      {/* BUG-P1-1：五大局部骨骼／生長板紅旗最高權限硬覆寫橫幅 */}
      {isHardOverride && (
        <div className="bg-track text-white px-5 py-3 border-b border-track-dark space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>局部骨骼／生長板紅旗硬覆寫（STOP IMPACT &amp; REFER）</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 bg-ink/40 rounded-xs uppercase">
              凌駕準備度分數
            </span>
          </div>
          {(orchestratedReadiness?.localRedFlags?.hardTriggers || []).map((msg, i) => (
            <div key={i} className="text-xs text-white/95 pl-6">
              • {msg}
            </div>
          ))}
          {orchestratedReadiness?.localRedFlags?.medicalDisclaimer && (
            <div className="text-[11px] text-white/90 font-medium pl-6 pt-0.5">
              {orchestratedReadiness.localRedFlags.medicalDisclaimer}
            </div>
          )}
        </div>
      )}

      <div
        className={`px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3 ${
          readinessEval.isAlert
            ? 'bg-track-tint'
            : readinessEval.verdictStatus === 'normal'
              ? 'bg-paper'
              : 'bg-turf-tint'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-14 h-14 rounded-xs flex flex-col items-center justify-center font-scoreboard font-extrabold num-precision text-white ${
              readinessEval.isAlert
                ? 'bg-track'
                : readinessEval.verdictStatus === 'normal'
                  ? 'bg-ink'
                  : 'bg-turf'
            }`}
          >
            <span className="text-2xl leading-none">{readinessEval.readinessScore}</span>
            <span className="font-mono text-[10px] opacity-85 mt-0.5">/ 100</span>
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted">
              READINESS ASSESSMENT // {analytics.athlete.name} · 警示線 &lt;{' '}
              {readinessEval.alertLine ?? 60}
            </div>
            <div className="font-editorial-title text-base sm:text-lg font-bold text-ink mt-0.5">
              {readinessEval.verdictLabel}
            </div>
            <p className="font-mono text-xs text-muted mt-0.5 num-precision">
              {hasWearableData
                ? `晨間 HRV ${hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}（個人通道 ${hrv.swcLow}–${hrv.swcHigh}）`
                : `Hooper 恢復 ${hooper?.hasData ? `${hooper.total}/20` : '未填寫'}`}
              ｜TSB {pmc.tsb >= 0 ? '+' : ''}
              {pmc.tsb}｜ACWR {pmc.acwr.toFixed(2)}（{pmc.primaryLoadSource === 'HR' ? '心率' : '主觀'}）｜露點 {heat.dewPointC}°C
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSyncGarmin && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncGarmin}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-ink text-white text-xs font-bold hover:bg-ink/90 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? '同步 Garmin 中...' : '同步 Garmin 數據'}
            </button>
          )}
          {!readOnlyCoachFields && onApplyFatigued && readinessEval.isAlert && (
            <button
              type="button"
              onClick={onApplyFatigued}
              className="px-3.5 h-9 rounded-xs bg-track text-white text-xs font-bold hover:bg-track-dark"
            >
              一鍵切換偏疲勞減量課表
            </button>
          )}
        </div>
      </div>

      {/* 4 項即時狀態指標條 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-100 tabular-nums text-xs">
        <div className="p-3.5">
          {hasWearableData ? (
            <>
              <div className="text-slate-500 font-semibold">HRV 個人化常模狀態</div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
              </div>
              <div className="text-[11px] text-slate-500">
                個人平均 {hrv.mean60} ms ± {hrv.halfWidth} ms
                {hrv.rolling7d ? `（7日均 ${hrv.rolling7d}）` : ''}
              </div>
            </>
          ) : (
            <>
              <div className="text-slate-500 font-semibold">Hooper 身心恢復指標</div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">
                {hooper?.hasData ? `${hooper.total} / 20` : '待填微問卷'}
              </div>
              <div className="text-[11px] text-slate-500">{hooper?.label || '4 題身心恢復評估'}</div>
            </>
          )}
        </div>
        <div className="p-3.5">
          <div className="text-slate-500 font-semibold">TSB 疲勞平衡</div>
          <div className="text-base font-extrabold text-slate-900 mt-0.5">
            {pmc.tsb >= 0 ? '+' : ''}
            {pmc.tsb} AU
          </div>
          <div className="text-[11px] text-slate-500">{pmc.tsbLabel}</div>
        </div>
        <div className="p-3.5">
          <div className="text-slate-500 font-semibold">ACWR 急慢負荷比</div>
          <div className="text-base font-extrabold text-slate-900 mt-0.5">
            {pmc.acwr.toFixed(2)}
          </div>
          <div className="text-[11px] text-slate-500">{pmc.acwrLabel}</div>
        </div>
        <div className="p-3.5">
          <div className="text-slate-500 font-semibold">睡眠與肌肉痠痛</div>
          <div className="text-base font-extrabold text-slate-900 mt-0.5">
            {analytics.athlete.sleep.hours
              ? `${analytics.athlete.sleep.score ? `${analytics.athlete.sleep.score} 分 · ` : ''}${analytics.athlete.sleep.hours}h`
              : '睡眠待同步'}
          </div>
          <div className="text-[11px] text-slate-500">DOMS 痠痛 {subjective.doms} / 5</div>
        </div>
      </div>

      {readinessEval.alerts.length > 0 && (
        <div
          className={`px-4 py-3 border-t space-y-1 ${
            readinessEval.isAlert
              ? 'bg-rose-50/80 border-rose-200/80 text-rose-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {readinessEval.alerts.map((al, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs font-semibold">
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                  readinessEval.isAlert ? 'text-rose-600' : 'text-slate-500'
                }`}
              />
              <span className="font-extrabold">[{al.source}]</span>
              <span>{al.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
