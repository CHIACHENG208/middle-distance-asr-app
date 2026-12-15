import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Ruler, Save, X } from 'lucide-react';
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
export default function SpecialtyAssessmentDrawer({
  open,
  athletes = [],
  initialAthleteId = '',
  onClose,
  onSaveAthletePatch,
  showToast,
}) {
  const [athleteId, setAthleteId] = useState(initialAthleteId || athletes[0]?.id || '');
  const [mode, setMode] = useState('fv');
  const [fps, setFps] = useState(240);
  const [surface, setSurface] = useState('hard');
  const [saving, setSaving] = useState(false);

  const athlete = useMemo(
    () => athletes.find((a) => a.id === athleteId) || athletes[0] || null,
    [athletes, athleteId]
  );

  // 1. SJ F-V 兩點測驗
  const [fvLegM, setFvLegM] = useState('0.98');
  const [fvStartM, setFvStartM] = useState('0.68');
  const [fvH0Cm, setFvH0Cm] = useState('38');
  const [fvExtKg, setFvExtKg] = useState('25');
  const [fvH1Cm, setFvH1Cm] = useState('24');

  // 2. DJ RSI / ODH
  const [djTrials, setDjTrials] = useState([
    { boxHeightCm: 20, jumpCm: '36', gctMs: '185' },
    { boxHeightCm: 30, jumpCm: '40', gctMs: '190' },
    { boxHeightCm: 40, jumpCm: '39', gctMs: '210' },
    { boxHeightCm: 50, jumpCm: '34', gctMs: '245' },
  ]);

  // 3. 10/5 RJT (格式：每行「跳高cm, 觸地ms」；第 0 跳自動捨棄)
  const [rjtRaw, setRjtRaw] = useState(
    '32, 220\n38, 175\n39, 178\n37, 180\n38, 172\n36, 185\n35, 190'
  );
  const [rjtBaseline, setRjtBaseline] = useState('');

  // 4. LSI 單腳 3 跳平均
  const [lsiTolRaw, setLsiTolRaw] = useState('24.5, 25.0, 24.8');
  const [lsiSwlRaw, setLsiSwlRaw] = useState('22.8, 23.2, 23.0');

  // 5. 專項轉換（跳遠 / 三級跳 / 跳高）
  const [convEvent, setConvEvent] = useState('tj'); // 'lj' | 'tj' | 'hj'
  const [ljDistM, setLjDistM] = useState('5.85');
  const [ljT10Sec, setLjT10Sec] = useState('1.16');
  const [ljBoardLossCm, setLjBoardLossCm] = useState('5');
  const [tjHopM, setTjHopM] = useState('4.40');
  const [tjStepM, setTjStepM] = useState('3.65');
  const [tjJumpM, setTjJumpM] = useState('4.25');
  const [tjV10, setTjV10] = useState('8.4');
  const [hjBarM, setHjBarM] = useState('1.75');
  const [hjCmjCm, setHjCmjCm] = useState('44');
  const [hjAppCm, setHjAppCm] = useState('52');

  const fvRes = useMemo(() => {
    if (!athlete) return null;
    return calcVerticalFV({
      bodyWeightKg: athlete.weightKg || 58,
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
        bodyHeightM: (Number(athlete?.heightCm) || 170) / 100,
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
          showToast?.(fvRes?.reason || 'F-V 測驗未通過器材或年齡閘門', 'error');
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

      showToast?.(`已寫入 ${athlete.name} 之 ${testType} 專項檢測結果`);
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/60">
      <div className="w-full max-w-2xl h-full bg-paper border-l border-line flex flex-col overflow-hidden">
        <div className="track-lane-bar" />
        <div className="px-5 safe-top pb-3.5 bg-ink text-white flex items-center justify-between gap-2 shrink-0">
          <div>
            <div className="font-mono text-[0.625rem] tracking-[0.14em] uppercase text-split">
              MY JUMP 240FPS // BIOMECHANICAL DIAGNOSTICS
            </div>
            <h2 className="font-editorial-title text-lg font-bold mt-0.5 flex items-center gap-2">
              <Ruler className="w-4 h-4 text-track" />
              跳部爆發力與專項轉換評估工作站
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xs text-white/70 hover:text-white hover:bg-white/10"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {/* 對象與器材精度閘門 */}
          <div className="field-sheet p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-ink mb-1">檢測選手</label>
              <select
                value={athlete.id}
                onChange={(e) => setAthleteId(e.target.value)}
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
              <label className="block font-bold text-ink mb-1">高速攝影幀率閘門</label>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink"
              >
                <option value={240}>240 fps 手動標幀（合格）</option>
                <option value={120}>120 fps（閘門攔截）</option>
                <option value={60}>60 fps AI（閘門攔截）</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-ink mb-1">測試場地剛性</label>
              <select
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xs border border-line bg-surface font-bold text-ink"
              >
                <option value="hard">硬地／跑道（合格）</option>
                <option value="sand">沙地／軟墊（閘門攔截）</option>
              </select>
            </div>
          </div>

          {/* 5 項檢測模式切換 */}
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 h-8 rounded-xs font-bold border transition ${
                  mode === m.id
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-ink border-line hover:bg-subtle'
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
                Samozino Cardano 垂直力-速曲線（鎖定 SJ 蹲跳兩點法；未滿 15 歲自動安全暫緩）
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-muted font-medium">腿長 L (m)</span>
                  <input type="number" step="0.01" value={fvLegM} onChange={(e) => setFvLegM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">蹲姿起始高 h_s (m)</span>
                  <input type="number" step="0.01" value={fvStartM} onChange={(e) => setFvStartM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">空手 SJ 跳高 (cm)</span>
                  <input type="number" step="0.5" value={fvH0Cm} onChange={(e) => setFvH0Cm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">第二點負重 (kg)</span>
                  <input type="number" step="2.5" value={fvExtKg} onChange={(e) => setFvExtKg(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">負重 SJ 跳高 (cm)</span>
                  <input type="number" step="0.5" value={fvH1Cm} onChange={(e) => setFvH1Cm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                </label>
              </div>
              {fvRes && (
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
              <div className="font-bold text-ink">下落跳多箱高測試（限 GCT ≤ 250ms，自動判定最佳下落高度 ODH 與離心超載）</div>
              <div className="space-y-2">
                {djTrials.map((tr, idx) => (
                  <div key={idx} className="grid grid-cols-3 gap-2 items-center">
                    <div className="font-mono font-bold text-ink">箱高 {tr.boxHeightCm} cm</div>
                    <input
                      type="number"
                      placeholder="跳高 cm"
                      value={tr.jumpCm}
                      onChange={(e) =>
                        setDjTrials((prev) => prev.map((x, i) => (i === idx ? { ...x, jumpCm: e.target.value } : x)))
                      }
                      className="h-9 px-2 rounded-xs border border-line font-mono"
                    />
                    <input
                      type="number"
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
              <div className={`p-3 rounded-xs border ${djRes.eccentricOverloadAlert ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
                <div className="font-mono font-bold text-ink">
                  最佳下落高度 ODH：{djRes.odhCm ? `${djRes.odhCm} cm` : '--'} ｜ 最佳 RSI：{djRes.bestRsi ?? '--'}
                </div>
                {djRes.warning && <div className="text-track font-bold mt-1">{djRes.warning}</div>}
              </div>
            </div>
          )}

          {/* Mode 3: 10/5 RJT */}
          {mode === 'rjt' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">10/5 連續快彈跳（自動捨棄第 0 跳、濾除 GCT &gt; 250ms、取前 5 高平均）</div>
              <textarea
                rows={6}
                value={rjtRaw}
                onChange={(e) => setRjtRaw(e.target.value)}
                placeholder="每行輸入：跳高cm, 觸地ms"
                className="w-full p-2.5 rounded-xs border border-line font-mono text-xs"
              />
              <label className="block max-w-xs space-y-1">
                <span className="text-muted font-medium">個人基準 RJT RSI（選填，檢核 MDC95 = ±0.14）</span>
                <input
                  type="number"
                  step="0.05"
                  value={rjtBaseline}
                  onChange={(e) => setRjtBaseline(e.target.value)}
                  placeholder="如 2.15"
                  className="w-full h-9 px-2.5 rounded-xs border border-line font-mono"
                />
              </label>
              <div className={`p-3 rounded-xs border ${rjtRes.valid ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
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
              </div>
            </div>
          )}

          {/* Mode 4: LSI */}
          {mode === 'lsi' && (
            <div className="field-sheet p-4 space-y-3">
              <div className="font-bold text-ink">單腳對稱率 LSI 與方向性不對稱（每腳強制 3 跳平均 ＋ Bishop 變異閘門）</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-muted font-medium">起跳腳 (TOL) 3 跳高度 (cm)</span>
                  <input value={lsiTolRaw} onChange={(e) => setLsiTolRaw(e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="text-muted font-medium">擺動腳 (SWL) 3 跳高度 (cm)</span>
                  <input value={lsiSwlRaw} onChange={(e) => setLsiSwlRaw(e.target.value)} className="w-full h-9 px-2.5 rounded-xs border border-line font-mono" />
                </label>
              </div>
              <div className={`p-3 rounded-xs border ${lsiRes.status === 'red' ? 'bg-track-tint border-track/40' : lsiRes.status === 'amber' ? 'bg-sand-tint border-sand/40' : 'bg-turf-tint border-turf/30'}`}>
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
              </div>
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
                    className={`px-2.5 h-8 rounded-xs font-bold border ${
                      convEvent === ev.id ? 'bg-track text-white border-track' : 'bg-paper text-ink border-line'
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
                      <input type="number" step="0.05" value={tjHopM} onChange={(e) => setTjHopM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">第二跳 Step (m)</span>
                      <input type="number" step="0.05" value={tjStepM} onChange={(e) => setTjStepM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">第三跳 Jump (m)</span>
                      <input type="number" step="0.05" value={tjJumpM} onChange={(e) => setTjJumpM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">助跑 V10 (m/s)</span>
                      <input type="number" step="0.1" value={tjV10} onChange={(e) => setTjV10(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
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
                      <input type="number" step="0.05" value={ljDistM} onChange={(e) => setLjDistM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">最後 10m 秒數 (s)</span>
                      <input type="number" step="0.01" value={ljT10Sec} onChange={(e) => setLjT10Sec(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">踏板損失 (cm)</span>
                      <input type="number" step="1" value={ljBoardLossCm} onChange={(e) => setLjBoardLossCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                  </div>
                  <div className={`p-3 rounded-xs border ${ljRes.valid && !ljRes.techRedFlag ? 'bg-turf-tint border-turf/30' : 'bg-track-tint border-track/40'}`}>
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
                  </div>
                </>
              )}

              {convEvent === 'hj' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted">過桿高度 (m)</span>
                      <input type="number" step="0.02" value={hjBarM} onChange={(e) => setHjBarM(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">原地 CMJ (cm)</span>
                      <input type="number" step="0.5" value={hjCmjCm} onChange={(e) => setHjCmjCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted">助跑起跳高度 (cm)</span>
                      <input type="number" step="0.5" value={hjAppCm} onChange={(e) => setHjAppCm(e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line font-mono" />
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
            <Save className="w-3.5 h-3.5" />
            {saving ? '寫入中...' : '儲存評估至選手紀錄'}
          </button>
        </div>
      </div>
    </div>
  );
}
