import NumberInput from '../common/NumberInput';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  SPRINT_ZONES,
  calc400mFirst200Target,
  calcSprintProfile,
  calcSprintTargetTime,
  evaluateRepVelocityLoss,
} from '../../engine/disciplines/sprint';
import { resolvePbSpeed } from '../../engine/core/pbIntensity';
import { todayTaipei } from '../../utils/taipeiDate';

/** 這位選手的 PB 秒數；沒有就留空，不填範例數字（按「寫入」會存進他的資料） */
const pbSec = (athlete, event) => {
  const { v } = resolvePbSpeed(`PB_${event}`, athlete);
  return v ? String(Math.round((parseInt(event, 10) / v) * 100) / 100) : '';
};

/**
 * 短跑專項三維輪廓、6 大區間目標秒數與場邊 VL_rep 逐趟停課計算器 (模組 A)
 */
export default function SprintTracksideTool({ athlete, onUpdateField, showToast }) {
  const spec = athlete?.specialtyMetrics || {};
  const [fly30, setFly30] = useState(String(spec.fly30m || athlete?.mssValue || ''));
  const [t30Static, setT30Static] = useState(String(spec.static30m || ''));
  const [pb100, setPb100] = useState(() => pbSec(athlete, '100m'));
  const [pb200, setPb200] = useState(() => pbSec(athlete, '200m'));
  const [pb400, setPb400] = useState(() => pbSec(athlete, '400m'));
  const [timingSource, setTimingSource] = useState(athlete?.mssTimingSource || 'FAT');

  // 場邊 VL_rep 逐趟停課監測
  const [zoneType, setZoneType] = useState('max_v');
  const [repDistM, setRepDistM] = useState('30');
  const [repTiming, setRepTiming] = useState('FAT');
  const [interSetCmjDrop, setInterSetCmjDrop] = useState('');
  const [repInput, setRepInput] = useState('');
  const [reps, setReps] = useState([]);

  const profile = useMemo(
    () =>
      calcSprintProfile({
        fly30Sec: Number(fly30),
        t30Sec: Number(t30Static),
        t100Sec: Number(pb100),
        t200Sec: Number(pb200),
        t400Sec: Number(pb400),
        timingSource,
      }),
    [fly30, t30Static, pb100, pb200, pb400, timingSource]
  );

  const first200 = useMemo(() => calc400mFirst200Target(Number(pb200)), [pb200]);

  const repAudit = useMemo(() => {
    if (reps.length === 0) return { best: null, items: [], latest: null };
    const best = Math.min(...reps);
    const items = reps.map((sec, idx) => {
      const ev = evaluateRepVelocityLoss({
        bestSec: best,
        repSec: sec,
        prevRepSec: idx > 0 ? reps[idx - 1] : null,
        zoneType,
        timingSource: repTiming,
        distanceM: Number(repDistM) || 30,
        interSetCmjDropPct: interSetCmjDrop !== '' ? Number(interSetCmjDrop) : null,
      });
      return { idx: idx + 1, sec, ...ev };
    });
    return { best, items, latest: items[items.length - 1] };
  }, [reps, zoneType, repTiming, repDistM, interSetCmjDrop]);

  const handleAddRep = (e) => {
    e.preventDefault();
    const n = Number(repInput);
    if (!Number.isFinite(n) || n <= 0) return;
    setReps((prev) => [...prev, n]);
    setRepInput('');
  };

  const handleSaveVlToAthlete = () => {
    if (!repAudit.latest || !onUpdateField) return;
    onUpdateField({
      specialtyMetrics: {
        ...(athlete?.specialtyMetrics || {}),
        fly30m: Number(fly30) || athlete?.specialtyMetrics?.fly30m,
        pb100: pb100 || athlete?.specialtyMetrics?.pb100,
        pb200: pb200 || athlete?.specialtyMetrics?.pb200,
        pb400: pb400 || athlete?.specialtyMetrics?.pb400,
        latestVlPct: repAudit.latest.vlPct,
        latestVlDate: todayTaipei(),
      },
    });
    showToast?.(`已寫入最新短跑速度衰退實測：VL_rep ${repAudit.latest.vlPct}%`);
  };

  return (
    <section className="field-sheet p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-ink">
              短跑能力、訓練配速與場邊停課判斷
            </h3>
            <p className="text-xs text-muted">
              輸入 30m 和 100/200/400m 最佳，算出各種訓練的目標秒數，以及慢多少該停
            </p>
          </div>
        </div>
        <span className="font-mono text-[0.6875rem] font-bold px-2 py-0.5 rounded-xs bg-ink text-split">
          {profile.profileLabel}
        </span>
      </div>

      {/* 1. 短跑基準輸入 */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
        <label className="space-y-1">
          <span className="text-muted font-medium">Flying 30m (s)</span>
          <NumberInput step="0.01" value={fly30} placeholder="還沒測" onChange={(e) => setFly30(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono font-bold text-ink" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">30m 靜止 (s)</span>
          <NumberInput step="0.01" value={t30Static} placeholder="還沒測" onChange={(e) => setT30Static(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono font-bold text-ink" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">100m PB (s)</span>
          <NumberInput step="0.01" value={pb100} placeholder="沒有紀錄" onChange={(e) => setPb100(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono font-bold text-ink" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">200m PB (s)</span>
          <NumberInput step="0.01" value={pb200} placeholder="沒有紀錄" onChange={(e) => setPb200(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono font-bold text-ink" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">400m PB (s)</span>
          <NumberInput step="0.01" value={pb400} placeholder="沒有紀錄" onChange={(e) => setPb400(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono font-bold text-ink" />
        </label>
        <label className="space-y-1">
          <span className="text-muted font-medium">計時來源</span>
          <select value={timingSource} onChange={(e) => setTimingSource(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface font-bold text-ink">
            <option value="FAT">電計 FAT</option>
            <option value="VIDEO_240">240fps</option>
            <option value="HAND_RAW">手計 (+0.24s)</option>
          </select>
        </label>
      </div>

      {/* 三維輪廓摘要 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs num-precision">
        <div className="p-2.5 rounded-xs bg-paper border border-line">
          <div className="text-[0.625rem] font-mono text-muted">MSS 極速</div>
          <div className="font-scoreboard text-xl font-bold text-ink">{profile.mss ?? '--'} m/s</div>
        </div>
        <div className="p-2.5 rounded-xs bg-paper border border-line">
          <div className="text-[0.625rem] font-mono text-muted">AI_30 加速指數</div>
          <div className="font-scoreboard text-xl font-bold text-ink">{profile.ai30 ?? '--'}</div>
        </div>
        <div className="p-2.5 rounded-xs bg-paper border border-line">
          <div className="text-[0.625rem] font-mono text-muted">SER 200/100</div>
          <div className="font-scoreboard text-xl font-bold text-track">{profile.ser200_100 ?? '--'}</div>
        </div>
        <div className="p-2.5 rounded-xs bg-ink text-white">
          <div className="text-[0.625rem] font-mono text-white/70">400m 前 200m 目標</div>
          <div className="font-scoreboard text-xl font-bold text-split">{first200?.rangeLabel || '--'}</div>
        </div>
      </div>
      <div className="text-xs text-muted">{profile.cue}</div>

      {/* 2. 短跑 6 大區間目標秒數表 */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse border border-line">
          <thead>
            <tr className="bg-ink text-white font-mono text-[0.6875rem]">
              <th className="border border-line/40 px-2.5 py-1.5 text-left">短跑訓練區間</th>
              <th className="border border-line/40 px-2.5 py-1.5 text-right">強度 %</th>
              <th className="border border-line/40 px-2.5 py-1.5 text-right">30m / 100m / 200m 目標秒數</th>
              <th className="border border-line/40 px-2.5 py-1.5 text-right">停課紅線</th>
              <th className="border border-line/40 px-2.5 py-1.5 text-left">建議組休</th>
            </tr>
          </thead>
          <tbody>
            {SPRINT_ZONES.map((z) => {
              const refBase =
                z.id === 'acceleration' || z.id === 'max_v'
                  ? { label: '30mFly', pb: Number(fly30) }
                  : z.id === 'speed_endurance'
                    ? { label: '100m', pb: Number(pb100) }
                    : { label: '200m', pb: Number(pb200) };
              const fast = calcSprintTargetTime(refBase.pb, z.maxPct);
              const slow = calcSprintTargetTime(refBase.pb, z.minPct);
              return (
                <tr key={z.id} className="spec-table-row num-precision">
                  <td className="border border-line px-2.5 py-1.5 font-bold text-ink">{z.label}</td>
                  <td className="border border-line px-2.5 py-1.5 text-right font-mono text-muted">
                    {Math.round(z.minPct * 100)}–{Math.round(z.maxPct * 100)}%
                  </td>
                  <td className="border border-line px-2.5 py-1.5 text-right font-mono font-bold text-track">
                    {fast && slow ? `${refBase.label}: ${fast.toFixed(2)}–${slow.toFixed(2)}s` : '--'}
                  </td>
                  <td className="border border-line px-2.5 py-1.5 text-right font-mono font-bold text-ink">
                    VL ≥ {z.stopVlPct}%
                  </td>
                  <td className="border border-line px-2.5 py-1.5 text-muted">{z.restMin}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 3. 場邊 VL_rep 逐趟停課檢查器 */}
      <div className="p-3.5 rounded-xs bg-paper border border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-ink text-xs">每趟輸入秒數，自動和最快一趟比，告訴你該不該停</div>
          {reps.length > 0 && (
            <div className="flex items-center gap-1.5">
              {onUpdateField && (
                <button
                  type="button"
                  onClick={handleSaveVlToAthlete}
                  className="btn-sub inline-flex items-center gap-1 px-2.5 h-7 rounded-xs bg-track text-white text-[0.6875rem] font-bold"
                >
                  寫入選手實測 VL
                </button>
              )}
              <button
                type="button"
                onClick={() => setReps([])}
                className="btn-risk inline-flex items-center gap-1 px-2 h-7 rounded-xs border border-line bg-surface text-[0.6875rem] font-bold text-ink"
              >
                清空
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleAddRep} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <select value={zoneType} onChange={(e) => setZoneType(e.target.value)} className="h-9 px-2 rounded-xs border border-line bg-surface font-bold">
            <option value="max_v">加速／極速 (3%紅線)</option>
            <option value="speed_endurance">速度耐力 (5%紅線)</option>
          </select>
          <select value={repTiming} onChange={(e) => setRepTiming(e.target.value)} className="h-9 px-2 rounded-xs border border-line bg-surface font-bold">
            <option value="FAT">電計 / 240fps</option>
            <option value="HAND_RAW">手計 (雙重確認)</option>
          </select>
          <NumberInput
            value={repDistM}
            onChange={(e) => setRepDistM(e.target.value)}
            placeholder="距離 m"
            className="h-9 px-2 rounded-xs border border-line bg-surface font-mono"
          />
          <NumberInput
            step="0.5"
            value={interSetCmjDrop}
            onChange={(e) => setInterSetCmjDrop(e.target.value)}
            placeholder="組間CMJ跌% (選填)"
            className="h-9 px-2 rounded-xs border border-line bg-surface font-mono"
          />
          <NumberInput
            step="0.01"
            value={repInput}
            onChange={(e) => setRepInput(e.target.value)}
            placeholder="本趟秒數 (如 3.45)"
            className="h-9 px-2 rounded-xs border border-ink bg-surface font-mono font-bold"
          />
          <button type="submit" className="btn-sub inline-flex items-center justify-center gap-1 h-9 rounded-xs bg-ink text-white font-bold hover:bg-ink/90">
            加入趟次
          </button>
        </form>

        {repAudit.items.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5 font-mono text-xs num-precision">
              {repAudit.items.map((r) => (
                <span
                  key={r.idx}
                  className={`px-2 py-1 rounded-xs border font-bold ${
                    r.status === 'red'
                      ? 'bg-track text-white border-track'
                      : r.status === 'amber'
                        ? 'bg-sand-tint text-sand border-sand'
                        : 'bg-surface text-ink border-line'
                  }`}
                >
                  #{r.idx} {r.sec.toFixed(2)}s (VL {r.vlPct}%)
                </span>
              ))}
            </div>
            {repAudit.latest && (
              <div
                className={`p-2.5 rounded-xs border text-xs font-bold flex items-center gap-2 ${
                  repAudit.latest.shouldStop
                    ? 'bg-track text-white border-track'
                    : repAudit.latest.status === 'amber'
                      ? 'bg-sand-tint text-sand border-sand/40'
                      : 'bg-turf-tint text-turf border-turf/30'
                }`}
              >
                {repAudit.latest.shouldStop ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  最快趟 {repAudit.best?.toFixed(2)}s → 最新衰退 {repAudit.latest.vlPct}%：{repAudit.latest.reason}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
