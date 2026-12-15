import React from 'react';
import { GOAL_OPTIONS } from '../../data/defaultWorkouts';

const SYSTEM_COLORS = {
  vo2max: 'bg-track',
  threshold: 'bg-turf',
  speed: 'bg-ink',
  specific: 'bg-track',
  recovery: 'bg-muted',
  strength_power: 'bg-sand',
  contrast_pap: 'bg-track',
  eccentric_post: 'bg-turf',
  circuit_core: 'bg-turf',
  plyo_ankle: 'bg-track',
  mobility_control: 'bg-split',
  jump_tech: 'bg-sand',
};

const JUMP_GOAL_IDS = [
  'strength_power',
  'contrast_pap',
  'eccentric_post',
  'circuit_core',
  'plyo_ankle',
  'mobility_control',
  'jump_tech',
  'speed',
];

function checkRangeStatus(val, [lo, hi]) {
  if (val < lo) return { text: '偏低', cls: 'bg-sand-tint text-sand border border-sand/30' };
  if (val > hi) return { text: '偏高', cls: 'bg-track-tint text-track border border-track/30' };
  return { text: '適中', cls: 'bg-turf-tint text-turf border border-turf/30' };
}

export default function IntensityBreakdownCard({
  selectedEntry,
  phaseTarget,
  isStrengthOrSpeed = false,
}) {
  const a = selectedEntry.analytics;
  const maxDailyKm = Math.max(5, ...a.dailyBreakdown.map((d) => d.distKm * 1.15));
  const maxDailyAu = Math.max(200, ...a.dailyBreakdown.map((d) => d.loadAu * 1.15));

  const visibleGoals = isStrengthOrSpeed
    ? GOAL_OPTIONS.filter((g) => JUMP_GOAL_IDS.includes(g.id) || (a.systemStats[g.id]?.loadAu || 0) > 0)
    : GOAL_OPTIONS.filter((g) => ['vo2max', 'threshold', 'speed', 'specific', 'recovery'].includes(g.id) || (a.systemStats[g.id]?.loadAu || 0) > 0);

  const cnsTotal = Math.max(1, a.totalLoadAu || 0);
  const cnsB = a.cnsLoadBreakdown || { highCnsAu: 0, techCircuitAu: 0, recoveryAu: 0 };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* 左欄：單週每日跑量（中長跑）或每日 sRPE 負荷與 High CNS 標記（跳部／短跑） */}
      <section className="field-sheet p-4 sm:p-5 space-y-3.5">
        <div>
          <h3 className="font-editorial-title text-sm font-bold text-ink">
            {isStrengthOrSpeed
              ? `單週每日 sRPE 負荷與神經交替（${selectedEntry.label}）`
              : `單週每日跑量與負荷分佈（${selectedEntry.label}）`}
          </h3>
          <p className="text-[0.6875rem] text-muted">
            {isStrengthOrSpeed
              ? '檢視高神經日 (High CNS) 是否至少間隔 48 小時並與活動度／核心交替'
              : '檢視高低負荷日是否維持強弱交替（熱身／主課／輔助構成）'}
          </p>
        </div>

        <div className="space-y-2.5 tabular-nums">
          {a.dailyBreakdown.map((d) => {
            const auPct = (d.loadAu / maxDailyAu) * 100;
            const wPct = (d.warmupDistM / 1000 / maxDailyKm) * 100;
            const mPct = (d.mainDistM / 1000 / maxDailyKm) * 100;
            const auxPct = (d.auxDistM / 1000 / maxDailyKm) * 100;
            return (
              <div key={d.dayKey} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink inline-flex items-center gap-1.5">
                    {d.dayLabel}{' '}
                    <span className="font-normal text-muted">
                      {d.isRest ? '（休息）' : `（${d.sessionCount} 練）`}
                    </span>
                    {isStrengthOrSpeed && d.isHighCns && (
                      <span className="px-1.5 py-0.2 rounded-xs bg-track-tint text-track border border-track/30 font-mono text-[0.625rem] font-extrabold">
                        ⚡ High CNS
                      </span>
                    )}
                  </span>
                  <span className="font-mono font-bold text-ink">
                    {d.isRest
                      ? '休息｜0 AU'
                      : isStrengthOrSpeed
                        ? `${d.durationMin} min｜${d.loadAu} AU`
                        : `${d.distKm} km｜${d.loadAu} AU`}
                  </span>
                </div>
                <div className="h-3 w-full rounded-xs bg-subtle overflow-hidden flex border border-line">
                  {isStrengthOrSpeed ? (
                    auPct > 0 && (
                      <div
                        style={{ width: `${Math.min(100, auPct)}%` }}
                        className={d.isHighCns ? 'bg-track' : 'bg-turf'}
                      />
                    )
                  ) : (
                    <>
                      {wPct > 0 && <div style={{ width: `${wPct}%` }} className="bg-split" />}
                      {mPct > 0 && <div style={{ width: `${mPct}%` }} className="bg-track" />}
                      {auxPct > 0 && <div style={{ width: `${auxPct}%` }} className="bg-turf" />}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 右欄：中長跑三區比重 vs 跳部／短跑高神經負荷與 7 大訓練型態比重 */}
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="font-editorial-title text-sm font-bold text-ink">
            {isStrengthOrSpeed
              ? '高神經負荷結構與跳部／重訓型態佔比'
              : `課表強度比重檢核（對照：${phaseTarget.label}）`}
          </h3>
          <p className="text-[0.6875rem] text-muted">
            {isStrengthOrSpeed
              ? '依肌力／爆發力／增強式／技術／活動度統計單週負荷配比 (AU)'
              : phaseTarget.desc}
          </p>
        </div>

        {isStrengthOrSpeed ? (
          <div className="space-y-2.5 tabular-nums">
            {[
              { label: '高神經爆發／重訓／衝刺 (High CNS)', au: cnsB.highCnsAu, barCls: 'bg-track' },
              { label: '專項技術／離心／循環肌力', au: cnsB.techCircuitAu, barCls: 'bg-turf' },
              { label: '熱身／欄架活動度／恢復', au: cnsB.recoveryAu, barCls: 'bg-muted/70' },
            ].map((row) => {
              const pct = a.totalLoadAu > 0 ? Math.round((row.au / cnsTotal) * 100) : 0;
              return (
                <div key={row.label} className="p-2.5 rounded-xs bg-paper border border-line space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">{row.label}</span>
                    <span className="font-mono font-extrabold text-ink">
                      {pct}% ({row.au} AU)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-xs bg-subtle overflow-hidden">
                    <div style={{ width: `${Math.min(100, pct)}%` }} className={`h-full ${row.barCls}`} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5 tabular-nums">
            {[
              { label: '低強度有氧 (Z1–Z2)', pct: a.tidPct.low, km: a.easyDistKm, range: phaseTarget.lowRange, barCls: 'bg-ink/70' },
              { label: '乳酸閾值／次閾值 (Z3)', pct: a.tidPct.moderate, km: a.moderateDistKm, range: phaseTarget.modRange, barCls: 'bg-turf' },
              { label: '高強度間歇／專項／極速 (Z4+)', pct: a.tidPct.high, km: a.highDistKm, range: phaseTarget.highRange, barCls: 'bg-track' },
            ].map((row, idx) => {
              const status = checkRangeStatus(row.pct, row.range);
              return (
                <div key={idx} className="p-2.5 rounded-xs bg-paper border border-line space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">{row.label}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-[0.6875rem] text-muted">建議 {row.range[0]}–{row.range[1]}%</span>
                      <span className="font-extrabold text-ink">{row.pct}% ({row.km} km)</span>
                      <span className={`px-1.5 py-0.5 rounded-xs text-[0.625rem] font-bold ${status.cls}`}>{status.text}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-xs bg-subtle overflow-hidden">
                    <div style={{ width: `${Math.min(100, row.pct)}%` }} className={`h-full ${row.barCls}`} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2 border-t border-line space-y-2 tabular-nums">
          <div className="text-xs font-bold text-ink">
            {isStrengthOrSpeed ? '跳部／專項訓練目標佔比 (AU)' : '五大訓練系統負荷佔比 (AU)'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {visibleGoals.map((g) => {
              const st = a.systemStats[g.id] || { loadAu: 0, distM: 0, count: 0 };
              const loadPct = a.totalLoadAu > 0 ? Math.round((st.loadAu / a.totalLoadAu) * 100) : 0;
              return (
                <div key={g.id} className="p-2 rounded-xs border border-line bg-surface flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[0.6875rem] font-bold text-ink">
                    <span className={`w-2 h-2 rounded-xs ${SYSTEM_COLORS[g.id] || 'bg-sand'}`} />
                    <span className="truncate">{g.short}</span>
                  </div>
                  <div className="font-mono text-sm font-extrabold text-ink mt-1">
                    {loadPct}% <span className="text-[0.6875rem] font-normal text-muted">({st.loadAu} AU)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
