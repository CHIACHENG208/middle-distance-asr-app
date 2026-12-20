import NumberInput from '../common/NumberInput';
import React from 'react';
import { formatSecForInput, parseTimeToSec } from '../../engine/physiology';

const STATUS_PILL = {
  green: 'bg-turf-tint text-turf border-turf/35',
  amber: 'bg-sand-tint text-sand border-sand/35',
  red: 'bg-track-tint text-track border-track/35',
};

export default function BiomechanicsPanel({ analytics, onUpdateField }) {
  const { biomechanics } = analytics;
  const bio = analytics.athlete.biomechanics;

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="font-editorial-title text-base font-bold text-ink">
          跑姿數據
        </h3>
        <p className="text-xs text-muted font-mono">
          身高 {analytics.athlete.heightCm} cm｜體重 {analytics.athlete.weightKg} kg｜臨界功率{' '}
          {analytics.athlete.cpWatts} W
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">測試配速 (mm:ss)</label>
          <input
            key={bio.paceSecPerKm}
            type="text"
            defaultValue={formatSecForInput(bio.paceSecPerKm, 0)}
            onBlur={(e) => {
              const sec = parseTimeToSec(e.target.value);
              if (sec > 60) onUpdateField({ biomechanics: { ...bio, paceSecPerKm: sec } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">步頻 (spm)</label>
          <NumberInput
            value={bio.cadenceSpm ?? ''}
            placeholder="未測"
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField({ biomechanics: { ...bio, cadenceSpm: raw === '' ? null : Number(raw) } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">觸地 GCT (ms)</label>
          <NumberInput
            value={bio.gctMs ?? ''}
            placeholder="未測"
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField({ biomechanics: { ...bio, gctMs: raw === '' ? null : Number(raw) } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">左腳觸地 (%)</label>
          <NumberInput
            step="0.1"
            value={bio.gctBalanceLeftPct ?? ''}
            placeholder="未測"
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField({ biomechanics: { ...bio, gctBalanceLeftPct: raw === '' ? null : Number(raw) } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">垂直振幅 VO (cm)</label>
          <NumberInput
            step="0.1"
            value={bio.voCm ?? ''}
            placeholder="未測"
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField({ biomechanics: { ...bio, voCm: raw === '' ? null : Number(raw) } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
        <div>
          <label className="block text-[0.6875rem] text-muted font-bold mb-0.5">跑步功率 (W)</label>
          <NumberInput
            value={bio.powerW ?? ''}
            placeholder="未測"
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField({ biomechanics: { ...bio, powerW: raw === '' ? null : Number(raw) } });
            }}
            className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface text-ink font-mono font-bold tabular-nums outline-none focus:border-track"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
        <div className="p-3 rounded-xs bg-paper border border-line">
          <div className="text-[0.6875rem] text-muted font-bold">自動換算步幅 Stride</div>
          <div className="font-scoreboard text-xl font-extrabold text-ink">{biomechanics.strideM} m</div>
          <div className="font-mono text-[0.6875rem] text-muted">步頻 {biomechanics.cadenceSpm} spm</div>
        </div>
        <div className={`p-3 rounded-xs border ${STATUS_PILL[biomechanics.vrStatus]}`}>
          <div className="text-[0.6875rem] font-bold">VR % 垂直步幅比</div>
          <div className="font-scoreboard text-xl font-extrabold">{biomechanics.vrPct}%</div>
          <div className="text-[0.6875rem] font-semibold">{biomechanics.vrLabel}</div>
        </div>
        <div className="p-3 rounded-xs bg-ink text-white border border-ink">
          <div className="text-[0.6875rem] font-bold text-white/75">LSS / k_leg 下肢剛度</div>
          <div className="font-scoreboard text-xl font-extrabold text-split">
            {biomechanics.kLegKnM ? `${biomechanics.kLegKnM} kN/m` : '--'}
          </div>
          <div className="font-mono text-[0.6875rem] text-white/75">
            峰值力 {biomechanics.fMaxN ?? '--'} N｜滯空 {biomechanics.tfMs} ms
          </div>
        </div>
        <div className={`p-3 rounded-xs border ${STATUS_PILL[biomechanics.gctBalStatus]}`}>
          <div className="text-[0.6875rem] font-bold">觸地平衡 & 相對功率</div>
          <div className="font-mono text-sm font-extrabold">
            {biomechanics.gctBalanceLeftPct}% / {biomechanics.gctBalanceRightPct}%
          </div>
          <div className="font-mono text-[0.6875rem] font-semibold">
            {biomechanics.wPerKg} W/kg{biomechanics.pctCp ? ` (${biomechanics.pctCp}% CP)` : ''}
          </div>
        </div>
      </div>
    </section>
  );
}
