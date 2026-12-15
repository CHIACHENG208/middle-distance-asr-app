import { useState } from 'react';
import { CUSTOM_SITE, INJURY_SITE_GROUPS, MAX_PAIN_ENTRIES, PAIN_SIDES, PAIN_TIMINGS, PAIN_TYPES, nrsBand } from '../../pain/painCatalog';
import { createPainEntry, validatePainEntry } from '../../pain/painModel';
import { useCopy } from '../../site-copy/useCopy';

const NRS_TONE = {
  none: 'border-turf bg-turf text-white',
  mild: 'border-sand bg-sand text-white',
  moderate: 'border-track bg-track-tint text-track',
  severe: 'border-track bg-track text-white',
};

// 新增一個痛點：部位 → 哪一側 → 痛的感覺 → 程度 → 時機。一次只填一個部位
export default function PainEntryForm({ disabled, onAdd }) {
  const t = useCopy();
  const [siteCode, setSiteCode] = useState(null);
  const [customLabel, setCustomLabel] = useState('');
  const [side, setSide] = useState('unknown');
  const [types, setTypes] = useState([]);
  const [nrs, setNrs] = useState(null);
  const [timing, setTiming] = useState('during');
  const [errors, setErrors] = useState({});

  const toggleType = (id) =>
    setTypes((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const submit = () => {
    const entry = createPainEntry({
      siteCode,
      siteLabel: siteCode === CUSTOM_SITE.code ? customLabel : undefined,
      side,
      painTypes: types,
      nrs,
      timing,
    });
    const v = validatePainEntry(entry);
    setErrors(v);
    if (Object.keys(v).length > 0) return;
    onAdd(entry);
    // 加入後清空部位與痛感，保留側別與時機（同一天常連續輸入）
    setSiteCode(null);
    setCustomLabel('');
    setTypes([]);
    setNrs(null);
    setErrors({});
  };

  const band = nrs === null ? null : nrsBand(nrs);

  return (
    <div className="space-y-4 rounded-xs border border-line bg-paper p-3">
      <div className="space-y-2">
        <div className="text-xs font-bold text-ink">{t('athlete.pain.whereLabel')}</div>
        {INJURY_SITE_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            <div className="text-[0.6875rem] font-bold text-muted">{group.label}</div>
            <div className="flex flex-wrap gap-1.5">
              {group.sites.map((s) => (
                <Chip key={s.code} active={siteCode === s.code} disabled={disabled} onClick={() => setSiteCode(s.code)}>
                  {s.label}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        <Chip active={siteCode === CUSTOM_SITE.code} disabled={disabled} onClick={() => setSiteCode(CUSTOM_SITE.code)}>
          {t('athlete.pain.otherSite')}
        </Chip>
        {siteCode === CUSTOM_SITE.code && (
          <input
            type="text"
            maxLength={40}
            value={customLabel}
            placeholder="輸入部位名稱，例：髂脛束上方"
            onChange={(e) => setCustomLabel(e.target.value)}
            className="h-10 w-full rounded-xs border border-ink/70 bg-surface px-3 text-sm text-ink"
          />
        )}
        {errors.siteCode && <Err>{errors.siteCode}</Err>}
        {errors.siteLabel && <Err>{errors.siteLabel}</Err>}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-ink">{t('athlete.pain.sideLabel')}</div>
        <div className="flex flex-wrap gap-1.5">
          {PAIN_SIDES.map((s) => (
            <Chip key={s.id} active={side === s.id} disabled={disabled} onClick={() => setSide(s.id)}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-ink">{t('athlete.pain.typeLabel')}</div>
        <div className="flex flex-wrap gap-1.5">
          {PAIN_TYPES.map((t) => (
            <Chip key={t.id} active={types.includes(t.id)} disabled={disabled} onClick={() => toggleType(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
        {errors.painTypes && <Err>{errors.painTypes}</Err>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-bold text-ink">{t('athlete.pain.scoreLabel')}</span>
          <span className="font-mono text-xs font-bold text-track">{band ? `${nrs} 分 · ${band.label}` : '未選'}</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              disabled={disabled}
              aria-pressed={nrs === n}
              onClick={() => setNrs(n)}
              className={`h-10 rounded-xs border font-mono text-sm font-bold ${
                nrs === n ? NRS_TONE[nrsBand(n).id] : 'border-line bg-surface text-ink hover:bg-subtle'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        {errors.nrs && <Err>{errors.nrs}</Err>}
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-ink">{t('athlete.pain.timingLabel')}</div>
        <div className="flex flex-wrap gap-1.5">
          {PAIN_TIMINGS.map((t) => (
            <Chip key={t.id} active={timing === t.id} disabled={disabled} onClick={() => setTiming(t.id)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={disabled}
        className="h-10 w-full rounded-xs border border-ink bg-ink text-sm font-bold text-white disabled:opacity-40"
      >
        {t('athlete.pain.addButton')}
      </button>
      {disabled && <p className="text-[0.6875rem] text-muted">已達一天上限 {MAX_PAIN_ENTRIES} 筆。</p>}
    </div>
  );
}

function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={`h-8 rounded-xs border px-2.5 text-xs font-bold transition ${
        active ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:bg-subtle'
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

function Err({ children }) {
  return <p role="alert" className="text-[0.75rem] font-bold text-track">{children}</p>;
}
