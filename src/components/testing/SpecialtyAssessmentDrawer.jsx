import NumberInput from '../common/NumberInput';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  calcDropJumpRsi,
  calcHighJumpEfficiency,
  calcLongJumpEfficiency,
  calcLsiAndDirectionalAsym,
  calcRjt10_5,
  calcTripleJumpEfficiency,
  calcVerticalFV,
} from '../../engine/disciplines/jumpsMath';
import { saveAssessmentLogsCloud } from '../../services/assessmentService';
import { todayTaipei } from '../../utils/taipeiDate';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';

const MODES = [
  { id: 'fv', label: 'SJ 兩點 F-V 曲線' },
  { id: 'dj', label: '下落跳 DJ / ODH' },
  { id: 'rjt', label: '10/5 RJT 連續跳' },
  { id: 'lsi', label: '單腳 LSI 對稱性' },
  { id: 'conv', label: '跳遠 / 三級跳 / 跳高轉換' },
];

function parseNumList(str) {
  return String(str || '')
    .split(/[,，/\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
}

/**
 * My Jump 240fps 跳部爆發力與專項生物力學評估工作站 (模組 A)
 */
export default function SpecialtyAssessmentDrawer({ initialAthleteId = '', ...props }) {
  const [athleteId, setAthleteId] = useState(initialAthleteId || props.athletes?.[0]?.id || '');
  // 換一位選手就整張重來，上一位的數字不會存到下一位
  return <AssessmentForm key={athleteId} {...props} athleteId={athleteId} onPickAthlete={setAthleteId} />;
}

function AssessmentForm({
  open,
  athletes = [],
  athleteId,
  onPickAthlete,
  onClose,
  onSaveAthletePatch,
  showToast,
}) {
  const [mode, setMode] = useState('fv');
  const [fps, setFps] = useState(240);
  const [surface, setSurface] = useState('hard');
  const [saving, setSaving] = useState(false);

  const athlete = useMemo(
    () => athletes.find((a) => a.id === athleteId) || athletes[0] || null,
    [athletes, athleteId]
  );

  // 欄位一律從空白開始：以前先填好範例數字，沒測直接按儲存就會存進假成績
  // 1. SJ F-V 兩點測驗
  const [fvLegM, setFvLegM] = useState('');
  const [fvStartM, setFvStartM] = useState('');
  const [fvH0Cm, setFvH0Cm] = useState('');
  const [fvExtKg, setFvExtKg] = useState('');
  const [fvH1Cm, setFvH1Cm] = useState('');

  // 2. DJ RSI / ODH
  const [djTrials, setDjTrials] = useState([
    { boxHeightCm: 20, jumpCm: '', gctMs: '' },
    { boxHeightCm: 30, jumpCm: '', gctMs: '' },
    { boxHeightCm: 40, jumpCm: '', gctMs: '' },
    { boxHeightCm: 50, jumpCm: '', gctMs: '' },
  ]);

  // 3. 10/5 RJT (格式：每行「跳高cm, 觸地ms」；第 0 跳自動捨棄)
  const [rjtRaw, setRjtRaw] = useState('');
  const [rjtBaseline, setRjtBaseline] = useState('');

  // 4. LSI 單腳 3 跳平均
  const [lsiTolRaw, setLsiTolRaw] = useState('');
  const [lsiSwlRaw, setLsiSwlRaw] = useState('');

  // 5. 專項轉換（跳遠 / 三級跳 / 跳高）
  const [convEvent, setConvEvent] = useState('tj'); // 'lj' | 'tj' | 'hj'
  const [ljDistM, setLjDistM] = useState('');
  const [ljT10Sec, setLjT10Sec] = useState('');
  const [ljBoardLossCm, setLjBoardLossCm] = useState('');
  const [tjHopM, setTjHopM] = useState('');
  const [tjStepM, setTjStepM] = useState('');
  const [tjJumpM, setTjJumpM] = useState('');
  const [tjV10, setTjV10] = useState('');
  const [hjBarM, setHjBarM] = useState('');
  const [hjCmjCm, setHjCmjCm] = useState('');
  const [hjAppCm, setHjAppCm] = useState('');

  const fvRes = useMemo(() => {
    if (!athlete) return null;
    return calcVerticalFV({
      bodyWeightKg: athlete.weightKg,
      legLengthM: Number(fvLegM),
      startHeightM: Number(fvStartM),
      age: athlete.age || 15,
      protocol: 'SJ',
      equipment: { fps, surface, mode: fps >= 240 ? 'manual_240' : 'ai_60hz' },
      loads: [
        { extMassKg: 0, jumpHeightM: Number(fvH0Cm) / 100 },
        { extMassKg: Number(fvExtKg), jumpHeightM: Number(fvH1Cm) / 100 },
      ],
    });
  }, [athlete, fvLegM, fvStartM, fvH0Cm, fvExtKg, fvH1Cm, fps, surface]);

  const djRes = useMemo(
    () =>
      calcDropJumpRsi(
        djTrials
          .filter((t) => Number(t.jumpCm) > 0 && Number(t.gctMs) > 0)
          .map((t) => ({
            boxHeightCm: Number(t.boxHeightCm),
            jumpHeightM: Number(t.jumpCm) / 100,
            gctSec: Number(t.gctMs) / 1000,
          }))
      ),
    [djTrials]
  );

  const rjtRes = useMemo(() => {
    const jumps = String(rjtRaw || '')
      .split(/\r?\n/)
      .map((line) => line.split(/[,，/\s]+/).map(Number))
      .filter((arr) => arr.length >= 2 && arr[0] > 0 && arr[1] > 0)
      .map(([hCm, gctMs]) => ({ jumpHeightM: hCm / 100, gctSec: gctMs / 1000 }));
    return calcRjt10_5(jumps, Number(rjtBaseline) > 0 ? Number(rjtBaseline) : null);
  }, [rjtRaw, rjtBaseline]);

  const lsiRes = useMemo(
    () =>
      calcLsiAndDirectionalAsym({
        tolTrials: parseNumList(lsiTolRaw),
        swlTrials: parseNumList(lsiSwlRaw),
        metricType: 'height',
        isJumpsAthlete: (athlete?.groupId || 'jumps') === 'jumps',
      }),
    [lsiTolRaw, lsiSwlRaw, athlete?.groupId]
  );

  const ljRes = useMemo(
    () =>
      calcLongJumpEfficiency({
        distanceM: Number(ljDistM),
        t11_1Sec: Number(ljT10Sec),
        mss: athlete?.mssValue > 0 ? 30 / Number(athlete.mssValue) : null,
        sex: athlete?.sex || 'male',
        boardLossM: Number(ljBoardLossCm) / 100,
        fps,
      }),
    [ljDistM, ljT10Sec, ljBoardLossCm, athlete, fps]
  );

  const tjRes = useMemo(
    () =>
      calcTripleJumpEfficiency({
        hopM: Number(tjHopM),
        stepM: Number(tjStepM),
        jumpM: Number(tjJumpM),
        v10: Number(tjV10) || null,
      }),
    [tjHopM, tjStepM, tjJumpM, tjV10]
  );

  const hjRes = useMemo(
    () =>
      calcHighJumpEfficiency({
        barHeightM: Number(hjBarM),
        bodyHeightM: Number(athlete?.heightCm) > 0 ? Number(athlete.heightCm) / 100 : null,
        cmjM: Number(hjCmjCm) / 100,
        approachJumpM: Number(hjAppCm) / 100,
      }),
    [hjBarM, hjCmjCm, hjAppCm, athlete?.heightCm]
  );

  if (!open || !athlete) return null;

  const handleSaveDiagnosis = async () => {
    setSaving(true);
    try {
      const today = todayTaipei();
      const specPatch = {};
      let testType = 'SJ_FV_2PT';
      let computed = {};
      let isValid = true;

      if (mode === 'fv') {
        if (!fvRes?.valid) {
          showToast?.(fvRes?.reason || '器材或年齡不符合，不能做這項測驗', 'error');
          return;
        }
        testType = 'SJ_FV_2PT';
        computed = fvRes;
        specPatch.fvPctOpt = fvRes.fvPctOpt;
        specPatch.fvProfile = fvRes.label;
      } else if (mode === 'dj') {
        if (!djRes?.odhCm) {
          showToast?.('請輸入至少一組有效下落跳數據 (GCT ≤ 250ms)', 'error');
          return;
        }
        testType = 'DJ_RSI';
        computed = { odhCm: djRes.odhCm, bestRsi: djRes.bestRsi, warning: djRes.warning };
        specPatch.djOdhCm = djRes.odhCm;
        specPatch.djBestRsi = djRes.bestRsi;
      } else if (mode === 'rjt') {
        if (!rjtRes?.valid) {
          showToast?.(rjtRes?.warning || '有效跳躍不足 5 跳', 'error');
          return;
        }
        testType = 'RJT_10_5';
        computed = rjtRes;
        specPatch.rjtRsi = rjtRes.rjtRsi;
        if (rjtRes.pctChange != null && rjtRes.pctChange < 0) {
          specPatch.rjtDropPct = Math.abs(rjtRes.pctChange);
          specPatch.rjtMdcExceeded = rjtRes.isRealChange;
        }
      } else if (mode === 'lsi') {
        if (!lsiRes?.valid) {
          showToast?.(lsiRes?.warning || '每腳請輸入 3 跳高度', 'error');
          return;
        }
        testType = 'LSI';
        computed = lsiRes;
        specPatch.lsiPct = lsiRes.lsiPct;
        specPatch.asymDirPct = lsiRes.asymDirPct;
      } else if (mode === 'conv') {
        if (convEvent === 'lj') {
          if (!ljRes?.valid) {
            showToast?.(ljRes?.warning || '跳遠參數未通過驗證', 'error');
            return;
          }
          testType = 'LJ_EFF';
          computed = ljRes;
          specPatch.ljV10 = ljRes.v10;
          specPatch.ljEfficiency = ljRes.eLj;
        } else if (convEvent === 'tj') {
          if (!tjRes?.valid) {
            showToast?.('請輸入有效的三級跳三段距離', 'error');
            return;
          }
          testType = 'TJ_EFF';
          computed = tjRes;
          specPatch.tjHopPct = tjRes.pHop;
          specPatch.tjStepPct = tjRes.pStep;
          specPatch.tjJumpPct = tjRes.pJump;
          specPatch.tjTotalM = tjRes.totalM;
          specPatch.tjMeasuredAt = today;
        } else {
          if (!hjRes?.valid) {
            showToast?.('請輸入有效的跳高數據', 'error');
            return;
          }
          testType = 'HJ_EFF';
          computed = hjRes;
          specPatch.hjApproachGainPct = hjRes.approachGainPct;
        }
      }

      const prevHistory = Array.isArray(athlete.specialtyMetrics?.assessmentHistory)
        ? athlete.specialtyMetrics.assessmentHistory
        : [];
      const updated = {
        ...athlete,
        specialtyMetrics: {
          ...(athlete.specialtyMetrics || {}),
          ...specPatch,
          assessmentHistory: [
            ...prevHistory,
            { date: today, testType, value: computed.fvPctOpt ?? computed.bestRsi ?? computed.rjtRsi ?? computed.lsiPct ?? computed.totalM ?? computed.v10 ?? computed.approachGainPct ?? 0, computed },
          ],
        },
      };

      await onSaveAthletePatch?.(updated);
      await saveAssessmentLogsCloud([
        {
          athleteId: athlete.id,
          assessedAt: `${today}T08:00:00Z`,
          testType,
          equipmentMeta: { fps, surface },
          rawPayload: { mode, convEvent },
          computedMetrics: computed,
          isValid,
        },
      ]).catch(reportCloudWriteFailure('專項測驗'));

      showToast?.(`${athlete.name}的測驗存好了`);
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-2xl h-full bg-paper border-l border-line flex flex-col overflow-hidden">
        <div className="track-lane-bar" />
        <div className="px-5 safe-top pb-3.5 border-b border-line bg-surface text-ink flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-editorial-title text-lg font-bold mt-0.5 flex items-center gap-2">
              跳部詳細測驗
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs text-muted hover:text-ink hover:bg-subtle"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* 對象與器材精度閘門 */}
          <div className="field-sheet p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-ink mb-1">檢測選手</label>
              <select
                value={athlete.id}
                onChange={(e) => onPickAthlete(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}（{a.age}歲 · {a.mainEvent}）
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-ink mb-1">拍攝速度</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
              >
                <option value={240}>240 fps 手動標幀（合格）</option>
                <option value={120}>120 fps（不能用）</option>
                <option value={60}>60 fps AI（不能用）</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-ink mb-1">測試場地軟硬</label>
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                <option value="hard">硬地／跑道（合格）</option>
                <option value="sand">沙地／軟墊（不能用）</option>
              </select>
            </div>
          </div>

          {/* 5 項檢測模式切換 */}
          <div className="wk-seg flex flex-wrap rounded-lg p-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`min-h-9 px-3 rounded-full font-bold transition ${
                  mode === m.id
                    ? 'wk-seg-on text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Mode 1: SJ 兩點 F-V */}
          {mode === 'fv' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">
                力量與速度平衡（空手和負重蹲跳；未滿 15 歲不做）
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-muted font-medium">腿長 L (m)</span>
                  <NumberInput step="0.01" value={fvLegM} placeholder="例 0.98" onChange={(e) => setFvLegM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">蹲姿起始高 h_s (m)</span>
                  <NumberInput step="0.01" value={fvStartM} placeholder="例 0.68" onChange={(e) => setFvStartM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">空手 SJ 跳高 (cm)</span>
                  <NumberInput step="0.5" value={fvH0Cm} placeholder="例 38" onChange={(e) => setFvH0Cm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">第二點負重 (kg)</span>
                  <NumberInput step="2.5" value={fvExtKg} placeholder="例 25" onChange={(e) => setFvExtKg(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">負重 SJ 跳高 (cm)</span>
                  <NumberInput step="0.5" value={fvH1Cm} placeholder="例 24" onChange={(e) => setFvH1Cm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
              </div>
              {fvRes && [fvLegM, fvStartM, fvH0Cm, fvExtKg, fvH1Cm].every(Boolean) && (
                <div className={`p-3 rounded-xs border ${fvRes.valid ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
                  {fvRes.valid ? (
                    <div className="space-y-1">
                      <div className="font-bold text-ink flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-turf" />
                        檢測評估結果：{fvRes.label}（FV_%opt = {fvRes.fvPctOpt}%）
                      </div>
                      <div className="font-mono text-[0.6875rem] text-muted">
                        F0 {fvRes.f0} N/kg · V0 {fvRes.v0} m/s · Pmax {fvRes.pMax} W/kg · Sfv {fvRes.sfv} (最佳 {fvRes.sfvOpt})
                      </div>
                    </div>
                  ) : (
                    <div className="font-bold text-track flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {fvRes.reason}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Mode 2: DJ RSI / ODH */}
          {mode === 'dj' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">下落跳：測哪個箱高最適合（觸地要在 250ms 內）</div>
              <div className="space-y-2">
                {djTrials.map((tr, idx) => (
                  <div key={idx} className="grid grid-cols-3 gap-2 items-center">
                    <div className="font-mono font-bold text-ink">箱高 {tr.boxHeightCm} cm</div>
                    <NumberInput
                      placeholder="跳高 cm"
                      value={tr.jumpCm}
                      onChange={(e) =>
                        setDjTrials((prev) => prev.map((x, i) => (i === idx ? { ...x, jumpCm: e.target.value } : x)))
                      }
                      className="h-9 px-2 rounded-xs border border-line font-mono"
                    />
                    <NumberInput
                      placeholder="GCT ms"
                      value={tr.gctMs}
                      onChange={(e) =>
                        setDjTrials((prev) => prev.map((x, i) => (i === idx ? { ...x, gctMs: e.target.value } : x)))
                      }
                      className="h-9 px-2 rounded-xs border border-line font-mono"
                    />
                  </div>
                ))}
              </div>
              {djTrials.some((t) => t.jumpCm && t.gctMs) && <div className={`p-3 rounded-xs border ${djRes.eccentricOverloadAlert ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
                <div className="font-mono font-bold text-ink">
                  最佳下落高度 ODH：{djRes.odhCm ? `${djRes.odhCm} cm` : '--'} ｜ 最佳 RSI：{djRes.bestRsi ?? '--'}
                </div>
                {djRes.warning && <div className="text-track font-bold mt-1">{djRes.warning}</div>}
              </div>}
            </div>
          )}

          {/* Mode 3: 10/5 RJT */}
          {mode === 'rjt' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">10/5 連續跳（取最好 5 下平均，觸地超過 250ms 不算）</div>
              <textarea
                rows={6}
                value={rjtRaw}
                onChange={(e) => setRjtRaw(e.target.value)}
                placeholder={"一行一跳：跳高 cm, 觸地 ms\n例\n32, 220\n38, 175"}
                className="w-full p-2.5 rounded-xs border border-line font-mono text-xs"
              />
              <label className="block max-w-xs space-y-1">
                <span className="text-muted font-medium">平常的 RJT RSI（選填，誤差 ±0.14）</span>
                <NumberInput
                  step="0.05"
                  value={rjtBaseline}
                  onChange={(e) => setRjtBaseline(e.target.value)}
                  placeholder="如 2.15"
                  className="w-full h-9 px-2.5 rounded-xs border border-line font-mono"
                />
              </label>
              {rjtRaw.trim() && <div className={`p-3 rounded-xs border ${rjtRes.valid ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
                {rjtRes.valid ? (
                  <div className="font-mono font-bold text-ink">
                    10/5 RJT RSI = {rjtRes.rjtRsi}（有效 {rjtRes.validCount} 跳）
                    {rjtRes.pctChange != null && (
                      <span className="ml-2">
                        較基準 {rjtRes.pctChange >= 0 ? '+' : ''}
                        {rjtRes.pctChange}% {rjtRes.isRealChange ? '（超越 MDC95 真實變化）' : '（雜訊內）'}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="font-bold text-track">{rjtRes.warning}</div>
                )}
              </div>}
            </div>
          )}

          {/* Mode 4: LSI */}
          {mode === 'lsi' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">左右腳對稱（每腳跳 3 次取平均）</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-muted font-medium">起跳腳 (TOL) 3 跳高度 (cm)</span>
                  <input value={lsiTolRaw} placeholder="例 24.5, 25.0, 24.8" onChange={(e) => setLsiTolRaw(e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">擺動腳 (SWL) 3 跳高度 (cm)</span>
                  <input value={lsiSwlRaw} placeholder="例 22.8, 23.2, 23.0" onChange={(e) => setLsiSwlRaw(e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
                </label>
              </div>
              {lsiTolRaw && lsiSwlRaw && <div className={`p-3 rounded-xs border ${lsiRes.status === 'red' ? 'bg-track-tint border-track/40' : lsiRes.status === 'amber' ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
                {lsiRes.valid ? (
                  <div className="space-y-1">
                    <div className="font-mono font-bold text-ink">
                      LSI = {lsiRes.lsiPct}% · 方向性不對稱 {lsiRes.asymDirPct >= 0 ? '+' : ''}{lsiRes.asymDirPct}% · CV {lsiRes.cvIntraPct}%
                    </div>
                    <div className="text-ink">{lsiRes.note}</div>
                  </div>
                ) : (
                  <div className="font-bold text-track">{lsiRes.warning}</div>
                )}
              </div>}
            </div>
          )}

          {/* Mode 5: 專項轉換效率 */}
          {mode === 'conv' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="flex gap-1.5">
                {[
                  { id: 'tj', label: '三級跳三段比例' },
                  { id: 'lj', label: '跳遠 V10 轉換' },
                  { id: 'hj', label: '跳高助跑增益' },
                ].map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setConvEvent(ev.id)}
                    aria-pressed={convEvent === ev.id} className={`px-2.5 h-8 rounded-xs font-bold border ${
                      convEvent === ev.id ? 'bg-ink text-white border-ink' : 'bg-paper text-ink border-line'
                    }`}
                  >
                    {ev.label}
                  </button>
                ))}
              </div>

              {convEvent === 'tj' && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted">第一跳 Hop (m)</span>
                      <NumberInput step="0.05" value={tjHopM} placeholder="例 4.40" onChange={(e) => setTjHopM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">第二跳 Step (m)</span>
                      <NumberInput step="0.05" value={tjStepM} placeholder="例 3.65" onChange={(e) => setTjStepM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">第三跳 Jump (m)</span>
                      <NumberInput step="0.05" value={tjJumpM} placeholder="例 4.25" onChange={(e) => setTjJumpM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">助跑 V10 (m/s)</span>
                      <NumberInput step="0.1" value={tjV10} placeholder="例 8.4" onChange={(e) => setTjV10(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                  </div>
                  {tjRes.valid && (
                    <div className={`p-3 rounded-xs border ${tjRes.stepCollapseRedFlag ? 'bg-track-tint border-track/40' : 'bg-turf-tint border-turf/30'}`}>
                      <div className="font-mono font-bold text-ink">
                        總距 {tjRes.totalM}m ｜ 比例 {tjRes.pHop}% – {tjRes.pStep}% – {tjRes.pJump}%
                        {tjRes.predM ? ` ｜ V10 推估潛力 ${tjRes.predM}m` : ''}
                      </div>
                      {tjRes.warning && <div className="text-track font-bold mt-1">{tjRes.warning}</div>}
                    </div>
                  )}
                </>
              )}

              {convEvent === 'lj' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted">跳遠成績 (m)</span>
                      <NumberInput step="0.05" value={ljDistM} placeholder="例 5.85" onChange={(e) => setLjDistM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">最後 10m 秒數 (s)</span>
                      <NumberInput step="0.01" value={ljT10Sec} placeholder="例 1.16" onChange={(e) => setLjT10Sec(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">踏板損失 (cm)</span>
                      <NumberInput step="1" value={ljBoardLossCm} placeholder="例 5" onChange={(e) => setLjBoardLossCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                  </div>
                  {ljDistM && ljT10Sec && <div className={`p-3 rounded-xs border ${ljRes.valid && !ljRes.techRedFlag ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
                    {ljRes.valid ? (
                      <div className="space-y-1">
                        <div className="font-mono font-bold text-ink">
                          V10 {ljRes.v10} m/s · 轉換比 E_LJ {ljRes.eLj}
                          {ljRes.uAppPct != null ? ` · 助跑利用率 ${ljRes.uAppPct}%` : ''}
                          {ljRes.tesLj != null ? ` · TES ${ljRes.tesLj}` : ''}
                        </div>
                        <div className="text-ink">{ljRes.note}</div>
                      </div>
                    ) : (
                      <div className="font-bold text-track">{ljRes.warning}</div>
                    )}
                  </div>}
                </>
              )}

              {convEvent === 'hj' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted">過桿高度 (m)</span>
                      <NumberInput step="0.02" value={hjBarM} placeholder="例 1.75" onChange={(e) => setHjBarM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">原地 CMJ (cm)</span>
                      <NumberInput step="0.5" value={hjCmjCm} placeholder="例 44" onChange={(e) => setHjCmjCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">助跑起跳高度 (cm)</span>
                      <NumberInput step="0.5" value={hjAppCm} placeholder="例 52" onChange={(e) => setHjAppCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                  </div>
                  {hjRes.valid && (
                    <div className={`p-3 rounded-xs border ${hjRes.brakingRedFlag ? 'bg-track-tint border-track/40' : 'bg-turf-tint border-turf/30'}`}>
                      <div className="font-mono font-bold text-ink">
                        過桿身高比 {hjRes.barToBodyPct ?? '--'}% ｜ 助跑跳躍增益 {hjRes.approachGainPct != null ? `${hjRes.approachGainPct >= 0 ? '+' : ''}${hjRes.approachGainPct}%` : '--'}
                      </div>
                      {hjRes.warning && <div className="text-track font-bold mt-1">{hjRes.warning}</div>}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="px-5 pt-3 safe-bottom bg-surface border-t border-line flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 rounded-xs border border-line bg-paper text-xs font-bold text-ink"
          >
            關閉
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDiagnosis}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? '寫入中...' : '儲存評估至選手紀錄'}
          </button>
        </div>
      </div>
    </div>
  );
}
