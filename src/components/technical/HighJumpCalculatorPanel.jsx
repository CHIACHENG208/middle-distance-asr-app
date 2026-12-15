import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Save } from 'lucide-react';
import {
  HIGH_JUMP_APPROACH_DATA,
  HIGH_JUMP_ERROR_CHECKS,
  HIGH_JUMP_KEY_MARKS,
  HIGH_JUMP_LEVEL_TIERS,
} from '../../data/technicalConversionTables';
import { formatTechnicalMarkForLine, getHighJumpApproach } from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

function parseHeightMeters(raw) {
  const n = Number(String(raw || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n > 10 ? Number((n / 100).toFixed(2)) : Number(n.toFixed(2));
}

/**
 * CAD 風格跳高 J 型助跑弧線與 4 大關鍵標記點幾何圖 (SVG)
 */
function HighJumpCurveCadSvg({ result }) {
  if (!result) return null;
  return (
    <div className="field-sheet p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.625rem] uppercase tracking-widest text-muted">
        <span>HIGH JUMP J-CURVE GEOMETRY // CAD BLUEPRINT</span>
        <span className="text-ink font-bold">
          {result.steps} STEPS · R={result.radius}m · OUT={result.out}m · BACK={result.back.toFixed(2)}m
        </span>
      </div>
      <svg viewBox="0 0 640 240" className="w-full h-52 bg-paper border border-line">
        {/* 格線背景 */}
        {[60, 120, 180].map((y) => (
          <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#DDD8CE" strokeWidth="0.7" strokeDasharray="3 3" />
        ))}
        {/* 跳高海綿墊 */}
        <rect x="440" y="24" width="160" height="72" fill="#EFECE4" stroke="#111110" strokeWidth="1.5" />
        <text x="520" y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#111110" fontFamily="JetBrains Mono, monospace">
          HIGH JUMP MAT
        </text>
        {/* 墊中心線 */}
        <line x1="520" y1="24" x2="520" y2="128" stroke="#5C5852" strokeWidth="1" strokeDasharray="3 2" />
        {/* 橫桿 */}
        <line x1="432" y1="96" x2="608" y2="96" stroke="#C83E2B" strokeWidth="3" />
        <text x="612" y="100" fontSize="10" fontWeight="700" fill="#C83E2B" fontFamily="JetBrains Mono, monospace">
          BAR
        </text>

        {/* 起跳點 (Take-off Point) 與中線偏移 */}
        <circle cx="485" cy="116" r="5" fill="#C83E2B" />
        <line x1="485" y1="116" x2="520" y2="116" stroke="#C83E2B" strokeWidth="1.2" />
        <text x="502" y="132" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#C83E2B" fontFamily="JetBrains Mono, monospace">
          Offset {result.takeoffOffset}m
        </text>

        {/* J 型助跑路徑：Start -> Transition (直線) -> Mid Approach -> Pen-Ultimate -> Take-off (弧線) */}
        <path
          d="M 110 205 L 250 205 Q 415 205 485 116"
          fill="none"
          stroke="#111110"
          strokeWidth="2.5"
        />
        {/* 弧線半徑虛線 */}
        <line x1="365" y1="96" x2="425" y2="178" stroke="#B45309" strokeWidth="1.2" strokeDasharray="4 2" />
        <circle cx="365" cy="96" r="3" fill="#B45309" />
        <text x="355" y="140" fontSize="10" fontWeight="700" fill="#B45309" fontFamily="JetBrains Mono, monospace">
          R = {result.radius}m
        </text>

        {/* Back (縱向距離) 標尺 */}
        <line x1="110" y1="226" x2="485" y2="226" stroke="#111110" strokeWidth="1" />
        <line x1="110" y1="220" x2="110" y2="232" stroke="#111110" strokeWidth="1" />
        <line x1="485" y1="220" x2="485" y2="232" stroke="#111110" strokeWidth="1" />
        <text x="298" y="222" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#111110" fontFamily="JetBrains Mono, monospace">
          BACK（縱向距離）= {result.back.toFixed(2)} m
        </text>

        {/* Out (橫向距離) 標尺 */}
        <line x1="70" y1="96" x2="70" y2="205" stroke="#1E6B45" strokeWidth="1.2" />
        <line x1="64" y1="96" x2="76" y2="96" stroke="#1E6B45" strokeWidth="1.2" />
        <line x1="64" y1="205" x2="76" y2="205" stroke="#1E6B45" strokeWidth="1.2" />
        <text x="64" y="154" textAnchor="end" fontSize="10.5" fontWeight="700" fill="#1E6B45" fontFamily="JetBrains Mono, monospace">
          OUT {result.out}m
        </text>

        {/* 4 大關鍵標記點 */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fontWeight="700">
          <circle cx="110" cy="205" r="5" fill="#111110" />
          <text x="110" y="193" textAnchor="middle" fill="#111110">1. START</text>

          <circle cx="250" cy="205" r="4.5" fill="#B45309" />
          <text x="250" y="193" textAnchor="middle" fill="#B45309">2. TRANSITION</text>

          <circle cx="378" cy="184" r="4.5" fill="#1E6B45" />
          <text x="372" y="170" textAnchor="middle" fill="#1E6B45">3. MID MARK</text>

          <circle cx="452" cy="146" r="4.5" fill="#C83E2B" />
          <text x="415" y="140" textAnchor="end" fill="#C83E2B">4. PEN-ULTIMATE</text>
        </g>
      </svg>
    </div>
  );
}

export default function HighJumpCalculatorPanel({ athlete, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.highJump || {};
  const athleteHjPb = parseHeightMeters(athlete?.specialtyMetrics?.pbHighJump);
  const defaultGender = athlete?.sex === 'female' ? 'women' : 'men';

  const [steps, setSteps] = useState(saved.steps || 8);
  const [targetHeight, setTargetHeight] = useState(
    String(saved.targetHeight || athleteHjPb || (defaultGender === 'women' ? '1.60' : '1.75'))
  );
  const [gender, setGender] = useState(saved.gender || defaultGender);
  const [checkedErrors, setCheckedErrors] = useState(saved.errorTags || []);
  const [copied, setCopied] = useState(false);

  // 切換選手時自動帶入性別與既有標記／跳高 PB
  useEffect(() => {
    if (!athlete) return;
    const s = athlete.specialtyMetrics?.techMarks?.highJump;
    const pb = parseHeightMeters(athlete.specialtyMetrics?.pbHighJump);
    const g = athlete.sex === 'female' ? 'women' : 'men';
    setGender(s?.gender || g);
    if (s?.steps) setSteps(s.steps);
    if (s?.targetHeight) setTargetHeight(String(s.targetHeight));
    else if (pb) setTargetHeight(String(pb));
    setCheckedErrors(Array.isArray(s?.errorTags) ? s.errorTags : []);
  }, [athlete?.id]);

  const result = useMemo(
    () => getHighJumpApproach(steps, Number(targetHeight), gender),
    [steps, targetHeight, gender]
  );

  const toggleErrorTag = (id) => {
    setCheckedErrors((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCopyLine = async () => {
    if (!result) return;
    const errLabels = HIGH_JUMP_ERROR_CHECKS.filter((e) => checkedErrors.includes(e.id)).map((e) => e.label);
    const text = formatTechnicalMarkForLine({
      title: '跳高弧線助跑丈量',
      athleteName: athlete?.name,
      lines: [
        `助跑步數：${result.steps} 步（性別：${gender === 'women' ? '女子' : '男子'}）`,
        `目標高度：${result.targetHeight.toFixed(2)} m（對應級距 ${result.bracket} m）`,
        `起跳點中線偏移 (Midline Offset)：${result.takeoffOffset.toFixed(2)} m`,
        `弧線半徑 (Radius)：${result.radius.toFixed(1)} m`,
        `橫向距離 (Out)：${result.out.toFixed(1)} m`,
        `縱向距離 (Back)：${result.back.toFixed(2)} m`,
        ...(errLabels.length > 0 ? [`重點修正檢核：${errLabels.join('、')}`] : []),
      ],
    });
    await copyTextToClipboard(text);
    setCopied(true);
    showToast?.('已複製跳高弧線丈量表（可貼入 LINE）');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveMark = () => {
    if (!onSaveTechMark || !athlete || !result) return;
    onSaveTechMark('highJump', {
      steps: result.steps,
      targetHeight: result.targetHeight,
      gender: result.gender,
      bracket: result.bracket,
      radius: result.radius,
      out: result.out,
      back: result.back,
      takeoffOffset: result.takeoffOffset,
      errorTags: checkedErrors,
      updatedAt: todayTaipei(),
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. 炭黑即時丈量計分板 */}
      {result && (
        <div className="bg-ink text-white border border-ink rounded-xs overflow-hidden">
          <div className="track-lane-bar" />
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 sm:gap-6 num-precision">
              <div>
                <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                  BACK 縱向距離
                </div>
                <div className="font-scoreboard text-3xl font-extrabold text-split">
                  {result.back.toFixed(2)} <span className="text-sm font-mono text-white/75">m</span>
                </div>
                <div className="font-mono text-[0.6875rem] text-white/70">{result.steps} 步助跑</div>
              </div>
              <div className="border-l border-white/15 pl-5">
                <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                  OUT 橫向距離
                </div>
                <div className="font-scoreboard text-3xl font-extrabold text-white">
                  {result.out.toFixed(1)} <span className="text-sm font-mono text-white/75">m</span>
                </div>
                <div className="font-mono text-[0.6875rem] text-white/70">級距 {result.bracket}m</div>
              </div>
              <div className="border-l border-white/15 pl-5">
                <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                  RADIUS 弧線半徑
                </div>
                <div className="font-scoreboard text-3xl font-extrabold text-white">
                  {result.radius.toFixed(1)} <span className="text-sm font-mono text-white/75">m</span>
                </div>
                <div className="font-mono text-[0.6875rem] text-white/70">起跳中線偏移 {result.takeoffOffset}m</div>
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
      )}

      {/* 2. 參數輸入與建議高度分級 */}
      <section className="field-sheet p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-ink mb-1">助跑步數</label>
            <div className="grid grid-cols-4 gap-1.5">
              {[4, 6, 8, 10].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSteps(s)}
                  className={`h-9 rounded-xs font-mono font-bold border transition ${
                    steps === s
                      ? 'bg-ink text-white border-ink'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {s} 步
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">目標試跳高度（公尺 m）</label>
            <input
              type="number"
              step="0.05"
              min="1.10"
              max="2.50"
              value={targetHeight}
              onChange={(e) => setTargetHeight(e.target.value)}
              className="w-full h-9 px-3 rounded-xs border border-ink/70 bg-surface font-mono font-bold text-ink num-precision"
            />
          </div>

          <div>
            <label className="block font-bold text-ink mb-1">起跳點中線偏移（性別）</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'men', label: '男子 (0.85m)' },
                { id: 'women', label: '女子 (0.65m)' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGender(g.id)}
                  className={`h-9 rounded-xs font-mono font-bold border transition ${
                    gender === g.id
                      ? 'bg-track text-white border-track'
                      : 'bg-paper text-ink border-line hover:bg-subtle'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {result?.isClamped && result.clampNote && (
          <div className="p-2.5 rounded-xs bg-sand-tint border-l-4 border-sand text-sand font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{result.clampNote}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line">
          <span className="font-mono text-[0.6875rem] font-bold text-muted">建議高度分級：</span>
          {HIGH_JUMP_LEVEL_TIERS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setSteps(t.suggestedSteps)}
              className="px-2.5 py-1 rounded-xs bg-paper border border-line text-[0.6875rem] font-bold text-ink hover:border-track"
            >
              {t.label} {t.range}（建議 {t.suggestedSteps} 步）
            </button>
          ))}
        </div>
      </section>

      {/* 3. CAD 弧線幾何圖 ＋ 4 大關鍵標記點與錯誤檢核清單 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 space-y-4">
          <HighJumpCurveCadSvg result={result} />

          {/* 全級距對照表（當前步數） */}
          <section className="field-sheet p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-ink">
                {steps} 步助跑全區間對照表（單位：公尺 · 點列直接選取）
              </h3>
              <span className="font-mono text-[0.625rem] text-muted">1.56m – 2.35m</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse border border-line num-precision">
                <thead>
                  <tr className="bg-ink text-white font-mono text-[0.6875rem]">
                    <th className="border border-line/40 px-2 py-1.5 text-left">目標高度 (m)</th>
                    <th className="border border-line/40 px-2 py-1.5 text-right">半徑 Radius</th>
                    <th className="border border-line/40 px-2 py-1.5 text-right">橫向 Out</th>
                    <th className="border border-line/40 px-2 py-1.5 text-right">縱向 Back</th>
                  </tr>
                </thead>
                <tbody>
                  {HIGH_JUMP_APPROACH_DATA.heightBrackets.map((b, idx) => {
                    const row = HIGH_JUMP_APPROACH_DATA.bySteps[steps][idx];
                    const active = idx === result?.bracketIndex;
                    return (
                      <tr
                        key={b.id}
                        onClick={() => setTargetHeight(String(((b.min + b.max) / 2).toFixed(2)))}
                        className={`cursor-pointer ${
                          active ? 'bg-track text-white font-bold' : 'spec-table-row'
                        }`}
                      >
                        <td className="border border-line px-2 py-1.5 font-mono">{b.id} m</td>
                        <td className="border border-line px-2 py-1.5 text-right font-mono">{row.radius.toFixed(1)}</td>
                        <td className="border border-line px-2 py-1.5 text-right font-mono">{row.out.toFixed(1)}</td>
                        <td className="border border-line px-2 py-1.5 text-right font-mono font-bold">
                          {row.back.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <section className="field-sheet p-4 space-y-2.5 text-xs">
            <div className="font-mono text-[0.625rem] font-bold tracking-widest uppercase text-muted">
              4 KEY APPROACH CHECKPOINTS
            </div>
            <h3 className="font-bold text-sm text-ink">路線四個關鍵標記點</h3>
            <div className="space-y-2">
              {HIGH_JUMP_KEY_MARKS.map((m, idx) => (
                <div key={m.id} className="p-2.5 rounded-xs bg-paper border border-line">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[0.625rem] font-bold px-1.5 py-0.5 bg-ink text-split rounded-xs">
                      {idx + 1}. {m.code}
                    </span>
                    <span className="font-bold text-ink">{m.label}</span>
                  </div>
                  <p className="text-[0.6875rem] text-muted mt-1 leading-relaxed">{m.desc}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="field-sheet p-4 space-y-2.5 text-xs">
            <div className="font-mono text-[0.625rem] font-bold tracking-widest uppercase text-muted">
              FIELD FAULT CHECKLIST
            </div>
            <h3 className="font-bold text-sm text-ink">常見技術錯誤檢核（可一併存入選手標記）</h3>
            <div className="space-y-1.5">
              {HIGH_JUMP_ERROR_CHECKS.map((err) => {
                const active = checkedErrors.includes(err.id);
                return (
                  <label
                    key={err.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xs border cursor-pointer transition ${
                      active
                        ? 'bg-track text-white border-track font-bold'
                        : 'bg-paper text-ink border-line hover:bg-subtle'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleErrorTag(err.id)}
                      className="w-4 h-4 accent-[#111110]"
                    />
                    <span>{err.label}</span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
