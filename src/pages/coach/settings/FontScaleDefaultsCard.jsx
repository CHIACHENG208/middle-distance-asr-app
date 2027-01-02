import { FONT_SCALES, normalizeFontScaleConfig } from '../../../theme/fontScale';

const SIDES = [
  { id: 'coach', label: '教練端' },
  { id: 'athlete', label: '選手端' },
];

/**
 * 系統設定：教練端與選手端的預設文字大小。每個人仍可在自己的裝置上用「AA」按鈕另外調整。
 */
export default function FontScaleDefaultsCard({ appConfig, updateAppConfig, showToast }) {
  const current = normalizeFontScaleConfig(appConfig?.font_scale);

  const change = async (side, id) => {
    if (current[side] === id) return;
    if ((await updateAppConfig({ font_scale: { ...current, [side]: id } }, { silent: true })) === false) return;
    showToast?.(`已將${side === 'coach' ? '教練端' : '選手端'}預設文字大小設為「${
      FONT_SCALES.find((s) => s.id === id)?.label
    }」`);
  };

  return (
    <section data-guide="size" className="field-sheet space-y-3 p-5">
      <div>
        <h3 className="text-sm font-bold text-ink">文字大小</h3>
        <p className="mt-1 text-xs text-muted">
          這是一開始的大小。每個人都可以用自己畫面上的「AA」另外調。
        </p>
      </div>
      {SIDES.map((side) => (
        <div key={side.id} className="space-y-1.5">
          <div className="text-xs font-bold text-ink">{side.label}</div>
          <div className="wk-seg grid grid-cols-4 rounded-full p-1" role="radiogroup" aria-label={side.label}>
            {FONT_SCALES.map((s) => {
              const selected = current[side.id] === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => change(side.id, s.id)}
                  className={`min-h-11 rounded-full px-2 font-bold transition ${
                    selected ? 'wk-seg-on text-ink' : 'text-muted hover:text-ink'
                  }`}
                  style={{ fontSize: `${(s.percent / 100) * 0.875}rem` }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
