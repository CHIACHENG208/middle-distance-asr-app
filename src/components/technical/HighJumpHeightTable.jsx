import NumberInput from '../common/NumberInput';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Save } from 'lucide-react';
import {
  HIGH_JUMP_APPROACH_DATA,
  HIGH_JUMP_ERROR_CHECKS,
  HIGH_JUMP_KEY_MARKS,
  HIGH_JUMP_LEVEL_TIERS,
} from '../../data/technicalConversionTables';
import HighJumpApproachDiagram from './HighJumpApproachDiagram';
import { formatTechnicalMarkForLine, getHighJumpApproach } from '../../engine/technicalEngine';
import { copyTextToClipboard } from '../../utils/clipboardFormatter';
import { todayTaipei } from '../../utils/taipeiDate';

/** 這張表只有 4、6、8、10 步；腳印丈量存的步數可能是別的 */
const tableSteps = (n) => (HIGH_JUMP_APPROACH_DATA.bySteps[n] ? n : null);

function parseHeightMeters(raw) {
  const n = Number(String(raw || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n > 10 ? Number((n / 100).toFixed(2)) : Number(n.toFixed(2));
}

/** 原表的三個數字畫成俯視圖；原表沒有寫從哪裡量起，這裡以起跳點為準 */
function tableGeometry({ radius, out, back }) {
  const sin = Math.max(0, Math.min(1, 1 - out / radius));
  const takeoff = { x: -0.7, y: 0.75 };
  const curveX = takeoff.x + out;
  return {
    radius, curveX, curveY: takeoff.y + radius * Math.sqrt(1 - sin * sin), startX: curveX, startY: takeoff.y + back,
    takeoff, finalDeg: (Math.asin(sin) * 180) / Math.PI, contacts: [],
  };
}

export default function HighJumpHeightTable({ athlete, onSaveTechMark, showToast }) {
  const saved = athlete?.specialtyMetrics?.techMarks?.highJump || {};
  const athleteHjPb = parseHeightMeters(athlete?.specialtyMetrics?.pbHighJump);
  const defaultGender = athlete?.sex === 'female' ? 'women' : 'men';

  const [steps, setSteps] = useState(tableSteps(saved.steps) || 8);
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
    if (tableSteps(s?.steps)) setSteps(s.steps);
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
        `前後距離 (Back)：${result.back.toFixed(2)} m`,
        ...(errLabels.length > 0 ? [`要修正：${errLabels.join('、')}`] : []),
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
      ...(saved.measure ? { measure: saved.measure } : {}), // 保留腳印丈量與建議標記的原始數字
      ...(saved.preset ? { preset: saved.preset } : {}),
      updatedAt: todayTaipei(),
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted leading-relaxed">
        這張表依目標高度查數字，沒有註明出處，也沒有寫從哪裡量起，最低只到 1.56m。國中選手請優先用「步點與節奏」，這裡只當參考。
      </p>
      {/* 1. 炭黑即時丈量計分板 */}
      {result && (
        <div className="bg-ink text-white border border-ink rounded-xs overflow-hidden">
          <div className="track-lane-bar" />
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 sm:gap-6 num-precision">
              <div>
                <div className="font-mono text-[0.625rem] tracking-widest uppercase text-white/60">
                  BACK 前後距離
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
            <NumberInput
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
          {result && (
            <section className="field-sheet p-4">
              <HighJumpApproachDiagram geometry={tableGeometry(result)} outLabel={`外 ${result.out.toFixed(1)}m`} backLabel={`後 ${result.back.toFixed(2)}m`} from="takeoff" />
            </section>
          )}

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
                    <th className="border border-line/40 px-2 py-1.5 text-right">前後 Back</th>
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
            <h3 className="font-bold text-sm text-ink">常見技術錯誤（可一併存入選手標記）</h3>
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
