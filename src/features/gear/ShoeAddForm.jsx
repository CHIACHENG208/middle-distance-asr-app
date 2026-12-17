import NumberInput from '../../components/common/NumberInput';
import { useState } from 'react';
import { SHOE_KINDS, SHOE_NAME_MAX, suggestedMaxKm, validateNewShoe } from './gearModel';
import { useCopy } from '../site-copy/useCopy';

// 新增鞋款的小表單：可在任何需要選鞋的地方直接打開，不必跳到教練端
export default function ShoeAddForm({ existingNames = [], onSubmit, onCancel }) {
  const t = useCopy();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('road');
  const [maxKm, setMaxKm] = useState(String(suggestedMaxKm('road')));
  const [maxTouched, setMaxTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const pickKind = (id) => {
    setKind(id);
    if (!maxTouched) setMaxKm(String(suggestedMaxKm(id)));
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validateNewShoe({ name, kind, maxKm }, existingNames);
    setErrors(v);
    if (Object.keys(v).length > 0) return;
    setSaving(true);
    setSaveError('');
    try {
      await onSubmit({ name: name.trim(), kind, maxKm: Number(maxKm) });
    } catch (err) {
      setSaveError(describeGearError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xs border border-line bg-paper p-3">
      <label className="block space-y-1">
        <span className="text-xs font-bold text-ink">{t('athlete.gear.nameLabel')}</span>
        <input
          type="text"
          maxLength={SHOE_NAME_MAX}
          value={name}
          placeholder="例：Nike Pegasus 41"
          onChange={(e) => setName(e.target.value)}
          className="h-10 w-full rounded-xs border border-ink/70 bg-surface px-3 text-sm text-ink"
        />
        {errors.name && <p role="alert" className="text-[0.75rem] font-bold text-track">{errors.name}</p>}
      </label>

      <div className="space-y-1">
        <span className="text-xs font-bold text-ink">{t('athlete.gear.kindLabel')}</span>
        <div className="flex flex-wrap gap-1.5">
          {SHOE_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => pickKind(k.id)}
              className={`h-8 rounded-xs border px-2.5 text-xs font-bold ${
                kind === k.id ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-bold text-ink">{t('athlete.gear.lifeLabel')}</span>
        <NumberInput
          inputMode="numeric"
          min="100"
          max="2000"
          value={maxKm}
          onChange={(e) => {
            setMaxTouched(true);
            setMaxKm(e.target.value);
          }}
          className="h-10 w-full rounded-xs border border-ink/70 bg-surface px-3 font-mono text-sm text-ink"
        />
        <span className="block text-[0.6875rem] text-muted">{t('athlete.gear.lifeHint')}</span>
        {errors.maxKm && <p role="alert" className="text-[0.75rem] font-bold text-track">{errors.maxKm}</p>}
      </label>

      {saveError && <p role="alert" className="text-[0.75rem] font-bold text-track">{saveError}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-9 rounded-xs border border-line bg-surface px-3 text-xs font-bold text-muted">
          {t('athlete.gear.cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-9 rounded-xs bg-track px-4 text-xs font-bold text-white disabled:opacity-50"
        >
          {saving ? '新增中…' : t('athlete.gear.submit')}
        </button>
      </div>
    </form>
  );
}

/** 把技術錯誤翻成選手看得懂的話 */
export function describeGearError(err) {
  if (err?.code === 'PAIN_TABLE_MISSING') return '鞋款功能尚未啟用，請告訴教練';
  if (err?.code === '23505') return '已經有同名的鞋款';
  if (String(err?.message || '').includes('row-level security')) {
    return '目前無法新增鞋款，請確認家長同意書已登錄，或告訴教練';
  }
  return '沒有新增成功，請稍後再試或告訴教練';
}
