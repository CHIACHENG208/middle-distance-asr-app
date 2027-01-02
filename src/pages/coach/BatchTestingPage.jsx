import { useMemo, useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import { parseBatchPasteText, saveAssessmentLogsCloud } from '../../services/assessmentService';
import { prepareBatchSave } from '../../features/testing/batchSave';
import { isRealDate } from '../../features/testing/batchTestingModel';
import { TEST_TYPES } from '../../features/testing/testTypes';
import useTestingDrafts from '../../features/testing/useTestingDrafts';
import { InTopBar, useTopBarSlot } from '../../layouts/coach/topbar/TopBarSlot';
import AssessmentHistoryChart from '../../components/testing/AssessmentHistoryChart';
import PastePanel from '../../components/testing/PastePanel';
import SpecialtyAssessmentDrawer from '../../components/testing/SpecialtyAssessmentDrawer';
import TestDayPlanner from '../../components/testing/TestDayPlanner';
import TestEntryTable from '../../components/testing/TestEntryTable';
import TestSettingsCard from '../../components/testing/TestSettingsCard';
import TestSummary from '../../components/testing/TestSummary';
import { cannotUpload } from '../../services/saveErrors';

const EMPTY = {};
const KEEP_DRAFT = '還沒上傳。現在連不上雲端，填的數字留在這裡，連上網路再按一次儲存';

export default function BatchTestingPage() {
  const {
    athletes,
    trainingGroups,
    handleInlineUpdateAthlete,
    cloudStatus,
    pushUndo,
    showToast,
  } = useApp();
  const slot = useTopBarSlot();

  const entry = useTestingDrafts();
  const { testType, testDate, timingSource, fps, surface, settingsUnconfirmed, setDrafts, draftValues, setDraftValues, totalDraftCount } = entry;
  const setup = { testType, testDate, timingSource, fps, surface };

  const [filter, setFilter] = useState({ group: 'all', grade: 'all', search: '' });

  // 按過儲存後沒過關的名單，標紅框提醒修正
  const [failedByType, setFailedByType] = useState({});
  const failedMap = failedByType[testType] || EMPTY;

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [chartAthleteId, setChartAthleteId] = useState(athletes[0]?.id || '');
  const [specialtyOpen, setSpecialtyOpen] = useState(false);

  const activeMeta = TEST_TYPES.find((t) => t.id === testType) || TEST_TYPES[0];

  const availableGrades = useMemo(() => {
    const order = ['國一', '國二', '國三', '公開'];
    const found = new Set(athletes.map((a) => a.grade).filter(Boolean));
    return order.filter((g) => found.has(g)).concat([...found].filter((g) => !order.includes(g)));
  }, [athletes]);

  const filteredAthletes = useMemo(() => {
    const q = filter.search.trim().toLowerCase();
    return athletes
      .filter((a) => {
        if (filter.group !== 'all' && (a.groupId || 'distance') !== filter.group) return false;
        if (filter.grade !== 'all' && (a.grade || '') !== filter.grade) return false;
        if (!q) return true;
        return (
          String(a.name || '').toLowerCase().includes(q) ||
          String(a.classSeat || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.classSeat || a.name).localeCompare(String(b.classSeat || b.name)));
  }, [athletes, filter]);

  const filledEntries = useMemo(
    () => Object.entries(draftValues).filter(([, v]) => String(v || '').trim() !== ''),
    [draftValues]
  );
  const filledCount = filledEntries.length;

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

  const handleChangeValue = (athleteId, value) => {
    setDraftValues((prev) => ({ ...prev, [athleteId]: value }));
    if (failedMap[athleteId]) {
      setFailedByType((prev) => {
        const cur = { ...(prev[testType] || {}) };
        delete cur[athleteId];
        return { ...prev, [testType]: cur };
      });
    }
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

    if (cannotUpload(cloudStatus)) {
      showToast(KEEP_DRAFT, 'error');
      return;
    }

    setSaving(true);
    try {
      const { prevSnapshots, nextSnapshots, cloudLogs, remainingDraft, nextFailed } = prepareBatchSave(setup, filledEntries, athletes);
      const blockedCount = Object.keys(remainingDraft).length;
      setFailedByType((prev) => ({ ...prev, [testType]: nextFailed }));

      if (blockedCount > 0) {
        // 若被擋下的選手不在目前篩選範圍內，自動重設篩選避免看不到紅框
        const visibleSet = new Set(filteredAthletes.map((a) => a.id));
        if (Object.keys(remainingDraft).some((id) => !visibleSet.has(id))) {
          setFilter({ group: 'all', grade: 'all', search: '' });
        }
      }

      if (nextSnapshots.length > 0) {
        // 先存到雲端才改畫面、清格子：沒存到時填的數字都還在，不會以為登錄好了
        try {
          await saveAssessmentLogsCloud(cloudLogs);
        } catch (err) {
          console.warn('[cloud-write] 測驗紀錄寫入失敗', err?.message || err);
          showToast(KEEP_DRAFT, 'error');
          return;
        }
        for (const upd of nextSnapshots) {
          await handleInlineUpdateAthlete(upd);
        }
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
        <InTopBar><span data-guide="tools" className="flex items-center gap-1.5">{tools}</span></InTopBar>
      ) : (
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[1.625rem] font-black leading-tight text-ink">測驗登錄</h1>
          <div data-guide="tools" className="flex flex-wrap gap-2">{tools}</div>
        </header>
      )}
      {slot && <h1 className="sr-only">測驗登錄</h1>}

      <TestSummary
        meta={activeMeta}
        filledCount={filledCount}
        totalDraftCount={totalDraftCount}
        failedRows={failedRowsList}
        saving={saving}
        onClear={handleClearCurrentDraft}
        onSave={handleBatchSave}
      />

      <TestDayPlanner />

      <TestSettingsCard entry={entry} />

      {pasteOpen && <PastePanel text={pasteText} onText={setPasteText} onCancel={() => setPasteOpen(false)} onApply={handleApplyPaste} />}

      {/* 名單輸入與右側個人歷史成長曲線 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TestEntryTable
          athletes={filteredAthletes}
          trainingGroups={trainingGroups}
          grades={availableGrades}
          filter={filter}
          onFilter={(patch) => setFilter((prev) => ({ ...prev, ...patch }))}
          meta={activeMeta}
          setup={setup}
          draftValues={draftValues}
          onChange={handleChangeValue}
          pickedId={chartAthleteId}
          onPick={setChartAthleteId}
        />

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
