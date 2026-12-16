import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_TRAINING_GROUPS, getWorkoutGroupIds } from '../data/defaultGroups';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import { BUILTIN_BLOCK_PRESETS } from '../features/workouts/presets/actionPresets';
import {
  BLOCK_TYPES,
  FATIGUE_RULE_OPTIONS,
  createEmptyBlock,
} from '../features/workouts/workoutModel';
import {
  compileV2WorkoutPayload,
  normalizeWorkoutToV2,
} from '../features/workouts/workoutAdapter';
import RunBlockEditor from '../features/workouts/editors/RunBlockEditor';
import StrengthBlockEditor from '../features/workouts/editors/StrengthBlockEditor';
import CircuitBlockEditor from '../features/workouts/editors/CircuitBlockEditor';
import PlyoBlockEditor from '../features/workouts/editors/PlyoBlockEditor';
import TechBlockEditor from '../features/workouts/editors/TechBlockEditor';
import SessionPlanFields from '../features/session-plan/SessionPlanFields';
import { initialManual, resolveAutoPlan, withAutoRest } from '../features/workouts/autoPlan';
import ExercisePicker from '../features/periodization/ExercisePicker';
import { addExercises } from '../data/exerciseLibrary';
import WorkoutLivePreviewPanel from '../features/workouts/editors/WorkoutLivePreviewPanel';

export default function WorkoutEditorModal({
  workout,
  workouts = [],
  athletes = [],
  currentAthlete = null,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  nextCode,
  title = '',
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
  const [rawBlocks, setBlocks] = useState(() =>
    initialV2?.blocks?.length > 0 ? initialV2.blocks : [{ ...createEmptyBlock('run'), pristine: true }]
  );
  const [standardText, setStandardText] = useState(initialV2?.structure?.standardText || '');
  // 內容改過、摘要沒改時，舊摘要已經不對，改用自動產生的
  const contentEdited = Boolean(initialV2) && rawBlocks !== initialV2.blocks;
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
  const { insight, plan } = useMemo(() => resolveAutoPlan(blocks, context, manual), [blocks, context, manual]);
  const { goal, fatigueRisk, expectedRpe, nextHardHours } = plan;

  const changeGroups = (id) => {
    const next = groupIds.includes(id) ? groupIds.filter((x) => x !== id) : [...groupIds, id];
    const resolved = next.length > 0 ? next : [id];
    setGroupIds(resolved);
    // 還沒改過的預設區塊，換成該組常用的起始內容（短跑用 PB，不用 MAS）
    const sprint = resolved.every((g) => g === 'sprint' || g === 'jumps');
    setBlocks((prev) => prev.map((b) => (b.pristine ? { ...createEmptyBlock('run', { sprint }), id: b.id, pristine: true } : b)));
  };
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState('edit'); // edit | preview

  const draftWorkout = useMemo(
    () =>
      compileV2WorkoutPayload({
        ...(initialV2 || {}),
        id: workout?.id || 'draft',
        code: workout?.code || nextCode,
        name: name.trim() || '未命名課表',
        goal,
        phases,
        groupIds,
        fatigueRisk,
        blocks: blocks.map(({ pristine: _pristine, ...b }) => b),
        expectedRpe,
        nextHardHours,
        typeLabel: insight?.label || '',
        manualPlan: manual,
        restPlanned: true,
        rainBackupWorkoutId,
        structure: { ...(initialV2?.structure || {}), standardText: summaryText },
        benefits: benefits.trim() || '提升專項體能與目標控制能力。',
        cues: cues.trim() || '維持技術穩定與動作品質。',
        mistakes: mistakes.trim() || '避免過度疲勞下動作代償變形。',
        recoveryHours: {
          endurance: nextHardHours ? `${nextHardHours} 小時` : initialV2?.recoveryHours?.endurance || '36–48 小時',
          speed: nextHardHours ? `${nextHardHours} 小時` : initialV2?.recoveryHours?.speed || '48–60 小時',
        },
      }),
    [
      initialV2,
      workout,
      nextCode,
      name,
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
    ]
  );

  const insertPreset = (preset) => {
    const cloned = JSON.parse(JSON.stringify(preset.block));
    cloned.id = `blk-${Date.now().toString(36)}`;
    setBlocks((prev) => [...prev, cloned]);
  };

  const moveBlock = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= rawBlocks.length) return;
    const next = [...rawBlocks];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBlocks(next);
  };

  const duplicateBlock = (idx) => {
    const copy = JSON.parse(JSON.stringify(rawBlocks[idx]));
    copy.id = `blk-${Date.now().toString(36)}`;
    copy.title = `${copy.title} (副本)`;
    const next = [...rawBlocks];
    next.splice(idx + 1, 0, copy);
    setBlocks(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || blocks.length === 0) return;
    onSave({
      ...draftWorkout,
      id: workout?.id || `custom-${Date.now()}`,
      code: workout?.code || nextCode,
      name: name.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto field-sheet">
        <div className="track-lane-bar" />
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-ink text-white border-b border-white/15">
          <h2 className="font-editorial-title text-base sm:text-lg font-bold">
            {title || (isEdit ? `編輯積木課表：${workout.name}` : '新增積木式多區塊課表（跑步 × 重訓 × 核心 × 技術）')}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-xs text-white/70 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex lg:hidden border-b border-line bg-paper px-4 pt-2 gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMobileTab('edit')}
            className={`px-3 py-1.5 border-b-2 ${mobileTab === 'edit' ? 'border-track text-track' : 'border-transparent text-muted'}`}
          >
            積木編輯
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`px-3 py-1.5 border-b-2 ${mobileTab === 'preview' ? 'border-track text-track' : 'border-transparent text-muted'}`}
          >
            即時換算預覽
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 bg-surface text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-7 space-y-4 ${mobileTab === 'preview' ? 'hidden lg:block' : ''}`}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-ink mb-1">課表名稱 *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例：速度間歇 ＋ 爆發重訓 ＋ 核心循環"
                    className="w-full h-9 px-3 rounded-xs border border-line bg-paper font-bold text-ink"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink mb-1">訓練系統分類</label>
                  <select value={goal} onChange={(e) => setManualField('goal', e.target.value)} className="w-full h-9 px-2 rounded-xs border border-line bg-surface text-ink">
                    {GOAL_OPTIONS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {PHASE_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setPhases((prev) =>
                          prev.includes(p.id) ? (prev.length > 1 ? prev.filter((x) => x !== p.id) : prev) : [...prev, p.id]
                        )
                      }
                      className={`px-2 py-1 rounded-xs font-bold border ${phases.includes(p.id) ? 'bg-ink text-white border-ink' : 'bg-paper text-muted border-line'}`}
                    >
                      {p.id}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {trainingGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        changeGroups(g.id)
                      }
                      className={`px-2 py-1 rounded-xs font-bold border ${groupIds.includes(g.id) ? 'bg-track text-white border-track' : 'bg-paper text-ink border-line'}`}
                    >
                      {g.short_name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xs border border-line bg-paper p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-ink mr-1">+ 新增訓練區塊：</span>
                  {BLOCK_TYPES.map((bt) => (
                    <button
                      key={bt.id}
                      type="button"
                      onClick={() => setBlocks((prev) => [...prev, createEmptyBlock(bt.id, { sprint: groupIds.every((g) => g === 'sprint' || g === 'jumps') })])}
                      className="inline-flex h-7 items-center gap-1 rounded-xs border border-line bg-surface px-2.5 font-bold text-ink hover:border-track"
                    >
                      <Plus className="h-3 w-3 text-track" />{bt.label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setPickerOpen(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xs border border-track/40 bg-track-tint font-bold text-track">
                  <Plus className="h-4 w-4" />從動作庫挑單一動作（肌力、核心、跳躍、技術）
                </button>
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-line">
                  <span className="text-muted mr-1">插入常用積木：</span>
                  {BUILTIN_BLOCK_PRESETS.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => insertPreset(pr)}
                      className="h-6 rounded-xs border border-track/35 bg-track-tint px-2 text-[0.6875rem] font-bold text-track hover:bg-track hover:text-white"
                    >
                      + {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {blocks.map((b, idx) => (
                  <div key={b.id || idx} className="rounded-xs border border-line border-l-4 border-l-ink bg-paper p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                      <div className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                        <span className="rounded-xs bg-ink px-1.5 py-0.5 font-mono text-[0.625rem] font-bold text-white">
                          #{idx + 1} {BLOCK_TYPES.find((t) => t.id === b.type)?.label}
                        </span>
                        <input
                          type="text"
                          value={b.title}
                          onChange={(e) =>
                            setBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                          }
                          className="h-7 flex-1 rounded-xs border border-line bg-surface px-2 font-bold text-ink"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <select
                          value={b.fatigueRule || 'reduce'}
                          onChange={(e) =>
                            setBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, fatigueRule: e.target.value } : x)))
                          }
                          className="h-7 rounded-xs border border-line bg-surface px-1.5 text-[0.6875rem] text-ink"
                        >
                          {FATIGUE_RULE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                        </select>
                        <button type="button" onClick={() => moveBlock(idx, -1)} className="p-1 text-muted hover:text-ink" title="上移"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => moveBlock(idx, 1)} className="p-1 text-muted hover:text-ink" title="下移"><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => duplicateBlock(idx)} className="p-1 text-muted hover:text-ink" title="複製區塊"><Copy className="h-3.5 w-3.5" /></button>
                        {blocks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setBlocks((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-muted hover:text-track"
                            title="刪除區塊"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {b.type === 'run' && <RunBlockEditor block={b} context={context} onChange={(nb) => setBlocks((p) => p.map((x, i) => (i === idx ? nb : x)))} />}
                    {b.type === 'strength' && <StrengthBlockEditor block={b} onChange={(nb) => setBlocks((p) => p.map((x, i) => (i === idx ? nb : x)))} />}
                    {b.type === 'circuit' && <CircuitBlockEditor block={b} onChange={(nb) => setBlocks((p) => p.map((x, i) => (i === idx ? nb : x)))} />}
                    {b.type === 'plyo' && <PlyoBlockEditor block={b} onChange={(nb) => setBlocks((p) => p.map((x, i) => (i === idx ? nb : x)))} />}
                    {b.type === 'tech' && <TechBlockEditor block={b} onChange={(nb) => setBlocks((p) => p.map((x, i) => (i === idx ? nb : x)))} />}
                  </div>
                ))}
              </div>

              <SessionPlanFields insight={insight} plan={plan} manual={manual} onChange={setManualField} athletes={context.athletes} />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="block font-bold text-muted mb-1">負荷等級</label>
                  <select value={fatigueRisk} onChange={(e) => setManualField('fatigueRisk', e.target.value)} className="w-full h-8 px-2 rounded-xs border border-line bg-paper text-ink">
                    <option value="recovery">恢復級</option>
                    <option value="low">低負荷</option>
                    <option value="moderate">中負荷</option>
                    <option value="high_metabolic">高有氧負荷</option>
                    <option value="high_lactate">高無氧酸化</option>
                    <option value="high_cns">高神經負荷 (CNS)</option>
                    <option value="taper">賽前減量</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-muted mb-1">雨天／室內備案課表</label>
                  <select
                    value={rainBackupWorkoutId}
                    onChange={(e) => setRainBackupWorkoutId(e.target.value)}
                    className="w-full h-8 px-2 rounded-xs border border-line bg-paper text-ink"
                  >
                    <option value="">（無指定雨備課表）</option>
                    {workouts.filter((w) => w.id !== workout?.id).map((w) => (
                      <option key={w.id} value={w.id}>#{w.code} {w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-muted mb-1">自訂結構摘要（留空自動生成）</label>
                  <input type="text" value={summaryText} onChange={(e) => setStandardText(e.target.value)} placeholder="自動依積木生成" className="w-full h-8 px-2.5 rounded-xs border border-line bg-paper text-ink" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" value={benefits} onChange={(e) => setBenefits(e.target.value)} placeholder="訓練效益" className="h-8 rounded-xs border border-line bg-paper px-2.5 text-ink" />
                <input type="text" value={cues} onChange={(e) => setCues(e.target.value)} placeholder="執行要點" className="h-8 rounded-xs border border-line bg-paper px-2.5 text-ink" />
                <input type="text" value={mistakes} onChange={(e) => setMistakes(e.target.value)} placeholder="注意事項" className="h-8 rounded-xs border border-line bg-paper px-2.5 text-ink" />
              </div>
            </div>

            <div className={`lg:col-span-5 ${mobileTab === 'edit' ? 'hidden lg:block' : ''}`}>
              <WorkoutLivePreviewPanel
                draftWorkout={draftWorkout}
                athletes={athletes}
                defaultAthlete={currentAthlete}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-line">
            <button type="button" onClick={onClose} className="px-4 h-10 rounded-xs font-bold text-muted hover:text-ink hover:bg-subtle">
              取消
            </button>
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xs bg-track text-white font-bold hover:bg-track-dark">
              <Check className="w-4 h-4" />
              儲存積木課表
            </button>
          </div>
        </form>
        {pickerOpen && (
          <ExercisePicker
            onClose={() => setPickerOpen(false)}
            onAdd={(picks) => {
              // 還沒動過的預設跑步區塊不算內容，直接換掉
              setBlocks((prev) => addExercises(prev.filter((b) => !b.pristine), picks));
              setPickerOpen(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
