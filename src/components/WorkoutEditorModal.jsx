import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  DEFAULT_TRAINING_GROUPS,
  getWorkoutGroupIds,
} from '../data/defaultGroups';
import { GOAL_OPTIONS, PHASE_OPTIONS } from '../data/defaultWorkouts';

export default function WorkoutEditorModal({
  workout,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  nextCode,
  onSave,
  onClose,
}) {
  const isEdit = Boolean(workout);
  const seg0 = workout?.segments?.[0] || {
    label: '主課段',
    mode: 'MAS',
    lowPct: 0.9,
    highPct: 0.95,
    unitType: 'dist',
    unitVal: 400,
  };

  const [name, setName] = useState(workout?.name || '');
  const [goal, setGoal] = useState(workout?.goal || 'vo2max');
  const [phases, setPhases] = useState(workout?.phases || ['SPP']);
  const [groupIds, setGroupIds] = useState(() =>
    workout ? getWorkoutGroupIds(workout) : ['distance']
  );
  const [fatigueRisk, setFatigueRisk] = useState(workout?.fatigueRisk || 'moderate');
  const [standardText, setStandardText] = useState(workout?.structure?.standardText || '6 × 400m');
  const [sets, setSets] = useState(workout?.structure?.sets || 1);
  const [reps, setReps] = useState(workout?.structure?.reps || 6);
  const [unitDesc, setUnitDesc] = useState(workout?.structure?.unitDesc || '400m');
  const [restText, setRestText] = useState(workout?.structure?.restText || '組間休 90 秒');

  const [mode, setMode] = useState(seg0.mode);
  const [lowPctInt, setLowPctInt] = useState(Math.round(seg0.lowPct * 100));
  const [highPctInt, setHighPctInt] = useState(Math.round(seg0.highPct * 100));
  const [unitType, setUnitType] = useState(seg0.unitType || 'dist');
  const [unitVal, setUnitVal] = useState(seg0.unitVal || 400);

  const [benefits, setBenefits] = useState(workout?.benefits || '');
  const [cues, setCues] = useState(workout?.cues || '');
  const [mistakes, setMistakes] = useState(workout?.mistakes || '');
  const [recEndurance, setRecEndurance] = useState(workout?.recoveryHours?.endurance || '36–48 小時');
  const [recSpeed, setRecSpeed] = useState(workout?.recoveryHours?.speed || '48–60 小時');

  const togglePhase = (pid) => {
    setPhases((prev) =>
      prev.includes(pid)
        ? prev.length > 1
          ? prev.filter((p) => p !== pid)
          : prev
        : [...prev, pid]
    );
  };

  const toggleGroupId = (gid) => {
    setGroupIds((prev) =>
      prev.includes(gid)
        ? prev.length > 1
          ? prev.filter((id) => id !== gid)
          : prev
        : [...prev, gid]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const updatedPrimary = {
      ...seg0,
      label: seg0.label || '主課段',
      mode,
      lowPct: Number(lowPctInt) / 100,
      highPct: Number(highPctInt) / 100,
      unitType,
      unitVal: Number(unitVal) || 0,
    };

    const nextSegments = workout?.segments?.length > 1
      ? [updatedPrimary, ...workout.segments.slice(1)]
      : [updatedPrimary];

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
      segments: nextSegments,
      benefits: benefits.trim() || '提升專項體能與目標配速控制能力。',
      recoveryHours: {
        endurance: recEndurance.trim() || '36–48 小時',
        speed: recSpeed.trim() || '48 小時',
      },
      cues: cues.trim() || '維持技術穩定與分段配速控制。',
      mistakes: mistakes.trim() || '避免前段開速過快導致後段動作變形。',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            {isEdit ? `編輯課表：${workout.name}` : '新增訓練課表'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">課表名稱 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：8×300m 專項節奏跑"
              className="w-full h-11 px-3 rounded-xl border border-slate-300 font-semibold outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">訓練系統分類</label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white outline-none focus:border-blue-500"
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">負荷等級</label>
              <select
                value={fatigueRisk}
                onChange={(e) => setFatigueRisk(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white outline-none focus:border-blue-500"
              >
                <option value="recovery">恢復級</option>
                <option value="low">低負荷（閾值／有氧基礎）</option>
                <option value="moderate">中負荷（一般間歇）</option>
                <option value="high_metabolic">高有氧負荷（VO2max 長間歇）</option>
                <option value="high_lactate">高無氧酸化負荷（SEP / SEM）</option>
                <option value="high_cns">高神經負荷（最大速度／跳躍）</option>
                <option value="taper">賽前減量</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">適用週期（可複選）</label>
            <div className="flex flex-wrap gap-2">
              {PHASE_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePhase(p.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    phases.includes(p.id)
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700">配速計算公式</div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3 sm:col-span-1">
                <label className="block text-[11px] text-slate-600 mb-1">計算基準</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full h-10 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="MAS">% MAS</option>
                  <option value="ASR">% ASR（MAS + %ASR）</option>
                  <option value="MSS">% MSS</option>
                  <option value="RP800">% 800m 配速目標</option>
                  <option value="RP1500">% 1500m 配速目標</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">強度下限 (%)</label>
                <input
                  type="number"
                  value={lowPctInt}
                  onChange={(e) => setLowPctInt(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">強度上限 (%)</label>
                <input
                  type="number"
                  value={highPctInt}
                  onChange={(e) => setHighPctInt(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">單趟計算方式</label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value)}
                  className="w-full h-10 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                >
                  <option value="dist">定距（換算單趟秒數）</option>
                  <option value="time">定時（換算單趟跑距）</option>
                  <option value="hill">斜坡衝刺</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  {unitType === 'time' ? '單趟秒數 (s)' : '單趟距離 (m)'}
                </label>
                <input
                  type="number"
                  value={unitVal}
                  onChange={(e) => setUnitVal(e.target.value)}
                  disabled={unitType === 'hill'}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-600 mb-1.5">
                適用訓練組別（可跨組共用）
              </label>
              <div className="flex flex-wrap gap-1.5">
                {trainingGroups.map((g) => {
                  const active = groupIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGroupId(g.id)}
                      className={`px-3 h-8 rounded-lg text-xs font-bold border transition ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">訓練結構顯示文字</label>
              <input
                type="text"
                value={standardText}
                onChange={(e) => setStandardText(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">組數 (sets)</label>
              <input
                type="number"
                min="1"
                value={sets}
                onChange={(e) => setSets(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">趟數 (reps)</label>
              <input
                type="number"
                min="1"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">單趟單位描述（減量計算用）</label>
              <input
                type="text"
                value={unitDesc}
                onChange={(e) => setUnitDesc(e.target.value)}
                placeholder="例如：400m"
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">組間休息</label>
              <input
                type="text"
                value={restText}
                onChange={(e) => setRestText(e.target.value)}
                placeholder="例如：組間休 90 秒慢走"
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">耐力型建議恢復</label>
              <input
                type="text"
                value={recEndurance}
                onChange={(e) => setRecEndurance(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">速度型建議恢復</label>
              <input
                type="text"
                value={recSpeed}
                onChange={(e) => setRecSpeed(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">訓練效益</label>
            <textarea
              rows={2}
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">執行要點</label>
              <textarea
                rows={2}
                value={cues}
                onChange={(e) => setCues(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">注意事項</label>
              <textarea
                rows={2}
                value={mistakes}
                onChange={(e) => setMistakes(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-11 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 h-11 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700"
            >
              <Check className="w-4 h-4" />
              儲存課表
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
