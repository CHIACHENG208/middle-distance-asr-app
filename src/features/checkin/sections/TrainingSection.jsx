import NumberInput from '../../../components/common/NumberInput';
import { GovAccessibleField } from '../../../components/ui/TrackPrimitives';
import { NO_MEDICAL_RECORD_PLACEHOLDER } from '../../../constants/legalTexts';
import { CR10_VALUES, FIELD_CLASS, cr10Tone } from '../checkinConfig';
import { sessionSrpe } from '../checkinModel';
import { SectionHead, FieldError } from './formAtoms';
import { useCopy } from '../../site-copy/useCopy';

export default function TrainingSection({ draft, patch, errors, showErrors, plannedMinutes = 0, hasPlan = false }) {
  const t = useCopy();
  const srpe = sessionSrpe(draft);
  const errorFor = (key) => (showErrors ? errors[key] : undefined);

  return (
    <section className="space-y-4">
      <SectionHead step="1" title={t('athlete.checkin.step1Title')} required />

      {/* G1：一鍵帶入課表時間。必須由選手主動按，不自動預填（避免照抄假數據） */}
      {plannedMinutes > 0 && (
        <button
          type="button"
          onClick={() => patch({ durationMin: String(plannedMinutes) })}
          aria-pressed={String(draft.durationMin) === String(plannedMinutes)}
          className={`h-10 w-full max-w-[540px] rounded-xs border text-sm font-bold transition ${
            String(draft.durationMin) === String(plannedMinutes)
              ? 'border-turf bg-turf text-white'
              : 'border-turf/45 bg-turf-tint text-turf hover:bg-turf hover:text-white'
          }`}
        >
          照課表完成（約 {plannedMinutes} 分鐘）
        </button>
      )}

      <div className="grid max-w-[540px] grid-cols-2 gap-4">
        <GovAccessibleField id="chk-dur" label={t('athlete.checkin.durationLabel')}>
          <NumberInput
            id="chk-dur"
            inputMode="numeric"
            min="1"
            placeholder="例：60"
            value={draft.durationMin}
            onChange={(e) => patch({ durationMin: e.target.value })}
            className={FIELD_CLASS}
          />
          <FieldError message={errorFor('durationMin')} />
        </GovAccessibleField>
        <GovAccessibleField id="chk-date" label={t('athlete.checkin.dateLabel')}>
          <input
            id="chk-date"
            type="date"
            value={draft.date}
            onChange={(e) => patch({ date: e.target.value, sessionPlanKey: '', completedReps: null, incompleteReason: null })}
            className={FIELD_CLASS}
          />
        </GovAccessibleField>
      </div>

      <div className="max-w-[540px] space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold text-ink">{t('athlete.checkin.cr10Label')}</span>
          <span className="font-mono text-sm font-bold text-track">
            {draft.cr10 === null ? '未選' : `${draft.cr10} / 10`}
            {srpe !== null && ` · sRPE ${srpe}`}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {CR10_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.cr10 === value}
              onClick={() => patch({ cr10: value })}
              className={`h-11 rounded-xs border font-mono text-sm font-bold transition ${
                draft.cr10 === value ? cr10Tone(value) : 'border-line bg-paper text-ink hover:bg-subtle'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <FieldError message={errorFor('cr10')} />
      </div>

      <div className="max-w-[540px] space-y-4">
        {/* 今天有教練排的課表時，下方「各堂完成情況」已經列出課表，不再要選手自己打課表名稱 */}
        {!hasPlan && (
        <GovAccessibleField id="chk-title" label={t('athlete.checkin.mainSessionLabel')} hint={NO_MEDICAL_RECORD_PLACEHOLDER}>
          <input
            id="chk-title"
            type="text"
            placeholder="例：400m × 6 間歇"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            className={`${FIELD_CLASS} font-sans`}
          />
        </GovAccessibleField>
        )}
        <div className="grid grid-cols-2 gap-4">
          <GovAccessibleField id="chk-dist" label={t('athlete.checkin.distanceLabel')} hint={t('athlete.checkin.distanceHint')}>
            <NumberInput
              id="chk-dist"
              step="0.1"
              min="0"
              value={draft.distanceKm}
              onChange={(e) => patch({ distanceKm: e.target.value })}
              className={FIELD_CLASS}
            />
          </GovAccessibleField>
          <GovAccessibleField id="chk-hr" label={t('athlete.checkin.hrLabel')} hint={t('athlete.checkin.hrHint')}>
            <NumberInput
              id="chk-hr"
              min="60"
              max="220"
              placeholder="無錶留空"
              value={draft.avgHr}
              onChange={(e) => patch({ avgHr: e.target.value })}
              className={FIELD_CLASS}
            />
          </GovAccessibleField>
        </div>
      </div>
    </section>
  );
}
