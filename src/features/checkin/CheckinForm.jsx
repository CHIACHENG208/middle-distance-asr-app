import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NON_MEDICAL_NOTICE } from '../../constants/legalTexts';
import { todayTaipei } from '../../utils/taipeiDate';
import {
  buildPayload,
  buildShoeChoices,
  computeExternalLoad,
  createDraft,
  validateDraft,
} from './checkinModel';
import TrainingSection from './sections/TrainingSection';
import HooperSection from './sections/HooperSection';
import PainSection from './sections/PainSection';
import ExternalLoadSection from './sections/ExternalLoadSection';
import ExtrasSection from './sections/ExtrasSection';

// 回報表單的容器：只負責狀態、必填檢查與送出，各區塊的畫面在 sections/
export default function CheckinForm({ athlete, locked, hasWearable }) {
  const { appConfig, submitAthleteCheckin } = useApp();
  const navigate = useNavigate();
  const groupId = athlete?.groupId || 'distance';
  const hasExternal = groupId === 'jumps' || groupId === 'sprint';
  const shoeOptions = appConfig.shoe_options || [];

  const [draft, setDraft] = useState(() => createDraft({ athlete, today: todayTaipei() }));
  const [showErrors, setShowErrors] = useState(false);

  const shoeChoices = useMemo(() => buildShoeChoices(athlete, shoeOptions), [athlete, shoeOptions]);
  const errors = useMemo(() => validateDraft(draft), [draft]);
  const missingCount = Object.keys(errors).length;
  const external = useMemo(() => computeExternalLoad({ athlete, draft }), [athlete, draft]);

  useEffect(() => {
    return () => {
      window.__MDJH_FORM_DIRTY__ = false;
    };
  }, []);

  const patch = (partial) => {
    window.__MDJH_FORM_DIRTY__ = true;
    setDraft((d) => ({ ...d, ...partial }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    if (missingCount > 0) {
      setShowErrors(true);
      return;
    }
    window.__MDJH_FORM_DIRTY__ = false;
    submitAthleteCheckin(athlete.id, buildPayload({ draft, groupId, shoeChoices, external }));
    navigate('/athlete/today');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      {/* 家長同意書未登錄時整區鎖定，包含所有輸入欄位 */}
      <fieldset disabled={locked} className="min-w-0 space-y-7">
        <TrainingSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} />
        <HooperSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} />
        <PainSection draft={draft} patch={patch} errors={errors} showErrors={showErrors} />
        <ExternalLoadSection draft={draft} patch={patch} groupId={groupId} external={external} />
        <ExtrasSection
          step={hasExternal ? '5' : '4'}
          draft={draft}
          patch={patch}
          shoeChoices={shoeChoices}
          hasWearable={hasWearable}
        />
      </fieldset>

      {showErrors && missingCount > 0 && (
        <p role="alert" className="max-w-[540px] rounded-xs border-l-4 border-track bg-track-tint p-3 text-sm font-bold text-track">
          還有 {missingCount} 題必填沒有完成，請往上檢查標示「必填」的區塊。
        </p>
      )}

      <div className="max-w-[540px] space-y-2">
        <button
          type="submit"
          disabled={locked}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xs bg-track text-base font-bold text-white transition hover:bg-track-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check className="h-5 w-5" />
          {locked ? '待登錄家長同意書後開放回報' : '送出今日回報'}
        </button>
        <p className="text-[11px] leading-relaxed text-muted">{NON_MEDICAL_NOTICE}</p>
      </div>
    </form>
  );
}
