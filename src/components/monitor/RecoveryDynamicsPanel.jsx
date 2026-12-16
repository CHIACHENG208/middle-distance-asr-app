import React from 'react';
import { Activity, HeartPulse } from 'lucide-react';
import { formatSecForInput, parseTimeToSec } from '../../engine/physiology';
import BiomechanicsPanel from './BiomechanicsPanel';
import { formatHrvBand, hrvAxisRange } from '../../engine/core/hrvMonitor';

const STATUS_DOT = {
  green: 'bg-turf',
  amber: 'bg-sand',
  red: 'bg-track',
  pending: 'bg-muted',
};

const STATUS_PILL = {
  green: 'bg-turf-tint text-turf border-turf/35',
  amber: 'bg-sand-tint text-sand border-sand/35',
  red: 'bg-track-tint text-track border-track/35',
  pending: 'bg-subtle text-muted border-line',
};

export default function RecoveryDynamicsPanel({ analytics, onUpdateField }) {
  const { hrv, hooper, srpeDistribution, hasWearableData, karvonen, ef } = analytics;
  const { min: swcMinAxis, max: swcMaxAxis } = hrvAxisRange(hrv);
  const toSwcPct = (val) =>
    Math.max(2, Math.min(98, ((val - swcMinAxis) / (swcMaxAxis - swcMinAxis)) * 100));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 有手錶顯示 HRV / SWC；無手錶顯示 Hooper 身心恢復趨勢與 sRPE 強度分佈 */}
        {hasWearableData ? (
          <section className="field-sheet p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-turf" />
              <h3 className="font-editorial-title text-base font-bold text-ink">
                晨間恢復監控：HRV (rMSSD) / SWC / RHR / 睡眠
              </h3>
            </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">今日 HRV (ms)</label>
              <input
                type="number"
                value={analytics.athlete.hrv.todayRmssd}
                onChange={(e) =>
                  onUpdateField({
                    hrv: { ...analytics.athlete.hrv, todayRmssd: Number(e.target.value) || 0 },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">今日 RHR (bpm)</label>
              <input
                type="number"
                value={analytics.athlete.hrv.todayRhr}
                onChange={(e) =>
                  onUpdateField({
                    hrv: { ...analytics.athlete.hrv, todayRhr: Number(e.target.value) || 0 },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">睡眠分數 (0–100)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={analytics.athlete.sleep.score}
                onChange={(e) =>
                  onUpdateField({
                    sleep: { ...analytics.athlete.sleep, score: Number(e.target.value) || 0 },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">睡眠時數 (h)</label>
              <input
                type="number"
                step="0.5"
                value={analytics.athlete.sleep.hours}
                onChange={(e) =>
                  onUpdateField({
                    sleep: { ...analytics.athlete.sleep, hours: Number(e.target.value) || 0 },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xs bg-paper border border-line space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink font-mono">
                個人正常範圍（ln rMSSD 7 日平均）：{formatHrvBand(hrv)}
              </span>
              <span className="font-mono text-[0.6875rem] text-muted tabular-nums">7 日平均 {hrv.rolling7d ?? '—'} ms</span>
            </div>
            <div className="relative h-6 rounded-xs bg-subtle border border-line overflow-hidden">
              {hrv.baselineReady && (
                <div
                  className="absolute top-0 bottom-0 bg-turf/30 border-x-2 border-turf"
                  style={{
                    left: `${toSwcPct(hrv.swcLow)}%`,
                    width: `${Math.max(4, toSwcPct(hrv.swcHigh) - toSwcPct(hrv.swcLow))}%`,
                  }}
                />
              )}
              {(hrv.rolling7d ?? hrv.todayRmssd) != null && (
                <div
                  className={`absolute top-1 bottom-1 w-3 -ml-1.5 rounded-xs border-2 border-surface shadow ${STATUS_DOT[hrv.hrvStatus]}`}
                  style={{ left: `${toSwcPct(hrv.rolling7d ?? hrv.todayRmssd)}%` }}
                />
              )}
            </div>
            <div className={`text-xs font-bold px-2.5 py-1.5 rounded-xs border ${STATUS_PILL[hrv.hrvStatus]}`}>
              {hrv.hrvLabel}
            </div>
            <div className={`text-xs font-bold px-2.5 py-1.5 rounded-xs border ${STATUS_PILL[hrv.rhrStatus]}`}>
              靜息心率：{hrv.todayRhr ?? '—'} bpm（平常 {hrv.rhrBaseline ?? '累積中'}｜{hrv.rhrLabel}）
            </div>
          </div>
        </section>
        ) : (
          <section className="field-sheet p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-track" />
                <h3 className="font-editorial-title text-base font-bold text-ink">
                  Hooper 身心恢復趨勢與 sRPE 強度分佈
                </h3>
              </div>
              <span className={`px-2.5 py-1 rounded-xs font-mono text-xs font-extrabold border tabular-nums ${STATUS_PILL[hooper.status]}`}>
                {hooper.hasData ? `Hooper ${hooper.total}/20` : '尚未填寫微問卷'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
              {[
                { label: '睡得好不好', val: hooper.sleep },
                { label: '全身疲勞', val: hooper.fatigue },
                { label: '肌肉痠痛', val: hooper.doms },
                { label: '心理壓力', val: hooper.stress },
              ].map((it) => (
                <div key={it.label} className="p-2.5 rounded-xs bg-paper border border-line">
                  <div className="text-[0.6875rem] text-muted">{it.label}</div>
                  <div className="font-scoreboard text-xl font-extrabold text-ink mt-0.5">{it.val ?? "—"} / 5</div>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between font-bold text-ink">
                <span>主觀 sRPE 強度分佈</span>
                <span className="font-mono text-muted">總負荷 {srpeDistribution.totalAu} AU</span>
              </div>
              {srpeDistribution.zones.map((z) => (
                <div key={z.id} className="flex items-center justify-between px-3 py-1.5 rounded-xs bg-paper border border-line">
                  <span className="font-semibold text-ink">{z.label}</span>
                  <span className="font-mono font-extrabold text-ink">
                    {z.pct}%（{z.au} AU / {z.minutes} min）
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Karvonen HRR & EF / Pa:Hr% */}
        <section className="field-sheet p-4 sm:p-5 space-y-4">
          <h3 className="font-editorial-title text-base font-bold text-ink">
            有氧效率 (EF / Pa:Hr%) 與 Karvonen 儲備心率五區
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
            <div className="p-3 rounded-xs bg-paper border border-line space-y-1.5">
              <div className="flex justify-between font-mono font-bold text-ink">
                <span>HRmax {analytics.hrMax} bpm</span>
                <span className="text-track">HRR {karvonen.hrr} bpm</span>
              </div>
              {karvonen.zones.map((z) => (
                <div
                  key={z.id}
                  className="flex items-center justify-between text-[0.6875rem] py-0.5 border-b border-line last:border-b-0"
                >
                  <span className="font-semibold text-muted">{z.name}</span>
                  <span className="font-mono font-bold text-ink">
                    {z.low}–{z.high}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xs bg-paper border border-line space-y-2">
              <div className="font-bold text-ink">前後半段有氧解耦測試</div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[0.625rem] text-muted">前半配速</label>
                  <input
                    type="text"
                    defaultValue={formatSecForInput(analytics.athlete.aerobicTest.half1PaceSec, 0)}
                    onBlur={(e) => {
                      const sec = parseTimeToSec(e.target.value);
                      if (sec > 60) {
                        onUpdateField({ aerobicTest: { ...analytics.athlete.aerobicTest, half1PaceSec: sec } });
                      }
                    }}
                    className="w-full h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[0.625rem] text-muted">前半心率</label>
                  <input
                    type="number"
                    value={analytics.athlete.aerobicTest.half1Hr}
                    onChange={(e) =>
                      onUpdateField({
                        aerobicTest: { ...analytics.athlete.aerobicTest, half1Hr: Number(e.target.value) || 140 },
                      })
                    }
                    className="w-full h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[0.625rem] text-muted">後半配速</label>
                  <input
                    type="text"
                    defaultValue={formatSecForInput(analytics.athlete.aerobicTest.half2PaceSec, 0)}
                    onBlur={(e) => {
                      const sec = parseTimeToSec(e.target.value);
                      if (sec > 60) {
                        onUpdateField({ aerobicTest: { ...analytics.athlete.aerobicTest, half2PaceSec: sec } });
                      }
                    }}
                    className="w-full h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[0.625rem] text-muted">後半心率</label>
                  <input
                    type="number"
                    value={analytics.athlete.aerobicTest.half2Hr}
                    onChange={(e) =>
                      onUpdateField({
                        aerobicTest: { ...analytics.athlete.aerobicTest, half2Hr: Number(e.target.value) || 145 },
                      })
                    }
                    className="w-full h-8 px-2 rounded-xs border border-line bg-surface text-ink font-mono font-bold"
                  />
                </div>
              </div>
              <div className={`p-2 rounded-xs border ${STATUS_PILL[ef.status]}`}>
                <div className="flex justify-between font-mono font-extrabold">
                  <span>EF {ef.overallEf}</span>
                  <span>解耦 {ef.paHrPct}%</span>
                </div>
                <div className="text-[0.625rem] mt-0.5">{ef.label}</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <BiomechanicsPanel analytics={analytics} onUpdateField={onUpdateField} />
    </div>
  );
}
