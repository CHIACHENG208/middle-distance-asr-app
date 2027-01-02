import { useEffect, useState } from 'react';
import { useApp } from '../../../contexts/AppContext';
import NumberInput from '../../../components/common/NumberInput';
import { WATCH_ACTIVITY_LABELS, WATCH_ACTIVITY_TYPES, buildThresholdsPayload } from './settingsModel';

const FIELDS = [
  { key: 'readiness_alert', label: '狀態分低於多少要提醒', step: '1', min: '40', max: '80', hint: '原本 60 分' },
  { key: 'dew_point_alert', label: '露點幾度以上提醒悶熱', step: '0.5', min: '10', max: '30', hint: '原本 16.5°C' },
  { key: 'acwr_warning', label: '近期負荷變化：黃色', step: '0.05', min: '1.0', max: '2.0', hint: '原本 1.30' },
  { key: 'acwr_danger', label: '近期負荷變化：紅色', step: '0.05', min: '1.1', max: '2.5', hint: '原本 1.50' },
  { key: 'hrv_sd_multiplier', label: 'HRV 正常範圍：幾個標準差', step: '0.1', min: '0.5', max: '1.5', hint: '原本 1.0，越大越不容易提醒' },
  { key: 'hrv_min_pct_band', label: 'HRV 正常範圍：至少多寬', step: '0.01', min: '0.05', max: '0.20', hint: '原本 0.10，也就是上下 10%' },
];

/** 提醒門檻＋手錶匯入哪些活動 */
export default function ThresholdsWatchTab() {
  const { appConfig, updateAppConfig } = useApp();
  // 比對內容而不是物件，別的設定更新時不會洗掉填到一半的數字
  const savedJson = JSON.stringify(appConfig.thresholds || {});
  const [draft, setDraft] = useState(() => JSON.parse(savedJson));
  useEffect(() => setDraft(JSON.parse(savedJson)), [savedJson]);
  const dirty = JSON.stringify(buildThresholdsPayload(draft)) !== JSON.stringify(buildThresholdsPayload(JSON.parse(savedJson)));

  const rules = appConfig.watch_sync_rules || {};
  const allowed = rules.allowed_activity_types || ['Run'];
  const toggle = (id) => {
    const next = allowed.includes(id) ? allowed.filter((x) => x !== id) : [...allowed, id];
    if (next.length) updateAppConfig({ watch_sync_rules: { ...rules, allowed_activity_types: next } });
  };

  return (
    <div className="space-y-5">
      <form data-guide="limits" onSubmit={(e) => { e.preventDefault(); updateAppConfig({ thresholds: buildThresholdsPayload(draft) }); }} className="field-sheet space-y-4 p-5">
        <h2 className="text-sm font-bold text-ink">什麼情況要提醒教練</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1 block text-sm font-bold text-ink">{f.label}</span>
              <NumberInput step={f.step} min={f.min} max={f.max} value={draft?.[f.key] ?? ''} onChange={(e) => setDraft((prev) => ({ ...prev, [f.key]: e.target.value }))} className="h-11 w-full rounded-xs border border-line bg-surface px-3 text-sm font-bold text-ink" />
              <span className="mt-1 block text-xs text-muted">{f.hint}</span>
            </label>
          ))}
        </div>
        <button type="submit" disabled={!dirty} className="h-11 rounded-xs bg-track px-6 text-sm font-bold text-white disabled:opacity-40">儲存</button>
      </form>

      <section data-guide="watch" className="field-sheet space-y-3 p-5">
        <h2 className="text-sm font-bold text-ink">手錶要匯入哪些活動</h2>
        <div className="pick-bar flex flex-wrap gap-2">
          {WATCH_ACTIVITY_TYPES.map((id) => (
            <button key={id} type="button" aria-pressed={allowed.includes(id)} onClick={() => toggle(id)} className={`h-11 rounded-xs border px-4 text-sm font-bold ${allowed.includes(id) ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-ink hover:border-ink'}`}>{WATCH_ACTIVITY_LABELS[id]}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
