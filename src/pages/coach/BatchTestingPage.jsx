import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Search } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { convertToFat, computeCmj3Avg } from '../../engine/core/noiseGate';
import { calcWathenE1rm, evaluateYouthRelativeStrength } from '../../engine/disciplines/strength';
import { GV_MIN_DAYS, calcGrowthVelocity } from '../../engine/core/youthSafety';
import {
  parseBatchPasteText,
  saveAssessmentLogsCloud,
} from '../../services/assessmentService';
import {
  isRealDate,
  parseStrict3000mSec,
  pruneEmptyDrafts,
  readTestingDrafts,
  readTestingSettings,
  writeTestingDrafts,
} from '../../features/testing/batchTestingModel';
import { InTopBar, useTopBarSlot } from '../../layouts/coach/topbar/TopBarSlot';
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
  const slot = useTopBarSlot();

  // 有草稿才還原當時的設定；沒有草稿就從今天開始
  const [saved] = useState(() => {
    const savedDrafts = readTestingDrafts();
    const hasDrafts = Object.keys(savedDrafts).length > 0;
    return { drafts: savedDrafts, hasDrafts, settings: hasDrafts ? readTestingSettings() : null };
  });
  const [testType, setTestType] = useState(() =>
    TEST_TYPES.some((t) => t.id === saved.settings?.testType) ? saved.settings.testType : 'fly30m'
  );
  const [testDate, setTestDate] = useState(() => saved.settings?.testDate || todayTaipei());
  const [timingSource, setTimingSource] = useState(saved.settings?.timingSource || 'VIDEO_240');
  const [fps, setFps] = useState(saved.settings?.fps || 240);
  const [surface, setSurface] = useState(saved.settings?.surface || 'hard');
  // 舊版草稿沒存設定，畫面上是預設值，要教練看過才算數
  const [settingsUnconfirmed, setSettingsUnconfirmed] = useState(saved.hasDrafts && !saved.settings);

  const [groupFilter, setGroupFilter] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [search, setSearch] = useState('');

  // 每個項目各自記著填到一半的數字，同步寫入本機 localStorage，重新整理或切去回訊息也不會消失
  const [drafts, setDrafts] = useState(saved.drafts);
  // 各項目的草稿各有日期：週二填的 Flying 30m 沒存，週四改日期測 3000m，切回來仍是週二
  const [draftDates, setDraftDates] = useState(saved.settings?.draftDates || {});
  const hasDraft = (type) => Object.values(drafts[type] || {}).some((v) => String(v || '').trim());
  const currentHasDraft = hasDraft(testType);
  useEffect(() => {
    if (currentHasDraft) {
      setDraftDates((prev) => (prev[testType] === testDate ? prev : { ...prev, [testType]: testDate }));
    }
  }, [currentHasDraft, testType, testDate]);

  const selectTestType = (type) => {
    setTestType(type);
    if (hasDraft(type) && isRealDate(draftDates[type])) setTestDate(draftDates[type]);
  };

  // 日期、計時方式這些設定跟數字一起存，否則重整後會用預設值存錯
  useEffect(() => {
    writeTestingDrafts(
      drafts,
      undefined,
      settingsUnconfirmed ? null : { testType, testDate, timingSource, fps, surface, draftDates }
    );
  }, [drafts, settingsUnconfirmed, testType, testDate, timingSource, fps, surface, draftDates]);

  // 按過儲存後沒過關的名單，標紅框提醒修正
  const [failedByType, setFailedByType] = useState({});
  const failedMap = failedByType[testType] || EMPTY_DRAFT;

  const draftValues = drafts[testType] || EMPTY_DRAFT;
  const setDraftValues = (next) =>
    setDrafts((prev) => ({
      ...prev,
      [testType]: typeof next === 'function' ? next(prev[testType] || {}) : next,
    }));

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

  const filledEntries = useMemo(
    () => Object.entries(draftValues).filter(([, v]) => String(v || '').trim() !== ''),
    [draftValues]
  );
  const filledCount = filledEntries.length;
  const totalDraftCount = useMemo(
    () => Object.values(pruneEmptyDrafts(drafts)).reduce((sum, obj) => sum + Object.keys(obj).length, 0),
    [drafts]
  );

  // 草稿都存完或清空，就沒有東西需要確認了
  useEffect(() => {
    if (totalDraftCount === 0) setSettingsUnconfirmed(false);
  }, [totalDraftCount]);

  // 頁面開著放到隔天：沒有草稿、日期也沒改過，就換成新的今天
  const autoDate = useRef(saved.settings ? null : testDate);
  useEffect(() => {
    const refresh = () => {
      const today = todayTaipei();
      if (document.visibilityState !== 'visible' || totalDraftCount > 0) return;
      if (testDate !== autoDate.current || testDate === today) return;
      autoDate.current = today;
      setTestDate(today);
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [testDate, totalDraftCount]);

  const confirmSettings = () => {
    // 舊草稿都還沒有日期，看過後一律用畫面上這一天
    setDraftDates(Object.fromEntries(Object.keys(pruneEmptyDrafts(drafts)).map((type) => [type, testDate])));
    setSettingsUnconfirmed(false);
  };

  const handleApplyPaste = () => {
    const res = parseBatchPasteText(pasteText, athletes);
    setDraftValues((prev) => ({ ...prev, ...res.matched }));
    setPasteOpen(false);
    setPasteText('');
    showToast(
      `填好 ${res.matchedCount} 人${res.unmatchedCount > 0 ? `（另有 ${res.unmatchedCount} 行未匹配）` : ''}`
    );
  };

  const handleClearCurrentDraft = () => {
    if (!filledCount) return;
    const backup = { ...draftValues };
    setDraftValues({});
    setFailedByType((prev) => ({ ...prev, [testType]: {} }));
    if (pushUndo) {
      pushUndo({
        label: `已清空 ${activeMeta.label} 未儲存草稿（${filledCount} 人）`,
        undoFn: () => setDrafts((prev) => ({ ...prev, [testType]: backup })),
        redoFn: () => setDrafts((prev) => ({ ...prev, [testType]: {} })),
      });
    } else {
      showToast(`已清空 ${activeMeta.label} 草稿`);
    }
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
      const parsed = parseStrict3000mSec(clean);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      return {
        ok: true,
        numericValue: parsed.sec,
        displaySummary: `${parsed.normalized} (${parsed.sec}s)`,
        patchAthlete: (a) => ({
          ...a,
          masMethod: '3000m',
          masValue: parsed.sec,
          masStatus: 'measured',
        }),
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
        displaySummary: `${kg} kg${rel.sRel ? ` (${rel.sRel}×BW)` : ''}`,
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
      const history = Array.isArray(ath.specialtyMetrics?.assessmentHistory)
        ? ath.specialtyMetrics.assessmentHistory
            .filter((item) => item && item.testType === 'heightCm' && Number(item.value) > 100 && item.date)
            .sort((a, b) => String(a.date).localeCompare(String(b.date)))
        : [];
      const dayDiff = (d) =>
        Math.round((new Date(`${testDate}T12:00:00`) - new Date(`${d}T12:00:00`)) / 86400000);
      const earlier = history.filter((item) => String(item.date) < String(testDate));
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

  const scrollFirstInvalidIntoView = () => {
    if (typeof document === 'undefined') return;
    requestAnimationFrame(() => {
      const el = document.querySelector('[data-test-invalid="true"]');
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.focus?.();
      }
    });
  };

  const handleBatchSave = async () => {
    if (filledEntries.length === 0) {
      showToast('還沒有填任何數字', 'error');
      return;
    }

    if (!isRealDate(testDate)) {
      showToast('請先選測驗日期', 'error');
      return;
    }
    if (settingsUnconfirmed) {
      showToast('請先看日期和計時方式對不對，再按「看過了」', 'error');
      return;
    }

    // 若因篩選把有錯的選手藏起來了，自動展開篩選確保教練看得到沒存進去的紅框
    setSaving(true);
    try {
      const prevSnapshots = [];
      const nextSnapshots = [];
      const cloudLogs = [];
      const remainingDraft = {};
      const nextFailed = {};

      for (const [athId, rawVal] of filledEntries) {
        const ath = athletes.find((a) => a.id === athId);
        if (!ath) continue;
        const evalRes = evaluateSingleInput(ath, rawVal);
        if (!evalRes || !evalRes.ok) {
          // 格式不符的絕不清空！留在原框並記錄錯誤訊息
          remainingDraft[athId] = rawVal;
          nextFailed[athId] = evalRes?.error || '格式有誤';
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

      const blockedCount = Object.keys(remainingDraft).length;
      setFailedByType((prev) => ({ ...prev, [testType]: nextFailed }));

      if (blockedCount > 0) {
        // 若被擋下的選手不在目前篩選範圍內，自動重設篩選避免看不到紅框
        const visibleSet = new Set(filteredAthletes.map((a) => a.id));
        if (Object.keys(remainingDraft).some((id) => !visibleSet.has(id))) {
          setGroupFilter('all');
          setGradeFilter('all');
          setSearch('');
        }
      }

      if (nextSnapshots.length > 0) {
        for (const upd of nextSnapshots) {
          await handleInlineUpdateAthlete(upd);
        }
        await saveAssessmentLogsCloud(cloudLogs).catch(reportCloudWriteFailure('測驗紀錄'));
      }

      // 只清除已成功寫入的格子，保留格式有誤的格子在原位
      setDraftValues(remainingDraft);

      if (nextSnapshots.length > 0 && pushUndo) {
        const suffix = blockedCount > 0 ? `（另有 ${blockedCount} 人格式有誤留在框內待改）` : '';
        pushUndo({
          label: `已登錄 ${nextSnapshots.length} 人的 ${activeMeta.label}${suffix}`,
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
      } else if (nextSnapshots.length > 0) {
        showToast(
          `已登錄 ${nextSnapshots.length} 人${blockedCount > 0 ? `；另有 ${blockedCount} 人格式有誤留在框內待改` : ''}`,
          blockedCount > 0 ? 'error' : undefined
        );
      } else if (blockedCount > 0) {
        showToast(`有 ${blockedCount} 人格式有誤，尚未儲存，請依紅字修正`, 'error');
      }

      if (blockedCount > 0) {
        scrollFirstInvalidIntoView();
      }
    } finally {
      setSaving(false);
    }
  };

  const chartAthlete = athletes.find((a) => a.id === chartAthleteId) || athletes[0];
  const chartPoints = useMemo(() => {
    const hist = chartAthlete?.specialtyMetrics?.assessmentHistory || [];
    return hist.filter((h) => h.testType === testType);
  }, [chartAthlete, testType]);

  const failedRowsList = useMemo(
    () =>
      Object.entries(failedMap)
        .filter(([athId]) => String(draftValues[athId] || '').trim() !== '')
        .map(([athId, err]) => ({
          athlete: athletes.find((a) => a.id === athId),
          raw: draftValues[athId],
          error: err,
        }))
        .filter((x) => x.athlete),
    [failedMap, draftValues, athletes]
  );

  const tools = (
    <>
      <button
        type="button"
        onClick={() => setPasteOpen((v) => !v)}
        className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"
      >
        從 Excel 貼上
      </button>
      <button
        type="button"
        onClick={() => setSpecialtyOpen(true)}
        className="inline-flex h-11 items-center gap-1.5 rounded-xs border border-line bg-surface px-3.5 text-sm font-bold text-ink hover:border-ink"
      >
        跳部詳細測驗
      </button>
    </>
  );

  return (
    <div className="home-wrap space-y-3.5">
      {slot ? (
        <InTopBar>{tools}</InTopBar>
      ) : (
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[1.625rem] font-black leading-tight text-ink">測驗登錄</h1>
          <div data-guide="tools" className="flex flex-wrap gap-2">{tools}</div>
        </header>
      )}
      {slot && <h1 className="sr-only">測驗登錄</h1>}

      {/* 頁首重點大塊：目前測驗項目、已填人數、本機草稿狀態與主要儲存動作 */}
      <section className="hero-block flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[rgb(var(--hero-soft))]">
            <span>{activeMeta.label}（{activeMeta.unit}）</span>
            {totalDraftCount > 0 && (
              <span className="rounded-full bg-[rgb(var(--hero-accent))] px-2.5 py-0.5 text-xs font-extrabold text-[rgb(var(--hero-on-accent))]">
                草稿已自動存手機
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-scoreboard text-4xl font-black leading-none text-[rgb(var(--hero-accent))] tabular-nums">
              {filledCount}
            </span>
            <span className="text-base font-bold">
              人待儲存{failedRowsList.length > 0 ? `（其中 ${failedRowsList.length} 筆需改格式）` : ''}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filledCount > 0 && (
            <button
              type="button"
              onClick={handleClearCurrentDraft}
              className="h-11 rounded-xs bg-white/15 px-3.5 text-sm font-bold text-white hover:bg-white/25"
            >
              清空本項草稿
            </button>
          )}
          <button
            type="button"
            disabled={saving || filledCount === 0}
            onClick={handleBatchSave}
            className="h-11 rounded-xs bg-track px-5 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-45"
          >
            {saving ? '儲存中…' : filledCount > 0 ? `儲存 ${filledCount} 筆成績` : '填完按這裡儲存'}
          </button>
        </div>
      </section>

      {failedRowsList.length > 0 && (
        <section role="alert" className="field-sheet overflow-hidden">
          <div className="bg-alert-tint px-4 py-2.5 text-sm font-extrabold text-alert">
            以下 {failedRowsList.length} 筆格式不符，已保留在輸入框內，修正後再按一次儲存：
          </div>
          <ul className="divide-y divide-line px-4 py-1 text-sm">
            {failedRowsList.map(({ athlete, raw, error }) => (
              <li key={athlete.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <strong className="text-ink">{athlete.name}</strong>
                  <span className="ml-2 font-mono text-muted">目前填「{raw}」</span>
                </span>
                <span className="font-bold text-alert">{error}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TestDayPlanner />

      {/* 測驗類型與器材閘門列 */}
      <div data-guide="type" className="field-sheet space-y-3 p-4">
        <div className="wk-seg flex flex-wrap rounded-full p-1">
          {TEST_TYPES.map((t) => {
            const countInTab = Object.values(drafts[t.id] || {}).filter((v) => String(v || '').trim()).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTestType(t.id)}
                aria-pressed={testType === t.id}
                className={`min-h-11 rounded-full px-4 text-sm font-bold ${
                  testType === t.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {t.label}
                {countInTab > 0 && t.id !== testType && (
                  <span className="ml-1.5 text-xs font-bold text-sand">未存 {countInTab}</span>
                )}
              </button>
            );
          })}
        </div>

        {settingsUnconfirmed && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
            <span className="font-bold text-sand">
              這份草稿是之前填的，沒有記到日期和計時方式。請先看下面對不對，按「看過了」才能儲存。
            </span>
            <button
              type="button"
              onClick={confirmSettings}
              className="h-11 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink"
            >
              看過了
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3 text-sm">
          <label className="flex items-center gap-2 font-bold text-ink">
            日期
            <input
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-3 text-sm text-ink"
            />
          </label>

          {testType === 'fly30m' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="shrink-0 font-bold text-ink">怎麼計時</span>
              <div className="wk-seg flex rounded-full p-1">
                {[
                  { id: 'FAT', label: '電動計時' },
                  { id: 'VIDEO_240', label: '手機慢動作' },
                  { id: 'HAND_RAW', label: '碼錶' },
                ].map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setTimingSource(src.id)}
                    className={`min-h-10 rounded-full px-3.5 text-sm font-bold ${
                      timingSource === src.id
                        ? src.id === 'HAND_RAW'
                          ? 'wk-seg-on text-sand'
                          : 'wk-seg-on text-ink'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {testType === 'cmj3avg' && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 font-bold text-ink">
                拍攝
                <select
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="h-11 rounded-xs border border-line bg-surface px-2.5 text-sm text-ink"
                >
                  <option value={240}>每秒 240 張</option>
                  <option value={120}>每秒 120 張（不能用）</option>
                  <option value={60}>每秒 60 張（不能用）</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 font-bold text-ink">
                地面
                <select
                  value={surface}
                  onChange={(e) => setSurface(e.target.value)}
                  className="h-11 rounded-xs border border-line bg-surface px-2.5 text-sm text-ink"
                >
                  <option value="hard">硬地</option>
                  <option value="sand">沙地或軟墊（不能用）</option>
                </select>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* 試算表貼上區 */}
      {pasteOpen && (
        <div className="field-sheet space-y-2.5 bg-surface p-4 text-sm">
          <div className="font-bold text-ink">
            從試算表複製兩欄貼上：姓名、數字。有座號也可以一起貼
          </div>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`80101\t選手甲\t3.48\n80102\t選手乙\t3.62`}
            className="w-full rounded-xs border border-line bg-paper p-3 font-mono text-sm text-ink outline-none focus:border-track"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="h-11 rounded-xs border border-line bg-surface px-4 font-bold text-muted hover:text-ink"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleApplyPaste}
              className="h-11 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark"
            >
              填進下面的表
            </button>
          </div>
        </div>
      )}

      {/* 名單輸入與右側個人歷史成長曲線 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="field-sheet overflow-hidden lg:col-span-2">
          <div data-guide="find" className="flex flex-wrap items-center gap-2 border-b border-line bg-paper p-3 text-sm">
            <div className="relative min-w-[150px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="找選手"
                placeholder="姓名或座號"
                className="h-11 w-full rounded-xs border border-line bg-surface pl-9 pr-3 text-ink outline-none focus:border-track"
              />
            </div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink"
            >
              <option value="all">全部組別</option>
              {trainingGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="h-11 rounded-xs border border-line bg-surface px-3 font-bold text-ink"
            >
              <option value="all">全部年級</option>
              {availableGrades.map((gr) => (
                <option key={gr} value={gr}>{gr}</option>
              ))}
            </select>
          </div>

          <div data-guide="entry" className="overflow-x-auto">
            <table className="w-full text-left text-base">
              <thead className="border-b border-line bg-paper text-sm text-muted">
                <tr>
                  <th className="px-3.5 py-2.5">選手</th>
                  <th className="hidden px-3.5 py-2.5 sm:table-cell">組別</th>
                  <th className="px-3.5 py-2.5">{activeMeta.label}（{activeMeta.unit}）</th>
                  <th className="px-3.5 py-2.5">換算</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAthletes.map((ath) => {
                  const val = draftValues[ath.id] || '';
                  const check = val.trim() ? evaluateSingleInput(ath, val) : null;
                  const isInvalid = Boolean(check && !check.ok);
                  return (
                    <tr
                      key={ath.id}
                      onClick={() => setChartAthleteId(ath.id)}
                      className={`spec-table-row cursor-pointer ${
                        isInvalid
                          ? 'bg-alert-tint/60'
                          : chartAthleteId === ath.id
                            ? 'bg-track-tint'
                            : ''
                      }`}
                    >
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-ink">
                        {ath.classSeat && (
                          <span className="mr-1.5 font-mono text-xs text-muted">
                            {ath.classSeat}
                          </span>
                        )}
                        {ath.name}
                        <span className="ml-1.5 text-xs font-normal text-muted">{ath.grade}</span>
                      </td>
                      <td className="hidden whitespace-nowrap px-3.5 py-2.5 text-sm text-muted sm:table-cell">
                        {groupMap.get(ath.groupId || 'distance') || '中長跑'}
                      </td>
                      <td className="px-3.5 py-2">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setDraftValues((prev) => ({ ...prev, [ath.id]: nextVal }));
                            if (failedMap[ath.id]) {
                              setFailedByType((prev) => {
                                const cur = { ...(prev[testType] || {}) };
                                delete cur[ath.id];
                                return { ...prev, [testType]: cur };
                              });
                            }
                          }}
                          aria-label={`${ath.name} ${activeMeta.label}`}
                          aria-invalid={isInvalid || undefined}
                          data-test-input
                          data-test-invalid={isInvalid ? 'true' : undefined}
                          enterKeyHint="next"
                          onKeyDown={focusNextInput}
                          placeholder={activeMeta.placeholder}
                          className={`h-11 w-36 rounded-xs border px-3 font-mono text-base font-bold text-ink num-precision outline-none ${
                            isInvalid
                              ? 'border-2 border-track bg-track-tint/40 focus:border-track'
                              : 'border-line bg-surface focus:border-track'
                          }`}
                        />
                      </td>
                      <td className="px-3.5 py-2.5 text-sm">
                        {!check ? (
                          <span className="text-muted">—</span>
                        ) : check.ok ? (
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-turf">
                            <Check className="h-4 w-4 shrink-0" />
                            {check.displaySummary}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-alert">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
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
          <div data-guide="history" className="field-sheet space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-bold text-ink">歷次成績</span>
              <select
                value={chartAthlete?.id || ''}
                onChange={(e) => setChartAthleteId(e.target.value)}
                className="h-11 max-w-[180px] rounded-xs border border-line bg-surface px-2.5 text-sm font-bold text-ink"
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
            <button
              type="button"
              disabled={saving}
              onClick={handleBatchSave}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-track px-6 font-bold text-white disabled:opacity-50"
            >
              {saving ? '儲存中…' : '儲存'}
            </button>
          </div>
        </div>
      )}

      {specialtyOpen && (
        <SpecialtyAssessmentDrawer
          open={specialtyOpen}
          athletes={athletes}
          initialAthleteId={chartAthlete?.id || athletes[0]?.id || ''}
          onClose={() => setSpecialtyOpen(false)}
          onSaveAthletePatch={handleInlineUpdateAthlete}
          showToast={showToast}
        />
      )}
    </div>
  );
}
