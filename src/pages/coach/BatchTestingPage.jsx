import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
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
import { todayTaipei } from '../../utils/taipeiDate';
import { reportCloudWriteFailure } from '../../services/cloudWriteMonitor';

const EMPTY_DRAFT = {};
const TEST_TYPES = [
  { id: 'fly30m', label: 'Flying 30m', unit: '秒', placeholder: '例：3.45', lowerIsBetter: true },
  { id: 'mas3000m', label: '3000m', unit: '分:秒', placeholder: '例：10:35', lowerIsBetter: true },
  { id: 'rmSquat', label: '深蹲', unit: '公斤，或重量x下數', placeholder: '例：80 或 70x5', lowerIsBetter: false },
  { id: 'rmClean', label: '上搏', unit: '公斤，1–3 下的實際重量', placeholder: '例：55', lowerIsBetter: false },
  { id: 'cmj3avg', label: '垂直跳', unit: '公分，跳三次', placeholder: '例：42,43,42.5', lowerIsBetter: false },
  { id: 'heightCm', label: '身高', unit: '公分', placeholder: '例：168.5', lowerIsBetter: false },
];

// 按 Enter 跳到下一位，測驗現場不用一直點
const focusNextInput = (e) => {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
  e.preventDefault();
  const all = [...document.querySelectorAll('[data-test-input]')];
  all[all.indexOf(e.currentTarget) + 1]?.focus();
};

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
  // 每個項目各自記著填到一半的數字，切換項目不會不見
  const [drafts, setDrafts] = useState({});
  const draftValues = drafts[testType] || EMPTY_DRAFT;
  const setDraftValues = (next) => setDrafts((prev) => ({ ...prev, [testType]: typeof next === 'function' ? next(prev[testType] || {}) : next }));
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
      `填好 ${res.matchedCount} 人${res.unmatchedCount > 0 ? `（另有 ${res.unmatchedCount} 行未匹配）` : ''}`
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
      showToast('還沒有填任何數字', 'error');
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
          label: `已登錄 ${nextSnapshots.length} 人的 ${activeMeta.label}`,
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-black text-ink">測驗登錄</h1>
        <div data-guide="tools" className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPasteOpen((v) => !v)} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"><ClipboardPaste className="h-4 w-4" />從 Excel 貼上</button>
          <button type="button" onClick={() => setSpecialtyOpen(true)} className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"><Ruler className="h-4 w-4" />跳部詳細測驗</button>
        </div>
      </div>

      <TestDayPlanner />

      {/* 測驗類型與器材閘門列 */}
      <div data-guide="type" className="field-sheet p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {TEST_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTestType(t.id);
              }}
              aria-pressed={testType === t.id}
              className={`h-11 rounded-xs border px-4 text-sm font-bold ${
                testType === t.id
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-surface text-ink hover:border-ink'
              }`}
            >
              {t.label}
              {Object.values(drafts[t.id] || {}).some((v) => String(v || '').trim()) && t.id !== testType && <span className="ml-1.5 text-xs font-normal text-sand">還沒存</span>}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs pt-2 border-t border-line">
          <label className="flex items-center gap-1.5 font-bold text-ink">
            日期
            <input
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
            />
          </label>

          {testType === 'fly30m' && (
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-ink">怎麼計時</span>
              {[
                { id: 'FAT', label: '電動計時' },
                { id: 'VIDEO_240', label: '手機慢動作' },
                { id: 'HAND_RAW', label: '碼錶' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setTimingSource(src.id)}
                  className={`h-10 rounded-xs border px-3 text-sm font-bold ${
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
                拍攝
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="h-10 rounded-xs border border-line bg-surface px-2 text-sm text-ink"
                >
                  <option value={240}>每秒 240 張</option>
                  <option value={120}>每秒 120 張（不能用）</option>
                  <option value={60}>每秒 60 張（不能用）</option>
                </select>
              </label>
              <label className="flex items-center gap-1 font-bold text-ink">
                地面
                <select
                  value={surface}
                  onChange={(e) => setSurface(e.target.value)}
                  className="h-10 rounded-xs border border-line bg-surface px-2 text-sm text-ink"
                >
                  <option value="hard">硬地</option>
                  <option value="sand">沙地或軟墊（不能用）</option>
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
            從試算表複製兩欄貼上：姓名、數字。有座號也可以一起貼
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
              className="h-11 rounded-xs px-4 border border-line bg-surface text-muted font-bold hover:text-ink"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleApplyPaste}
              className="h-11 rounded-xs px-4 bg-track hover:bg-track-dark text-white font-bold"
            >
              填進下面的表
            </button>
          </div>
        </div>
      )}

      {/* 個人歷史成長曲線預覽 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 field-sheet overflow-hidden">
          {/* 篩選列 */}
          <div data-guide="find" className="p-3 bg-paper border-b border-line flex flex-wrap items-center gap-2 text-xs">
            <div className="relative flex-1 min-w-[150px]">
              <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="找選手"
                placeholder="姓名或座號"
                className="h-11 w-full pl-8 pr-2 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
              />
            </div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-2 font-bold text-ink"
            >
              <option value="all">全部組別</option>
              {trainingGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-2 font-bold text-ink"
            >
              <option value="all">全部年級</option>
              {availableGrades.map((gr) => (
                <option key={gr} value={gr}>{gr}</option>
              ))}
            </select>
          </div>
          <div data-guide="entry" className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-paper text-xs text-muted">
                <tr>
                  <th className="px-3 py-2">選手</th>
                  <th className="hidden px-3 py-2 sm:table-cell">組別</th>
                  <th className="px-3 py-2">{activeMeta.label}（{activeMeta.unit}）</th>
                  <th className="px-3 py-2">換算</th>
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
                      <td className="hidden whitespace-nowrap px-3 py-2 text-muted sm:table-cell">
                        {groupMap.get(ath.groupId || 'distance') || '中長跑'}
                      </td>
                      <td className="px-3 py-1.5">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setDraftValues((prev) => ({ ...prev, [ath.id]: e.target.value }))
                          }
                          aria-label={`${ath.name} ${activeMeta.label}`}
                          data-test-input
                          enterKeyHint="next"
                          onKeyDown={focusNextInput}
                          placeholder={activeMeta.placeholder}
                          className="h-11 w-36 px-3 rounded-xs border border-line bg-surface font-mono font-bold text-ink num-precision outline-none focus:border-track"
                        />
                      </td>
                      <td className="px-3 py-2">
                        {!check ? (
                          <span className="text-xs text-muted">—</span>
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
          <div data-guide="history" className="field-sheet p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <TrendingUp className="w-4 h-4 text-track" />
                <span>歷次成績</span>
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

      {filledCount > 0 && (
        <div className="pointer-events-none sticky bottom-24 z-30 flex justify-center lg:bottom-4">
          <div data-guide="save" className="liquid-glass pointer-events-auto relative flex items-center gap-3 rounded-full p-1.5 pl-5 text-sm">
            <strong className="text-ink">{activeMeta.label} 填了 {filledCount} 人</strong>
            <button type="button" disabled={saving} onClick={handleBatchSave} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-track px-6 font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" />{saving ? '儲存中…' : '儲存'}</button>
          </div>
        </div>
      )}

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
