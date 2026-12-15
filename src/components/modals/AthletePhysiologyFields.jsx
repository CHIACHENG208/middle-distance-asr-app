import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { calcTanakaHrMax } from '../../engine/metricsEngine';
import { fmtRatio, fmtSpeedWithUnit } from '../../engine/core/baselineStatus';

export default function AthletePhysiologyFields({
  requiresDistanceTargets,
  sex,
  setSex,
  age,
  setAge,
  heightCm,
  setHeightCm,
  weightKg,
  setWeightKg,
  rhrBaseline,
  setRhrBaseline,
  hrMaxMeasured,
  setHrMaxMeasured,
  hrvMean60,
  setHrvMean60,
  hrvSd60,
  setHrvSd60,
  cpWatts,
  setCpWatts,
  masMethod,
  onMasMethodChange,
  masRaw,
  setMasRaw,
  mssMethod,
  onMssMethodChange,
  mssRaw,
  setMssRaw,
  mssStatus,
  setMssStatus,
  mssTimingSource = 'FAT',
  setMssTimingSource,
  target800Raw,
  setTarget800Raw,
  target1500Raw,
  setTarget1500Raw,
  preview,
}) {
  return (
    <>
      {/* 身體與生理監控基準參數 */}
      <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
        <div className="text-xs font-extrabold text-ink">
          生理與力學基礎參數（供 TRIMP 男女分式、HRR、SWC 常模與下肢剛度計算）
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">性別</label>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value)}
              className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink font-semibold"
            >
              <option value="male">男性</option>
              <option value="female">女性</option>
            </select>
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">年齡 (歲)</label>
            <input
              type="number"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">身高 (cm)</label>
            <input
              type="number"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">體重 (kg)</label>
            <input
              type="number"
              step="0.5"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">基準 RHR (bpm)</label>
            <input
              type="number"
              value={rhrBaseline}
              onChange={(e) => setRhrBaseline(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">
              實測 HRmax (預設 {calcTanakaHrMax(age)})
            </label>
            <input
              type="number"
              placeholder={String(calcTanakaHrMax(age))}
              value={hrMaxMeasured}
              onChange={(e) => setHrMaxMeasured(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">HRV 60天均值 (ms)</label>
            <input
              type="number"
              value={hrvMean60}
              onChange={(e) => setHrvMean60(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] text-muted mb-1">HRV 標準差 (ms)</label>
            <input
              type="number"
              value={hrvSd60}
              onChange={(e) => setHrvSd60(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
            />
          </div>
        </div>
        <div className="w-1/2 sm:w-1/4 text-xs">
          <label className="block text-[0.6875rem] text-muted mb-1">臨界功率 CP (W)</label>
          <input
            type="number"
            value={cpWatts}
            onChange={(e) => setCpWatts(e.target.value)}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums"
          />
        </div>
      </div>

      {/* 有氧基準 MAS */}
      <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-ink">
            有氧基準測驗（MAS 換算{requiresDistanceTargets ? '' : '，非中長跑選填'}）
          </span>
          <span className="text-[0.6875rem] font-semibold text-turf bg-turf-tint border border-turf/30 px-2 py-0.5 rounded-xs">
            時長校準模型
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: '6min', label: '6分鐘距離' },
            { id: '2000m', label: '2000m 測驗' },
            { id: '3000m', label: '3000m 測驗' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onMasMethodChange(opt.id)}
              className={`py-2 px-2 rounded-xs text-xs font-semibold border transition ${
                masMethod === opt.id
                  ? 'bg-turf text-white border-turf'
                  : 'bg-surface text-ink border-line'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">
            {masMethod === '6min'
              ? '6 分鐘跑距（公尺，例如 1960）'
              : `${masMethod} 測驗成績（mm:ss.s 或秒數）`}
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={masRaw}
            onChange={(e) => setMasRaw(e.target.value)}
            className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-ink font-mono text-base font-bold tabular-nums outline-none focus:border-turf"
          />
          <p className="text-[0.6875rem] text-muted mt-1.5">
            注意：長期追蹤同一選手時，建議固定採用相同測驗距離。
          </p>
        </div>
      </div>

      {/* 速度基準 MSS */}
      <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-ink">速度基準測驗（MSS 推算）</span>
          <span className="text-[0.6875rem] font-semibold text-track bg-track-tint border border-track/30 px-2 py-0.5 rounded-xs">
            建議採 30m 飛躍跑
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: '30m_fly', label: '30m 飛躍跑' },
            { id: '200m', label: '200m 成績' },
            { id: '400m', label: '400m 成績' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onMssMethodChange(opt.id)}
              className={`py-2 px-2 rounded-xs text-xs font-semibold border transition ${
                mssMethod === opt.id
                  ? 'bg-track text-white border-track'
                  : 'bg-surface text-ink border-line'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs text-muted mb-1">
            {mssMethod === '30m_fly' ? '30m 飛躍區秒數（例如 3.20）' : `${mssMethod} 成績（秒數）`}
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={mssRaw}
            onChange={(e) => setMssRaw(e.target.value)}
            className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-ink font-mono text-base font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div className="space-y-2">
          {mssMethod === '30m_fly' && (
            <div className="space-y-1.5">
              <div className="text-[0.6875rem] font-bold text-muted">計時來源（v3.0 實證校準）</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'FAT', label: '光電閘 FAT' },
                  { id: 'VIDEO_240', label: '240fps 攝影' },
                  { id: 'HAND_RAW', label: '手持碼錶' },
                ].map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setMssTimingSource?.(src.id)}
                    className={`py-1.5 px-2 rounded-xs text-[0.6875rem] font-bold border transition ${
                      mssTimingSource === src.id
                        ? src.id === 'HAND_RAW'
                          ? 'bg-sand text-white border-sand'
                          : 'bg-ink text-white border-ink'
                        : 'bg-surface text-ink border-line'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>
              {mssTimingSource === 'HAND_RAW' && (
                <p className="text-[0.6875rem] text-sand bg-sand-tint border border-sand/35 rounded-xs px-2.5 py-1.5">
                  30m 飛躍跑手持碼錶不加計 +0.20s（預判按錶反而略慢），但具 5.2% MDC95 誤差；10–20m 嚴禁使用碼錶。
                </p>
              )}
            </div>
          )}
          <div className="flex justify-end">
            <div className="inline-flex rounded-xs bg-surface border border-line p-0.5 text-[0.6875rem] font-bold">
              <button
                type="button"
                onClick={() => setMssStatus('measured')}
                className={`px-2 py-1 rounded-xs ${
                  mssStatus === 'measured' ? 'bg-turf text-white' : 'text-muted'
                }`}
              >
                已實測
              </button>
              <button
                type="button"
                onClick={() => setMssStatus('estimated')}
                className={`px-2 py-1 rounded-xs ${
                  mssStatus === 'estimated' ? 'bg-sand text-white' : 'text-muted'
                }`}
              >
                估計值（待補測）
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 中長跑專項配速目標（僅中長跑組為必填） */}
      {requiresDistanceTargets && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">800m 配速目標 *</label>
            <input
              type="text"
              value={target800Raw}
              onChange={(e) => setTarget800Raw(e.target.value)}
              className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-ink font-mono text-base font-bold tabular-nums outline-none focus:border-track"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">1500m 配速目標 *</label>
            <input
              type="text"
              value={target1500Raw}
              onChange={(e) => setTarget1500Raw(e.target.value)}
              className="w-full h-11 px-3 rounded-xs border border-line bg-surface text-ink font-mono text-base font-bold tabular-nums outline-none focus:border-track"
            />
          </div>
        </div>
      )}

      {preview.ok ? (
        <div className="p-4 rounded-xs bg-ink text-white space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/75">生理參數計算結果</span>
            <span className="font-mono font-bold px-2.5 py-0.5 rounded-xs bg-white/10 text-split">
              SRR {fmtRatio(preview.metrics.srr, preview.metrics.pendingLabel)}（{preview.metrics.autoLabel}）
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
            <div className="bg-white/10 rounded-xs py-2">
              <div className="text-[0.6875rem] text-white/70">MAS</div>
              <div className="text-base font-extrabold">{fmtSpeedWithUnit(preview.metrics.mas, preview.metrics.pendingLabel)}</div>
            </div>
            <div className="bg-white/10 rounded-xs py-2">
              <div className="text-[0.6875rem] text-white/70">MSS</div>
              <div className="text-base font-extrabold">{fmtSpeedWithUnit(preview.metrics.mss, preview.metrics.pendingLabel)}</div>
            </div>
            <div className="bg-white/10 rounded-xs py-2">
              <div className="text-[0.6875rem] text-white/70">ASR</div>
              <div className="text-base font-extrabold text-split">
                {fmtSpeedWithUnit(preview.metrics.asr, preview.metrics.pendingLabel)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-xs bg-track-tint border border-track/35 text-xs font-semibold text-track flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{preview.error}</span>
        </div>
      )}
    </>
  );
}
