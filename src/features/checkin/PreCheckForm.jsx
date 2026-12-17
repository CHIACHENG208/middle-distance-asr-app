import NumberInput from '../../components/common/NumberInput';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NON_MEDICAL_NOTICE } from '../../constants/legalTexts';
import { insertPainEntries } from '../../services/athleteSelfService';
import { todayTaipei } from '../../utils/taipeiDate';
import { FIELD_CLASS } from './checkinConfig';
import { createDraft, validatePreCheck } from './checkinModel';
import HooperSection from './sections/HooperSection';
import PainSection from './sections/PainSection';
import { SectionHead } from './sections/formAtoms';

// 練前問卷：四題、疼痛題與昨晚睡眠。不問訓練時間與強度，因為還沒練
export default function PreCheckForm({ athlete, locked }) {
  const { submitPreCheck } = useApp();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => createDraft({ athlete, today: todayTaipei() }));
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const errors = useMemo(() => validatePreCheck(draft), [draft]);
  const missingCount = Object.keys(errors).length;

  useEffect(() => () => {
    window.__MDJH_FORM_DIRTY__ = false;
  }, []);

  const patch = (partial) => {
    window.__MDJH_FORM_DIRTY__ = true;
    setDraft((d) => ({ ...d, ...partial }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (locked || saving) return;
    if (missingCount > 0) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      // 痛點寫不進去就整份不送，避免「已送出、痛點卻消失」
      if (draft.hasPain === true) await insertPainEntries(athlete.id, draft.date, draft.painEntries);
      window.__MDJH_FORM_DIRTY__ = false;
      await submitPreCheck(athlete.id, draft);
      navigate('/athlete/today');
    } catch {
      setSaveError('痛點沒有送出，問卷也還沒送出。請再試一次，或當面告訴教練。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <fieldset disabled={locked} className="min-w-0 space-y-7">
        <HooperSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} step="1" title="現在的身體狀態" />
        <PainSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} step="2" />
        <section className="max-w-[540px] space-y-3">
          <SectionHead step="3" title="昨晚睡了幾小時？" hint="不確定就留空" />
          <NumberInput
            inputMode="decimal"
            step="0.5"
            min="2"
            max="14"
            aria-label="昨晚睡眠時數"
            placeholder="例：7.5"
            value={draft.sleepHours}
            onChange={(e) => patch({ sleepHours: e.target.value })}
            className={FIELD_CLASS}
          />
        </section>
      </fieldset>

      {(saveError || (showErrors && missingCount > 0)) && (
        <p role="alert" className="max-w-[540px] rounded-xs border-l-4 border-track bg-track-tint p-3 text-sm font-bold text-track">
          {saveError || `還有 ${missingCount} 題沒有回答`}
        </p>
      )}

      <div className="max-w-[540px] space-y-2">
        <button
          type="submit"
          disabled={locked || saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-track text-base font-bold text-white transition hover:bg-track-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check className="h-5 w-5" />
          {locked ? '待登錄家長同意書後開放回報' : saving ? '送出中…' : '送出練前問卷'}
        </button>
        <p className="text-[0.6875rem] leading-relaxed text-muted">{NON_MEDICAL_NOTICE}</p>
      </div>
    </form>
  );
}
