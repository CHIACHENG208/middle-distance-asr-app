import { GovAccessibleField } from '../../../components/ui/TrackPrimitives';
import { NO_MEDICAL_RECORD_PLACEHOLDER } from '../../../constants/legalTexts';
import { CR10_VALUES, FIELD_CLASS, cr10Tone } from '../checkinConfig';
import { sessionSrpe } from '../checkinModel';
import { SectionHead, FieldError } from './formAtoms';

export default function TrainingSection({ draft, patch, errors, showErrors }) {
  const srpe = sessionSrpe(draft);
  const errorFor = (key) => (showErrors ? errors[key] : undefined);

  return (
    <section className="space-y-4">
      <SectionHead step="1" title="今天練了多久、多累" required />

      <div className="grid max-w-[540px] grid-cols-2 gap-4">
        <GovAccessibleField id="chk-dur" label="訓練時間（分鐘）">
          <input
            id="chk-dur"
            type="number"
            inputMode="numeric"
            min="1"
            placeholder="例：60"
            value={draft.durationMin}
            onChange={(e) => patch({ durationMin: e.target.value })}
            className={FIELD_CLASS}
          />
          <FieldError message={errorFor('durationMin')} />
        </GovAccessibleField>
        <GovAccessibleField id="chk-date" label="訓練日期">
          <input
            id="chk-date"
            type="date"
            value={draft.date}
            onChange={(e) => patch({ date: e.target.value })}
            className={FIELD_CLASS}
          />
        </GovAccessibleField>
      </div>

      <div className="max-w-[540px] space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-bold text-ink">今天整堂有多累？(CR-10)</span>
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
        <GovAccessibleField id="chk-title" label="今天的主要課表（選填）" hint={NO_MEDICAL_RECORD_PLACEHOLDER}>
          <input
            id="chk-title"
            type="text"
            placeholder="例：400m × 6 間歇"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            className={`${FIELD_CLASS} font-sans`}
          />
        </GovAccessibleField>
        <div className="grid grid-cols-2 gap-4">
          <GovAccessibleField id="chk-dist" label="跑量 (km，選填)" hint="沒有跑步就留空">
            <input
              id="chk-dist"
              type="number"
              step="0.1"
              min="0"
              value={draft.distanceKm}
              onChange={(e) => patch({ distanceKm: e.target.value })}
              className={FIELD_CLASS}
            />
          </GovAccessibleField>
          <GovAccessibleField id="chk-hr" label="平均心率 (選填)" hint="沒有手錶就留空">
            <input
              id="chk-hr"
              type="number"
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
