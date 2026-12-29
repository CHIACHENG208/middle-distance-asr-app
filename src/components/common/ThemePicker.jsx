import useMenuFit from './useMenuFit';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLookOn } from '../../theme/look';
import LookSettings from './LookSettings';
import { NAV_LOOK, THEME_OPTIONS, THEME_PALETTES } from '../../theme/themePalettes';

/**
 * 多主題配色選擇器：新的 8 套在前面，原本的 10 套在後面，都能選
 */
export default function ThemePicker({ placement = 'down', align = 'right', className = '', light = false }) {
  const { themeId, setThemeId } = useApp();
  const navLook = useLookOn('nav');
  const [open, setOpen] = useState(false);
  const menu = useMenuFit(open, { up: placement === 'up' });
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentMeta = THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];
  const posCls =
    placement === 'up'
      ? `bottom-full mb-2 ${align === 'left' ? 'left-0' : 'right-0'}`
      : `top-full mt-2 ${align === 'left' ? 'left-0' : 'right-0'}`;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`rounded-xs ${light ? 'tint-btn text-ink' : 'bg-white/10 hover:bg-white/20 text-white/85'} flex items-center justify-center ${className}`}
        title={`切換配色主題（目前：${currentMeta.label}）`}
        aria-label={`切換配色主題，目前為 ${currentMeta.label}`}
        aria-expanded={open}
      >
        <Palette className="w-4 h-4 text-split" />
      </button>

      {open && (
        <div
          ref={menu.ref}
          style={menu.style}
          role="menu"
          aria-label="選擇配色主題"
          className={`absolute ${posCls} z-[85] max-h-[76vh] w-72 overflow-y-auto glass-menu p-2 text-xs text-ink`}
        >
          <div className="mb-2 border-b border-line px-1.5 pb-1">
            <p className="mb-1.5 font-extrabold text-ink">畫面的樣子</p>
            <LookSettings folded />
          </div>
          <div className="mb-1.5 flex items-center justify-between border-b border-line px-1.5 pb-1.5">
            <span className="font-extrabold text-ink">介面配色主題</span>
            <span className="font-mono text-[0.625rem] text-muted">{THEME_OPTIONS.length} 款可選</span>
          </div>

          <div className="space-y-1">
            {THEME_OPTIONS.map((opt, i) => {
              const pal = THEME_PALETTES[opt.id];
              const active = opt.id === themeId;
              return (
                <Fragment key={opt.id}>
                {i > 0 && !opt.isNew && THEME_OPTIONS[i - 1].isNew && <div className="border-t border-line px-1.5 pb-0.5 pt-2 text-muted">原本的配色</div>}
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    setThemeId(opt.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xs border px-2 py-1.5 text-left transition ${
                    active
                      ? 'border-track bg-track-tint text-ink'
                      : 'border-transparent bg-paper hover:border-line hover:bg-subtle text-ink'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex shrink-0 items-center gap-0.5 rounded-xs border border-line/70 bg-surface p-0.5">
                      <span
                        className="h-3.5 w-3.5 rounded-xs"
                        style={{ backgroundColor: navLook ? pal.hero?.bg || pal.bg.ink : pal.bg.paper }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-xs"
                        style={{ backgroundColor: navLook ? NAV_LOOK[opt.id].accent : pal.bg.track }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-xs"
                        style={{ backgroundColor: navLook ? NAV_LOOK[opt.id].paper : pal.hero?.accent || pal.bg.turf }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 font-bold text-ink">
                        <span className="truncate">{opt.label}</span>
                        {opt.isDark ? (
                          <Moon className="h-3 w-3 shrink-0 text-muted" />
                        ) : (
                          <Sun className="h-3 w-3 shrink-0 text-muted" />
                        )}
                      </div>
                      <div className="truncate text-[0.625rem] text-muted">{navLook ? NAV_LOOK[opt.id].desc : opt.desc}</div>
                    </div>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-track" />}
                </button>
                </Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
