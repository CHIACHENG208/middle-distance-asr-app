import { formatLoadRatio } from '../../engine/core/loadUnification';
import React from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  HeartPulse,
  Moon,
  ShieldAlert,
  Thermometer,
} from 'lucide-react';
import { useCopy } from '../../features/site-copy/useCopy';
import { formatHrvBand } from '../../engine/core/hrvMonitor';

export default function AthleteReadinessSummaryCard({
  currentAthlete,
  fullPhysiology,
  ui,
  thresholds,
}) {
  const t = useCopy();
  const { pmc, hrv, hooper, heat, readinessEval, orchestratedReadiness, hasWearableData } =
    fullPhysiology;
  const isHardOverride = Boolean(orchestratedReadiness?.isHardOverride || readinessEval?.isHardOverride);

  return (
    <section className="field-sheet overflow-hidden">
      {isHardOverride && (
        <div className="bg-track text-white px-4 py-3 border-b border-track-dark space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>局部骨骼／生長板紅旗警戒：強制暫停高衝擊跑跳</span>
          </div>
          {(orchestratedReadiness?.localRedFlags?.hardTriggers || []).map((msg, i) => (
            <div key={i} className="text-[0.6875rem] text-white/95 pl-5">
              • {msg}
            </div>
          ))}
          {orchestratedReadiness?.localRedFlags?.medicalDisclaimer && (
            <div className="text-[0.6875rem] text-white/90 pl-5">
              {orchestratedReadiness.localRedFlags.medicalDisclaimer}
            </div>
          )}
        </div>
      )}
      <div
        className={`p-4 flex items-center gap-3.5 border-b border-line ${
          readinessEval.isAlert
            ? 'bg-track-tint'
            : readinessEval.verdictStatus === 'normal'
              ? 'bg-paper'
              : 'bg-turf-tint'
        }`}
      >
        <div
          className={`w-14 h-14 rounded-xs flex flex-col items-center justify-center text-white font-scoreboard font-extrabold num-precision shrink-0 ${
            readinessEval.isAlert
              ? 'bg-track'
              : readinessEval.verdictStatus === 'normal'
                ? 'bg-ink'
                : 'bg-turf'
          }`}
        >
          <span className="text-2xl leading-none">{readinessEval.scoreText}</span>
          <span className="font-mono text-[0.625rem] opacity-85 mt-0.5">/ 100</span>
        </div>
        <div className="min-w-0">
          <div className="font-mono text-[0.625rem] font-bold uppercase tracking-wider text-muted">
            READINESS INDEX // ALERT &lt; {readinessEval.alertLine ?? 60}
          </div>
          <div className="font-editorial-title text-base font-bold text-ink leading-snug mt-0.5">
            {readinessEval.verdictLabel}
          </div>
          <div className="font-mono text-xs text-muted mt-0.5 num-precision">
            CTL {pmc.ctl} · TSB {pmc.tsb >= 0 ? '+' : ''}
            {pmc.tsb} · DOMS {fullPhysiology.subjective.doms ?? '—'}/5
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-line text-xs num-precision">
        {ui.show_acwr && (
          <div className="p-3">
            <div className="text-muted font-medium">近期負荷變化</div>
            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">{formatLoadRatio(pmc)}</div>
            <div className="font-mono text-[0.625rem] text-muted">{pmc.acwrLabel}</div>
          </div>
        )}

        {hasWearableData && ui.show_hrv ? (
          <div className="p-3">
            <div className="text-muted font-medium flex items-center gap-1">
              <HeartPulse className="w-3 h-3 text-track" />
              晨間 HRV
            </div>
            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
              {hrv.hasMeasuredHrv !== false ? `${hrv.todayRmssd} ms` : '待實測'}
            </div>
            <div className="font-mono text-[0.625rem] text-muted">範圍 {formatHrvBand(hrv)}</div>
          </div>
        ) : (
          <div className="p-3">
            <div className="text-muted font-medium flex items-center gap-1">
              <Activity className="w-3 h-3 text-track" />
              Hooper 恢復
            </div>
            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
              {hooper.hasData ? `${hooper.total}/20` : '未填寫'}
            </div>
            <div className="font-mono text-[0.625rem] text-muted">{hooper.label}</div>
          </div>
        )}

        {ui.show_sleep && (
          <div className="p-3">
            <div className="text-muted font-medium flex items-center gap-1">
              <Moon className="w-3 h-3 text-turf" />
              {t('athlete.status.sleepTitle')}
            </div>
            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
              {currentAthlete.sleep?.hours ? `${currentAthlete.sleep.hours} hr` : t('athlete.status.sleepEmpty')}
            </div>
            <div className="font-mono text-[0.625rem] text-muted">
              {currentAthlete.sleep?.score
                ? `品質 ${currentAthlete.sleep.score} 分`
                : hooper.hasData
                  ? `自評睡眠 ${hooper.sleep ?? "—"}/5`
                  : '可於快速回報填寫'}
            </div>
          </div>
        )}

        {ui.show_trimp && (
          <div className="p-3">
            <div className="text-muted font-medium flex items-center gap-1">
              <Flame className="w-3 h-3 text-sand" />
              {pmc.primaryLoadSource === 'HR' ? '最近 TRIMP' : '最近 sRPE'}
            </div>
            <div className="font-scoreboard text-2xl font-bold text-ink mt-0.5">
              {pmc.primaryLoadSource === 'HR' ? `${pmc.latestTrimp} AU` : `${pmc.latestSrpeLoad ?? '—'} AU`}
            </div>
            <div className="font-mono text-[0.625rem] text-muted">
              {pmc.primaryLoadSource === 'HR' ? '心率加權負荷' : '主觀時間負荷'}
            </div>
          </div>
        )}
      </div>

      {heat.dewPointC >= thresholds.dew_point_alert && (
        <div className="px-4 py-2.5 bg-sand-tint border-t border-sand/30 flex items-center gap-2 text-xs text-sand font-semibold">
          <Thermometer className="w-4 h-4 text-sand shrink-0" />
          <span>
            環境露點 {heat.dewPointC}°C（超過警戒 {thresholds.dew_point_alert}°C）：{heat.label}
          </span>
        </div>
      )}

      {readinessEval.alerts.length > 0 && (
        <div
          className={`px-4 py-3 border-t space-y-1 ${
            readinessEval.isAlert
              ? 'bg-track-tint border-track/30 text-track'
              : 'bg-paper border-line text-ink'
          }`}
        >
          {readinessEval.alerts.map((al, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-xs font-semibold">
              {readinessEval.isAlert ? (
                <ShieldAlert className="w-3.5 h-3.5 text-track shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-sand shrink-0 mt-0.5" />
              )}
              <span>{al.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
