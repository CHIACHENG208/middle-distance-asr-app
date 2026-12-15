import React, { useState } from 'react';
import { Thermometer } from 'lucide-react';
import {
  calcDewPointAndHeatAdjust,
  calcMinettiGap,
  calcVdot,
  calcVdotZones,
} from '../../engine/metricsEngine';
import { fmtPaceKm, formatSecForInput, parseTimeToSec } from '../../engine/physiology';
import SprintTracksideTool from './SprintTracksideTool';

export default function ScienceToolboxPanel({ analytics, masMetrics, onUpdateField, showToast }) {
  const { vdot } = analytics;
  const [heatTestPaceRaw, setHeatTestPaceRaw] = useState('3:40');
  const [vdotSource, setVdotSource] = useState('1500m');

  const gapCalc = calcMinettiGap(
    analytics.athlete.aerobicTest.gapActualPaceSec,
    analytics.athlete.aerobicTest.gapGradePct
  );
  const heatPaceSec = parseTimeToSec(heatTestPaceRaw) || 220;
  const heatCalc = calcDewPointAndHeatAdjust(
    analytics.athlete.environment.tempC,
    analytics.athlete.environment.humidityPct,
    heatPaceSec
  );

  const activeVdotData =
    vdotSource === '800m'
      ? vdot.vdot800
      : vdotSource === '1500m'
        ? vdot.vdot1500
        : calcVdotZones(
            calcVdot(
              analytics.athlete.masMethod === '3000m'
                ? 3000
                : analytics.athlete.masMethod === '2000m'
                  ? 2000
                  : analytics.athlete.masValue,
              analytics.athlete.masMethod === '6min' ? 360 : analytics.athlete.masValue
            )
          );

  return (
    <div className="space-y-5">
      {/* 模組 A：短跑專項配速、三維輪廓與場邊 VL_rep 停課計算器 */}
      <SprintTracksideTool
        athlete={analytics.athlete}
        onUpdateField={onUpdateField}
        showToast={showToast}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 工具 1：溫濕度露點配速折減計算器 */}
        <section className="field-sheet p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-sand" />
            <div>
              <h3 className="font-editorial-title text-base font-bold text-ink">
                溫濕度露點熱壓力與配速折減計算器
              </h3>
              <p className="text-xs text-muted">
                依 Magnus 公式計算露點溫度，修正濕熱氣候下之閾值與長距離有氧配速
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">氣溫 (°C)</label>
              <input
                type="number"
                step="0.5"
                value={analytics.athlete.environment.tempC}
                onChange={(e) =>
                  onUpdateField({
                    environment: { ...analytics.athlete.environment, tempC: Number(e.target.value) },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">相對濕度 (%)</label>
              <input
                type="number"
                min="10"
                max="100"
                value={analytics.athlete.environment.humidityPct}
                onChange={(e) =>
                  onUpdateField({
                    environment: { ...analytics.athlete.environment, humidityPct: Number(e.target.value) },
                  })
                }
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">原訂平地配速</label>
              <input
                type="text"
                value={heatTestPaceRaw}
                onChange={(e) => setHeatTestPaceRaw(e.target.value)}
                placeholder="3:40"
                className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold tabular-nums"
              />
            </div>
          </div>

          <div className="p-4 rounded-xs bg-ink text-white space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-white/80">
                計算露點溫度：<strong className="text-split">{heatCalc.dewPointC}°C</strong>
              </span>
              <span className="text-split font-bold">建議折減 +{heatCalc.slowdownPct}%</span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="text-[0.6875rem] text-white/70">熱修正後等效配速</div>
                <div className="font-scoreboard text-2xl font-extrabold text-white">{heatCalc.adjustedPaceFormatted}</div>
              </div>
              <div>
                <div className="text-[0.6875rem] text-white/70">對應每 400m 秒數</div>
                <div className="font-scoreboard text-2xl font-extrabold text-split">{heatCalc.adjusted400Split}</div>
              </div>
            </div>
            <div className="text-[0.6875rem] text-white/75 pt-1">{heatCalc.label}</div>
          </div>
        </section>

        {/* 工具 2：Minetti GAP 坡度調整等效配速 */}
        <section className="field-sheet p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="font-editorial-title text-base font-bold text-ink">
              Minetti (2002) 坡度等效配速計算器 (GAP)
            </h3>
            <p className="text-xs text-muted">
              五次多項式代謝能量成本模型（適用 -25% 至 +25% 坡度）
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[0.6875rem] font-semibold text-muted mb-1">
                坡道實跑配速 (mm:ss)
              </label>
              <input
                type="text"
                defaultValue={formatSecForInput(analytics.athlete.aerobicTest.gapActualPaceSec, 0)}
                onBlur={(e) => {
                  const sec = parseTimeToSec(e.target.value);
                  if (sec > 60) {
                    onUpdateField({
                      aerobicTest: { ...analytics.athlete.aerobicTest, gapActualPaceSec: sec },
                    });
                  }
                }}
                className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink font-mono font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="flex justify-between text-[0.6875rem] font-semibold text-muted mb-1">
                <span>坡度設定</span>
                <strong className="font-mono text-ink">
                  {analytics.athlete.aerobicTest.gapGradePct >= 0 ? '+' : ''}
                  {analytics.athlete.aerobicTest.gapGradePct}%
                </strong>
              </label>
              <input
                type="range"
                min="-25"
                max="25"
                step="1"
                value={analytics.athlete.aerobicTest.gapGradePct}
                onChange={(e) =>
                  onUpdateField({
                    aerobicTest: { ...analytics.athlete.aerobicTest, gapGradePct: Number(e.target.value) },
                  })
                }
                className="w-full h-10 accent-track"
              />
            </div>
          </div>

          <div className="p-4 rounded-xs bg-ink text-white space-y-2 tabular-nums">
            <div className="flex justify-between text-xs text-white/75 font-mono">
              <span>等效平地配速 (GAP)</span>
              <span>能量成本倍率 ×{gapCalc.costFactor}</span>
            </div>
            <div className="font-scoreboard text-3xl font-extrabold text-split">{gapCalc.gapFormatted}</div>
            <div className="font-mono text-[0.6875rem] text-white/70">
              代謝耗能 {gapCalc.costJ} J/kg/m（平地基準 3.60 J/kg/m）
            </div>
          </div>
        </section>
      </div>

      {/* 工具 3：VDOT 與 MAS/ASR 雙系統跨距對照 */}
      <section className="field-sheet p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-editorial-title text-base font-bold text-ink">
            Daniels VDOT 與實測 MAS / ASR 雙系統配速對照
          </h3>
          <div className="flex items-center gap-1.5 text-xs">
            {[
              { id: '1500m', label: '依 1500m 目標' },
              { id: '800m', label: '依 800m 目標' },
              { id: 'mas', label: '依有氧測驗' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVdotSource(tab.id)}
                className={`px-2.5 h-8 rounded-xs font-bold border transition ${
                  vdotSource === tab.id
                    ? 'bg-ink text-white border-ink'
                    : 'bg-paper text-muted border-line hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-xs bg-ink text-white flex flex-wrap items-center justify-between gap-3 tabular-nums">
          <div>
            <div className="text-[0.6875rem] text-white/75">選定基準 VDOT</div>
            <div className="font-scoreboard text-3xl font-extrabold text-split">{activeVdotData?.vdot ?? '--'}</div>
          </div>
          <div className="text-xs text-white/90 space-y-0.5 font-mono">
            <div>
              800m VDOT：<strong>{vdot.vdot800?.vdot}</strong>｜1500m VDOT：
              <strong>{vdot.vdot1500?.vdot}</strong>（跨距差{' '}
              <span
                className={
                  Math.abs(vdot.gapBetween800And1500) >= 5
                    ? 'text-track font-bold'
                    : 'text-split font-bold'
                }
              >
                {vdot.gapBetween800And1500 >= 0 ? '+' : ''}
                {vdot.gapBetween800And1500}
              </span>
              ）
            </div>
            <div className="text-white/70">
              實測 MAS 配速：{fmtPaceKm(masMetrics.mas)}｜本系統巡航閾值 (85–89% MAS)：
              {fmtPaceKm(masMetrics.mas * 0.89).replace('/km', '')}–{fmtPaceKm(masMetrics.mas * 0.85)}
            </div>
          </div>
        </div>

        {activeVdotData && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 tabular-nums">
            {['E', 'M', 'T', 'I', 'R'].map((zoneKey) => {
              const z = activeVdotData[zoneKey];
              const isT = zoneKey === 'T';
              return (
                <div
                  key={zoneKey}
                  className={`p-3 rounded-xs border ${
                    isT ? 'bg-sand-tint border-sand/50' : 'bg-paper border-line'
                  }`}
                >
                  <div className="text-[0.6875rem] font-bold text-muted">{z.label}</div>
                  <div className="font-mono text-sm font-extrabold text-ink mt-1">{z.paceText}</div>
                  <div className="font-mono text-[0.6875rem] text-muted mt-0.5">400m: {z.split400}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
