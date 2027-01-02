import React, { useMemo, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { PRESET_EVENTS } from '../data/defaultAthletes';
import { DEFAULT_TRAINING_GROUPS } from '../data/defaultGroups';
import { getDiscipline } from '../engine/disciplines';
import { computeAthleteMetrics, formatSecForInput, parseTimeToSec } from '../engine/physiology';
import { checkMarkRange, markQuestion, parseAthleticMark } from '../engine/seasonEngine';
import { normalizeAthleteTelemetry } from '../engine/metricsEngine';
import AthleteBasicFields from './modals/AthleteBasicFields';
import AthletePhysiologyFields from './modals/AthletePhysiologyFields';
import AthletePbAndWatchFields from './modals/AthletePbAndWatchFields';
import { confirmAction } from './common/ConfirmDialog';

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

// 空白＝沒測過，存成空的；看不懂的格式擋下來，不要默默換回舊數字
const readField = (raw, parse) => {
  if (!String(raw ?? '').trim()) return { value: null, ok: true };
  const value = parse(raw);
  return { value, ok: Number.isFinite(value) && value > 0 };
};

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
  const [pinErr, setPinErr] = useState('');

  const [name, setName] = useState(base?.name || '');
  const [groupId, setGroupId] = useState(base?.groupId || 'distance');
  const [grade, setGrade] = useState(base?.grade || '國二');
  const [sex, setSex] = useState(base?.sex || 'male');
  const [age, setAge] = useState(base?.age || 14);
  const [heightCm, setHeightCm] = useState(base?.heightCm || '');
  const [weightKg, setWeightKg] = useState(base?.weightKg || '');
  const [rhrBaseline, setRhrBaseline] = useState((base?.rhrBaselineMeasured && base.rhrBaseline) || '');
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
  // 沒測過就留空，不先填數字，免得按儲存就變成測驗成績
  const savedMas = !(base?.masValue > 0) ? '' : base.masMethod === '6min' ? String(base.masValue) : formatSecForInput(base.masValue, 2);
  const savedMss = base?.mssValue > 0 ? String(base.mssValue) : '';
  const [masRaw, setMasRaw] = useState(savedMas);
  const [mssMethod, setMssMethod] = useState(base?.mssMethod || '30m_fly');
  const [mssRaw, setMssRaw] = useState(savedMss);
  const [mssStatus, setMssStatus] = useState(base?.mssStatus || 'estimated');
  const [mssTimingSource, setMssTimingSource] = useState(
    base?.mssTimingSource || (base?.handTimedAdjust ? 'HAND_RAW' : 'FAT')
  );
  const [target800Raw, setTarget800Raw] = useState(formatSecForInput(base?.target800Sec, 1));
  const [target1500Raw, setTarget1500Raw] = useState(formatSecForInput(base?.target1500Sec, 1));
  const [pbRows, setPbRows] = useState(() => initPbRows(base?.personalBests));
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(base?.intervalsAthleteId || '');
  const [intervalsApiKey, setIntervalsApiKey] = useState(base?.intervalsApiKey || '');
  const [notes, setNotes] = useState(base?.notes || '');
  const [saving, setSaving] = useState(false);

  const mas = readField(masRaw, masMethod === '6min' ? Number : parseTimeToSec);
  const mss = readField(mssRaw, parseTimeToSec);
  const t800 = readField(target800Raw, parseTimeToSec);
  const t1500 = readField(target1500Raw, parseTimeToSec);
  const unreadable = [
    !mas.ok && '有氧測驗',
    !mss.ok && '速度測驗',
    requiresDistanceTargets && !t800.ok && '800m 目標',
    requiresDistanceTargets && !t1500.ok && '1500m 目標',
  ].filter(Boolean);
  // 不是中長跑的看不到目標欄位，原本存的留著
  const target800Sec = requiresDistanceTargets ? t800.value : base?.target800Sec ?? null;
  const target1500Sec = requiresDistanceTargets ? t1500.value : base?.target1500Sec ?? null;

  const preview = useMemo(() => {
    try {
      const candidate = {
        name: name.trim() || '新選手',
        mainEvent,
        profileOverride,
        masMethod,
        masValue: mas.value,
        mssMethod,
        mssValue: mss.value,
        mssTimingSource,
        target800Sec,
        target1500Sec,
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
    mas.value,
    mssMethod,
    mss.value,
    mssTimingSource,
    target800Sec,
    target1500Sec,
  ]);

  const handleMasMethodChange = (next) => {
    setMasMethod(next);
    setMasRaw(next === base?.masMethod ? savedMas : ''); // 換測驗方式要重填，不帶別種測驗的數字
  };

  const handleMssMethodChange = (next) => {
    setMssMethod(next);
    setMssRaw(next === base?.mssMethod ? savedMss : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !name.trim() || !preview.ok || unreadable.length) return;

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

    // 新填或改過的最佳成績，超出合理範圍先問；原本就有的不再問
    for (const pb of cleanedPbs) {
      if ((base?.personalBests || []).some((p) => p.event === pb.event && p.mark === pb.mark)) continue;
      const issue = checkMarkRange({ event: pb.event, value: parseAthleticMark(pb.mark, pb.event), raw: pb.mark, sex });
      if (issue && !(await confirmAction(markQuestion({ event: pb.event, issue })))) return;
    }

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
      rhrBaselineMeasured: undefined, // 這裡填的就是量過的，不沿用舊標記
      weightKg: Number(weightKg) > 0 ? Number(weightKg) : null,
      rhrBaseline: Number(rhrBaseline) > 0 ? Number(rhrBaseline) : null,
      hrMaxMeasured: Number(hrMaxMeasured) > 100 ? Number(hrMaxMeasured) : null,
      cpWatts: Number(cpWatts) > 0 ? Number(cpWatts) : null,
      mainEvent,
      profileOverride,
      masMethod,
      masValue: mas.value,
      mssMethod,
      mssValue: mss.value,
      mssStatus: mss.value ? mssStatus : 'estimated',
      mssTimingSource: mssMethod === '30m_fly' ? mssTimingSource : 'FAT',
      handTimedAdjust: false,
      target800Sec,
      target1500Sec,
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
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/55 p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-surface rounded-t-lg sm:rounded-lg shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-line bg-surface text-ink">
          <h2 className="font-editorial-title text-lg font-bold">
            {isEdit ? base.name : '新增選手'}
          </h2>
          <button type="button" onClick={onClose} className="icon-btn p-2 rounded-xs text-muted hover:bg-ink/5 hover:text-ink" aria-label="關閉">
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
                <span>同意書、離隊後的資料</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConsentModal(base);
                }}
                className="btn-sub px-3 h-8 rounded-xs bg-ink hover:bg-track text-white font-bold transition-colors"
              >
                打開
              </button>
            </div>
          )}

          {isEdit && onResetPin && (!base?.hasPin || pinCleared) && (
            <p data-guide="pin" className="text-sm text-muted">{pinCleared ? 'PIN 清掉了，' : '還沒設 PIN，'}他登入時自己設一組。</p>
          )}
          {isEdit && base?.hasPin && !pinCleared && onResetPin && (
            <div data-guide="pin" className="p-3.5 rounded-xs bg-sand-tint border border-sand/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-col gap-0.5 text-sand font-semibold">
                <span>有設 PIN，忘記可以清掉</span>
                {pinErr && <span className="text-track font-bold">{pinErr}</span>}
              </div>
              <button
                type="button"
                disabled={resettingPin}
                onClick={async () => {
                  const okConfirm = await confirmAction({
                    title: `要清掉「${base.name}」的 PIN 嗎？`,
                    detail: '下次他登入時再自己重設一組新的。',
                    confirmLabel: '清掉 PIN',
                  });
                  if (!okConfirm) return;
                  setPinErr('');
                  setResettingPin(true);
                  try {
                    const ok = await onResetPin(base.id);
                    if (ok) setPinCleared(true);
                  } catch (err) {
                    setPinErr(err?.message || '重設失敗');
                  } finally {
                    setResettingPin(false);
                  }
                }}
                className="btn-risk px-4 h-11 rounded-xs bg-sand hover:bg-sand/90 text-white text-sm font-bold disabled:opacity-50"
              >
                {resettingPin ? '清除中…' : '清掉 PIN'}
              </button>
            </div>
          )}

          {unreadable.length > 0 && <p role="alert" className="text-sm font-bold text-track">{unreadable.join('、')}的格式看不懂，改一下或清空才能儲存</p>}
          <div className="flex items-center justify-between pt-2 border-t border-line gap-3">
            {isEdit && canDelete ? (
              <button
                type="button"
                onClick={() => onDelete(base.id)}
                className="btn-risk inline-flex items-center gap-1.5 px-3.5 h-11 rounded-xs text-sm font-semibold text-track hover:bg-track-tint"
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
                disabled={saving || !name.trim() || !preview.ok || unreadable.length > 0}
                className="inline-flex items-center gap-1.5 px-5 h-11 rounded-xs bg-track text-white text-sm font-bold hover:bg-track-dark disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                {saving ? (intervalsApiKey.trim() ? '確認金鑰中…' : '儲存中…') : '儲存'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
