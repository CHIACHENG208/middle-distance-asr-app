import { HOOPER_ITEMS } from '../../../engine/loadEngine';
import { HOOPER_CHOICES } from '../checkinConfig';
import { hooperTotalOf } from '../checkinModel';
import { SectionHead, FieldError } from './formAtoms';
import { useCopy } from '../../site-copy/useCopy';

export default function HooperSection({ draft, patch, errors, showErrors, step = '2', title }) {
  const t = useCopy();
  const total = hooperTotalOf(draft);
  const setScore = (key, value) => patch({ hooper: { ...draft.hooper, [key]: value } });

  return (
    <section className="space-y-4">
      <SectionHead step={step} title={title || t('athlete.checkin.step2Title')} required hint={t('athlete.checkin.step2Hint')} />

      <div className="grid max-w-[540px] grid-cols-1 gap-3 sm:grid-cols-2">
        {HOOPER_ITEMS.map((item) => {
          const value = draft.hooper[item.key];
          return (
            <div key={item.key} className="space-y-2 rounded-xs border border-line bg-paper p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-ink">{item.label}</span>
                <span className="font-mono text-xs text-muted">{value === null ? '未選' : `${value} / 5`}</span>
              </div>
              <div role="radiogroup" aria-label={item.label} className="grid grid-cols-5 gap-1.5">
                {HOOPER_CHOICES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={value === n}
                    onClick={() => setScore(item.key, n)}
                    className={`h-10 rounded-xs border font-mono text-sm font-bold transition ${
                      value === n ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex justify-between text-[0.6875rem] text-muted">
                <span>{item.lowLabel}</span>
                <span>{item.highLabel}</span>
              </div>
              <FieldError message={showErrors ? errors[`hooper.${item.key}`] : undefined} />
            </div>
          );
        })}
      </div>

      {total !== null && (
        <p className="max-w-[540px] font-mono text-xs text-muted">恢復總分 {total} / 20</p>
      )}
    </section>
  );
}
