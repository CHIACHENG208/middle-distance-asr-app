import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Save, Zap } from 'lucide-react';
import {
  JUMP_FLY10_SPEED_TABLE,
  LONG_JUMP_APPROACH_MODELS,
  LONG_JUMP_ZONES,
} from '../../data/technicalConversionTables';
import {
  estimateGaitFromAnthropometry,
  formatTechnicalMarkForLine,
  getJumpPotentialFromMss,
  getJumpTierByFly10,
  getLongJumpApproachPlan,
} from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

function parseMeters(raw) {
  const n = Number(String(raw || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n > 20 ? Number((n / 100).toFixed(2)) : Number(n.toFixed(2));
}

/**
 * CAD 風格 18 步助跑道尺規與 MARK / COACHES CHECK 視覺圖 (SVG)
 */
function LongJumpRunwayCadSvg({ plan }) {
  if (!plan) return null;
  const markPct = Math.min(86, Math.max(60, (plan.markDistanceFromStart / plan.fullDistance) * 100));
  const zone1Pct = (plan.steps[4].totalDistance / plan.fullDistance) * 100;
  const zone2Pct = (plan.steps[9].totalDistance / plan.fullDistance) * 100;

  return (
    <div className="field-sheet p-3.5 space-y-2.5 num-precision">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.625rem] uppercase tracking-widest text-muted">
        <span>18-STEP RUNWAY BLUEPRINT // START → MARK (14) → BOARD (18)</span>
        <span className="text-ink font-bold">
          TOTAL {plan.fullDistance.toFixed(2)}m · COACHES CHECK {plan.coachesCheckFromBoard.toFixed(2)}m
        </span>
      </div>

      {/* 三段助跑比例尺 */}
      <div className="relative h-10 border border-ink bg-paper flex overflow-hidden font-mono text-[0.625rem] font-bold">
        <div
          style={{ width: `${zone1Pct}%` }}
          className="bg-subtle text-ink flex items-center justify-center border-r border-ink/40"
        >
          Z1 加速 (1–5步)
        </div>
        <div
          style={{ width: `${zone2Pct - zone1Pct}%` }}
          className="bg-paper text-ink flex items-center justify-center border-r border-ink/40"
        >
          Z2 飄浮跑 (6–10步)
        </div>
        <div
          style={{ width: `${markPct - zone2Pct}%` }}
          className="bg-sand-tint text-sand flex items-center justify-center border-r-2 border-track"
        >
          Z3 (11–14)
        </div>
        <div
          style={{ width: `${100 - markPct}%` }}
          className="bg-track text-white flex items-center justify-center"
        >
          CHECK 4步 ({plan.coachesCheckFromBoard.toFixed(2)}m)
        </div>
      </div>

      <div className="flex items-center justify-between font-mono text-[0.6875rem] text-ink">
        <span>0.00m 起跑點</span>
        <span className="text-sand font-bold">
          第 14 步 MARK：{plan.markDistanceFromStart.toFixed(2)} m
        </span>
        <span className="text-track font-bold">
          第 18 步起跳板：{plan.fullDistance.toFixed(2)} m（倒數 4 步 = {plan.coachesCheckFromBoard.toFixed(2)} m）
        </span>
      </div>
    </div>
  );
}

export default function LongJumpCalculatorPanel({ athlete, athleteMss, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.longJump || {};
  const athleteLjPb = parseMeters(athlete?.specialtyMetrics?.pbLongJump);

  const [targetLj, setTargetLj] = useState(String(saved.targetLj || athleteLjPb || '6.20'));
  const [fly10Input, setFly10Input] = useState(
    String(saved.fly10 || (athleteMss > 4 ? (10 / athleteMss).toFixed(2) : '1.10'))
  );
  const [heightCm, setHeightCm] = useState(String(athlete?.heightCm || '175'));
  const [contactSec, setContactSec] = useState('0.095');
  const [airSec, setAirSec] = useState('0.120');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!athlete) return;
    const s = athlete.specialtyMetrics?.techMarks?.longJump;
    const pb = parseMeters(athlete.specialtyMetrics?.pbLongJump);
    if (s?.targetLj) setTargetLj(String(s.targetLj));
    else if (pb) setTargetLj(String(pb));
    if (s?.fly10) setFly10Input(String(s.fly10));
    else if (athleteMss > 4) setFly10Input((10 / athleteMss).toFixed(2));
    if (athlete.heightCm) setHeightCm(String(athlete.heightCm));
  }, [athlete?.id, athleteMss]);

  const plan = useMemo(() => getLongJumpApproachPlan(Number(targetLj)), [targetLj]);
  const fly10Tier = useMemo(() => getJumpTierByFly10(Number(fly10Input)), [fly10Input]);
  const mssPotential = useMemo(
    () => getJumpPotentialFromMss(athleteMss, athleteLjPb || Number(targetLj)),
    [athleteMss, athleteLjPb, targetLj]
  );
  const gaitEst = useMemo(
    () =>
      estimateGaitFromAnthropometry({
        heightCm: Number(heightCm),
        fly10Sec: Number(fly10Input),
        contactTimeSec: Number(contactSec),
        airTimeSec: Number(airSec),
      }),
    [heightCm, fly10Input, contactSec, airSec]
  );

  const handleCopyLine = async () => {
    const text = formatTechnicalMarkForLine({
      title: '跳遠／三級跳 18 步助跑丈量',
      athleteName: athlete?.name,
      lines: [
        `目標級距：${plan.bracket} m（三級跳參考 ≈ ${plan.tjRef} m）`,
        `18 步全程總距離：${plan.fullDistance.toFixed(2)} m`,
        `第 14 步中段標記 (MARK)：${plan.markDistanceFromStart.toFixed(2)} m`,
        `倒數 4 步教練檢查點 (COACHES CHECK)：距板 ${plan.coachesCheckFromBoard.toFixed(2)} m`,
        `最大單步步長（第 12–13 步）：${plan.maxStride.toFixed(2)} m`,
        fly10Tier
          ? `Fly 10m ${fly10Tier.inputFly10}s (${fly10Tier.inputVelocity} m/s) → 理論跳遠潛力 ${fly10Tier.ljMin.toFixed(2)}–${fly10Tier.ljMax.toFixed(2)} m`
          : '',
      ],
    });
    await copyTextToClipboard(text);
    setCopied(true);
    showToast?.('已複製跳遠 18 步場邊丈量表（可貼入 LINE）');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveMark = () => {
    if (!onSaveTechMark || !athlete) return;
    onSaveTechMark('longJump', {
      targetLj: Number(targetLj),
      bracket: plan.bracket,
      fullDistance: plan.fullDistance,
      markDistanceFromStart: plan.markDistanceFromStart,
      coachesCheckFromBoard: plan.coachesCheckFromBoard,
      fly10: Number(fly10Input),
      updatedAt: todayTaipei(),
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. 炭黑即時丈量計分板 */}
      <div className="bg-ink text-white border border-ink rounded-xs overflow-hidden">
        <div className="track-lane-bar" />
        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 sm:gap-6 num-precision">
            <div>
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                18-STEP TOTAL 全程總距
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-split">
                {plan.fullDistance.toFixed(2)} <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">級距 {plan.bracket}m (Grp {plan.group})</div>
            </div>
            <div className="border-l border-white/15 pl-5">
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                STEP 14 MARK
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-white">
                {plan.markDistanceFromStart.toFixed(2)} <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">起跑點量至第 14 步</div>
            </div>
            <div className="border-l border-white/15 pl-5">
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                COACHES CHECK (倒數4步)
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-track">
                {plan.coachesCheckFromBoard.toFixed(2)} <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">起跳板回量（18步 − 14步）</div>
            </div>
            <div className="border-l border-white/15 pl-5">
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                TRIPLE JUMP REF (×2.25)
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-white">
                {plan.tjRef} <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">最大步長 {plan.maxStride.toFixed(2)}m</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLine}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-split" /> : <Copy className="w-3.5 h-3.5" />}
              複製 LINE 丈量
            </button>
            {athlete && onSaveTechMark && (
              <button
                type="button"
                onClick={handleSaveMark}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold"
              >
                <Save className="w-3.5 h-3.5" />
                存為 {athlete.name} 個人標記
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. 目標成績選擇 ＋ 現有 30m Fly MSS 潛力串接評估 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="field-sheet p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[160px]">
              <label className="block font-bold text-ink mb-1">目標跳遠距離 (m)</label>
              <input
                type="number"
                step="0.05"
                min="3.50"
                max="9.00"
                value={targetLj}
                onChange={(e) => setTargetLj(e.target.value)}
                className="w-full h-9 px-3 rounded-xs border border-ink/70 bg-surface font-mono font-bold text-ink num-precision"
              />
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block font-bold text-ink mb-1">快選 10 組標準級距</label>
              <select
                value={plan.bracket}
                onChange={(e) => {
                  const found = LONG_JUMP_APPROACH_MODELS.find((m) => m.id === e.target.value);
                  if (found) setTargetLj(String(((found.ljMin + found.ljMax) / 2).toFixed(2)));
                }}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
              >
                {LONG_JUMP_APPROACH_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    Grp {m.group} · {m.id} m（三級跳 {m.tjRef ?? '—'}m）
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className={`p-2.5 rounded-xs border text-xs font-medium flex items-start gap-2 ${
              plan.exactMatch
                ? 'bg-turf-tint border-turf/30 text-turf'
                : 'bg-sand-tint border-sand/40 text-sand'
            }`}
          >
            {!plan.exactMatch && <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
            <span>{plan.matchNote}</span>
          </div>

          {/* 3 大區段定義卡 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {LONG_JUMP_ZONES.map((z) => (
              <div key={z.id} className="p-2.5 rounded-xs bg-paper border border-line">
                <div className="font-bold text-ink">{z.label}</div>
                <div className="font-mono text-[0.625rem] text-track font-bold mt-0.5">
                  表列 {z.sheetSteps} · GCT {z.gct}
                </div>
                <div className="text-[0.6875rem] text-muted mt-1">{z.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Fly 10m 反查 ＋ 既有 MSS 系統連動評估 */}
        <section className="field-sheet p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-ink text-sm">
              <Zap className="w-4 h-4 text-track" />
              <span>Fly 10m 飛躍跑潛力反查（連動系統 30m 飛躍 MSS）</span>
            </div>
            {athleteMss > 4 && (
              <button
                type="button"
                onClick={() => setFly10Input((10 / athleteMss).toFixed(2))}
                className="px-2 py-1 rounded-xs bg-ink text-split font-mono text-[0.625rem] font-bold"
              >
                帶入 {athlete?.name} MSS ({athleteMss.toFixed(2)} m/s)
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-ink">Fly 10m 秒數 (s)</span>
              <input
                type="number"
                step="0.01"
                min="0.80"
                max="1.80"
                value={fly10Input}
                onChange={(e) => setFly10Input(e.target.value)}
                className="w-full h-9 px-3 rounded-xs border border-ink/70 bg-surface font-mono font-bold text-ink num-precision"
              />
            </label>
            <div className="p-2 rounded-xs bg-paper border border-line num-precision">
              <div className="font-mono text-[0.625rem] text-muted">對應水平速度 / 理論潛力</div>
              <div className="font-mono font-bold text-ink mt-0.5">
                {fly10Tier ? `${fly10Tier.inputVelocity} m/s → 跳遠 ${fly10Tier.ljMin.toFixed(2)}–${fly10Tier.ljMax.toFixed(2)}m` : '--'}
              </div>
              <div className="font-mono text-[0.625rem] text-track font-bold">
                {fly10Tier ? `三級跳參考 ${fly10Tier.tjRef.toFixed(2)} m` : ''}
              </div>
            </div>
          </div>

          {mssPotential && (
            <div className="p-2.5 rounded-xs bg-paper border-l-4 border-ink text-xs space-y-1">
              <div className="font-mono font-bold text-ink">
                系統既有基準連動：{athlete?.name} MSS {mssPotential.mss} m/s ≈ Fly 10 {mssPotential.estFly10}s
                {mssPotential.actualLjMeters ? ` · 對比跳遠 ${mssPotential.actualLjMeters}m` : ''}
              </div>
              <div className="text-muted">{mssPotential.diagnosticNote}</div>
            </div>
          )}

          {/* 身高推估腿長與極速步態試算區 */}
          {gaitEst && (
            <div className="pt-2 border-t border-line space-y-2">
              <div className="font-bold text-ink">身高腿長 (L0 ≈ 52.7%) 與極速步態參考試算</div>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-0.5">
                  <span className="text-[0.625rem] text-muted">身高 (cm)</span>
                  <input type="number" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full h-8 px-2 rounded-xs border border-line font-mono font-bold" />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[0.625rem] text-muted">觸地時間 (s)</span>
                  <input type="number" step="0.005" value={contactSec} onChange={(e) => setContactSec(e.target.value)} className="w-full h-8 px-2 rounded-xs border border-line font-mono font-bold" />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[0.625rem] text-muted">騰空時間 (s)</span>
                  <input type="number" step="0.005" value={airSec} onChange={(e) => setAirSec(e.target.value)} className="w-full h-8 px-2 rounded-xs border border-line font-mono font-bold" />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[0.6875rem] num-precision">
                <div className="p-2 bg-paper border border-line rounded-xs">
                  <div className="text-[0.625rem] text-muted">預估腿長 L0</div>
                  <div className="font-bold text-ink">{gaitEst.legLengthM} m</div>
                </div>
                <div className="p-2 bg-paper border border-line rounded-xs">
                  <div className="text-[0.625rem] text-muted">最大步頻</div>
                  <div className="font-bold text-ink">{gaitEst.maxStepFreq} /s</div>
                </div>
                <div className="p-2 bg-paper border border-line rounded-xs">
                  <div className="text-[0.625rem] text-muted">推估最大步長</div>
                  <div className="font-bold text-track">{gaitEst.maxStrideM} m</div>
                </div>
                <div className="p-2 bg-paper border border-line rounded-xs">
                  <div className="text-[0.625rem] text-muted">步長/腿長比</div>
                  <div className="font-bold text-ink">{gaitEst.strideToLegRatio}×</div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 3. CAD 18 步助跑道尺規 */}
      <LongJumpRunwayCadSvg plan={plan} />

      {/* 4. 第 1–18 步逐一步長累計明細表 ＋ Fly 10 完整對照表 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <section className="lg:col-span-3 field-sheet p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-ink">
              第 1–18 步逐一步長與累計距離展開（級距 {plan.bracket} m）
            </h3>
            <span className="font-mono text-[0.625rem] text-muted">單步陣列精確加總</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-line num-precision">
              <thead>
                <tr className="bg-ink text-white font-mono text-[0.6875rem]">
                  <th className="border border-line/40 px-2 py-1.5 text-center">步數</th>
                  <th className="border border-line/40 px-2 py-1.5 text-left">助跑區段</th>
                  <th className="border border-line/40 px-2 py-1.5 text-right">單步步長 (m)</th>
                  <th className="border border-line/40 px-2 py-1.5 text-right">累計距離 (m)</th>
                  <th className="border border-line/40 px-2 py-1.5 text-left">關鍵檢查點</th>
                </tr>
              </thead>
              <tbody>
                {plan.steps.map((st) => (
                  <tr
                    key={st.step}
                    className={
                      st.isTakeOff
                        ? 'bg-track text-white font-bold'
                        : st.isMark
                          ? 'bg-sand-tint font-bold text-ink'
                          : 'spec-table-row'
                    }
                  >
                    <td className="border border-line px-2 py-1 text-center font-mono font-bold">
                      #{st.step}
                    </td>
                    <td className="border border-line px-2 py-1 font-mono text-[0.6875rem]">{st.zone}</td>
                    <td className="border border-line px-2 py-1 text-right font-mono">
                      {st.strideLength.toFixed(2)}
                    </td>
                    <td className="border border-line px-2 py-1 text-right font-mono font-bold">
                      {st.totalDistance.toFixed(2)}
                    </td>
                    <td className="border border-line px-2 py-1 font-mono text-[0.6875rem]">
                      {st.isMark
                        ? '★ MARK（距板倒數 4 步起點）'
                        : st.isTakeOff
                          ? `★ 起跳板（CHECK = ${plan.coachesCheckFromBoard.toFixed(2)}m）`
                          : st.step >= 15
                            ? 'Coaches Check 區'
                            : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-2 field-sheet p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-ink">Fly 10m 飛躍跑速度對照表</h3>
            <span className="font-mono text-[0.625rem] text-muted">12 組級距 · 點列套用</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-line num-precision">
              <thead>
                <tr className="bg-paper text-muted font-mono text-[0.6875rem]">
                  <th className="border border-line px-2 py-1.5 text-left">跳遠 (m)</th>
                  <th className="border border-line px-2 py-1.5 text-right">三級跳</th>
                  <th className="border border-line px-2 py-1.5 text-right">Fly 10</th>
                  <th className="border border-line px-2 py-1.5 text-right">速度 m/s</th>
                </tr>
              </thead>
              <tbody>
                {JUMP_FLY10_SPEED_TABLE.map((row) => {
                  const active = fly10Tier && fly10Tier.fly10 === row.fly10;
                  return (
                    <tr
                      key={row.fly10}
                      onClick={() => {
                        setFly10Input(String(row.fly10));
                        setTargetLj(String(((row.ljMin + row.ljMax) / 2).toFixed(2)));
                      }}
                      className={`cursor-pointer ${
                        active ? 'bg-ink text-split font-bold' : 'spec-table-row'
                      }`}
                    >
                      <td className="border border-line px-2 py-1.5 font-mono">
                        {row.ljMin.toFixed(2)}–{row.ljMax.toFixed(2)}
                      </td>
                      <td className="border border-line px-2 py-1.5 text-right font-mono">
                        {row.tjRef.toFixed(2)}
                      </td>
                      <td className="border border-line px-2 py-1.5 text-right font-mono font-bold">
                        {row.fly10.toFixed(2)}s
                      </td>
                      <td className="border border-line px-2 py-1.5 text-right font-mono">
                        {row.velocity.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
