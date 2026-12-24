import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import useMenuFit from './useMenuFit';

/**
 * 「⋯」選單：偶爾才用的動作收在這裡，不佔頁首最顯眼的位置。
 * items: [{ label, icon?, onClick, disabled?, hint? }]；up＝選單往上開（按鈕在畫面底部時）
 */
export default function MoreMenu({ items = [], label = '更多動作', up = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menu = useMenuFit(open, { up });

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-guide="more"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xs border border-line bg-surface text-ink hover:border-ink"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          ref={menu.ref}
          style={menu.style}
          role="menu"
          className={`absolute right-0 z-30 w-60 max-w-[calc(100vw-1rem)] ${up ? 'bottom-full mb-1' : 'mt-1'} overflow-hidden rounded-xs border border-line bg-surface shadow-lg`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className="flex w-full items-start gap-2.5 border-b border-line px-3 py-2.5 text-left last:border-b-0 hover:bg-subtle disabled:opacity-50"
              >
                {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-track" />}
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{item.label}</span>
                  {item.hint && <span className="block text-[0.75rem] text-muted">{item.hint}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
