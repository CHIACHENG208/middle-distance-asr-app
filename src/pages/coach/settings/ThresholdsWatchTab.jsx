import NumberInput from '../../../components/common/NumberInput';
import { useEffect, useState } from 'react';
import { Save, Sliders } from 'lucide-react';
import { useApp } from '../../../contexts/AppContext';
import { WATCH_ACTIVITY_TYPES, buildThresholdsPayload } from './settingsModel';

const THRESHOLD_FIELDS = [
  { key: 'readiness_alert', label: '狀態警示線 (0–100)', step: '1', min: '40', max: '80', hint: '低於此分數才亮紅燈（預設 60）' },
  { key: 'hrv_sd_multiplier', label: 'HRV 範圍寬度 (×SD)', step: '0.1', min: '0.5', max: '1.5', hint: '滿 7 筆自動改用個人平均（預設 1.0）' },
  { key: 'hrv_min_pct_band', label: 'HRV 保底寬度 (0.05–0.20)', step: '0.01', min: '0.05', max: '0.20', hint: '預設 0.10（±10%）避免過窄誤報' },
  { key: 'acwr_warning', label: '近期負荷變化：增加中門檻', step: '0.05', min: '1.0', max: '2.0', hint: '預設 1.30' },
  { key: 'acwr_danger', label: '近期負荷變化：大幅增加門檻', step: '0.05', min: '1.1', max: '2.5', hint: '預設 1.50' },
  { key: 'dew_point_alert', label: '濕熱露點提醒 (°C)', step: '0.5', min: '10', max: '30', hint: '預設 16.5°C' },
];

export default function ThresholdsWatchTab() {
  const { appConfig, updateAppConfig } = useApp();
  const [thresholds, setThresholds] = useState(appConfig.thresholds);
  const [watchRules, setWatchRules] = useState(appConfig.watch_sync_rules);

  useEffect(() => {
    setThresholds(appConfig.thresholds);
  }, [appConfig.thresholds]);

  useEffect(() => {
    if (appConfig.watch_sync_rules) setWatchRules(appConfig.watch_sync_rules);
  }, [appConfig.watch_sync_rules]);

  const toggleType = (typeId) => {
    const list = watchRules?.allowed_activity_types || ['Run'];
    const next = list.includes(typeId)
      ? list.length > 1
        ? list.filter((x) => x !== typeId)
        : list
      : [...list, typeId];
    setWatchRules((prev) => ({ ...prev, allowed_activity_types: next }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await updateAppConfig({
      thresholds: buildThresholdsPayload(thresholds),
      watch_sync_rules: watchRules,
    });
  };

  return (
    <form onSubmit={handleSave} className="field-sheet space-y-5 p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-track" />
          <h2 className="text-sm font-bold text-ink">負荷警示線與手錶同步設定</h2>
        </div>
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded bg-track px-4 font-bold text-white hover:bg-track-dark"
        >
          <Save className="h-3.5 w-3.5" />
          儲存門檻與規則
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 num-precision sm:grid-cols-3">
        {THRESHOLD_FIELDS.map((f) => (
          <label key={f.key} className="space-y-1">
            <span className="block font-bold text-ink">{f.label}</span>
            <NumberInput
              step={f.step}
              min={f.min}
              max={f.max}
              value={thresholds?.[f.key] ?? ''}
              onChange={(e) => setThresholds((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className="h-10 w-full rounded border border-line bg-paper px-3 font-mono font-bold text-ink outline-none focus:border-track focus:bg-surface"
            />
            <span className="block text-[0.6875rem] text-muted">{f.hint}</span>
          </label>
        ))}
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="font-bold text-ink">手錶允許匯入的活動類型</div>
        <div className="flex flex-wrap gap-2">
          {WATCH_ACTIVITY_TYPES.map((typeId) => {
            const active = (watchRules?.allowed_activity_types || []).includes(typeId);
            return (
              <button
                key={typeId}
                type="button"
                onClick={() => toggleType(typeId)}
                className={`rounded border px-3 py-1.5 font-mono font-bold transition ${
                  active ? 'border-turf bg-turf text-white' : 'border-line bg-paper text-muted hover:text-ink'
                }`}
              >
                {typeId}
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
}
