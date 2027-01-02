import { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { DEFAULT_APP_CONFIG, DEFAULT_VISIBLE_WORKOUT_COLUMNS } from '../utils/storage';

const SIDEBAR = [
  { id: 'expanded', label: '寬' },
  { id: 'narrow', label: '窄' },
  { id: 'collapsed', label: '只有圖示' },
];
const SPACING = [
  { id: 'ultra_compact', label: '很緊' },
  { id: 'compact', label: '標準' },
  { id: 'comfortable', label: '寬鬆' },
];
const VIEWS = [
  { id: 'table', label: '表格' },
  { id: 2, label: '2 欄卡片' },
  { id: 3, label: '3 欄卡片' },
  { id: 4, label: '4 欄卡片' },
];
const COLUMNS = [
  { id: 'code', label: '編號和分類' },
  { id: 'structure', label: '組數' },
  { id: 'intensity', label: '強度' },
  { id: 't200', label: '200m 秒數' },
  { id: 't400', label: '400m 秒數' },
  { id: 'km', label: '每公里配速' },
  { id: 'exercises', label: '動作明細' },
  { id: 'recovery', label: '恢復時間' },
  { id: 'copy', label: '複製和指派按鈕' },
];

function Choice({ title, options, value, onPick }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-ink">{title}</legend>
      <div className="wk-seg flex rounded-full p-1">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)} className={`min-h-10 flex-1 rounded-full px-2 text-sm font-bold ${value === o.id ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'}`}>{o.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** 教練端版面：側欄寬度、間距、課表庫要顯示什麼。字體、門檻、手錶規則在系統設定，不放第二份 */
export default function LayoutStudioDrawer({ open, onClose, appConfig, onUpdateConfig }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;

  const defaults = DEFAULT_APP_CONFIG.coach_ui_layout;
  const layout = { ...defaults, ...(appConfig?.coach_ui_layout || {}) };
  const patch = (partial) => onUpdateConfig({ coach_ui_layout: { ...layout, ...partial } });
  const shown = Array.isArray(layout.visibleWorkoutColumns) ? layout.visibleWorkoutColumns : DEFAULT_VISIBLE_WORKOUT_COLUMNS;
  const toggle = (id) => patch({ visibleWorkoutColumns: shown.includes(id) ? shown.filter((c) => c !== id) : [...shown, id] });
  const reset = () => patch({ sidebarMode: defaults.sidebarMode, tableDensity: defaults.tableDensity, workoutViewMode: defaults.workoutViewMode, gridColumns: defaults.gridColumns, visibleWorkoutColumns: [...defaults.visibleWorkoutColumns] });

  return (
    <div role="dialog" aria-modal="true" aria-label="版面調整" className="fixed inset-0 z-50 flex justify-end bg-ink/55" onClick={onClose}>
      <div className="flex h-full w-full max-w-md flex-col bg-paper" onClick={(e) => e.stopPropagation()}>
        <header className="safe-top flex shrink-0 items-center justify-between border-b border-line px-5 pb-3">
          <div>
            <h2 className="text-base font-bold text-ink">版面調整</h2>
            <p className="text-xs text-muted">改了馬上看到，會自動存</p>
          </div>
          <button type="button" onClick={onClose} aria-label="關閉" className="icon-btn flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-ink/5"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <Choice title="左邊選單" options={SIDEBAR} value={layout.sidebarMode} onPick={(id) => patch({ sidebarMode: id })} />
          <Choice title="畫面間距" options={SPACING} value={layout.tableDensity} onPick={(id) => patch({ tableDensity: id })} />
          <Choice title="課表庫" options={VIEWS} value={layout.workoutViewMode === 'grid' ? Number(layout.gridColumns) || 3 : 'table'} onPick={(id) => patch(id === 'table' ? { workoutViewMode: 'table' } : { workoutViewMode: 'grid', gridColumns: id })} />
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-ink">課表庫表格要顯示</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {COLUMNS.map((c) => {
                const on = shown.includes(c.id);
                return (
                  <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)} className={`flex min-h-11 items-center gap-2 rounded-xs border px-3 text-left text-sm font-bold ${on ? 'border-line bg-surface text-ink' : 'border-transparent bg-transparent font-medium text-muted'}`}>
                    <Check className={`h-4 w-4 shrink-0 ${on ? 'text-track' : 'text-transparent'}`} />{c.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <footer className="shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={reset} className="h-11 w-full rounded-xs border border-line bg-surface text-sm font-bold text-ink hover:border-ink">回到原本的版面</button>
        </footer>
      </div>
    </div>
  );
}
