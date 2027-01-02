import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, Eye, ListPlus, Plus, Settings2, Trash2, X } from 'lucide-react';
import { DEFAULT_TRAINING_GROUPS, getWorkoutGroupIds } from '../data/defaultGroups';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import { BUILTIN_BLOCK_PRESETS, LOADED_BLOCK_PRESETS } from '../features/workouts/presets/actionPresets';
import {
  ADD_CHOICES,
  BLOCK_TYPES,
  FATIGUE_RULE_OPTIONS,
  createEmptyBlock,
} from '../domain/workouts/workoutModel';
import {
  compileV2WorkoutPayload,
  normalizeWorkoutToV2,
} from '../domain/workouts/workoutAdapter';
import RunBlockEditor from '../features/workouts/editors/RunBlockEditor';
import StrengthBlockEditor from '../features/workouts/editors/StrengthBlockEditor';
import CircuitBlockEditor from '../features/workouts/editors/CircuitBlockEditor';
import PlyoBlockEditor from '../features/workouts/editors/PlyoBlockEditor';
import TechBlockEditor from '../features/workouts/editors/TechBlockEditor';
import MovesBlockEditor from '../features/workouts/editors/MovesBlockEditor';
import SuppBlockEditor from '../features/workouts/editors/SuppBlockEditor';
import { WORKOUT_ROLES, isLightWorkout, lightPlanOf, rolesOf } from '../domain/workouts/roles';
import SessionPlanFields from '../features/session-plan/SessionPlanFields';
import { initialManual, resolveAutoPlan, withAutoRest } from '../domain/workouts/autoPlan';
import ExercisePicker from '../features/periodization/ExercisePicker';
import { addExercises } from '../data/exerciseLibrary';
import { autoNameOf, blockLine } from '../features/workouts/blockSummary';
import { summarizeWorkoutPlan } from '../domain/workouts/workoutModel';
import BottomSheet from '../features/weekly-board/BottomSheet';
import { confirmAction } from './common/ConfirmDialog';
import WorkoutLivePreviewPanel from '../features/workouts/editors/WorkoutLivePreviewPanel';
import GuideButton from '../features/guide/PageGuide';
import { editorGuide } from '../features/guide/guideFor';
import QuickEntryBar from '../features/workouts/editors/QuickEntryBar';

export default function WorkoutEditorModal({
  workout,
  workouts = [],
  athletes = [],
  currentAthlete = null,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  nextCode,
  title = '',
  saveLabel = '儲存課表',
  roles: startRoles = null,
  onSave,
  onClose,
}) {
  const isEdit = Boolean(workout?.id);
  const initialV2 = useMemo(() => (workout ? normalizeWorkoutToV2(workout) : null), [workout]);

  const [name, setName] = useState(initialV2?.name || '');
  // 教練改過的欄位存在 manual，其餘由課表內容自動判讀
  const [manual, setManual] = useState(() => initialManual(initialV2));
  const [phases, setPhases] = useState(initialV2?.phases || ['SPP']);
  const [groupIds, setGroupIds] = useState(() =>
    initialV2 ? getWorkoutGroupIds(initialV2) : ['distance']
  );
  const initialBlocks = useMemo(
    () => (initialV2?.blocks || []).map((b, i) => (b.id ? b : { ...b, id: `blk-old-${i}` })),
    [initialV2]
  );
  const [rawBlocks, setBlocks] = useState(initialBlocks);
  // 用在哪一段：教練選過就用教練的，沒選就照內容推
  const [pickedRoles, setPickedRoles] = useState(() => (initialV2?.roles?.length ? initialV2.roles : startRoles));
  const [standardText, setStandardText] = useState(initialV2?.structure?.standardText || '');
  // 內容改過、摘要沒改時，舊摘要已經不對，改用自動產生的
  const contentEdited = Boolean(initialV2) && rawBlocks !== initialBlocks;
  const summaryText = contentEdited && standardText === initialV2.structure?.standardText ? '' : standardText;
  const [rainBackupWorkoutId, setRainBackupWorkoutId] = useState(
    initialV2?.rainBackupWorkoutId || ''
  );
  const [benefits, setBenefits] = useState(initialV2?.benefits || '');
  const [cues, setCues] = useState(initialV2?.cues || '');
  const [mistakes, setMistakes] = useState(initialV2?.mistakes || '');
  const setManualField = (key, value) =>
    setManual((prev) => {
      const next = { ...prev };
      if (value === null) delete next[key];
      else next[key] = value;
      return next;
    });

  const context = useMemo(() => {
    const targets = athletes.filter((a) => groupIds.includes(a.groupId || 'distance'));
    return { groupIds, athletes: targets };
  }, [athletes, groupIds]);
  const blocks = useMemo(() => rawBlocks.map((b) => withAutoRest(b, context)), [rawBlocks, context]);
  const roles = pickedRoles?.length ? pickedRoles : rolesOf({ blocks, goal: manual.goal });
  const light = isLightWorkout(roles);
  const { insight, plan } = useMemo(() => {
    const auto = resolveAutoPlan(blocks, context, manual);
    if (!light) return auto;
    return { insight: auto.insight, plan: { ...lightPlanOf(roles), ...manual } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks, context, manual, light, roles.join()]);
  const { goal, fatigueRisk, expectedRpe, nextHardHours } = plan;

  const changeGroups = (id) => {
    const next = groupIds.includes(id) ? groupIds.filter((x) => x !== id) : [...groupIds, id];
    const resolved = next.length > 0 ? next : [id];
    setGroupIds(resolved);
  };
  const [pickerOpen, setPickerOpen] = useState(false);

  const autoName = autoNameOf(blocks);

  const draftWorkout = useMemo(
    () =>
      compileV2WorkoutPayload({
        ...(initialV2 || {}),
        id: workout?.id || 'draft',
        code: workout?.code || nextCode,
        name: name.trim() || autoName || '未命名課表',
        goal,
        phases,
        groupIds,
        fatigueRisk,
        blocks,
        ...(pickedRoles?.length || light ? { roles } : {}),
        expectedRpe,
        nextHardHours,
        typeLabel: insight?.label || '',
        manualPlan: manual,
        restPlanned: true,
        rainBackupWorkoutId,
        structure: { ...(initialV2?.structure || {}), standardText: summaryText },
        benefits: benefits.trim(),
        cues: cues.trim(),
        mistakes: mistakes.trim(),
        recoveryHours: {
          endurance: light ? '不影響下一堂' : nextHardHours ? `${nextHardHours} 小時` : initialV2?.recoveryHours?.endurance || '36–48 小時',
          speed: light ? '不影響下一堂' : nextHardHours ? `${nextHardHours} 小時` : initialV2?.recoveryHours?.speed || '48–60 小時',
        },
      }),
    [
      initialV2,
      workout,
      nextCode,
      name,
      autoName,
      goal,
      phases,
      groupIds,
      fatigueRisk,
      blocks,
      rainBackupWorkoutId,
      summaryText,
      benefits,
      cues,
      mistakes,
      expectedRpe,
      nextHardHours,
      insight,
      manual,
      pickedRoles,
      roles,
      light,
    ]
  );

  const summary = useMemo(() => summarizeWorkoutPlan(draftWorkout), [draftWorkout]);

  const [tab, setTab] = useState('add'); // 左側選單
  const [sheet, setSheet] = useState(null); // 手機底部面板
  const [openId, setOpenId] = useState(() => (rawBlocks.length === 1 ? rawBlocks[0].id : null));
  const openRef = useRef(null);
  useEffect(() => {
    if (openId) openRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [openId]);

  const patchBlock = (id, next) => setBlocks((prev) => prev.map((b) => (b.id === id ? next : b)));
  const addBlock = (block) => {
    setBlocks((prev) => [...prev, block]);
    setOpenId(block.id);
    setSheet(null);
  };
  const insertPreset = (preset) => addBlock({ ...JSON.parse(JSON.stringify(preset.block)), id: `blk-${Date.now().toString(36)}` });
  const moveBlock = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= rawBlocks.length) return;
    const next = [...rawBlocks];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBlocks(next);
  };
  const duplicateBlock = (idx) => {
    const copy = { ...JSON.parse(JSON.stringify(rawBlocks[idx])), id: `blk-${Date.now().toString(36)}`};
    const next = [...rawBlocks];
    next.splice(idx + 1, 0, copy);
    setBlocks(next);
    setOpenId(copy.id);
  };

  const first = useRef({ rawBlocks, name });
  const close = async () => {
    const changed = rawBlocks !== first.current.rawBlocks || name !== first.current.name;
    if (changed) {
      const ok = await confirmAction({
        title: '課表內容還沒儲存，要直接離開嗎？',
        detail: '離開後這次未儲存的修改會捨棄。',
        confirmLabel: '不存離開',
        cancelLabel: '繼續編輯',
      });
      if (!ok) return;
    }
    onClose();
  };
  const sending = useRef(false); // 存檔要等雲端，連按兩下不會變成兩份
  const submit = async () => {
    if (!blocks.length || sending.current) return;
    sending.current = true;
    await onSave({
      ...draftWorkout,
      id: workout?.id || `custom-${Date.now()}`,
      code: workout?.code || nextCode,
    });
    sending.current = false;
  };

  const field = 'mt-1 h-10 w-full rounded-xs border border-line bg-surface px-2 text-ink';
  const chip = (on) => `min-h-10 rounded-xs border px-3 font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'}`;
  const sprintOnly = groupIds.every((g) => g === 'sprint' || g === 'jumps');
  // 開熱身或收操時，活動動作排第一個
  const top = light ? ['moves', 'supp'] : groupIds.every((g) => g === 'jumps') ? ['highJump', 'longJump', 'tripleJump'] : []; // 只給跳部時，跳高、跳遠排最前面
  const rank = (t) => (top.includes(t.id) ? top.indexOf(t.id) : top.length);
  const blockTypes = [...ADD_CHOICES].sort((a, b) => rank(a) - rank(b));
  const typeLabel = (type) => BLOCK_TYPES.find((t) => t.id === type)?.label;

  const panels = {
    add: {
      title: '加內容', icon: ListPlus,
      body: (
        <div className="space-y-4">
          <div className="space-y-1.5">
            {blockTypes.map((bt) => (
              <button key={bt.id} type="button" onClick={() => addBlock(createEmptyBlock(bt.id, { sprint: sprintOnly }))} className="flex min-h-11 w-full items-center gap-2 rounded-xs border border-line bg-surface px-3 text-left font-bold text-ink hover:border-track">
                <Plus className="h-4 w-4 text-track" />{bt.label}
              </button>
            ))}
            <button type="button" onClick={() => { setSheet(null); setPickerOpen(true); }} className="link-btn flex min-h-12 w-full items-center gap-2 rounded-xs border border-track/40 bg-track-tint px-3 text-left font-bold text-track">
              <Plus className="h-4 w-4" /><span>從動作庫挑<span className="block font-normal text-muted">肌力、核心、彈力帶、跳躍、技術、熱身</span></span>
            </button>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-bold text-ink">負重與雪橇</h3>
            {LOADED_BLOCK_PRESETS.map((pr) => <button key={pr.id} type="button" onClick={() => insertPreset(pr)} className="min-h-10 w-full rounded-xs border border-line bg-surface px-3 text-left text-ink hover:border-track">{pr.label}</button>)}
            <p className="text-muted">扛沙袋走、農夫走路在動作庫的「負重移動」。</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-bold text-ink">常用內容</h3>
            {BUILTIN_BLOCK_PRESETS.map((pr) => <button key={pr.id} type="button" onClick={() => insertPreset(pr)} className="min-h-10 w-full rounded-xs border border-line bg-surface px-3 text-left text-ink hover:border-track">{pr.label}</button>)}
          </div>
        </div>
      ),
    },
    settings: {
      title: '設定', icon: Settings2,
      body: (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h3 className="font-bold text-ink">給哪一組</h3>
            <div className="pick-bar flex flex-wrap gap-1.5">{trainingGroups.map((g) => <button key={g.id} type="button" aria-pressed={groupIds.includes(g.id)} onClick={() => changeGroups(g.id)} className={chip(groupIds.includes(g.id))}>{g.short_name}</button>)}</div>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-bold text-ink">用在哪個階段</h3>
            <div className="pick-bar flex flex-wrap gap-1.5">
              {PHASE_OPTIONS.map((p) => (
                <button key={p.id} type="button" title={p.label} aria-pressed={phases.includes(p.id)} onClick={() => setPhases((prev) => (prev.includes(p.id) ? (prev.length > 1 ? prev.filter((x) => x !== p.id) : prev) : [...prev, p.id]))} className={chip(phases.includes(p.id))}>{{ GPP: '一般準備', SPP: '專項準備', COMP: '比賽期' }[p.id] || p.id}</button>
              ))}
            </div>
          </div>
          {!light && <SessionPlanFields insight={insight} plan={plan} manual={manual} onChange={setManualField} athletes={context.athletes} />}
          <label className="block font-bold text-muted">分類
            <select value={goal} onChange={(e) => setManualField('goal', e.target.value)} className={field}>{GOAL_OPTIONS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
          </label>
          <label className="block font-bold text-muted">負荷等級
            <select value={fatigueRisk} onChange={(e) => setManualField('fatigueRisk', e.target.value)} className={field}>
              <option value="recovery">恢復級</option>
              <option value="low">低負荷</option>
              <option value="moderate">中負荷</option>
              <option value="high_metabolic">高有氧負荷</option>
              <option value="high_lactate">高無氧酸化</option>
              <option value="high_cns">衝刺、跳躍、大重量</option>
              <option value="taper">賽前減量</option>
            </select>
          </label>
          <label className="block font-bold text-muted">下雨改練
            <select value={rainBackupWorkoutId} onChange={(e) => setRainBackupWorkoutId(e.target.value)} className={field}>
              <option value="">沒有指定</option>
              {workouts.filter((w) => w.id !== workout?.id).map((w) => <option key={w.id} value={w.id}>#{w.code} {w.name}</option>)}
            </select>
          </label>
          <div className="space-y-2">
            <h3 className="font-bold text-ink">給選手的說明 <span className="font-normal text-muted">可不填</span></h3>
            {[['練什麼', benefits, setBenefits], ['怎麼做', cues, setCues], ['容易犯的錯', mistakes, setMistakes]].map(([label, value, set]) => (
              <label key={label} className="block text-muted">{label}<textarea rows={2} value={value} onChange={(e) => set(e.target.value)} className="mt-1 w-full rounded-xs border border-line bg-surface p-2 text-ink" /></label>
            ))}
            <label className="block text-muted">課表摘要<input type="text" value={summaryText} onChange={(e) => setStandardText(e.target.value)} placeholder="不填會自動產生" className={field} /></label>
          </div>
        </div>
      ),
    },
    preview: { title: '預覽', icon: Eye, body: <WorkoutLivePreviewPanel draftWorkout={draftWorkout} athletes={athletes} defaultAthlete={currentAthlete} /> },
  };
  const saveButton = (cls) => <button type="button" disabled={!blocks.length} onClick={submit} className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xs bg-track px-4 font-bold text-white hover:bg-track-dark disabled:opacity-40 ${cls}`}><Check className="h-4 w-4" />{saveLabel}</button>;
  const total = <p className="num-precision text-muted">約 <strong className="text-ink">{summary.estMinutes}</strong> 分{summary.takeoffs > 0 && <> · 起跳 <strong className="text-ink">{summary.takeoffs}</strong> 次</>} · 負荷 <strong className="text-ink">{summary.plannedSrpeAu}</strong></p>;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-ink/60 text-xs lg:items-center lg:p-4" role="dialog" aria-modal="true" aria-label={title || '課表編輯'}>
      <div className="field-sheet flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden lg:h-[min(92dvh,60rem)]">
        <div className="safe-top flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface pl-4 pr-1 text-ink">
          <h2 className="truncate py-3 font-editorial-title text-base font-bold">{title || (isEdit ? `編輯課表：${workout.name}` : '新增課表')}</h2>
          <div className="flex shrink-0 items-center gap-1">
            <GuideButton resolve={editorGuide} className="border border-line text-ink hover:border-ink" />
            <button type="button" aria-label="關閉" onClick={close} className="icon-btn flex h-12 w-12 items-center justify-center text-muted hover:text-ink"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* 電腦：左側固定選單，內容各自捲動 */}
          <aside aria-label="編輯選單" className="hidden w-80 shrink-0 flex-col border-r border-line bg-surface lg:flex">
            <div role="tablist" data-guide="ed-tools" className="tab-bar flex shrink-0 border-b border-line bg-paper">
              {Object.entries(panels).map(([id, p]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 flex-1 border-b-2 font-bold ${tab === id ? 'border-track bg-surface text-ink' : 'border-transparent text-muted'}`}>{p.title}</button>)}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">{panels[tab].body}</div>
            <div data-guide="ed-save" className="shrink-0 space-y-2 border-t border-line bg-paper p-3">{total}{saveButton('w-full text-sm')}</div>
          </aside>

          <div className="min-w-0 flex-1 space-y-3 overflow-y-auto bg-paper p-3 sm:p-4">
            <QuickEntryBar
              athletes={athletes}
              onApply={(parsed) => {
                if (!name.trim() && parsed.suggestedName) setName(parsed.suggestedName);
                if (parsed.groupIds?.length && rawBlocks.length === 0) setGroupIds(parsed.groupIds);
                addBlock(parsed.block);
              }}
            />

            <label data-guide="ed-name" className="block max-w-md font-bold text-ink">名稱 <span className="font-normal text-muted">可不填，會用內容當名稱</span>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={autoName || '例如：速度間歇＋核心'} className="mt-1 h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink" />
            </label>

            <div data-guide="ed-role" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-bold text-ink">用在哪一段</span>
              {WORKOUT_ROLES.map((x) => {
                const on = roles.includes(x.id);
                return <button key={x.id} type="button" aria-pressed={on} onClick={() => setPickedRoles(on ? (roles.length > 1 ? roles.filter((y) => y !== x.id) : roles) : [...roles, x.id])} className={chip(on)}>{x.label}</button>;
              })}
              {light && <span className="w-full text-muted sm:w-auto">只算時間和跑的距離，不算硬課。</span>}
            </div>

            <ul data-guide="ed-list" className="field-sheet divide-y divide-line overflow-hidden">
              {blocks.map((b, idx) => {
                const open = openId === b.id;
                const set = (nb) => patchBlock(b.id, nb);
                return (
                  <li key={b.id || idx} ref={open ? openRef : null}>
                    <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : b.id)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-paper">
                      <span className="w-4 shrink-0 text-center font-mono font-bold text-muted">{idx + 1}</span>
                      <span className="min-w-0 flex-1"><strong className="text-sm text-ink">{b.title || typeLabel(b.type)}</strong><span className={`block leading-relaxed ${blockLine(b) === '還沒填動作' ? 'text-sand' : 'text-muted'} ${open ? '' : 'line-clamp-2'}`}>{blockLine(b)}</span></span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <div className="space-y-3 border-t border-line bg-paper p-3">
                        <div className="flex flex-wrap items-end gap-2">
                          <label className="text-muted">這一段的名稱<input type="text" value={b.title} onChange={(e) => set({ ...b, title: e.target.value })} className="mt-1 block h-10 w-48 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink" /></label>
                          <label className="text-muted">疲勞的時候<select value={b.fatigueRule || 'reduce'} onChange={(e) => set({ ...b, fatigueRule: e.target.value })} className="mt-1 block h-10 rounded-xs border border-line bg-surface px-2 text-ink">{FATIGUE_RULE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
                          <div className="ml-auto flex">
                            {[['上移', ArrowUp, () => moveBlock(idx, -1), idx === 0], ['下移', ArrowDown, () => moveBlock(idx, 1), idx === blocks.length - 1], ['複製', Copy, () => duplicateBlock(idx), false], ['刪除', Trash2, () => setBlocks((p) => p.filter((x) => x.id !== b.id)), false]].map(([label, Icon, run, off]) => (
                              <button key={label} type="button" aria-label={`${label}這一段`} title={label} disabled={off} onClick={run} className="flex h-10 w-10 items-center justify-center text-muted hover:text-track disabled:opacity-30"><Icon className="h-4 w-4" /></button>
                            ))}
                          </div>
                        </div>
                        {b.type === 'run' && <RunBlockEditor block={b} context={context} onChange={set} />}
                        {b.type === 'strength' && <StrengthBlockEditor block={b} onChange={set} />}
                        {b.type === 'circuit' && <CircuitBlockEditor block={b} onChange={set} />}
                        {b.type === 'plyo' && <PlyoBlockEditor block={b} onChange={set} />}
                        {b.type === 'tech' && <TechBlockEditor block={b} onChange={set} />}
                        {b.type === 'moves' && <MovesBlockEditor block={b} onChange={set} />}
                        {b.type === 'supp' && <SuppBlockEditor block={b} onChange={set} />}
                      </div>
                    )}
                  </li>
                );
              })}
              {!blocks.length && <li className="px-3 py-5 leading-relaxed text-muted">還沒有內容。選一種開始，可以把跑步、肌力、跳高、跳遠放在同一堂。</li>}
            </ul>
            {/* 左邊正開著「加內容」時，這一排是重複的，就不顯示 */}
            <div className={`flex flex-wrap items-center gap-1.5 ${tab === 'add' ? 'lg:hidden' : ''}`}>
              <span className="text-muted">{blocks.length ? '再加：' : '加入：'}</span>
              {blockTypes.map((bt) => <button key={bt.id} type="button" onClick={() => addBlock(createEmptyBlock(bt.id, { sprint: sprintOnly }))} className="min-h-10 rounded-xs border border-dashed border-line bg-surface px-2.5 font-bold text-ink hover:border-track">＋{bt.label.split('／')[0]}</button>)}
            </div>
          </div>
        </div>

        {/* 手機：底部工具列 */}
        <nav aria-label="編輯工具列" data-guide="ed-tools ed-save" className="grid shrink-0 grid-cols-[1fr_1fr_1fr_7.5rem] border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
          {Object.entries(panels).map(([id, { title: label, icon: Icon }]) => <button key={id} type="button" onClick={() => setSheet(id)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 font-bold text-ink"><Icon className="h-4 w-4" />{label}</button>)}
          <button type="button" disabled={!blocks.length} onClick={submit} className="flex min-h-14 flex-col items-center justify-center gap-0.5 bg-track font-bold text-white disabled:opacity-40"><Check className="h-4 w-4" />{saveLabel}</button>
        </nav>
      </div>
      {sheet && <BottomSheet title={panels[sheet].title} onClose={() => setSheet(null)} footer={sheet === 'preview' ? total : null}>{panels[sheet].body}</BottomSheet>}
      {pickerOpen && (
        <ExercisePicker
          onClose={() => setPickerOpen(false)}
          onAdd={(picks) => {
            const next = addExercises(rawBlocks, picks);
            setBlocks(next);
            setOpenId(next[next.length - 1]?.id || null);
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
