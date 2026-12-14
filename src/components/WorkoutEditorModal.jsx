import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { DEFAULT_TRAINING_GROUPS, getWorkoutGroupIds } from '../data/defaultGroups';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';
import { NON_PACE_MODES } from '../engine/disciplines';
import WorkoutExerciseListEditor from './modals/WorkoutExerciseListEditor';

function normalizeInitialSegments(workout) {
  if (Array.isArray(workout?.segments) && workout.segments.length > 0) {
    return workout.segments.map((s) => ({
      ...s,
      label: s.label || '主課段',
      mode: s.mode || 'MAS',
      lowPct: Number.isFinite(Number(s.lowPct)) ? Number(s.lowPct) : 0.85,
      highPct: Number.isFinite(Number(s.highPct)) ? Number(s.highPct) : 0.9,
      unitType: s.unitType || 'dist',
      unitVal: Number(s.unitVal) || 0,
      exercises: Array.isArray(s.exercises) ? [...s.exercises] : [],
    }));
  }
  return [
    {
      label: '主課段',
      mode: 'MAS',
      lowPct: 0.9,
      highPct: 0.95,
      unitType: 'dist',
      unitVal: 400,
      exercises: [],
    },
  ];
}

export default function WorkoutEditorModal({
  workout,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  nextCode,
  onSave,
  onClose,
}) {
  const isEdit = Boolean(workout);
  const [name, setName] = useState(workout?.name || '');
  const [goal, setGoal] = useState(workout?.goal || 'vo2max');
  const [phases, setPhases] = useState(workout?.phases || ['SPP']);
  const [groupIds, setGroupIds] = useState(() => (workout ? getWorkoutGroupIds(workout) : ['distance']));
  const [fatigueRisk, setFatigueRisk] = useState(workout?.fatigueRisk || 'moderate');
  const [standardText, setStandardText] = useState(workout?.structure?.standardText || '6 × 400m');
  const [sets, setSets] = useState(workout?.structure?.sets || 1);
  const [reps, setReps] = useState(workout?.structure?.reps || 6);
  const [unitDesc, setUnitDesc] = useState(workout?.structure?.unitDesc || '400m');
  const [restText, setRestText] = useState(workout?.structure?.restText || '組間休 90 秒');

  const [segments, setSegments] = useState(() => normalizeInitialSegments(workout));
  const [activeSegIdx, setActiveSegIdx] = useState(0);

  const [benefits, setBenefits] = useState(workout?.benefits || '');
  const [cues, setCues] = useState(workout?.cues || '');
  const [mistakes, setMistakes] = useState(workout?.mistakes || '');
  const [recEndurance, setRecEndurance] = useState(workout?.recoveryHours?.endurance || '36–48 小時');
  const [recSpeed, setRecSpeed] = useState(workout?.recoveryHours?.speed || '48–60 小時');

  const curSeg = segments[activeSegIdx] || segments[0];
  const isNonPace = NON_PACE_MODES.includes(curSeg.mode);

  const updateCurSeg = (patch) => {
    setSegments((prev) => prev.map((s, idx) => (idx === activeSegIdx ? { ...s, ...patch } : s)));
  };

  const handleAddSegment = () => {
    const nextSeg = {
      label: `區塊 ${segments.length + 1}`,
      mode: curSeg.mode,
      lowPct: curSeg.lowPct,
      highPct: curSeg.highPct,
      unitType: isNonPace ? 'reps' : 'dist',
      unitVal: isNonPace ? 6 : 200,
      exercises: [],
    };
    setSegments((prev) => [...prev, nextSeg]);
    setActiveSegIdx(segments.length);
  };

  const togglePhase = (pid) => {
    setPhases((prev) =>
      prev.includes(pid) ? (prev.length > 1 ? prev.filter((p) => p !== pid) : prev) : [...prev, pid]
    );
  };

  const toggleGroupId = (gid) => {
    setGroupIds((prev) =>
      prev.includes(gid) ? (prev.length > 1 ? prev.filter((id) => id !== gid) : prev) : [...prev, gid]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanedSegments = segments.map((s) => ({
      ...s,
      lowPct: Number(s.lowPct) || 0.8,
      highPct: Number(s.highPct) || 0.85,
      unitVal: Number(s.unitVal) || 0,
      exercises: (s.exercises || []).map((t) => String(t || '').trim()).filter(Boolean),
    }));

    onSave({
      id: workout?.id || `custom-${Date.now()}`,
      code: workout?.code || nextCode,
      name: name.trim(),
      goal,
      phases,
      groupIds,
      isExtended: workout?.isExtended || false,
      fatigueRisk,
      lactateRef: workout?.lactateRef || '依自訂強度區間控制',
      structure: {
        ...(workout?.structure || {}),
        sets: Math.max(1, Number(sets) || 1),
        reps: Math.max(1, Number(reps) || 1),
        unitDesc: unitDesc.trim() || '主課趟',
        standardText: standardText.trim() || `${reps} × ${unitDesc}`,
        restText: restText.trim() || '依訓練目標設定休息',
      },
      segments: cleanedSegments,
      benefits: benefits.trim() || '提升專項體能與目標控制能力。',
      recoveryHours: {
        endurance: recEndurance.trim() || '36–48 小時',
        speed: recSpeed.trim() || '48 小時',
      },
      cues: cues.trim() || '維持技術穩定與動作品質。',
      mistakes: mistakes.trim() || '避免過度疲勞下動作代償變形。',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto field-sheet">
        <div className="track-lane-bar" />
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-ink text-white border-b border-white/15">
          <h2 className="font-editorial-title text-base sm:text-lg font-bold">
            {isEdit ? `編輯課表：${workout.name}` : '新增訓練課表（支援跑步配速／跳部重訓）'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-xs text-white/70 hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm bg-surface">
          <div>
            <label className="block text-xs font-bold text-ink mb-1">課表名稱 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：8×300m 專項節奏跑 或 J01 最大肌力爆發重訓"
              className="w-full h-10 px-3 rounded-xs border border-line bg-paper font-semibold text-ink outline-none focus:border-track focus:bg-surface"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">訓練系統分類</label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">負荷等級</label>
              <select
                value={fatigueRisk}
                onChange={(e) => setFatigueRisk(e.target.value)}
                className="w-full h-10 px-3 rounded-xs border border-line bg-surface text-ink outline-none focus:border-track"
              >
                <option value="recovery">恢復級</option>
                <option value="low">低負荷（閾值／活動度／基礎）</option>
                <option value="moderate">中負荷（一般間歇／循環）</option>
                <option value="high_metabolic">高有氧負荷（VO2max 長間歇）</option>
                <option value="high_lactate">高無氧酸化負荷（SEP / SEM）</option>
                <option value="high_cns">高神經負荷（最大速度／爆發重訓／增強式）</option>
                <option value="taper">賽前減量</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">適用週期</label>
              <div className="flex flex-wrap gap-1.5">
                {PHASE_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePhase(p.id)}
                    className={`px-2.5 py-1.5 rounded-xs text-xs font-bold border transition ${
                      phases.includes(p.id)
                        ? 'bg-ink text-white border-ink'
                        : 'bg-paper text-muted border-line'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">適用組別（可跨組共用）</label>
              <div className="flex flex-wrap gap-1.5">
                {trainingGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroupId(g.id)}
                    className={`px-2.5 py-1.5 rounded-xs text-xs font-bold border transition ${
                      groupIds.includes(g.id)
                        ? 'bg-track text-white border-track'
                        : 'bg-paper text-ink border-line'
                    }`}
                  >
                    {g.short_name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 課表區段分頁 ＋ 強度模式 ＋ 動作清單 */}
          <div className="p-4 rounded-xs bg-paper border border-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {segments.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSegIdx(idx)}
                    className={`px-2.5 py-1 rounded-xs text-xs font-bold border ${
                      idx === activeSegIdx
                        ? 'bg-ink text-white border-ink'
                        : 'bg-surface text-muted border-line'
                    }`}
                  >
                    {s.label || `區段 ${idx + 1}`}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddSegment}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xs border border-dashed border-line text-[11px] font-bold text-muted hover:bg-surface hover:text-ink"
                >
                  <Plus className="w-3 h-3" />
                  區段
                </button>
              </div>
              <input
                type="text"
                value={curSeg.label}
                onChange={(e) => updateCurSeg({ label: e.target.value })}
                placeholder="區段名稱"
                className="h-8 px-2.5 rounded-xs border border-line bg-surface text-xs font-bold text-ink w-40"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3 sm:col-span-1">
                <label className="block text-[11px] font-bold text-muted mb-1">強度模式</label>
                <select
                  value={curSeg.mode}
                  onChange={(e) => {
                    const nextMode = e.target.value;
                    updateCurSeg({
                      mode: nextMode,
                      unitType: NON_PACE_MODES.includes(nextMode) ? 'reps' : curSeg.unitType,
                    });
                  }}
                  className="w-full h-10 px-2 rounded-xs border border-line bg-surface text-xs font-semibold text-ink"
                >
                  <option value="MAS">% MAS（有氧配速）</option>
                  <option value="ASR">% ASR（無氧儲備）</option>
                  <option value="MSS">% MSS（最高速度）</option>
                  <option value="RP800">% 800m 配速目標</option>
                  <option value="RP1500">% 1500m 配速目標</option>
                  <option value="RM">% 1RM（重訓負荷）</option>
                  <option value="PLYO">增強式 (PLYO)</option>
                  <option value="CIRCUIT">循環／核心 (CIRCUIT)</option>
                  <option value="TECH">專項技術 (TECH)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">強度下限 (%)</label>
                <input
                  type="number"
                  value={Math.round((curSeg.lowPct || 0) * 100)}
                  onChange={(e) => updateCurSeg({ lowPct: (Number(e.target.value) || 0) / 100 })}
                  className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink num-precision"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">強度上限 (%)</label>
                <input
                  type="number"
                  value={Math.round((curSeg.highPct || 0) * 100)}
                  onChange={(e) => updateCurSeg({ highPct: (Number(e.target.value) || 0) / 100 })}
                  className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink num-precision"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">單趟／單組單位</label>
                <select
                  value={curSeg.unitType}
                  onChange={(e) => updateCurSeg({ unitType: e.target.value })}
                  className="w-full h-10 px-2 rounded-xs border border-line bg-surface text-xs font-semibold text-ink"
                >
                  <option value="dist">定距（換算秒數 / m）</option>
                  <option value="time">定時（換算跑距 / s）</option>
                  <option value="reps">次數（下 / 趟）</option>
                  <option value="sec">單站時間（秒）</option>
                  <option value="hill">斜坡衝刺</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  {curSeg.unitType === 'reps'
                    ? '單組次數 (下)'
                    : curSeg.unitType === 'time' || curSeg.unitType === 'sec'
                      ? '單組秒數 (s)'
                      : '單趟距離 (m)'}
                </label>
                <input
                  type="number"
                  value={curSeg.unitVal}
                  onChange={(e) => updateCurSeg({ unitVal: Number(e.target.value) || 0 })}
                  disabled={curSeg.unitType === 'hill'}
                  className="w-full h-10 px-2.5 rounded-xs border border-line bg-surface font-mono font-bold text-ink num-precision disabled:opacity-50"
                />
              </div>
            </div>

            {(isNonPace || (curSeg.exercises && curSeg.exercises.length > 0)) && (
              <WorkoutExerciseListEditor
                exercises={curSeg.exercises || []}
                onChange={(nextList) => updateCurSeg({ exercises: nextList })}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-muted mb-1">訓練結構顯示文字</label>
              <input type="text" value={standardText} onChange={(e) => setStandardText(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">組數 (sets)</label>
              <input type="number" min="1" value={sets} onChange={(e) => setSets(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper font-mono text-ink num-precision" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">趟數 (reps)</label>
              <input type="number" min="1" value={reps} onChange={(e) => setReps(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper font-mono text-ink num-precision" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-muted mb-1">單趟單位描述</label>
              <input type="text" value={unitDesc} onChange={(e) => setUnitDesc(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">組間休息</label>
              <input type="text" value={restText} onChange={(e) => setRestText(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">耐力型建議恢復</label>
              <input type="text" value={recEndurance} onChange={(e) => setRecEndurance(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">速度型建議恢復</label>
              <input type="text" value={recSpeed} onChange={(e) => setRecSpeed(e.target.value)} className="w-full h-10 px-3 rounded-xs border border-line bg-paper text-ink" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-muted mb-1">訓練效益</label>
              <textarea rows={2} value={benefits} onChange={(e) => setBenefits(e.target.value)} className="w-full p-2.5 rounded-xs border border-line bg-paper text-ink outline-none focus:border-track focus:bg-surface" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">執行要點</label>
              <textarea rows={2} value={cues} onChange={(e) => setCues(e.target.value)} className="w-full p-2.5 rounded-xs border border-line bg-paper text-ink outline-none focus:border-track focus:bg-surface" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted mb-1">注意事項</label>
              <textarea rows={2} value={mistakes} onChange={(e) => setMistakes(e.target.value)} className="w-full p-2.5 rounded-xs border border-line bg-paper text-ink outline-none focus:border-track focus:bg-surface" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <button type="button" onClick={onClose} className="px-4 h-10 rounded-xs font-bold text-muted hover:text-ink hover:bg-subtle">
              取消
            </button>
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xs bg-track text-white font-bold hover:bg-track-dark">
              <Check className="w-4 h-4" />
              儲存課表
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
