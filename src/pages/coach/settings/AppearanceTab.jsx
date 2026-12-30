import { useApp } from '../../../contexts/AppContext';
import { FontPresetSwitcher } from '../../../components/ui/TrackPrimitives';
import { applyFontPreset, loadSavedFontPreset } from '../../../theme/fontPresets';
import LookSettings from '../../../components/common/LookSettings';
import FontScaleDefaultsCard from './FontScaleDefaultsCard';

/** 外觀：新的或原本的樣子、字體、文字大小、側欄和間距、進階頁面 */
export default function AppearanceTab() {
  const { appConfig, updateAppConfig, setLayoutStudioOpen, showToast } = useApp();
  const advanced = appConfig.ui_mode === 'advanced';
  return (
    <div className="space-y-5">
      <section data-guide="look" className="field-sheet space-y-3 p-5">
        <h3 className="text-sm font-bold text-ink">畫面的樣子</h3>
        <LookSettings />
      </section>
      <FontScaleDefaultsCard appConfig={appConfig} updateAppConfig={updateAppConfig} showToast={showToast} />
      <section data-guide="font" className="field-sheet p-5">
        <FontPresetSwitcher
          value={appConfig?.coach_ui_layout?.fontPreset || loadSavedFontPreset()}
          onChange={(next) => {
            applyFontPreset(next);
            updateAppConfig({ coach_ui_layout: { ...(appConfig?.coach_ui_layout || {}), fontPreset: next } }, { silent: true });
            showToast('字體換好了');
          }}
        />
      </section>
      <section data-guide="layout" className="field-sheet divide-y divide-line px-5 text-sm">
        <div className="flex min-h-[3.75rem] items-center justify-between gap-3 py-2">
          <span className="font-bold text-ink">側欄寬度、間距、課表庫欄位</span>
          <button type="button" onClick={() => setLayoutStudioOpen(true)} className="h-11 shrink-0 rounded-xs border border-line bg-surface px-4 font-bold text-ink hover:border-ink">調整</button>
        </div>
        <label className="flex min-h-[3.75rem] cursor-pointer items-center justify-between gap-3 py-2">
          <span>
            <span className="font-bold text-ink">選手個人頁多一個「計算工具」分頁</span>
            <span className="block text-xs text-muted">配速、VDOT、坡度換算。平常用不到可以關著。</span>
          </span>
          <input type="checkbox" checked={advanced} onChange={(e) => updateAppConfig({ ui_mode: e.target.checked ? 'advanced' : 'simple' })} className="h-6 w-6 shrink-0 accent-track" />
        </label>
      </section>
    </div>
  );
}
