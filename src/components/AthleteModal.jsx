import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Trash2, X } from 'lucide-react';
import { PRESET_EVENTS } from '../data/defaultAthletes';
import { DEFAULT_TRAINING_GROUPS } from '../data/defaultGroups';
import {
  computeAthleteMetrics,
  formatSecForInput,
  parseTimeToSec,
} from '../engine/physiology';
import { calcTanakaHrMax, normalizeAthleteTelemetry } from '../engine/metricsEngine';

function createEmptyPbRow() {
  return {
    id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    preset: '800m',
    customEvent: '',
    mark: '',
  };
}

function initPbRows(personalBests) {
  if (!Array.isArray(personalBests) || personalBests.length === 0) {
    return [];
  }
  return personalBests.map((item, idx) => {
    const isPreset = PRESET_EVENTS.includes(item.event);
    return {
      id: item.id || `pb-init-${idx}`,
      preset: isPreset ? item.event : '__custom__',
      customEvent: isPreset ? '' : item.event || '',
      mark: item.mark || '',
    };
  });
}

export default function AthleteModal({
  athlete,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  canDelete,
  onSave,
  onDelete,
  onClose,
}) {
  const isEdit = Boolean(athlete);
  const base = useMemo(
    () => (athlete ? normalizeAthleteTelemetry(athlete) : null),
    [athlete]
  );

  const [name, setName] = useState(base?.name || '');
  const [groupId, setGroupId] = useState(base?.groupId || 'distance');
  const [grade, setGrade] = useState(base?.grade || '國二');
  const [sex, setSex] = useState(base?.sex || 'male');
  const [age, setAge] = useState(base?.age || 14);
  const [heightCm, setHeightCm] = useState(base?.heightCm || 168);
  const [weightKg, setWeightKg] = useState(base?.weightKg || 54);
  const [rhrBaseline, setRhrBaseline] = useState(base?.rhrBaseline || 52);
  const [hrMaxMeasured, setHrMaxMeasured] = useState(base?.hrMaxMeasured || '');
  const [hrvMean60, setHrvMean60] = useState(base?.hrv?.mean60 || 76);
  const [hrvSd60, setHrvSd60] = useState(base?.hrv?.sd60 || 10);
  const [cpWatts, setCpWatts] = useState(base?.cpWatts || 260);

  const activeGroup = useMemo(
    () =>
      trainingGroups.find((g) => g.id === groupId) ||
      trainingGroups[0] ||
      DEFAULT_TRAINING_GROUPS[0],
    [trainingGroups, groupId]
  );

  const groupEventOptions = useMemo(() => {
    const evs = Array.isArray(activeGroup?.default_events) && activeGroup.default_events.length > 0
      ? activeGroup.default_events
      : ['800m', '1500m', '3000m'];
    return evs;
  }, [activeGroup]);

  const [mainEvent, setMainEvent] = useState(base?.mainEvent || groupEventOptions[0] || '1500m');
  const [specialtyMetrics, setSpecialtyMetrics] = useState(base?.specialtyMetrics || {});
  const [profileOverride, setProfileOverride] = useState(base?.profileOverride || 'auto');

  const handleGroupChange = (nextGroupId) => {
    setGroupId(nextGroupId);
    const nextGrp = trainingGroups.find((g) => g.id === nextGroupId);
    if (nextGrp?.default_events?.length > 0 && !nextGrp.default_events.includes(mainEvent)) {
      setMainEvent(nextGrp.default_events[0]);
    }
  };

  const [masMethod, setMasMethod] = useState(base?.masMethod || '3000m');
  const [masRaw, setMasRaw] = useState(() => {
    if (!base) return '11:30.0';
    return base.masMethod === '6min'
      ? String(base.masValue)
      : formatSecForInput(base.masValue, 2);
  });

  const [mssMethod, setMssMethod] = useState(base?.mssMethod || '30m_fly');
  const [mssRaw, setMssRaw] = useState(() => (base ? String(base.mssValue) : '3.80'));
  const [mssStatus, setMssStatus] = useState(base?.mssStatus || 'estimated');
  const [handTimedAdjust, setHandTimedAdjust] = useState(Boolean(base?.handTimedAdjust));

  const [target800Raw, setTarget800Raw] = useState(
    base ? formatSecForInput(base.target800Sec, 1) : '1:55.0'
  );
  const [target1500Raw, setTarget1500Raw] = useState(
    base ? formatSecForInput(base.target1500Sec, 1) : '4:00.0'
  );
  const [pbRows, setPbRows] = useState(() => initPbRows(base?.personalBests));
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(base?.intervalsAthleteId || '');
  const [intervalsApiKey, setIntervalsApiKey] = useState(base?.intervalsApiKey || '');
  const [notes, setNotes] = useState(base?.notes || '');

  const parsedMasValue = masMethod === '6min' ? Number(masRaw) : parseTimeToSec(masRaw);
  const parsedMssValue = parseTimeToSec(mssRaw);
  const parsed800 = parseTimeToSec(target800Raw);
  const parsed1500 = parseTimeToSec(target1500Raw);

  const preview = useMemo(() => {
    try {
      const candidate = {
        name: name.trim() || '新選手',
        mainEvent,
        profileOverride,
        masMethod,
        masValue: parsedMasValue,
        mssMethod,
        mssValue: parsedMssValue,
        handTimedAdjust,
        target800Sec: parsed800,
        target1500Sec: parsed1500,
      };
      return { ok: true, metrics: computeAthleteMetrics(candidate), error: null };
    } catch (err) {
      return { ok: false, metrics: null, error: err.message };
    }
  }, [
    name,
    mainEvent,
    profileOverride,
    masMethod,
    parsedMasValue,
    mssMethod,
    parsedMssValue,
    handTimedAdjust,
    parsed800,
    parsed1500,
  ]);

  const handleMasMethodChange = (next) => {
    setMasMethod(next);
    if (next === '6min') setMasRaw('1900');
    if (next === '2000m') setMasRaw('6:00.0');
    if (next === '3000m') setMasRaw('9:00.0');
  };

  const handleMssMethodChange = (next) => {
    setMssMethod(next);
    if (next === '30m_fly') setMssRaw('3.35');
    if (next === '200m') setMssRaw('24.0');
    if (next === '400m') setMssRaw('52.0');
  };

  const handleAddPbRow = () => {
    setPbRows((prev) => [...prev, createEmptyPbRow()]);
  };

  const handleUpdatePbRow = (id, patch) => {
    setPbRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleRemovePbRow = (id) => {
    setPbRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !preview.ok) return;
    if (!Number.isFinite(parsed800) || parsed800 <= 0 || !Number.isFinite(parsed1500) || parsed1500 <= 0) {
      return;
    }

    const cleanedPbs = pbRows
      .map((r) => {
        const eventName = r.preset === '__custom__' ? r.customEvent.trim() : r.preset;
        const markVal = r.mark.trim();
        if (!eventName || !markVal) return null;
        return { id: r.id, event: eventName, mark: markVal };
      })
      .filter(Boolean);

    const updated = normalizeAthleteTelemetry({
      ...(base || {}),
      id: base?.id || `ath-${Date.now()}`,
      name: name.trim(),
      groupId,
      specialtyMetrics,
      grade,
      sex,
      age: Number(age) || 14,
      heightCm: Number(heightCm) || 168,
      weightKg: Number(weightKg) || 54,
      rhrBaseline: Number(rhrBaseline) || 52,
      hrMaxMeasured: Number(hrMaxMeasured) > 100 ? Number(hrMaxMeasured) : null,
      cpWatts: Number(cpWatts) || 260,
      mainEvent,
      profileOverride,
      masMethod,
      masValue: parsedMasValue,
      mssMethod,
      mssValue: parsedMssValue,
      mssStatus,
      handTimedAdjust: mssMethod === '30m_fly' ? handTimedAdjust : false,
      target800Sec: parsed800,
      target1500Sec: parsed1500,
      personalBests: cleanedPbs,
      intervalsAthleteId: intervalsAthleteId.trim(),
      intervalsApiKey: intervalsApiKey.trim(),
      notes: notes.trim(),
      hrv: {
        ...(base?.hrv || {
          todayRmssd: Number(hrvMean60) || 72,
          todayRhr: Number(rhrBaseline) || 46,
        }),
        mean60: Number(hrvMean60) || 72,
        sd60: Number(hrvSd60) || 10,
      },
    });

    onSave(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            {isEdit ? `選手個人資料：${base.name}` : '新增選手資料'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="關閉"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* 基本資料（含組別連動主項） */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">姓名 *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="輸入選手姓名"
                className="w-full h-11 px-3 rounded-xl border border-slate-300 focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">所屬組別</label>
              <select
                value={groupId}
                onChange={(e) => handleGroupChange(e.target.value)}
                className="w-full h-11 px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold outline-none focus:border-blue-500"
              >
                {trainingGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">年級</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full h-11 px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold outline-none focus:border-blue-500"
              >
                <option value="國一">國一</option>
                <option value="國二">國二</option>
                <option value="國三">國三</option>
                <option value="高一">高一</option>
                <option value="高二">高二</option>
                <option value="高三">高三</option>
                <option value="公開">公開／校友</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">專項主項</label>
              <select
                value={mainEvent}
                onChange={(e) => setMainEvent(e.target.value)}
                className="w-full h-11 px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold outline-none focus:border-blue-500"
              >
                {!groupEventOptions.includes(mainEvent) && (
                  <option value={mainEvent}>{mainEvent}</option>
                )}
                {groupEventOptions.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 能力輪廓 ＋ 短跑／跳部專項補充欄位 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">能力輪廓分類</label>
              <select
                value={profileOverride}
                onChange={(e) => setProfileOverride(e.target.value)}
                className="w-full h-10 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-medium outline-none"
              >
                <option value="auto">依 SRR 自動判定</option>
                <option value="speed">手動：速度型</option>
                <option value="hybrid">手動：均衡型</option>
                <option value="endurance">手動：耐力型</option>
              </select>
            </div>

            {groupId === 'sprint' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">10m 加速秒數 (s)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={specialtyMetrics.acc10m || ''}
                    onChange={(e) =>
                      setSpecialtyMetrics((prev) => ({ ...prev, acc10m: e.target.value }))
                    }
                    placeholder="如 1.85"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold tabular-nums outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">100m 參考成績</label>
                  <input
                    type="text"
                    value={specialtyMetrics.pb100 || ''}
                    onChange={(e) =>
                      setSpecialtyMetrics((prev) => ({ ...prev, pb100: e.target.value }))
                    }
                    placeholder="如 11.45"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold tabular-nums outline-none focus:border-rose-500"
                  />
                </div>
              </>
            )}

            {groupId === 'jumps' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">RSI 反應強度指數</label>
                  <input
                    type="number"
                    step="0.1"
                    value={specialtyMetrics.rsi || ''}
                    onChange={(e) =>
                      setSpecialtyMetrics((prev) => ({ ...prev, rsi: e.target.value }))
                    }
                    placeholder="如 2.4"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold tabular-nums outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">助跑最高速 (m/s)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={specialtyMetrics.approachMss || ''}
                    onChange={(e) =>
                      setSpecialtyMetrics((prev) => ({ ...prev, approachMss: e.target.value }))
                    }
                    placeholder="如 8.9"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs font-bold tabular-nums outline-none focus:border-amber-500"
                  />
                </div>
              </>
            )}
          </div>

          {/* 項目最佳成績 (PB) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-800">項目最佳成績 (PB)</span>
                <p className="text-[11px] text-slate-500">
                  可設定標準距離或選取「自訂項目...」輸入任意距離名稱
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPbRow}
                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                新增項目
              </button>
            </div>

            {pbRows.length === 0 ? (
              <div className="text-xs text-slate-500 py-2 text-center border border-dashed border-slate-300 rounded-lg bg-white">
                尚未設定個人最佳紀錄，點擊「新增項目」建立欄位
              </div>
            ) : (
              <div className="space-y-2">
                {pbRows.map((row) => (
                  <div key={row.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select
                      value={row.preset}
                      onChange={(e) => handleUpdatePbRow(row.id, { preset: e.target.value })}
                      className="h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                    >
                      {PRESET_EVENTS.map((ev) => (
                        <option key={ev} value={ev}>
                          {ev}
                        </option>
                      ))}
                      <option value="__custom__">自訂項目...</option>
                    </select>

                    {row.preset === '__custom__' && (
                      <input
                        type="text"
                        value={row.customEvent}
                        onChange={(e) =>
                          handleUpdatePbRow(row.id, { customEvent: e.target.value })
                        }
                        placeholder="項目名稱 (如 600m)"
                        className="w-36 h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none focus:border-blue-500"
                      />
                    )}

                    <input
                      type="text"
                      value={row.mark}
                      onChange={(e) => handleUpdatePbRow(row.id, { mark: e.target.value })}
                      placeholder="最佳成績 (如 1:53.40)"
                      className="flex-1 min-w-[140px] h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-bold tabular-nums outline-none focus:border-blue-500"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemovePbRow(row.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="刪除此項目"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 身體與生理監控基準參數 */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-extrabold text-slate-800">
              生理與力學基礎參數（供 TRIMP 男女分式、HRR、SWC 常模與下肢剛度計算）
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">性別</label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value)}
                  className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="male">男性</option>
                  <option value="female">女性</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">年齡 (歲)</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">身高 (cm)</label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">體重 (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">基準 RHR (bpm)</label>
                <input
                  type="number"
                  value={rhrBaseline}
                  onChange={(e) => setRhrBaseline(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  實測 HRmax (預設 {calcTanakaHrMax(age)})
                </label>
                <input
                  type="number"
                  placeholder={String(calcTanakaHrMax(age))}
                  value={hrMaxMeasured}
                  onChange={(e) => setHrMaxMeasured(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">HRV 60天均值 (ms)</label>
                <input
                  type="number"
                  value={hrvMean60}
                  onChange={(e) => setHrvMean60(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">HRV 標準差 (ms)</label>
                <input
                  type="number"
                  value={hrvSd60}
                  onChange={(e) => setHrvSd60(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
                />
              </div>
            </div>
            <div className="w-1/2 sm:w-1/4 text-xs">
              <label className="block text-[11px] text-slate-600 mb-1">臨界功率 CP (W)</label>
              <input
                type="number"
                value={cpWatts}
                onChange={(e) => setCpWatts(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-bold tabular-nums"
              />
            </div>
          </div>

          {/* 有氧基準 MAS */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800">有氧基準測驗（MAS 換算）</span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                時長校準模型
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: '6min', label: '6分鐘距離' },
                { id: '2000m', label: '2000m 測驗' },
                { id: '3000m', label: '3000m 測驗' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleMasMethodChange(opt.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                    masMethod === opt.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                {masMethod === '6min'
                  ? '6 分鐘跑距（公尺，例如 1960）'
                  : `${masMethod} 測驗成績（mm:ss.s 或秒數）`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={masRaw}
                onChange={(e) => setMasRaw(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-base font-bold tabular-nums outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-slate-500 mt-1.5">
                注意：長期追蹤同一選手時，建議固定採用相同測驗距離。
              </p>
            </div>
          </div>

          {/* 速度基準 MSS */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-800">速度基準測驗（MSS 推算）</span>
              <span className="text-[11px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full">
                建議採 30m 飛躍跑
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: '30m_fly', label: '30m 飛躍跑' },
                { id: '200m', label: '200m 成績' },
                { id: '400m', label: '400m 成績' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleMssMethodChange(opt.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition ${
                    mssMethod === opt.id
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                {mssMethod === '30m_fly'
                  ? '30m 飛躍區秒數（例如 3.20）'
                  : `${mssMethod} 成績（秒數）`}
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={mssRaw}
                onChange={(e) => setMssRaw(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-base font-bold tabular-nums outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {mssMethod === '30m_fly' ? (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={handTimedAdjust}
                    onChange={(e) => setHandTimedAdjust(e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600"
                  />
                  <span>手持碼錶計時（加計 +0.20s 校正）</span>
                </label>
              ) : (
                <span />
              )}
              <div className="inline-flex rounded-lg bg-white border border-slate-300 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setMssStatus('measured')}
                  className={`px-2 py-1 rounded ${
                    mssStatus === 'measured' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                  }`}
                >
                  已實測
                </button>
                <button
                  type="button"
                  onClick={() => setMssStatus('estimated')}
                  className={`px-2 py-1 rounded ${
                    mssStatus === 'estimated' ? 'bg-amber-500 text-white' : 'text-slate-600'
                  }`}
                >
                  估計值（待補測）
                </button>
              </div>
            </div>
          </div>

          {/* 專項配速目標 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">800m 配速目標</label>
              <input
                type="text"
                value={target800Raw}
                onChange={(e) => setTarget800Raw(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-bold tabular-nums outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">1500m 配速目標</label>
              <input
                type="text"
                value={target1500Raw}
                onChange={(e) => setTarget1500Raw(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-base font-bold tabular-nums outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {preview.ok ? (
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">生理參數計算結果</span>
                <span className="font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200">
                  SRR {preview.metrics.srr.toFixed(2)}（{preview.metrics.autoLabel}）
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="bg-white/10 rounded-lg py-2">
                  <div className="text-[11px] text-slate-300">MAS</div>
                  <div className="text-base font-extrabold">{preview.metrics.mas.toFixed(2)} m/s</div>
                </div>
                <div className="bg-white/10 rounded-lg py-2">
                  <div className="text-[11px] text-slate-300">MSS</div>
                  <div className="text-base font-extrabold">{preview.metrics.mss.toFixed(2)} m/s</div>
                </div>
                <div className="bg-white/10 rounded-lg py-2">
                  <div className="text-[11px] text-slate-300">ASR</div>
                  <div className="text-base font-extrabold text-cyan-300">
                    {preview.metrics.asr.toFixed(2)} m/s
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{preview.error}</span>
            </div>
          )}

          {/* Garmin / Intervals.icu 手錶數據橋接 */}
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-sky-950">
                Garmin / Intervals.icu 自動同步設定
              </span>
              <span className="text-[11px] font-semibold text-sky-700">
                Garmin Connect → Intervals.icu → 系統 API
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Intervals.icu Athlete ID
                </label>
                <input
                  type="text"
                  value={intervalsAthleteId}
                  onChange={(e) => setIntervalsAthleteId(e.target.value)}
                  placeholder="例如：i123456"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Intervals.icu API Key
                </label>
                <input
                  type="password"
                  value={intervalsApiKey}
                  onChange={(e) => setIntervalsApiKey(e.target.value)}
                  placeholder="於 Intervals.icu Settings 取得"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">備註</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-3">
            {isEdit && canDelete ? (
              <button
                type="button"
                onClick={() => onDelete(base.id)}
                className="inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
                刪除選手
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 h-11 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!name.trim() || !preview.ok}
                className="inline-flex items-center gap-1.5 px-5 h-11 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                儲存資料
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
