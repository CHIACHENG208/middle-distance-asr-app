import { choice } from '../../../components/athlete/choice';
import { HOOPER_ITEMS } from '../../../engine/loadEngine';
import { HOOPER_CHOICES } from '../checkinConfig';
import { SectionHead, FieldError } from './formAtoms';
import { useCopy } from '../../site-copy/useCopy';

export default function HooperSection({ draft, patch, errors, showErrors, step = '2', title }) {
  const t = useCopy();
  const setScore = (key, value) => patch({ hooper: { ...draft.hooper, [key]: value } });

  return (
    <section data-guide="body" className="space-y-4">
      <SectionHead step={step} title={title || t('athlete.checkin.step2Title')} required hint={t('athlete.checkin.step2Hint')} />
      <div className="grid gap-5 sm:grid-cols-2">
        {HOOPER_ITEMS.map((item) => {
          const value = draft.hooper[item.key];
          return (
            <div key={item.key} className="space-y-1.5">
              <span className="block text-base font-bold text-ink">{item.label}</span>
              <div role="radiogroup" aria-label={item.label} className="grid grid-cols-5 gap-1.5">
                {HOOPER_CHOICES.map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => setScore(item.key, n)} className={choice(value === n, 'h-12 text-base tabular-nums')}>{n}</button>
                ))}
              </div>
              <div className="flex justify-between text-sm text-muted"><span>{item.lowLabel}</span><span>{item.highLabel}</span></div>
              <FieldError message={showErrors ? errors[`hooper.${item.key}`] : undefined} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
