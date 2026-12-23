import NumberInput from '../../../components/common/NumberInput';
import { FIELD_CLASS } from '../checkinConfig';
import ShoeSelect from '../../gear/ShoeSelect';
import { useCopy } from '../../site-copy/useCopy';

// 不是每天都要填的項目
export default function ExtrasSection({ draft, patch, shoeChoices, onAddShoe }) {
  const t = useCopy();

  return (
    <section className="space-y-3">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm font-bold text-ink">{t('athlete.checkin.shoeLabel')}</span>
            <ShoeSelect
              value={draft.shoeName}
              onChange={(name) => patch({ shoeName: name })}
              options={shoeChoices}
              onAddShoe={onAddShoe}
              className={`${FIELD_CLASS} font-sans text-sm`}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-bold text-ink">{t('athlete.checkin.sleepLabel')}</span>
            <NumberInput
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
            <span className="text-sm font-bold text-ink">{t('athlete.checkin.hrLabel')}</span>
            <NumberInput min="60" max="220" placeholder={t('athlete.checkin.hrHint')} value={draft.avgHr} onChange={(e) => patch({ avgHr: e.target.value })} className={FIELD_CLASS} />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-bold text-ink">早上 HRV（ms）</span>
            <NumberInput
              min="15"
              max="200"
              placeholder="沒有就留空"
              value={draft.hrvMs}
              onChange={(e) => patch({ hrvMs: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-bold text-ink">早上安靜心率</span>
            <NumberInput
              min="30"
              max="110"
              placeholder="沒有就留空"
              value={draft.rhrBpm}
              onChange={(e) => patch({ rhrBpm: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
        </div>
    </section>
  );
}
