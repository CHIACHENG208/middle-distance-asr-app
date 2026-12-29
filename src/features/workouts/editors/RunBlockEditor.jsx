import { useState } from 'react';
import RunInsight from '../../session-plan/RunInsight';
import { analyzeBlock } from '../../../engine/core/sessionInsight';
import { PB_DEFAULT_RANGE, isPbMode } from '../../../engine/core/pbIntensity';
import {
  HIIT_PRESETS,
  INOUT_ZONE_TYPES,
  computeMarkerGeometry,
  inferMarkerAutoIntensity,
  nextInOutZoneKind,
  parseInOutPattern,
  summarizeInOutZones,
} from '../../../engine/core/markerAndInOut';
import { InOutZoneDiagram } from '../components/TrackMiniDiagram';
import LoadFields, { LoadNote } from './LoadFields';
import MarkerSetupFields from './MarkerSetupFields';
import RunStepFields, { IntensitySelect, Num, PctRange, SizeInput, newStep } from './RunStepFields';

const INOUT_PRESETS = [
  '10-10-20-30-10',
  '20-20-20',
  '30-20-30',
  '15-15-15-15',
  '20-30-20-30',
];

export default function RunBlockEditor({ block, onChange, context = {} }) {
  const patch = (partial) => onChange({ ...block, ...partial });
  // 教練改了休息時間，就不再自動更新
  const patchRest = (partial) => patch({ ...partial, restAuto: false, restUnknown: false });
  const runMode = block.runMode || 'standard';
  const isCompound = !['standard', 'inout', 'hiit'].includes(runMode);
  const pbMode = isPbMode(block.intensityMode);
  const insight = analyzeBlock(block, context);
  const [patternDraft, setPatternDraft] = useState(
    () => block.inOutPattern || summarizeInOutZones(block.zones).patternText || '10-10-20-30-10'
  );

  // 從 MAS 等基準換成 PB 時，若原本的百分比會比該距離的最佳還快，改用 85–90%
  const changeMode = (mode) => {
    const reset =
      isPbMode(mode) && !pbMode && Number(block.highPct) > 100 &&
      (analyzeBlock({ ...block, intensityMode: mode }, context)?.relHigh ?? 2) > 1;
    patch({ intensityMode: mode, ...(reset ? PB_DEFAULT_RANGE : {}) });
  };

  // 切換時把目前的內容帶過去，不用重填
  const changeRunMode = (nextMode) => {
    if (nextMode === 'standard') {
      const first = (block.steps || []).find((s) => s.kind !== 'float');
      const { unit, distanceM, durationSec, reps, restSec, mode, lowPct, highPct, load } = first || {};
      patch({
        runMode: 'standard',
        ...(first
          ? { unit, distanceM: distanceM || block.distanceM, durationSec, reps, repRestSec: restSec, intensityMode: mode, lowPct, highPct, load: load || null }
          : {}),
      });
      return;
    }
    if (nextMode === 'inout') {
      const initPattern = block.inOutPattern || '10-10-20-30-10';
      const zones = Array.isArray(block.zones) && block.zones.length > 0
        ? block.zones
        : parseInOutPattern(initPattern);
      const sum = summarizeInOutZones(zones);
      setPatternDraft(sum.patternText || initPattern);
      patch({
        runMode: 'inout',
        inOutPattern: sum.patternText || initPattern,
        zones,
        unit: sum.isTime ? 'time' : 'dist',
        distanceM: sum.totalDistM || 80,
        sets: Math.max(1, Number(block.sets) || 2),
        reps: Math.max(1, Number(block.reps) || 3),
        repRestSec: Number(block.repRestSec) > 0 ? block.repRestSec : 150,
        setRestSec: Number(block.setRestSec) > 0 ? block.setRestSec : 360,
        intensityMode: isPbMode(block.intensityMode) || block.intensityMode === 'MSS' ? block.intensityMode : 'PB_100m',
        lowPct: sum.weightedLowPct,
        highPct: sum.weightedHighPct,
        restAuto: false,
      });
      return;
    }
    if (nextMode === 'hiit') {
      patch({
        runMode: 'hiit',
        sets: Math.max(1, Number(block.sets) || 2),
        reps: Math.max(1, Number(block.reps) || 3),
        distanceM: Number(block.distanceM) > 0 && Number(block.distanceM) <= 150 ? block.distanceM : 30,
        repRestSec: Number(block.repRestSec) > 0 ? block.repRestSec : 90,
        setRestSec: Number(block.setRestSec) > 0 ? block.setRestSec : 300,
        intensityMode: block.intensityMode || 'PB_100m',
        lowPct: Number(block.lowPct) || 95,
        highPct: Number(block.highPct) || 99,
        restAuto: false,
      });
      return;
    }
    if (!block.steps?.length && !block.compoundText) {
      const { unit, distanceM, durationSec, reps, repRestSec, load } = block;
      patch({ runMode: 'compound', steps: [newStep(block, { unit, distanceM, durationSec, reps, restSec: repRestSec, load: load || null })] });
    } else {
      patch({ runMode: 'compound' });
    }
  };

  const applyInOutPattern = (rawText) => {
    setPatternDraft(rawText);
    const zones = parseInOutPattern(rawText, block.zones || []);
    if (!zones.length) {
      patch({ inOutPattern: rawText });
      return;
    }
    const sum = summarizeInOutZones(zones);
    patch({
      inOutPattern: rawText,
      zones,
      unit: sum.isTime ? 'time' : 'dist',
      distanceM: sum.totalDistM || block.distanceM,
      durationSec: sum.totalSec || block.durationSec,
      lowPct: sum.weightedLowPct,
      highPct: sum.weightedHighPct,
    });
  };

  const cycleZoneAt = (idx) => {
    const zones = (block.zones || []).map((z, i) => {
      if (i !== idx) return z;
      const nextKind = nextInOutZoneKind(z.zoneKind);
      const meta = INOUT_ZONE_TYPES.find((t) => t.id === nextKind) || INOUT_ZONE_TYPES[1];
      return { ...z, zoneKind: nextKind, pct: meta.pct };
    });
    const sum = summarizeInOutZones(zones);
    patch({
      zones,
      lowPct: sum.weightedLowPct,
      highPct: sum.weightedHighPct,
    });
  };

  const handleMarkerChange = (nextSetup) => {
    const wasEnabled = Boolean(block.markerSetup?.enabled);
    if (!nextSetup?.enabled) {
      patch({ markerSetup: nextSetup });
      return;
    }
    const geo = computeMarkerGeometry(nextSetup);
    if (!wasEnabled) {
      const auto = inferMarkerAutoIntensity(nextSetup);
      patch({
        markerSetup: nextSetup,
        unit: 'dist',
        distanceM: geo.totalDistM,
        intensityMode: auto.intensityMode,
        lowPct: auto.lowPct,
        highPct: auto.highPct,
        repRestSec: auto.repRestSec,
        setRestSec: auto.setRestSec,
        restAuto: false,
      });
      return;
    }
    patch({
      markerSetup: nextSetup,
      unit: 'dist',
      distanceM: geo.totalDistM,
    });
  };

  return (
    <div className="space-y-3 text-xs num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="wk-seg inline-flex flex-wrap rounded-lg p-1 font-bold">
          {[
            { id: 'standard', label: '標準間歇' },
            { id: 'inout', label: 'In-and-Out' },
            { id: 'hiit', label: 'HIIT (ON / OFF)' },
            { id: 'compound', label: '複合／金字塔' },
          ].map((m) => {
            const active =
              m.id === 'compound' ? isCompound : runMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => changeRunMode(m.id)}
                className={`min-h-9 px-3 rounded-full ${
                  active ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-1.5 font-bold text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(block.isNonMotorized)}
            onChange={(e) => patch({ isNonMotorized: e.target.checked })}
            className="h-3.5 w-3.5 accent-track"
          />
          用無動力跑步機
        </label>
      </div>

      {isCompound ? (
        <RunStepFields block={block} patch={patch} patchRest={patchRest} />
      ) : runMode === 'inout' ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <span className="block font-bold text-ink">
              In-and-Out Pattern（輸入公尺或秒數，以 <code className="font-mono">-</code> 分隔）
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                aria-label="In-and-Out Pattern"
                value={patternDraft}
                onChange={(e) => applyInOutPattern(e.target.value)}
                placeholder="10-10-20-30-10"
                className="h-10 w-56 max-w-full rounded-xs border border-line bg-surface px-2.5 font-mono font-bold text-ink"
              />
              {INOUT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyInOutPattern(preset)}
                  aria-pressed={patternDraft === preset} className={`h-8 rounded-xs border px-2 font-mono text-[0.6875rem] font-bold ${
                    patternDraft === preset
                      ? 'border-ink bg-ink text-white'
                      : 'border-line bg-paper text-muted hover:text-ink'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <InOutZoneDiagram zones={block.zones} onCycleZone={cycleZoneAt} />

          <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
            <Num label="SETS" min="1" value={block.sets} onChange={(n) => patch({ sets: Math.max(1, n) })} />
            <Num label="REPS" min="1" value={block.reps} onChange={(n) => patch({ reps: Math.max(1, n) })} />
            <Num label="REST (s)" min="0" step="5" value={block.repRestSec} onChange={(n) => patchRest({ repRestSec: n })} />
            <Num label="SET REST (s)" min="0" step="15" value={block.setRestSec} onChange={(n) => patchRest({ setRestSec: n })} />
            <label className="space-y-1">
              <span className="block text-muted">INTENSITY BASE</span>
              <IntensitySelect value={block.intensityMode} onChange={changeMode} />
            </label>
          </div>
        </div>
      ) : runMode === 'hiit' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[0.6875rem] font-bold text-muted">PRESETS:</span>
            {HIIT_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => patch({ ...pr.patch, restAuto: false })}
                className="h-7 rounded-xs border border-line bg-paper px-2 font-mono text-[0.6875rem] font-bold text-ink hover:border-track hover:text-track"
              >
                {pr.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
            <SizeInput label="ON" value={block} onChange={patch} />
            <Num label="OFF (s)" min="0" step="5" value={block.repRestSec} onChange={(n) => patchRest({ repRestSec: n })} />
            <Num label="REPS" min="1" value={block.reps} onChange={(n) => patch({ reps: Math.max(1, n) })} />
            <Num label="SETS" min="1" value={block.sets} onChange={(n) => patch({ sets: Math.max(1, n) })} />
            <Num label="SET REST (s)" min="0" step="15" value={block.setRestSec} onChange={(n) => patchRest({ setRestSec: n })} />
            <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xs border border-line bg-paper px-2.5 font-mono font-bold text-ink">
              <input
                type="checkbox"
                checked={Boolean(block.restFloat)}
                onChange={(e) => patch({ restFloat: e.target.checked })}
                className="h-3.5 w-3.5 accent-track"
              />
              FLOAT (Jog OFF)
            </label>
          </div>

          <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
            <label className="space-y-1">
              <span className="block text-muted">INTENSITY BASE</span>
              <IntensitySelect value={block.intensityMode} onChange={changeMode} />
            </label>
            <PctRange low={block.lowPct} high={block.highPct} onChange={patch} />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
            <Num label="組數" min="1" value={block.sets} onChange={(n) => patch({ sets: Math.max(1, n) })} />
            <Num label="每組趟數" min="1" value={block.reps} onChange={(n) => patch({ reps: Math.max(1, n) })} />
            <SizeInput value={block} onChange={patch} />
            <Num label="趟休（秒）" min="0" step="5" value={block.repRestSec} onChange={(n) => patchRest({ repRestSec: n })} />
            <Num label="組休（秒）" min="0" step="15" value={block.setRestSec} onChange={(n) => patchRest({ setRestSec: n })} />
          </div>

          <div className="flex flex-wrap items-end gap-x-3 gap-y-2.5">
            <label className="space-y-1">
              <span className="block text-muted">用什麼算強度</span>
              <IntensitySelect value={block.intensityMode} onChange={changeMode} />
            </label>
            <PctRange low={block.lowPct} high={block.highPct} onChange={patch} />
          </div>

          <LoadFields load={block.load} onChange={(load) => patch({ load })} />
          <LoadNote load={block.load} />

          {pbMode && !block.load && (
            <p className="text-[0.6875rem] text-muted">
              百分比指速度，單趟距離可以和 PB 不同。例：400m PB 60 秒，以 95% 跑 200m = 30 秒 ÷ 0.95 = 31.6 秒。
            </p>
          )}
        </>
      )}

      {!isCompound && (
        <MarkerSetupFields
          setup={block.markerSetup}
          onChange={handleMarkerChange}
          onApplyAutoIntensity={(auto, geo) =>
            patch({
              unit: 'dist',
              distanceM: geo.totalDistM,
              intensityMode: auto.intensityMode,
              lowPct: auto.lowPct,
              highPct: auto.highPct,
              repRestSec: auto.repRestSec,
              setRestSec: auto.setRestSec,
              restAuto: false,
            })
          }
        />
      )}

      <RunInsight insight={insight} block={block} onUseSuggestion={() => patch({ restAuto: true, restUnknown: false })} />

      <input
        type="text"
        value={block.cue || ''}
        onChange={(e) => patch({ cue: e.target.value })}
        placeholder="給選手的提醒，例如：前兩趟不要搶快"
        className="h-10 w-full max-w-lg rounded-xs border border-line bg-surface px-2.5 text-ink"
      />
    </div>
  );
}
