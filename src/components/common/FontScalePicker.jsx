import useMenuFit from './useMenuFit';
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { FONT_SCALES, fontScaleLabel } from '../../theme/fontScale';
import { useFontScale } from '../../theme/useFontScale';

/**
 * 個人字級選單（只影響這台裝置）。side：'coach' | 'athlete'
 * placement：'up' 往上展開（側欄底部），'down' 往下展開（頂部列）
 * align：選單對齊按鈕的 'left' 或 'right' 邊
 */
export default function FontScalePicker({ side, fontScaleConfig, placement = 'down', align = 'right', className = '', light = false }) {
  const { effective, personal, defaultScale, choose } = useFontScale(side, fontScaleConfig);
  const [open, setOpen] = useState(false);
  const menu = useMenuFit(open, { up: placement === 'up' });
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (id) => {
    choose(id);
    setOpen(false);
  };

  const options = [
    { id: null, label: `跟隨預設（${fontScaleLabel(defaultScale)}）` },
    ...FONT_SCALES.map((s) => ({ id: s.id, label: s.label })),
  ];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-full min-h-[2rem] rounded-xs ${light ? 'bg-surface hover:bg-subtle text-ink/80' : 'bg-white/10 hover:bg-white/20 text-white/90'} flex items-center justify-center font-bold`}
        title={`文字大小：${fontScaleLabel(effective)}`}
        aria-label={`文字大小，目前為${fontScaleLabel(effective)}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="text-[0.75rem] leading-none">A</span>
        <span className="text-[1rem] leading-none">A</span>
      </button>
      {open && (
        <div
          ref={menu.ref}
          style={menu.style}
          role="menu"
          className={`absolute z-50 ${align === 'left' ? 'left-0' : 'right-0'} w-48 rounded-xs border border-line bg-surface text-ink shadow-lg p-1 ${
            placement === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          <div className="px-2 py-1.5 text-[0.6875rem] font-bold text-muted">文字大小（只套用在這台裝置）</div>
          {options.map((opt) => {
            const selected = opt.id === null ? personal === null : personal === opt.id;
            return (
              <button
                key={opt.id || 'default'}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => pick(opt.id)}
                className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-xs text-sm hover:bg-subtle text-left"
              >
                <span>{opt.label}</span>
                {selected && <Check className="w-4 h-4 text-track shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
