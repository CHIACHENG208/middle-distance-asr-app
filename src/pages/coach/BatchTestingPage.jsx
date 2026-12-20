import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardList,
  ClipboardPaste,
  Ruler,
  Save,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseTimeToSec } from '../../engine/physiology';
import { convertToFat, computeCmj3Avg } from '../../engine/core/noiseGate';
import { calcWathenE1rm, evaluateYouthRelativeStrength } from '../../engine/disciplines/strength';
import { GV_MIN_DAYS, calcGrowthVelocity } from '../../engine/core/youthSafety';
import {
  parseBatchPasteText,
  saveAssessmentLogsCloud,
} from '../../services/assessmentService';
import AssessmentHistoryChart from '../../components/testing/AssessmentHistoryChart';
import SpecialtyAssessmentDrawer from '../../components/testing/SpecialtyAssessmentDrawer';
import TestDayPlanner from '../../components/testing/TestDayPlanner';
import { TrackMasthead } from '../../components/ui/TrackPrimitives';
import { todayTaipei } from '../../utils/taipeiDate';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';

const TEST_TYPES = [
  { id: 'fly30m', label: '30m 飛躍跑 (MSS)', unit: '秒 (s)', placeholder: '如 3.45', lowerIsBetter: true },
  { id: 'mas3000m', label: '3000m 測驗 (MAS)', unit: '分:秒', placeholder: '如 10:35', lowerIsBetter: true },
  { id: 'rmSquat', label: '深蹲 1RM / Wathen', unit: 'kg 或 重量×下數', placeholder: '如 80 或 70x5', lowerIsBetter: false },
  { id: 'rmClean', label: '上搏 1–3RM 實重', unit: 'kg (禁用力竭反推)', placeholder: '如 55', lowerIsBetter: false },
  { id: 'cmj3avg', label: 'My Jump CMJ 3 跳平均', unit: 'cm (240fps 硬地)', placeholder: '如 42,43,42.5', lowerIsBetter: false },
  { id: 'heightCm', label: '季度身高量測 (GV/PHV)', unit: 'cm', placeholder: '如 168.5', lowerIsBetter: false },
];

export default function BatchTestingPage() {
  const {
    athletes,
    trainingGroups,
    handleInlineUpdateAthlete,
    pushUndo,
    showToast,
  } = useApp();

  const [testType, setTestType] = useState('fly30m');
  const [testDate, setTestDate] = useState(() => todayTaipei());
  const [timingSource, setTimingSource] = useState('VIDEO_240');
  const [fps, setFps] = useState(240);
  const [surface, setSurface] = useState('hard');

  const [groupFilter, setGroupFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [draftValues, setDraftValues] = useState({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [chartAthleteId, setChartAthleteId] = useState(athletes[0]?.id || '');
  const [specialtyOpen, setSpecialtyOpen] = useState(false);

  const activeMeta = TEST_TYPES.find((t) => t.id === testType) || TEST_TYPES[0];
  const groupMap = useMemo(() => new Map(trainingGroups.map((g) => [g.id, g.short_name])), [trainingGroups]);

  const availableGrades = useMemo(() => {
    const order = ['國一', '國二', '國三', '公開'];
    const found = new Set(athletes.map((a) => a.grade).filter(Boolean));
    return order.filter((g) => found.has(g)).concat([...found].filter((g) => !order.includes(g)));
  }, [athletes]);

  const filteredAthletes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return athletes
      .filter((a) => {
        if (groupFilter !== 'all' && (a.groupId || 'distance') !== groupFilter) return false;
        if (gradeFilter !== 'all' && (a.grade || '') !== gradeFilter) return false;
        if (!q) return true;
        return (
          String(a.name || '').toLowerCase().includes(q) ||
          String(a.classSeat || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.classSeat || a.name).localeCompare(String(b.classSeat || b.name)));
  }, [athletes, groupFilter, gradeFilter, search]);

  const filledCount = Object.values(draftValues).filter((v) => String(v || '').trim() !== '').length;

  const handleApplyPaste = () => {
    const res = parseBatchPasteText(pasteText, athletes);
    setDraftValues((prev) => ({ ...prev, ...res.matched }));
    setPasteOpen(false);
    setPasteText('');
    showToast(
      `已自動匹配 ${res.matchedCount} 位選手數據${res.unmatchedCount > 0 ? `（另有 ${res.unmatchedCount} 行未匹配）` : ''}`
    );
  };

  const evaluateSingleInput = (ath, rawStr) => {
    const clean = String(rawStr || '').trim();
    if (!clean) return null;

    if (testType === 'fly30m') {
      const sec = Number(clean);
      const conv = convertToFat({ rawSec: sec, distanceM: 30, startType: 'FLY', timingSource });
      if (!conv.valid) return { ok: false, error: conv.warning };
      const mss = Number((30 / conv.fatSec).toFixed(2));
      return {
        ok: true,
        numericValue: conv.fatSec,
        displaySummary: `${conv.fatSec}s (MSS ${mss} m/s)`,
        warning: conv.warning,
        patchAthlete: (a) => ({
          ...a,
          mssMethod: '30m_fly',
          mssValue: conv.fatSec,
          mssStatus: 'measured',
          mssTimingSource: timingSource,
          specialtyMetrics: { ...(a.specialtyMetrics || {}), fly30m: conv.fatSec },
        }),
      };
    }

    if (testType === 'mas3000m') {
      const sec = parseTimeToSec(clean);
      if (!Number.isFinite(sec) || sec < 400) return { ok: false, error: '3000m 格式請填 mm:ss（如 10:35）' };
      return {
        ok: true,
        numericValue: sec,
        displaySummary: `${clean} (${sec}s)`,
        patchAthlete: (a) => ({ ...a, masMethod: '3000m', masValue: sec }),
      };
    }

    if (testType === 'rmSquat') {
      const m = clean.match(/^(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+)$/);
      let kg = Number(clean);
      let warn = null;
      if (m) {
        const res = calcWathenE1rm({ weightKg: Number(m[1]), reps: Number(m[2]), liftType: 'squat' });
        if (!res.valid) return { ok: false, error: res.warning };
        kg = res.e1rmKg;
        warn = `Wathen 估算 e1RM = ${kg} kg`;
      }
      if (!Number.isFinite(kg) || kg <= 0) return { ok: false, error: '請填重量 (kg) 或 重量x下數 (限 ≤10下)' };
      const rel = evaluateYouthRelativeStrength({ e1rmKg: kg, bodyWeightKg: ath.weightKg, age: ath.age });
      return {
        ok: true,
        numericValue: kg,
        displaySummary: `${kg} kg (${rel.sRel ? `${rel.sRel}×BW` : ''})`,
        warning: warn,
        patchAthlete: (a) => ({
          ...a,
          specialtyMetrics: { ...(a.specialtyMetrics || {}), rmSquat: kg },
        }),
      };
    }

    if (testType === 'rmClean') {
      if (/[xX×*]/.test(clean)) {
        return { ok: false, error: '上搏不用公式估算，請直接輸入動作標準的 1–3 下重量 (kg)' };
      }
      const kg = Number(clean);
      if (!Number.isFinite(kg) || kg <= 0) return { ok: false, error: '請輸入有效公斤數' };
      return {
        ok: true,
        numericValue: kg,
        displaySummary: `${kg} kg 實重`,
        patchAthlete: (a) => ({
          ...a,
          specialtyMetrics: { ...(a.specialtyMetrics || {}), rmClean: kg },
        }),
      };
    }

    if (testType === 'cmj3avg') {
      const parts = clean.split(/[,，/\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      const res = computeCmj3Avg(parts, { fps, surface, mode: fps >= 240 ? 'manual_240' : 'ai_60hz' });
      if (!res.valid) return { ok: false, error: res.warning };
      return {
        ok: true,
        numericValue: res.avg,
        displaySummary: `3跳均 ${res.avg} cm (CV ${res.cvPct}%)`,
        warning: res.warning,
        patchAthlete: (a) => ({
          ...a,
          specialtyMetrics: { ...(a.specialtyMetrics || {}), cmjAvgCm: res.avg },
        }),
      };
    }

    if (testType === 'heightCm') {
      const h = Number(clean);
      if (!Number.isFinite(h) || h < 110 || h > 220) return { ok: false, error: '身高請填 110–220 cm' };
      // BUG-P1-8：依 assessmentHistory 上一筆身高紀錄真實間隔天數計算 GV，不再寫死 90 天
      const history = Array.isArray(ath.specialtyMetrics?.assessmentHistory)
        ? ath.specialtyMetrics.assessmentHistory
            .filter((item) => item && item.testType === 'heightCm' && Number(item.value) > 100 && item.date)
            .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        : [];
      const dayDiff = (d) =>
        Math.round((new Date(`${testDate}T12:00:00`) - new Date(`${d}T12:00:00`)) / 86400000);
      const earlier = history.filter((item) => String(item.date) < String(testDate));
      // C3：取「距今 ≥ 90 天」的最近一筆作為比較基準，避免短間隔的量測誤差被放大成生長速率
      const prevEntry = earlier.filter((item) => dayDiff(item.date) >= GV_MIN_DAYS).slice(-1)[0] || null;
      const latestEarlier = earlier.slice(-1)[0] || null;
      const daysBetween = prevEntry ? dayDiff(prevEntry.date) : 0;
      const gv =
        prevEntry && daysBetween >= GV_MIN_DAYS
          ? calcGrowthVelocity({
              prevHeightCm: Number(prevEntry.value),
              currHeightCm: h,
              daysBetween,
              sex: ath.sex,
            })
          : null;
      return {
        ok: true,
        numericValue: h,
        displaySummary: gv?.valid
          ? `${h} cm（間隔 ${daysBetween} 天 · GV ${gv.gvCmPerYr} cm/yr${gv.isHighGrowth ? ' 高速生長!' : ''}）`
          : latestEarlier
            ? `${h} cm（距上次量測未滿 ${GV_MIN_DAYS} 天，暫不計算 GV）`
            : `${h} cm（第一次登錄，${GV_MIN_DAYS} 天後再量可計算 GV）`,
        warning: gv?.warning || null,
        patchAthlete: (a) => ({ ...a, heightCm: h }),
      };
    }

    return null;
  };

  const handleBatchSave = async () => {
    const entries = Object.entries(draftValues).filter(([, val]) => String(val || '').trim() !== '');
    if (entries.length === 0) {
      showToast('請先輸入至少一位選手的測驗數值', 'error');
      return;
    }

    setSaving(true);
    try {
      const prevSnapshots = [];
      const nextSnapshots = [];
      const cloudLogs = [];
      let blockedCount = 0;

      for (const [athId, rawVal] of entries) {
        const ath = athletes.find((a) => a.id === athId);
        if (!ath) continue;
        const evalRes = evaluateSingleInput(ath, rawVal);
        if (!evalRes || !evalRes.ok) {
          blockedCount += 1;
          continue;
        }
        prevSnapshots.push(ath);
        const history = Array.isArray(ath.specialtyMetrics?.assessmentHistory)
          ? ath.specialtyMetrics.assessmentHistory
          : [];
        const newEntry = {
          date: testDate,
          testType,
          value: evalRes.numericValue,
          raw: rawVal,
          timingSource: testType === 'fly30m' ? timingSource : undefined,
        };
        const patchedBase = evalRes.patchAthlete(ath);
        const updated = {
          ...patchedBase,
          specialtyMetrics: {
            ...(patchedBase.specialtyMetrics || {}),
            assessmentHistory: [...history, newEntry],
          },
        };
        nextSnapshots.push(updated);
        cloudLogs.push({
          athleteId: ath.id,
          assessedAt: `${testDate}T08:00:00Z`,
          testType: testType.toUpperCase(),
          equipmentMeta: { timingSource, fps, surface },
          rawPayload: { raw: rawVal },
          computedMetrics: { value: evalRes.numericValue, summary: evalRes.displaySummary },
          isValid: true,
        });
      }

      for (const upd of nextSnapshots) {
        await handleInlineUpdateAthlete(upd);
      }
      await saveAssessmentLogsCloud(cloudLogs).catch(reportCloudWriteFailure('測驗紀錄'));

      if (nextSnapshots.length > 0 && pushUndo) {
        pushUndo({
          label: `已批次登錄 ${nextSnapshots.length} 人「${activeMeta.label}」`,
          undoFn: async () => {
            for (const oldAth of prevSnapshots) {
              await handleInlineUpdateAthlete(oldAth);
            }
          },
          redoFn: async () => {
            for (const newAth of nextSnapshots) {
              await handleInlineUpdateAthlete(newAth);
            }
          },
        });
      } else {
        showToast(
          `已儲存 ${nextSnapshots.length} 筆測驗紀錄${blockedCount > 0 ? `（略過 ${blockedCount} 筆格式或器材不符）` : ''}`
        );
      }
      setDraftValues({});
    } finally {
      setSaving(false);
    }
  };

  const chartAthlete = athletes.find((a) => a.id === chartAthleteId) || athletes[0];
  const chartPoints = useMemo(() => {
    const hist = chartAthlete?.specialtyMetrics?.assessmentHistory || [];
    return hist.filter((h) => h.testType === testType);
  }, [chartAthlete, testType]);

  return (
    <div className="space-y-4">
      <TrackMasthead
        kicker="測驗日登錄"
        title="測驗日批次登錄表"
        subtitle="一次登錄全隊的體能、爆發力和身高測驗"
        mark={testType === 'cmj3avg' ? 'jump' : testType === 'fly30m' ? 'sprint' : 'track'}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpecialtyOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-ink bg-ink text-white hover:bg-ink/90 text-xs font-bold transition"
            >
              <Ruler className="w-3.5 h-3.5 text-split" />
              My Jump 跳部專項評估
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xs border border-line bg-surface hover:bg-subtle text-xs font-bold text-ink transition"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-track" />
              貼上 Excel 批次匯入
            </button>
            <button
              type="button"
              disabled={saving || filledCount === 0}
              onClick={handleBatchSave}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xs bg-track hover:bg-track-dark text-white text-xs font-bold disabled:opacity-50 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? '寫入中...' : `批次儲存 (${filledCount} 人)`}
            </button>
          </div>
        }
      />

      <TestDayPlanner />

      {/* 測驗類型與器材閘門列 */}
      <div className="field-sheet p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {TEST_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTestType(t.id);
                setDraftValues({});
              }}
              className={`px-3 h-8 rounded-xs text-xs font-bold border transition ${
                testType === t.id
                  ? 'bg-ink text-white border-ink'
                  : 'bg-paper text-ink border-line hover:bg-subtle'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs pt-2 border-t border-line">
          <label className="flex items-center gap-1.5 font-bold text-ink">
            測驗日期：
            <input
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="h-8 px-2 rounded-xs border border-line bg-surface font-mono font-semibold text-ink"
            />
          </label>

          {testType === 'fly30m' && (
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-ink">計時來源：</span>
              {[
                { id: 'FAT', label: '電計 FAT' },
                { id: 'VIDEO_240', label: '240fps 攝影' },
                { id: 'HAND_RAW', label: '手持碼錶 (±5.2%)' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setTimingSource(src.id)}
                  className={`px-2.5 h-7 rounded-xs font-bold border ${
                    timingSource === src.id
                      ? src.id === 'HAND_RAW'
                        ? 'bg-sand text-white border-sand'
                        : 'bg-ink text-white border-ink'
                      : 'bg-surface text-muted border-line hover:text-ink'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          )}

          {testType === 'cmj3avg' && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1 font-bold text-ink">
                FPS:
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="h-7 px-2 rounded-xs border border-line bg-surface text-ink"
                >
                  <option value={240}>240 fps (合格)</option>
                  <option value={120}>120 fps (將攔截)</option>
                  <option value={60}>60 fps AI (將攔截)</option>
                </select>
              </label>
              <label className="flex items-center gap-1 font-bold text-ink">
                場地:
                <select
                  value={surface}
                  onChange={(e) => setSurface(e.target.value)}
                  className="h-7 px-2 rounded-xs border border-line bg-surface text-ink"
                >
                  <option value="hard">硬地 (合格)</option>
                  <option value="sand">沙地 / 軟墊 (將攔截)</option>
                </select>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Excel 貼上視窗 */}
      {pasteOpen && (
        <div className="field-sheet bg-paper p-4 space-y-2.5 text-xs">
          <div className="font-bold text-ink">
            從 Excel / Google 試算表直接複製貼上（格式：每行「姓名 [Tab] 數值」或「班級座號 [Tab] 姓名 [Tab] 數值」）
          </div>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`80101\t王小明\t3.48\n80102\t陳小華\t3.62`}
            className="w-full p-2.5 rounded-xs border border-line bg-surface font-mono text-xs text-ink outline-none focus:border-track"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="px-3 h-8 rounded-xs border border-line bg-surface text-muted font-bold hover:text-ink"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleApplyPaste}
              className="px-3.5 h-8 rounded-xs bg-track hover:bg-track-dark text-white font-bold"
            >
              解析並填入下表
            </button>
          </div>
        </div>
      )}

      {/* 個人歷史成長曲線預覽 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 field-sheet overflow-hidden">
          {/* 篩選列 */}
          <div className="p-3 bg-paper border-b border-line flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 min-w-[150px]">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜尋姓名或座號..."
                className="w-full h-8 pl-8 pr-2 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
              />
            </div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="h-8 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
            >
              <option value="all">全部組別</option>
              {trainingGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="h-8 px-2 rounded-xs border border-line bg-surface font-bold text-ink"
            >
              <option value="all">全部年級</option>
              {availableGrades.map((gr) => (
                <option key={gr} value={gr}>{gr}</option>
              ))}
            </select>
          </div>
          <div className="photo-finish-rule" />

          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-paper text-muted font-mono text-[0.625rem] uppercase font-bold border-b border-line">
                <tr>
                  <th className="px-3 py-2">座號 / 姓名</th>
                  <th className="px-3 py-2">組別</th>
                  <th className="px-3 py-2">輸入新測驗 ({activeMeta.unit})</th>
                  <th className="px-3 py-2">換算結果</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAthletes.map((ath) => {
                  const val = draftValues[ath.id] || '';
                  const check = val.trim() ? evaluateSingleInput(ath, val) : null;
                  return (
                    <tr
                      key={ath.id}
                      onClick={() => setChartAthleteId(ath.id)}
                      className={`spec-table-row cursor-pointer ${
                        chartAthleteId === ath.id ? 'bg-track-tint' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-bold text-ink whitespace-nowrap">
                        {ath.classSeat && (
                          <span className="text-[0.625rem] text-muted font-mono mr-1.5">
                            {ath.classSeat}
                          </span>
                        )}
                        {ath.name}
                        <span className="ml-1 text-[0.625rem] text-muted">{ath.grade}</span>
                      </td>
                      <td className="px-3 py-2 text-muted whitespace-nowrap">
                        {groupMap.get(ath.groupId || 'distance') || '中長跑'}
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setDraftValues((prev) => ({ ...prev, [ath.id]: e.target.value }))
                          }
                          placeholder={activeMeta.placeholder}
                          className="w-36 h-8 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink num-precision outline-none focus:border-track"
                        />
                      </td>
                      <td className="px-3 py-2">
                        {!check ? (
                          <span className="text-[0.6875rem] text-muted">點列看曲線</span>
                        ) : check.ok ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] font-bold text-turf">
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            {check.displaySummary}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-track">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            {check.error}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 右側成長曲線面板 */}
        <div className="space-y-3">
          <div className="field-sheet p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <TrendingUp className="w-4 h-4 text-track" />
                <span>選手個人進步趨勢</span>
              </div>
              <select
                value={chartAthlete?.id || ''}
                onChange={(e) => setChartAthleteId(e.target.value)}
                className="h-8 px-2 rounded-xs border border-line text-xs font-bold bg-surface text-ink max-w-[160px]"
              >
                {athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.grade || ''})
                  </option>
                ))}
              </select>
            </div>
            <AssessmentHistoryChart
              title={`${chartAthlete?.name || ''} · ${activeMeta.label}`}
              unit={activeMeta.unit.split(' ')[0]}
              points={chartPoints}
              lowerIsBetter={activeMeta.lowerIsBetter}
            />
          </div>
        </div>
      </div>

      <SpecialtyAssessmentDrawer
        open={specialtyOpen}
        athletes={athletes}
        initialAthleteId={chartAthlete?.id || athletes[0]?.id || ''}
        onClose={() => setSpecialtyOpen(false)}
        onSaveAthletePatch={handleInlineUpdateAthlete}
        showToast={showToast}
      />
    </div>
  );
}
