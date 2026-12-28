import NumberInput from '../../../components/common/NumberInput';
import { GovAccessibleField } from '../../../components/ui/TrackPrimitives';
import { NO_MEDICAL_RECORD_PLACEHOLDER } from '../../../constants/legalTexts';
import { choice } from '../../../components/athlete/choice';
import { CR10_VALUES, CR10_WORDS, FIELD_CLASS } from '../checkinConfig';
import { SectionHead, FieldError } from './formAtoms';
import { addDaysToDateKey, todayTaipei } from '../../../utils/taipeiDate';
import { useCopy } from '../../site-copy/useCopy';

export default function TrainingSection({ draft, patch, errors, showErrors, plannedMinutes = 0, plannedReps = null, hasPlan = false, showDistance = false }) {
  const copy = useCopy();
  // 補寫前幾天的，題目裡的「今天」換成「那天」
  const t = (key) => (draft.date && draft.date < todayTaipei() ? copy(key).replace('今天', '那天') : copy(key));
  const errorFor = (key) => (showErrors ? errors[key] : undefined);

  return (
    <section className="space-y-4">
      <SectionHead step="1" title={t('athlete.checkin.step1Title')} required />

      {/* 照課表練完就按這一下，時間和趟數一起填好。一定要選手自己按，不先幫他選 */}
      {plannedMinutes > 0 && (
        <button data-guide="asplan"
          type="button"
          onClick={() => patch({ durationMin: String(plannedMinutes), ...(plannedReps ? { completedReps: plannedReps, incompleteReason: null } : {}) })}
          aria-pressed={String(draft.durationMin) === String(plannedMinutes)}
          className={choice(String(draft.durationMin) === String(plannedMinutes), 'h-12 w-full text-base')}
        >
          照課表練完，{plannedMinutes} 分鐘
        </button>
      )}

      <div data-guide="length" className="grid grid-cols-[2fr_3fr] items-end gap-3 sm:grid-cols-2 sm:gap-4">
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
            min={addDaysToDateKey(todayTaipei(), -60)}
            max={todayTaipei()}
            onChange={(e) => patch({ date: e.target.value, sessionPlanKey: '', completedReps: null, incompleteReason: null })}
            className={FIELD_CLASS}
          />
        </GovAccessibleField>
      </div>

      <div data-guide="tired" className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold text-ink">{t('athlete.checkin.cr10Label')}</span>
          <span aria-live="polite" className="text-sm font-bold text-track">
            {draft.cr10 === null ? '' : CR10_WORDS[draft.cr10]}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {CR10_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.cr10 === value}
              onClick={() => patch({ cr10: value })}
              className={choice(draft.cr10 === value, 'h-12 text-base tabular-nums')}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-sm text-muted"><span>{CR10_WORDS[0]}</span><span>{CR10_WORDS[10]}</span></div>
        <FieldError message={errorFor('cr10')} />
      </div>

      {/* 今天有教練排的課表時，下面會列出課表，不再要選手自己打課表名稱 */}
      {!hasPlan && (
        <GovAccessibleField id="chk-title" label={t('athlete.checkin.mainSessionLabel')} hint={NO_MEDICAL_RECORD_PLACEHOLDER}>
          <input id="chk-title" type="text" placeholder="例：6×400m" value={draft.title} onChange={(e) => patch({ title: e.target.value })} className={`${FIELD_CLASS} font-sans`} />
        </GovAccessibleField>
      )}
      {showDistance && <DistanceField draft={draft} patch={patch} />}
    </section>
  );
}

export function DistanceField({ draft, patch }) {
  const t = useCopy();
  return (
    <GovAccessibleField id="chk-dist" label={t('athlete.checkin.distanceLabel')} hint={t('athlete.checkin.distanceHint')}>
      <NumberInput id="chk-dist" inputMode="decimal" step="0.1" min="0" value={draft.distanceKm} onChange={(e) => patch({ distanceKm: e.target.value })} className={FIELD_CLASS} />
    </GovAccessibleField>
  );
}
