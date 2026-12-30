import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { PROFILE_LABELS, PHASES } from '../engine/core/periodization/periodRules';
import { normalizeWeeklyPlan } from '../data/defaultWeeklyPlan';
import { buildPersonalPlan, buildSheetPayloadFromTemplate, createWeeklySheet, detectAssignmentConflicts, findPreviousWeekSheetForAthletes, getAssignmentsForWeek, getWeekStartMonday } from '../utils/weeklySheetsEngine';
import { eventProfileOf } from '../engine/core/eventIndicators';
import { resolvePlanWorkout } from '../features/workouts/planBlocks';
import useRaceMeets from '../features/periodization/useRaceMeets';
import { usePeriodPlanner } from '../features/periodization/usePeriodPlanner';
import { planIsEmpty, usePlanDraft } from '../features/weekly-board/usePlanDraft';
import AthletePanel from '../features/weekly-board/AthletePanel';
import BottomSheet from '../features/weekly-board/BottomSheet';
import PickPeopleMenu from '../features/weekly-board/PickPeopleMenu';
import PeriodPanel from '../features/weekly-board/PeriodPanel';
import SuggestPanel from '../features/weekly-board/SuggestPanel';
import WeekBoard from '../features/weekly-board/WeekBoard';
import { sheetLabels, whoLabel } from '../features/weekly-board/sheetLabel';
import WeekHeader from '../features/weekly-board/WeekHeader';
import WeekProgress from '../features/weekly-board/WeekProgress';
import WeeklyAudiencePreview from './weekly/WeeklyAudiencePreview';
import ModalPortal from './common/ModalPortal';
import { confirmAction } from './common/ConfirmDialog';
import useMainRoom from '../hooks/useMainRoom';

const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

/** 排週課表。電腦：左邊固定選單、右邊一週總表；手機：底部工具列，點了從下方拉起 */
export default function WeeklyPlannerPage({
  weekStart: propWeekStart, onChangeWeekStart, trainingGroups = [], athletes = [], workouts = [], weeklySheets = [], weeklyAssignments = [], competitions = [],
  onSaveSheetAndAssignments, onDeleteSheet, onSplitAthlete, onOpenNewAthlete, onOpenEditAthlete, onOpenWorkoutDetail, onOpenCreateCustomWorkout, onGoAnalytics, onGoSettings,
  appConfig = null, onUpdateConfig, onSaveWorkout, showToast, focusAthleteId = '', focusOnly = false, focusSheetId = '', onFocusDone,
}) {
  const [localWeek, setLocalWeek] = useState(() => getWeekStartMonday());
  const weekStart = propWeekStart || localWeek;
  const setWeekStart = onChangeWeekStart || setLocalWeek;
  const draft = usePlanDraft({ weekStart, sheets: weeklySheets, assignments: weeklyAssignments });
  const { plan, setPlan, athleteIds, setAthleteIds, isNew, sheetId, weekSheets, dirty } = draft;

  const [tab, setTab] = useState(() => (draft.athleteIds.length ? 'suggest' : 'athletes')); // 電腦左側
  const [sheet, setSheet] = useState(null); // 手機底部面板
  const [view, setView] = useState('board');
  const roomH = useMainRoom(); // 電腦左側選單的高度，「發布」一定看得到
  const [conflictNames, setConflictNames] = useState(null);
  const [saving, setSaving] = useState(''); // 正在存什麼；存的時候整頁先鎖住，免得換到別週或改到一半被蓋掉
  const [focusId, setFocusId] = useState(''); // 從誰的「改課表」進來，選單先幫忙勾好
  const [soloIds, setSoloIds] = useState([]); // 正在只改這幾個人，發布時不用再問要不要移過來

  const picked = useMemo(() => athletes.filter((a) => athleteIds.includes(a.id)), [athletes, athleteIds]);
  const assignedTo = useMemo(() => getAssignmentsForWeek(weeklyAssignments, weekStart), [weeklyAssignments, weekStart]);
  const sheetTitles = useMemo(() => sheetLabels(weekSheets, weeklyAssignments, athletes, trainingGroups, weekStart), [weekSheets, weeklyAssignments, athletes, trainingGroups, weekStart]);
  const prevWeekSheet = useMemo(() => findPreviousWeekSheetForAthletes(weeklySheets, weeklyAssignments, weekStart, athleteIds), [weeklySheets, weeklyAssignments, weekStart, athleteIds]);
  const meets = useRaceMeets();
  const planner = usePeriodPlanner({
    weekStart, meets, plan, athletes: picked, workouts, sheets: weeklySheets, assignments: weeklyAssignments, competitions, appConfig,
    savedPhase: isNew ? null : weekSheets.find((s) => s.id === sheetId)?.targetPhase, onChangePlan: setPlan,
  });

  // 底部有工具列，全站的提示條要往上讓
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--page-bar', '3.75rem');
    return () => root.removeProperty('--page-bar');
  }, []);

  /** 只改幾個人：複製一份給他們改，按發布才算數。其他人的課表不動 */
  const editOnly = async (ids, source) => {
    const people = athletes.filter((a) => ids.includes(a.id));
    if (!people.length || !source) return;
    const who = people.length === 1 ? people[0].name : `這 ${people.length} 人`;
    const waiting = draft.newDraftIds();
    if (waiting && sameIds(waiting, ids)) {
      draft.openNew();
      showToast?.(`已打開${who}上次還沒發布的課表`);
    } else {
      const ok = !waiting || await confirmAction({
        title: '你有一份新課表還沒發布',
        detail: `要改${who}的，那份新課表會清掉。已經發布的課表不受影響。`,
        confirmLabel: `清掉，改${who}的`,
        cancelLabel: '先不要',
      });
      if (!ok) return;
      draft.openCopy(buildPersonalPlan(source, people), ids);
    }
    setSoloIds(ids);
    setView('board');
    setTab('suggest');
  };

  // 從選手側欄按「改課表」進來：打開他這週那一份，整組一起改；按「只改他」就複製一份。還沒有課表就幫他開新的
  useEffect(() => {
    if (!focusAthleteId) return;
    const now = getWeekStartMonday();
    if (weekStart !== now) {
      setWeekStart(now);
      return;
    }
    const own = weekSheets.find((s) => s.id === assignedTo.get(focusAthleteId));
    const name = athletes.find((a) => a.id === focusAthleteId)?.name || '這位選手';
    if (own) {
      const shared = [...assignedTo.values()].filter((id) => id === own.id).length;
      draft.openSheet(own);
      setFocusId(focusAthleteId);
      if (shared > 1 && focusOnly) editOnly([focusAthleteId], own);
    }
    else if (draft.draftOf(null)) showToast?.(`${name}這週還沒有課表。你有一份新課表還沒發布，先處理那份`);
    else {
      draft.resetNew([focusAthleteId]);
      setTab('period');
      showToast?.(`${name}這週還沒有課表，已幫他開一份新的`);
    }
    onFocusDone?.();
  }, [focusAthleteId, weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

  // 從首頁點某一份課表進來：打開那一份。只是切過去，沒發布的修改照樣留著
  useEffect(() => {
    if (!focusSheetId) return;
    const own = weekSheets.find((s) => s.id === focusSheetId);
    if (own) draft.openSheet(own);
    onFocusDone?.();
  }, [focusSheetId]); // eslint-disable-line react-hooks/exhaustive-deps

  const empty = planIsEmpty(plan);
  const phaseLabel = PHASES.find((p) => p.id === planner.phase).label;
  const urgent = planner.notes.filter((n) => n.level === 3).length;
  const show = (id) => {
    setTab(id);
    setSheet(id);
    setView('board');
  };

  const startNew = async () => {
    if (isNew && !empty) {
      const ok = await confirmAction({
        title: '目前的新課表還沒發布，要清掉重新開始嗎？',
        detail: '清空後這份尚未發布的草稿會重設為空白。',
        confirmLabel: '清空重排',
      });
      if (!ok) return;
    }
    const own = sheetId ? weeklyAssignments.filter((a) => a.sheetId === sheetId && a.weekStart === weekStart).map((a) => a.athleteId) : [];
    // 已經先勾好別的選手就沿用；還是原課表那批人就清空，免得把人從原課表搬走
    const keep = sameIds(own, athleteIds) ? [] : athleteIds;
    const hasDraft = !isNew && draft.draftOf(null);
    if (sheetId && keep.length) draft.releaseAthletes();
    if (hasDraft) draft.openNew(keep);
    else draft.resetNew(keep);
    setView('board');
    setTab(keep.length ? 'period' : 'athletes');
    showToast?.(hasDraft ? '已打開上次還沒發布的新課表' : keep.length ? `新課表已開好，給勾選的 ${keep.length} 人` : '新課表已開好，先勾選手');
  };
  const generate = () => {
    if (!picked.length) {
      show('athletes');
      showToast?.('先勾選手，才知道要照哪個項目排');
      return;
    }
    const { placed, lockedCount, empty: left } = planner.makeDraft();
    setSheet(null);
    setTab('suggest');
    setView('board');
    showToast?.(`已排好 ${placed} 堂${lockedCount ? `，保留你排的 ${lockedCount} 堂` : ''}${left ? `；${left} 個時段留空，量已足夠` : ''}`);
  };
  const applyTemplate = (id, label) => {
    // 範本套用可由頁首「復原」直接退回上一步，不跳確認窗
    setPlan({ ...buildSheetPayloadFromTemplate(id), title: plan.title });
    showToast?.(`已套用「${label}」（可按復原退回）`);
  };
  const copyPrevious = () => {
    // 內容沿用，階段與週次依這一週重新算
    const { periodization: _old, ...copied } = JSON.parse(JSON.stringify(normalizeWeeklyPlan(prevWeekSheet.payload)));
    setPlan({ ...copied, title: prevWeekSheet.title });
    showToast?.(`已複製上週《${prevWeekSheet.title}》`);
  };
  const saveContentAsWorkout = (blk) => {
    const groupIds = [...new Set(picked.map((a) => a.groupId || 'distance'))];
    onSaveWorkout?.({ ...resolvePlanWorkout(blk, null), id: `custom-${Date.now()}`, code: String(workouts.length + 1).padStart(2, '0'), phases: [plan.targetPhase || 'SPP'], groupIds, group_ids: groupIds });
  };

  const publish = async () => {
    setConflictNames(null);
    setSheet(null);
    setSaving('publish');
    const groupIds = [...new Set(picked.map((a) => a.groupId || 'distance'))];
    const title = plan.title?.trim() || `${PROFILE_LABELS[planner.profile]} ${phaseLabel}第 ${planner.weekInPhase} 週`;
    try {
      const saved = await onSaveSheetAndAssignments?.({
        sheet: createWeeklySheet({ id: sheetId || draft.newId, weekStart: draft.weekStart, title, groupId: groupIds.length === 1 ? groupIds[0] : null, targetPhase: plan.targetPhase || 'SPP', phaseNote: plan.phaseNote || '', payload: { ...plan, title } }),
        athleteIds,
      });
      if (saved) draft.markSaved(saved, athleteIds);
    } finally {
      setSaving('');
    }
  };
  const tryPublish = () => {
    if (!picked.length) {
      show('athletes');
      showToast?.('請至少勾 1 位選手', 'error');
      return;
    }
    const moved = detectAssignmentConflicts(weeklyAssignments, weekSheets, weekStart, sheetId, athleteIds);
    const solo = picked.every((a) => soloIds.includes(a.id));
    if (moved.length && !solo) setConflictNames(moved.map((c) => ({ ...c, name: athletes.find((a) => a.id === c.athleteId)?.name || '選手' })));
    else publish();
  };
  const splitAthlete = async (athleteId) => {
    if (dirty) {
      const ok = await confirmAction({
        title: '這份還有沒發布的修改，要先用已發布版本拆出單獨排嗎？',
        detail: '單獨排會複製目前已發布的課表內容給這位選手。',
        confirmLabel: '繼續單獨排',
        danger: false,
      });
      if (!ok) return;
    }
    setSheet(null);
    setSaving('split');
    try {
      const created = await onSplitAthlete?.(sheetId, athleteId);
      if (created) draft.markSaved(created, [athleteId]);
    } finally {
      setSaving('');
    }
  };
  const deleteSheet = async () => {
    const current = weekSheets.find((s) => s.id === sheetId);
    if (!current) return;
    // 刪除週課表會進垃圾桶並顯示底部復原列（連同選手指派一併還原），不跳確認窗
    setSaving('delete');
    const removed = await Promise.resolve(onDeleteSheet?.(sheetId)).finally(() => setSaving(''));
    if (removed === false) return; // 沒刪成功，留在這一份
    const next = weekSheets.find((s) => s.id !== sheetId);
    if (next) draft.openSheet(next);
    else draft.resetNew();
  };

  /** 從進度圖點一組：勾那組還沒排的人；正在看已發布的課表就另開一份，不動到原本的人 */
  const pickUnassigned = (ids) => {
    if (!isNew) {
      if (draft.draftOf(null)) draft.openNew(ids);
      else draft.resetNew(ids);
    } else setAthleteIds(ids);
    setView('board');
    setTab('period');
    showToast?.(`已勾選還沒排的 ${ids.length} 人`);
  };
  const onKeepProfile = () => {
    const keep = picked.filter((a) => eventProfileOf(a.mainEvent)?.id === planner.profile).map((a) => a.id);
    setAthleteIds(keep);
    showToast?.(`這份只留 ${PROFILE_LABELS[planner.profile]} ${keep.length} 人`);
  };
  const panels = {
    athletes: { title: '選手', body: <AthletePanel groups={trainingGroups} athletes={athletes} selectedIds={athleteIds} onChange={setAthleteIds} assignedTo={assignedTo} sheetTitles={sheetTitles} activeSheetId={sheetId} onSplit={splitAthlete} onOpenNewAthlete={onOpenNewAthlete} /> },
    period: {
      title: '週期',
      body: (
        <PeriodPanel
          planner={planner} weekStart={weekStart} competitions={competitions} onSelectWeek={setWeekStart} onGoSettings={onGoSettings} onKeepProfile={onKeepProfile} showToast={showToast}
          onSaveSettings={(next) => onUpdateConfig?.({ period_settings: next }, { silent: true })}
          onAddMeet={(meet) => onUpdateConfig?.({ competitions: [...competitions, { id: `meet-${Date.now()}`, location: '', priority: 'A', ...meet }].sort((a, b) => String(a.date).localeCompare(String(b.date))) })}
        />
      ),
    },
    suggest: { title: '建議', body: <SuggestPanel planner={planner} onOpenAthlete={onOpenEditAthlete} /> },
  };
  const autoLabel = planner.hasContent ? '重排，保留固定的' : '自動排一週';
  const autoButton = (cls) => <button type="button" onClick={generate} className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xs border border-line bg-surface px-3 font-bold text-ink ${cls}`}>{autoLabel}</button>;
  const publishLabel = saving === 'publish' ? '發布中' : !isNew && !dirty ? '已發布' : `發布給 ${picked.length} 人`;
  const publishOff = Boolean(saving) || empty || (!isNew && !dirty);
  const sharedBy = isNew ? [] : athletes.filter((a) => assignedTo.get(a.id) === sheetId);
  const onlyThese = isNew && picked.length > 0 && picked.every((a) => soloIds.includes(a.id) && assignedTo.has(a.id));
  const badge = { athletes: picked.length || null, suggest: urgent || null };

  return (
    <div className="space-y-3 text-xs" aria-busy={Boolean(saving)} {...(saving ? { inert: '' } : {})}>
      <div className="items-start gap-3 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
        {/* 電腦：固定在左邊 */}
        <aside aria-label="排課選單" className="no-print sticky top-0 hidden lg:block">
          <div className="glass-sheet flex flex-col overflow-hidden" style={{ height: roomH ? `${roomH}px` : 'calc(100dvh - 12rem)' }}>
            <div role="tablist" className="flex shrink-0 border-b border-line bg-paper">
              {Object.entries(panels).map(([id, p]) => (
                <button key={id} type="button" role="tab" data-guide={id} aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 flex-1 border-b-2 font-bold ${tab === id ? 'border-track bg-surface text-ink' : 'border-transparent text-muted'}`}>
                  {p.title}{badge[id] ? <span className={`ml-1 rounded-xs px-1 font-mono ${id === 'suggest' ? 'bg-track text-white' : 'bg-subtle text-ink'}`}>{badge[id]}</span> : null}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">{panels[tab].body}</div>
            <div className="grid shrink-0 gap-2 border-t border-line bg-paper p-3">
              <div data-guide="auto" className="grid">{autoButton('w-full')}</div>
              <button type="button" data-guide="publish" disabled={publishOff} onClick={tryPublish} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white hover:bg-track-dark disabled:opacity-40">{publishLabel}</button>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-3">
          <WeekHeader
            weekStart={weekStart} onChangeWeek={setWeekStart} draft={draft} labels={sheetTitles} newLabel={isNew ? whoLabel(picked, trainingGroups) : ''} assignments={weeklyAssignments} prevWeekSheet={prevWeekSheet}
            onNew={startNew} onTemplate={applyTemplate} onCopyPrevious={copyPrevious} onDelete={deleteSheet} onDiscard={draft.discard}
          />
          {sharedBy.length > 1 && (
            <div className="no-print flex items-center justify-between gap-2 px-1 text-muted">
              <span>整組一起改，{sharedBy.length} 人都會變</span>
              <PickPeopleMenu key={sheetId} people={sharedBy} preset={focusId} onPick={(ids) => editOnly(ids, weekSheets.find((s) => s.id === sheetId))} />
            </div>
          )}
          {onlyThese && <p className="no-print px-1 py-1 text-muted">只改<strong className="text-ink">{picked.length <= 3 ? picked.map((a) => a.name).join('、') : `這 ${picked.length} 人`}</strong>，其他人不變</p>}
          <WeekProgress
            planner={planner} plan={plan} picked={picked} published={!isNew && !dirty} groups={trainingGroups} athletes={athletes} assignedTo={assignedTo} assignments={weeklyAssignments} weekStart={weekStart}
            onWeek={setWeekStart} onPick={pickUnassigned}
            onStep={(id) => (id === 'publish' ? !publishOff && tryPublish() : id === 'board' ? setView('board') : show(id))}
          />
          <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div role="tablist" className="wk-seg hidden rounded-full p-1 lg:flex">
              {[['board', '一週課表'], ['people', '每個人的配速與重量']].map(([id, label]) => <button key={id} type="button" role="tab" data-guide={id === 'people' ? 'people' : undefined} aria-selected={view === id} onClick={() => setView(id)} className={`min-h-9 rounded-full px-4 font-bold ${view === id ? 'wk-seg-on text-ink' : 'text-muted'}`}>{label}</button>)}
            </div>
            <p className="text-muted">
              <button type="button" onClick={() => show('athletes')} className="min-h-9 font-bold text-ink underline decoration-line underline-offset-4">{picked.length ? `${picked.length} 人` : '還沒選選手'}</button>
              {' · '}
              <button type="button" onClick={() => show('period')} className="min-h-9 font-bold text-ink underline decoration-line underline-offset-4">{PROFILE_LABELS[planner.profile]} {phaseLabel}第 {planner.weekInPhase} 週</button>
              {planner.hasContent && <> · 高強度課 {planner.review.key}/{planner.env.keyCap}</>}
            </p>
          </div>

          {view === 'people' ? (
            <WeeklyAudiencePreview draftPlan={plan} selectedAthletes={picked} workouts={workouts} onOpenWorkoutDetail={onOpenWorkoutDetail} onOpenEditAthlete={onOpenEditAthlete} onGoAnalytics={onGoAnalytics} showToast={showToast} />
          ) : (
            <>
              {empty && (
                <div className="field-sheet space-y-3 p-4">
                  <h2 className="text-sm font-bold text-ink">{picked.length ? `給 ${picked.length} 人的新課表，怎麼開始？` : '先選這份課表給誰'}</h2>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {picked.length
                      ? <button type="button" onClick={generate} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white">自動排一週</button>
                      : <button type="button" onClick={() => show('athletes')} className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xs bg-track px-3 text-sm font-bold text-white">選選手</button>}
                    {prevWeekSheet && <button type="button" onClick={copyPrevious} className="min-h-12 rounded-xs border border-line bg-surface px-3 font-bold text-ink">複製上週《{prevWeekSheet.title}》</button>}
                  </div>
                  <p className="leading-relaxed text-muted">也可以直接點下面任何一個時段，一堂一堂排。範本在上面的「⋯」。</p>
                </div>
              )}
              <WeekBoard key={`${weekStart}-${sheetId || 'new'}`} planner={planner} plan={plan} weekStart={weekStart} athletes={picked} workouts={workouts} onChangePlan={setPlan} onOpenCreateCustomWorkout={onOpenCreateCustomWorkout} onSaveWorkout={saveContentAsWorkout} showToast={showToast} weeklySheets={weeklySheets} trainingGroups={trainingGroups} />
            </>
          )}
        </div>
      </div>

      {/* 手機：這一頁不放教練主要分頁，底部只留排課工具列（BottomTabBar 的 HIDDEN_ON）。要去別頁按左上角選單 */}
      <nav data-guide-bar="bottom" aria-label="排課工具列" className="liquid-glass no-print fixed inset-x-3 bottom-bar z-40 rounded-full p-1 lg:hidden">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_5.5rem] gap-0.5">
          {[['athletes', '選手'], ['period', '週期'], ['suggest', '建議'], ['people', '配速']].map(([id, label]) => {
            const on = id === 'people' ? view === 'people' : false;
            return (
              <button key={id} type="button" data-guide={id} aria-pressed={on} onClick={() => (id === 'people' ? setView((v) => (v === 'people' ? 'board' : 'people')) : show(id))} className={`relative flex min-h-12 items-center justify-center gap-1 rounded-full text-sm font-bold ${on ? 'bg-ink text-white' : 'text-ink'}`}>
                {on ? '回課表' : label}
                {badge[id] ? <span className={`rounded-xs px-1 font-mono text-[0.625rem] leading-4 ${id === 'suggest' ? 'bg-track text-white' : 'bg-subtle text-ink'}`}>{badge[id]}</span> : null}
              </button>
            );
          })}
          <button type="button" data-guide="publish" disabled={publishOff} onClick={tryPublish} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full text-sm font-bold ${publishOff ? 'bg-subtle text-muted' : 'bg-track text-white'}`}>{saving === 'publish' ? '發布中' : !isNew && !dirty ? '已發布' : '發布'}</button>
        </div>
      </nav>
      {sheet && (
        <BottomSheet
          title={panels[sheet].title} onClose={() => setSheet(null)}
          footer={sheet === 'athletes'
            ? <button type="button" onClick={() => setSheet(null)} className="min-h-11 w-full rounded-xs bg-ink font-bold text-white">{picked.length ? `選好了，${picked.length} 人` : '關閉'}</button>
            : autoButton('w-full')}
        >
          {panels[sheet].body}
        </BottomSheet>
      )}

      {conflictNames && (
        <ModalPortal>
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/65 p-4" role="dialog" aria-modal="true" aria-label="選手已有其他課表">
            <div className="field-sheet flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-surface pl-4 pr-1 text-sm font-bold text-ink">
                <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-track" />{conflictNames.length} 人這週已經有課表</span>
                <button type="button" aria-label="關閉" onClick={() => setConflictNames(null)} className="flex h-12 w-12 items-center justify-center"><X className="h-4 w-4" /></button>
              </div>
              <div className="space-y-3 overflow-y-auto p-4 leading-relaxed text-ink">
                <p>一個人一週只會用一份。發布後，下面的人會從原本的課表移到這份：</p>
                <ul className="space-y-1 rounded-xs border border-sand/40 bg-sand-tint p-3 font-bold text-sand">{conflictNames.map((c) => <li key={c.athleteId}>{c.name}（{sheetTitles.get(c.currentSheetId) || c.currentSheetTitle}）</li>)}</ul>
              </div>
              <div className="flex gap-2 border-t border-line bg-paper p-3">
                <button type="button" onClick={() => { setAthleteIds(athleteIds.filter((id) => !conflictNames.some((c) => c.athleteId === id))); setConflictNames(null); }} className="min-h-11 flex-1 rounded-xs border border-line bg-surface px-2 font-bold text-ink">不動他們，取消勾選</button>
                <button type="button" onClick={publish} className="min-h-11 flex-1 rounded-xs bg-track px-2 font-bold text-white">移過來並發布</button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
