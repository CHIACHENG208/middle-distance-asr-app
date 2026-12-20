import React, { useMemo, useState } from 'react';
import { Check, FileCheck2, KeyRound, Trash2, X } from 'lucide-react';
import { PRESET_EVENTS } from '../data/defaultAthletes';
import { DEFAULT_TRAINING_GROUPS } from '../data/defaultGroups';
import { getDiscipline } from '../engine/disciplines';
import { computeAthleteMetrics, formatSecForInput, parseTimeToSec } from '../engine/physiology';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import AthleteBasicFields from './modals/AthleteBasicFields';
import AthletePhysiologyFields from './modals/AthletePhysiologyFields';
import AthletePbAndWatchFields from './modals/AthletePbAndWatchFields';

function createEmptyPbRow() {
  return {
    id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    preset: '800m',
    customEvent: '',
    mark: '',
    date: '',
    meetName: '',
  };
}

function initPbRows(personalBests) {
  if (!Array.isArray(personalBests) || personalBests.length === 0) return [];
  return personalBests.map((item, idx) => {
    const isPreset = PRESET_EVENTS.includes(item.event);
    return {
      id: item.id || `pb-init-${idx}`,
      preset: isPreset ? item.event : '__custom__',
      customEvent: isPreset ? '' : item.event || '',
      mark: item.mark || '',
      date: item.date || '',
      meetName: item.meetName || '',
    };
  });
}

export default function AthleteModal({
  athlete,
  trainingGroups = DEFAULT_TRAINING_GROUPS,
  canDelete,
  onSave,
  onDelete,
  onResetPin,
  onOpenConsentModal,
  onClose,
}) {
  const isEdit = Boolean(athlete);
  const base = useMemo(() => (athlete ? normalizeAthleteTelemetry(athlete) : null), [athlete]);
  const [pinCleared, setPinCleared] = useState(false);
  const [resettingPin, setResettingPin] = useState(false);

  const [name, setName] = useState(base?.name || '');
  const [groupId, setGroupId] = useState(base?.groupId || 'distance');
  const [grade, setGrade] = useState(base?.grade || '國二');
  const [sex, setSex] = useState(base?.sex || 'male');
  const [age, setAge] = useState(base?.age || 14);
  const [heightCm, setHeightCm] = useState(base?.heightCm || '');
  const [weightKg, setWeightKg] = useState(base?.weightKg || '');
  const [rhrBaseline, setRhrBaseline] = useState(base?.rhrBaseline || '');
  const [hrMaxMeasured, setHrMaxMeasured] = useState(base?.hrMaxMeasured || '');
  const [hrvMean60, setHrvMean60] = useState(base?.hrv?.mean60 || '');
  const [hrvSd60, setHrvSd60] = useState(base?.hrv?.sd60 || '');
  const [cpWatts, setCpWatts] = useState(base?.cpWatts ?? '');

  const discipline = useMemo(() => getDiscipline(groupId), [groupId]);
  const requiresDistanceTargets = groupId === 'distance';

  const activeGroup = useMemo(
    () => trainingGroups.find((g) => g.id === groupId) || trainingGroups[0] || DEFAULT_TRAINING_GROUPS[0],
    [trainingGroups, groupId]
  );

  const groupEventOptions = useMemo(
    () =>
      Array.isArray(activeGroup?.default_events) && activeGroup.default_events.length > 0
        ? activeGroup.default_events
        : ['800m', '1500m', '3000m'],
    [activeGroup]
  );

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
    return base.masMethod === '6min' ? String(base.masValue) : formatSecForInput(base.masValue, 2);
  });
  const [mssMethod, setMssMethod] = useState(base?.mssMethod || '30m_fly');
  const [mssRaw, setMssRaw] = useState(() => (base ? String(base.mssValue) : '3.80'));
  const [mssStatus, setMssStatus] = useState(base?.mssStatus || 'estimated');
  const [mssTimingSource, setMssTimingSource] = useState(
    base?.mssTimingSource || (base?.handTimedAdjust ? 'HAND_RAW' : 'FAT')
  );
  const [target800Raw, setTarget800Raw] = useState(base ? formatSecForInput(base.target800Sec, 1) : '1:55.0');
  const [target1500Raw, setTarget1500Raw] = useState(base ? formatSecForInput(base.target1500Sec, 1) : '4:00.0');
  const [pbRows, setPbRows] = useState(() => initPbRows(base?.personalBests));
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(base?.intervalsAthleteId || '');
  const [intervalsApiKey, setIntervalsApiKey] = useState(base?.intervalsApiKey || '');
  const [notes, setNotes] = useState(base?.notes || '');
  const [saving, setSaving] = useState(false);

  const parsedMasValue = masMethod === '6min' ? Number(masRaw) : parseTimeToSec(masRaw);
  const parsedMssValue = parseTimeToSec(mssRaw);
  const parsed800 = parseTimeToSec(target800Raw);
  const parsed1500 = parseTimeToSec(target1500Raw);

  const safeMasValue =
    Number.isFinite(parsedMasValue) && parsedMasValue > 0 ? parsedMasValue : base?.masValue ?? null;
  const safeMssValue =
    Number.isFinite(parsedMssValue) && parsedMssValue > 0 ? parsedMssValue : base?.mssValue ?? null;
  const safe800 = Number.isFinite(parsed800) && parsed800 > 0 ? parsed800 : base?.target800Sec ?? null;
  const safe1500 = Number.isFinite(parsed1500) && parsed1500 > 0 ? parsed1500 : base?.target1500Sec ?? null;

  const preview = useMemo(() => {
    try {
      const candidate = {
        name: name.trim() || '新選手',
        mainEvent,
        profileOverride,
        masMethod,
        masValue: requiresDistanceTargets ? parsedMasValue : safeMasValue,
        mssMethod,
        mssValue: requiresDistanceTargets ? parsedMssValue : safeMssValue,
        mssTimingSource,
        target800Sec: requiresDistanceTargets ? parsed800 : safe800,
        target1500Sec: requiresDistanceTargets ? parsed1500 : safe1500,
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
    requiresDistanceTargets,
    parsedMasValue,
    safeMasValue,
    mssMethod,
    parsedMssValue,
    safeMssValue,
    mssTimingSource,
    parsed800,
    safe800,
    parsed1500,
    safe1500,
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !name.trim() || !preview.ok) return;
    if (requiresDistanceTargets) {
      if (!Number.isFinite(parsed800) || parsed800 <= 0 || !Number.isFinite(parsed1500) || parsed1500 <= 0) {
        return;
      }
    }

    const cleanedPbs = pbRows
      .map((r) => {
        const eventName = r.preset === '__custom__' ? r.customEvent.trim() : r.preset;
        const markVal = r.mark.trim();
        return eventName && markVal
          ? {
              id: r.id,
              event: eventName,
              mark: markVal,
              date: (r.date || '').trim() || undefined,
              meetName: (r.meetName || '').trim() || undefined,
            }
          : null;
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
      // A3：沒填就存 null（未量測），不再存假值
      heightCm: Number(heightCm) > 0 ? Number(heightCm) : null,
      weightKg: Number(weightKg) > 0 ? Number(weightKg) : null,
      rhrBaseline: Number(rhrBaseline) > 0 ? Number(rhrBaseline) : null,
      hrMaxMeasured: Number(hrMaxMeasured) > 100 ? Number(hrMaxMeasured) : null,
      cpWatts: Number(cpWatts) > 0 ? Number(cpWatts) : null,
      mainEvent,
      profileOverride,
      masMethod,
      masValue: requiresDistanceTargets ? parsedMasValue : safeMasValue,
      mssMethod,
      mssValue: requiresDistanceTargets ? parsedMssValue : safeMssValue,
      mssStatus,
      mssTimingSource: mssMethod === '30m_fly' ? mssTimingSource : 'FAT',
      handTimedAdjust: false,
      target800Sec: requiresDistanceTargets ? parsed800 : safe800,
      target1500Sec: requiresDistanceTargets ? parsed1500 : safe1500,
      personalBests: cleanedPbs,
      intervalsAthleteId: intervalsAthleteId.trim(),
      intervalsApiKey: intervalsApiKey.trim(),
      notes: notes.trim(),
      hrv: {
        ...(base?.hrv || {}),
        mean60: Number(hrvMean60) > 0 ? Number(hrvMean60) : null,
        sd60: Number(hrvSd60) > 0 ? Number(hrvSd60) : null,
      },
    });
    setSaving(true);
    try {
      await onSave(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/55 p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-surface rounded-t-xs sm:rounded-xs shadow-2xl border border-line">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-ink text-white border-b-2 border-track">
          <h2 className="font-editorial-title text-lg font-bold">
            {isEdit ? `選手個人資料：${base.name}` : '新增選手資料'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-xs text-white/75 hover:bg-white/10 hover:text-white" aria-label="關閉">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <AthleteBasicFields
            name={name}
            setName={setName}
            groupId={groupId}
            onGroupChange={handleGroupChange}
            trainingGroups={trainingGroups}
            grade={grade}
            setGrade={setGrade}
            mainEvent={mainEvent}
            setMainEvent={setMainEvent}
            groupEventOptions={groupEventOptions}
            profileOverride={profileOverride}
            setProfileOverride={setProfileOverride}
            discipline={discipline}
            specialtyMetrics={specialtyMetrics}
            setSpecialtyMetrics={setSpecialtyMetrics}
          />

          <AthletePhysiologyFields
            requiresDistanceTargets={requiresDistanceTargets}
            sex={sex}
            setSex={setSex}
            age={age}
            setAge={setAge}
            heightCm={heightCm}
            setHeightCm={setHeightCm}
            weightKg={weightKg}
            setWeightKg={setWeightKg}
            rhrBaseline={rhrBaseline}
            setRhrBaseline={setRhrBaseline}
            hrMaxMeasured={hrMaxMeasured}
            setHrMaxMeasured={setHrMaxMeasured}
            hrvMean60={hrvMean60}
            setHrvMean60={setHrvMean60}
            hrvSd60={hrvSd60}
            setHrvSd60={setHrvSd60}
            cpWatts={cpWatts}
            setCpWatts={setCpWatts}
            masMethod={masMethod}
            onMasMethodChange={handleMasMethodChange}
            masRaw={masRaw}
            setMasRaw={setMasRaw}
            mssMethod={mssMethod}
            onMssMethodChange={handleMssMethodChange}
            mssRaw={mssRaw}
            setMssRaw={setMssRaw}
            mssStatus={mssStatus}
            setMssStatus={setMssStatus}
            mssTimingSource={mssTimingSource}
            setMssTimingSource={setMssTimingSource}
            target800Raw={target800Raw}
            setTarget800Raw={setTarget800Raw}
            target1500Raw={target1500Raw}
            setTarget1500Raw={setTarget1500Raw}
            preview={preview}
          />

          <AthletePbAndWatchFields
            pbRows={pbRows}
            onAddPbRow={() => setPbRows((prev) => [...prev, createEmptyPbRow()])}
            onUpdatePbRow={(id, patch) => setPbRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))}
            onRemovePbRow={(id) => setPbRows((prev) => prev.filter((r) => r.id !== id))}
            hasGarminKey={Boolean(base?.hasGarminKey)}
            intervalsAthleteId={intervalsAthleteId}
            setIntervalsAthleteId={setIntervalsAthleteId}
            intervalsApiKey={intervalsApiKey}
            setIntervalsApiKey={setIntervalsApiKey}
            notes={notes}
            setNotes={setNotes}
          />

          {isEdit && onOpenConsentModal && (
            <div className="p-3.5 rounded-xs bg-paper border border-line flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-ink font-bold">
                <FileCheck2 className="w-4 h-4 text-track shrink-0" />
                <span>家長同意書、PIN 重設與離隊個資管理</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConsentModal(base);
                }}
                className="px-3 h-8 rounded-xs bg-ink hover:bg-track text-white font-bold transition-colors"
              >
                開啟同意書與個資管理
              </button>
            </div>
          )}

          {isEdit && base?.hasPin && !pinCleared && onResetPin && (
            <div className="p-3.5 rounded-xs bg-sand-tint border border-sand/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-sand font-semibold">
                <KeyRound className="w-4 h-4 text-sand shrink-0" />
                <span>此選手已設定 4 碼 PIN（忘記可以清除）</span>
              </div>
              <button
                type="button"
                disabled={resettingPin}
                onClick={async () => {
                  if (!window.confirm(`確定要重設（清除）「${base.name}」的 4 碼密碼嗎？`)) return;
                  setResettingPin(true);
                  try {
                    const ok = await onResetPin(base.id);
                    if (ok) setPinCleared(true);
                  } catch (err) {
                    window.alert(err?.message || '重設失敗');
                  } finally {
                    setResettingPin(false);
                  }
                }}
                className="px-3 h-8 rounded-xs bg-sand hover:bg-sand/90 text-white font-bold disabled:opacity-50"
              >
                {resettingPin ? '重設中...' : '重設（清除）此選手 4 碼密碼'}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-line gap-3">
            {isEdit && canDelete ? (
              <button
                type="button"
                onClick={() => onDelete(base.id)}
                className="inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xs text-sm font-semibold text-track hover:bg-track-tint"
              >
                <Trash2 className="w-4 h-4" />
                刪除選手
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="px-4 h-11 rounded-xs border border-line bg-surface text-sm font-semibold text-ink hover:bg-subtle">
                取消
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim() || !preview.ok}
                className="inline-flex items-center gap-1.5 px-5 h-11 rounded-xs bg-track text-white text-sm font-bold hover:bg-track-dark disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                {saving ? (intervalsApiKey.trim() ? '驗證金鑰並儲存中…' : '儲存中…') : '儲存資料'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
