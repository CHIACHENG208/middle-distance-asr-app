import { useState } from 'react';
import { FIELD_CLASS } from '../checkinConfig';
import ShoeSelect from '../../gear/ShoeSelect';
import { SectionHead } from './formAtoms';
import { useCopy } from '../../site-copy/useCopy';

// 補充資料預設收合；有手錶的選手預設展開
export default function ExtrasSection({ step = '5', draft, patch, shoeChoices, onAddShoe, hasWearable }) {
  const t = useCopy();
  const [open, setOpen] = useState(Boolean(hasWearable));

  return (
    <section className="max-w-[540px] space-y-3">
      <SectionHead step={step} title={t('athlete.checkin.extrasTitle')} hint={t('athlete.checkin.extrasHint')} />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="text-xs font-bold text-muted hover:text-track"
      >
        {open ? t('athlete.checkin.extrasClose') : t('athlete.checkin.extrasOpen')}
      </button>

      {open && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-ink">{t('athlete.checkin.shoeLabel')}</span>
            <ShoeSelect
              value={draft.shoeName}
              onChange={(name) => patch({ shoeName: name })}
              options={shoeChoices}
              onAddShoe={onAddShoe}
              className={`${FIELD_CLASS} font-sans text-sm`}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-ink">{t('athlete.checkin.sleepLabel')}</span>
            <input
              type="number"
              step="0.5"
              min="2"
              max="14"
              placeholder="例：7.5"
              value={draft.sleepHours}
              onChange={(e) => patch({ sleepHours: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-ink">晨間 HRV (ms)</span>
            <input
              type="number"
              min="15"
              max="200"
              placeholder="手錶沒有數值就留空"
              value={draft.hrvMs}
              onChange={(e) => patch({ hrvMs: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-ink">靜息心率 (bpm)</span>
            <input
              type="number"
              min="30"
              max="110"
              placeholder="選填"
              value={draft.rhrBpm}
              onChange={(e) => patch({ rhrBpm: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
        </div>
      )}
    </section>
  );
}
