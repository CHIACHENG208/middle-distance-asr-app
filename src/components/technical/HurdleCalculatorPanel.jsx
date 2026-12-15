import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Save } from 'lucide-react';
import {
  HURDLE_110M_STANDARD,
  HURDLE_EVENT_STANDARDS,
  HURDLE_HEIGHTS,
  HURDLE_PRACTICE_STEPS,
  HURDLE_SPACING_METERS,
  HURDLE_STRIDE_PATTERNS,
} from '../../data/technicalConversionTables';
import {
  convertCmToInches,
  convertInchesToCm,
  formatTechnicalMarkForLine,
  getHurdleHeightByLevel,
  lookupHurdleSpacing,
} from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

export default function HurdleCalculatorPanel({ athlete, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.hurdle || {};
  const [heightLevel, setHeightLevel] = useState(saved.heightLevel || 3);
  const [customInches, setCustomInches] = useState('36');
  const [speedPct, setSpeedPct] = useState(saved.speedPct || 96);
  const [stridePattern, setStridePattern] = useState(saved.stridePattern || 15);
  const [practiceSteps, setPracticeSteps] = useState(saved.practiceSteps || 13);
  const [copied, setCopied] = useState(false);

  // 切換選手時自動載入該名選手已儲存的欄架標記（或依性別預設格數）
  useEffect(() => {
    if (!athlete) return;
    const s = athlete.specialtyMetrics?.techMarks?.hurdle;
    if (s?.heightLevel) setHeightLevel(s.heightLevel);
    else setHeightLevel(athlete.sex === 'female' ? 1 : 3);
    if (s?.speedPct) setSpeedPct(s.speedPct);
    if (s?.stridePattern) setStridePattern(s.stridePattern);
    if (s?.practiceSteps) setPracticeSteps(s.practiceSteps);
  }, [athlete?.id]);

  const selectedHeight = useMemo(() => getHurdleHeightByLevel(heightLevel), [heightLevel]);
  const spacingRes = useMemo(
    () => lookupHurdleSpacing({ speedPct, stridePattern, practiceSteps }),
    [speedPct, stridePattern, practiceSteps]
  );

  const activeMatrix = HURDLE_SPACING_METERS[speedPct];
  const convertedCm = useMemo(() => convertInchesToCm(customInches), [customInches]);
  const reverseInches = useMemo(
    () => (convertedCm ? convertCmToInches(convertedCm) : null),
    [convertedCm]
  );

  const handleCopyLine = async () => {
    const text = formatTechnicalMarkForLine({
      title: '欄架高度與練習欄間距',
      athleteName: athlete?.name,
      lines: [
        `設定欄高：第 ${selectedHeight.level} 格（${selectedHeight.inches} in / ${selectedHeight.cm} cm）`,
        `110m 欄標準間距：10 碼 = ${HURDLE_110M_STANDARD.meters} m`,
        spacingRes.available
          ? `練習欄間距（${speedPct}% 速度・${stridePattern} 步模式 → ${practiceSteps} 步練習）：${spacingRes.meters.toFixed(2)} m`
          : `練習欄間距：${spacingRes.note}`,
      ],
    });
    await copyTextToClipboard(text);
    setCopied(true);
    showToast?.('已複製欄架場邊丈量表（可貼入 LINE）');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveMark = () => {
    if (!onSaveTechMark || !athlete) return;
    onSaveTechMark('hurdle', {
      heightLevel,
      heightCm: selectedHeight.cm,
      speedPct,
      stridePattern,
      practiceSteps,
      spacingMeters: spacingRes.meters,
      updatedAt: todayTaipei(),
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. 炭黑即時查詢結果計分板 */}
      <div className="bg-ink text-white border border-ink rounded-xs overflow-hidden">
        <div className="track-lane-bar" />
        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 num-precision">
            <div>
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                HURDLE HEIGHT (LV.{selectedHeight.level})
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-split">
                {selectedHeight.cm} <span className="text-sm font-mono text-white/75">cm</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">{selectedHeight.inches} inches</div>
            </div>

            <div className="border-l border-white/15 pl-6">
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                PRACTICE SPACING ({speedPct}% · {stridePattern}步→{practiceSteps}步)
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-white">
                {spacingRes.available ? `${spacingRes.meters.toFixed(2)}` : '--'}{' '}
                <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">
                {spacingRes.available
                  ? `全程 ${stridePattern} 步基準 ${spacingRes.fullRaceRefM?.toFixed(2)} m`
                  : spacingRes.pendingData
                    ? '98% 原表缺漏待補齊'
                    : '請調整練習步數 ≤ 步幅模式'}
              </div>
            </div>

            <div className="border-l border-white/15 pl-6">
              <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                110M STANDARD (10 YD)
              </div>
              <div className="font-scoreboard text-3xl font-extrabold text-white">
                {HURDLE_110M_STANDARD.meters}{' '}
                <span className="text-sm font-mono text-white/75">m</span>
              </div>
              <div className="font-mono text-[0.6875rem] text-white/70">914 cm 精確換算</div>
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

      {/* 2. 互動條件控制列 */}
      <section className="field-sheet p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-bold text-ink mb-1">欄架格數（1–5 格）</label>
            <select
              value={heightLevel}
              onChange={(e) => setHeightLevel(Number(e.target.value))}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
            >
              {HURDLE_HEIGHTS.map((h) => (
                <option key={h.level} value={h.level}>
                  第 {h.level} 格 · {h.inches} in ({h.cm} cm)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">比賽速度百分比</label>
            <div className="grid grid-cols-3 gap-1">
              {[98, 96, 94].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setSpeedPct(pct)}
                  className={`h-9 rounded-xs font-mono font-bold border transition ${
                    speedPct === pct
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {pct}%{pct === 98 ? '*' : ''}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">目標步幅模式（13–17 步）</label>
            <select
              value={stridePattern}
              onChange={(e) => {
                const nextPat = Number(e.target.value);
                setStridePattern(nextPat);
                if (practiceSteps > nextPat) setPracticeSteps(nextPat);
              }}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
            >
              {HURDLE_STRIDE_PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {p} 步模式
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">實際練習步數（9–{stridePattern} 步）</label>
            <select
              value={practiceSteps}
              onChange={(e) => setPracticeSteps(Number(e.target.value))}
              className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
            >
              {HURDLE_PRACTICE_STEPS.filter((s) => s <= stridePattern).map((s) => (
                <option key={s} value={s}>
                  {s} 步練習
                </option>
              ))}
            </select>
          </div>
        </div>

        {!spacingRes.available && (
          <div className="p-3 rounded-xs bg-sand-tint border-l-4 border-sand text-sand font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{spacingRes.note}</span>
          </div>
        )}
      </section>

      {/* 3. 雙維度欄間距完整規格對照表（點擊任一格即時切換） */}
      <section className="field-sheet p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[0.625rem] font-bold tracking-widest uppercase text-muted">
              INTER-HURDLE PRACTICE MATRIX // O(1) TABLE
            </div>
            <h3 className="font-editorial-title text-base font-bold text-ink">
              {speedPct}% 比賽速度練習欄間距總表（單位：公尺 · 點擊任一格直接套用）
            </h3>
          </div>
          <span className="font-mono text-[0.6875rem] text-muted">
            96% 全程 33.60m · 94% 全程 32.90m · 98% 待補
          </span>
        </div>

        {activeMatrix ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-line num-precision">
              <thead>
                <tr className="bg-ink text-white font-mono text-[0.6875rem]">
                  <th className="border border-line/40 px-2.5 py-2 text-left">目標步幅模式</th>
                  {HURDLE_PRACTICE_STEPS.map((st) => (
                    <th key={st} className="border border-line/40 px-2 py-2 text-right">
                      {st} 步
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HURDLE_STRIDE_PATTERNS.map((pat) => (
                  <tr key={pat} className="spec-table-row">
                    <td className="border border-line px-2.5 py-1.5 font-bold text-ink whitespace-nowrap">
                      {pat} 步模式
                    </td>
                    {HURDLE_PRACTICE_STEPS.map((st) => {
                      const val = activeMatrix[pat]?.[st];
                      const isSelected = pat === stridePattern && st === practiceSteps;
                      return (
                        <td
                          key={st}
                          onClick={() => {
                            if (val != null) {
                              setStridePattern(pat);
                              setPracticeSteps(st);
                            }
                          }}
                          className={`border border-line px-2 py-1.5 text-right font-mono transition ${
                            val == null
                              ? 'text-muted/40 bg-paper/60'
                              : isSelected
                                ? 'bg-track text-white font-extrabold cursor-pointer'
                                : 'text-ink hover:bg-subtle cursor-pointer'
                          }`}
                        >
                          {val != null ? val.toFixed(2) : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 text-center bg-paper border border-dashed border-line text-xs text-muted space-y-1">
            <div className="font-bold text-ink">98% 比賽速度欄間距表尚待補齊</div>
            <p>原始筆記本此頁僅擷取到空白表格底圖；資料常數檔已預留 `HURDLE_SPACING_METERS[98]` 鍵值，補齊後即可即時啟用。</p>
          </div>
        )}
      </section>

      {/* 4. 欄架格數精確高度表 ＋ 110m/400m 標準規格 ＋ 英吋公分即時換算器 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="field-sheet p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-ink">欄架 1–5 格精確高度換算表（修正第 2、4 格）</h3>
            <span className="font-mono text-[0.625rem] text-muted">1 in = 2.54 cm</span>
          </div>
          <table className="w-full text-xs border-collapse border border-line num-precision">
            <thead>
              <tr className="bg-paper text-muted font-mono text-[0.6875rem]">
                <th className="border border-line px-2 py-1.5 text-center">格數</th>
                <th className="border border-line px-2 py-1.5 text-right">英吋</th>
                <th className="border border-line px-2 py-1.5 text-right">標準高度 (cm)</th>
                <th className="border border-line px-2 py-1.5 text-left">算式與實務備註</th>
              </tr>
            </thead>
            <tbody>
              {HURDLE_HEIGHTS.map((h) => (
                <tr
                  key={h.level}
                  onClick={() => setHeightLevel(h.level)}
                  className={`cursor-pointer ${
                    h.level === heightLevel ? 'bg-track-tint font-bold' : 'spec-table-row'
                  }`}
                >
                  <td className="border border-line px-2 py-1.5 text-center font-mono font-bold text-ink">
                    {h.level}
                  </td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono">{h.inches}&quot;</td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono font-bold text-track">
                    {h.cm.toFixed(1)}
                  </td>
                  <td className="border border-line px-2 py-1.5 text-[0.6875rem] text-muted">
                    <span className="font-mono text-ink">{h.formula}</span> · {h.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* 自訂英吋 ↔ 公分快算 */}
          <div className="p-2.5 bg-paper border border-line rounded-xs flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 font-bold text-ink">
              任意英吋換算：
              <input
                type="number"
                step="0.5"
                min="1"
                value={customInches}
                onChange={(e) => setCustomInches(e.target.value)}
                className="w-20 h-8 px-2 rounded-xs border border-ink/70 bg-surface font-mono font-bold text-center"
              />
              in
            </label>
            <div className="font-mono font-bold text-track num-precision">
              = {convertedCm != null ? `${convertedCm.toFixed(1)} cm` : '--'}
              {reverseInches ? ` (${reverseInches} in)` : ''}
            </div>
          </div>
        </section>

        <section className="field-sheet p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-ink">常見賽事標準欄高與欄距參考</h3>
            <span className="font-mono text-[0.625rem] text-muted">110m 欄 = 10 yd = 9.14 m</span>
          </div>
          <div className="p-2.5 rounded-xs bg-paper border border-line font-mono text-[0.6875rem] text-ink">
            110 欄英制基準：{HURDLE_110M_STANDARD.formula}
          </div>
          <table className="w-full text-xs border-collapse border border-line num-precision">
            <thead>
              <tr className="bg-paper text-muted font-mono text-[0.6875rem]">
                <th className="border border-line px-2 py-1.5 text-left">賽事項目</th>
                <th className="border border-line px-2 py-1.5 text-right">欄高 (cm)</th>
                <th className="border border-line px-2 py-1.5 text-right">起跑至首欄</th>
                <th className="border border-line px-2 py-1.5 text-right">欄間距</th>
              </tr>
            </thead>
            <tbody>
              {HURDLE_EVENT_STANDARDS.map((ev) => (
                <tr key={ev.event} className="spec-table-row">
                  <td className="border border-line px-2 py-1.5 font-bold text-ink">{ev.event}</td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono text-track font-bold">
                    {ev.heightCm} (第{ev.heightLevel}格)
                  </td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono">{ev.toFirstM} m</td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono font-bold">
                    {ev.betweenM} m
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
